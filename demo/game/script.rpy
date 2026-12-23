# Ren'Py Studio · 演示剧情
define a = Character("爱丽丝")
define m = Character("我")

image bg classroom = "images/classroom.png"
image bg garden = "images/garden.png"
image alice normal = "images/alice_normal.png"
image alice happy = "images/alice_happy.png"

label start:
    scene bg classroom
    with fade
    play music "audio/morning.wav" fadein 1.0
    "清晨的阳光洒进了教室。"
    show alice normal at center
    a "早上好！今天也来得很早呢。"
    m "嗯，想在上课之前和你聊一会儿。"
    a "那我们一起去花园吧？"
    menu:
        "一起去花园":
            jump garden
        "留在教室":
            a "好呀，那就在这里坐一会儿吧。"
    a "今天一定会是美好的一天。"
    stop music fadeout 1.0
    return

label garden:
    scene bg garden
    with dissolve
    show alice happy at right
    a "这里的风好舒服！"
    "树叶在微风中轻轻摇曳。"
    a "以后也一起散步吧。"
    return
