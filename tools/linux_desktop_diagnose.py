#!/usr/bin/env python3
"""Run the unmodified LV2/WebAudio probe repeatedly against one Linux binary.
No release, no successful retry substitution, no audio/DSP settings changed.
"""
import argparse
import json
import math
import statistics
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import time


def process_table():
    rows = {}
    for entry in Path("/proc").iterdir():
        if not entry.name.isdigit():
            continue
        try:
            raw = (entry / "stat").read_text()
            end = raw.rindex(")")
            fields = raw[end + 2:].split()
            rows[int(entry.name)] = {
                "name": raw[raw.index("(") + 1:end],
                "state": fields[0], "ppid": int(fields[1]),
                "pgid": int(fields[2]), "utime": int(fields[11]),
                "stime": int(fields[12]),
            }
        except (OSError, ValueError, IndexError):
            continue
    return rows


def related_processes(root, rows):
    """Include process group and descendants; never inspect unrelated runners."""
    selected = {root} | {pid for pid, row in rows.items() if row["pgid"] == root}
    while True:
        new = selected | {pid for pid, row in rows.items() if row["ppid"] in selected}
        if new == selected:
            return {pid: rows[pid] for pid in sorted(selected) if pid in rows}
        selected = new


def snapshot(root, destination, stacks=False):
    selected = related_processes(root, process_table())
    data = {}
    for pid, row in selected.items():
        threads = []
        try:
            for task in sorted(Path(f"/proc/{pid}/task").iterdir()):
                try:
                    threads.append({
                        "tid": int(task.name),
                        "name": (task / "comm").read_text().strip(),
                        "wchan": (task / "wchan").read_text().strip(),
                    })
                except (OSError, ValueError):
                    continue
        except OSError:
            pass
        data[str(pid)] = {**row, "threads": threads}
    destination.write_text(json.dumps(data, indent=2) + "\n")
    if not stacks:
        return
    # Intrusive stack capture only AFTER the unchanged deadline has expired.
    # Limit the scope and time. A denied ptrace or missing gdb is diagnostic,
    # never a reason to reinterpret a timeout as a pass.
    candidates = [pid for pid, row in selected.items()
                  if row["name"].lower().startswith(("xensonar", "webkitweb", "webkitnetwork"))]
    for pid in candidates[:4]:
        target = destination.with_name(f"stack-{pid}.txt")
        with target.open("w") as log:
            try:
                subprocess.run(["sudo", "-n", "gdb", "-nx", "-batch",
                                "-ex", "set pagination off", "-ex", "thread apply all bt",
                                "-p", str(pid)], stdout=log, stderr=subprocess.STDOUT,
                               timeout=5, check=False)
            except (OSError, subprocess.TimeoutExpired) as exc:
                log.write(f"\nStack collection unavailable: {exc}\n")


