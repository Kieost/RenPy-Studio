import unittest,tempfile
from pathlib import Path
from project import Project
from patch_engine import validate_event, original_code

class ClipboardTests(unittest.TestCase):
    def test_copy_eligibility_matches_insertion(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);(root/"game").mkdir()
            (root/"game/script.rpy").write_text(
                'label start:\n'
                '    show alice normal at center:\n'
                '        alpha 0.0\n'
                '        linear 0.4 alpha 1.0\n'
                '    "First"\n'
                '    show alice happy at custom_transform\n'
                '    "Second"\n'
                '    show alice normal # keep\n'
                '    "Third"\n',encoding="utf-8")
            project=Project(root)
            rows=project.file_payload("game/script.rpy")["rows"]
            first,second,third=[r["original"][0] for r in rows]
            self.assertTrue(first["copySafe"])
            self.assertEqual(validate_event({"kind":first["kind"],"code":original_code(first)}),
                "show alice normal at center:\n    alpha 0.0\n    linear 0.4 alpha 1.0")
            self.assertFalse(second["copySafe"])
            self.assertFalse(third["copySafe"])
