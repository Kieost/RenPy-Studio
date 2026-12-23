import unittest,tempfile
from pathlib import Path
from rpy_parser import parse_file
from patch_engine import patch_text,validate_event,validate_edits
from project import Project

class EditATLTests(unittest.TestCase):
    def test_replace_atl_and_insert_at_same_boundary(self):
        src='label start:\r\n    "First"\r\n    show lan smile guitar with dissolve:\r\n        zoom 0.25\r\n        xalign 0.5\r\n        yalign -0.1\r\n        ease 0.5 xoffset -350\r\n    "Second"\r\n    # keep this comment\r\n    "Third"\r\n'
        p=parse_file("game/script.rpy",src);r0,r1,r2=p["rows"];ev=r1["original"][0]
        self.assertTrue(ev["sourceSafe"])
        self.assertEqual(ev["atlCode"],"show lan smile guitar with dissolve:\n    zoom 0.25\n    xalign 0.5\n    yalign -0.1\n    ease 0.5 xoffset -350")
        self.assertEqual(p["statements"][1]["end"],ev["end"])
        new="show lan smile guitar with dissolve:\n    zoom 0.3\n    ease 1.0 xalign 1.0 yalign 0.8 knot 0.0"
        e={r0["id"]:{"before":[],"after":[{"kind":"pause","code":"pause 0.2"}]},r1["id"]:{"before":[],"after":[],"replace":{str(ev["start"]):{"kind":"show","code":new}}}}
        out=patch_text(src,p["rows"],e)
        self.assertIn('    "First"\r\n    pause 0.2\r\n    show lan smile guitar with dissolve:\r\n        zoom 0.3\r\n        ease 1.0 xalign 1.0 yalign 0.8 knot 0.0\r\n    "Second"\r\n    # keep this comment\r\n',out)
        self.assertNotIn("xoffset -350",out)
    def test_protect_comments_and_nested_atl(self):
        for body in ["        zoom 1.0 # important\n","        # important\n        zoom 1.0\n","        parallel:\n            linear 1.0 xalign 0.0\n"]:
            src='label start:\n    show lan happy:\n'+body+'    "Hi"\n'
            r=parse_file("game/script.rpy",src)["rows"][0];ev=r["original"][0]
            self.assertFalse(ev["sourceSafe"])
            with self.assertRaises(ValueError):patch_text(src,[r],{r["id"]:{"before":[],"after":[],"replace":{str(ev["start"]):{"kind":"show","code":"show lan sad"}}}})
    def test_validate_atl(self):
        good="show lan happy:\n    zoom 0.25 xalign 0.0 yalign -0.1\n    ease 0.5 xoffset -350\n    linear 2 xalign 1.0 yalign 0.8 knot 0.0 knot 0.3\n    pause 0.2\n    repeat"
        self.assertEqual(validate_event({"kind":"show","code":good}),good)
        for body in ["    function evil","    zoom foo()","    ease 1 xoffset 1.2","    alpha 2","    linear 1 xalign 1 knot 0 knot 1 knot 2","    repeat","    zoom 1\n    repeat","    linear -1 zoom 2","    zoom 1\n    $ evil()","    zoom 1\nshow evil"]:
            with self.subTest(body=body),self.assertRaises(ValueError):validate_event({"kind":"show","code":"show lan happy:\n"+body})
    def test_save_export_and_backup(self):
        # Exercise both line endings independently of the host OS.
        # Text-mode writes/reads can silently translate newlines on Windows.
        for newline in ("\n","\r\n"):
            with self.subTest(newline=repr(newline)),tempfile.TemporaryDirectory() as td:
                root=Path(td);(root/"game").mkdir();f=root/"game/script.rpy"
                src='label start:\n    show lan happy with dissolve\n    "Hi"\n'.replace("\n",newline)
                f.write_bytes(src.encode("utf-8"))
                p=Project(root);r=p.files["game/script.rpy"].parsed["rows"][0];ev=r["original"][0]
                e={r["id"]:{"before":[],"after":[],"replace":{str(ev["start"]):{"kind":"show","code":"show lan happy:\n    xalign 0.0\n    ease 1.0 xalign 1.0"}}}}
                self.assertEqual(p.source("game/script.rpy",e,True),src)
                expected='label start:\n    show lan happy:\n        xalign 0.0\n        ease 1.0 xalign 1.0\n    "Hi"\n'.replace("\n",newline)
                self.assertEqual(p.source("game/script.rpy",e),expected)
                p.save(e)
                self.assertEqual(f.read_bytes(),expected.encode("utf-8"))
                self.assertEqual(next((root/".renpy-studio/backups").rglob("script.rpy")).read_bytes(),src.encode("utf-8"))
                import zipfile
                with zipfile.ZipFile(p.export(e,root/"export.zip")) as z:
                    self.assertEqual(z.read("game/script.rpy"),expected.encode("utf-8"))
