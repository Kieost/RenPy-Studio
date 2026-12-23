import os,sys,tempfile,shutil,time,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge, page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"appdata"
    project=tmp/"Out of Focus - Test";game=project/"game";game.mkdir(parents=True)
    for d in ("images/backgrounds","images/characters/lan","images/gui","gui","audio"):
        (game/d).mkdir(parents=True)
    raw=(studio.ROOT/"demo/game/images/classroom.png").read_bytes()
    for f in ("images/backgrounds/train.png","images/characters/lan/happy.png","images/gui/button.png","gui/menu.png"):
        (game/f).write_bytes(raw)
    shutil.copyfile(studio.ROOT/"demo/game/audio/morning.wav",game/"audio/music.wav")
    (game/"gui.rpy").write_text("define gui.text_size = 20\n")
    (game/"screens.rpy").write_text('screen sample():\n    text "Not story"\n')
    (game/"script.rpy").write_text('define e = Character("Test")\nlabel start:\n    scene expression "images/backgrounds/train.png"\n    e "Intro"\n',encoding="utf-8")
    source='label chapter2:\n    scene expression "images/backgrounds/train.png"\n'+''.join(f'    e "Dialogue {i:05d}"\n'+('    pause 0.2\n' if i%20==0 else '') for i in range(10000))
    (game/"script_chapter2.rpy").write_text(source,encoding="utf-8")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge.live_write=False;bridge._dialog=lambda kind,**kw:str(project) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1680,"height":960});page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)));page.on("dialog",lambda d:d.accept())
        def dispatch(op,d):return bridge.dispatch(op,d)
        page.expose_function("pythonDispatch",dispatch)
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html)
        page.wait_for_function("booted && !document.body.classList.contains('busy')")
        assert page.locator("#library").is_visible()
        assert bridge.project is None
        page.locator("#libraryOpen").click()
        page.wait_for_selector(".dialogue-row.active")
        assert page.locator("[data-file-index]").count()==2
        assert page.locator("[data-folder-index]").count()==3
        assert page.locator("[data-asset-index]").count()==0
        page.locator('[data-folder-index][title="images/characters"]').click()
        page.locator('[data-folder-index][title="images/characters/lan"]').click()
        page.wait_for_function("document.querySelector('.asset-card img')?.naturalWidth>0")
        assert page.locator("[data-asset-index]").count()==1
        page.locator("#sdkBtn").click()
        page.locator("#hideNonstory").uncheck()
        page.wait_for_function("document.querySelectorAll('[data-file-index]').length===4")
        page.locator("#hideNonstory").check()
        page.wait_for_function("document.querySelectorAll('[data-file-index]').length===2")
        page.locator("#okSettings").click()
        t=time.perf_counter()
        page.locator('[data-file-index][title="game/script_chapter2.rpy"]').click()
        page.wait_for_function("document.getElementById('dialogueCount').textContent==='10000 / 10000 句' && !document.body.classList.contains('busy')")
        elapsed=time.perf_counter()-t
        dom=page.locator(".dialogue-row").count()
        assert dom<40,dom
        assert page.locator("#dialogueList").evaluate("e=>e.scrollHeight")>=840000
        page.locator("#dialogueList").evaluate("e=>e.scrollTop=e.scrollHeight")
        page.wait_for_selector('[data-row="9999"]')
        page.locator('[data-row="9999"]').click()
        assert page.locator("#previewSpeech").inner_text()=="Dialogue 09999"
        assert page.locator("#previewCounter").inner_text()=="10000 / 10000"
        page.locator("#dialogueSearch").fill("Dialogue 04567")
        page.wait_for_function("document.getElementById('dialogueCount').textContent==='1 / 10000 句'")
        assert page.locator("#previewSpeech").inner_text()=="Dialogue 04567"
        page.locator("#dialogueSearch").fill("")
        page.wait_for_function("document.getElementById('dialogueCount').textContent==='10000 / 10000 句'")
        page.locator("#nextBtn").click()
        assert page.locator("#previewSpeech").inner_text()=="Dialogue 04568"
        # Add and save an event near the middle of the virtual list.
        page.locator('[data-type="pause"]').click()
        page.locator("#field-duration").fill("0.5")
        page.locator("#addBtn").click()
        page.locator("#sourceBtn").click()
        page.wait_for_function("document.getElementById('sourceText').value.includes('pause 0.5\\n    e \"Dialogue 04568\"')")
        page.locator("#closeSource").click()
        page.locator("#saveBtn").click()
        page.locator("#confirmOk").click()
        page.wait_for_function("!document.body.classList.contains('busy') && document.getElementById('saveBtn').disabled")
        assert 'pause 0.5\n    e "Dialogue 04568"' in (game/"script_chapter2.rpy").read_text()
        # Saving adds a source line, so restore by the nearest line and select the intended row.
        page.locator("#dialogueSearch").fill("Dialogue 04568")
        page.wait_for_function("document.getElementById('previewSpeech').textContent==='Dialogue 04568'")
        page.locator("#dialogueSearch").fill("")
        page.wait_for_function("document.getElementById('dialogueCount').textContent==='10000 / 10000 句'")
        page.locator("#homeBtn").click()
        page.wait_for_function("document.body.classList.contains('library-mode') && !document.body.classList.contains('busy')")
        assert page.locator("[data-recent]").count()==1
        if os.environ.get("STUDIO_LIBRARY_SCREENSHOT"):
            page.locator("#toast").evaluate("e=>e.classList.add('hidden')")
            page.screenshot(path=os.environ["STUDIO_LIBRARY_SCREENSHOT"])
        # Simulate a new process and reload the frontend.
        bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge.live_write=False
        page.close()
        page=browser.new_page(viewport={"width":1680,"height":960});page.set_default_timeout(8000)
        page.on("pageerror",lambda e:errors.append(str(e)));page.on("dialog",lambda d:d.accept())
        page.expose_function("pythonDispatch",dispatch)
        page.set_content(html)
        page.wait_for_selector("[data-recent]")
        page.locator("[data-recent]").click()
        page.wait_for_function("!document.body.classList.contains('busy') && document.getElementById('dialogueCount').textContent==='10000 / 10000 句'")
        assert page.locator("#previewSpeech").inner_text()=="Dialogue 04568"
        assert page.locator("#assetBreadcrumb").inner_text().endswith("lan")
        assert page.locator("[data-file-index]").count()==2
        assert page.locator(".dialogue-row").count()<40
        if os.environ.get("STUDIO_EDITOR_SCREENSHOT"):
            page.locator("#toast").evaluate("e=>e.classList.add('hidden')")
            page.locator("#assetBreadcrumb button").nth(1).click()
            page.screenshot(path=os.environ["STUDIO_EDITOR_SCREENSHOT"])
        assert not errors,errors
        browser.close()
        print(f"PASS: 10,000 rows, {dom} DOM rows at initial view, chapter switch {elapsed:.3f}s; folders, hide toggle, search, scroll, save, library and process restart.")
