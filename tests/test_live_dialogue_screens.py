import unittest,tempfile
from pathlib import Path
from project import Project
from patch_engine import patch_text
from rpy_parser import parse_file
from screen_preview import scan_screens

class LiveDialogueScreenTests(unittest.TestCase):
    def test_exact_dialogue_literal(self):
        src='label start:\r\n    lan happy "Old" id first with dissolve # preserve\r\n    "Name" \'Second\' nointeract\r\n    "Third"\r\n'
        rows=parse_file("game/script.rpy",src)["rows"]
        self.assertEqual(len(rows),3)
        edits={r["id"]:{"before":[],"after":[],"text":'新文本 "quoted"\n[score] {b}标签{/b} \\test'} for r in rows}
        out=patch_text(src,rows,edits)
        self.assertIn('lan happy "新文本 \\"quoted\\"\\n[score] {b}标签{/b} \\\\test" id first with dissolve # preserve\r\n',out)
        self.assertIn('"Name" "新文本',out)
        self.assertEqual([r["text"] for r in parse_file("game/script.rpy",out)["rows"]],[e["text"] for e in edits.values()])
    def test_live_write_undo_conflict(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);(root/"game").mkdir();f=root/"game/script.rpy"
            src='label start:\n    "Old"\n';f.write_text(src)
            p=Project(root);r=p.files["game/script.rpy"].parsed["rows"][0]
            edits={r["id"]:{"before":[],"after":[],"text":"New"}}
            first=p.live_save(edits);self.assertIn('"New"',f.read_text())
            self.assertEqual((Path(first["backup"])/"game/script.rpy").read_text(),src)
            second=p.live_save({});self.assertEqual(f.read_text(),src)
            self.assertIn('"New"',(Path(second["backup"])/"game/script.rpy").read_text())
            p.live_save(edits);f.write_text("external")
            with self.assertRaises(ValueError):p.live_save({})
            self.assertEqual(f.read_text(),"external")
    def test_screen_inventory(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);(root/"game").mkdir();f=root/"game/screens.rpy"
            f.write_text('define gui.main_menu_background = "gui/main.png"\nstyle window:\n    background Frame("gui/textbox.png", 5, 5)\nscreen main_menu():\n    add gui.main_menu_background\n    use navigation\nscreen navigation():\n    vbox:\n        textbutton _("Start") action Start()\nscreen say(who, what):\n    window:\n        id "window"\n        text what id "what"\n')
            p=Project(root);m=scan_screens(p.files)
            self.assertEqual(set(m["screens"]),{"main_menu","navigation","say"})
            self.assertEqual(m["values"]["gui.main_menu_background"],'"gui/main.png"')
            self.assertEqual(m["styles"]["window"]["nodes"][0]["code"],'background Frame("gui/textbox.png", 5, 5)')
            self.assertIn('text what id "what"',m["screens"]["say"]["source"])
