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
        self.assertTrue(diagnose.arm_rank_matches("B", 756, "worklet-url"))
        self.assertFalse(diagnose.arm_rank_matches("B", 0, "worklet-url"))

    def test_confirm_actual_loader_usage_not_only_environment(self):
        def log(*phases):
            return "\n".join(f"100 ms  self-test diagnostic JS worklet-{i}:{phase}"
                             for i, phase in enumerate(phases, 1))
        blob = log("policy-blob-installed", "load-blob", "load-data")
        data = log("policy-data-installed", "convert-blob", "load-data")
        self.assertTrue(diagnose.observe_worklet_policy(blob, "blob")["confirmed"])
        self.assertTrue(diagnose.observe_worklet_policy(data, "data")["confirmed"])
        self.assertFalse(diagnose.observe_worklet_policy(data, "blob")["confirmed"])
        self.assertFalse(diagnose.observe_worklet_policy(data + "\n" + log("load-blob"), "data")["confirmed"])
        self.assertFalse(diagnose.observe_worklet_policy(log("policy-data-installed"), "data")["confirmed"])
        self.assertFalse(diagnose.observe_worklet_policy(log("policy-data-installed", "load-data"), "data")["confirmed"])
        self.assertFalse(diagnose.observe_worklet_policy("", "data")["confirmed"])

    def test_acceptance_preserves_control_failure_and_rejects_candidate_failure_or_unknown_policy(self):
        def result(arm, passed=True, confirmed=True, rank=True, setup=None):
            return {"arm": arm, "probe_pass": passed, "policy": {"confirmed": confirmed},
                    "rank_confirmed": rank, "setup_error": setup}
        control_failure = result("A", passed=False)
        self.assertTrue(diagnose.experiment_gate([control_failure, result("B")], "worklet-url"))
        self.assertFalse(diagnose.experiment_gate([control_failure, result("B", passed=False)], "worklet-url"))
        self.assertFalse(diagnose.experiment_gate([control_failure, result("B", confirmed=False)], "worklet-url"))
        self.assertFalse(diagnose.experiment_gate([control_failure, result("B", rank=False)], "worklet-url"))
        self.assertFalse(diagnose.experiment_gate([result("A", setup="failed"), result("B")], "worklet-url"))
        self.assertFalse(diagnose.experiment_gate([control_failure, result("B")], "sink"))


    def test_first_note_gate_requires_real_comparable_observations(self):
        def row(arm, passed=True, exit_code=0):
            def note(proc):
                return {"processor": proc, "portMs": 1.0, "observedSignalMs": 40.0, "peak": .2}
            return {"arm": arm, "probe_pass": passed, "exit": exit_code,
                    "rank_confirmed": True, "policy": {"confirmed": True}, "setup_error": None,
                    "first_note": {"pass": True, "mode": "blob" if arm == "A" else "data",
                                   "errors": [], "nodalReady": {"elapsedMs": 12, "powerClicked": True},
                                   "psyReadyMs": 20,
                                   "notes": {"nodal": [note("xensonar-nodal-instrument-v1") for _ in range(4)],
                                             "psy": [note("xen-psylab-v1") for _ in range(4)]},
                                   "media": {"observedRoundTripMs": 500, "tracks": 1, "peak": 1,
                                             "outChunks": 5, "inChunks": 6}}}
        a, b = row("A"), row("B")
        self.assertTrue(diagnose.experiment_gate([a, b], "first-note"))
        b["first_note"]["notes"]["psy"] = []
        self.assertFalse(diagnose.experiment_gate([a, b], "first-note"))
        b = row("B")
        b["first_note"]["mode"] = "blob"
        self.assertFalse(diagnose.experiment_gate([a, b], "first-note"))
        b = row("B")
        self.assertFalse(diagnose.experiment_gate([row("A", False, 1), b], "first-note"))
        self.assertFalse(diagnose.experiment_gate([row("A", False, 124), b], "first-note"))
        self.assertTrue(diagnose.experiment_gate([row("A"), row("A"), row("A"), row("A", False, 124), b], "first-note"))
        summary = diagnose.first_note_summary([a, b])
        self.assertEqual(summary[0]["nodal_first_portMs_median"], 1.0)
        self.assertEqual(summary[1]["psy_warm_observedSignalMs_median"], 40.0)


if __name__ == "__main__":
    unittest.main()
