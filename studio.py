"""Ren'Py Studio Desktop entry point. Python owns all project writes."""
from __future__ import annotations
import json, os, shutil, subprocess, sys, tempfile, threading, traceback, time
from datetime import datetime
from pathlib import Path
from project import Project, atomic_write
from screen_preview import scan_screens
from updater import Updater, OFFICIAL_REPOSITORY, apply_update

ROOT=Path(__file__).resolve().parent
DATA=Path(os.environ.get("LOCALAPPDATA",str(Path.home()/".local/share")))/"RenPyStudio"
VERSION="0.3.12"
FRONTEND_REVISION="0.3.12"

def read_settings():
    try:
        value=json.loads((DATA/"settings.json").read_text("utf-8"))
        return value if isinstance(value,dict) else {}
    except (OSError,ValueError):return {}

def path_key(path):
    return os.path.normcase(os.path.normpath(str(path)))

def startup_log(message):
    # Best-effort local diagnostics; no network and no project content.
    try:
        DATA.mkdir(parents=True,exist_ok=True)
        path=DATA/"startup-diagnostics.log"
        if path.exists() and path.stat().st_size>128*1024:
            path.unlink()
        with path.open("a",encoding="utf-8") as f:
            f.write(datetime.now().isoformat(timespec="seconds")+" ["+VERSION+"] "+str(message).replace("\n"," ")[:1500]+"\n")
    except OSError:
        pass

class FrontendVersionError(RuntimeError):
    """A mixed installation must fail explicitly before running any JS."""

def page():
    # The UI is a compatibility set, not a collection of independent patches.
    # A version marker permits normal source editing while rejecting stale
    # assets from older releases. read_text normalizes Windows line endings.
    names=("startup_guard.js","ui.js","story_preview.js","onboarding.js","desktop.js","screen_preview.js","updates.js","startup.js")
    files={}
    invalid=[]
    marker="studio-ui-revision: "+FRONTEND_REVISION
    for name in ("index.html","style.css",*names):
        try:
            text=(ROOT/"frontend"/name).read_text("utf-8-sig")
        except (OSError,UnicodeError):
            invalid.append(name+" (missing or unreadable)")
            continue
        if marker+(" -->" if name.endswith(".html") else " */") not in text[:160]:
            invalid.append(name+" (version mismatch)")
        files[name]=text
    if invalid:
        message="前端文件版本不一致，无法安全启动。请关闭软件并使用完整覆盖包更新软件目录。不要删除游戏工程或本地设置。\n"+", ".join(invalid)
        startup_log(message)
        raise FrontendVersionError(message)
    scripts="\n".join("<script>"+files[name]+"</script>" for name in names)
    return files["index.html"].replace("/*STYLE*/",files["style.css"]).replace("<script>/*SCRIPT*/</script>",scripts)

