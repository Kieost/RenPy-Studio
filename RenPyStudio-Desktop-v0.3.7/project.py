"""Project filesystem, conflict detection, backups, and export."""
from __future__ import annotations
from pathlib import Path
from dataclasses import dataclass
from datetime import datetime
import base64, mimetypes, os, tempfile, zipfile, uuid, io
from functools import lru_cache
from rpy_parser import parse_file, declarations, solid_colors, logical_lines
import re
from patch_engine import validate_edits, patch_text, validate_event, original_code

IMAGE={".png",".jpg",".jpeg",".webp",".gif",".bmp",".avif"}
AUDIO={".ogg",".opus",".mp3",".wav",".flac",".m4a"}
SKIP={"cache","saves","__pycache__",".git",".renpy-studio"}
MAX_ASSET=64*1024*1024

@dataclass
class Script:
    path:str
    disk:Path
    original:bytes
    text:str
    bom:bool
    parsed:dict
    def encode(self,text):return (b"\xef\xbb\xbf" if self.bom else b"")+text.encode("utf-8")

def atomic_write(path,data):
    path=Path(path)
    fd,tmp=tempfile.mkstemp(prefix=".renpy-studio-",suffix=".tmp",dir=path.parent)
    try:
        with os.fdopen(fd,"wb") as f:
            f.write(data);f.flush();os.fsync(f.fileno())
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)

@lru_cache(maxsize=128)
def _thumbnail(path,mtime,size):
    from PIL import Image, ImageOps
    with Image.open(path) as im:
        if im.width*im.height>100_000_000:
            raise ValueError("图片像素数超过预览限制")
        # JPEG draft reduces decode work for large backgrounds; retain alpha for PNGs.
        if im.format=="JPEG":
            im.draft("RGB",(256,192))
        resample=getattr(Image,"Resampling",Image).BILINEAR
        try:
            im.thumbnail((256,192),resample,reducing_gap=2.0)
        except TypeError:
            im.thumbnail((256,192),resample)
        im=ImageOps.exif_transpose(im).convert("RGBA")
        im.thumbnail((256,192))
        out=io.BytesIO();im.save(out,format="PNG",compress_level=1)
    return dict(mime="image/png",base64=base64.b64encode(out.getvalue()).decode("ascii"))

