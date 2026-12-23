"""Reproduce early/late bridge injection, hung boot, optional update failure."""
import sys,tempfile,shutil,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";studio.DATA.mkdir()
    root=tmp/"game";shutil.copytree(studio.ROOT/"demo",root)
    script=root/"game/script.rpy";original=script.read_bytes()
    settings=studio.DATA/"settings.json"
    settings.write_text(json.dumps({"workspaceGuideSeen":True,"recent":[{"root":str(root),"name":"Existing game","opened":"2026-01-01"}]}),"utf-8")
    bridge=studio.Bridge();bridge.auto_check_updates=False;bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    html=studio.page()
    # Accelerate only the test deadlines. Production uses 10s/8s.
    fast=html.replace('rpc("boot",{},8000)','rpc("boot",{},400)').replace('bootWaitStart>=10000','bootWaitStart>=900').replace('scheduleBoot(700)','scheduleBoot(200)')
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        def new_page():
            page=browser.new_page(viewport={"width":1440,"height":900})
            page.set_default_timeout(10000)
            page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
            return page
        def ready(page):
            page.wait_for_function("booted && !busy")
            assert page.locator(".recent-name").first.inner_text()=="Existing game"
            assert page.locator("#startupPanel").count()==0
        # pywebview exposes an empty API first; ready event is early or missed.
        page=new_page()
        page.set_content(fast.replace("<script>",'<script>window.pywebview={api:{}};window.dispatchEvent(new Event("pywebviewready"));setTimeout(()=>{window.pywebview.api.dispatch=(op,d)=>window.pythonDispatch(op,d)},350);</script><script>',1))
        ready(page)
        page.locator("#librarySettings").click();assert page.locator("#settingsDialog").is_visible()
        page.locator("#closeSettings").click()
        page.close()
        # First boot request never resolves; automatic retry succeeds.
        page=new_page()
        page.set_content(fast.replace("<script>",'<script>let calls=0;window.pywebview={api:{dispatch:(op,d)=>op==="boot"&&++calls===1?new Promise(()=>{}):window.pythonDispatch(op,d)}};</script><script>',1))
        ready(page);assert page.evaluate("calls")>=2
        page.close()
        # Persistent failure releases busy and offers diagnostics + manual retry.
        page=new_page()
        page.set_content(fast.replace("<script>",'<script>window.blockBoot=true;window.pywebview={api:{dispatch:(op,d)=>op==="boot"&&window.blockBoot?new Promise(()=>{}):window.pythonDispatch(op,d)}};</script><script>',1))
        page.wait_for_function("bootAttempts===2 && !busy && !booted")
        assert page.locator("#startupRetry").is_visible()
        assert "超时" in page.locator("#startupDetail").inner_text()
        assert "boot" in page.evaluate("window.__studioStartup.report()")
        page.evaluate("window.blockBoot=false")
        page.locator("#startupRetry").click();ready(page)
        page.close()
        # No bridge at all, then manual retry after injection.
        page=new_page();page.set_content(fast)
        page.wait_for_selector("#startupRetry:visible")
        assert "dispatch" in page.locator("#startupDetail").inner_text()
        page.evaluate("window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}}")
        page.locator("#startupRetry").click();ready(page);page.close()
        # A broken optional updater script must not stop core initialization.
        page=new_page()
        broken=fast.replace("/* GitHub release checks run outside the editor's busy state. */","throw new Error('simulated updater init failure');",1)
        page.set_content(broken.replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1))
        ready(page)
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        assert not page.evaluate("busy")
        assert script.read_bytes()==original
        browser.close()
        print("PASS: delayed/missed bridge readiness, hung first boot, persistent timeout + manual retry, absent bridge recovery, updater script failure isolated, project opens without source changes.")