class Bridge:
    def __init__(self):
        self.window=None;self.project=None;self.lock=threading.RLock()
        self.thumbnail_lock=threading.Lock();self.close_approved=False;self.frontend_ready=False
        self.settings=read_settings()
        self.layout=self._clean_layout(self.settings.get("layout",{}))
        # Upgrade old stock layout once, without overriding custom widths.
        if self.settings.get("layoutVersion")!=2:
            if self.layout["left"]==246:self.layout["left"]=210
            if self.layout["right"]==326:self.layout["right"]=300
            if self.layout["preview"]<=360:self.layout["preview"]=550
            self.settings["layoutVersion"]=2
        self.sdk=self.settings.get("sdk","") if isinstance(self.settings.get("sdk",""),str) else ""
        self.hide_nonstory=self.settings.get("hideNonstory",True) is not False
        self.live_write=self.settings.get("liveWrite",True) is not False
        self.guide_seen=self.settings.get("guideSeen") is True
        self.workspace_guide_seen=self.settings.get("workspaceGuideSeen") is True
        raw=self.settings.get("recent",[])
        self.recent=[r for r in raw if isinstance(r,dict) and isinstance(r.get("root"),str) and r["root"]] if isinstance(raw,list) else []
        self.recent=self.recent[:40]
        for r in self.recent:
            for key in ("name","opened"):
                if not isinstance(r.get(key),str):r[key]=""
        self.demo_dir=None;self.job=None
        self.preview_cache=None
        self.update_lock=threading.RLock()
        # Ignore repository overrides from all older versions.
        self.settings.pop("updateRepository",None)
        self.updater=None
        self.auto_check_updates=self.settings.get("autoCheckUpdates",True) is not False
        self.auto_download_updates=self.settings.get("autoDownloadUpdates",False) is True
    def _get_updater(self):
        with self.update_lock:
            if self.updater is None:
                self.updater=Updater(DATA,VERSION,OFFICIAL_REPOSITORY)
            return self.updater
    def _update_repository(self):
        return OFFICIAL_REPOSITORY
    @staticmethod
    def _clean_layout(value):
        defaults=dict(left=210,right=300,files=160,preview=550)
        bounds=dict(left=(180,2000),right=(240,2000),files=(64,2000),preview=(190,2000))
        if not isinstance(value,dict):return defaults
        for k,(lo,hi) in bounds.items():
            v=value.get(k)
            if type(v) is int:defaults[k]=min(hi,max(lo,v))
        return defaults
    def request_close(self):
        # pywebview's closing event is synchronous. Cancel it first, then ask
        # the frontend on a worker thread; an approved close bypasses the hook.
        if self.close_approved or not self.frontend_ready or self.project is None:return True
        def ask():
            try:self.window.evaluate_js("window.requestStudioClose && window.requestStudioClose(); void 0;")
            except Exception:pass
        threading.Thread(target=ask,daemon=True).start()
        return False
    def _close(self):
        self.close_approved=True
        def destroy():
            time.sleep(.12)
            try:self.window.destroy()
            except Exception:self.close_approved=False
        threading.Thread(target=destroy,daemon=True).start()
        return True
    def _persist(self):
        self.settings.update(sdk=self.sdk,hideNonstory=self.hide_nonstory,liveWrite=self.live_write,guideSeen=self.guide_seen,workspaceGuideSeen=self.workspace_guide_seen,autoCheckUpdates=self.auto_check_updates,autoDownloadUpdates=self.auto_download_updates,recent=self.recent,layout=self.layout)
        DATA.mkdir(parents=True,exist_ok=True)
        atomic_write(DATA/"settings.json",json.dumps(self.settings,ensure_ascii=False,indent=2).encode("utf-8"))
    @staticmethod
    def _preview_info():
        try:
            import PIL
            from PIL import Image, ImageOps
            return dict(ok=True,pillow=PIL.__version__)
        except (ImportError,OSError) as e:
            return dict(ok=False,error="Pillow 图片库缺失或无法加载，请关闭程序后运行 setup.bat。"+str(e))
    def _config(self):
        return dict(preview=self.preview_cache,sdk=self.sdk,hideNonstory=self.hide_nonstory,liveWrite=self.live_write,guideSeen=self.guide_seen,workspaceGuideSeen=self.workspace_guide_seen,updateRepository=self._update_repository(),autoCheckUpdates=self.auto_check_updates,autoDownloadUpdates=self.auto_download_updates,recent=self.recent,version=VERSION,layout=self.layout)
    def _record(self,p):
        key=path_key(p.root)
        previous=next((r for r in self.recent if path_key(r["root"])==key),{})
        entry=dict(p.summary(),opened=datetime.now().isoformat(timespec="seconds"),
                   workspace=previous.get("workspace",{}) if isinstance(previous.get("workspace",{}),dict) else {})
        self.recent=[entry]+[r for r in self.recent if path_key(r["root"])!=key]
        self.recent=self.recent[:40];self._persist()
        return entry["workspace"]
    def _open(self,path):
        p=Project(path)
        workspace=self._record(p)
        self.project=p
        return dict(project=p.payload(compact=True),workspace=workspace,config=self._config())
    def _dialog(self,kind,**kw):
        import webview
        types=getattr(webview,"FileDialog",None)
        value=getattr(types,kind,None) if types else getattr(webview,kind+"_DIALOG")
        result=self.window.create_file_dialog(value,**kw)
        return result[0] if isinstance(result,(list,tuple)) and result else result or None
    def _demo(self):
        if self.demo_dir is None:
            DATA.mkdir(parents=True,exist_ok=True)
            self.demo_dir=Path(tempfile.mkdtemp(prefix="demo-",dir=DATA))
            shutil.copytree(ROOT/"demo",self.demo_dir,dirs_exist_ok=True)
        self.project=Project(self.demo_dir,True)
        return self.project.payload(compact=True)
    def dispatch(self,op,data=None):
        """One explicit, allowlisted bridge; never evaluates arbitrary Python."""
        try:
            if op=="preview_info":
                # Importing native image codecs is not part of the boot RPC
                # and does not hold the project lock.
                self.preview_cache=self._preview_info()
                return {"ok":True,"data":self.preview_cache}
            if op in ("update_status","update_check","update_download","update_cancel"):
                u=self._get_updater()
                method={"update_status":u.status,"update_check":u.check,"update_download":u.download,"update_cancel":u.cancel}[op]
                return {"ok":True,"data":method()}
            if op=="thumbnail":
                # Snapshot the project under the main lock; expensive Pillow
                # decoding must not block chapter, settings or preview RPCs.
                d=data or {}
                with self.lock:
                    p=self.project
                    if not p:raise ValueError("请先打开工程")
                    if d.get("root") and path_key(d["root"])!=path_key(p.root):raise ValueError("工程已切换")
                with self.thumbnail_lock:
                    return {"ok":True,"data":p.thumbnail(d["path"])}
            with self.lock:
                return {"ok":True,"data":self._do(op,data or {})}
        except Exception as e:
            if op=="boot":startup_log("boot error: "+repr(e))
            return {"ok":False,"error":str(e)}
    def _do(self,op,d):
        if op=="boot":
            startup_log("boot RPC received")
            # Do not stat SDK paths (which may be offline network drives),
            # import Pillow, initialize the updater or make network requests.
            config=self._config()
            self.frontend_ready=True
            startup_log("boot RPC completed")
            return config
        if op=="config":return self._config()
        if op=="layout":
            self.layout=self._clean_layout(d.get("layout"));self._persist();return self.layout
        if op=="close":return self._close()
        if op=="update_preferences":
            if "repository" in d:raise ValueError("更新仓库已内置，不支持修改")
            check=d.get("autoCheck",self.auto_check_updates)
            download=d.get("autoDownload",self.auto_download_updates)
            if type(check) is not bool or type(download) is not bool:raise ValueError("更新设置无效")
            self.auto_check_updates=check;self.auto_download_updates=download
            self._persist()
            return self._config()
        if op=="update_page":
            import webbrowser
            webbrowser.open("https://github.com/"+self._update_repository()+"/releases")
            return True
        if op=="update_install":
            if self.job and self.job["process"].poll() is None:raise ValueError("请先结束正在运行的 SDK 任务")
            self._get_updater().install()
            return self._close()
        if op=="preferences":
            for key,attr in (("hideNonstory","hide_nonstory"),("liveWrite","live_write"),("guideSeen","guide_seen"),("workspaceGuideSeen","workspace_guide_seen")):
                if key in d:
                    if type(d[key]) is not bool:raise ValueError("设置值无效")
                    setattr(self,attr,d[key])
            self._persist();return self._config()
        if op=="workspace":
            # Configuration only. Never write game source from this endpoint.
            entry=next((r for r in self.recent if path_key(r["root"])==path_key(d.get("root",""))),None)
            if entry is None:return None
            value=d.get("workspace",{})
            if not isinstance(value,dict):raise ValueError("工作区设置无效")
            clean={}
            for key in ("file","folder"):
                if isinstance(value.get(key),str) and len(value[key])<=4096:clean[key]=value[key]
            if isinstance(value.get("line"),int) and 0<=value["line"]<=10000000:clean["line"]=value["line"]
            if type(value.get("rowIndex")) is int and 0<=value["rowIndex"]<=10000000:clean["rowIndex"]=value["rowIndex"]
            if value.get("tab") in ("all","image","audio"):clean["tab"]=value["tab"]
            entry["workspace"]=clean;self._persist();return True
        if op=="forget":
            self.recent=[r for r in self.recent if path_key(r["root"])!=path_key(d.get("root",""))]
            self._persist();return self._config()
        if op=="demo":return self._demo()
        if op=="open":
            path=self._dialog("FOLDER")
            return self._open(path) if path else None
        if op=="open_recent":
            entry=next((r for r in self.recent if path_key(r["root"])==path_key(d.get("root",""))),None)
            if not entry:raise ValueError("工程不在最近打开列表中")
            if not Path(entry["root"]).is_dir():raise ValueError("工程目录已移动或不存在，请重新添加工程")
            return self._open(entry["root"])
        if op=="sdk":
            # A native folder dialog avoids pywebview file-filter differences.
            path=self._dialog("FOLDER")
            if not path:return None
            folder=Path(path).resolve(strict=True)
            names=("renpy.exe",) if sys.platform=="win32" else ("renpy.sh","renpy.exe")
            p=next((folder/n for n in names if (folder/n).is_file()),None)
            if p is None:
                raise ValueError("请选择 Ren'Py SDK 根目录（Windows 中应直接包含 renpy.exe），而不是游戏工程目录。")
            self.sdk=str(p);self._persist()
            return self.sdk
        if op=="job":
            if not self.job:return None
            j=self.job
            running=j["process"].poll() is None
            if not running and not j["handle"].closed:j["handle"].close()
            with j["log"].open("rb") as f:
                f.seek(max(0,j["log"].stat().st_size-160000));text=f.read().decode("utf-8",errors="replace")
            return dict(running=running,mode=j["mode"],code=j["process"].returncode,output=text,log=str(j["log"]),command=j["command"])
        if not self.project:raise ValueError("请先打开工程")
        p=self.project
        if op=="file":return p.file_payload(d["path"])
        if op=="screens":
            if d.get("refresh") is True:
                from types import SimpleNamespace
                current={}
                for path in p.files:
                    try:current[path]=SimpleNamespace(text=p._safe_disk(path).read_bytes().decode("utf-8-sig"))
                    except (OSError,UnicodeError):continue
                return scan_screens(current)
            return scan_screens(p.files)
        if op=="asset":return p.asset(d["path"])
        if op=="source":return p.source(d["path"],d.get("edits",{}),d.get("original",False))
        if op=="live_save":
            if path_key(d.get("root",""))!=path_key(p.root):raise ValueError("工程已切换")
            return p.live_save(d.get("edits",{}))
        if op=="save":
            edits=d.get("edits",{})
            result=p.save(edits)
            self.project=Project(p.root,p.demo)
            result["project"]=self.project.payload(compact=True)
            return result
        if op=="export":
            # Validate before displaying the save dialog.
            p.changes(d.get("edits",{}))
            path=self._dialog("SAVE",save_filename="RenPyStudio-scripts.zip",file_types=("ZIP (*.zip)",))
            return p.export(d.get("edits",{}),path) if path else None
        if op in ("lint","run"):
            if not self.sdk or not Path(self.sdk).is_file():raise ValueError("SDK 路径不存在，请点击齿轮重新选择 Ren'Py SDK 根目录")
            if not p.files:raise ValueError("没有可读取的 RPY 源码，请打开完整的 Ren'Py 开发工程")
            if self.job and self.job["process"].poll() is None:raise ValueError("已有 SDK 任务正在运行")
            if self.job and not self.job["handle"].closed:self.job["handle"].close()
            DATA.mkdir(parents=True,exist_ok=True)
            fd,log=tempfile.mkstemp(prefix="sdk-",suffix=".log",dir=DATA);os.close(fd)
            handle=open(log,"wb")
            try:
                command=[self.sdk,str(p.root),op]
                process=subprocess.Popen(command,cwd=str(Path(self.sdk).parent),stdout=handle,stderr=subprocess.STDOUT,shell=False)
            except Exception:handle.close();raise
            self.job=dict(process=process,log=Path(log),handle=handle,mode=op,command=command)
            return dict(running=True,mode=op)
        raise ValueError("未知操作："+str(op))

