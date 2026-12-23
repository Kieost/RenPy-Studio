import sys,tempfile,shutil,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page
with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"test";shutil.copytree(studio.ROOT/"demo",root)
    script=root/"game/script.rpy";src=script.read_text(encoding="utf-8")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":900});page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        assert not page.locator("#gameSayToggle").is_checked()
        page.locator(".dialogue-row").filter(has_text="早上好！").click()
        page.wait_for_function("document.querySelector('#stageSprites img')?.naturalWidth>0")
        page.wait_for_function("document.getElementById('stage').clientWidth>700")
        initial=page.locator("#stage").bounding_box()
        assert initial["width"]>700,initial
        if os.environ.get("PREVIEW_SHOT"):page.screenshot(path=os.environ["PREVIEW_SHOT"])
        page.locator("#focusPreviewBtn").click();page.wait_for_function("document.getElementById('stage').clientWidth>1100")
        if os.environ.get("FOCUS_SHOT"):page.screenshot(path=os.environ["FOCUS_SHOT"])
        page.keyboard.press("Escape");page.wait_for_function("!document.body.classList.contains('preview-focus')")
        row=page.locator(".dialogue-row").filter(has_text="早上好！")
        row.locator('[data-event-ref^="original:"]').first.click(button="right")
        page.wait_for_selector("#contextMenu:not(.hidden)")
        if os.environ.get("CONTEXT_SHOT"):page.screenshot(path=os.environ["CONTEXT_SHOT"])
        page.locator("#contextMenu").get_by_text("删除效果",exact=True).click()
        page.wait_for_function("!hasUnsaved() && !livePromise")
        assert "show alice normal at center" not in script.read_text(encoding="utf-8")
        assert page.locator("#stageSprites img").count()==0
        page.locator("#undoBtn").click();page.wait_for_function("!hasUnsaved() && !livePromise")
        assert script.read_text(encoding="utf-8")==src
        row.locator(".say-text").click(button="right")
        page.locator("#contextMenu").get_by_text("删除整句对话",exact=True).click()
        page.locator("#confirmOk").click();page.wait_for_function("!hasUnsaved() && !livePromise")
        assert 'a "早上好！今天也来得很早呢。"' not in script.read_text(encoding="utf-8")
        assert "show alice normal at center" in script.read_text(encoding="utf-8")
        assert page.locator(".deleted-dialogue").count()==1
        page.locator("#undoBtn").click();page.wait_for_function("!hasUnsaved() && !livePromise")
        assert script.read_text(encoding="utf-8")==src
        row.locator(".say-text").click(button="right")
        page.locator("#contextMenu").get_by_text("清空文本（保留对话）",exact=True).click()
        page.wait_for_function("!hasUnsaved() && !livePromise")
        assert 'a ""' in script.read_text(encoding="utf-8")
        page.locator("#undoBtn").click();page.wait_for_function("!hasUnsaved() && !livePromise")
        assert script.read_text(encoding="utf-8")==src
        page.locator('[data-type="pause"]').click()
        page.locator("#field-duration").fill("0.7")
        page.locator("#addBtn").click()
        page.wait_for_function("!hasUnsaved() && !livePromise")
        assert "pause 0.7" in script.read_text(encoding="utf-8")
        page.locator('#stagedEvents [data-inspect-ref="before:0"]').click(button="right")
        page.locator("#contextMenu").get_by_text("删除效果",exact=True).click()
        page.wait_for_function("!hasUnsaved() && !livePromise")
        assert script.read_text(encoding="utf-8")==src
        assert not errors,errors
        print("PASS: context delete original effect, delete dialogue, clear text, live write, undo, large stage, focus mode, default off.")
        browser.close()
