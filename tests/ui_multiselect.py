import sys,tempfile,shutil,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
from PIL import Image
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"RenPy test";folder=root/"game/images/lan";folder.mkdir(parents=True)
    text='label start:\n'+''.join(f'    "Dialogue {i:03}"\n' for i in range(100))+'translate chinese start_abc:\n    "翻译"\n'
    script=root/"game/script.rpy";script.write_text(text,encoding="utf-8")
    (root/"game/other.rpy").write_text('label other:\n    "Other chapter"\n',encoding="utf-8")
    for name in ("lan smile guitar.png","lan smile 中文.png"):
        Image.new("RGBA",(800,1200),(150,90,180,160)).save(folder/name)
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge.live_write=False;bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    fail=True;thumb_calls=[]
    def dispatch(op,d):
        global fail
        if op=="thumbnail":
            thumb_calls.append(d["path"])
            if fail:return {"ok":False,"error":"模拟缩略图读取失败：Pillow decoder test"}
        return bridge.dispatch(op,d)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":900});page.set_default_timeout(8000)
        errors=[];native=[];page.on("pageerror",lambda e:errors.append(str(e)));page.on("dialog",lambda d:(native.append(d.message),d.dismiss()))
        page.expose_function("pythonDispatch",dispatch)
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        page.locator(".asset-folder").click()
        page.wait_for_function("document.querySelectorAll('.asset-thumb.failed').length===2")
        page.locator("#thumbDetailsBtn").click()
        assert "Pillow decoder test" in page.locator("#thumbReport").input_value()
        assert "lan smile guitar.png" in page.locator("#thumbReport").input_value()
        fail=False;page.locator("#retryThumbBtn").click()
        page.wait_for_function("document.querySelectorAll('.asset-thumb.loaded').length===2")
        assert not page.locator("#thumbNotice").is_visible()
        # Choose the long chapter; Ctrl-click noncontiguous rows, including one outside the initial DOM.
        page.evaluate("selectFile('game/script.rpy')")
        page.wait_for_function("document.getElementById('dialogueCount').textContent==='101 / 101 句'")
        def row(i):return page.locator(f'.dialogue-row[data-row="{i}"]')
        row(0).click();row(2).click(modifiers=["Control"])
        page.locator("#dialogueList").evaluate("e=>e.scrollTop=104*80")
        row(80).click(modifiers=["Control"])
        assert page.evaluate("selectedIds.size")==3
        assert row(80).get_attribute("aria-selected")=="true"
        page.locator("#dialogueList").evaluate("e=>e.scrollTop=0")
        page.wait_for_function("document.querySelector('[data-row=\"0\"]')?.getAttribute('aria-selected')==='true'")
        row(2).click(modifiers=["Control"]);assert page.evaluate("selectedIds.size")==2
        # Shift range and reset to a noncontiguous pair.
        row(1).click();page.locator("#dialogueList").evaluate("e=>e.scrollTop=104*3");row(4).click(modifiers=["Shift"]);assert page.evaluate("selectedIds.size")==4
        page.locator("#dialogueList").evaluate("e=>e.scrollTop=0");row(0).click();row(2).click(modifiers=["Control"])
        page.locator('[data-type="show"]').click()
        page.locator("#toggleManual").click()
        page.locator("#field-target").fill("lan smile")
        assert "2 句" in page.locator("#addBtn").inner_text()
        page.locator("#addBtn").click()
        assert page.evaluate("countEdits()")==2
        page.locator("#undoBtn").click();assert page.evaluate("countEdits()")==0
        page.locator("#redoBtn").click();assert page.evaluate("countEdits()")==2
        page.locator('[data-position="after"]').click();page.locator('[data-type="hide"]').click();page.locator("#field-role").click();page.locator("#pickerSearch").fill("lan");page.locator("#pickerSearch").press("Enter")
        page.locator("#addBtn").click();assert page.evaluate("countEdits()")==4
        if os.environ.get("STUDIO_MULTI_SCREENSHOT"):
            page.locator("#dialogueList").evaluate("e=>e.scrollTop=0")
            page.wait_for_timeout(180)
            page.locator("#toast").evaluate("e=>e.classList.add('hidden')")
            page.screenshot(path=os.environ["STUDIO_MULTI_SCREENSHOT"])
        # Filter must remove hidden selections; read-only row must never receive edits.
        page.locator("#dialogueSearch").fill("Dialogue 002")
        page.wait_for_function("selectedIds.size===1 && document.getElementById('dialogueCount').textContent==='1 / 101 句'")
        page.locator("#dialogueSearch").fill("")
        page.wait_for_function("document.getElementById('dialogueCount').textContent==='101 / 101 句'")
        page.locator("#dialogueList").evaluate("e=>e.scrollTop=e.scrollHeight")
        row(100).click(modifiers=["Control"])
        assert "跳过 1 句只读" in page.locator("#eventHint").inner_text()
        page.locator('[data-type="pause"]').click();page.locator("#field-duration").fill("0.5");page.locator("#addBtn").click()
        assert page.evaluate("countEdits()")==5
        assert page.evaluate("getEdits(currentFile().parsed.rows[100].id).after.length")==0
        page.locator("#clearSelectionBtn").click();assert page.evaluate("selectedIds.size")==1
        assert page.locator("#addBtn").is_disabled()
        page.evaluate("selectFile('game/other.rpy')")
        page.wait_for_function("document.getElementById('dialogueCount').textContent==='1 / 1 句'")
        assert page.evaluate("selectedIds.size")==1
        page.locator("#saveBtn").click();page.locator("#confirmOk").click()
        page.wait_for_function("!document.body.classList.contains('busy') && document.getElementById('saveBtn').disabled")
        saved=script.read_text(encoding="utf-8")
        assert saved.count("show lan smile at center")==2
        assert saved.count("hide lan")==2
        assert saved.count("pause 0.5")==1
        assert '    show lan smile at center\n    "Dialogue 000"\n    hide lan\n' in saved
        assert '    show lan smile at center\n    "Dialogue 002"\n    hide lan\n    pause 0.5\n' in saved
        assert saved.endswith('translate chinese start_abc:\n    "翻译"\n')
        assert not errors,errors
        assert not native,native
        browser.close()
        print("PASS: failed thumbnail details and retry, Unicode/space PNGs, Ctrl/Shift selection across virtual scrolling, batch before/after, undo/redo, filter, readonly, chapter switch, safe save.")
