"""Validate editor-generated events and insert without rewriting original code."""
import re
from rpy_parser import read_string
from collections import defaultdict

NAME=r"[^\W\d][\w-]*(?: +(?!as\b|at\b|with\b|zorder\b|onlayer\b|behind\b)[\w-]+)*"
TAG=r"[^\W\d]\w*"
PATH=r'"(?:[^"\\\r\n\x00]|\\["\\])*"'
POS=r"(?:left|center|right|truecenter)"
NUM=r"(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?"
TRANSITIONS=('dissolve', 'fade', 'move', 'ease', 'pixellate', 'zoomin', 'zoomout', 'zoominout', 'hpunch', 'vpunch', 'blinds', 'squares', 'irisin', 'irisout', 'moveinleft', 'moveinright', 'moveintop', 'moveinbottom', 'moveoutleft', 'moveoutright', 'moveouttop', 'moveoutbottom', 'easeinleft', 'easeinright', 'easeintop', 'easeinbottom', 'easeoutleft', 'easeoutright', 'easeouttop', 'easeoutbottom', 'wipeleft', 'wiperight', 'wipeup', 'wipedown', 'slideleft', 'slideright', 'slideup', 'slidedown', 'slideawayleft', 'slideawayright', 'slideawayup', 'slideawaydown', 'pushleft', 'pushright', 'pushup', 'pushdown', 'None')
TRANSITION=rf"(?:{'|'.join(TRANSITIONS)}|Dissolve\({NUM}\)|Fade\({NUM}, {NUM}, {NUM}\))"
WITH=rf"(?: with {TRANSITION})?"
RULES={
    "scene":rf"scene (?:{NAME}|expression {PATH}){WITH}",
    "show":rf"show (?:{NAME}(?: as {TAG})?|expression {PATH} as {TAG})(?: at {POS})?(?: zorder -?\d{{1,4}})?{WITH}",
    "hide":rf"hide {TAG}{WITH}",
    "music":rf"play music {PATH}(?: fadein {NUM})?",
    "sound":rf"play sound {PATH}",
    "voice":rf"voice {PATH}",
    "stop":rf"stop music(?: fadeout {NUM})?",
    "with":rf"with {TRANSITION}",
    "pause":rf"pause {NUM}",
}

# A deliberately finite ATL subset: no evaluation of expressions or nested blocks.
ATL_NUMBER=r"-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?"
ATL_PROPERTIES={"xalign":(-5,5),"yalign":(-5,5),"zoom":(0.001,20),"xzoom":(-20,20),"yzoom":(-20,20),
                "xoffset":(-100000,100000),"yoffset":(-100000,100000),"alpha":(0,1),"rotate":(-36000,36000)}
ATL_WARPERS={"linear","ease","easein","easeout"}
def atl_number(s,lo,hi):
    if not re.fullmatch(ATL_NUMBER,s):raise ValueError("ATL 仅支持数值")
    n=float(s)
    if not lo<=n<=hi:raise ValueError("ATL 数值超出范围")
    return n

def validate_atl(lines):
    if not 1<=len(lines)<=100:raise ValueError("ATL 动画步骤数量超出范围")
    total=0
    for i,line in enumerate(lines):
        if not line.startswith("    ") or line[4:5].isspace():raise ValueError("ATL 仅支持单层缩进")
        t=line[4:].split()
        if not t:raise ValueError("ATL 步骤为空")
        if t==["repeat"]:
            if i!=len(lines)-1 or total<=0:raise ValueError("循环必须位于最后，且包含有时长的步骤")
            continue
        if t[0]=="pause":
            if len(t)!=2:raise ValueError("ATL 等待格式错误")
            total+=atl_number(t[1],0,600);continue
        animated=t[0] in ATL_WARPERS
        if animated:
            if len(t)<4:raise ValueError("ATL 插值缺少属性")
            total+=atl_number(t[1],0,600);t=t[2:]
        seen=set()
        while t:
            prop=t.pop(0)
            if prop not in ATL_PROPERTIES or prop in seen or not t:raise ValueError("不支持或重复的 ATL 属性")
            seen.add(prop);lo,hi=ATL_PROPERTIES[prop]
            def value():
                if not t:raise ValueError("ATL 缺少数值")
                s=t.pop(0);atl_number(s,lo,hi)
                if prop.endswith("offset") and not re.fullmatch(r"-?\d+",s):raise ValueError("像素偏移必须为整数")
            value();knots=0
            while t and t[0]=="knot":
                t.pop(0);knots+=1
                if not animated or prop not in ("xalign","yalign","xoffset","yoffset") or knots>2:raise ValueError("仅支持位置属性的一或两个曲线控制点")
                value()

def validate_event(event):
    if not isinstance(event,dict):raise ValueError("事件格式错误")
    k=event.get("kind");code=event.get("code")
    if k not in RULES or not isinstance(code,str) or len(code)>16000 or "\r" in code or "\x00" in code:
        raise ValueError("不支持的演出指令："+str(code)[:120])
    lines=code.split("\n");head=lines[0]
    if len(lines)>1:
        if k not in ("show","scene") or not head.endswith(":"):raise ValueError("仅 show / scene 支持 ATL")
        validate_atl(lines[1:]);head=head[:-1]
    if not re.fullmatch(RULES[k],head):
        raise ValueError("不支持的演出指令："+str(code)[:120])
    return code

