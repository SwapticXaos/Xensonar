#!/usr/bin/env python3
"""Real factory score probe: same diagnostic executable in both desktop modes."""
import json, os, pathlib, shutil, subprocess, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from linux_desktop_diagnose import terminate_group

app=pathlib.Path(sys.argv[1]).resolve()
out=pathlib.Path(sys.argv[2]).resolve()
out.mkdir(parents=True,exist_ok=True)
script=pathlib.Path("native/desktop/tests/selftest_rfl_native_timing.js").resolve()
results=[]
for number, (mode, stress) in enumerate((("native",0),("webview",0),("native",25),("native",50),("webview",0),("native",0)),1):
    trial=out/f"{number:02d}-{mode}-stress{stress}"
    trial.mkdir()
    env=os.environ.copy()
    for key,name in (("HOME","home"),("XDG_CONFIG_HOME","config"),("XDG_CACHE_HOME","cache"),("XDG_DATA_HOME","data")):
        p=trial/"profile"/name
        p.mkdir(parents=True)
        env[key]=str(p)
    trial_script=trial/"probe.js"
    trial_script.write_text(f"window.__rflStressMs={stress};\n"+script.read_text())
    env.update(XEN_DESKTOP_MEASURE_THREAD_CPU="1",XEN_DESKTOP_SELFTEST="1",XEN_DESKTOP_NATIVE_ENGINE="1" if mode=="native" else "0",
               XEN_DESKTOP_SELFTEST_SCRIPT=str(trial_script),XEN_DESKTOP_SELFTEST_DELAY="5000",
               XEN_DESKTOP_LOG=str(trial/"start.log"),XEN_DESKTOP_SELFTEST_DIAGNOSTICS="1",
               XEN_DESKTOP_SELFTEST_WORKLET_URL="data",XEN_RFL_TRACE_DIR=str(trial),
               WEBKIT_DISABLE_DMABUF_RENDERER="1",JACK_DEFAULT_SERVER=f"xen-rfl-{os.getpid()}-{number}")
    env.pop("GST_PLUGIN_FEATURE_RANK",None)
    jack=proc=None
    status=125
    with (trial/"jack.log").open("w") as jl,(trial/"selftest.txt").open("w") as pl:
        try:
            jack=subprocess.Popen(["jackd","-r","-n",env["JACK_DEFAULT_SERVER"],"-d","dummy","-r","48000","-p","512"],env=env,stdout=jl,stderr=subprocess.STDOUT,start_new_session=True)
            time.sleep(2)
            if jack.poll() is not None: raise RuntimeError("JACK setup failed")
            proc=subprocess.Popen(["xvfb-run","-a","-s","-screen 0 1600x1000x24","dbus-run-session","--",str(app)],env=env,stdout=pl,stderr=subprocess.STDOUT,start_new_session=True)
            try: status=proc.wait(timeout=150)
            except subprocess.TimeoutExpired: status=124
        except (OSError,RuntimeError) as e:
            pl.write(str(e))
        finally:
            terminate_group(proc)
            terminate_group(jack)
    report=None
    for line in (trial/"selftest.txt").read_text(errors="replace").splitlines():
        if line.startswith("XEN-SELFTEST "):
            try: report=json.loads(line[len("XEN-SELFTEST "):])
            except ValueError: pass
    if report is not None: (trial/"report.json").write_text(json.dumps(report,indent=2))
    valid=bool(status==0 and report and report.get("pass") is True and report.get("mode")==mode
               and report.get("stressMs")==stress and len(report.get("compositions",[]))==3)
    results.append(dict(trial=number,mode=mode,stressMs=stress,exit=status,valid=valid,fatal=(report or {}).get("fatal")))
    shutil.rmtree(trial/"profile",ignore_errors=True)
    print(json.dumps(results[-1]),flush=True)
(out/"runs.json").write_text(json.dumps(results,indent=2))
sys.exit(0 if all(r["valid"] for r in results) else 1)
