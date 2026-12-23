import tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import studio

class OnboardingTests(unittest.TestCase):
    def test_first_run_and_persistence(self):
        with tempfile.TemporaryDirectory() as td,patch.object(studio,"DATA",Path(td)):
            b=studio.Bridge()
            self.assertFalse(b.dispatch("boot")["data"]["guideSeen"])
            self.assertFalse(b.dispatch("preferences",{"guideSeen":"true"})["ok"])
            self.assertTrue(b.dispatch("preferences",{"guideSeen":True})["data"]["guideSeen"])
            self.assertTrue(studio.Bridge().dispatch("boot")["data"]["guideSeen"])
            self.assertTrue(studio.Bridge().dispatch("config")["data"]["liveWrite"])
