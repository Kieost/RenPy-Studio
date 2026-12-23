import tempfile, unittest, base64, io, sys
from pathlib import Path
from unittest.mock import patch, MagicMock
import studio
from project import Project
from rpy_parser import parse_file
from patch_engine import patch_text

class ImportRegressionTests(unittest.TestCase):
    def test_say_variants_and_offsets(self):
        text='''define e = Character("E")
label start(flag=True) hide:
    scene bg room:
        zoom 1.0
    e happy @ -sad "First" (what_color="#fff", interact=True)
    "Literal speaker" "Second" with Dissolve(0.3)
    extend "Third" nointeract id line_1
    e "Fourth" id line_2 with fade
    menu choices():
        "Menu caption"
        "Option" if flag:
            e "Fifth"
    python:
        print("Not dialogue")
    e """Sixth
    continued"""
    return
translate chinese start_abc:
    # e "Original"
    e "翻译"
translate chinese strings:
    old "Old"
    new "New"
'''
        p=parse_file("game/script.rpy",text)
        self.assertEqual([r["text"] for r in p["rows"]],["First","Second","Third","Fourth","Fifth","Sixth\n    continued","翻译"])
        self.assertEqual(p["rows"][1]["speaker"],"Literal speaker")
        self.assertFalse(p["rows"][-1]["editable"])
        self.assertEqual(p["diagnostics"]["menu_captions"],1)
        self.assertEqual(p["diagnostics"]["translation_blocks"],2)
        r=p["rows"][0]
        edited=patch_text(text,p["rows"],{r["id"]:{"before":[{"kind":"show","code":"show e happy at right"}],"after":[]}})
        self.assertIn('    show e happy at right\n    e happy @ -sad "First"',edited)
        self.assertIn("scene bg room:\n        zoom 1.0",edited)
        with self.assertRaises(ValueError):
            patch_text(text,p["rows"],{p["rows"][-1]["id"]:{"before":[{"kind":"pause","code":"pause 1"}],"after":[]}})
    def test_sdk_folder_and_launch(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);sdk=root/"renpy sdk";sdk.mkdir()
            exe=sdk/"renpy.exe";exe.write_bytes(b"test")
            game=root/"game";game.mkdir();(game/"script.rpy").write_text('label start:\n    "Hi"\n')
            bridge=studio.Bridge();bridge.project=Project(root)
            bridge._dialog=MagicMock(return_value=str(sdk))
            proc=MagicMock();proc.poll.return_value=0;proc.returncode=0
            with patch.object(studio,"DATA",root/"data"),patch.object(studio.sys,"platform","win32"),patch.object(studio.subprocess,"Popen",return_value=proc) as popen:
                result=bridge.dispatch("sdk")
                self.assertTrue(result["ok"],result)
                bridge._dialog.assert_called_once_with("FOLDER")
                self.assertEqual(result["data"],str(exe))
                self.assertTrue(bridge.dispatch("lint")["ok"])
                self.assertEqual(popen.call_args.args[0],[str(exe),str(root),"lint"])
                self.assertFalse(popen.call_args.kwargs["shell"])
                self.assertTrue(bridge.dispatch("job")["ok"])
                self.assertTrue(bridge.dispatch("run")["ok"])
                self.assertEqual(popen.call_args.args[0],[str(exe),str(root),"run"])
                bridge.dispatch("job")
    def test_thumbnail_and_archives(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);game=root/"game";game.mkdir()
            (game/"script.rpy").write_text('label start:\n    "Hi"\n')
            (game/"archive.rpa").write_bytes(b"not opened")
            (game/"script.rpyc").write_bytes(b"not opened")
            demo=studio.ROOT/"demo/game/images/classroom.png"
            (game/"test.png").write_bytes(demo.read_bytes())
            p=Project(root);d=p.payload()["diagnostics"]
            self.assertEqual(d["archives"],["game/archive.rpa"])
            self.assertEqual(d["compiled"],1)
            self.assertEqual(d["images"],1)
            thumb=p.thumbnail("game/test.png")
            from PIL import Image
            with Image.open(io.BytesIO(base64.b64decode(thumb["base64"]))) as im:
                self.assertLessEqual(im.width,256);self.assertLessEqual(im.height,192)
    def test_no_source_diagnostic(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);(root/"game").mkdir()
            (root/"game/archive.rpa").write_bytes(b"not opened")
            p=Project(root)
            self.assertEqual(len(p.files),0)
            self.assertTrue(p.warnings)
            self.assertEqual(len(p.payload()["diagnostics"]["archives"]),1)
