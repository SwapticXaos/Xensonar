# XNC — Xensonar Native Core (400.9 patient integration)
# Patient preset bank is authoritative; this Makefile never synthesizes an Arena/demo bank.
CC      ?= gcc
CFLAGS  ?= -std=gnu11 -O2 -Wall -Wextra -pthread
LDLIBS  := -lm -pthread
PWC     := $(shell pkg-config --cflags libpipewire-0.3 2>/dev/null)
PWL     := $(shell pkg-config --libs libpipewire-0.3 2>/dev/null)
PROD    := -DXNC_NO_INLINE_LANES
HDRS    := xnc.h xnc_backend.h xnc_slotring.h xnc_timing.h xnc_wire.h xnc_rfl.h
CORE    := xnc_core.c xnc_rfl.c xnc_backend_sim.c
B       := build

all: xnc_stress xnc_daemon

$(B):
	mkdir -p $(B)

presets.bin:
	@echo 'Missing native/r3b/presets.bin. Supply the REAL Xensonar patient preset bank; do not synthesize an Arena/demo bank.' >&2
	@exit 1

xnc_stress: xnc_stress.c $(CORE) $(HDRS)
	$(CC) $(CFLAGS) -o $@ xnc_stress.c $(CORE) $(LDLIBS)

xnc_daemon: xnc_daemon.c $(CORE) $(HDRS)
	$(CC) $(CFLAGS) $(PROD) -o $@ xnc_daemon.c $(CORE) $(LDLIBS)

xnc_daemon_pw: xnc_daemon.c $(CORE) xnc_backend_pw_device.c $(HDRS)
	$(CC) $(CFLAGS) $(PROD) -DXNC_PIPEWIRE $(PWC) -o $@ xnc_daemon.c $(CORE) xnc_backend_pw_device.c $(LDLIBS) $(PWL)

xnc_pwtool: xnc_pwtool.c $(CORE) xnc_backend_pw.c $(HDRS)
	$(CC) $(CFLAGS) -DXNC_PIPEWIRE $(PWC) -o $@ xnc_pwtool.c $(CORE) xnc_backend_pw.c $(LDLIBS) $(PWL)
pw: xnc_pwtool

test: presets.bin xnc_daemon | $(B)
	$(CC) $(CFLAGS) -o $(B)/timing tests/xnc_timing_test.c && $(B)/timing
	$(CC) $(CFLAGS) -o $(B)/wire tests/xnc_wire_test.c xnc_core.c xnc_rfl.c $(LDLIBS) && $(B)/wire
	$(CC) $(CFLAGS) -o $(B)/ring tests/xnc_ring_test.c $(LDLIBS) && $(B)/ring
	$(CC) $(CFLAGS) -o $(B)/release tests/xnc_release_test_patient.c xnc_core.c xnc_rfl.c $(LDLIBS) && $(B)/release presets.bin
	$(CC) $(CFLAGS) -o $(B)/asset tests/xnc_asset_test.c xnc_core.c xnc_rfl.c $(LDLIBS) && $(B)/asset presets.bin
	$(CC) $(CFLAGS) -o $(B)/pub tests/xnc_publication_test.c xnc_core.c xnc_rfl.c $(LDLIBS) && for cb in 128 480 512 1024 2048 4096; do $(B)/pub presets.bin $$cb 1.2; done
	$(CC) $(CFLAGS) -o $(B)/rfl tests/xnc_rfl_test.c xnc_core.c xnc_rfl.c $(LDLIBS) && $(B)/rfl presets.bin
	python3 tests/check_owner_path.py

clinical-check: xnc_daemon
	@test -s presets.bin || { echo 'Missing presets.bin: supply the REAL patient bank'; exit 1; }
	node bridge/bridge.test.mjs

tsan: presets.bin | $(B)
	$(CC) -std=gnu11 -O1 -g -fsanitize=thread -pthread -o $(B)/ring_tsan tests/xnc_ring_test.c -lm
	TSAN_OPTIONS=halt_on_error=1 $(B)/ring_tsan
	$(CC) -std=gnu11 -O1 -g -fsanitize=thread -pthread -o $(B)/release_tsan tests/xnc_release_test_patient.c xnc_core.c xnc_rfl.c -lm
	TSAN_OPTIONS=halt_on_error=1 $(B)/release_tsan presets.bin
	$(CC) -std=gnu11 -O1 -g -fsanitize=thread -pthread -o $(B)/pub_tsan tests/xnc_publication_test.c xnc_core.c xnc_rfl.c -lm
	for cb in 128 480 512 1024 2048; do TSAN_OPTIONS=halt_on_error=1 $(B)/pub_tsan presets.bin $$cb 1.2 || exit 1; done
	$(CC) -std=gnu11 -O1 -g -fsanitize=thread -pthread -o $(B)/rfl_tsan tests/xnc_rfl_test.c xnc_core.c xnc_rfl.c -lm
	TSAN_OPTIONS=halt_on_error=1 $(B)/rfl_tsan presets.bin
	$(MAKE) tsan-negative

tsan-negative: | $(B)
	$(CC) -std=gnu11 -O1 -g -fsanitize=thread -pthread -o $(B)/ring_neg tests/xnc_ring_negative.c
	@n=$$(TSAN_OPTIONS=halt_on_error=0 $(B)/ring_neg 2>&1 | grep -c "WARNING: ThreadSanitizer"); \
	  if [ "$$n" -ge 1 ]; then echo "negative control: TSan reported the old protocol ($$n)"; \
	  else echo "NEGATIVE CONTROL FAILED: TSan did not report the old protocol"; exit 1; fi

test-pw: | $(B)
	$(CC) $(CFLAGS) -DXNC_PIPEWIRE $(PWC) -o $(B)/pwproc tests/xnc_pw_process_test.c xnc_core.c xnc_rfl.c $(LDLIBS) $(PWL) && $(B)/pwproc

stress: xnc_stress presets.bin
	./xnc_stress --presets presets.bin --json stress-report.json

pw-experiments: xnc_pwtool presets.bin
	bash pw/run-pw-experiments.sh

clean:
	rm -rf $(B) xnc_stress xnc_daemon xnc_daemon_pw xnc_pwtool *.o
