#ifndef XNC_RFL_H
#define XNC_RFL_H

#include "xnc_slotring.h"
#include <stdatomic.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct xnc_rfl_lane xnc_rfl_lane;

typedef struct {
  int sample_rate;
  int block;
  int lead_blocks;
  const float *asset;          /* interleaved stereo, resident for lane lifetime */
  uint32_t asset_frames;
  uint32_t loop_start_frame;
  uint32_t loop_end_frame;     /* exclusive; 0 => asset_frames */
  float transport_rate;        /* source timeline frames per output frame, independent of pitch */
  float default_gain;
  _Atomic uint64_t *mix_frame; /* owner timeline, monotonically increasing */
  _Atomic uint64_t *cb_frames;
} xnc_rfl_cfg;

typedef struct {
  uint32_t generation;
  uint32_t source_frame;       /* desired source position at the future anchor */
  float playback_rate;         /* pitch ratio; transport speed remains 1x */
  float gain;
  float lead_sec;              /* source_frame belongs to owner frame now+lead */
  int gate;
} xnc_rfl_control;

typedef struct {
  uint64_t blocks_published;
  uint64_t frames_missed;
  uint64_t lane_skips;
  uint64_t pub_busy;
  uint64_t pub_expired;
  uint64_t controls_published;
  uint64_t controls_applied;
  uint64_t controls_superseded;
  uint64_t grain_starts;
  uint32_t active;
} xnc_rfl_stats;

xnc_rfl_lane *xnc_rfl_create(const xnc_rfl_cfg *cfg);
void xnc_rfl_destroy(xnc_rfl_lane *r);
int xnc_rfl_start(xnc_rfl_lane *r, int rt_priority);
void xnc_rfl_stop(xnc_rfl_lane *r);
int xnc_rfl_submit(xnc_rfl_lane *r, const xnc_rfl_control *c);
int xnc_rfl_read(xnc_rfl_lane *r, uint64_t pos, int frames, float *l, float *rr);
void xnc_rfl_get_stats(const xnc_rfl_lane *r, xnc_rfl_stats *out);
void xnc_rfl_panic(xnc_rfl_lane *r);
void xnc_rfl_debug_stall(xnc_rfl_lane *r, int ms);

#ifdef __cplusplus
}
#endif
#endif
