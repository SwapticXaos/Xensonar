# DESKTOP-UPDATE-LOCK-01

Base: b32ae383acc6d31a514371251b939f6f520ff9b4 (formant quality test branch).

## A — Repair
Linux install.sh and LinuxIntegration.cpp already use kernel flock. The previous Electron updater instead created the same path exclusively, stored a PID and unlinked the inode. An installer leaves a fresh empty file, which blocked updates for ten minutes. Unlinking could also break mutual exclusion. Use a persistent inode and the same kernel lock in all three paths. Electron passes its open descriptor to util-linux flock; the lock survives the helper's exit and releases on descriptor close or process death. The installer does not truncate the inode and fails closed if flock is missing. No audio, DSP or browser bundle changes.

## B — Bootstrap
For a machine running the previous updater, save work and close all old XenSonar instances/installers first. Use the complete corrected Linux portable artifact from this branch (not the currently published latest release), extract and run Install XenSonar. Do not mix legacy PID-file writers with the new flock protocol concurrently. Do not delete the lock file as a recovery strategy. The normal latest-release channel remains unchanged until a validated release is published. A smaller standalone recovery helper is not required for this repair and is deferred.

## C — Verification
Local isolated Linux Node 22 reproduction of the old lock function: fails on fresh empty unlocked file. Same functional test with the replacement helper: passes, including reverse flock contention, second updater rejection, inode stability and SIGKILL recovery. The existing registered desktop updater suite gains that regression and a skipped-build planner test; its existing transaction/rollback coverage remains. CI must validate the full repository. Physical installation, delta download/restart from a published release and user acceptance remain open. No claim that a branch artifact alone provides a branch-specific update feed.

## D — Optional
A separate recovery launcher is a future design option, not part of this patch.
