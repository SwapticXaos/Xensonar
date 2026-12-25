/*
 * xnc_daemon — the deadline owner as a process.
 *
 *   browser --WebSocket--> xnc-ws-bridge.mjs --UDP 127.0.0.1--> xnc_daemon --> PipeWire/sim device
 *
 * Only small COMMANDS travel (32 bytes per gesture, see xnc_wire.h). No PCM crosses a process or socket
 * boundary on the live path. A late or lost datagram loses one gesture, never a sample of the bed.
 *
 * The audio callback (xnc_render, called from the device thread) never depends on this file's threads:
 * the UDP thread only enqueues into bounded rings; diagnostics are answered from the UDP thread.
 *
 * op 4 = panic (epoch bump, cannot queue-starve)    op 5 = passive diagnostic snapshot (ABI v2, 192 B)
 *
 * Foundation modes:
 *   --no-foundation           sidecar: Player/Secondary only next to a browser-owned foundation
 *   --foundation-wav F.wav    resident loop (Beat+Material) loaded cold, played inline from the device clock
 *   --foundation-tone HZ      continuous test tone (objective glitch detection with xnc_pwtool probe)
 *   (none)                    synthetic demo foundation
 *
 * Optional committed-dynamic RFL lane:
 *   --rfl-wav material.wav    resident material, fixed OLA/grain worker, mixed non-blocking by owner
 *   --rfl-gain 0.08           default gain before the first compact control arrives
 */
#define _GNU_SOURCE
#include "xnc.h"
#include "xnc_backend.h"
#include "xnc_wire.h"

#include <arpa/inet.h>
#include <errno.h>
#include <netinet/in.h>
#include <pthread.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/socket.h>
#include <time.h>
#include <unistd.h>

#ifdef XNC_PIPEWIRE
static void pw_render(void *u, float *l, float *r, int n) { xnc_render((xnc_engine *)u, l, r, n); }
#endif
static volatile int g_stop;
static void on_sig(int s) { (void)s; g_stop = 1; }

#define XNC_DIAG_MAGIC 0x31444e58u /* little-endian "XND1" */
#define XNC_DIAG_ABI 2u
#define XNC_DIAG_BYTES 192
#define XNC_FLAG_SIDECAR 1u
#define XNC_FLAG_PIPEWIRE 2u
#define XNC_FLAG_RFL 4u
#define XNC_FLAG_RATE_OK 8u
#define XNC_FLAG_ASSET 16u
#define XNC_FLAG_TONE 32u
#define XNC_FLAG_DEVICE_CONNECTED 64u
#define XNC_FLAG_FOUNDATION_READY 128u

typedef struct {
  xnc_engine *e;
  int fd;
  uint64_t datagrams, bad_len, player_enqueued, player_rejected, last_diag_ns, daemon_boot_id;
  uint32_t flags;
#ifdef XNC_PIPEWIRE
  xnc_pw_live *live;
#endif
} rx_t;

static void le32(uint8_t *p, uint32_t x) { for (int i = 0; i < 4; i++) p[i] = (uint8_t)(x >> (8 * i)); }
static void le64(uint8_t *p, uint64_t x) { for (int i = 0; i < 8; i++) p[i] = (uint8_t)(x >> (8 * i)); }

static uint32_t wall_ms_lo(void) {
  struct timespec t; clock_gettime(CLOCK_REALTIME, &t); /* UDP control thread only, never the audio callback */
  return (uint32_t)((uint64_t)t.tv_sec * 1000ull + (uint64_t)t.tv_nsec / 1000000ull);
}

/*
 * Snapshot ABI v2 (little-endian, 192 bytes). Passive and cumulative; answered from the UDP thread.
 * Two snapshots are comparable ONLY if: same boot id, callbacks advanced, and pw_timeline_resets,
 * pw_invalid_positions and pw_no_buffer did not change (see src/diagnostics/seamSession.ts).
 *   0 magic   4 id   8 abi(2)   12 flags
 *  16 now_ns(CLOCK_MONOTONIC)  24 callbacks  32 frames_mixed  40 cb_wall_max_ns
 *  48 pw_skipped_cycles  56 pw_late_intervals  64 pw_over_budget
 *  72 player_frames_missed  80 player_blocks_published  88 player_lane_skips
 *  96 player_cmds_enqueued  104 player_cmds_rejected  112 secondary_frames_missed  120 ctl_rejected_full
 * 128 epoch(u32)  132 quantum(u32)  136 boot_id
 * 144 pw_timeline_resets  152 pw_invalid_positions  160 pw_no_buffer  168 ctl_accepted
 * 176 pub_busy  184 stale_rejected
 */
