import sys,tempfile,shutil,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"test";shutil.copytree(studio.ROOT/"demo",root)
    script=root/"game/script.rpy"
    script.write_text("""define a = Character("Alice")
image bg classroom = "images/classroom.png"
image alice normal = "images/alice_normal.png"
image alice happy = "images/alice_happy.png"
label start:
    scene bg classroom
    show alice normal:
        zoom 0.5
        xalign 0.5
        yalign 1.0
        ease 0.8 xoffset 120
    a "First animation"
    a "Same sprite"
    show alice normal:
        zoom 0.6
        xalign 0.4
        yalign 1.0
        linear 0.8 xoffset -100
    a "Second animation"
    show alice happy
    a "Different expression"
    hide alice
    a "Hidden"
""",encoding="utf-8")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":1000});page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        row=lambda text:page.locator(".dialogue-row").filter(has_text=text)
        row("First animation").click()
        page.wait_for_function("document.querySelector('#stageSprites img')?.naturalWidth>0 && document.getElementById('stageEmpty').classList.contains('hidden')")
        page.evaluate("""window.originalSprite=document.querySelector('#stageSprites img');window.originalSrc=originalSprite.src;window.stageMutations=0;window.srcMutations=0;
        new MutationObserver(ms=>{stageMutations+=ms.filter(m=>m.type==='childList').length;srcMutations+=ms.filter(m=>m.attributeName==='src').length;}).observe(document.getElementById('stageSprites'),{childList:true,subtree:true,attributes:true,attributeFilter:['src']});""")
        for text in ["Same sprite","Second animation","First animation","Second animation"]:
            row(text).click()
            assert page.evaluate("document.querySelector('#stageSprites img')===originalSprite && originalSprite.src===originalSrc")
        assert page.evaluate("stageMutations===0 && srcMutations===0")
        assert page.evaluate("originalSprite.style.left")== "40%"
        # Open the editor for an existing animation, then play and scrub without replacing its image.
        row("Second animation").locator("[data-event-ref]").click()
        page.locator("#previewATL").click()
        page.wait_for_function("atlPreviewReady")
        page.evaluate("""window.modalImage=document.getElementById('atlPreviewImage');window.modalSrc=modalImage.src;window.modalWidth=modalImage.style.width;window.modalSrcChanges=0;
        new MutationObserver(ms=>{modalSrcChanges+=ms.length;}).observe(modalImage,{attributes:true,attributeFilter:['src']});""")
        page.locator("#atlScrub").fill("0.2")
        first=page.evaluate("modalImage.style.transform")
        page.locator("#atlScrub").fill("0.6")
        assert page.evaluate("modalImage.style.transform")!=first
        assert page.evaluate("modalImage.style.width===modalWidth && modalImage.src===modalSrc && modalSrcChanges===0")
        page.locator("#atlRestart").click()
        page.wait_for_function("Number(document.getElementById('atlScrub').value)>0.1")
        page.locator("#closeATLPreview").click()
        page.locator("#previewATL").click()
        page.wait_for_function("atlPreviewReady && document.getElementById('atlPreviewDialog').open")
        assert page.evaluate("document.getElementById('atlPreviewImage')===modalImage && modalSrcChanges===0")
        if os.environ.get("ATL_SHOT"):page.screenshot(path=os.environ["ATL_SHOT"])
        page.locator("#closeATLPreview").click()
        # Slow image replacement: old image stays mounted, and stale requests cannot win.
        page.evaluate("""()=>{window.releaseDecode=null;window.oldDecodedAsset=decodedAsset;
        decodedAsset=async a=>{if(a.rel.includes('alice_happy'))await new Promise(r=>window.releaseDecode=r);return oldDecodedAsset(a);};}""")
        row("Different expression").click()
        page.wait_for_function("!!window.releaseDecode")
        assert page.evaluate("document.querySelector('#stageSprites img')===originalSprite")
        row("Same sprite").click()
        page.evaluate("releaseDecode()")
        page.wait_for_timeout(250)
        assert page.evaluate("document.querySelector('#stageSprites img')===originalSprite")
        page.evaluate("()=>{decodedAsset=oldDecodedAsset;}")
        row("Different expression").click()
        page.wait_for_function("document.querySelector('#stageSprites img')?.alt==='alice happy'")
        row("Hidden").click()
        assert page.locator("#stageSprites img").count()==0
        # UI motion is scoped, and honors reduced-motion.
        row("First animation").locator("[data-event-ref]").first.click(button="right")
        assert page.locator("#contextMenu").evaluate("e=>getComputedStyle(e).animationName")=="ui-panel-in"
        page.emulate_media(reduced_motion="reduce")
        assert page.locator("#contextMenu").evaluate("e=>getComputedStyle(e).animationName")=="none"
        assert not errors,errors
        browser.close()
        print("PASS: stable sprite node/source, transform-only ATL, reuse on reopen, async replacement, stale-load protection, hide, reduced-motion.")
