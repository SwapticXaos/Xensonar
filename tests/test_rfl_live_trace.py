import importlib.util
import pathlib
import tempfile
import unittest
spec=importlib.util.spec_from_file_location("rfl",pathlib.Path(__file__).parents[1]/"tools/analyze_rfl_live_trace.py")
rfl=importlib.util.module_from_spec(spec)
spec.loader.exec_module(rfl)

class TimingJoin(unittest.TestCase):
    def test_exact_join_and_shift_separation(self):
        comp={"id":"p","name":"p","phase":{"sampleRate":48000,"bpm":120},"windows":[{}],
              "events":[{"ctx":1,"noteId":"a","noteStart":1.0,"starts":[{"node":2,"requested":1.0}]},
                        {"ctx":1,"noteId":"b","noteStart":1.125,"starts":[{"node":3,"requested":1.125}]}]}
        def row(requested,applied,arrival):
            return {"node":"2","requestedSec":requested,"appliedSec":applied,"applySec":arrival,"stampSec":arrival,"globalShiftSec":.025}
        r=rfl.analyze(comp,{1:{2:[row(1,1.025,.97)],3:[row(1.125,1.125,1.08)]}})
        self.assertEqual(r["timelyShifted"],1)
        self.assertEqual(r["matchedNotes"],2)
        self.assertEqual(r["nativeShiftMs"]["max"],25)
        self.assertEqual(r["intervalErrorMs"]["min"],-25)
        self.assertEqual(r["unmatched"],[])
        r=rfl.analyze(comp,{1:{2:[row(1,1.025,.97)]}})
        self.assertEqual(len(r["unmatched"]),1)
        self.assertEqual(r["matchedNotes"],1)
    def test_trace_overflow_is_not_green(self):
        with tempfile.TemporaryDirectory() as d:
            p=pathlib.Path(d)/"context-1.csv"
            p.write_text("# count=0 overflow=1\nbatch,node,op,applySec,stampSec,globalShiftSec,requestedSec,appliedSec\n")
            with self.assertRaises(ValueError): rfl.read_trace(p)


    def test_score_coverage_detects_missing_and_duplicate(self):
        pattern={"bars":1,"beatsPerBar":4,"activeTrackIds":["t"],
                 "tracks":[{"id":"t","enabled":True,"volume":1}],
                 "notes":[{"id":i,"trackId":"t","startBeat":b,"velocity":1,"gate":1} for i,b in (("a",1),("b",2))]}
        def event(i,at):return {"noteId":i,"noteStart":at,"starts":[{}]}
        c={"phase":{"anchor":0,"bpm":120,"duration":2,"sampleRate":48000},
           "windows":[{"now":0,"anchor":0,"bpm":120},{"now":2,"anchor":0,"bpm":120}],
           "config":{"synthPattern":pattern},"events":[event("a",.5),event("a",.5)]}
        r=rfl.score_coverage(c)
        self.assertTrue(r["valid"])
        self.assertEqual(r["expected"],2)
        self.assertEqual(len(r["missing"]),1)
        self.assertEqual(len(r["duplicates"]),1)
        c["events"]=[event("a",.5),event("b",1)]
        r=rfl.score_coverage(c)
        self.assertFalse(r["missing"] or r["duplicates"] or r["unexpected"])

if __name__=="__main__": unittest.main()
