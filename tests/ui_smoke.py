import sys, tempfile, shutil, zipfile, os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge, page as html_page
with tempfile.TemporaryDirectory() as td:
    studio.DATA=Path(td)/"appdata"
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge.live_write=False
    bridge._dialog=lambda kind,**kw: str(Path(td)/"export.zip") if kind=="SAVE" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":1000})
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("dialog",lambda d:d.accept())
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html)
        page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryDemo").click()
        page.wait_for_selector(".dialogue-row.active")
        page.wait_for_function("document.querySelector('#stageSprites img')?.getAttribute('src')?.startsWith('blob:')")
        assert page.locator(".dialogue-row").count()==9
        assert page.locator("#previewSpeaker").inner_text()=="爱丽丝"
        page.locator('[data-type="show"]').click()
        page.locator("#field-role").click()
        page.locator('#pickerList [data-pick]').filter(has_text="alice").click()
        page.locator("#field-state").click()
        page.locator('#pickerList [data-pick]').filter(has_text="alice happy").click()
        page.locator("#field-placement").click()
        page.locator('#pickerList [data-pick]').filter(has_text="右侧").click()
        page.locator("#addBtn").click()
        page.locator('[data-position="after"]').click()
        page.locator('[data-type="scene"]').click()
        page.locator("#field-target").fill("bg garden")
        page.locator("#addBtn").click()
        page.locator("#sourceBtn").click()
        page.wait_for_function("document.getElementById('sourceText').value.includes('show alice happy at right')")
        assert '    show alice happy at right\n    a "早上好！今天也来得很早呢。"\n    scene bg garden\n' in page.locator("#sourceText").input_value()
        page.locator("#closeSource").click()
        page.locator("#toast").evaluate("(el)=>el.classList.add('hidden')")
        page.screenshot(path=os.environ.get("STUDIO_SCREENSHOT",str(Path.cwd()/"desktop-preview.png")),full_page=True)
        page.locator("#exportBtn").click()
        page.wait_for_function("booted && !document.body.classList.contains('busy')")
        with zipfile.ZipFile(Path(td)/"export.zip") as z:
            assert b"show alice happy at right" in z.read("game/script.rpy")
        page.locator("#saveBtn").click()
        page.locator("#confirmOk").click()
        page.wait_for_function("!document.body.classList.contains('busy') && document.getElementById('saveBtn').disabled")
        assert b"show alice happy at right" in (bridge.project.root/"game/script.rpy").read_bytes()
        assert len(list((bridge.project.root/".renpy-studio/backups").rglob("script.rpy")))==1
        assert not errors,errors
        browser.close()
print("PASS: front-end boot, real Python RPC, lazy assets, event insertion, source preview, ZIP export, safe save and backup.")
