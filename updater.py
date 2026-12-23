"""GitHub Releases updater. No tokens, arbitrary URLs, ZIP extraction or game writes."""
from __future__ import annotations
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

OFFICIAL_REPOSITORY = "Kieost/RenPy-Studio"
ASSET = "RenPyStudio.exe"
MAX_EXE = 500 * 1024 * 1024
MAX_JSON = 2 * 1024 * 1024
HOSTS = {"api.github.com", "github.com", "release-assets.githubusercontent.com",
         "objects.githubusercontent.com", "github-releases.githubusercontent.com"}
VERSION_RE = re.compile(r"v?(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})")
DIGEST_RE = re.compile(r"sha256:([a-fA-F0-9]{64})")

def version_tuple(value):
    m = VERSION_RE.fullmatch(value) if isinstance(value, str) else None
    if not m:
        raise ValueError("版本号必须是 vX.Y.Z 格式")
    return tuple(map(int, m.groups()))

def repository(value):
    if not isinstance(value, str):
        raise ValueError("仓库地址无效")
    value = value.strip()
    if not value:
        return ""
    if value.lower().startswith("https://github.com/"):
        value = value[len("https://github.com/"):].rstrip("/")
        if value.endswith(".git"):
            value = value[:-4]
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}", value):
        raise ValueError("请输入 GitHub 公开仓库地址或 owner/repo")
    if value.split("/")[1] in (".", ".."):
        raise ValueError("仓库地址无效")
    return value

def allowed_url(url):
    p = urllib.parse.urlsplit(url)
    if p.scheme != "https" or p.hostname not in HOSTS or p.username or p.password or p.port not in (None, 443):
        raise ValueError("更新下载地址不受信任")
    return url

class GitHubRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        allowed_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def github_open(url, api=False):
    headers = {"User-Agent": "RenPyStudio-Updater", "Accept": "application/vnd.github+json" if api else "application/octet-stream"}
    if api:
        headers["X-GitHub-Api-Version"] = "2022-11-28"
    req = urllib.request.Request(allowed_url(url), headers=headers)
    try:
        response = urllib.request.build_opener(GitHubRedirect()).open(req, timeout=20)
        try:
            allowed_url(response.geturl())
        except Exception:
            response.close()
            raise
        return response
    except urllib.error.HTTPError as e:
        code = e.code
        e.close()
        if code in (403, 429):
            raise ValueError("GitHub API 请求受限或仓库无权访问，请稍后重试") from None
        if code == 404:
            raise ValueError("未找到正式 Release，请稍后重试或查看官方发布页面") from None
        raise ValueError(f"GitHub 请求失败（HTTP {code}）") from None

def release_info(repo, current, opener=github_open):
    repo = repository(repo)
    if not repo:
        raise ValueError("请先设置 GitHub 公开仓库")
    with opener(f"https://api.github.com/repos/{repo}/releases/latest", api=True) as response:
        raw = response.read(MAX_JSON+1)
    if len(raw) > MAX_JSON:
        raise ValueError("Release 信息过大")
    obj = json.loads(raw)
    if not isinstance(obj, dict) or obj.get("draft") or obj.get("prerelease"):
        raise ValueError("没有可用的正式版本")
    tag = obj.get("tag_name")
    ver = version_tuple(tag)
    newer = ver > version_tuple(current)
    out = {"tag":tag, "version":".".join(map(str,ver)), "newer":newer,
           "notes":str(obj.get("body") or "本版本未填写更新日志。")[:24000],
           "published":str(obj.get("published_at") or "")[:40],
           "page":f"https://github.com/{repo}/releases/tag/{tag}",
           "asset":None}
    assets = obj.get("assets")
    if not isinstance(assets, list):
        assets = []
    matches = [a for a in assets if isinstance(a, dict) and a.get("name")==ASSET]
    if len(matches)==1:
        a = matches[0]
        expected = f"https://github.com/{repo}/releases/download/{tag}/{ASSET}"
        url = a.get("browser_download_url")
        digest = DIGEST_RE.fullmatch(a.get("digest") or "") if isinstance(a.get("digest"),str) else None
        size = a.get("size")
        if (isinstance(url,str) and url.casefold()==expected.casefold() and
                type(size) is int and 2 <= size <= MAX_EXE and digest and a.get("state","uploaded")=="uploaded"):
            out["asset"] = {"url":url,"size":size,"sha256":digest.group(1).lower()}
    return out

def file_digest(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""):
            h.update(chunk)
    return h.hexdigest()

class Cancelled(Exception):
    pass

