#!/usr/bin/env python3
"""Join actual RFL schedule events with native command application, without inferring PCM onset."""
import csv, json, math, pathlib, statistics, sys
from collections import defaultdict

def quantile(values, q):
    if not values: return None
    v=sorted(values)
    i=(len(v)-1)*q
    a,b=math.floor(i),math.ceil(i)
    return round(v[a]+(v[b]-v[a])*(i-a),4)

def metrics(values):
    return {"count":len(values),"median":quantile(values,.5),"p95_abs":quantile([abs(v) for v in values],.95),
            "min":round(min(values),4) if values else None,"max":round(max(values),4) if values else None}

def read_trace(file):
    with file.open() as f:
        header=f.readline().strip()
        meta=dict(x.split("=") for x in header.removeprefix("# ").split())
        rows=list(csv.DictReader(f))
    if int(meta["count"])!=len(rows) or int(meta["overflow"]):
        raise ValueError(f"{file}: incomplete trace {meta}")
    by_node=defaultdict(list)
    for row in rows:
        if row["op"]!="start": continue
        row.update({k:float(row[k]) for k in ("applySec","stampSec","globalShiftSec","requestedSec","appliedSec")})
        if not all(math.isfinite(row[k]) for k in ("applySec","stampSec","globalShiftSec","requestedSec","appliedSec")):
            raise ValueError("nonfinite trace")
        by_node[int(row["node"])].append(row)
    return by_node

def analyze(comp, traces=None):
    phase=comp["phase"]
    sr=phase["sampleRate"]
    tol=1/sr+1e-8
    events=comp["events"]
    plan_offsets=[];timely_shifts=[];all_shifts=[];notes=[];unmatched=[];unobserved=0
    for event in events:
        if not event["starts"]:
            unobserved+=1
            continue
        wanted=min(s["requested"] for s in event["starts"])
        plan_offsets.append((wanted-event["noteStart"])*1000)
        if traces is None: continue
        applied=[]
        for s in event["starts"]:
            candidates=[v for v in traces.get(event["ctx"],{}).get(s["node"],[])
                        if abs(v["requestedSec"]-s["requested"])<=tol]
            if len(candidates)!=1:
                unmatched.append(dict(noteId=event["noteId"],ctx=event["ctx"],node=s["node"],matches=len(candidates)))
                continue
            row=candidates[0]
            shift=(row["appliedSec"]-row["requestedSec"])*1000
            remaining=(row["requestedSec"]-row["applySec"])*1000
            all_shifts.append(shift)
            if remaining>=15-1e-8: timely_shifts.append(shift)
            applied.append({**row, "node": s["node"], "remainingMs": remaining, "shiftMs": shift})
        if len(applied)==len(event["starts"]):
            first=min(v["appliedSec"] for v in applied)
            notes.append(dict(noteId=event["noteId"],noteStart=event["noteStart"],requestedFirst=wanted,
                              appliedFirst=first,firstShiftMs=(first-wanted)*1000,applied=applied))
    # Chord spread and interval jitter computed from requested first-start
    # times, not from guessed PCM peaks; group only truly simultaneous starts.
    groups=defaultdict(list)
    for n in notes: groups[round(n["requestedFirst"]*sr)].append(n["appliedFirst"])
    chord_spreads=[(max(v)-min(v))*1000 for v in groups.values() if len(v)>1]
    timeline=sorted((f/sr,min(v)) for f,v in groups.items())
    interval_errors=[((b[1]-a[1])-(b[0]-a[0]))*1000 for a,b in zip(timeline,timeline[1:])]
    return {"name":comp["name"],"id":comp["id"],"sampleRate":sr,"bpm":phase["bpm"],"events":len(events),
            "schedulerWindows":len(comp["windows"]),"eventsWithoutSourceStart":unobserved,
            "sourceStarts":sum(len(e["starts"]) for e in events),
            "plannerToFirstRequestedMs":metrics(plan_offsets),
            "nativeShiftMs":metrics(all_shifts),"timelyShiftMs":metrics(timely_shifts),
            "timelyShifted":sum(abs(x)>tol*1000 for x in timely_shifts),
            "unmatched":unmatched,"matchedNotes":len(notes),"chordSpreadMs":metrics(chord_spreads),
            "intervalErrorMs":metrics(interval_errors),"notes":notes}

def main(root):
    root=pathlib.Path(root)
    out=[];ok=True
    for file in sorted([*root.glob("*/report.json"),*root.glob("chromium-*.json")]):
        report=json.loads(file.read_text())
        mode=report.get("mode")
        traces=None
        if mode=="native":
            traces={int(p.stem.split("-")[1]):read_trace(p) for p in file.parent.glob("context-*.csv")}
            if not traces: ok=False
        comps=[analyze(c,traces) for c in report.get("compositions",[])]
        valid=report.get("pass") is True and len(comps)==3 and all(c["sourceStarts"]>0 for c in comps)
        if mode=="native":
            valid=valid and all(c["matchedNotes"]>0 and not c["unmatched"] for c in comps)
        ok=ok and valid
        out.append(dict(file=str(file.relative_to(root)),mode=mode,stressMs=report.get("stressMs",0),valid=valid,fatal=report.get("fatal"),compositions=comps))
        for c in comps:
            print(json.dumps({k:v for k,v in c.items() if k not in ("notes","unmatched")}|{"run":str(file.relative_to(root)),"mode":mode,"unmatched":len(c["unmatched"])}),flush=True)
    (root/"joined-timing.json").write_text(json.dumps(out,indent=2))
    modes={m:sum(r["valid"] and r["mode"]==m and r["stressMs"]==0 for r in out) for m in ("native","webview","chromium")}
    stress={ms:sum(r["valid"] and r["mode"]=="native" and r["stressMs"]==ms for r in out) for ms in (25,50)}
    print(json.dumps({"validRuns":modes,"stressRuns":stress,"gate":ok},indent=2))
    return 0 if ok and all(n==2 for n in modes.values()) and all(n==1 for n in stress.values()) else 1

if __name__=="__main__": sys.exit(main(sys.argv[1]))
