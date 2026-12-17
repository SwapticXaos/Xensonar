#!/usr/bin/env python3
"""Check exact isolation and deterministic native Stretch PCM on mixed rates/lengths."""
import argparse, hashlib, json, subprocess
from pathlib import Path
import numpy as np
p=argparse.ArgumentParser()
p.add_argument('--main',type=Path,required=True)
p.add_argument('--candidate',type=Path,required=True)
p.add_argument('--out',type=Path,required=True)
args=p.parse_args();out=args.out;out.mkdir(parents=True,exist_ok=False)
rows=[]
for i,(sr,channels,ratio,pitch,signal) in enumerate([
    (44100,2,.8,.8,'vowel'),(48000,1,1.3,1.5,'vowel'),(96000,2,1.2,1.25,'vowel'),
    (8000,1,1.0,.8,'tone'),(48000,2,1.0,1.0,'vowel'),(48000,2,1.5,1.0,'impulse'),
    (48000,2,1.0,1.25,'silence'),(48000,2,.75,.67,'noise'),(48000,1,1.0,1.12,'short')]):
    n=256 if signal=='short' else int(.65*sr);t=np.arange(n)/sr
    rng=np.random.default_rng(8731+i)
    if signal=='vowel':
        x=sum((np.exp(-.5*((h*130-620)/110)**2)+np.exp(-.5*((h*130-1450)/180)**2)+np.exp(-.5*((h*130-2600)/250)**2))*np.sin(2*np.pi*h*130*t+h*.91) for h in range(1,min(76,int(sr/260))))
        x*=.5/abs(x).max()
    elif signal=='impulse':
        x=np.zeros(n);x[sr//5:sr//5+20]=.4
    elif signal=='noise': x=rng.normal(0,.1,n)
    elif signal=='silence': x=np.zeros(n)
    else:x=.25*np.sin(2*np.pi*440*t)
    pcm=np.asarray([x] if channels==1 else [x,-.5*x],dtype='<f4')
    inp=out/'input.raw';dest=out/'output.raw';pcm.tofile(inp)
    def run(binary,engine,formant):
        subprocess.run([str(binary.resolve()),engine,str(inp),str(dest),str(sr),str(channels),str(n),str(ratio),str(pitch),str(int(formant)),'1'],capture_output=True,check=True)
        a=np.fromfile(dest,dtype='<f4').reshape((channels,-1))
        assert np.all(np.isfinite(a)) and a.shape[1]==int(n*ratio+.5)
        return a
    main=run(args.main,'xg4',False);cand=run(args.candidate,'xg4',False)
    assert main.tobytes()==cand.tobytes(),('formant-off changed',i)
    before=run(args.main,'xg4',True)
    one=run(args.candidate,'xg1',True);four=run(args.candidate,'xg4',True)
    assert one.tobytes()==four.tobytes(),('worker-dependent',i)
    if pitch==1: assert before.tobytes()==four.tobytes()
    if signal=='silence': assert np.count_nonzero(four)==0
    if channels==2: assert np.max(abs(four[1]+.5*four[0]))<1e-6
    rows.append(dict(case=i,sr=sr,channels=channels,time=ratio,pitch=pitch,signal=signal,frames=four.shape[1],
      off_equal=True,workers_equal=True,pitch_unity_equal=(True if pitch==1 else None),finite=True,
      output_peak=float(abs(four).max()),formant_main_peak=float(abs(before).max()),
      main_formant_sha256=hashlib.sha256(before.tobytes()).hexdigest(),candidate_formant_sha256=hashlib.sha256(four.tobytes()).hexdigest()))
    print(i,signal,'pass',flush=True)
inp.unlink();dest.unlink()
(out/'results.json').write_text(json.dumps(rows,indent=2))
