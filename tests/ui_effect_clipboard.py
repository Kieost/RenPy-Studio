import sys,tempfile,shutil,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"test";shutil.copytree(studio.ROOT/"demo",root)
    script=root/"game/script.rpy"
    atl="show alice normal at center:\n        alpha 0.0\n        linear 0.4 alpha 1.0"
    src=script.read_text(encoding="utf-8").replace("show alice normal at center",atl)
    script.write_text(src,encoding="utf-8")
    chapter=root/"game/zz_copy.rpy";chapter_src='label copy_test:\n    "Another chapter"\n';chapter.write_text(chapter_src,encoding="utf-8")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":900});page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        page.locator("#fileTree [data-file-index]").filter(has_text="script.rpy").click()
        source_row=page.locator(".dialogue-row").filter(has_text="早上好！")
        target=page.locator(".dialogue-row").filter(has_text="嗯，想在上课")
        def wait_write():page.wait_for_function("!hasUnsaved() && !livePromise")
        def undo():page.locator("#undoBtn").click();wait_write()
        chip=source_row.locator('[data-event-ref^="original:"]').first
        chip.click()
        assert page.evaluate("editing!==null && editing.pos==='original'")
        assert chip.evaluate("e=>e.classList.contains('effect-selected')")
        assert script.read_text(encoding="utf-8")==src
        page.keyboard.press("Control+c")
        assert page.evaluate("effectClipboard.event.code.includes('linear 0.4 alpha 1.0')")
        target.locator(".say-text").click()
        page.keyboard.press("Control+v");wait_write()
        assert script.read_text(encoding="utf-8").count(atl)==2
        assert target.locator('[data-event-ref="before:0"]').count()==1
        page.keyboard.press("Control+v");wait_write()
        assert script.read_text(encoding="utf-8").count(atl)==3
        undo();undo();assert script.read_text(encoding="utf-8")==src
        chip.click(button="right")
        page.wait_for_selector("#contextMenu:not(.hidden)")
        if os.environ.get("COPY_MENU_SHOT"):page.screenshot(path=os.environ["COPY_MENU_SHOT"])
        page.locator("#contextMenu").get_by_text("复制效果",exact=True).click()
        target.locator(".say-text").click(button="right")
        page.locator("#contextMenu").get_by_text("粘贴到后置演出",exact=True).click();wait_write()
        assert target.locator('[data-event-ref="after:0"]').count()==1
        assert 'm "嗯，想在上课之前和你聊一会儿。"\n    '+atl in script.read_text(encoding="utf-8")
        # Copy from the inspector and paste into a different script.
        page.locator('#stagedEvents [data-inspect-ref="after:0"]').click()
        assert page.evaluate("editing!==null && editing.pos==='after' && editing.index===0")
        page.keyboard.press("Control+c")
        assert page.evaluate("effectClipboard.side")=="after"
        page.locator("#fileTree [data-file-index]").filter(has_text="zz_copy.rpy").click()
        page.locator(".dialogue-row").filter(has_text="Another chapter").locator(".say-text").click()
        page.keyboard.press("Control+v");wait_write()
        assert chapter.read_text(encoding="utf-8")==chapter_src+"    "+atl+"\n"
        undo();assert chapter.read_text(encoding="utf-8")==chapter_src
        # Text input shortcuts must remain native and not insert effects.
        page.locator("#dialogueSearch").fill("Another")
        page.keyboard.press("Control+a");page.keyboard.press("Control+c");page.keyboard.press("Control+v")
        wait_write();assert chapter.read_text(encoding="utf-8")==chapter_src
        page.locator("#fileTree [data-file-index]").filter(has_text="script.rpy").click()
        target.locator('[data-event-ref="after:0"]').click()
        page.keyboard.press("Control+x");wait_write()
        assert script.read_text(encoding="utf-8")==src
        undo();assert script.read_text(encoding="utf-8").count(atl)==2
        undo();assert script.read_text(encoding="utf-8")==src
        assert not errors,errors
        browser.close()
        print("PASS: original ATL copy, keyboard paste, repeat paste, context copy/paste, after position, inspector copy, cross-file paste, native input shortcuts, cut, live write and undo.")
