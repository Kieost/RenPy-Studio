import sys,tempfile,shutil
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"test";shutil.copytree(studio.ROOT/"demo",root)
    script=root/"game/script.rpy"
    atl="show alice normal at center:\n        alpha 0.0\n        linear 0.4 alpha 1.0"
    src='define a = Character("Alice")\nlabel start:\n    '+atl+'\n    a "Row 0000"\n    a "Row 0001"\n    show alice happy # protected\n    a "Row 0002"\n'+''.join(f'    a "Row {i:04d}"\n' for i in range(3,1200))+'translate chinese start_123:\n    a "Read only"\n'
    script.write_text(src,encoding="utf-8")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1500,"height":1200});page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        page.locator("#fileTree [data-file-index]").filter(has_text="script.rpy").click()
        row=lambda i:page.locator(f'.dialogue-row[data-row="{i}"]')
        def wait_write():page.wait_for_function("!hasUnsaved() && !livePromise")
        def undo():page.locator("#undoBtn").click();wait_write()
        def center(el):
            b=el.bounding_box();assert b,b
            return b["x"]+b["width"]/2,b["y"]+b["height"]/2
        def start(el):
            x,y=center(el);page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+10,y,steps=3)
            page.wait_for_function("effectDrag?.active")
        def drop(el):
            x,y=center(el);page.mouse.move(x,y,steps=8);page.mouse.up()
        def scroll(i):
            page.evaluate(f"()=>{{document.getElementById('dialogueList').scrollTop={i}*ROW_HEIGHT;renderWindow();}}")
        # Move an original ATL block to a different dialogue's after cell.
        start(row(0).locator('[data-event-ref^="original:"]'))
        drop(row(1).locator('[data-event-position="after"]'));wait_write()
        assert script.read_text(encoding="utf-8").count(atl)==1
        assert 'a "Row 0001"\n    '+atl in script.read_text(encoding="utf-8")
        assert page.evaluate("selectedRow().index===1 && undoStack.length===1 && editing===null")
        assert row(1).locator('[data-event-ref="after:0"]').count()==1
        # Inspector source, same-row change of side, then undo each atomic move.
        start(page.locator('#stagedEvents [data-inspect-ref="after:0"] .staged-copy'))
        drop(row(1).locator('[data-event-position="before"]'));wait_write()
        assert '    '+atl+'\n    a "Row 0001"' in script.read_text(encoding="utf-8")
        undo();undo();assert script.read_text(encoding="utf-8")==src
        # Protected original cannot start a move.
        assert row(2).locator('[data-event-ref]').get_attribute("data-effect-movable") is None
        # Source remains valid even after virtual rows are recycled.
        scroll(0);start(row(0).locator('[data-event-ref^="original:"]'))
        box=page.locator("#dialogueList").bounding_box()
        page.mouse.move(box["x"]+box["width"]*.5,box["y"]+box["height"]-5)
        page.wait_for_function("document.getElementById('dialogueList').scrollTop>30")
        page.mouse.move(box["x"]+box["width"]*.5,box["y"]+box["height"]*.5)
        scroll(900)
        page.wait_for_selector('.dialogue-row[data-row="901"]')
        assert row(0).count()==0
        drop(row(901).locator('[data-event-position="before"]'));wait_write()
        assert '    '+atl+'\n    a "Row 0901"' in script.read_text(encoding="utf-8")
        assert page.evaluate("selectedRow().index===901")
        undo();assert script.read_text(encoding="utf-8")==src
        # Cancellation, invalid target and read-only target do not write or create undo.
        scroll(0);start(row(0).locator('[data-event-ref^="original:"]'))
        page.keyboard.press("Escape");page.mouse.up()
        assert page.evaluate("effectDrag===null && undoStack.length===0")
        start(row(0).locator('[data-event-ref^="original:"]'))
        scroll(1199)
        drop(row(1200).locator('[data-event-position="after"]'))
        assert script.read_text(encoding="utf-8")==src and page.evaluate("undoStack.length===0")
        # Return from a distant scroll, keep selection and edit mode.
        scroll(0);row(0).locator(".say-text").click()
        row(1).locator(".say-text").click(modifiers=["Control"])
        assert page.evaluate("selectedIds.size===2 && selectedRow().index===1")
        scroll(700)
        assert page.locator("#returnSelectedBtn").inner_text().startswith("返回 L")
        page.locator("#returnSelectedBtn").click()
        assert page.evaluate("selectedIds.size===2 && selectedRow().index===1")
        assert row(1).evaluate("e=>{const a=e.getBoundingClientRect(),b=document.getElementById('dialogueList').getBoundingClientRect();return a.top>=b.top-1&&a.bottom<=b.bottom+1;}")
        row(0).locator('[data-event-ref^="original:"]').click()
        assert page.evaluate("editing!==null")
        page.locator('[data-atl-value="value"][data-step="0"]').fill("0.25")
        scroll(1000)
        page.locator("#inspectorReturnBtn").click()
        assert page.evaluate("editing!==null && formValues.atlSteps[0].props[0].value==='0.25' && selectedRow().index===0")
        assert row(0).count()==1
        wait_write()
        assert script.read_text(encoding="utf-8")==src.replace("alpha 0.0","alpha 0.25",1).replace("linear 0.4 alpha 1.0","linear 0.4 alpha 1",1)
        assert not errors,errors
        browser.close()
        print("PASS: drag original ATL, inspector drag, before/after, atomic live write and undo, virtual scrolling, protected/readonly targets, cancel, return with multi-selection and edit state.")
