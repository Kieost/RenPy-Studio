import sys,tempfile,shutil,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"ATL test";folder=root/"game/images";folder.mkdir(parents=True)
    demo=studio.ROOT/"demo/game/images"
    shutil.copyfile(demo/"alice_happy.png",folder/"lan smile guitar.png")
    shutil.copyfile(demo/"alice_normal.png",folder/"lan happy.png")
    src='''define lan = Character("兰")
label start:
    show lan smile guitar with dissolve:
        zoom 0.25
        xalign 0.5
        yalign -0.1
        ease 0.5 xoffset -350
    lan "试试新的动画。"
    show lan happy with dissolve
    lan "接下来换一个表情。"
    show lan happy: # preserve
        zoom 1.0
    lan "受保护的原始效果。"
'''
    script=root/"game/script.rpy";script.write_text(src,encoding="utf-8")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge.live_write=False;bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":1000});page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        row=lambda i:page.locator(".dialogue-row").nth(i)
        row(0).locator("[data-event-ref]").click()
        assert page.locator("#addBtn").is_hidden() and page.locator("#cancelEdit").inner_text()=="结束编辑"
        assert page.locator(".atl-step").count()==4
        assert page.locator("#commandPreview").inner_text().endswith("ease 0.5 xoffset -350")
        page.locator('[data-atl-value="value"][data-step="0"]').fill("0.35")
        page.locator('[data-atl-value="duration"][data-step="3"]').fill("1.2")
        page.locator('[data-atl-value="value"][data-step="3"]').fill("350")
        assert page.evaluate("countEdits()")==1
        page.locator("#cancelEdit").click()
        assert page.evaluate("Object.keys(getEdits(selectedId).replace).length")==1
        page.locator("#sourceBtn").click();page.wait_for_function("document.getElementById('sourceText').value.includes('ease 1.2 xoffset 350')")
        text=page.locator("#sourceText").input_value();assert text.count("show lan smile guitar with dissolve:")==1
        assert "        zoom 0.35\n" in text
        page.locator("#closeSource").click()
        page.locator("#undoBtn").click();assert page.evaluate("countEdits()")==0
        page.locator("#redoBtn").click();assert page.evaluate("countEdits()")==1
        row(1).locator(".say-text").dblclick();page.locator("#cancelDialogueText").click()
        page.locator('[data-op="edit"][data-p="original"]').click()
        page.locator("#atlEditor summary").click()
        page.locator('[data-atl-action="preset-curve"]').click()
        assert "yalign 0.8 knot 0" in page.locator("#commandPreview").inner_text()
        page.locator("#previewATL").click();page.wait_for_function("document.getElementById('atlPreviewImage').naturalWidth>0")
        page.locator("#atlPlay").click()
        page.locator("#atlScrub").fill("0.75")
        assert page.evaluate("Math.abs(atlFrame(atlPreviewSteps,.75,atlPreviewInitial).yalign-.4)<.001")
        if os.environ.get("STUDIO_ATL_SCREENSHOT"):page.screenshot(path=os.environ["STUDIO_ATL_SCREENSHOT"])
        page.locator("#closeATLPreview").click()
        if os.environ.get("STUDIO_EDITOR_SCREENSHOT"):page.screenshot(path=os.environ["STUDIO_EDITOR_SCREENSHOT"])
        assert page.evaluate("countEdits()")==2;page.locator("#cancelEdit").click()
        page.locator('[data-type="pause"]').click();page.locator("#field-duration").fill("0.5");page.locator("#addBtn").click()
        page.locator('[data-op="edit"][data-p="before"]').click();page.locator("#field-duration").fill("1.5");page.locator("#cancelEdit").click()
        assert page.evaluate("getEdits(selectedId).before.length")==1
        assert page.evaluate("getEdits(selectedId).before[0].code")=="pause 1.5"
        page.locator('[data-type="show"]').click()
        page.locator("#field-role").click();page.locator("#pickerSearch").fill("lan");page.locator("#pickerSearch").press("Enter")
        page.locator("#field-state").click();page.locator("#pickerSearch").fill("happy");page.locator("#pickerSearch").press("Enter")
        page.locator("#atlEditor summary").click();page.locator('[data-atl-action="preset-slide"]').click()
        assert "ease 1 xalign 1.0" in page.locator("#commandPreview").inner_text()
        page.locator("#addBtn").click()
        assert page.evaluate("getEdits(selectedId).before.length")==2
        row(2).locator("[data-event-ref]").click()
        assert page.locator("#addBtn").is_visible()
        assert "保护" in page.locator("#toast").inner_text()
        page.locator("#saveBtn").click();page.locator("#confirmOk").click()
        page.wait_for_function("!document.body.classList.contains('busy') && document.getElementById('saveBtn').disabled")
        out=script.read_text(encoding="utf-8")
        assert "ease 1.2 xoffset 350" in out and "knot 0" in out and "pause 1.5" in out and "# preserve" in out and "ease 1 xalign 1.0" in out
        assert next((root/".renpy-studio/backups").rglob("script.rpy")).read_text(encoding="utf-8")==src
        assert not errors,errors
        browser.close()
        print("PASS: single-click existing ATL, edit in place, undo/redo, curve preset, scrub preview, edit added event, protected comment, save and backup.")
