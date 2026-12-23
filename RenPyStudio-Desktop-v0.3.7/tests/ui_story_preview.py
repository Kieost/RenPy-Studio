import sys,tempfile,shutil,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"test";shutil.copytree(studio.ROOT/"demo",root)
    script=root/"game/script.rpy"
    source="""define a = Character("Alice")
image bg classroom = "images/classroom.png"
image alice normal = "images/alice_normal.png"
image alice happy = "images/alice_happy.png"
label start:
    scene bg classroom
    show alice normal:
        zoom 0.5
        xalign 0.3
        linear 1.2 xalign 0.7
    a "First"
    a "Same"
    show alice happy with Dissolve(0.2)
    a "Changed"
    hide alice with Dissolve(0.3)
    a "Hidden"
    show alice normal at left
    with moveinleft
    a "Again"
    if flag:
        a "Branch"
    a "Outside"
label other:
    scene bg classroom with Fade(0.1, 0.1, 0.1)
    show alice normal:
        xalign 0.3
        linear 0.2 xalign 0.7
        repeat
    a "Other"
    pause 0.2
    hide alice with Dissolve(0.1)
"""
    script.write_bytes(source.encode("utf-8"))
    bridge=Bridge();bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1500,"height":1050});page.set_default_timeout(10000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("!busy && booted")
        assert page.locator("#welcomeGuide").is_visible()
        assert "1 / 4" in page.locator("#guideStep").inner_text()
        page.locator("#guideNext").click();assert "2 / 4" in page.locator("#guideStep").inner_text()
        page.locator("#guideBack").click();assert "1 / 4" in page.locator("#guideStep").inner_text()
        if os.environ.get("GUIDE_SHOT"):page.screenshot(path=os.environ["GUIDE_SHOT"])
        page.locator("#guideSkip").click();page.wait_for_function("guideSeen && !guidePending")
        assert page.locator("#welcomeGuide").is_hidden()
        assert Bridge().dispatch("boot")["data"]["guideSeen"]
        page.locator("#libraryGuide").click();assert page.locator("#welcomeGuide").is_visible()
        page.locator("#guideSkip").click();page.wait_for_function("!guidePending")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        page.locator("#storyPlayBtn").click()
        page.wait_for_function("storyPreview && !storyPreview.busy && storyPreview.motions.has('alice')")
        page.wait_for_function("document.querySelector('#stageSprites img')?.naturalWidth>0")
        page.evaluate("window.storySprite=document.querySelector('#stageSprites img');window.startTransform=storySprite.style.transform")
        page.wait_for_function("storySprite.style.transform!==startTransform")
        page.locator("#stage").click(position={"x":40,"y":40})
        page.wait_for_function("selectedRow().text==='Same' && !storyPreview.busy")
        assert page.evaluate("document.querySelector('#stageSprites img')===storySprite")
        page.wait_for_function("storyPreview.motions.get('alice').done")
        assert abs(page.evaluate("storyPreview.state.sprites.alice.atl.xalign")-.7)<.001
        page.locator("#stage").press("Space")
        page.wait_for_function("selectedRow().text==='Changed' && !storyPreview.busy")
        assert page.locator("#stageSprites img").get_attribute("alt")=="alice happy"
        page.locator("#stage").click(position={"x":40,"y":40})
        page.wait_for_function("document.querySelector('#stageSprites .story-ghost')!==null")
        page.wait_for_function("selectedRow().text==='Hidden' && !storyPreview.busy")
        assert page.locator("#stageSprites img").count()==0
        page.locator("#stage").click(position={"x":40,"y":40})
        page.wait_for_function("selectedRow().text==='Again' && !storyPreview.busy")
        assert page.locator("#stageSprites img").count()==1
        assert "分支" in page.locator("#previewNote").inner_text()
        if os.environ.get("STORY_SHOT"):page.screenshot(path=os.environ["STORY_SHOT"])
        page.locator("#stage").click(position={"x":40,"y":40})
        page.wait_for_function("storyPreview.ended")
        assert page.evaluate("selectedRow().text==='Again'")
        page.locator("#storyPlayBtn").click();assert page.evaluate("storyPreview===null")
        # Static click starts playback and advances without replaying the current line.
        page.locator(".dialogue-row").filter(has_text="First").click()
        page.locator("#stage").click(position={"x":40,"y":40})
        page.wait_for_function("selectedRow().text==='Same' && !storyPreview.busy")
        # Timeline selection cancels pending transitions and restores static mode.
        page.locator("#stage").click(position={"x":40,"y":40})
        page.wait_for_function("storyPreview.busy")
        page.locator(".dialogue-row").filter(has_text="First").click()
        page.wait_for_function("storyPreview===null")
        page.wait_for_timeout(400)
        assert page.evaluate("selectedRow().text==='First'")
        assert page.locator(".story-ghost").count()==0
        # Unsaved in-memory edits are rehearsed in source order, not written.
        page.evaluate("""()=>{const rows=currentFile().parsed.rows;
          edits[rows[0].id]={before:[],after:[{kind:'hide',code:'hide alice with Dissolve(0.1)'}]};
          edits[rows[1].id]={before:[{kind:'show',code:'show alice normal at right'}],after:[],deleteText:true};
          edits[rows[2].id]={before:[{kind:'show',code:'show alice normal at left'}],after:[]};
          window.storyEdits=JSON.stringify(edits);filterMemo=null;renderAll(false);
        }""")
        page.locator("#stage").click(position={"x":40,"y":40})
        page.wait_for_function("selectedRow().text==='Changed' && !storyPreview.busy")
        assert page.evaluate("storyPreview.state.sprites.alice.target==='alice normal' && storyPreview.state.sprites.alice.placement==='left'")
        assert page.evaluate("JSON.stringify(edits)===storyEdits")
        page.locator("#storyPlayBtn").click()
        page.evaluate("()=>{edits={};filterMemo=null;renderAll(false);selectRow(currentFile().parsed.rows.at(-1).id);}")
        page.locator("#storyPlayBtn").click()
        page.wait_for_function("storyPreview && !storyPreview.busy && storyPreview.motions.get('alice')?.repeat")
        assert page.evaluate("document.getElementById('storyCurtain').style.opacity==='0'")
        page.wait_for_timeout(500)
        assert page.evaluate("!storyPreview.motions.get('alice').done")
        page.locator("#stage").click(position={"x":40,"y":40})
        page.wait_for_function("storyPreview.ended")
        assert page.locator("#stageSprites img").count()==0
        page.locator("#storyPlayBtn").click()
        page.emulate_media(reduced_motion="reduce")
        page.locator("#storyPlayBtn").click()
        page.wait_for_function("storyPreview && !storyPreview.busy")
        assert page.evaluate("storyPreview.motions.size===0")
        page.locator("#storyPlayBtn").click()
        assert script.read_bytes()==source.encode("utf-8")
        assert not errors,errors
        browser.close()
        print("PASS: persistent onboarding, click/keyboard advance, ATL continuity, dissolve/show/hide, branch stop, cancellation, no source writes.")
