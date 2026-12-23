"""Read-only Screen Language inventory. No Python/Ren'Py execution."""
from __future__ import annotations
import re
from rpy_parser import logical_lines

def scan_screens(files):
    screens={};styles={};values={}
    for path,f in files.items():
        lines=list(logical_lines(f.text))
        roots=[];stack=[]
        for l in lines:
            code=l["code"].strip()
            if not code or not l["closed"]:continue
            indent=len(l["indent"].expandtabs(8))
            while stack and indent<=stack[-1][0]:stack.pop()
            node={"code":code,"line":l["line"],"children":[]}
            if stack:stack[-1][1]["children"].append(node)
            else:roots.append(node)
            if code.endswith(":"):stack.append((indent,node))
        def visit(nodes):
            for node in nodes:
                code=node["code"]
                m=re.fullmatch(r"screen\s+(\w+)\s*(?:\(([\s\S]*)\))?\s*:",code)
                if m:
                    # Source view uses the real file, including comments.
                    last=node["line"]
                    def end(n):
                        nonlocal last
                        last=max(last,n["line"])
                        for c in n["children"]:end(c)
                    end(node)
                    screens[m[1]]={"name":m[1],"params":m[2] or "","path":path,"line":node["line"],"nodes":node["children"],"source":"\n".join(f.text.splitlines()[node["line"]-1:last])}
                    continue
                m=re.fullmatch(r"style\s+(\w+)(?:\s+is\s+(\w+))?\s*:?",code)
                if m:
                    s=styles.setdefault(m[1],{"parent":"","nodes":[]})
                    if m[2]:s["parent"]=m[2]
                    s["nodes"].extend(node["children"]);continue
                m=re.fullmatch(r"(?:define|default)\s+((?:gui|config)\.\w+)\s*=\s*([\s\S]+)",code)
                if m:values[m[1]]=m[2]
                if re.match(r"^init(?:\s+-?\d+)?\s*:",code):visit(node["children"])
        visit(roots)
    return {"screens":screens,"styles":styles,"values":values}
