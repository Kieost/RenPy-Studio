import json
import shutil
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch
import studio

class StartupTests(unittest.TestCase):
    def test_boot_does_not_probe_sdk_import_pillow_or_create_updater(self):
        with tempfile.TemporaryDirectory() as td,patch.object(studio,"DATA",Path(td)):
            settings=Path(td)/"settings.json"
            settings.write_text(json.dumps({"sdk":"Z:/offline/renpy.exe","recent":[{"root":"Z:/old-game","opened":42,"name":None}],"updateRepository":"owner/repo"}),"utf-8")
            before=settings.read_bytes()
            with patch.object(studio,"Updater",side_effect=RuntimeError("updater unavailable")), \
                 patch.object(studio.Bridge,"_preview_info",side_effect=RuntimeError("codec unavailable")), \
                 patch.object(Path,"is_file",side_effect=AssertionError("boot probed SDK")):
                b=studio.Bridge()
                r=b.dispatch("boot")
                self.assertTrue(r["ok"],r)
                self.assertEqual(r["data"]["sdk"],"Z:/offline/renpy.exe")
                self.assertEqual(r["data"]["recent"][0]["opened"],"")
                self.assertEqual(r["data"]["updateRepository"],studio.OFFICIAL_REPOSITORY)
                self.assertIsNone(r["data"]["preview"])
                self.assertFalse(b.dispatch("update_status")["ok"])
                self.assertFalse(b.dispatch("preview_info")["ok"])
                self.assertTrue(b.dispatch("boot")["ok"])
            self.assertEqual(settings.read_bytes(),before)
            self.assertIn("boot RPC completed",(Path(td)/"startup-diagnostics.log").read_text("utf-8"))
    def test_slow_update_and_preview_do_not_hold_project_lock(self):
        with tempfile.TemporaryDirectory() as td,patch.object(studio,"DATA",Path(td)):
            b=studio.Bridge()
            started=threading.Event();release=threading.Event();done=threading.Event()
            def slow(*a,**k):
                started.set();release.wait(3);raise RuntimeError("offline")
            with patch.object(studio,"Updater",side_effect=slow):
                worker=threading.Thread(target=lambda:b.dispatch("update_status"))
                worker.start()
                try:
                    self.assertTrue(started.wait(1))
                    reader=threading.Thread(target=lambda:(b.dispatch("boot"),done.set()))
                    reader.start()
                    self.assertTrue(done.wait(1),"boot blocked by updater")
                finally:
                    release.set();worker.join(3);reader.join(3)
            started.clear();release.clear();done.clear()
            with patch.object(b,"_preview_info",side_effect=slow):
                worker=threading.Thread(target=lambda:b.dispatch("preview_info"));worker.start()
                try:
                    self.assertTrue(started.wait(1))
                    reader=threading.Thread(target=lambda:(b.dispatch("boot"),done.set()));reader.start()
                    self.assertTrue(done.wait(1),"boot blocked by Pillow")
                finally:
                    release.set();worker.join(3);reader.join(3)
    def test_separate_script_boundaries(self):
        html=studio.page()
        self.assertGreaterEqual(html.count("<script>"),8)
        self.assertNotIn("/*SCRIPT*/",html)
        self.assertLess(html.index("Runs before the editor modules"),html.index("Desktop bridge:"))
        self.assertLess(html.index("GitHub release checks"),html.index("Start only after every editor module"))

    def test_mixed_frontend_rejected_before_running_javascript(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            shutil.copytree(studio.ROOT/"frontend",root/"frontend")
            with patch.object(studio,"ROOT",root),patch.object(studio,"DATA",root/"data"):
                self.assertIn("studio-ui-revision: "+studio.FRONTEND_REVISION,studio.page())
                guide=root/"frontend/onboarding.js"
                original=guide.read_bytes()
                # v0.3.7 referenced a welcome panel and a demo button removed in v0.3.8.
                guide.write_text('function applyGuideConfig(c){$("welcomeGuide").classList.toggle("hidden",true);}\n$("guideDemo").onclick=()=>{};',encoding="utf-8")
                with self.assertRaisesRegex(studio.FrontendVersionError,"onboarding.js"):
                    studio.page()
                guide.write_bytes(original)
                # Windows checkout and user source edits preserve the marker.
                guide.write_bytes(original.replace(b"\n",b"\r\n")+b"\r\n// Local development comment\r\n")
                self.assertIn("Local development comment",studio.page())
                (root/"frontend/startup.js").unlink()
                with self.assertRaisesRegex(studio.FrontendVersionError,"startup.js"):
                    studio.page()
