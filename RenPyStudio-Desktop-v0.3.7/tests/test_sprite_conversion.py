import unittest
from rpy_parser import parse_file
from patch_engine import patch_text

class SpriteConversionTests(unittest.TestCase):
    def test_show_hide_and_back(self):
        src='label start:\n    show lan happy as lan2 with dissolve:\n        zoom 0.25\n        ease 0.5 xoffset -350\n    "First"\n    hide lan with dissolve\n    "Second"\n'
        rows=parse_file("game/script.rpy",src)["rows"]
        a,b=rows
        edits={
            a["id"]:{"before":[],"after":[],"replace":{str(a["original"][0]["start"]):{"kind":"hide","code":"hide lan2 with dissolve"}}},
            b["id"]:{"before":[],"after":[],"replace":{str(b["original"][0]["start"]):{"kind":"show","code":"show lan happy with dissolve:\n    zoom 0.25"}}}
        }
        out=patch_text(src,rows,edits)
        self.assertEqual(out,'label start:\n    hide lan2 with dissolve\n    "First"\n    show lan happy with dissolve:\n        zoom 0.25\n    "Second"\n')
        edits[a["id"]]["replace"][str(a["original"][0]["start"])]={"kind":"pause","code":"pause 1"}
        with self.assertRaises(ValueError):patch_text(src,rows,edits)
    def test_protected_show(self):
        src='label start:\n    show lan happy # preserve\n    "First"\n'
        rows=parse_file("game/script.rpy",src)["rows"]
        a=rows[0]
        edits={a["id"]:{"before":[],"after":[],"replace":{str(a["original"][0]["start"]):{"kind":"hide","code":"hide lan"}}}}
        with self.assertRaises(ValueError):patch_text(src,rows,edits)
