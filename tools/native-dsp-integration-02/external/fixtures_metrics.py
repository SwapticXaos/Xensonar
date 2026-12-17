"""Original XenSonar DSP Benchmark 01 fixtures/metrics, retained unchanged."""
import hashlib
from pathlib import Path
import numpy as np
SR=48000
DURATION=2.4
N=int(SR*DURATION)
T=np.arange(N)/SR
EXPECTED_SHA="89f60b21d3223b3d7b895acdd4576bf106b7f93d"
SOURCES=("xg_fft.h","xg_offline_pool.h","xg_stretch.cpp","xg_stretch.h")
ENGINES=("xg1","rb2","xg4","rb3")
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def envelope():
    e=np.ones(N); k=int(.03*SR); e[:k]=np.sin(np.linspace(0,np.pi/2,k))**2; e[-k:]=e[:k][::-1]; return e
def mono(x): return np.array([x],dtype="<f4")
def fixtures():
    e=envelope(); rng=np.random.default_rng(12899)
    tone=.35*np.sin(2*np.pi*440*T)*e
    fs=[173.3,440,997.5,3103.]
    chord=sum(.13*np.sin(2*np.pi*f*T+phi) for f,phi in zip(fs,[.1,.4,.7,1.3]))*e
    pos=[.3,.8,1.3,1.8,2.1]; tr=np.zeros(N)
    for p in pos:
        k=int(p*SR); m=int(.016*SR); w=np.exp(-np.arange(m)/(.0025*SR))*rng.normal(0,.22,m); tr[k:k+m]=w
    phase=np.pi/3; stereo=np.array([tone,.35*np.sin(2*np.pi*440*T+phase)*e],dtype="<f4")
    # Stationary synthetic vowel-like harmonic stack; harmonic magnitudes sample a known 3-formant envelope.
    f0=120.; harmonics=np.arange(1,80)*f0
    gains=sum(np.exp(-.5*((harmonics-f)/bw)**2) for f,bw in [(720,120),(1180,150),(2500,220)])/(harmonics/120)**.35
    vowel=sum(g*np.sin(2*np.pi*f*T+rng.uniform(-np.pi,np.pi)) for g,f in zip(gains,harmonics))*e
    vowel*=.65/np.max(np.abs(vowel))
    return [
        ("tone_stretch",mono(tone),1.5,1.,False,{"freqs":[440]}),
        ("chord_compress",mono(chord),.75,1.,False,{"freqs":fs}),
        ("transient_stretch",mono(tr),1.5,1.,False,{"onsets":pos}),
        ("tone_pitch",mono(tone),1.,1.5,False,{"freqs":[660]}),
        ("stereo_stretch",stereo,1.5,1.,False,{"freqs":[440],"phase_deg":60}),
        ("vowel_pitch_formants",mono(vowel),1.,1.25,True,{"freqs":[150,300,450,600,750,900,1050,1200],"formants":[720,1180,2500]}),
    ]
def db(a,b): return float(20*np.log10(max(a,1e-20)/max(b,1e-20)))
def rms(x): return float(np.sqrt(np.mean(np.asarray(x,dtype=np.float64)**2)))
def tone_estimate(x,f):
    """Hann-windowed zero-padded local spectral peak + parabolic log-power fit."""
    x=np.asarray(x,dtype=np.float64); nfft=1<<(int(len(x)*8)-1).bit_length()
    spec=np.abs(np.fft.rfft(x*np.hanning(len(x)),nfft)); lo=max(1,int(f*.98*nfft/SR)); hi=min(len(spec)-2,int(f*1.02*nfft/SR)+1)
    k=int(np.argmax(spec[lo:hi+1]))+lo
    if k==lo or k==hi: return None
    a,b,c=np.log(np.maximum(spec[k-1:k+2],1e-30)); delta=.5*(a-c)/(a-2*b+c) if abs(a-2*b+c)>1e-15 else 0
    return (k+delta)*SR/nfft
def central(x,frac):
    k=int(.22*SR); i=round(frac*x.shape[1]); return x[:,i-k:i+k]
