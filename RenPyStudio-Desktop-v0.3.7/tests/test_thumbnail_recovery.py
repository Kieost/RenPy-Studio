import tempfile, unittest, io, base64, sys
from pathlib import Path
from unittest.mock import patch
from PIL import Image
import studio
from project import Project

class ThumbnailRecoveryTests(unittest.TestCase):
    def test_png_names_alpha_and_invalid_image(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);folder=root/"game/images/lan";folder.mkdir(parents=True)
            (root/"game/script.rpy").write_text('label start:\n    "Hi"\n',encoding="utf-8")
            Image.new("RGBA",(2048,3072),(150,100,50,100)).save(folder/"lan smile guitar 中文.png")
            (folder/"broken.png").write_bytes(b"invalid PNG")
            p=Project(root)
            result=p.thumbnail("game/images/lan/lan smile guitar 中文.png")
            with Image.open(io.BytesIO(base64.b64decode(result["base64"]))) as im:
                self.assertEqual(im.mode,"RGBA")
                self.assertLessEqual(im.width,256);self.assertLessEqual(im.height,192)
                self.assertEqual(im.getpixel((0,0))[3],100)
            with self.assertRaisesRegex(ValueError,"UnidentifiedImageError"):
                p.thumbnail("game/images/lan/broken.png")
            Image.new("RGB",(50,50)).save(folder/"broken.png")
            self.assertEqual(p.thumbnail("game/images/lan/broken.png")["mime"],"image/png")
    def test_missing_dependency_report(self):
        with tempfile.TemporaryDirectory() as td,patch.object(studio,"DATA",Path(td)):
            b=studio.Bridge()
            self.assertTrue(b.dispatch("preview_info")["data"]["ok"])
            with patch.dict(sys.modules,{"PIL":None}):
                info=b.dispatch("preview_info")["data"]
                self.assertFalse(info["ok"]);self.assertIn("setup.bat",info["error"])
