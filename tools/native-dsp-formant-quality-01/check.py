#!/usr/bin/env python3
"""Exploratory stationary formant-envelope test, not a listening score."""
import argparse, csv, hashlib, json, statistics, subprocess
from pathlib import Path
import numpy as np
SR=48000
T=np.arange(57600)/SR
def synth(f0,centers,widths,seed):
    h=np.arange(1, int(12000/f0)+1)*f0
    g=sum(np.exp(-.5*((h-f)/b)**2) for f,b in zip(centers,widths))*(h/120)**(-.35)
    rng=np.random.default_rng(seed)
    x=g@np.sin(2*np.pi*h[:,None]*T[None,:]+rng.uniform(-np.pi,np.pi,len(h))[:,None])
    fade=np.sin(np.linspace(0,np.pi/2,1440))**2
    x[:1440]*=fade; x[-1440:]*=fade[::-1]
    return np.asarray([.65*x/np.max(np.abs(x))],dtype='<f4')
def energy(x,centers,widths):
    q=x[0,round(x.shape[1]/2)-9600:round(x.shape[1]/2)+9600]
    z=np.abs(np.fft.rfft(q*np.hanning(len(q))))**2
    f=np.fft.rfftfreq(len(q),1/SR)
    return np.asarray([10*np.log10(max(z[(f>=c-1.5*b)&(f<=c+1.5*b)].sum()/z.sum(),1e-12)) for c,b in zip(centers,widths)])
def harmonics(x,f0):
    q=x[0,round(x.shape[1]/2)-9600:round(x.shape[1]/2)+9600]
    z=np.abs(np.fft.rfft(q*np.hanning(len(q))))**2
    f=np.fft.rfftfreq(len(q),1/SR)
    h=np.arange(1,int(10000/f0)+1)*f0
    a=np.asarray([z[(f>=v-f0*.22)&(f<=v+f0*.22)].sum() for v in h])
    return a/a.sum(),float(a.sum()/z.sum())
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--engine',action='append',nargs=2,metavar=('LABEL','BINARY'),required=True)
    p.add_argument('--holdout',action='store_true')
    a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=False)
    rows=[]
    vowels=[((720,1180,2500),(120,150,220)),((350,2100,2900),(100,220,250)),((500,900,2600),(100,140,270))]
    if a.holdout: vowels=[((620,1500,2800),(95,180,280)),((390,1250,3200),(85,140,330))]
    f0s=[85,120,220] if not a.holdout else [98,173,300]
    pitches=[.8,1.25,1.5] if not a.holdout else [.67,1.12,1.7]
    for v,(cs,bs) in enumerate(vowels):
      for f0 in f0s:
        src=synth(f0,cs,bs,12899+v)
        inp=a.out/'input.raw';src.tofile(inp)
        source=energy(src,cs,bs)
        for pitch in pitches:
          case=f'v{v}_f{f0}_p{pitch}'
          ideal=synth(f0*pitch,cs,bs,12899+v)
          target=energy(ideal,cs,bs)
          ideal_h,_=harmonics(ideal,f0*pitch)
          for label,binary in a.engine:
            dest=a.out/'output.raw'
            opts='0' if label=='off' else '1'
            result=subprocess.check_output([str(Path(binary).resolve()),'xg4',str(inp),str(dest),str(SR),'1',str(src.shape[1]),'1',str(pitch),opts,'1'],text=True)
            data=np.fromfile(dest,dtype='<f4').reshape((1,-1))
            assert data.shape==src.shape and np.all(np.isfinite(data))
            out=energy(data,cs,bs);h,t=harmonics(data,f0*pitch)
            rms=lambda z: np.sqrt(np.mean(z.astype(float)**2))
            row=dict(case=case,engine=label,f0=f0,pitch=pitch,source_db=source.tolist(),oracle_db=target.tolist(),output_db=out.tolist(),band_source_mae_db=float(np.mean(abs(out-source))),band_oracle_mae_db=float(np.mean(abs(out-target))),harmonic_hellinger=float(np.sqrt(.5*np.sum((np.sqrt(h)-np.sqrt(ideal_h))**2))),harmonic_energy_fraction=t,rms_change_db=float(20*np.log10(rms(data)/rms(src))),peak=float(abs(data).max()),wall_ms=float(result.strip().splitlines()[-1].split(',')[1]))
            rows.append(row)
          if (len(rows)//len(a.engine))%3==0: print(case,flush=True)
    inp.unlink();dest.unlink()
    (a.out/'results.json').write_text(json.dumps(rows,indent=2))
    for label,b in a.engine:
        rr=[r for r in rows if r['engine']==label]
        print(label,{k:round(statistics.median(r[k] for r in rr),4) for k in ['band_source_mae_db','band_oracle_mae_db','harmonic_hellinger','harmonic_energy_fraction','rms_change_db','wall_ms']},flush=True)
if __name__=='__main__':main()
