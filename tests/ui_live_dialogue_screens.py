import sys,tempfile,shutil,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
import studio
from studio import Bridge,page as html_page

with tempfile.TemporaryDirectory() as td:
    tmp=Path(td);studio.DATA=tmp/"data";root=tmp/"Live UI test";folder=root/"game/images";folder.mkdir(parents=True)
    gui=root/"game/gui";gui.mkdir()
    demo=studio.ROOT/"demo/game/images"
    shutil.copyfile(demo/"classroom.png",folder/"classroom.png")
    shutil.copyfile(demo/"garden.png",gui/"main_menu.png")
    from PIL import Image,ImageDraw
    im=Image.new("RGBA",(1280,220),(24,34,58,225));d=ImageDraw.Draw(im);d.rectangle((5,5,1274,214),outline=(154,181,221,255),width=3);im.save(gui/"textbox.png")
    src='define lan = Character("兰")\nlabel start:\n    scene classroom\n    lan "原始对话" with dissolve # keep\n    lan "第二句"\n'
    script=root/"game/script.rpy";script.write_text(src,encoding="utf-8")
    (root/"game/gui.rpy").write_text('init python:\n    gui.init(1280, 720)\ndefine gui.main_menu_background = "gui/main_menu.png"\ndefine gui.textbox_height = 220\ndefine gui.dialogue_xpos = 120\ndefine gui.dialogue_ypos = 75\ndefine gui.dialogue_width = 1040\n',encoding="utf-8")
    (root/"game/screens.rpy").write_text('''screen main_menu():
    add gui.main_menu_background
    use navigation
screen navigation():
    vbox:
        xpos 80
        yalign 0.5
        spacing 18
        textbutton _("开始游戏") action Start()
        textbutton _("设置") action ShowMenu("preferences")
        textbutton _("读档") action ShowMenu("load")
screen game_menu(title):
    add gui.main_menu_background
    frame:
        xpos 360
        ypos 80
        xsize 850
        ysize 560
        background "#202b48"
        vbox:
            spacing 18
            label title
            transclude
    use navigation
screen preferences():
    use game_menu(_("设置")):
        text _("显示模式")
        hbox:
            textbutton _("窗口")
            textbutton _("全屏")
        text _("音乐音量")
        bar
screen save():
    use game_menu(_("存档")):
        grid 3 2:
            spacing 10
            for i in range(6):
                button:
                    has vbox
                    add FileScreenshot(i)
                    text FileTime(i)
screen load():
    use save
screen say(who, what):
    window:
        id "window"
        if who is not None:
            text who id "who":
                xpos 100
                ypos 20
        text what id "what"
style window:
    xalign 0.5
    yalign 1.0
    xfill True
    ysize gui.textbox_height
    background Image("gui/textbox.png")
style say_dialogue:
    size 32
    color "#ffffff"
style say_label:
    size 30
    color "#b5dcff"
''',encoding="utf-8")
    bridge=Bridge();bridge.auto_check_updates=False;bridge.workspace_guide_seen=True;assert bridge.live_write
    bridge._dialog=lambda kind,**kw:str(root) if kind=="FOLDER" else None
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=shutil.which("chromium"),headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":1000});page.set_default_timeout(8000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.expose_function("pythonDispatch",lambda op,d:bridge.dispatch(op,d))
        html=html_page().replace("<script>",'<script>window.pywebview={api:{dispatch:(op,d)=>window.pythonDispatch(op,d)}};</script><script>',1)
        page.set_content(html);page.wait_for_function("booted && !document.body.classList.contains('busy')")
        page.locator("#libraryOpen").click();page.wait_for_selector(".dialogue-row.active")
        assert not page.locator("#gameSayToggle").is_checked()
        page.locator("#gameSayToggle").check()
        page.wait_for_selector('#gameSayLayer [data-screen-id="what"]')
        page.locator(".dialogue-row").first.locator(".say-text").dblclick()
        page.locator("#dialogueEditText").fill('新对话 "引号"\n第二行')
        if os.environ.get("DIALOGUE_SCREENSHOT"):page.screenshot(path=os.environ["DIALOGUE_SCREENSHOT"])
        page.locator("#applyDialogueText").click()
        page.wait_for_function("!hasUnsaved() && !livePromise")
        assert 'lan "新对话 \\"引号\\"\\n第二行" with dissolve # keep' in script.read_text()
        assert "新对话" in page.locator('#gameSayLayer [data-screen-id="what"]').inner_text()
        if os.environ.get("SAY_SCREENSHOT"):page.screenshot(path=os.environ["SAY_SCREENSHOT"])
        page.locator("#undoBtn").click();page.wait_for_function("!hasUnsaved() && !livePromise")
        assert script.read_text()==src
        page.locator("#redoBtn").click();page.wait_for_function("!hasUnsaved() && !livePromise")
        assert "新对话" in script.read_text()
        page.locator('[data-type="pause"]').click();page.locator("#field-duration").fill("1.5");page.locator("#addBtn").click()
        page.wait_for_function("!hasUnsaved() && !livePromise")
        assert "pause 1.5" in script.read_text()
        page.locator("#gameScreensBtn").click();page.wait_for_selector("#gameScreenStage .screen-button")
        assert "开始游戏" in page.locator("#gameScreenStage").inner_text()
        page.wait_for_function("document.querySelector('#gameScreenStage img')?.naturalWidth>0")
        if os.environ.get("MENU_SCREENSHOT"):page.screenshot(path=os.environ["MENU_SCREENSHOT"])
        page.locator("#gameScreenSelect").select_option("preferences")
        page.wait_for_function("document.getElementById('gameScreenStage').innerText.includes('音乐音量')")
        if os.environ.get("PREFERENCES_SCREENSHOT"):page.screenshot(path=os.environ["PREFERENCES_SCREENSHOT"])
        page.locator("#gameScreenSelect").select_option("save")
        page.wait_for_function("document.querySelectorAll('#gameScreenStage .screen-slot-image').length===6")
        if os.environ.get("SAVE_SCREENSHOT"):page.screenshot(path=os.environ["SAVE_SCREENSHOT"])
        page.locator("#closeGameScreens").click()
        # External edits must not be overwritten by subsequent autosave.
        script.write_text("external edit",encoding="utf-8")
        page.locator("#undoBtn").click();page.wait_for_function("!!liveError")
        assert script.read_text()=="external edit"
        assert "写入失败" in page.locator("#dirtyText").inner_text()
        assert not errors,errors
        browser.close()
        print("PASS: dialogue edit, original RPY live write, undo/redo, event live write, real say/main menu/preferences/save preview, external conflict protection.")
