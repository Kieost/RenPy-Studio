import tempfile, unittest
from pathlib import Path
from project import Project
from rpy_parser import parse_file
from patch_engine import patch_text

class FlatLabelTests(unittest.TestCase):
    def test_flat_label_and_atl(self):
        source='''define a = Character("A")
image black = Solid("#000")
screen example():
    text "Not dialogue"
label start:
# Comment at root
scene black with fade
a "First"
show a happy with dissolve:
    zoom 0.25
    xalign 0.5
    yalign -0.1
    ease 1.0 alpha 0.0
pause 0.8
a "Second"
centered "Title"
if flag:
    a "Branch"
else:
    a "Other"
python:
    print("Not dialogue")
a "Last"
call chapter2
return
label chapter2:
    a "Indented"
    show a happy at right
    a "More"
a "Flat continuation"
screen other():
    text "Not dialogue"
translate chinese chapter2_abc:
    a "Translation"
'''
        p=parse_file("game/script.rpy",source)
        rows=p["rows"]
        self.assertEqual([r["text"] for r in rows],["First","Second","Title","Branch","Other","Last","Indented","More","Flat continuation","Translation"])
        self.assertEqual(p["diagnostics"]["flat_rows"],7)
        self.assertEqual(p["diagnostics"]["atl_blocks"],1)
        self.assertEqual(rows[1]["original"][0]["atl"],{"zoom":0.25,"xalign":0.5,"yalign":-0.1})
        self.assertEqual(rows[2]["speaker"],"centered")
        self.assertEqual(rows[3]["indent"],"    ")
        self.assertTrue(rows[3]["branch"])
        self.assertFalse(rows[-1]["editable"])
        self.assertEqual(rows[8]["label"],"chapter2")
        edited=patch_text(source,rows,{rows[1]["id"]:{"before":[{"kind":"with","code":"with fade"}],"after":[{"kind":"pause","code":"pause 1"}]}})
        self.assertIn('pause 0.8\nwith fade\na "Second"\npause 1\ncentered',edited)
        self.assertIn('    yalign -0.1\n    ease 1.0 alpha 0.0',edited)

    def test_static_declarations_and_translation_isolation(self):
        source='''label start:
"First"
init python:
    x = "Not dialogue"
screen example():
    text "Not dialogue"
translate chinese strings:
    old "A"
    new "B"
translate chinese start_abc:
    "Translated"
label next:
"Next"
'''
        p=parse_file("game/script.rpy",source)
        self.assertEqual([r["text"] for r in p["rows"]],["First","Translated","Next"])
        self.assertFalse(p["rows"][1]["editable"])
        self.assertEqual(p["rows"][2]["label"],"next")

    def test_project_solids_and_resolution(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);game=root/"game";game.mkdir()
            (game/"gui.rpy").write_text("init python:\n    gui.init(1920, 1080)\n")
            (game/"script.rpy").write_text('image black = Solid("#000")\nlabel start:\nscene black\n"Hello"\n')
            p=Project(root).payload()
            self.assertEqual(p["solids"],{"black":"#000"})
            self.assertEqual(p["resolution"],[1920,1080])
            self.assertEqual(len(p["files"][1]["parsed"]["rows"]),1)
