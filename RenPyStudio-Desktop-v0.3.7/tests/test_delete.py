import unittest,tempfile
from pathlib import Path
from project import Project
from rpy_parser import parse_file
from patch_engine import patch_text

class DeleteTests(unittest.TestCase):
    def test_delete_effect_and_dialogue(self):
        src='label start:\r\n    show alice happy\r\n    a "hello # literal" with dissolve # keep\r\n    a "next"\r\n'
        rows=parse_file("game/script.rpy",src)["rows"]
        r=rows[0];e={r["id"]:{"before":[],"after":[],"replace":{str(r["original"][0]["start"]):None},"deleteText":True}}
        out=patch_text(src,rows,e)
        self.assertEqual(out,'label start:\r\n    pass # keep\r\n    a "next"\r\n')
        self.assertEqual(len(parse_file("game/script.rpy",out)["rows"]),1)
    def test_live_delete_and_undo(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);(root/"game").mkdir();f=root/"game/script.rpy"
            src='label start:\n    if flag:\n        show alice happy:\n            zoom 0.5\n        "Old"\n    "Next"\n';f.write_text(src)
            p=Project(root);r=p.files["game/script.rpy"].parsed["rows"][0]
            edits={r["id"]:{"before":[],"after":[],"replace":{str(r["original"][0]["start"]):None},"deleteText":True}}
            p.live_save(edits);self.assertEqual(f.read_text(),'label start:\n    if flag:\n        pass\n    "Next"\n')
            p.live_save({});self.assertEqual(f.read_text(),src)
    def test_protected_effect(self):
        src='label start:\n    show alice happy # keep\n    "Old"\n'
        rows=parse_file("game/script.rpy",src)["rows"];r=rows[0]
        with self.assertRaises(ValueError):patch_text(src,rows,{r["id"]:{"before":[],"after":[],"replace":{str(r["original"][0]["start"]):None}}})
