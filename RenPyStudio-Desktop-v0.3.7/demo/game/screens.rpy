# Demo UI: a small real Screen Language example.
define gui.main_menu_background = "images/garden.png"
define gui.game_menu_background = "images/garden.png"
define gui.textbox_height = 250
define gui.dialogue_xpos = 150
define gui.dialogue_ypos = 90
define gui.dialogue_width = 1620

screen main_menu():
    tag menu
    add gui.main_menu_background
    frame:
        xpos 80
        yalign 0.5
        xsize 520
        padding (35, 35)
        background Solid("#18243cdd")
        vbox:
            spacing 22
            text "清晨的约定":
                size 56
                color "#ffffff"
            use demo_navigation

screen demo_navigation():
    vbox:
        spacing 18
        textbutton "开始游戏" action Start()
        textbutton "设置" action ShowMenu("preferences")
        textbutton "存档" action ShowMenu("save")
        textbutton "读档" action ShowMenu("load")

screen demo_menu(title):
    tag menu
    add gui.game_menu_background
    frame:
        xpos 80
        yalign 0.5
        xsize 400
        padding (35, 35)
        background Solid("#18243cdd")
        use demo_navigation
    frame:
        xpos 540
        ypos 100
        xsize 1280
        ysize 880
        padding (45, 45)
        background Solid("#18243cee")
        vbox:
            spacing 25
            text title:
                size 52
            transclude

screen preferences():
    tag menu
    use demo_menu("设置"):
        text "显示模式"
        hbox:
            spacing 30
            textbutton "窗口" action Preference("display", "window")
            textbutton "全屏" action Preference("display", "fullscreen")
        text "音乐音量"
        bar value Preference("music volume")
        textbutton "返回" action Return()

screen save():
    tag menu
    use demo_menu("存档"):
        grid 3 2:
            spacing 24
            for i in range(6):
                button:
                    action FileSave(i + 1)
                    has vbox
                    add FileScreenshot(i + 1)
                    text FileTime(i + 1, empty="空存档")
        textbutton "返回" action Return()

screen load():
    tag menu
    use demo_menu("读档"):
        grid 3 2:
            spacing 24
            for i in range(6):
                button:
                    action FileLoad(i + 1)
                    has vbox
                    add FileScreenshot(i + 1)
                    text FileTime(i + 1, empty="空存档")
        textbutton "返回" action Return()

screen say(who, what):
    window:
        id "window"
        if who is not None:
            text who id "who":
                xpos 150
                ypos 25
        text what id "what"

style window:
    xalign 0.5
    yalign 1.0
    xfill True
    ysize gui.textbox_height
    background Solid("#18243cdd")

style say_label:
    size 42
    color "#b5dcff"

style say_dialogue:
    xpos gui.dialogue_xpos
    ypos gui.dialogue_ypos
    xsize gui.dialogue_width
    size 40
    color "#ffffff"