static void reply_diag(rx_t *rx, const struct sockaddr_in *peer, socklen_t peer_len, uint32_t id, uint64_t now) {
  if (now - rx->last_diag_ns < 250000000ull) return;
  rx->last_diag_ns = now;
  xnc_stats s; xnc_get_stats(rx->e, &s);
  uint8_t b[XNC_DIAG_BYTES] = { 0 };
  uint32_t flags = rx->flags;
  le32(b + 0, XNC_DIAG_MAGIC); le32(b + 4, id); le32(b + 8, XNC_DIAG_ABI);
  le64(b + 16, now); le64(b + 24, s.callbacks); le64(b + 32, s.frames_mixed); le64(b + 40, s.cb_wall_ns_max);
#ifdef XNC_PIPEWIRE
  if (rx->live) {
    xnc_pw_live *lv = rx->live;
    if (atomic_load_explicit(&lv->rate_matches, memory_order_relaxed)) flags |= XNC_FLAG_RATE_OK;
    if (atomic_load_explicit(&lv->device_connected, memory_order_relaxed)) flags |= XNC_FLAG_DEVICE_CONNECTED;
    le64(b + 48, atomic_load_explicit(&lv->skipped_cycles, memory_order_relaxed));
    le64(b + 56, atomic_load_explicit(&lv->late_intervals, memory_order_relaxed));
    le64(b + 64, atomic_load_explicit(&lv->over_budget, memory_order_relaxed));
    le32(b + 132, atomic_load_explicit(&lv->quantum_frames, memory_order_relaxed));
    le64(b + 144, atomic_load_explicit(&lv->timeline_resets, memory_order_relaxed));
    le64(b + 152, atomic_load_explicit(&lv->invalid_positions, memory_order_relaxed));
    le64(b + 160, atomic_load_explicit(&lv->no_buffer, memory_order_relaxed));
  }
#endif
  le32(b + 12, flags);
  le64(b + 72, s.player_frames_missed); le64(b + 80, s.player_blocks_published); le64(b + 88, s.player_lane_skips);
  le64(b + 96, rx->player_enqueued); le64(b + 104, rx->player_rejected);   /* ring admission, NOT audible start */
  le64(b + 112, s.secondary_frames_missed); le64(b + 120, s.ctl_rejected_full);
  le32(b + 128, xnc_epoch(rx->e)); le64(b + 136, rx->daemon_boot_id);
  le64(b + 168, s.ctl_accepted); le64(b + 176, s.pub_busy); le64(b + 184, s.rej_stale);
  sendto(rx->fd, b, sizeof b, MSG_DONTWAIT, (const struct sockaddr *)peer, peer_len);
}

static void *rx_main(void *a) {
  rx_t *rx = a;
  uint8_t buf[XNC_WIRE_BYTES * 64];
  while (!g_stop) {
    struct sockaddr_in peer; socklen_t peer_len = sizeof peer;
    /* MSG_TRUNC reports the ACTUAL datagram length, so an oversized datagram is rejected, not half-read. */
    ssize_t n = recvfrom(rx->fd, buf, sizeof buf, MSG_TRUNC, (struct sockaddr *)&peer, &peer_len);
    if (n < 0) continue; /* receive timeout: re-check g_stop */
    if (n == 0 || n > (ssize_t)sizeof buf || n % XNC_WIRE_BYTES) { rx->bad_len++; continue; }
    uint64_t now = xnc_now_ns(); uint32_t wall = wall_ms_lo();
    for (ssize_t off = 0; off < n; off += XNC_WIRE_BYTES) {
      xnc_cmd c; uint32_t diag_id = 0;
      xnc_wire_kind k = xnc_wire_decode(buf + off, now, wall, xnc_epoch(rx->e), &c, &diag_id);
      if (k == XNC_WIRE_PANIC) { xnc_cmd p = { .meta = XNC_OP_PANIC }; xnc_submit(rx->e, &p); continue; }
      if (k == XNC_WIRE_DIAG) { reply_diag(rx, &peer, peer_len, diag_id, now); continue; }
      int result = xnc_submit(rx->e, &c);
      if ((c.meta & 0xff) == XNC_OP_PLAYER) { if (result == XNC_OK) rx->player_enqueued++; else rx->player_rejected++; }
    }
    rx->datagrams++;
  }
  return NULL;
}

