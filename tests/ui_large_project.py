import os, sys, tempfile, shutil
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge, page as html_page
with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"appdata"
    project=tmp/"Large Sample";game=project/"game";images=game/"images";images.mkdir(parents=True)
    sdk=tmp/"renpy-sdk";sdk.mkdir();(sdk/"renpy.exe").write_bytes(b"fixture")
    for i in range(14):
        (game/f"chapter{i:02}.rpy").write_text(f'label chapter{i}:\n    scene expression "images/bg_000.png"\n    e happy @ -sad "Dialogue {i}" (what_color="#fff")\n    "Narration {i}"\n    return\n',encoding="utf-8")
    raw=(studio.ROOT/"demo/game/images/classroom.png").read_bytes()
    for i in range(231):(images/f"bg_{i:03}.png").write_bytes(raw)
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge.live_write=False
    folders=iter([str(project),str(sdk)])
    bridge._dialog=lambda kind,**kw: next(folders) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1680,"height":900})
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("dialog",lambda d:d.accept())
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        page.set_content(html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1))
        page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click()
        page.wait_for_selector(".dialogue-row.active")
        page.wait_for_function("document.querySelector('#projectTitle').textContent==='Large Sample'")
        assert page.locator("[data-file-index]").count()==14
        assert 0<page.locator(".asset-card").count()<40
        assert "231 素材" in page.locator("#assetCount").inner_text()
        assert page.locator(".dialogue-row").count()==2
        page.wait_for_function("document.querySelector('.asset-card img')?.naturalWidth>0")
        heights=page.locator(".asset-card").evaluate_all("els=>els.map(e=>e.getBoundingClientRect().height)")
        assert min(heights)>=100, min(heights)
        grid=page.locator("#assetGrid")
        assert grid.evaluate("e=>e.scrollHeight>e.clientHeight*10")
        grid.evaluate("e=>e.scrollTop=e.scrollHeight")
        page.wait_for_function("""()=>document.querySelector('[data-asset-index][title="images/bg_230.png"] img')?.naturalWidth>0""")
        assert page.locator('[data-asset-index][title="images/bg_230.png"]').count()==1
        page.locator("#diagBtn").click()
        assert "脚本：14 · 对话：28 · 图片：231" in page.locator("#diagText").input_value()
        page.locator("#okDiag").click()
        page.locator("#sdkBtn").click()
        page.locator("#chooseSdkBtn").click()
        page.wait_for_function("document.querySelector('#sdkBtn').title.includes('renpy.exe')")
        assert bridge.sdk.endswith("renpy.exe")
        page.locator("#okSettings").click()
        grid.evaluate("e=>e.scrollTop=0")
        page.locator("#toast").evaluate("e=>e.classList.add('hidden')")
        if os.environ.get("STUDIO_SCALE_SCREENSHOT"):
            page.screenshot(path=os.environ["STUDIO_SCALE_SCREENSHOT"])
        assert not errors,errors
        browser.close()
print("PASS: 14 scripts, 231 assets, 28 dialogue rows, fixed card height, first/last thumbnails, diagnostics and SDK selection.")