def download_exe(asset, folder, progress, cancelled, opener=github_open):
    folder = Path(folder)
    part = folder/(ASSET+".part")
    final = folder/ASSET
    h = hashlib.sha256()
    received = 0
    deadline = time.monotonic()+1800
    try:
        with opener(asset["url"]) as response, part.open("xb") as f:
            length = response.headers.get("Content-Length")
            if length is not None and int(length)!=asset["size"]:
                raise ValueError("下载文件大小与 Release 不一致")
            while True:
                if cancelled.is_set():
                    raise Cancelled()
                if time.monotonic()>deadline:
                    raise ValueError("下载超时，请重试")
                chunk = response.read(256*1024)
                if not chunk:
                    break
                received += len(chunk)
                if received > asset["size"] or received > MAX_EXE:
                    raise ValueError("下载文件超过预期大小")
                f.write(chunk)
                h.update(chunk)
                progress(received)
            f.flush()
            os.fsync(f.fileno())
        if cancelled.is_set():
            raise Cancelled()
        if received != asset["size"] or h.hexdigest()!=asset["sha256"]:
            raise ValueError("SHA-256 校验失败或下载不完整，已拒绝安装")
        with part.open("rb") as f:
            if f.read(2)!=b"MZ":
                raise ValueError("下载文件不是 Windows EXE")
        os.replace(part,final)
        return final
    finally:
        part.unlink(missing_ok=True)

def fresh_env():
    env = os.environ.copy()
    # One-file PyInstaller child must extract independently of its parent.
    env["PYINSTALLER_RESET_ENVIRONMENT"]="1"
    return env

def launch_helper(target, payload, digest, result_path):
    target,payload,result_path = map(Path,(target,payload,result_path))
    if not target.is_file() or target.suffix.lower()!=".exe":
        raise ValueError("当前程序不是可更新的 Windows EXE")
    if file_digest(payload)!=digest:
        raise ValueError("更新包已变化，请重新下载")
    helper = payload.parent/"update-helper.exe"
    helper.unlink(missing_ok=True)
    shutil.copy2(target,helper)
    # The old, trusted executable runs the installer. No shell or remote script.
    args = [str(helper),"--apply-update",str(target),str(payload),digest,str(os.getpid()),str(result_path)]
    subprocess.Popen(args,cwd=str(payload.parent),env=fresh_env(),close_fds=True)

def wait_parent(pid, timeout=90):
    if sys.platform!="win32":
        raise RuntimeError("自动替换仅支持 Windows")
    import ctypes
    from ctypes import wintypes
    k=ctypes.WinDLL("kernel32",use_last_error=True)
    k.OpenProcess.argtypes=[wintypes.DWORD,wintypes.BOOL,wintypes.DWORD]
    k.OpenProcess.restype=wintypes.HANDLE
    k.WaitForSingleObject.argtypes=[wintypes.HANDLE,wintypes.DWORD]
    k.WaitForSingleObject.restype=wintypes.DWORD
    k.CloseHandle.argtypes=[wintypes.HANDLE]
    handle=k.OpenProcess(0x00100000,False,pid)
    if not handle:
        if ctypes.get_last_error()==87: # Process no longer exists.
            return
        raise OSError("无法等待旧程序退出")
    try:
        if k.WaitForSingleObject(handle,int(timeout*1000))!=0:
            raise TimeoutError("旧程序未退出，未安装更新")
    finally:
        k.CloseHandle(handle)

def replace_exe(target, payload, digest, timeout=60):
    """Copy to same volume, keep a unique old-version backup, atomic replace.
    Never remove the original unless the complete replacement is ready."""
    target,payload=Path(target),Path(payload)
    if target.suffix.lower()!=".exe" or not target.is_file() or target.is_symlink():
        raise ValueError("目标程序无效")
    if not re.fullmatch(r"[a-f0-9]{64}",digest) or file_digest(payload)!=digest:
        raise ValueError("安装前校验失败")
    fd,tmp=tempfile.mkstemp(prefix=".renpystudio-update-",suffix=".tmp",dir=target.parent)
    os.close(fd)
    tmp=Path(tmp)
    backup=None
    try:
        shutil.copy2(payload,tmp)
        if file_digest(tmp)!=digest:
            raise ValueError("复制更新包校验失败")
        fd,name=tempfile.mkstemp(prefix=target.stem+"-previous-",suffix=".exe.bak",dir=target.parent)
        os.close(fd)
        backup=Path(name)
        shutil.copy2(target,backup)
        deadline=time.monotonic()+timeout
        while True:
            try:
                os.replace(tmp,target)
                return backup
            except PermissionError:
                # PyInstaller's outer process may still be releasing its file.
                if time.monotonic()>=deadline:
                    raise
                time.sleep(.5)
    except Exception:
        if backup:
            backup.unlink(missing_ok=True)
        raise
    finally:
        tmp.unlink(missing_ok=True)

def write_result(path, ok, message):
    path=Path(path)
    try:
        path.parent.mkdir(parents=True,exist_ok=True)
        tmp=path.with_suffix(".tmp")
        tmp.write_text(json.dumps({"ok":ok,"message":message},ensure_ascii=False),"utf-8")
        os.replace(tmp,path)
    except OSError:
        pass

