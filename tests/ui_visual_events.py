import sys,tempfile,shutil,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"Lan test";folder=root/"game/images/lan";folder.mkdir(parents=True)
    demo=studio.ROOT/"demo/game/images"
    source='''define lan = Character("兰")
image lan special = "images/lan/lan happy.png"
label start:
    scene bg classroom
    show lan happy at left with dissolve
    lan "今天的天气真好。"
    show lan happy2 with Dissolve(0.8)
    lan "我们一起练习吉他吧。"
    hide lan with moveoutleft
    "她离开了。"
'''
    script=root/"game/script.rpy";script.write_text(source,encoding="utf-8")
    for name,src in [("lan happy.png","alice_happy.png"),("lan happy2.png","alice_normal.png"),("lan happy guitar.png","alice_happy.png")]:
        shutil.copyfile(demo/src,folder/name)
    shutil.copyfile(demo/"classroom.png",root/"game/images/bg classroom.png")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;bridge.live_write=False;bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":1000});page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        assert "lan happy · 逐渐显示" in page.locator("#dialogueList").inner_text()
        assert "lan happy2 · 逐渐显示（0.8秒）" in page.locator("#dialogueList").inner_text()
        assert "lan · 向左侧滑出" in page.locator("#dialogueList").inner_text()
        assert page.evaluate('describeEvent({kind:"show",code:\'show expression "images/with dissolve.png" as test with fade\'})')=="images/with dissolve.png · 黑场淡出淡入"
        assert "自定义转场" in page.evaluate('describeEvent({kind:"show",code:"show lan happy with special_fx"})')
        page.locator('[data-type="show"]').click()
        assert page.locator("#eventFields datalist, #eventFields select").count()==0
        assert page.locator("#field-state").is_disabled()
        page.locator("#field-role").click()
        assert page.locator("#pickerList [data-pick]").count()==1
        assert "lan" in page.locator("#pickerList").inner_text()
        page.locator("#pickerSearch").fill("lan");page.locator("#pickerSearch").press("Enter")
        page.locator("#field-state").click()
        assert "happy guitar" in page.locator("#pickerList").inner_text()
        assert "happy2" in page.locator("#pickerList").inner_text()
        if os.environ.get("STUDIO_STATE_SCREENSHOT"):page.screenshot(path=os.environ["STUDIO_STATE_SCREENSHOT"])
        page.locator("#pickerSearch").fill("guitar");page.locator("#pickerSearch").press("Enter")
        assert page.locator("#field-state").inner_text().strip().startswith("happy guitar")
        page.locator("#field-placement").click();page.locator("#pickerList [data-pick]").filter(has_text="保持原位置").click()
        page.locator("#field-visualTransition").click()
        page.locator("#pickerSearch").fill("Dissolve")
        page.locator("#pickerList [data-pick]").filter(has_text="自定义渐显").click()
        page.locator("#field-transitionDuration").fill("0.8")
        assert page.locator("#commandPreview").inner_text()=="show lan happy guitar with Dissolve(0.8)"
        page.locator("#addBtn").click()
        assert "lan happy guitar · 逐渐显示（0.8秒）" in page.locator("#dialogueList").inner_text()
        if os.environ.get("STUDIO_VISUAL_SCREENSHOT"):
            page.locator("#toast").evaluate("e=>e.classList.add('hidden')")
            page.screenshot(path=os.environ["STUDIO_VISUAL_SCREENSHOT"])
        page.locator('[data-position="after"]').click();page.locator('[data-type="hide"]').click()
        page.locator("#field-role").click();page.locator("#pickerSearch").fill("lan");page.locator("#pickerSearch").press("Enter")
        page.locator("#field-visualTransition").click()
        page.locator("#pickerSearch").fill("moveoutleft")
        page.locator("#pickerSearch").press("Enter")
        assert page.locator("#commandPreview").inner_text()=="hide lan with moveoutleft"
        page.locator("#addBtn").click()
        page.locator("#sourceBtn").click()
        page.wait_for_function("document.getElementById('sourceText').value.includes('show lan happy guitar with Dissolve(0.8)')")
        text=page.locator("#sourceText").input_value()
        assert '    show lan happy guitar with Dissolve(0.8)\n    lan "今天的天气真好。"\n    hide lan with moveoutleft\n' in text
        page.locator("#closeSource").click()
        page.locator("#saveBtn").click();page.locator("#confirmOk").click()
        page.wait_for_function("!document.body.classList.contains('busy') && document.getElementById('saveBtn').disabled")
        assert "show lan happy guitar with Dissolve(0.8)" in script.read_text(encoding="utf-8")
        assert not errors,errors
        browser.close()
        print("PASS: semantic imported and staged effects, grouped role/state, search and keyboard, custom duration, position retention, inline hide transition, source and safe save.")
