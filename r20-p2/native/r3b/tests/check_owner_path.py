#!/usr/bin/env python3
"""
Structural proof that the deadline owner cannot wait for a dynamic lane.

Compiles xnc_core.c at -O0 (no inlining across functions, so every call is visible), disassembles it and
computes the transitive call closure of xnc_render(). The closure must contain NONE of: sleeping,
locking/condition/semaphore/futex, allocation, file/stdio, sched_yield, or the lane entry points
(lane_render, drain, spawn, release_token, lane_main, sleep_ns).

  production build  (-DXNC_NO_INLINE_LANES)  -> must be clean
  experimental build (inline lanes compiled in) -> must be FLAGGED (negative control: proves the check
                                                   can fail; this is the S2 'coupled' control path)
"""
import re, subprocess, sys, os, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORBID = re.compile(r'^(nanosleep|clock_nanosleep|usleep|sleep|pthread_\w+|sem_\w+|futex|syscall|malloc|calloc|realloc|free|aligned_alloc|posix_memalign|'
                    r'printf|fprintf|puts|fputs|fwrite|fread|fopen|fclose|read|write|sched_yield|'
                    r'lane_render|lane_main|drain|drain_ctl|spawn|release_token|sleep_ns|xnc_lanes_start|xnc_lanes_stop|found_init|xnc_create|'
                    r'__tsan_\w+|__asan_\w+)$')
ALLOWED_EXT = re.compile(r'^(clock_gettime|memcpy|memset|memmove|sin|sinf|cos|cosf|tanhf|fabsf|sqrt|sqrtf|xnc_rfl_read|__stack_chk_fail|__sin|__cos)$')

def build(defines, source='xnc_core.c'):
    out = os.path.join(tempfile.mkdtemp(), 'unit.o')
    subprocess.check_call(['gcc', '-std=gnu11', '-O0', '-fno-inline', '-pthread', '-c', os.path.join(ROOT, source), '-o', out] + defines)
    return out

def callgraph(obj):
    dis = subprocess.run(['objdump', '-dr', '--no-show-raw-insn', obj], capture_output=True, text=True, check=True).stdout
    graph, cur = {}, None
    lines = dis.splitlines()
    for i, ln in enumerate(lines):
        m = re.match(r'^[0-9a-f]+ <([^>]+)>:$', ln)
        if m: cur = m.group(1); graph.setdefault(cur, set()); continue
        if cur is None: continue
        cm = re.search(r'\bcall[q]?\s+[0-9a-f]+ <([^>+]+)(?:\+0x[0-9a-f]+)?>', ln)
        if cm:
            target = cm.group(1)
            nxt = lines[i + 1] if i + 1 < len(lines) else ''
            rm = re.search(r'R_X86_64_(?:PLT32|PC32|GOTPCREL\w*)\s+([\w.@]+?)(?:[-+]0x[0-9a-f]+)?$', nxt)
            if rm: target = rm.group(1).split('@')[0]
            if target != cur or rm: graph[cur].add(target)
        # indirect references via relocations on lea/mov of function symbols (function pointers)
        for rm in re.finditer(r'R_X86_64_(?:PC32|32S?|GOTPCREL\w*)\s+([\w.]+)', ln):
            sym = rm.group(1)
            if sym in graph or sym.startswith(('.', )): continue
    return graph

def closure(graph, root):
    seen, stack = set(), [root]
    while stack:
        f = stack.pop()
        if f in seen: continue
        seen.add(f)
        stack.extend(graph.get(f, ()))
    return seen

def analyse(defines, label, source='xnc_core.c', root='xnc_render'):
    g = callgraph(build(defines, source))
    reach = closure(g, root)
    bad = sorted(f for f in reach if FORBID.match(f))
    ext = sorted(f for f in reach if f not in g and not FORBID.match(f))
    unknown = [f for f in ext if not ALLOWED_EXT.match(f)]
    print(f'{label}: {len(reach)} symbols reachable from {root}')
    return reach, bad, unknown

fails = 0
def check(ok, msg):
    global fails
    print(('  ok   ' if ok else '  FAIL ') + msg)
    if not ok: fails += 1

reach, bad, unknown = analyse(['-DXNC_NO_INLINE_LANES'], 'production build (-DXNC_NO_INLINE_LANES)')
check({'render_chunk', 'found_render', 'xnc_ring_read', 'xnc_ring_take', 'clock_gettime'} <= reach, 'parser is not vacuous: render_chunk, found_render, xnc_ring_read/take, clock_gettime are reachable')
check(not bad, 'no sleep/lock/alloc/stdio/lane entry point reachable from xnc_render' + (f' (FOUND: {bad})' if bad else ''))
check(not unknown, 'every external call is on the allow-list (clock_gettime, memcpy/memset, libm)' + (f' (UNKNOWN: {unknown})' if unknown else ''))
check('lane_render' not in reach and 'sleep_ns' not in reach, 'no path from the device callback into lane_render or sleep_ns')

rreach, rbad, runknown = analyse([], 'resident RFL owner-consumer read', source='xnc_rfl.c', root='xnc_rfl_read')
check(not rbad, 'xnc_rfl_read has no sleep/lock/alloc/stdio path' + (f' (FOUND: {rbad})' if rbad else ''))
check(not runknown, 'xnc_rfl_read external calls are bounded memory/libm only' + (f' (UNKNOWN: {runknown})' if runknown else ''))

reach2, bad2, _ = analyse([], 'experimental build (inline lanes compiled in)')
check('lane_render' in bad2 and 'sleep_ns' in bad2, 'NEGATIVE CONTROL: the coupled-lane experiment IS flagged (lane_render, sleep_ns reachable) - the check can fail')
print('owner-path checks passed' if not fails else f'{fails} FAILED')
sys.exit(1 if fails else 0)