def original_code(ev):
    return ev.get("atlCode",ev["code"])

def check_replacement(row,key,ev):
    old=next((x for x in row["original"] if str(x["start"])==key),None)
    if old is None or not old.get("sourceSafe") or not isinstance(old.get("end"),int):
        raise ValueError("原始事件无法安全修改，请在源码中编辑")
    if ev is None:return old
    validate_event({"kind":old["kind"],"code":original_code(old)})
    if ev.get("kind")!=old["kind"] and {ev.get("kind"),old["kind"]}!={"show","hide"}:raise ValueError("仅显示与隐藏立绘之间支持切换事件类型")
    validate_event(ev)
    return old

def validate_dialogue(row,value):
    span=row.get("textSpan")
    if not row.get("editable",True) or not span:raise ValueError("该对话无法安全修改")
    if not isinstance(value,str) or len(value)>100000 or any(ord(c)<32 and c not in "\n\t" for c in value):
        raise ValueError("对话文本无效或过长")
    try:value.encode("utf-8")
    except UnicodeError:raise ValueError("对话包含无效 Unicode")
    return '"'+value.replace("\\","\\\\").replace('"','\\"').replace("\n","\\n").replace("\t","\\t")+'"'

def deleted_dialogue(text,row,nl):
    validate_dialogue(row,"")
    raw=text[row["start"]:row["end"]]
    comments=[];i=0
    while i<len(raw):
        if raw[i] in "\"'":
            st=read_string(raw,i)
            if st is None:raise ValueError("无法安全删除该对话")
            i=st[1];continue
        if raw[i]=="#":
            end=i
            while end<len(raw) and raw[end] not in "\r\n":end+=1
            comments.append(raw[i:end]);i=end;continue
        i+=1
    suffix=nl if raw.endswith(("\r","\n")) else ""
    indent=row["indent"]
    # No interaction; preserve validity even when a block had one statement.
    return indent+"pass"+(" "+comments[0] if comments else "")+("".join(nl+indent+x for x in comments[1:]))+suffix

def validate_edits(files,edits):
    if not isinstance(edits,dict):raise ValueError("修改数据格式错误")
    if any(not isinstance(key,str) for key in edits):raise ValueError("修改数据格式错误")
    paths={key.rsplit("@",1)[0] for key in edits}
    valid={r["id"]:r for path in paths if path in files for r in files[path].parsed["rows"] if r.get("editable",True)}
    for key,entry in edits.items():
        if key not in valid:raise ValueError("对话已失效，请重新打开工程")
        if not isinstance(entry,dict) or not {"before","after"}<=set(entry)<={"before","after","replace","text","deleteText"}:raise ValueError("事件格式错误")
        for p in ("before","after"):
            if not isinstance(entry[p],list) or len(entry[p])>500:raise ValueError("事件数量超出限制")
            for ev in entry[p]:validate_event(ev)
        if "text" in entry:validate_dialogue(valid[key],entry["text"])
        if "deleteText" in entry:
            if entry["deleteText"] is not True or "text" in entry:raise ValueError("删除对话格式错误")
            validate_dialogue(valid[key],"")
        repl=entry.get("replace",{})
        if not isinstance(repl,dict) or len(repl)>500:raise ValueError("修改事件格式错误")
        for start,ev in repl.items():
            if ev is not None and not isinstance(ev,dict):raise ValueError("修改事件格式错误")
            check_replacement(valid[key],start,ev)

def patch_text(text,rows,edits):
    nl="\r\n" if "\r\n" in text else "\n" if "\n" in text else "\r" if "\r" in text else "\n"
    inserts=defaultdict(list);replacements={}
    def render(indent,ev):
        return nl.join(indent+line for line in validate_event(ev).split("\n"))
    for r in rows:
        e=edits.get(r["id"])
        if not e:continue
        if r.get("editable",True) is False:raise ValueError("翻译对话仅供浏览，不能写回")
        if e.get("deleteText") is True:
            replacements[r["start"]]=(r["end"],deleted_dialogue(text,r,nl))
        elif "text" in e:
            literal=validate_dialogue(r,e["text"]);start,end=r["textSpan"]
            replacements[start]=(end,literal)
        for start,ev in e.get("replace",{}).items():
            old=check_replacement(r,start,ev)
            if old["start"] in replacements:raise ValueError("重复修改原始事件")
            end=old["end"]
            suffix=nl if text[end-1:end] in ("\r","\n") else ""
            replacements[old["start"]]=(end,render(old["indent"],ev)+suffix if ev is not None else "")
        for pos,offset,order in (("before",r["start"],1),("after",r["end"],0)):
            if not e[pos]:continue
            prefix=nl if pos=="after" and offset and text[offset-1] not in "\r\n" else ""
            body=prefix+"".join(render(r["indent"],ev)+nl for ev in e[pos])
            inserts[offset].append((order,body))
    for offset in sorted(set(inserts)|set(replacements),reverse=True):
        if offset in replacements:
            end,body=replacements[offset]
            text=text[:offset]+body+text[end:]
        if offset in inserts:
            text=text[:offset]+"".join(v for _,v in sorted(inserts[offset],key=lambda x:x[0]))+text[offset:]
    return text