def phase_deg(z): return float(np.degrees(np.angle(z)))
def wrapdeg(x): return (x+180)%360-180
def analyze(x,y,time,meta):
    finite=bool(np.all(np.isfinite(y)))
    if not finite: return {"finite":False}
    result={"finite":True,"frames":y.shape[1],"length_error_samples":y.shape[1]-round(x.shape[1]*time),
            "rms_change_db":db(rms(y),rms(x)),"peak":float(np.max(np.abs(y))),"samples_above_full_scale":int(np.count_nonzero(np.abs(y)>1))}
    if "freqs" in meta:
        errors=[]; residual=[]; phases=[]; missed=0
        for frac in (.3,.5,.7):
            s=central(y,frac)
            if s.shape[1]<SR*.2: raise ValueError("short central window")
            tt=np.arange(s.shape[1])/SR
            est=[tone_estimate(s[0],f) for f in meta["freqs"]]
            missed+=sum(v is None for v in est)
            errors += [abs(1200*np.log2(v/f)) for v,f in zip(est,meta["freqs"]) if v is not None]
            if len(meta["freqs"])==1 and est[0]:
                f=est[0]; a=np.column_stack([np.sin(2*np.pi*f*tt),np.cos(2*np.pi*f*tt),np.ones(len(tt))])
                co=np.linalg.lstsq(a,s[0].astype(float),rcond=None)[0]; residual.append(db(rms(s[0]-a@co),rms(s[0])))
                if s.shape[0]==2:
                    z=np.exp(-2j*np.pi*f*tt)*np.hanning(len(tt)); p=phase_deg(np.sum(s[1]*z)*np.conj(np.sum(s[0]*z)));phases.append(abs(wrapdeg(p-meta["phase_deg"])))
        result.update({"tone_peak_search_misses":missed,"median_abs_pitch_error_cent":float(np.median(errors)) if errors else None,"max_abs_pitch_error_cent":float(np.max(errors)) if errors else None})
        if residual: result["sine_residual_db_median"]=float(np.median(residual))
        if phases: result["stereo_phase_error_deg_median"]=float(np.median(phases))
    if "onsets" in meta:
        delays=[]; spreads=[]; captures=[]
        for p in meta["onsets"]:
            expected=int(round(p*time*SR)); r=int(.12*SR); lo=max(0,expected-r);hi=min(y.shape[1],expected+r)
            env=np.square(y[0,lo:hi].astype(float)); n=len(env)
            if not n or env.sum()<1e-18: continue
            # 1 ms rectangular smoothing for peak; 5–95% cumulative energy spread.
            peak=np.argmax(np.convolve(env,np.ones(48),mode="same")); c=np.cumsum(env)/env.sum()
            delays.append((lo+int(peak)-expected)*1000/SR)
            spreads.append((np.searchsorted(c,.95)-np.searchsorted(c,.05))*1000/SR)
            captures.append(float(env.sum()))
        result.update({"transients_measured":len(delays),"transient_abs_peak_offset_ms_median":float(np.median(np.abs(delays))) if delays else None,"transient_abs_peak_offset_ms_max":float(np.max(np.abs(delays))) if delays else None,"transient_energy_90pct_width_ms_median":float(np.median(spreads)) if spreads else None,
                       "energy_outside_target_windows_db":float(10*np.log10(max(1e-20,1-sum(captures)/max(1e-20,np.sum(y.astype(float)**2)))))})
    if "formants" in meta:
        # Exploratory band-energy proxy, NOT a formant-frequency tracking or listening score.
        def band_levels(a):
            q=central(a,.5)[0]; z=np.abs(np.fft.rfft(q*np.hanning(len(q))))**2; f=np.fft.rfftfreq(len(q),1/SR); total=z.sum()
            return np.array([10*np.log10(max(z[(f>=c-b)&(f<=c+b)].sum()/total,1e-20)) for c,b in zip(meta["formants"],[180,220,350])])
        delta=band_levels(y)-band_levels(x)
        result["formant_band_energy_change_db"]=[float(v) for v in delta]
    return result
def verify_metrics():
    tone=fixtures()[0][1]
    result=analyze(tone,tone,1,{"freqs":[440]})
    assert result["length_error_samples"]==0 and result["max_abs_pitch_error_cent"]<.01 and result["sine_residual_db_median"]<-80,result
    stereo=fixtures()[4][1]; r=analyze(stereo,stereo,1,{"freqs":[440],"phase_deg":60})
    assert r["stereo_phase_error_deg_median"]<.01,r
    tr=fixtures()[2];r=analyze(tr[1],tr[1],1,tr[5]);assert r["transients_measured"]==5 and r["transient_abs_peak_offset_ms_max"]<5,r
