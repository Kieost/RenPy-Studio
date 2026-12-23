import os,sys,tempfile,shutil,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"appdata"
    root=tmp/"Stress project";images=root/"game/images";images.mkdir(parents=True)
    (root/"game/script.rpy").write_text('label start:\n    scene expression "images/bg_0000.png"\n    "First line"\n    "Second line"\n')
    raw=(studio.ROOT/"demo/game/images/classroom.png").read_bytes()
    for i in range(2000):(images/f"bg_{i:04}.png").write_bytes(raw)
    (images/"gui").mkdir();(images/"gui/button.png").write_bytes(raw)
    sdk=tmp/"sdk";sdk.mkdir();(sdk/"renpy.exe").write_bytes(b"fixture")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge.live_write=False;folders=iter([str(root),str(sdk)])
    bridge._dialog=lambda kind,**kw:next(folders) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":900});page.set_default_timeout(8000)
        errors=[];native=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("dialog",lambda d:(native.append(d.message),d.dismiss()))
        def dispatch(op,d):
            if op=="close":return {"ok":True,"data":True}
            return bridge.dispatch(op,d)
        page.expose_function("pythonDispatch",dispatch)
        shim='''<script>window.thumbLog=[];window.thumbConcurrent=0;window.thumbMax=0;
        window.pywebview={api:{dispatch:async(op,d)=>{
          if(op==="thumbnail"){window.thumbLog.push({path:d.path,time:performance.now()});window.thumbConcurrent++;window.thumbMax=Math.max(window.thumbMax,window.thumbConcurrent);await new Promise(r=>setTimeout(r,240));}
          try{return await window.pythonDispatch(op,d);}finally{if(op==="thumbnail")window.thumbConcurrent--;}
        }}};</script>'''
        html=html_page().replace("<script>",shim+"<script>",1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        assert "2000 素材" in page.locator("#assetCount").inner_text()
        initial=page.locator(".asset-card").count()
        assert 0<initial<40,initial
        page.wait_for_function("thumbLog.length>0")
        scroll=page.evaluate('''async()=>{
          const grid=document.getElementById("assetGrid"),start=thumbLog.length;
          let maxNodes=0;
          for(let i=1;i<=24;i++){
            grid.scrollTop=(grid.scrollHeight-grid.clientHeight)*i/24;
            await new Promise(r=>setTimeout(r,30));
            maxNodes=Math.max(maxNodes,document.querySelectorAll(".asset-card").length);
          }
          return {newRequests:thumbLog.length-start,maxNodes};
        }''')
        assert scroll["newRequests"]<=1,scroll
        assert scroll["maxNodes"]<40,scroll
        page.wait_for_function("document.querySelector('[title=\"images/bg_1999.png\"] img')?.naturalWidth>0")
        assert page.evaluate("thumbMax")==1
        def drag(id,dx,dy):
            box=page.locator("#"+id).bounding_box();x=box["x"]+box["width"]/2;y=box["y"]+box["height"]/2
            page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=12);page.mouse.up()
            page.wait_for_timeout(220)
        def dims():
            return page.evaluate('''()=>Object.fromEntries([["left",".sidebar"],["right",".inspector"],["files","#fileTree"],["preview",".preview-wrap"]].map(([k,s])=>[k,Math.round(document.querySelector(s).getBoundingClientRect()[["left","right"].includes(k)?"width":"height"])]))''')
        before=dims()
        drag("splitLeft",100,0);drag("splitRight",-50,0);drag("splitFiles",0,55);drag("splitPreview",0,-70)
        after=dims()
        assert after["left"]>=before["left"]+95,(before,after)
        assert after["right"]>=before["right"]+45,(before,after)
        assert after["files"]>=before["files"]+50,(before,after)
        assert after["preview"]<=before["preview"]-65,(before,after)
        page.wait_for_function("!layoutPending")
        page.wait_for_timeout(250)
        saved=json.loads((studio.DATA/"settings.json").read_text())["layout"]
        assert saved==after,(saved,after)
        page.locator("#sdkBtn").click();page.locator("#chooseSdkBtn").click()
        page.wait_for_function("document.getElementById('sdkLocation').textContent.includes('renpy.exe')")
        page.locator("#okSettings").click()
        page.locator('[data-type="pause"]').click();page.locator("#field-duration").fill("0.5");page.locator("#addBtn").click()
        page.locator("#saveBtn").click();page.wait_for_selector("#confirmDialog[open]")
        if os.environ.get("STUDIO_DIALOG_SCREENSHOT"):page.screenshot(path=os.environ["STUDIO_DIALOG_SCREENSHOT"])
        page.keyboard.press("Escape");assert not page.locator("#confirmDialog").is_visible()
        assert "pause 0.5" not in (root/"game/script.rpy").read_text()
        page.locator("#homeBtn").click();page.locator("#confirmCancel").click()
        assert not page.locator("#library").is_visible()
        page.locator("#saveBtn").click();page.locator("#confirmOk").click()
        page.wait_for_function("!document.body.classList.contains('busy') && document.getElementById('saveBtn').disabled")
        assert "pause 0.5" in (root/"game/script.rpy").read_text()
        page.locator("#homeBtn").click();page.wait_for_selector("[data-recent]")
        bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge.live_write=False;page.close();page=browser.new_page(viewport={"width":1440,"height":900});page.set_default_timeout(8000)
        page.on("pageerror",lambda e:errors.append(str(e)));page.on("dialog",lambda d:(native.append(d.message),d.dismiss()))
        page.expose_function("pythonDispatch",dispatch);page.set_content(html)
        page.wait_for_selector("[data-recent]");page.locator("[data-recent]").click();page.wait_for_selector(".dialogue-row.active")
        assert dims()==after,(dims(),after)
        page.locator("#toast").evaluate("e=>e.classList.add('hidden')")
        if os.environ.get("STUDIO_WORKBENCH_SCREENSHOT"):
            page.wait_for_function("document.querySelector('[title=\\\"images/bg_0000.png\\\"] img')?.naturalWidth>0")
            page.wait_for_timeout(1200)
            page.screenshot(path=os.environ["STUDIO_WORKBENCH_SCREENSHOT"])
        page.locator("#splitLeft").dblclick();assert dims()["left"]==210
        page.locator("#sdkBtn").click();page.locator("#resetLayoutBtn").click();page.locator("#okSettings").click()
        assert dims()==before,(dims(),before)
        page.set_viewport_size({"width":1060,"height":720});page.wait_for_timeout(250)
        assert page.locator("#dialogueList").evaluate("e=>e.clientHeight")>60
        assert page.locator("#assetGrid").evaluate("e=>e.clientHeight")>70
        page.set_viewport_size({"width":1440,"height":900});page.wait_for_timeout(250)
        page.evaluate("window.requestStudioClose();void 0")
        page.wait_for_selector("#confirmDialog[open]");page.locator("#confirmCancel").click()
        assert not native,native
        assert not errors,errors
        browser.close()
        print(f"PASS: 2000 images, initial {initial} cards, max {scroll['maxNodes']} during rapid scroll, {scroll['newRequests']} new requests while scrolling; four splitters, persistence, reset, app dialogs, SDK, safe save and restart.")
