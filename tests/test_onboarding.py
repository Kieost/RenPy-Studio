import tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import studio

class OnboardingTests(unittest.TestCase):
    def test_first_run_and_persistence(self):
        with tempfile.TemporaryDirectory() as td,patch.object(studio,"DATA",Path(td)):
            b=studio.Bridge()
            self.assertFalse(b.dispatch("boot")["data"]["workspaceGuideSeen"])
            # The old library guide does not suppress the new workspace guide.
            self.assertTrue(b.dispatch("preferences",{"guideSeen":True})["ok"])
            self.assertFalse(studio.Bridge().dispatch("boot")["data"]["workspaceGuideSeen"])
            self.assertFalse(b.dispatch("preferences",{"workspaceGuideSeen":"true"})["ok"])
            self.assertTrue(b.dispatch("preferences",{"workspaceGuideSeen":True})["data"]["workspaceGuideSeen"])
            self.assertTrue(studio.Bridge().dispatch("boot")["data"]["workspaceGuideSeen"])
            self.assertTrue(studio.Bridge().dispatch("config")["data"]["liveWrite"])