class Project:
    def __init__(self,root,demo=False):
        selected=Path(root).resolve(strict=True)
        if (selected/"game").is_dir():self.root=selected;self.game=selected/"game"
        elif selected.name.lower()=="game" and selected.is_dir():self.root=selected.parent;self.game=selected
        else:raise ValueError("请选择包含 game 文件夹的 Ren'Py 工程，或 game 文件夹本身。")
        if self.game.is_symlink():raise ValueError("不支持链接形式的 game 目录")
        self.demo=demo;self.live_written={};self.files={};self.assets={};self.warnings=[];self.characters={};self.images={};self.solids={};self.resolution=None;self.archives=[];self.compiled=0;self.unreadable=[]
        for directory,dirs,names in os.walk(self.game,followlinks=False):
            d=Path(directory)
            dirs[:]=sorted(x for x in dirs if x not in SKIP and not (d/x).is_symlink())
            for name in sorted(names):
                p=d/name
                if p.is_symlink() or not p.is_file():continue
                path=p.relative_to(self.root).as_posix();rel=p.relative_to(self.game).as_posix()
                suffix=p.suffix.lower()
                if suffix==".rpy":
                    try:
                        raw=p.read_bytes();bom=raw.startswith(b"\xef\xbb\xbf");text=raw.decode("utf-8-sig")
                    except (OSError,UnicodeError):self.warnings.append("无法读取 UTF-8 脚本："+path);self.unreadable.append(path);continue
                    logical=list(logical_lines(text))
                    parsed=parse_file(path,text,logical)
                    # Copy eligibility uses the same whitelist as actual RPY insertion.
                    for ev in parsed["statements"]:
                        if ev["type"]!="event":continue
                        ev["copySafe"]=False
                        if ev.get("sourceSafe"):
                            try:
                                validate_event({"kind":ev["kind"],"code":original_code(ev)})
                                ev["copySafe"]=True
                            except ValueError:pass
                    self.files[path]=Script(path,p,raw,text,bom,parsed)
                    c,i=declarations(text,logical);self.characters.update(c);self.images.update(i)
                    self.solids.update(solid_colors(text,logical))
                    if self.resolution is None:
                        for l in logical:
                            m=re.fullmatch(r"gui\.init\(\s*(\d+)\s*,\s*(\d+)\s*\)",l["code"].strip())
                            if m and all(1<=int(x)<=16384 for x in m.groups()):
                                self.resolution=[int(x) for x in m.groups()];break
                elif suffix==".rpa":
                    self.archives.append(path)
                elif suffix==".rpyc":
                    self.compiled+=1
                elif suffix in IMAGE|AUDIO:
                    self.assets[path]=dict(path=path,rel=rel,type="image" if suffix in IMAGE else "audio",size=p.stat().st_size)
        if not self.files:
            self.warnings.append("没有可读取的 RPY 源文件。可浏览松散素材，但不能编辑已编译脚本。")
        if self.archives:
            self.warnings.append(f"检测到 {len(self.archives)} 个 RPA 归档；本版只读取未打包的素材。")
        for a in self.assets.values():
            if a["type"]=="image" and a["rel"].lower().startswith("images/"):
                self.images.setdefault(" ".join(Path(a["rel"]).stem.lower().split()),a["rel"])
    def file_payload(self,path):
        f=self.files[path]
        p=f.parsed
        # Say rows already exist in rows; do not serialize a duplicate copy.
        return dict(rows=p["rows"],events=[s for s in p["statements"] if s["type"]=="event"],
                    labels=p["labels"],diagnostics=p["diagnostics"])
    def summary(self):
        return dict(name=self.root.name,root=str(self.root),scripts=len(self.files),
                    dialogues=sum(len(f.parsed["rows"]) for f in self.files.values()),
                    assets=len(self.assets))
    def payload(self,compact=False):
        entries=[]
        for f in self.files.values():
            p=f.parsed
            readonly=sum(r.get("editable",True) is False for r in p["rows"])
            entries.append(dict(path=f.path,rowCount=len(p["rows"]),readonlyCount=readonly,
                parsed=dict(rows=[],labels=p["labels"],diagnostics=p["diagnostics"],events=[]) if compact else p,
                loaded=not compact))
        return dict(name="清晨的约定" if self.demo else self.root.name,root=str(self.root),demo=self.demo,
                    files=entries,assets=list(self.assets.values()),characters=self.characters,
                    images=list(self.images.items()),solids=self.solids,resolution=self.resolution,warnings=self.warnings,
                    diagnostics=dict(archives=self.archives,compiled=self.compiled,unreadable=self.unreadable,
                                     images=sum(a["type"]=="image" for a in self.assets.values()),
                                     audio=sum(a["type"]=="audio" for a in self.assets.values())))
    def _safe_disk(self,path):
        p=self.root/path
        if p.is_symlink() or p.resolve()!=p.absolute() or not p.is_relative_to(self.game):raise ValueError("不安全的文件路径")
        return p
    def asset(self,path):
        if path not in self.assets:raise ValueError("未知素材")
        p=self._safe_disk(path)
        if p.stat().st_size>MAX_ASSET:raise ValueError("素材超过 64 MB 预览限制")
        mime=mimetypes.guess_type(p.name)[0] or "application/octet-stream"
        return dict(mime=mime,base64=base64.b64encode(p.read_bytes()).decode("ascii"))
    def thumbnail(self,path):
        if path not in self.assets or self.assets[path]["type"]!="image":
            raise ValueError("未知图片素材")
        p=self._safe_disk(path)
        try:
            from PIL import Image, ImageOps
        except (ImportError,OSError) as e:
            raise ValueError("Pillow 图片库缺失或无法加载，请关闭程序后运行 setup.bat。"+str(e)) from e
        try:
            st=p.stat()
            return _thumbnail(str(p),st.st_mtime_ns,st.st_size)
        except Exception as e:
            raise ValueError(f"无法生成缩略图（{type(e).__name__}）：{e}") from e
    def source(self,path,edits,original=False):
        validate_edits(self.files,edits)
        f=self.files[path]
        return f.text if original else patch_text(f.text,f.parsed["rows"],edits)
    def changes(self,edits):
        validate_edits(self.files,edits)
        result={}
        for path in {key.rsplit("@",1)[0] for key in edits}:
            f=self.files[path]
            patched=f.encode(patch_text(f.text,f.parsed["rows"],edits))
            if patched!=f.original:result[path]=patched
        return result
    def save(self,edits):
        return self.live_save(edits)
    def live_save(self,edits):
        # Keep immutable session offsets for undo/redo; compare disk with
        # the last successful transaction, not with the session baseline.
        desired=self.changes(edits)
        changed={};previous={}
        for path in set(desired)|set(self.live_written):
            base=self.files[path].original
            target=desired.get(path,base);old=self.live_written.get(path,base)
            if target!=old:changed[path]=target;previous[path]=old
        if not changed:return dict(count=0,backup="")
        for path in changed:
            if self._safe_disk(path).read_bytes()!=previous[path]:
                raise ValueError("检测到外部修改，已停止实时写入："+path+"。请备份未应用内容后重新打开工程。")
        backup=self.root/".renpy-studio"/"backups"/(datetime.now().strftime("%Y%m%d-%H%M%S")+"-"+uuid.uuid4().hex[:8])
        if (self.root/".renpy-studio").is_symlink() or (self.root/".renpy-studio"/"backups").is_symlink():
            raise ValueError("备份目录不能是符号链接")
        for path in changed:
            b=backup/path;b.parent.mkdir(parents=True,exist_ok=True);b.write_bytes(previous[path])
        written=[]
        try:
            for path,data in changed.items():
                disk=self._safe_disk(path)
                if disk.read_bytes()!=previous[path]:raise ValueError("写入期间文件发生变化："+path)
                atomic_write(disk,data);written.append(path)
        except Exception as e:
            failed=[]
            for path in reversed(written):
                try:
                    disk=self._safe_disk(path)
                    if disk.read_bytes()!=changed[path]:raise ValueError("文件再次发生变化")
                    atomic_write(disk,previous[path])
                except Exception:failed.append(path)
            if failed:raise RuntimeError(f"部分文件回滚失败：{failed}。请从 {backup} 手动恢复。") from e
            raise
        for path,data in changed.items():
            if data==self.files[path].original:self.live_written.pop(path,None)
            else:self.live_written[path]=data
        return dict(count=len(changed),backup=str(backup))
    def export(self,edits,destination):
        changed=self.changes(edits)
        dest=Path(destination)
        if dest.suffix.lower()!=".zip":dest=dest.with_suffix(".zip")
        if dest.resolve().is_relative_to(self.game):raise ValueError("请将 ZIP 导出到 game 目录外")
        fd,tmp=tempfile.mkstemp(suffix=".zip",dir=dest.parent);os.close(fd)
        try:
            with zipfile.ZipFile(tmp,"w",compression=zipfile.ZIP_DEFLATED) as z:
                files=self.files if self.demo or not changed else changed
                for path in files:z.writestr(path,changed.get(path,self.files[path].original))
                if self.demo:
                    for path in self.assets:z.write(self._safe_disk(path),path)
            os.replace(tmp,dest)
        finally:
            if os.path.exists(tmp):os.unlink(tmp)
        return str(dest)