int main(int argc, char **argv) {
  const char *presets = "presets.bin", *wav = NULL, *rfl_wav = NULL;
  int port = 47811, cb = 128, block = 128, lead = 2, use_pw = 0, foundation = 1, autoconnect = 1;
  double seconds = 0, tone = 0, gain = 0, xfade_ms = 0, rfl_gain = 0.08, rfl_xfade_ms = 0, rfl_transport_rate = 1.0;
  for (int i = 1; i < argc; i++) {
    const char *k = argv[i]; int more = i + 1 < argc;
    if (!strcmp(k, "--presets") && more) presets = argv[++i];
    else if (!strcmp(k, "--port") && more) port = atoi(argv[++i]);
    else if (!strcmp(k, "--seconds") && more) seconds = atof(argv[++i]);
    else if (!strcmp(k, "--cb") && more) cb = atoi(argv[++i]);
    else if (!strcmp(k, "--block") && more) block = atoi(argv[++i]);
    else if (!strcmp(k, "--lead") && more) lead = atoi(argv[++i]);
    else if (!strcmp(k, "--pipewire")) use_pw = 1;
    else if (!strcmp(k, "--no-foundation")) foundation = 0;
    else if (!strcmp(k, "--no-autoconnect")) autoconnect = 0;
    else if (!strcmp(k, "--foundation-wav") && more) wav = argv[++i];
    else if (!strcmp(k, "--foundation-tone") && more) tone = atof(argv[++i]);
    else if (!strcmp(k, "--foundation-gain") && more) gain = atof(argv[++i]);
    else if (!strcmp(k, "--foundation-xfade-ms") && more) xfade_ms = atof(argv[++i]);
    else if (!strcmp(k, "--rfl-wav") && more) rfl_wav = argv[++i];
    else if (!strcmp(k, "--rfl-gain") && more) rfl_gain = atof(argv[++i]);
    else if (!strcmp(k, "--rfl-xfade-ms") && more) rfl_xfade_ms = atof(argv[++i]);
    else if (!strcmp(k, "--rfl-transport-rate") && more) rfl_transport_rate = atof(argv[++i]);
    else { fprintf(stderr, "unknown or incomplete option: %s\n", k); return 2; }
  }
  if ((wav || tone > 0) && !foundation) { fprintf(stderr, "--foundation-wav/--foundation-tone contradict --no-foundation\n"); return 2; }
  if (wav && tone > 0) { fprintf(stderr, "--foundation-wav and --foundation-tone are mutually exclusive\n"); return 2; }
  if (!(rfl_transport_rate >= 1.0 / 32.0 && rfl_transport_rate <= 32.0)) { fprintf(stderr, "--rfl-transport-rate out of range\n"); return 2; }

  FILE *f = fopen(presets, "rb"); uint32_t head[4];
  if (!f || fread(head, 4, 4, f) != 4 || head[0] != 0x31525058u) { fprintf(stderr, "presets.bin missing/bad: supply the REAL preset bank\n"); return 2; }
  int n = (int)head[1]; int32_t *tc = malloc((size_t)n * 4); float *tab = malloc((size_t)n * XNC_MAX_TONES * XNC_TONE_STRIDE * 4);
  if (fread(tc, 4, (size_t)n, f) != (size_t)n || fread(tab, 4, (size_t)n * XNC_MAX_TONES * XNC_TONE_STRIDE, f) != (size_t)n * XNC_MAX_TONES * XNC_TONE_STRIDE) return 2;
  fclose(f);

  /* ---- COLD PATH: everything the audio callback will ever need is loaded before any thread exists. */
  float *asset = NULL; uint32_t asset_frames = 0;
  if (wav) {
    const char *why = NULL;
    asset = xnc_load_wav_stereo(wav, 48000, &asset_frames, &why);
    if (!asset) { fprintf(stderr, "foundation asset %s: %s\n", wav, why); return 2; }
    float seam = xnc_asset_seam_ratio(asset, asset_frames);
    if (xfade_ms > 0) {
      uint32_t x = (uint32_t)(xfade_ms * 48.0), nl = xnc_asset_make_loop(asset, asset_frames, x);
      if (nl == asset_frames) fprintf(stderr, "foundation: crossfade of %.0f ms is not usable for this length, loop unchanged\n", xfade_ms);
      asset_frames = nl; seam = xnc_asset_seam_ratio(asset, asset_frames);
    }
    fprintf(stderr, "foundation asset: %u frames (%.2f s loop), resident, loop seam %.1fx typical step%s\n", asset_frames, asset_frames / 48000.0, seam,
            seam > 4.0f ? "  <-- THE WRAP WILL CLICK: cut on a bar boundary or use --foundation-xfade-ms 20" : "");
  }
  float *rfl_asset = NULL; uint32_t rfl_frames = 0;
  if (rfl_wav) {
    const char *why = NULL; rfl_asset = xnc_load_wav_stereo(rfl_wav, 48000, &rfl_frames, &why);
    if (!rfl_asset) { fprintf(stderr, "rfl asset %s: %s\n", rfl_wav, why); return 2; }
    float seam = xnc_asset_seam_ratio(rfl_asset, rfl_frames);
    if (rfl_xfade_ms > 0) {
      uint32_t x = (uint32_t)(rfl_xfade_ms * 48.0), nl = xnc_asset_make_loop(rfl_asset, rfl_frames, x);
      rfl_frames = nl; seam = xnc_asset_seam_ratio(rfl_asset, rfl_frames);
    }
    fprintf(stderr, "rfl asset: %u frames (%.2f s), resident OLA, seam %.1fx typical step%s\n", rfl_frames, rfl_frames / 48000.0, seam,
            seam > 4.0f ? "  <-- consider --rfl-xfade-ms 20" : "");
  }
  xnc_config cfg = { .sample_rate = 48000, .block = block, .lead_blocks = lead, .foundation_enabled = foundation != 0,
                     .foundation_tone_hz = (float)tone, .foundation_asset = asset, .foundation_asset_frames = asset_frames,
                     .foundation_asset_gain = (float)gain,
                     .rfl_asset = rfl_asset, .rfl_asset_frames = rfl_frames, .rfl_loop_start_frame = 0, .rfl_loop_end_frame = rfl_frames,
                     .rfl_transport_rate = (float)rfl_transport_rate, .rfl_default_gain = (float)rfl_gain };
  xnc_engine *e = xnc_create(&cfg, tab, tc, n);
  if (!e) { fprintf(stderr, "bad config\n"); return 2; }
  int fd = socket(AF_INET, SOCK_DGRAM, 0);
  struct sockaddr_in a = { .sin_family = AF_INET, .sin_port = htons((uint16_t)port) }; inet_pton(AF_INET, "127.0.0.1", &a.sin_addr); /* loopback only */
  if (bind(fd, (struct sockaddr *)&a, sizeof a) != 0) { perror("bind"); return 2; }
  int rcv = 1 << 20; setsockopt(fd, SOL_SOCKET, SO_RCVBUF, &rcv, sizeof rcv); /* a kernel drop of a key-up is a stuck note */
  struct timeval tv = { 0, 100000 }; setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);
  signal(SIGINT, on_sig); signal(SIGTERM, on_sig);

  /* A deaf owner must never run silently: if a thread cannot be created, refuse to start. */
  if (xnc_lanes_start(e, 0) != 0) { fprintf(stderr, "ERROR: cannot start the lane threads (pthread_create failed; check RLIMIT_NPROC / memory limits)\n"); return 3; }
  rx_t rx = { .e = e, .fd = fd, .daemon_boot_id = xnc_now_ns() ^ ((uint64_t)getpid() << 32) };
  rx.flags = (foundation ? XNC_FLAG_FOUNDATION_READY : XNC_FLAG_SIDECAR) | (use_pw ? XNC_FLAG_PIPEWIRE : XNC_FLAG_DEVICE_CONNECTED) | (rfl_asset ? XNC_FLAG_RFL : 0u) | (asset ? XNC_FLAG_ASSET : 0u) | (tone > 0 ? XNC_FLAG_TONE : 0u);
