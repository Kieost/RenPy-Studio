import sys,tempfile,shutil,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"test";shutil.copytree(studio.ROOT/"demo",root)
    script=root/"game/script.rpy";source=script.read_bytes()
    bridge=Bridge();bridge.auto_check_updates=False;bridge.dispatch("preferences",{"guideSeen":True})
    bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":900});page.set_default_timeout(10000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("!busy && booted")
        assert not page.locator("#workspaceGuide").is_visible()
        assert page.locator("#welcomeGuide").count()==0
        page.locator("#libraryOpen").click();page.wait_for_function("guideDialog.open && !busy")
        assert not page.evaluate("document.body.classList.contains('library-mode')")
        assert "1 / 18" in page.locator("#guideStep").inner_text()
        assert page.locator("#guideNext").inner_text()=="我了解了"
        page.evaluate("window.guideOriginalRow=selectedId;window.guideOriginalEdits=JSON.stringify(edits)")
        def verify_step():
            page.wait_for_function("""()=>{const s=$('guideSpotlight').getBoundingClientRect(),c=$('guideCard').getBoundingClientRect();
                const targets=guideTargets().map(guideClip).filter(Boolean);
                return targets.length>0 && !$('guideSpotlight').hidden &&
                    s.width>0 && s.height>0 && c.left>=0 && c.top>=0 && c.right<=innerWidth+1 && c.bottom<=innerHeight+1 &&
                    targets.every(r=>r.left>=s.left-1 && r.top>=s.top-1 && r.right<=s.right+1 && r.bottom<=s.bottom+1);
            }""")
            assert page.locator("#guideSkip").is_visible()
        verify_step()
        page.locator("#guideNext").click();assert "2 / 18" in page.locator("#guideStep").inner_text()
        page.locator("#guideBack").click();assert "1 / 18" in page.locator("#guideStep").inner_text()
        for i in range(18):
            verify_step()
            if i==10 and os.environ.get("GUIDE_SHOT"):page.screenshot(path=os.environ["GUIDE_SHOT"])
            if i==12:
                # Clicking a highlighted real control must not modify the game.
                r=page.locator("#addBtn").bounding_box()
                page.mouse.click(r["x"]+r["width"]/2,r["y"]+r["height"]/2)
                assert page.evaluate("guideDialog.open && guideIndex===12 && JSON.stringify(edits)===guideOriginalEdits")
            page.locator("#guideNext").click()
        page.wait_for_function("!guideDialog.open && !guidePending")
        assert Bridge().dispatch("boot")["data"]["workspaceGuideSeen"]
        assert page.evaluate("selectedId===guideOriginalRow && JSON.stringify(edits)===guideOriginalEdits && undoStack.length===0")
        # Opening another project does not repeat the completed tour.
        page.locator("#homeBtn").click();page.wait_for_function("!busy && document.body.classList.contains('library-mode')")
        page.locator("#libraryOpen").click();page.wait_for_function("!busy && !document.body.classList.contains('library-mode')")
        assert not page.locator("#workspaceGuide").is_visible()
        # Replay from help stays in the current project; resize repositions the spotlight.
        page.locator("#helpBtn").click();page.locator("#reopenGuide").click();page.wait_for_function("guideDialog.open")
        page.set_viewport_size({"width":1000,"height":650})
        for i in range(14):
            verify_step();page.locator("#guideNext").click()
        verify_step()
        page.locator("#guideSkip").click();page.wait_for_function("!guideDialog.open && !guidePending")
        assert page.evaluate("!document.body.classList.contains('library-mode')")
        page.locator("#helpBtn").click();page.locator("#reopenGuide").click()
        page.wait_for_function("guideDialog.open")
        page.keyboard.press("Escape");page.wait_for_function("!guideDialog.open && !guidePending")
        assert script.read_bytes()==source
        # A fresh profile can skip immediately, including in the demo.
        studio.DATA=tmp/"fresh-data";bridge=Bridge();bridge.auto_check_updates=False
        page.close();page=browser.new_page(viewport={"width":1060,"height":720});page.set_default_timeout(10000)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        page.set_content(html);page.wait_for_function("!busy && booted")
        page.locator("#libraryDemo").click();page.wait_for_function("guideDialog.open")
        page.locator("#guideSkip").click();page.wait_for_function("!guideDialog.open && !guidePending")
        assert Bridge().dispatch("boot")["data"]["workspaceGuideSeen"]
        assert not errors,errors
        browser.close()
        print("PASS: first workspace entry, 18 spotlight steps, actual controls protected, resize, skip, replay, persistence, no source writes.")
