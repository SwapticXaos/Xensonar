# XenSonar in Ubuntu App Center

## Publisher checklist

The proposed Snap Store name is `xensonar`, displayed as **XenSonar**. Sign in with an Ubuntu One account at [Register a snap](https://snapcraft.io/account/register-snap) and check whether the name is available. The publisher owns this name. A public release on the stable channel is the goal for default App Center search and installation.

## Build a preview

A push changing the preview workflow on `distribution/ubuntu-snap` bootstraps a build using desktop run `50925484013`. This is a fixed test input, not a release or a claim that the package matches every later branch revision. The source report records both the run head and the actual built revision. The artifact expires, so subsequent previews should select a fresh desktop run using manual dispatch after the workflow is available on the default branch. For PR runs, the package revision is checked as a two-parent merge commit whose second parent is the recorded PR head.

The Snap recipe packages the Electron shell and its native Studio Engine from a desktop Linux CI artifact. It starts with Ubuntu 24.04 / core24, amd64, strict confinement, and XWayland. Existing package licenses and Chromium third-party notices travel with the binaries. The workflow never uploads to a store.

1. Once this workflow exists on the default branch, open **Actions → Ubuntu Snap preview → Run workflow**, select the intended branch, and enter a desktop run ID whose Linux job succeeded. GitHub does not expose a new workflow for manual dispatch until its workflow file exists on the default branch. The workflow checks the desktop run and the commit suffix on the package, stages the artifact and uploads `xensonar-snap-preview-amd64`.
2. Run `sudo snap install --dangerous ./xensonar_<version>_amd64.snap` on an Ubuntu test installation. The local package has no Store assertion. Strict confinement still applies.
3. Launch **XenSonar** from the installed applications menu. Check startup without network, keyboard attacks, Root Follow, audio output, save/reopen, WAV import/export and audio recording. Verify that native audio actually initializes. Compare behavior after an update and restart.

For a historical input while the artifact is available, the Linux job in [run 50913446728](https://github.com/SwapticXaos/Xensonar/actions/runs/50913446728) succeeded. Its Electron build is suitable for local packaging checks. The Snap-aware update behavior requires a desktop package built from a revision that contains the Snap changes.

To stage a known local desktop artifact on Ubuntu and pack it with Snapcraft, run from the root of a clean checkout.

```sh
native/desktop/packaging/snap/stage-deb.sh /path/to/desktop-amd64.deb snap-input/payload
snapcraft pack
```

A Snap install has its own profile. Export existing work with **Package Station** before migrating from the browser, portable edition or `.deb`. Ubuntu manages Snap refreshes. The new Snap-aware desktop shell skips the portable-install offer and hands update checks off to App Center. Optional interfaces can be connected when needed.

```sh
sudo snap connect xensonar:audio-record
sudo snap connect xensonar:removable-media
```

The audio playback interface normally connects automatically. The application opens a local loopback connection to the bundled engine and therefore needs network and network-bind. Check external plug-in scanning, JACK and dedicated audio hardware separately. External plug-ins are outside the first Store listing's feature claims.

## Installation smoke test

The bootstrap installation workflow installs the exact preview artifact from run `50939503804` with strict confinement, then starts the Chromium self-test under Xvfb in a systemd user session. The first successful run is [50940860063](https://github.com/SwapticXaos/Xensonar/actions/runs/50940860063). Its report shows the UI mounted and the native C++ DSP and FLAC checks passing. JACK connection permission errors were also reported on the hosted runner; this does not establish real audio output or MIDI, JACK, or external plugin access. Test those on an actual Ubuntu desktop before release. This workflow pins its input to the first preview artifact, not subsequent builds.

## Stable release

The preview uses `grade: devel`. Build both the native engine and a supported Electron release through desktop CI, then verify the confined Ubuntu smoke checks above with that exact payload. Electron 35 is outside upstream support. Record the source commit for the shipped binaries, confirm the applicable notices and accompanying source, and set `grade: stable` for the verified release build.

After the account and name are ready, the publisher can upload and request stable release in one operation after signing in.

```sh
snapcraft login
snapcraft upload --release=stable ./xensonar_<version>_amd64.snap
```

Use the **Public** visibility setting. The store reviews uploads. Verify with `snap info xensonar`, App Center search and a clean install after the revision is available. The recipe already supplies the English description, icon, project URL and source and issue links. Add current desktop screenshots and a music category in the listing when available.

References. [Ubuntu package formats](https://ubuntu.com/desktop/docs/en/24.04/explanation/snap-and-deb-packages/) · [Register a snap](https://snapcraft.io/docs/registering-your-app-name/) · [Publish a snap](https://snapcraft.io/docs/releasing-your-app/) · [Electron support](https://www.electronjs.org/docs/latest/tutorial/electron-timelines)
