"""Conservative Ren'Py source scanner. Never executes project code."""
from __future__ import annotations
import re

RESERVED=set("define default image layeredimage label jump call return menu if elif else while for python init screen transform style translate test testcase show hide scene with play queue stop voice pause window nvl $ pass extend renpy camera say text textbutton add use on key timer bar vbar frame fixed hbox vbox grid viewport button imagemap hotspot input".split())
EVENTS=[(r"^scene(?:\s|$)","scene"),(r"^show\s+(?!screen\b)","show"),(r"^hide\s+(?!screen\b)","hide"),(r"^play\s+music\b","music"),(r"^play\s+sound\b","sound"),(r"^voice\s","voice"),(r"^stop\s+music\b","stop"),(r"^with\s","with"),(r"^pause(?:\s|$)","pause")]
def event_kind(code):
    return next((k for p,k in EVENTS if re.match(p,code)),None)

def logical_lines(text):
    """Yield logical statements with original character offsets, including EOL."""
    current=None
    q=""; depth=0
    for i,m in enumerate(re.finditer(r"[^\r\n]*(?:\r\n|\r|\n|$)",text),1):
        raw=m.group()
        if not raw: continue
        body=raw.rstrip("\r\n")
        if current is None:
            current=dict(start=m.start(),end=m.end(),line=i,indent=re.match(r"[ \t]*",body).group(),code="",closed=True)
            q="";depth=0
        clean=[];j=0;comment=False
        while j<len(body):
            c=body[j]
            if q:
                if c=="\\":
                    clean.append(body[j:j+2]);j+=2;continue
                if body.startswith(q,j):
                    clean.append(q);j+=len(q);q="";continue
                clean.append(c);j+=1;continue
            if c=="#":comment=True;break
            if c in "\"'":
                q=c*3 if body.startswith(c*3,j) else c
                clean.append(q);j+=len(q);continue
            if c in "([{":depth+=1
            elif c in ")]}":depth=max(0,depth-1)
            clean.append(c);j+=1
        cleaned="".join(clean)
        current["code"]+=("\n" if current["code"] else "")+cleaned
        current["end"]=m.end()
        if not q and depth==0 and not (not comment and cleaned.rstrip().endswith("\\")):
            yield current;current=None
    if current is not None:
        current["closed"]=False;yield current

def read_string(s,start=0):
    if start>=len(s) or s[start] not in "\"'":return None
    c=s[start];q=c*3 if s.startswith(c*3,start) else c
    i=start+len(q)
    while i<len(s):
        if s[i]=="\\":i+=2;continue
        if s.startswith(q,i):
            raw=s[start+len(q):i]
            value=re.sub(r"""\\(["'\\nt])""",lambda m:{"n":"\n","t":"\t"}.get(m[1],m[1]),raw)
            return value,i+len(q)
        i+=1
    return None

# Ren'Py say statements can have a quoted speaker, image attributes,
# temporary attributes, arguments, a translation id, and a transition.
SPEAKER=r"[^\W\d]\w*(?:\.[^\W\d]\w*)*"
ATTR=r"(?:@|[-@]?[^\W\d]\w*)"
LABEL=re.compile(r"label\s+([\w.]+)(?:\s*\([\s\S]*\))?(?:\s+hide)?\s*:")
def balanced_end(s,start):
    stack=[];i=start
    pairs={"(":")","[":"]","{":"}"}
    while i<len(s):
        c=s[i]
        if c in "\"'":
            st=read_string(s,i)
            if st is None:return None
            i=st[1];continue
        if c in pairs:stack.append(pairs[c])
        elif c in ")]}":
            if not stack or stack.pop()!=c:return None
            if not stack:return i+1
        i+=1
    return None

def valid_say_tail(tail):
    # Only recognized Ren'Py suffixes. Never accept arbitrary statements.
    t=tail.strip()
    seen=set()
    while t:
        if t.startswith("(") and "args" not in seen:
            end=balanced_end(t,0)
            if end is None:return False
            seen.add("args");t=t[end:].strip();continue
        m=re.match(r"nointeract\b",t)
        if m and "nointeract" not in seen:
            seen.add("nointeract");t=t[m.end():].strip();continue
        m=re.match(r"id\s+[\w.]+\b",t)
        if m and "id" not in seen:
            seen.add("id");t=t[m.end():].strip();continue
        m=re.match(r"with\s+[\w.]+",t)
        if m and "with" not in seen:
            seen.add("with");t=t[m.end():].strip()
            if t.startswith("("):
                end=balanced_end(t,0)
                if end is None:return False
                t=t[end:].strip()
            continue
        return False
    return True

