"""Regression test: only the RPC function is exposed to pywebview."""
import inspect
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import studio

class DesktopBridgeTests(unittest.TestCase):
    def test_native_window_not_exposed(self):
        registered = {}
        calls = []

        class Event:
            def __iadd__(self,callback):
                self.callback=callback
                return self
        class FakeWindow:
            events=SimpleNamespace(closing=Event())
            @property
            def native(self):
                raise AssertionError("Native window must not be reflected")

            def expose(self, *functions):
                calls.append("expose")
                for function in functions:
                    registered[function.__name__] = function

        window = FakeWindow()

        def create_window(*args, **kwargs):
            calls.append("create")
            self.assertIsNone(kwargs.get("js_api"))
            self.assertTrue(kwargs["resizable"])
            self.assertFalse(kwargs["frameless"])
            self.assertFalse(kwargs["confirm_close"])
            return window

        def start(**kwargs):
            calls.append("start")
            self.assertEqual(set(registered), {"dispatch"})
            dispatch = registered["dispatch"]
            self.assertEqual(list(inspect.signature(dispatch).parameters), ["op", "data"])
            result = dispatch("boot", {})
            self.assertTrue(result["ok"], result)
            self.assertEqual(result["data"]["version"], "0.3.12")
            self.assertNotIn("project",result["data"])
            self.assertEqual(result["data"]["recent"],[])
            self.assertFalse(dispatch("unknown_operation", {})["ok"])

        webview = SimpleNamespace(create_window=create_window, start=start)
        with tempfile.TemporaryDirectory() as td:
            with patch.dict(sys.modules, {"webview": webview}), \
                 patch.object(studio, "DATA", Path(td)), \
                 patch.object(sys, "argv", ["studio.py"]):
                studio.main()

        self.assertEqual(calls, ["create", "expose", "start"])

if __name__ == "__main__":
    unittest.main()