def apply_update(args):
    """Entry point of the copied old EXE. It never opens a project."""
    if len(args)!=5 or sys.platform!="win32" or not getattr(sys,"frozen",False):
        raise ValueError("更新助手参数无效")
    target,payload,digest,pid,result_path=args
    target,payload,result_path=map(Path,(target,payload,result_path))
    if payload.name!=ASSET or payload.parent.resolve()!=Path(sys.executable).resolve().parent:
        raise ValueError("更新包路径无效")
    parent_exited=False
    backup=None
    try:
        wait_parent(int(pid))
        parent_exited=True
        backup=replace_exe(target,payload,digest)
        write_result(result_path,True,"更新安装完成。旧版备份："+str(backup))
        try:
            subprocess.Popen([str(target)],cwd=str(target.parent),env=fresh_env(),close_fds=True)
        except OSError:
            os.replace(backup,target)
            backup=None
            raise
    except Exception as e:
        message="更新失败，未完成安装："+str(e)
        write_result(result_path,False,message)
        if parent_exited:
            try:
                subprocess.Popen([str(target)],cwd=str(target.parent),env=fresh_env(),close_fds=True)
                return
            except OSError:
                pass
        import ctypes
        ctypes.windll.user32.MessageBoxW(None,message,"Ren'Py Studio",0x10)

class Updater:
    def __init__(self,data,current,repo="",opener=github_open,mode=None):
        self.data=Path(data)
        self.current=current
        self.repo=repository(repo)
        self.mode=mode or ("exe" if sys.platform=="win32" and getattr(sys,"frozen",False) else "source")
        self.opener=opener
        self.lock=threading.RLock()
        self.cancelled=threading.Event()
        self.phase="idle"
        self.release=None
        self.error=""
        self.received=0
        self.folder=None
        self.payload=None
        self.result=None
        result_path=self.data/"update-result.json"
        try:
            obj=json.loads(result_path.read_text("utf-8"))
            if isinstance(obj,dict) and isinstance(obj.get("message"),str):
                self.result={"ok":obj.get("ok") is True,"message":obj["message"][:4000]}
            result_path.unlink(missing_ok=True)
        except (OSError,ValueError):
            pass
    def status(self):
        with self.lock:
            rel=self.release
            asset=rel.get("asset") if rel else None
            public={k:v for k,v in rel.items() if k!="asset"} if rel else None
            return dict(repo=self.repo,current=self.current,mode=self.mode,phase=self.phase,release=public,
                        downloadable=bool(asset and self.mode=="exe" and rel["newer"]),
                        received=self.received,total=asset["size"] if asset else 0,
                        error=self.error,result=self.result)
    def _discard(self):
        if self.folder:
            shutil.rmtree(self.folder,ignore_errors=True)
        self.folder=self.payload=None
        self.received=0
    def check(self):
        with self.lock:
            if self.phase in ("checking","downloading","installing"):
                return self.status()
            if not self.repo:
                raise ValueError("请先设置 GitHub 公开仓库")
            self._discard()
            self.release=None
            self.error=""
            self.phase="checking"
            repo=self.repo
            threading.Thread(target=self._check,args=(repo,),daemon=True).start()
            return self.status()
    def _check(self,repo):
        try:
            rel=release_info(repo,self.current,self.opener)
            with self.lock:
                self.release=rel
                self.phase="available" if rel["newer"] else "current"
        except Exception as e:
            with self.lock:
                self.error=str(e)[:1000]
                self.phase="error"
    def download(self):
        with self.lock:
            if self.phase=="downloading":
                return self.status()
            if self.phase not in ("available","error") or not self.status()["downloadable"]:
                raise ValueError("没有可自动下载的新版 EXE")
            self._discard()
            root=self.data/"updates"
            root.mkdir(parents=True,exist_ok=True)
            # Old abandoned staging folders are removed only after seven days.
            for old in root.glob("stage-*"):
                try:
                    if old.is_dir() and not old.is_symlink() and time.time()-old.stat().st_mtime>7*86400:
                        shutil.rmtree(old,ignore_errors=True)
                except OSError:
                    pass
            self.folder=Path(tempfile.mkdtemp(prefix="stage-",dir=root))
            self.cancelled=threading.Event()
            self.phase="downloading"
            self.error=""
            threading.Thread(target=self._download,args=(self.release["asset"],self.folder,self.cancelled),daemon=True).start()
            return self.status()
    def _download(self,asset,folder,cancelled):
        def progress(n):
            with self.lock:
                self.received=n
        try:
            payload=download_exe(asset,folder,progress,cancelled,self.opener)
            with self.lock:
                if cancelled.is_set():
                    raise Cancelled()
                self.payload=payload
                self.phase="ready"
        except Cancelled:
            with self.lock:
                self._discard()
                self.phase="available"
        except Exception as e:
            with self.lock:
                self._discard()
                self.error=str(e)[:1000]
                self.phase="error"
    def cancel(self):
        with self.lock:
            if self.phase=="downloading":
                self.cancelled.set()
            return self.status()
    def install(self):
        with self.lock:
            if self.mode!="exe" or self.phase!="ready" or not self.payload:
                raise ValueError("更新包尚未下载并校验完成")
            self.phase="installing"
            try:
                launch_helper(Path(sys.executable).resolve(),self.payload,self.release["asset"]["sha256"],self.data/"update-result.json")
            except Exception:
                self.phase="ready"
                raise
            return True