def parse_say(code):
    m=re.search(r"""["']""",code)
    if not m:return None
    pre=code[:m.start()].strip();st=read_string(code,m.start())
    if st is None:return None
    text,end=st;tail=code[end:].strip()
    speaker=""
    if not pre:
        # "Name" "Dialogue" is a Ren'Py say statement with a literal speaker.
        if tail.startswith(("'",'"')):
            st2=read_string(tail)
            if st2 is None:return None
            speaker=text;text=st2[0];tail=tail[st2[1]:].strip()
    else:
        if not re.fullmatch(SPEAKER+rf"(?:\s+{ATTR})*",pre):return None
        speaker=pre.split()[0]
        if speaker in RESERVED and speaker!="extend":return None
    if not valid_say_tail(tail):return None
    return speaker,text

def say_span(raw,offset,say):
    """Locate only the dialogue literal in the original physical source."""
    m=re.search(r"""["']""",raw)
    if not m:return None
    st=read_string(raw,m.start())
    if not st:return None
    start=m.start();value,end=st
    if not raw[:start].strip():
        next_start=end
        while next_start<len(raw) and raw[next_start] in " \t":next_start+=1
        if next_start<len(raw) and raw[next_start] in "\"'":
            st=read_string(raw,next_start)
            if not st:return None
            start=next_start;value,end=st
    if value.replace("\r\n","\n").replace("\r","\n")!=say[1]:return None
    return [offset+start,offset+end]

# Static declarations are not executable dialogue. In particular, their
# indented bodies must never be treated as part of a preceding flat label.
STATIC_HEAD=re.compile(r"^(?:define|default|image|layeredimage|init|screen|transform|style|test|testcase|translate)\b")
ATL_VALUE=re.compile(r"(zoom|xalign|yalign)\s+(-?(?:\d+(?:\.\d*)?|\.\d+))")
def parse_file(path,text,logical=None):
    rows=[];statements=[];stack=[];pending=[];labels=[]
    flat_label=None;global_label=None
    diag=dict(logical=0,labels=0,translation_blocks=0,skipped_candidates=0,
              unclosed=0,menu_captions=0,unsupported_blocks=0,samples=[],
              flat_rows=0,blocked_lines=0,atl_blocks=0)
    def note(l,reason):
        if len(diag["samples"])<12:
            diag["samples"].append(dict(line=l["line"],reason=reason))
    def source_safe(l):
        return l["closed"] and text[l["start"]:l["end"]].strip()==l["code"].strip() and "\n" not in l["code"] and "\r" not in l["code"]
    for l in (logical_lines(text) if logical is None else logical):
        code=l["code"].strip()
        if not code:continue
        diag["logical"]+=1
        n=len(l["indent"].expandtabs(8))
        while stack and n<=stack[-1]["indent"]:stack.pop()
        parent=stack[-1] if stack else {}
        blocked=any(x["kind"] in ("blocked","atl") for x in stack)
        branch=[x["id"] for x in stack if x["kind"]=="branch"]
        scoped_label=next((x for x in reversed(stack) if x["kind"]=="label"),None)
        label=scoped_label or flat_label
        tm=re.fullmatch(r"translate\s+([\w]+)\s+([\w.]+)\s*:",code)
        if tm and not stack and l["closed"]:
            flat_label=None;pending=[]
            diag["translation_blocks"]+=1
            if tm[2] not in ("strings","python","style"):
                name=f"translate {tm[1]} {tm[2]}"
                labels.append(name)
                stack.append(dict(indent=n,kind="label",id=l["start"],name=name,readonly=True))
            else:
                stack.append(dict(indent=n,kind="blocked",id=l["start"]))
                note(l,"非剧情翻译块，已跳过")
            continue
        lm=LABEL.fullmatch(code)
        if lm and not blocked and (not stack or label) and l["closed"]:
            name=lm[1]
            if name.startswith("."):
                base=(label["name"] if label and not label.get("readonly") else global_label)
                if base:name=base.split(".")[0]+name
            elif n==0:
                global_label=name
            entry=dict(indent=n,kind="label",id=l["start"],name=name)
            labels.append(name);stack.append(entry)
            if n==0:flat_label=entry
            pending=[];continue
        if not l["closed"]:
            diag["unclosed"]+=1;note(l,"未闭合字符串或括号，已跳过");pending=[];continue
        # ATL is a non-dialogue block. Retain its header as a preceding event
        # and collect only literal, immediate static placement properties.
        if blocked:
            diag["blocked_lines"]+=1
            atl_parent=next((x for x in reversed(stack) if x["kind"]=="atl"),None)
            if atl_parent:
                ev=atl_parent["event"]
                if ev["end"]!=l["start"] and text[ev["end"]:l["start"]].strip():
                    ev["sourceSafe"]=False
                ev["end"]=l["end"]
                if parent is not atl_parent or code.endswith(":") or not source_safe(l):
                    ev["sourceSafe"]=False
                if "bodyIndent" not in atl_parent:atl_parent["bodyIndent"]=n
                if n!=atl_parent["bodyIndent"]:ev["sourceSafe"]=False
                ev["atlCode"]+="\n    "+code
                # Static preview only: read leading literal properties, not animated targets.
                if not atl_parent.get("animated"):
                    m=ATL_VALUE.fullmatch(code)
                    if m:
                        value=float(m[2])
                        if abs(value)<=100 and (m[1]!="zoom" or value>0):ev["atl"][m[1]]=value
                    else:atl_parent["animated"]=True
                if code.endswith(":"):
                    stack.append(dict(indent=n,kind="blocked",id=l["start"],inside_atl=True))
            elif code.endswith(":"):
                stack.append(dict(indent=n,kind="blocked",id=l["start"]))
            continue
        # At root, a label may be followed by unindented executable
        # statements. Keep its identity after the indentation stack closes.
        # A static declaration terminates this conservative flat region.
        if n==0 and STATIC_HEAD.match(code):
            flat_label=None;pending=[]
            if code.endswith(":"):
                stack.append(dict(indent=n,kind="blocked",id=l["start"]))
            continue
        if code.endswith(":"):
            kind="blocked"
            if label:
                if re.fullmatch(r"menu(?:\s+[\w.]+)?(?:\s*\([\s\S]*\))?\s*:",code):kind="menu"
                elif re.match(r"^(if|elif|else|while)\b",code) and parent.get("kind")!="menu":kind="branch"
                elif parent.get("kind")=="menu" and code[0] in "\"'":kind="branch"
                elif not re.match(r"^(python|show|scene|camera|screen|init|transform|image)\b",code):
                    diag["unsupported_blocks"]+=1;note(l,"未支持的剧情块，已保守跳过")
            if label and parent.get("kind")!="menu":
                k=event_kind(code[:-1].rstrip())
                if k in ("show","scene"):
                    ev=dict(kind=k,code=code[:-1].rstrip(),start=l["start"],branch=branch,label=label["name"],labelId=label["id"],atl={},atlCode=code,end=l["end"],indent=l["indent"],sourceSafe=source_safe(l))
                    ev["type"]="event";statements.append(ev);pending.append(ev)
                    stack.append(dict(indent=n,kind="atl",id=l["start"],event=ev))
                    diag["atl_blocks"]+=1
                    continue
            stack.append(dict(indent=n,kind=kind,id=l["start"]));pending=[];continue
        if not label:
            pending=[];continue
        if parent.get("kind")=="menu":
            if parse_say(code):
                diag["menu_captions"]+=1;note(l,"菜单标题/选项区域不支持插入演出")
            pending=[];continue
        k=event_kind(code)
        if k:
            ev=dict(kind=k,code=code,start=l["start"],branch=branch,label=label["name"],labelId=label["id"],end=l["end"],indent=l["indent"],sourceSafe=source_safe(l))
            ev["type"]="event";statements.append(ev);pending.append(ev);continue
        say=parse_say(code)
        if say:
            row=dict(id=f"{path}@{l['start']}",file=path,line=l["line"],start=l["start"],end=l["end"],indent=l["indent"],label=label["name"],labelId=label["id"],branch=branch,speaker=say[0],text=say[1],editable=not label.get("readonly",False),original=[e for e in pending if e["branch"]==branch])
            row["textSpan"]=say_span(text[l["start"]:l["end"]],l["start"],say) if row["editable"] else None
            rows.append(row);statements.append(dict(type="say",row=row))
            if scoped_label is None and flat_label is not None:diag["flat_rows"]+=1
        elif re.match(rf"(?:{SPEAKER}(?:\s+{ATTR})*\s+)?[\"']",code) and code.split()[0] not in RESERVED:
            diag["skipped_candidates"]+=1;note(l,"疑似对话，但语法未识别")
        pending=[]
    diag["labels"]=len(labels)
    return dict(rows=rows,statements=statements,labels=list(dict.fromkeys(labels)),diagnostics=diag)

