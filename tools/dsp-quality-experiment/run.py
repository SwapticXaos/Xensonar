"""Run native Stretch/Pitch comparisons on the isolated measurements branch."""
import csv
import json
import statistics
import subprocess
from pathlib import Path
import numpy as np
import sys

repo = Path.cwd()
external = repo / 'tools/native-dsp-integration-02/external'
sys.path.insert(0, str(external))
from fixtures_metrics import fixtures, analyze

workspace = repo / '.quality-measurements'
workspace.mkdir()
evidence = workspace / 'evidence'
evidence.mkdir()
patches = json.loads(Path(__file__).with_name('experiments.json').read_text())
graph = repo / 'native/graph'
pinned = '17495abaf0fc8488af09590cf8a69648660ad116'
original = subprocess.check_output(['git', 'show', pinned + ':native/graph/xg_stretch.cpp'], text=True)
source = {'branch': original}
for name, (old, new) in patches.items():
    assert original.count(old) == 1, name
    source[name] = original.replace(old, new)
for name, content in source.items():
    cpp = workspace / (name + '.cpp')
    cpp.write_text(content)
    subprocess.run(['g++', '-std=c++20', '-O2', '-fno-fast-math', '-ffp-contract=off', '-pthread',
                    '-I' + str(graph), str(external / 'stretch_bench.cpp'), str(cpp), '-l:librubberband.so.2',
                    '-o', str(workspace / name)], check=True)
    print('built', name, flush=True)

if len(source) > 2:
    check = repo / 'tools/native-dsp-formant-quality-01/check.py'
    for mode in ('initial', 'second'):
        cmd = [sys.executable, str(check), '--out', str(evidence / mode)]
        if mode == 'second':
            cmd.append('--holdout')
        for label in ('branch', 'cap24', 'cap30', 'limitUp'):
            cmd.extend(['--engine', label, str(workspace / label)])
        subprocess.run(cmd, check=True)
        rows = json.loads((evidence / mode / 'results.json').read_text())
        previous = {r['case']:r for r in rows if r['engine']=='branch'}
        for label in ('cap24', 'cap30', 'limitUp'):
            current = [r for r in rows if r['engine']==label]
            print('FORMANT', mode, label, flush=True)
            for key in ('band_oracle_mae_db','harmonic_hellinger','rms_change_db','peak'):
                d = [r[key]-previous[r['case']][key] for r in current]
                print(key, 'median paired delta', round(statistics.median(d),5),
                      'mean', round(statistics.mean(d),5), 'worst up', round(max(d),5),
                      'better/equal/worse', sum(x<0 for x in d), sum(x==0 for x in d), sum(x>0 for x in d),
                      'clip' if key=='peak' else '',sum(r[key]>1 for r in current) if key=='peak' else '',flush=True)
            print('per-high-f0', [(r['case'], round(r['band_oracle_mae_db']-previous[r['case']]['band_oracle_mae_db'],3), round(r['harmonic_hellinger']-previous[r['case']]['harmonic_hellinger'],4)) for r in current if r['f0']>=220],flush=True)

rng = np.random.default_rng(31241)
sr = 48000
raw = evidence / 'raw_input.bin'
target = evidence / 'raw_output.bin'
cases = []
for r in fixtures():
    if r[0]=='transient_stretch':
        name,x,time,pitch,formant,meta = r
        for factor in (.65, 1.5, 2.0):
            cases.append((f'{name}_{factor}', x, factor, pitch, meta['onsets']))
for case, positions, durations, ratios in [
    ('close_hits', [.16,.213,.31,.52,.76,1.1], [.010]*6, (.65,1.5)),
    ('asymmetric_hits', [.025,.12,.43,.93,1.14], [.004,.018,.009,.012,.008], (.8,1.7)),
    ('sparse_hits', [.15,.52,1.05], [.006,.009,.005], (.3,2.4))
]:
    x = np.zeros(57600, dtype='<f4')
    for pos, sec in zip(positions,durations):
        start = round(sr * pos)
        length = round(sr * sec)
        z = rng.normal(0,.22,length)*np.exp(-np.arange(length)/(sr*sec*.18))
        x[start:start+length] += z
    for factor in ratios:
        cases.append((f'{case}_{factor}', x[None,:], factor, 1.0, positions))
rows=[]
for name, x, time, pitch, onsets in cases:
    x.tofile(raw)
    for label, engine in (('branch','xg4'),('pin','xg4'),('branch','rb3'),('branch','rb2')):
        subprocess.run([str(workspace/label),engine,str(raw),str(target),str(sr),str(x.shape[0]),str(x.shape[1]),
                        str(time),str(pitch),'0','1'],check=True,capture_output=True)
        y = np.fromfile(target,dtype='<f4').reshape((x.shape[0],-1))
        m = analyze(x,y,time,{'onsets':onsets})
        assert m['finite']
        if engine=='xg4':
            assert m['length_error_samples']==0
        row=dict(case=name,engine=label if engine=='xg4' else engine,**m)
        print('TRANSIENT',name,row['engine'],m['transient_abs_peak_offset_ms_median'],m['transient_abs_peak_offset_ms_max'],
              m['transient_energy_90pct_width_ms_median'],m['transients_measured'],m['peak'],flush=True)
        rows.append(row)
(evidence/'transients.json').write_text(json.dumps(rows,indent=2))
raw.unlink()
target.unlink()
