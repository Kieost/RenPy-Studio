import unittest,tempfile
from pathlib import Path
from patch_engine import validate_event,patch_text
from rpy_parser import parse_file,declarations
from project import Project

class VisualEventTests(unittest.TestCase):
    def test_supported_visual_commands(self):
        cases=[
            ("show","show lan happy guitar at left with dissolve"),
            ("show","show lan happy2 with Dissolve(0.8)"),
            ("show","show lan happy as lan2 at right zorder 10 with easeinleft"),
            ("show",'show expression "images/lan with guitar.png" as lan with dissolve'),
            ("hide","hide lan with moveoutleft"),
            ("scene","scene bg room with Fade(0.4, 0, 0.4)"),
            ("with","with hpunch"),("with","with wipeleft"),("with","with None")]
        for k,c in cases:self.assertEqual(validate_event({"kind":k,"code":c}),c)
    def test_reject_arbitrary_expressions(self):
        for k,c in [("show","show lan happy with evil()"),("show","show lan happy with unknown"),("with","with __import__(\"os\")"),("hide","hide lan with dissolve; pass"),("scene","scene bg room with Fade(1, 0, bad())"),("show","show lan happy at bad()")]:
            with self.subTest(c=c),self.assertRaises(ValueError):validate_event({"kind":k,"code":c})
    def test_preserve_source_and_indent(self):
        src='label start:\r\n    show lan happy with dissolve\r\n    "Hi"\r\n'
        p=parse_file("game/script.rpy",src);row=p["rows"][0]
        self.assertEqual(row["original"][0]["code"],"show lan happy with dissolve")
        out=patch_text(src,p["rows"],{row["id"]:{"before":[{"kind":"show","code":"show lan happy2 with Dissolve(0.8)"}],"after":[{"kind":"hide","code":"hide lan with moveoutleft"}]}})
        self.assertEqual(out,'label start:\r\n    show lan happy with dissolve\r\n    show lan happy2 with Dissolve(0.8)\r\n    "Hi"\r\n    hide lan with moveoutleft\r\n')
    def test_image_declarations_and_automatic_names(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);d=root/"game/images/lan";d.mkdir(parents=True)
            (d/"Lan Happy Guitar.png").write_bytes(b"dummy")
            (d/"lan happy2.png").write_bytes(b"dummy")
            (root/"game/script.rpy").write_text('image lan smile = "custom.png"\nimage lan blink:\n    "lan smile"\nlabel start:\n    "Hi"\n',encoding="utf-8")
            p=Project(root)
            self.assertIn("lan happy guitar",p.images)
            self.assertIn("lan happy2",p.images)
            self.assertIn("lan blink",p.images)
            self.assertEqual(p.images["lan smile"],"custom.png")