def declarations(text,logical=None):
    characters={};images={}
    for l in (logical_lines(text) if logical is None else logical):
        c=l["code"].strip()
        m=re.match(r"""define\s+([\w.]+)\s*=\s*(?:\w+\.)?Character\s*\(\s*(["'])""",c)
        if m:
            s=read_string(c,m.end()-1)
            if s:characters[m[1]]=s[0]
        m=re.match(r"image\s+([\w -]+?)\s*=\s*",c)
        if m:
            rhs=c[m.end():].strip()
            s=read_string(rhs)
            if s is None:
                im=re.match(r"(?:Image|im\.Image)\s*\(\s*",rhs)
                if im:s=read_string(rhs,im.end())
            images[" ".join(m[1].split())]=s[0] if s else None
        else:
            m=re.fullmatch(r"image\s+([\w -]+?)\s*:",c)
            if m:images[" ".join(m[1].split())]=None
    return characters,images

def solid_colors(text,logical=None):
    colors={}
    for l in (logical_lines(text) if logical is None else logical):
        c=l["code"].strip()
        m=re.fullmatch(r"""image\s+([\w -]+?)\s*=\s*Solid\s*\(\s*(['"])(#[0-9a-fA-F]{3,8})\2\s*\)""",c)
        if m and len(m[3]) in (4,5,7,9):colors[m[1]]=m[3]
    return colors
