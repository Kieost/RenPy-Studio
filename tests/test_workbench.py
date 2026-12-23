import tempfile,threading,unittest,time
from pathlib import Path
from unittest.mock import patch,Mock
import studio
from project import Project

class WorkbenchTests(unittest.TestCase):
    def test_layout_persistence_and_bounds(self):
        with tempfile.TemporaryDirectory() as td,patch.object(studio,"DATA",Path(td)):
            b=studio.Bridge()
            result=b.dispatch("layout",{"layout":{"left":390,"right":360,"files":225,"preview":440}})
            self.assertTrue(result["ok"])
            self.assertEqual(studio.Bridge().dispatch("boot")["data"]["layout"],result["data"])
            result=b.dispatch("layout",{"layout":{"left":-1,"right":999999,"files":True,"preview":"x"}})
            self.assertEqual(result["data"],dict(left=180,right=2000,files=160,preview=550))
    def test_thumbnail_does_not_hold_project_lock(self):
        with tempfile.TemporaryDirectory() as td,patch.object(studio,"DATA",Path(td)):
            b=studio.Bridge();b.project=Project(studio.ROOT/"demo",True)
            path=next(a["path"] for a in b.project.assets.values() if a["type"]=="image")
            started=threading.Event();release=threading.Event();done=threading.Event();result=[]
            def slow(path):
                started.set();release.wait(3);return {"mime":"image/png","base64":"fixture"}
            b.project.thumbnail=slow
            worker=threading.Thread(target=lambda:result.append(b.dispatch("thumbnail",{"path":path,"root":str(b.project.root)})))
            worker.start()
            reader=threading.Thread(target=lambda:(b.dispatch("file",{"path":"game/script.rpy"}),done.set()))
            try:
                self.assertTrue(started.wait(1))
                reader.start()
                self.assertTrue(done.wait(1),"chapter RPC blocked behind thumbnail decode")
            finally:
                release.set();worker.join(3)
                if reader.ident:reader.join(3)
            self.assertTrue(result[0]["ok"])
            self.assertFalse(b.dispatch("thumbnail",{"path":path,"root":"other"})["ok"])
    def test_close_uses_frontend_and_approval(self):
        with tempfile.TemporaryDirectory() as td,patch.object(studio,"DATA",Path(td)):
            b=studio.Bridge();b.window=Mock()
            self.assertTrue(b.request_close())
            b.dispatch("boot")
            self.assertTrue(b.request_close()) # Empty library has no game edits.
            b.project=Project(studio.ROOT/"demo",True)
            self.assertFalse(b.request_close())
            for _ in range(100):
                if b.window.evaluate_js.called:break
                time.sleep(.01)
            self.assertIn("requestStudioClose",b.window.evaluate_js.call_args.args[0])
            self.assertTrue(b.dispatch("close")["ok"])
            self.assertTrue(b.request_close())
            for _ in range(100):
                if b.window.destroy.called:break
                time.sleep(.01)
            b.window.destroy.assert_called_once()
