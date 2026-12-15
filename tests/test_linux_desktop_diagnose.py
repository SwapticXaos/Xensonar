import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location(
    "diagnose", Path(__file__).resolve().parents[1] / "tools/linux_desktop_diagnose.py")
diagnose = importlib.util.module_from_spec(spec)
spec.loader.exec_module(diagnose)


class DiagnosticRunnerTests(unittest.TestCase):
    def test_select_process_group_and_descendants_without_unrelated_processes(self):
        rows = {
            10: {"pgid": 10, "ppid": 1},
            11: {"pgid": 10, "ppid": 10},
            12: {"pgid": 12, "ppid": 11},
            13: {"pgid": 13, "ppid": 12},
            20: {"pgid": 20, "ppid": 1},
        }
        self.assertEqual(set(diagnose.related_processes(10, rows)), {10, 11, 12, 13})

    def test_rank_is_checked_and_unknown_does_not_pass(self):
        self.assertEqual(diagnose.rank_from_inspect("  Rank   primary + 500 (756)\n"), 756)
        self.assertEqual(diagnose.rank_from_inspect("  Rank   none (0)\n"), 0)
        self.assertIsNone(diagnose.rank_from_inspect("No such element"))
        self.assertTrue(diagnose.arm_rank_matches("A", 756))
        self.assertTrue(diagnose.arm_rank_matches("B", 0))
        self.assertFalse(diagnose.arm_rank_matches("A", 0))
        self.assertFalse(diagnose.arm_rank_matches("B", 756))
        self.assertFalse(diagnose.arm_rank_matches("B", None))


if __name__ == "__main__":
    unittest.main()