def main():
    if len(sys.argv)>1 and sys.argv[1]=="--apply-update":
        apply_update(sys.argv[2:]);return
    if "--self-test" in sys.argv:
        import unittest
        # A packaged smoke check needs no desktop runtime.
        p=Project(ROOT/"demo",True)
        assert len(p.files["game/script.rpy"].parsed["rows"])==9
        assert "window.pywebview" in page()
        print("RenPy Studio core self-test OK")
        return
    import webview
    startup_log("creating desktop window")
    api=Bridge()
    # Keep the entire Bridge (especially the native window) private.
    # pywebview recursively inspects public attributes of js_api objects.
    # Explicit function exposure avoids traversing native .NET objects.
    api.window=webview.create_window(
        f"Ren'Py Studio  /  Visual Director  •  Desktop {VERSION}",
        html=page(),
        width=1440,
        height=960,
        min_size=(1060,720),
        background_color="#11151d",
        resizable=True,
        frameless=False,
        confirm_close=False,
    )

    def dispatch(op, data=None):
        return api.dispatch(op, data)

    # Preserve the existing JS contract: window.pywebview.api.dispatch(...)
    api.window.expose(dispatch)
    startup_log("dispatch exposed; starting WebView")
    api.window.events.closing += api.request_close
    webview.start(gui="edgechromium" if sys.platform=="win32" else None,debug=False)

if __name__=="__main__":
    try:main()
    except Exception as e:
        DATA.mkdir(parents=True,exist_ok=True)
        (DATA/"startup-error.log").write_text(traceback.format_exc(),encoding="utf-8")
        if sys.platform=="win32":
            import ctypes
            message=(str(e)+"\n\n" if isinstance(e,FrontendVersionError) else "")+"启动失败，请查看 "+str(DATA/"startup-error.log")
            ctypes.windll.user32.MessageBoxW(None,message,"Ren'Py Studio",0x10)
        else:raise
        sys.exit(1)
