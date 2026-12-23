import json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import studio

class LibraryTests(unittest.TestCase):
    def test_recent_settings_and_lazy_payload(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)/"game project";game=root/"game";game.mkdir(parents=True)
            (game/"script.rpy").write_text('label start:\n    "One"\n    "Two"\n',encoding="utf-8")
            (game/"gui.rpy").write_text('define gui.text_size = 20\n',encoding="utf-8")
            data=Path(td)/"appdata";data.mkdir()
            (data/"settings.json").write_text(json.dumps({"sdk":"", "unknown":"preserve"}))
            with patch.object(studio,"DATA",data):
                b=studio.Bridge();b._dialog=lambda *a,**k:str(game)
                self.assertNotIn("project",b.dispatch("boot")["data"])
                self.assertIsNone(b.project)
                r=b.dispatch("open")["data"]
                self.assertEqual(r["project"]["root"],str(root))
                f=next(x for x in r["project"]["files"] if x["path"]=="game/script.rpy")
                self.assertEqual(f["rowCount"],2)
                self.assertEqual(f["parsed"]["rows"],[])
                self.assertFalse(f["loaded"])
                chapter=b.dispatch("file",{"path":f["path"]})["data"]
                self.assertEqual(len(chapter["rows"]),2)
                self.assertNotIn("statements",chapter)
                self.assertFalse(b.dispatch("file",{"path":"../secret"})["ok"])
                self.assertTrue(b.dispatch("preferences",{"hideNonstory":False})["ok"])
                workspace={"file":f["path"],"line":3,"folder":"images/characters","tab":"image"}
                self.assertTrue(b.dispatch("workspace",{"root":str(root),"workspace":workspace})["ok"])
                c=studio.Bridge();boot=c.dispatch("boot")["data"]
                self.assertFalse(boot["hideNonstory"])
                self.assertEqual(len(boot["recent"]),1)
                self.assertEqual(boot["recent"][0]["workspace"],workspace)
                reopened=c.dispatch("open_recent",{"root":str(root)})["data"]
                self.assertEqual(reopened["workspace"],workspace)
                self.assertEqual(len(reopened["config"]["recent"]),1)
                self.assertEqual(json.loads((data/"settings.json").read_text())["unknown"],"preserve")
                self.assertTrue(c.dispatch("forget",{"root":str(root)})["ok"])
                self.assertTrue((game/"script.rpy").is_file())
                self.assertEqual(c.dispatch("config")["data"]["recent"],[])
