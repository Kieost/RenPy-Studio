import tempfile, unittest, zipfile, json
from pathlib import Path
from unittest.mock import patch
from project import Project
from rpy_parser import parse_file
from patch_engine import patch_text
from studio import Bridge, ROOT, page

class CoreTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.root=Path(self.tmp.name)
        (self.root/"game").mkdir()
        self.f=self.root/"game/script.rpy"
        self.text='define a = Character("爱丽丝")\r\nlabel start:\r\n    # keep\r\n    a "你好 # world"\r\n    if flag:\r\n        a "Yes"\r\n    else:\r\n        a "No"\r\n    menu:\r\n        "Choose":\r\n            a "Choice text"\r\n    python:\r\n        print("not dialogue")\r\n    a "End"'
        self.raw=b"\xef\xbb\xbf"+self.text.encode()
        self.f.write_bytes(self.raw)
        self.p=Project(self.root)
        self.rows=self.p.files["game/script.rpy"].parsed["rows"]
    def tearDown(self):self.tmp.cleanup()
    def edit(self,index=1,kind="with",code="with dissolve",pos="before"):
        e={"before":[],"after":[]};e[pos]=[dict(kind=kind,code=code)]
        return {self.rows[index]["id"]:e}
    def test_parse(self):
        self.assertEqual([r["text"] for r in self.rows],["你好 # world","Yes","No","Choice text","End"])
        self.assertEqual(self.rows[1]["indent"],"        ")
        self.assertEqual(self.p.characters["a"],"爱丽丝")
    def test_save_backup_and_bom(self):
        e=self.edit()
        result=self.p.save(e)
        self.assertEqual(result["count"],1)
        self.assertEqual((Path(result["backup"])/"game/script.rpy").read_bytes(),self.raw)
        self.assertIn(b'        with dissolve\r\n        a "Yes"',self.f.read_bytes())
        self.assertTrue(self.f.read_bytes().startswith(b"\xef\xbb\xbf"))
    def test_conflict(self):
        self.f.write_bytes(self.raw+b"\r\n# external")
        with self.assertRaisesRegex(ValueError,"外部修改"):self.p.save(self.edit())
        self.assertTrue(self.f.read_bytes().endswith(b"# external"))
    def test_eof(self):
        text=self.p.source("game/script.rpy",self.edit(4,"pause","pause 1","after"))
        self.assertTrue(text.endswith('a "End"\r\n    pause 1\r\n'))
    def test_adjacent(self):
        t='label start:\n    "one"\n    "two"\n'
        rows=parse_file("game/a.rpy",t)["rows"]
        e={rows[0]["id"]:{"before":[],"after":[{"kind":"pause","code":"pause 1"}]},rows[1]["id"]:{"before":[{"kind":"with","code":"with fade"}],"after":[]}}
        self.assertIn('"one"\n    pause 1\n    with fade\n    "two"',patch_text(t,rows,e))
    def test_injection_rejected(self):
        with self.assertRaises(ValueError):self.p.save(self.edit(0,"show",'show expression __import__("os") at center'))
        self.assertEqual(self.f.read_bytes(),self.raw)
    def test_export(self):
        path=self.p.export(self.edit(),self.root/"output.zip")
        with zipfile.ZipFile(path) as z:
            self.assertEqual(z.namelist(),["game/script.rpy"])
            self.assertIsNone(z.testzip())
        self.assertEqual(self.f.read_bytes(),self.raw)
    def test_bridge(self):
        b=Bridge();b.project=self.p
        r=b.dispatch("source",{"path":"game/script.rpy","edits":self.edit()})
        self.assertTrue(r["ok"])
        self.assertIn("with dissolve",r["data"])
        self.assertFalse(b.dispatch("arbitrary_python",{})["ok"])
        self.assertFalse(b.dispatch("asset",{"path":"../secret"})["ok"])
    def test_demo(self):
        p=Project(ROOT/"demo",True)
        self.assertEqual(len(p.files["game/script.rpy"].parsed["rows"]),9)
        self.assertEqual(len(p.assets),5)
        self.assertTrue(p.asset("game/images/classroom.png")["base64"])
        self.assertIn("pywebviewready",page())

if __name__=="__main__":unittest.main()
