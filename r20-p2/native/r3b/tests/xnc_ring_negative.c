/*
 * NEGATIVE CONTROL. This is the OLD publication protocol (plain float payload, sequence recheck after the
 * copy). It is a data race in C11. `make tsan-negative` requires ThreadSanitizer to REPORT it, which proves
 * the tsan run of xnc_ring_test.c is able to see this class of defect (it is not vacuous).
 */
#define _GNU_SOURCE
#include <pthread.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <time.h>
#define B 128
static _Atomic uint64_t seq; static float payload[B]; static _Atomic int stop; static volatile float sink; /* keeps the read observable */
static void *prod(void *a) {
  (void)a; uint64_t k = 1;
  while (!atomic_load(&stop)) {
    atomic_store_explicit(&seq, UINT64_MAX, memory_order_relaxed); atomic_thread_fence(memory_order_release);
    for (int i = 0; i < B; i++) payload[i] = (float)k;           /* plain write */
    atomic_store_explicit(&seq, k++, memory_order_release);
  }
  return NULL;
}
int main(void) {
  pthread_t t; pthread_create(&t, NULL, prod, NULL);
  float out[B]; long ok = 0; struct timespec end, now; clock_gettime(CLOCK_MONOTONIC, &end); end.tv_sec += 1;
  do {
    uint64_t s0 = atomic_load_explicit(&seq, memory_order_acquire);
    if (s0 != UINT64_MAX && s0 != 0) { memcpy(out, payload, sizeof out); /* plain read, may overlap the writer */
      atomic_thread_fence(memory_order_acquire); if (atomic_load_explicit(&seq, memory_order_relaxed) == s0) { ok++; sink = out[B - 1]; } }
    clock_gettime(CLOCK_MONOTONIC, &now);
  } while (now.tv_sec < end.tv_sec || now.tv_nsec < end.tv_nsec);
  atomic_store(&stop, 1); pthread_join(t, NULL); printf("old protocol: %ld accepted reads\n", ok); return 0;
}
