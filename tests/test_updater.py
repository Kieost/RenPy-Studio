import hashlib
import io
import json
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch
import studio
import updater

REPO="Kieost/RenPy-Studio"
PAYLOAD=b"MZ"+b"new-test-exe"*2000
DIGEST=hashlib.sha256(PAYLOAD).hexdigest()

class Response(io.BytesIO):
    def __init__(self,body):
        super().__init__(body)
        self.headers={"Content-Length":str(len(body))}

def release(tag="v0.4.0", digest="sha256:"+DIGEST, url=None, size=len(PAYLOAD)):
    return {"tag_name":tag,"draft":False,"prerelease":False,"body":"<script>plain text</script>",
            "assets":[{"name":updater.ASSET,"size":size,"digest":digest,"state":"uploaded",
                       "browser_download_url":url or f"https://github.com/{REPO}/releases/download/{tag}/{updater.ASSET}"}]}

def opener_for(obj=None,body=PAYLOAD):
    def open_(url,api=False):
        return Response(json.dumps(obj if obj is not None else release()).encode() if api else body)
    return open_

def wait_phase(u,*phases):
    deadline=time.monotonic()+5
    while time.monotonic()<deadline:
        s=u.status()
        if s["phase"] in phases:return s
        time.sleep(.01)
    raise AssertionError(u.status())