def terminate_group(process):
    if process is None:
        return
    try:
        os.killpg(process.pid, signal.SIGTERM)
    except ProcessLookupError:
        pass
    try:
        process.wait(timeout=2)
    except subprocess.TimeoutExpired:
        pass
    try:
        os.killpg(process.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    process.wait(timeout=3)


def capture_command(args, env, target, timeout=8):
    with target.open("w") as log:
        try:
            result = subprocess.run(args, env=env, stdout=log, stderr=subprocess.STDOUT,
                                    timeout=timeout, check=False)
            return result.returncode
        except (OSError, subprocess.TimeoutExpired) as exc:
            log.write(f"\nUnavailable: {exc}\n")
            return -1


def rank_from_inspect(text):
    match = re.search(r"^\s*Rank\s+.*?\((\d+)\)\s*$", text, re.MULTILINE)
    return int(match.group(1)) if match else None


def arm_rank_matches(arm, rank, experiment="sink"):
    if experiment == "sink" and arm == "B":
        return rank == 0
    return rank is not None and rank > 256


def observe_worklet_policy(log, expected):
    """Count actual loader invocations, not just requested environment settings.

    Trace requests are best effort; missing traces make the policy unconfirmed,
    not a successful intervention. The data arm must show an actual conversion
    and must never show an effective blob load.
    """
    phases = re.findall(r"self-test diagnostic JS worklet-\d+:([a-z-]+)", log)
    installed = sorted({p for p in phases if p.startswith("policy-")})
    counts = {p: phases.count(p) for p in ("load-blob", "load-data", "convert-blob", "load-other")}
    correct = installed == [f"policy-{expected}-installed"]
    confirmed = correct and (
        counts["load-blob"] > 0 if expected == "blob"
        else counts["load-blob"] == 0 and counts["load-data"] > 0 and counts["convert-blob"] > 0)
    return {"expected": expected, "installed": installed, **counts, "confirmed": confirmed}


def first_note_valid(result):
    report = result.get("first_note")
    if not isinstance(report, dict) or report.get("pass") is not True:
        return False
    if report.get("mode") != ("blob" if result["arm"] == "A" else "data"):
        return False
    if report.get("errors") != []:
        return False
    def number(x):
        return type(x) in (int, float) and math.isfinite(x) and x >= 0
    notes = report.get("notes", {})
    if not isinstance(notes, dict):
        return False
    for instrument, allowed in (
        ("nodal", {"xensonar-nodal-instrument-v1", "xen-nodal-hold-pcm-nh01"}),
        ("psy", {"xen-psylab-v1"}),
    ):
        seq = notes.get(instrument)
        if not isinstance(seq, list) or len(seq) != 4:
            return False
        for n in seq:
            if not isinstance(n, dict) or n.get("processor") not in allowed:
                return False
            if not all(number(n.get(k)) for k in ("portMs", "observedSignalMs", "peak")):
                return False
            if n["peak"] <= 0 or n["observedSignalMs"] < n["portMs"]:
                return False
    media = report.get("media")
    ready = report.get("nodalReady")
    return (isinstance(ready, dict) and number(ready.get("elapsedMs")) and
            number(report.get("psyReadyMs")) and isinstance(media, dict) and
            number(media.get("observedRoundTripMs")) and media.get("tracks") == 1 and
            number(media.get("peak")) and media["peak"] > .5 and
            all(number(media.get(k)) and media[k] > 0 for k in ("outChunks", "inChunks")))


def first_note_summary(results):
    rows = []
    for arm in ("A", "B"):
        reports = [r["first_note"] for r in results if r["arm"] == arm and
                   r["probe_pass"] and first_note_valid(r)]
        row = {"arm": arm, "valid_reports": len(reports)}
        if reports:
            row["nodal_ready_ms_median"] = statistics.median(x["nodalReady"]["elapsedMs"] for x in reports)
            row["nodal_power_clicked_count"] = sum(x["nodalReady"].get("powerClicked") is True for x in reports)
            row["psy_selection_to_node_ms_median"] = statistics.median(x["psyReadyMs"] for x in reports)
            row["media_observed_round_trip_ms_median"] = statistics.median(x["media"]["observedRoundTripMs"] for x in reports)
            for instrument in ("nodal", "psy"):
                for field in ("portMs", "observedSignalMs"):
                    row[f"{instrument}_first_{field}_median"] = statistics.median(
                        x["notes"][instrument][0][field] for x in reports)
                    row[f"{instrument}_warm_{field}_median"] = statistics.median(
                        n[field] for x in reports for n in x["notes"][instrument][1:])
        rows.append(row)
    return rows


def experiment_gate(results, experiment):
    if not results or any(r["setup_error"] or not r["rank_confirmed"] or not r["policy"]["confirmed"] for r in results):
        return False
    # In the intentionally vulnerable control, failures are observations, not
    # candidates for a retry. The workaround arm must still pass every probe.
    if experiment == "first-note":
        a = [r for r in results if r["arm"] == "A"]
        b = [r for r in results if r["arm"] == "B"]
        # A functional failure is not an expected deadlock. Require enough
        # complete controls for comparison; preserve confirmed control timeouts.
        return (bool(a) and bool(b) and
                all(first_note_valid(r) if r["probe_pass"] else r["exit"] == 124 for r in a) and
                sum(r["probe_pass"] and first_note_valid(r) for r in a) >= min(3, len(a)) and
                all(r["probe_pass"] and first_note_valid(r) for r in b))
    if experiment == "worklet-url":
        return all(r["probe_pass"] for r in results if r["arm"] == "B") and any(r["arm"] == "B" for r in results)
    return all(r["probe_pass"] for r in results)


def run_trial(app, out, number, arm, limit, experiment="sink"):
    trial = out / f"{number:02d}-{arm}"
    trial.mkdir()
    profile = trial / "profile"
    env = os.environ.copy()
    for key, name in (("XDG_CONFIG_HOME", "config"), ("XDG_CACHE_HOME", "cache"),
                      ("XDG_DATA_HOME", "data")):
        path = profile / name
        path.mkdir(parents=True)
        env[key] = str(path)
    env.update({
        "XEN_DESKTOP_SELFTEST": "1",
        "XEN_DESKTOP_SELFTEST_DIAGNOSTICS": "1",
        "XEN_DESKTOP_NATIVE_ENGINE": "0",
        "XEN_DESKTOP_SELFTEST_DELAY": "5000",
        "XEN_DESKTOP_SELFTEST_SCRIPT": str(Path("native/desktop/tests/selftest_audio.js").resolve()),
        "XEN_DESKTOP_LOG": str(trial / "start.log"),
        "WEBKIT_DISABLE_DMABUF_RENDERER": "1",
        "JACK_DEFAULT_SERVER": f"xen-diag-{os.getpid()}-{number}-{arm}",
        "GST_DEBUG": "2,GST_ELEMENT_FACTORY:4,GST_STATES:4,autoaudiosink:5",
        "GST_DEBUG_NO_COLOR": "1",
        "GST_DEBUG_FILE": str(trial / "gstreamer.log"),
        "GST_DEBUG_DUMP_DOT_DIR": str(trial / "dots"),
    })
    env.pop("GST_PLUGIN_FEATURE_RANK", None)
    if experiment == "sink" and arm == "B":
        env["GST_PLUGIN_FEATURE_RANK"] = "xensonarsink:0"
    # Freeze original worklet policy in both arms of the old sink experiment.
    # In the new experiment the sink is unchanged and only URL mode changes.
    expected_mode = "data" if experiment in ("worklet-url", "first-note") and arm == "B" else "blob"
    env["XEN_DESKTOP_SELFTEST_WORKLET_URL"] = expected_mode
    if experiment == "first-note":
        env["XEN_DESKTOP_NATIVE_ENGINE"] = "1"
        env["XEN_DESKTOP_SELFTEST_SCRIPT"] = str(Path("native/desktop/tests/selftest_first_note.js").resolve())
    (trial / "dots").mkdir()
    status, elapsed, setup_error = 125, 0.0, None
    jack = process = None
    with (trial / "jack.log").open("w") as jacklog, (trial / "selftest.txt").open("w") as applog:
        try:
            jack = subprocess.Popen(
                ["jackd", "-r", "-n", env["JACK_DEFAULT_SERVER"], "-d", "dummy", "-r", "48000", "-p", "512"],
                env=env, stdout=jacklog, stderr=subprocess.STDOUT, start_new_session=True)
            time.sleep(2)
            if jack.poll() is not None:
                raise RuntimeError("JACK exited during setup")
            process = subprocess.Popen(
                ["xvfb-run", "-a", "-s", "-screen 0 1600x1000x24", "dbus-run-session", "--", str(app)],
                env=env, stdout=applog, stderr=subprocess.STDOUT, start_new_session=True)
            start = time.monotonic()
            checkpoints = iter([15, 45, 90])
            next_checkpoint = next(checkpoints, None)
            while process.poll() is None:
                elapsed = time.monotonic() - start
                if elapsed >= limit:
                    status = 124
                    snapshot(process.pid, trial / "processes-timeout.json", stacks=True)
                    break
                if next_checkpoint is not None and elapsed >= next_checkpoint:
                    snapshot(process.pid, trial / f"processes-{next_checkpoint}s.json")
                    next_checkpoint = next(checkpoints, None)
                time.sleep(0.25)
            else:
                status = process.returncode if process.returncode >= 0 else 128 - process.returncode
                elapsed = time.monotonic() - start
        except (OSError, RuntimeError) as exc:
            setup_error = str(exc)
            applog.write(f"\nDiagnostic setup failure: {exc}\n")
        finally:
            terminate_group(process)
            terminate_group(jack)

    # Capture the marker before gst-inspect: it records construction, NOT proof
    # of successful playback or selection by autoaudiosink.
    gst_dir = profile / "cache" / "XenSonar" / "gst"
    marker = gst_dir / "in-use.txt"
    if marker.is_file():
        shutil.copyfile(marker, trial / "sink-construction.txt")
    inspect_env = env.copy()
    inspect_env["GST_PLUGIN_PATH"] = str(gst_dir) + (":" + env["GST_PLUGIN_PATH"] if env.get("GST_PLUGIN_PATH") else "")
    inspect_env["GST_DEBUG"] = "0"
    inspect_env.pop("GST_DEBUG_FILE", None)
    capture_command(["gst-inspect-1.0", "xensonarsink"], inspect_env, trial / "sink-rank.txt")
    rank = rank_from_inspect((trial / "sink-rank.txt").read_text())
    # Do not start/alter PulseAudio or PipeWire before the measured run.
    # This is post-run host availability, not proof of the earlier DBus session.
    capture_command(["pactl", "info"], env, trial / "pulse-after.txt", timeout=4)
    capture_command(["wpctl", "status"], env, trial / "pipewire-after.txt", timeout=4)
    checker = capture_command(
        ["node", "tools/check_desktop_selftest.cjs", f"linux/diagnostic-{number}-{arm}",
         str(trial / "selftest.txt"), str(status), str(trial / "start.log")],
        env, trial / "verdict.txt")
    # Keep diagnostic evidence, not caches or profile contents.
    shutil.rmtree(profile, ignore_errors=True)
    start_log = trial / "start.log"
    policy = observe_worklet_policy(start_log.read_text(errors="replace") if start_log.exists() else "", expected_mode)
    metrics = None
    if experiment == "first-note":
        for line in (trial / "selftest.txt").read_text(errors="replace").splitlines():
            if line.startswith("XEN-SELFTEST "):
                try:
                    metrics = json.loads(line[len("XEN-SELFTEST "):])
                except ValueError:
                    pass
    return {"trial": number, "arm": arm, "experiment": experiment, "exit": status,
            "first_note": metrics,
            "elapsed_s": round(elapsed, 2), "probe_pass": checker == 0,
            "rank": rank, "rank_confirmed": arm_rank_matches(arm, rank, experiment),
            "sink_constructed": (trial / "sink-construction.txt").exists(),
            "policy": policy, "setup_error": setup_error}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app", type=Path, required=True)
    parser.add_argument("--out", type=Path, default=Path("linux-desktop-diagnosis"))
    parser.add_argument("--experiment", choices=("sink", "worklet-url", "first-note"), default="sink")
    parser.add_argument("--pairs", type=int, default=5)
    parser.add_argument("--limit", type=int, default=150)
    args = parser.parse_args()
    if not 1 <= args.pairs <= 30 or args.limit < 1:
        parser.error("pairs must be 1..30 and limit positive")
    app, out = args.app.resolve(), args.out.resolve()
    if not app.is_file():
        parser.error(f"binary missing: {app}")
    out.mkdir(parents=True, exist_ok=False)
    results = []
    # AB / BA / AB / BA: limit order bias, fresh profile and JACK per trial.
    # Complete every planned trial even when a preceding trial fails.
    for pair in range(args.pairs):
        for arm in ("AB" if pair % 2 == 0 else "BA"):
            result = run_trial(app, out, len(results) + 1, arm, args.limit, args.experiment)
            results.append(result)
            (out / "results.json").write_text(json.dumps(results, indent=2) + "\n")
            print(json.dumps(result), flush=True)
    summary = []
    for arm in ("A", "B"):
        subset = [r for r in results if r["arm"] == arm]
        summary.append({"arm": arm, "runs": len(subset),
                        "passed": sum(r["probe_pass"] for r in subset),
                        "timeouts": sum(r["exit"] == 124 for r in subset),
                        "rank_confirmed": sum(r["rank_confirmed"] for r in subset),
                        "policy_confirmed": sum(r["policy"]["confirmed"] for r in subset),
                        "confirmed_timeouts": sum(r["exit"] == 124 and r["policy"]["confirmed"] for r in subset)})
    (out / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps(summary, indent=2), flush=True)
    if args.experiment == "first-note":
        note_summary = first_note_summary(results)
        (out / "first-note-summary.json").write_text(json.dumps(note_summary, indent=2) + "\n")
        print(json.dumps(note_summary, indent=2), flush=True)
        print("First-note reports are raw observations: port submission and observed analyser signal, not exact PCM or hardware latency.")
    if args.experiment == "worklet-url":
        if not any(r["arm"] == "A" and r["exit"] == 124 and r["policy"]["confirmed"] for r in results):
            print("No confirmed control timeout: comparison remains inconclusive, regardless of candidate success.")
        print("Control timeouts are retained as failures in results; CI acceptance checks the workaround arm and experiment fidelity.")
    return 0 if experiment_gate(results, args.experiment) else 1


if __name__ == "__main__":
    raise SystemExit(main())