#ifdef XNC_PIPEWIRE
  xnc_pw_live live; memset(&live, 0, sizeof live);
  rx.live = use_pw ? &live : NULL;
#endif
  pthread_t th;
  pthread_attr_t tattr; pthread_attr_init(&tattr); pthread_attr_setstacksize(&tattr, 512 * 1024); /* see xnc_lanes_start: keeps mlockall within an 8 MB budget */
  if (pthread_create(&th, &tattr, rx_main, &rx) != 0) { fprintf(stderr, "ERROR: cannot start the UDP control thread\n"); g_stop = 1; xnc_lanes_stop(e); return 3; }
  /* Lock what exists NOW (engine, rings, asset, all thread stacks). Deliberately MCL_CURRENT only: with
   * MCL_FUTURE every later thread stack must fit the memlock budget, and with the common 8 MB default
   * pthread_create then fails (this daemon ran with NO control and NO lane threads until that was found).
   * PipeWire locks its own memory; the owner's callback only touches memory locked here. */
  if (mlockall(MCL_CURRENT) != 0) fprintf(stderr, "warning: mlockall failed (RLIMIT_MEMLOCK too low, errno %d): a page fault in the callback would be a deadline miss\n", errno);
  fprintf(stderr, "xnc_daemon: udp 127.0.0.1:%d | callback %d | lane block %d lead %d | %s | device: %s | foundation: %s\n", port, cb, block, lead,
          seconds > 0 ? "timed" : "until SIGINT", use_pw ? "PipeWire managed device" : "simulated",
          !foundation ? "off (sidecar)" : asset ? "resident asset" : tone > 0 ? "test tone" : "synthetic demo");
  if (rfl_asset) fprintf(stderr, "xnc_daemon: resident RFL lane enabled (%u frames, default gain %.3f)\n", rfl_frames, rfl_gain);

  xnc_sim_result sr; memset(&sr, 0, sizeof sr);
  if (use_pw) {
#ifdef XNC_PIPEWIRE
    struct timespec now; clock_gettime(CLOCK_REALTIME, &now);
    xnc_pw_cfg pc = { .node_name = "xensonar-owner", .sample_rate = 48000, .quantum = cb, .autoconnect = autoconnect,
                      .end_at_ms = seconds > 0 ? (int64_t)now.tv_sec * 1000 + now.tv_nsec / 1000000 + (int64_t)(seconds * 1000) : 0,
                      .render = pw_render, .live = &live, .user = e };
    xnc_pw_result pr; int rc = xnc_pw_device_run(&pc, &pr);
    fprintf(stderr, "pipewire: rc=%d callbacks=%llu late=%llu skipped_cycles=%llu over_budget=%llu timeline_resets=%llu invalid_positions=%llu no_buffer=%llu sched=%d/%d\n", rc,
      (unsigned long long)atomic_load(&live.callbacks), (unsigned long long)atomic_load(&live.late_intervals), (unsigned long long)atomic_load(&live.skipped_cycles),
      (unsigned long long)atomic_load(&live.over_budget), (unsigned long long)atomic_load(&live.timeline_resets), (unsigned long long)atomic_load(&live.invalid_positions),
      (unsigned long long)atomic_load(&live.no_buffer), pr.sched_policy, pr.sched_prio);
    sr.periods = atomic_load(&live.callbacks); sr.deadline_misses = atomic_load(&live.late_intervals);
#else
    (void)autoconnect;
    fprintf(stderr, "built without PipeWire: make xnc_daemon_pw\n"); return 2;
#endif
  } else {
    (void)autoconnect;
    xnc_sim_cfg sc = { .frames = cb, .sample_rate = 48000, .seconds = seconds > 0 ? seconds : 1e9, .rt_priority = 20 };
    xnc_sim_run(e, &sc, &g_stop, &sr);
  }
  g_stop = 1; pthread_join(th, NULL); xnc_lanes_stop(e);

  xnc_stats s; xnc_get_stats(e, &s);
  printf("{\"datagrams\":%llu,\"bad_len\":%llu,\"accepted\":%llu,\"rej_full\":%llu,\"rej_stale\":%llu,\"shed\":%llu,\"tones_admitted\":%llu,"
         "\"player_frames_missed\":%llu,\"secondary_frames_missed\":%llu,\"callbacks\":%llu,\"deadline_misses\":%llu,\"age_ms_max\":%.3f,"
         "\"ctl_accepted\":%llu,\"ctl_rejected_full\":%llu,\"release_hits\":%llu,\"release_pending_used\":%llu,\"pub_busy\":%llu,"
         "\"rfl_controls\":%llu,\"rfl_controls_applied\":%llu,\"rfl_blocks_published\":%llu,\"rfl_frames_missed\":%llu}\n",
    (unsigned long long)rx.datagrams, (unsigned long long)rx.bad_len, (unsigned long long)s.accepted, (unsigned long long)s.rej_full, (unsigned long long)s.rej_stale,
    (unsigned long long)s.shed, (unsigned long long)s.tones_admitted, (unsigned long long)s.player_frames_missed, (unsigned long long)s.secondary_frames_missed,
    (unsigned long long)s.callbacks, (unsigned long long)sr.deadline_misses, s.age_ns_max / 1e6, (unsigned long long)s.ctl_accepted,
    (unsigned long long)s.ctl_rejected_full, (unsigned long long)s.release_hits, (unsigned long long)s.release_pending_used, (unsigned long long)s.pub_busy,
    (unsigned long long)s.rfl_controls, (unsigned long long)s.rfl_controls_applied, (unsigned long long)s.rfl_blocks_published, (unsigned long long)s.rfl_frames_missed);
  xnc_destroy(e); free(tc); free(tab); free(asset); free(rfl_asset); close(fd);
  return 0;
}