class UpdaterTests(unittest.TestCase):
    def test_repository_and_versions(self):
        self.assertEqual(updater.repository("https://github.com/Owner/repo.git"),"Owner/repo")
        self.assertEqual(updater.repository(""),"")
        for bad in ("http://github.com/a/b","https://evil.com/a/b","a/b/../c","a/b?x=1","a/..","a/b\nc"):
            with self.assertRaises(ValueError):updater.repository(bad)
        self.assertGreater(updater.version_tuple("v0.3.10"),updater.version_tuple("0.3.9"))
        for bad in ("v1.0.0-beta","v01.0.0","x","1.2"):
            with self.assertRaises(ValueError):updater.version_tuple(bad)
        for bad in ("http://github.com/a","https://evil.com/a","https://github.com@evil.com/a","https://github.com:444/a"):
            with self.assertRaises(ValueError):updater.allowed_url(bad)
    def test_release_asset_and_no_downgrade(self):
        r=updater.release_info(REPO,"0.3.9",opener_for())
        self.assertTrue(r["newer"])
        self.assertEqual(r["asset"]["sha256"],DIGEST)
        self.assertFalse(updater.release_info(REPO,"0.4.1",opener_for())["newer"])
        for obj in (release(digest=None),release(url="https://evil.com/RenPyStudio.exe"),release(size=updater.MAX_EXE+1)):
            self.assertIsNone(updater.release_info(REPO,"0.3.9",opener_for(obj))["asset"])
        obj=release();obj["prerelease"]=True
        with self.assertRaises(ValueError):updater.release_info(REPO,"0.3.9",opener_for(obj))
    def test_verified_download_and_cancel(self):
        with tempfile.TemporaryDirectory() as td:
            folder=Path(td);asset=updater.release_info(REPO,"0.3.9",opener_for())["asset"]
            sizes=[]
            path=updater.download_exe(asset,folder,sizes.append,threading.Event(),opener_for())
            self.assertEqual(path.read_bytes(),PAYLOAD)
            self.assertEqual(sizes[-1],len(PAYLOAD))
            path.unlink()
            with self.assertRaises(ValueError):
                updater.download_exe(asset,folder,lambda n:None,threading.Event(),opener_for(body=b"MZ"+b"x"*(len(PAYLOAD)-2)))
            self.assertEqual(list(folder.iterdir()),[])
            cancel=threading.Event();cancel.set()
            with self.assertRaises(updater.Cancelled):
                updater.download_exe(asset,folder,lambda n:None,cancel,opener_for())
            self.assertEqual(list(folder.iterdir()),[])
    def test_manager_lifecycle(self):
        with tempfile.TemporaryDirectory() as td:
            u=updater.Updater(td,"0.3.9",REPO,opener_for(),mode="exe")
            u.check();self.assertTrue(wait_phase(u,"available")["downloadable"])
            u.download();s=wait_phase(u,"ready")
            self.assertEqual(s["received"],len(PAYLOAD))
            with patch.object(updater,"launch_helper") as launch:
                self.assertTrue(u.install())
                launch.assert_called_once()
            self.assertEqual(u.status()["phase"],"installing")
            self.assertEqual(u.repo,REPO)
    def test_source_mode_and_network_failure(self):
        with tempfile.TemporaryDirectory() as td:
            u=updater.Updater(td,"0.3.9",REPO,opener_for(),mode="source")
            u.check();self.assertFalse(wait_phase(u,"available")["downloadable"])
            with self.assertRaises(ValueError):u.download()
            def offline(*a,**k):raise OSError("offline")
            u.opener=offline;u.check()
            self.assertIn("offline",wait_phase(u,"error")["error"])
    def test_atomic_replace_and_backup(self):
        with tempfile.TemporaryDirectory() as td:
            folder=Path(td);target=folder/"studio.exe";payload=folder/"new.exe";game=folder/"game.rpy"
            target.write_bytes(b"MZold");payload.write_bytes(PAYLOAD);game.write_bytes(b"unchanged")
            backup=updater.replace_exe(target,payload,DIGEST)
            self.assertEqual(target.read_bytes(),PAYLOAD)
            self.assertEqual(backup.read_bytes(),b"MZold")
            self.assertEqual(game.read_bytes(),b"unchanged")
            with self.assertRaises(ValueError):updater.replace_exe(target,payload,"0"*64)
            self.assertEqual(target.read_bytes(),PAYLOAD)
            target.write_bytes(b"MZold2")
            with patch.object(updater.os,"replace",side_effect=PermissionError("locked")):
                with self.assertRaises(PermissionError):updater.replace_exe(target,payload,DIGEST,timeout=0)
            self.assertEqual(target.read_bytes(),b"MZold2")
            self.assertFalse(list(folder.glob(".renpystudio-update-*")))
    def test_helper_rolls_back_if_new_process_cannot_start(self):
        with tempfile.TemporaryDirectory() as td:
            folder=Path(td);stage=folder/"stage";stage.mkdir()
            target=folder/"studio.exe";payload=stage/updater.ASSET;helper=stage/"update-helper.exe"
            target.write_bytes(b"MZold");payload.write_bytes(PAYLOAD);helper.write_bytes(b"MZhelper")
            result=folder/"result.json"
            with patch.object(updater.sys,"platform","win32"), \
                 patch.object(updater.sys,"frozen",True,create=True), \
                 patch.object(updater.sys,"executable",str(helper)), \
                 patch.object(updater,"wait_parent"), \
                 patch.object(updater.subprocess,"Popen",side_effect=[OSError("cannot launch"),object()]) as popen:
                updater.apply_update([str(target),str(payload),DIGEST,"123",str(result)])
            self.assertEqual(popen.call_count,2)
            self.assertEqual(target.read_bytes(),b"MZold")
            self.assertFalse(json.loads(result.read_text("utf-8"))["ok"])
    def test_preferences_and_bridge_without_project(self):
        with tempfile.TemporaryDirectory() as td,patch.object(studio,"DATA",Path(td)):
            b=studio.Bridge()
            c=b.dispatch("boot")["data"]
            self.assertEqual(c["updateRepository"],REPO)
            self.assertTrue(c["autoCheckUpdates"])
            self.assertFalse(c["autoDownloadUpdates"])
            self.assertIsNone(b.updater)
            for override in ("https://evil.com/a/b","other/repo","",REPO):
                self.assertFalse(b.dispatch("update_preferences",{"repository":override})["ok"])
            self.assertTrue(b.dispatch("update_preferences",{"autoCheck":False,"autoDownload":True})["ok"])
            c=studio.Bridge().dispatch("boot")["data"]
            self.assertEqual(c["updateRepository"],REPO)
            self.assertFalse(c["autoCheckUpdates"]);self.assertTrue(c["autoDownloadUpdates"])
            self.assertNotIn("updateRepository",json.loads((Path(td)/"settings.json").read_text("utf-8")))
            self.assertTrue(b.dispatch("update_status")["ok"])
            self.assertFalse(b.dispatch("update_install")["ok"])

    def test_official_channel_ignores_legacy_settings_and_bundle(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);data=root/"data";data.mkdir()
            settings=data/"settings.json"
            settings.write_text(json.dumps({"updateRepository":"old/other","autoCheckUpdates":False,"autoDownloadUpdates":True,"sdk":"D:/renpy.exe","workspaceGuideSeen":True}),"utf-8")
            (root/"update_repository.json").write_text('{"repository":"wrong/channel"}',"utf-8")
            before=settings.read_bytes()
            urls=[]
            def open_(url,api=False):
                urls.append(url)
                return opener_for()(url,api)
            def make_updater(data,version,repo):
                self.assertEqual(repo,REPO)
                return updater.Updater(data,version,repo,open_,mode="exe")
            with patch.object(studio,"ROOT",root),patch.object(studio,"DATA",data),patch.object(studio,"Updater",side_effect=make_updater),patch("webbrowser.open") as page:
                b=studio.Bridge();c=b.dispatch("boot")["data"]
                self.assertEqual(c["updateRepository"],REPO)
                self.assertEqual(c["sdk"],"D:/renpy.exe")
                self.assertTrue(c["workspaceGuideSeen"])
                self.assertFalse(c["autoCheckUpdates"]);self.assertTrue(c["autoDownloadUpdates"])
                self.assertEqual(settings.read_bytes(),before)
                self.assertIsNone(b.updater)
                self.assertTrue(b.dispatch("update_check",{"repository":"wrong/channel"})["ok"])
                self.assertEqual(wait_phase(b.updater,"available")["repo"],REPO)
                self.assertEqual(urls,["https://api.github.com/repos/"+REPO+"/releases/latest"])
                self.assertTrue(b.dispatch("update_download")["ok"])
                wait_phase(b.updater,"ready")
                self.assertEqual(urls[-1],"https://github.com/"+REPO+"/releases/download/v0.4.0/RenPyStudio.exe")
                self.assertTrue(b.dispatch("update_page")["ok"])
                page.assert_called_once_with("https://github.com/"+REPO+"/releases")
                self.assertTrue(b.dispatch("update_preferences",{"autoCheck":True})["ok"])
                saved=json.loads(settings.read_text("utf-8"))
                self.assertNotIn("updateRepository",saved)
                self.assertTrue(saved["autoCheckUpdates"])
                self.assertTrue(saved["workspaceGuideSeen"])
                self.assertEqual(saved["sdk"],"D:/renpy.exe")
