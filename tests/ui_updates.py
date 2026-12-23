import sys,tempfile,shutil,os,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page
from test_updater import REPO,PAYLOAD,release,opener_for
import updater

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"test";shutil.copytree(studio.ROOT/"demo",root)
    script=root/"game/script.rpy";original=script.read_bytes()
    bridge=Bridge();bridge.workspace_guide_seen=True
    bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    bridge.updater=updater.Updater(studio.DATA,studio.VERSION,REPO,opener_for(),mode="exe")
    installed=[]
    def install():
        assert bridge.updater.phase=="ready"
        assert bridge.updater.payload.read_bytes()==PAYLOAD
        installed.append(True)
        return True
    bridge.updater.install=install
    bridge._close=lambda:True
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":900});page.set_default_timeout(10000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !busy && updateStatus?.phase==='available' && !updateCommandBusy")
        page.locator("#libraryUpdateBtn").click()
        assert page.locator("#officialUpdateRepository").inner_text()==REPO
        assert page.locator("#updateRepository,#saveUpdateRepo").count()==0
        assert page.locator("#checkUpdateBtn").is_enabled()
        assert page.locator("#updatePage").is_enabled()
        assert page.locator("#autoCheckUpdates").is_checked()
        assert not page.locator("#autoDownloadUpdates").is_checked()
        page.locator("#autoCheckUpdates").uncheck()
        page.wait_for_function("!updateConfig.autoCheck && !updateCommandBusy")
        page.locator("#autoCheckUpdates").check()
        page.wait_for_function("updateConfig.autoCheck && !updateCommandBusy")
        page.locator("#checkUpdateBtn").click()
        page.wait_for_function("updateStatus?.phase==='available' && !updateCommandBusy")
        assert page.locator("#updateLatest").inner_text()=="v0.4.0"
        assert page.locator("#updateNotes").inner_text()=="<script>plain text</script>"
        assert page.locator("#updateNotes script").count()==0
        if os.environ.get("UPDATE_SHOT"):
            page.evaluate("""()=>{$('updateNotes').textContent='示例更新日志（模拟 Release）\\n• 改进编辑器操作体验\\n• 优化场景预览稳定性\\n• 修复已知问题';}""")
            page.screenshot(path=os.environ["UPDATE_SHOT"])
        page.locator("#downloadUpdateBtn").click()
        page.wait_for_function("updateStatus?.phase==='ready' && !updateCommandBusy")
        assert page.locator("#installUpdateBtn").is_visible()
        assert page.locator("#updateProgress").evaluate("(e)=>e.value")==100
        page.locator("#autoDownloadUpdates").check()
        page.wait_for_function("updateConfig.autoDownload && !updateCommandBusy")
        page.locator("#closeUpdate").click()
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        page.locator("#sdkBtn").click();page.locator("#settingsUpdateBtn").click()
        assert page.locator("#installUpdateBtn").is_visible()
        page.locator("#installUpdateBtn").click();page.wait_for_selector("#confirmDialog[open]")
        page.locator("#confirmCancel").click();page.wait_for_function("!busy")
        assert not installed
        page.locator("#installUpdateBtn").click();page.wait_for_selector("#confirmDialog[open]")
        page.locator("#confirmOk").click();page.wait_for_function("!busy && updateStatus?.phase==='installing'")
        assert installed==[True] and script.read_bytes()==original
        # Simulate a new launch with the fixed repository and saved auto-download enabled.
        bridge=Bridge();bridge.workspace_guide_seen=True
        bridge.updater=updater.Updater(studio.DATA,studio.VERSION,REPO,opener_for(),mode="exe")
        assert bridge.auto_download_updates and bridge.auto_check_updates
        page.close();page=browser.new_page(viewport={"width":1060,"height":720});page.set_default_timeout(10000)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        page.set_content(html);page.wait_for_function("updateStatus?.phase==='ready' && !busy")
        assert not page.locator("#updateDialog").is_visible()
        assert page.locator("#libraryUpdateLabel").inner_text()=="安装更新"
        # Source mode can check and view releases, but cannot replace itself.
        bridge=Bridge();bridge.workspace_guide_seen=True
        bridge.updater=updater.Updater(studio.DATA,studio.VERSION,REPO,opener_for(),mode="source")
        page.close();page=browser.new_page(viewport={"width":1060,"height":720});page.set_default_timeout(10000)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        page.set_content(html);page.wait_for_function("updateStatus?.phase==='available' && !busy && !updateCommandBusy")
        page.locator("#libraryUpdateBtn").click()
        assert page.locator("#officialUpdateRepository").inner_text()==REPO
        assert page.locator("#autoDownloadUpdates").is_disabled()
        assert not page.locator("#downloadUpdateBtn").is_visible()
        assert "源码运行模式" in page.locator("#updateDetail").inner_text()
        assert not errors,errors
        browser.close()
        print("PASS: fixed official repository, automatic and manual checks, persisted switches, source mode, literal release notes, verified download, progress, cancel restart, confirmed install, background auto-check/download, no game writes.")
