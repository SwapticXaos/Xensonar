import json, pathlib, sys
p=pathlib.Path(sys.argv[1])
a=json.loads((p/"reference/results.json").read_text())
b=json.loads((p/"candidate/results.json").read_text())
rows=lambda v:{(r["priorLagMs"],r["arrivalLagMs"],r["leadMs"]):r for r in v["rows"]}
x,y=rows(a),rows(b)
assert x.keys()==y.keys()
assert len(x)==96
# Timely starts can be protected without conflating them with overdue rescue.
timely=[k for k in x if x[k]["timely"]]
assert len(timely)==69
def shifted(v):return [k for k in timely if v[k]["errorMs"] is None or abs(v[k]["errorMs"])>1/48]
out={"reference":a["summary"],"candidate":b["summary"],"timely":len(timely),
     "referenceTimelyShifted":len(shifted(x)),"candidateTimelyShifted":len(shifted(y)),
     "candidateRemainingCases":shifted(y),
     "perCase":[{"key":k,"reference":x[k],"candidate":y[k]} for k in x]}
(p/"comparison.json").write_text(json.dumps(out,indent=2))
print(json.dumps({k:v for k,v in out.items() if k!="perCase"},indent=2))
sys.exit(0 if not shifted(y) and len(shifted(x))==31 else 1)
