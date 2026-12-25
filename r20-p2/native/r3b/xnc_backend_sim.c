#define _GNU_SOURCE
#include "xnc_backend.h"

#include <pthread.h>
#include <sched.h>
#include <stdlib.h>
#include <time.h>

static void add_ns(struct timespec *t, uint64_t ns) {
  uint64_t v = (uint64_t)t->tv_nsec + ns;
  t->tv_sec += (time_t)(v / 1000000000ull);
  t->tv_nsec = (long)(v % 1000000000ull);
}
static uint64_t ts_ns(const struct timespec *t) { return (uint64_t)t->tv_sec * 1000000000ull + (uint64_t)t->tv_nsec; }

int xnc_sim_run(xnc_engine *e, const xnc_sim_cfg *cfg, volatile int *stop, xnc_sim_result *out) {
  xnc_sim_result r = { 0 };
  struct sched_param sp = { .sched_priority = cfg->rt_priority };
  if (cfg->rt_priority > 0 && pthread_setschedparam(pthread_self(), SCHED_FIFO, &sp) == 0) r.rt_granted = 1;
  float *L = calloc(cfg->frames, sizeof(float)), *R = calloc(cfg->frames, sizeof(float));
  uint64_t period = (uint64_t)cfg->frames * 1000000000ull / (uint64_t)cfg->sample_rate;
  uint64_t total = (uint64_t)(cfg->seconds * cfg->sample_rate / cfg->frames);
  struct timespec next; clock_gettime(CLOCK_MONOTONIC, &next);
  add_ns(&next, period);
  for (uint64_t i = 0; i < total && !(stop && *stop); i++) {
    clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &next, NULL);
    struct timespec now; clock_gettime(CLOCK_MONOTONIC, &now);
    uint64_t late = ts_ns(&now) > ts_ns(&next) ? ts_ns(&now) - ts_ns(&next) : 0;
    if (late > r.wake_late_ns_max) r.wake_late_ns_max = late;
    if (late > period / 2) r.late_wakes++;
    xnc_render(e, L, R, cfg->frames);
    struct timespec end; clock_gettime(CLOCK_MONOTONIC, &end);
    /* A miss = this callback took longer than the period it had to fill (wall time, so a
     * preempted or blocked render thread counts too). Lateness is not accumulated across periods. */
    uint64_t wall = ts_ns(&end) - ts_ns(&now);
    if (wall > r.cb_wall_ns_max) r.cb_wall_ns_max = wall;
    if (wall > period) r.deadline_misses++;
    r.periods++;
    add_ns(&next, period);
  }
  free(L); free(R);
  if (out) *out = r;
  return 0;
}
