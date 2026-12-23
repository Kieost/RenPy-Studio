import sys,tempfile,shutil
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"test";folder=root/"game/images";folder.mkdir(parents=True)
    demo=studio.ROOT/"demo/game/images"
    for n in ["lan happy.png","lan happy2.png","lan happy guitar.png","mei normal.png"]:
        shutil.copyfile(demo/"alice_happy.png",folder/n)
    atl="show lan happy guitar as lan2 at center with dissolve:\n        zoom 0.25\n        ease 0.5 xoffset -350"
    src='define lan = Character("Lan")\nlabel start:\n    '+atl+'\n    lan "First"\n    hide lan with dissolve\n    lan "Second"\n    show lan happy # protected\n    lan "Third"\n    lan "Fourth"\n'
    script=root/"game/script.rpy";script.write_text(src,encoding="utf-8")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1500,"height":1200});page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        row=lambda i:page.locator(f'.dialogue-row[data-row="{i}"]')
        def wait_write():page.wait_for_function("!hasUnsaved() && !livePromise")
        def undo():page.locator("#undoBtn").click();wait_write()
        def pick(field,value):
            page.locator("#field-"+field).click()
            page.locator("#pickerList [data-pick]").filter(has_text=value).first.click()
        def exact_pick(field,value):
            page.locator("#field-"+field).click()
            page.locator("#pickerList [data-pick]").filter(has=page.locator("strong").get_by_text(value,exact=True)).click()
        row(0).locator("[data-event-ref]").click()
        assert page.locator("#addBtn").is_hidden()
        assert page.locator('[data-type="hide"]').is_enabled()
        assert page.locator('[data-type="scene"]').is_disabled()
        assert script.read_text(encoding="utf-8")==src
        page.locator('[data-type="hide"]').click();wait_write()
        out=script.read_text(encoding="utf-8")
        assert '    hide lan2 with dissolve\n    lan "First"' in out and "xoffset -350" not in out
        assert page.locator("#field-role").inner_text().startswith("lan2")
        assert page.locator("#field-state").count()==0
        assert page.locator("#atlEditor").count()==0
        # Re-clicking the same effect preserves the show draft and edit session.
        page.evaluate("window.editSession=editing")
        row(0).locator("[data-event-ref]").click()
        assert page.evaluate("editing===window.editSession && !!formValues.showDraft")
        assert "逐渐隐藏" in row(0).locator("[data-event-ref]").inner_text()
        # Switching back in the same editing session restores ATL and alias.
        page.locator('[data-type="show"]').click();wait_write()
        assert script.read_text(encoding="utf-8")==src
        assert page.locator(".atl-step").count()==2
        # Valid input updates automatically; invalid intermediate input is not written.
        value=page.locator('[data-atl-value="value"][data-step="0"]')
        value.fill("0.45");wait_write()
        assert "zoom 0.45" in script.read_text(encoding="utf-8")
        value.fill("");page.wait_for_timeout(250)
        assert "zoom 0.45" in script.read_text(encoding="utf-8")
        assert "无效" in page.locator("#editModeStatus").inner_text()
        value.fill("0.65");wait_write()
        assert "zoom 0.65" in script.read_text(encoding="utf-8")
        page.locator("#cancelEdit").click()
        assert page.locator("#addBtn").is_visible()
        # Original hide -> show: select role/state before replacing.
        row(1).locator("[data-event-ref]").click()
        page.locator('[data-type="show"]').click()
        assert page.locator("#field-role").inner_text().startswith("lan")
        assert "hide lan with dissolve" in script.read_text(encoding="utf-8")
        exact_pick("state","happy2");wait_write()
        assert '    show lan happy2 with dissolve\n    lan "Second"' in script.read_text(encoding="utf-8")
        # Select a different dialogue without pressing finish; changes already persisted.
        row(3).locator(".say-text").click()
        assert page.evaluate("editing===null")
        page.locator('[data-type="hide"]').click()
        exact_pick("role","mei")
        page.locator("#field-visualTransition").click();page.locator("#pickerSearch").fill("dissolve");page.locator("#pickerSearch").press("Enter")
        page.locator("#addBtn").click();wait_write()
        assert '    hide mei with dissolve\n    lan "Fourth"' in script.read_text(encoding="utf-8")
        # Added effect can also change kind, no duplicates.
        row(3).locator("[data-event-ref]").click()
        page.locator('[data-type="show"]').click();wait_write()
        assert '    show mei normal with dissolve\n    lan "Fourth"' in script.read_text(encoding="utf-8")
        assert page.evaluate("getEdits(selectedId).before.length===1")
        page.locator("#cancelEdit").click()
        undo();assert '    hide mei with dissolve\n    lan "Fourth"' in script.read_text(encoding="utf-8")
        row(2).locator("[data-event-ref]").click()
        assert page.evaluate("editing===null")
        assert "# protected" in script.read_text(encoding="utf-8")
        assert not errors,errors
        browser.close()
        print("PASS: synchronized role picker, show/hide original and added conversion, alias, ATL restoration, automatic live write, invalid draft safety, finish and undo.")
