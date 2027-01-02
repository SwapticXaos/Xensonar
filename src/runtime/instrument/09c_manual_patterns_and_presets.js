/**
 * Manual Pattern & Preset Controls (split from 09_monitoring_and_manual_patterns.js)
 *
 * Owns interactive manual drum/bass pattern editing panels, preset selectors,
 * and recording rack auxiliary controls inside js-010-main-bundle.
 */

function Iie({
  recordingSourceMode: e,
  setRecordingSourceMode: t,
  recordingState: n,
  stopRecording: r,
  startRecording: a,
  formatDuration: o,
  addRecordingMarker: i,
  setRecordingState: s,
  recordingMarkers: l,
  maxRecordingMs: c,
  downloadRecordingWav: d,
  downloadRecordingCropWav: p,
  downloadRecordingFlac: f319DownloadFlac,
  flacBusy: f319FlacBusy,
  sendRecordingToMaterialForge: f,
  recordingCrop: b,
  setRecordingCrop,
  recordingPreviewUrl: g,
  recordingPreviewAudioRef: y,
  recordingWaveform: M,
  recordingStereoPeaks = null,
  recordingCropDraft: v,
  setRecordingCropDraft,
  recordingPlayheadMs: w,
  savedCrops = [],
  addSavedCrop,
  addSongPartsAsCrops,
  toggleSavedCrop,
  renameSavedCrop,
  removeSavedCrop,
  clearSavedCrops,
  snapMode = "off",
  setSnapMode,
  gridBpm = 120,
  setGridBpm,
  countsPerBar = 4,
  setCountsPerBar,
  gridOriginSec = 0,
  analyzingGrid = false,
  analyzeTakeGrid,
  takeAnalysis = /** @type {any} */ (null),
  microCorrectCrop,
  seekTake,
  auditionRange,
  cropLooping = false,
  stopCropLoop,
  getRecordedBuffer,
  downloadLongSessionPart,
  downloadLongSessionMarkers,
  deleteLongSessionTake,
  longArchiveList,
  selectLongArchive,
  onLongPreviewEnded,
  longStreamPlayer
}) {
  const [useGreenCrop, setUseGreenCrop] = P.useState(true);
  const [format, setFormat] = P.useState("wav");
  const [syncTones, setSyncTones] = P.useState(false);
  const [batchBusy, setBatchBusy] = P.useState(false);
  const [focusRequest, setFocusRequest] = P.useState(null);

  // Auto-check active green crop whenever a fresh selection is made
  P.useEffect(() => {
    if (b) setUseGreenCrop(true);
  }, [b?.startMs, b?.endMs]);

  const checkedSaved = P.useMemo(
    () => (savedCrops || []).filter((item) => item.checked),
    [savedCrops]
  );
  const hasGreen = !!b && b.endMs > b.startMs;
  const hasRhythmicAnalysis = !!(takeAnalysis?.analyzed && takeAnalysis?.rhythmic);
  const targets = P.useMemo(() => {
    if (checkedSaved.length > 0) {
      return checkedSaved.map((item) => ({
        range: { startMs: item.startMs, endMs: item.endMs },
        label: item.label
      }));
    }
    if (hasGreen && useGreenCrop) {
      return [{ range: b, label: null }];
    }
    return [{ range: null, label: null }];
  }, [checkedSaved, hasGreen, useGreenCrop, b]);

  const targetSummary =
    checkedSaved.length > 0
      ? `${checkedSaved.length} checked crop${checkedSaved.length > 1 ? "s" : ""}`
      : hasGreen && useGreenCrop
        ? `Green selection (${o(b.endMs - b.startMs)})`
        : `Full take (${o(n.durationMs)})`;

  const isLongFullOnly = n.longSessionTake && targets.length === 1 && !targets[0].range;
  const busy = f319FlacBusy || batchBusy;
  const canDownload = n.hasTake && !busy;
  const canSend = n.hasTake && !busy && !isLongFullOnly;
  const showTakeEditor = !!(n.hasTake && (n.longSessionTake || g));
  const streamDurationMs = Math.max(1, Number(n.durationMs) || 0);
  const streamPlayheadMs = Math.max(0, Math.min(streamDurationMs, Number(w) || 0));

  const safeSlug = (str) =>
    String(str || "")
      .trim()
      .replace(/[^a-z0-9_-]/gi, "-")
      .replace(/-+/g, "-")
      .slice(0, 40);

  const handleDownload = async () => {
    if (!canDownload) return;
    setBatchBusy(true);
    try {
      for (const tg of targets) {
        const nameOverride = tg.label
          ? `${String(n.filenameBase || "").trim() || "xensonar-take"}-${safeSlug(tg.label)}`
          : null;
        if (format.startsWith("flac")) {
          await f319DownloadFlac(tg.range ? "crop" : "full", {
            syncTones: !n.longSessionTake && syncTones,
            bitDepth: format === "flac24" ? 24 : 16,
            rangeOverride: tg.range,
            nameOverride
          });
        } else if (n.longSessionTake) {
          await downloadLongSessionPart(tg.range, nameOverride);
        } else {
          await d(tg.range, nameOverride);
        }
      }
    } finally {
      setBatchBusy(false);
    }
  };

  const handleSend = async (/** @type {string} */ dest) => {
    if (!canSend) return;
    setBatchBusy(true);
    try {
      const list = dest === "editor" ? targets.slice(0, 1) : targets;
      for (let idx = 0; idx < list.length; idx++) {
        const tg = list[idx];
        const labelOverride = tg.label
          ? `${String(n.filenameBase || "").trim() || "xensonar-take"} · ${tg.label}`
          : null;
        await f(tg.range ? "crop" : "full", dest, {
          rangeOverride: tg.range,
          labelOverride,
          skipNavigate: idx < list.length - 1
        });
      }
    } finally {
      setBatchBusy(false);
    }
  };

  const formatMusicalSpan = (range) => {
    if (!hasRhythmicAnalysis || !range || !(range.endMs > range.startMs)) return "";
    const durSec = (range.endMs - range.startMs) / 1000;
    const uInfo = globalThis.__XenMaskSnap
      ? globalThis.__XenMaskSnap.musicalUnits({ bpm: gridBpm, countsPerBar })
      : { barSec: 2, countSec: 0.5 };
    const bars = (durSec / uInfo.barSec).toFixed(2);
    const counts = Math.round(durSec / uInfo.countSec);
    return `${bars} bars · ${counts} counts @ ${Math.round(gridBpm)} BPM`;
  };

  const toggleAllSaved = (/** @type {boolean} */ checked) => {
    for (const item of savedCrops || []) {
      if (item.checked !== checked) toggleSavedCrop?.(item.id);
    }
  };

  return u.jsxs("div", {
    [J6]: "true",
    className: "xen-mrec-panel mt-4 bg-neutral-900/50 p-4 border border-neutral-800",
    children: [
      // Band 1: Header (title + concise storage/source info + primary transport)
      u.jsxs("div", {
        className: "xen-mrec-head",
        children: [
          u.jsxs("div", {
            className: "xen-mrec-info",
            children: [
              u.jsxs("div", {
                className: "xen-mrec-title-row",
                children: [
                  u.jsx("span", { className: "xen-mrec-title", children: "Master Recording" }),
                  u.jsx("span", {
                    className: "xen-mrec-sep",
                    "aria-hidden": "true",
                    children: "·"
                  }),
                  u.jsx("span", { className: "xen-mrec-format", children: "WAV · FLAC" }),
                  u.jsx("span", {
                    className: "xen-mrec-sep",
                    "aria-hidden": "true",
                    children: "·"
                  }),
                  n.spilledToDisk || n.longSessionTake
                    ? u.jsx("span", {
                        className: "xen-mrec-mode-text is-disk",
                        title:
                          "Recording automatically spilled over into lossless IndexedDB disk storage past 15 minutes (up to 2 hours)",
                        children: "Disk archive active (up to 2 h)"
                      })
                    : u.jsx("span", {
                        className: "xen-mrec-mode-text",
                        title:
                          "Starts immediately in RAM and automatically transitions losslessly to disk storage past 15 minutes (up to 2 hours)",
                        children: "Auto disk archive > 15 min (max 2 h)"
                      })
                ]
              }),
              u.jsx("div", {
                className: "xen-mrec-help",
                children:
                  "Records the full mix in RAM first, then losslessly to disk past 15 min (up to 2 h). Press F9 or click the logo to add a marker."
              }),
              u.jsx("div", {
                className: "xen-mrec-source",
                children:
                  e === "without_drums"
                    ? "Source: mix without drums (live drums stay audible)"
                    : "Source: full mix including drums"
              })
            ]
          }),
          u.jsxs("div", {
            className: "xen-master-rec-controls xen-mrec-transport",
            children: [
              u.jsx(__XenRecordEnoughButton, {
                recordingActive: n.isRecording,
                recordingDurationLabel: o(n.durationMs),
                onActivate: () => {
                  n.isRecording ? r() : a();
                },
                placement: "rack"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => i("logo"),
                disabled: !n.isRecording,
                className:
                  "xen-master-rec-marker xen-mrec-marker" + (n.isRecording ? " is-live" : ""),
                children: "Add Marker"
              })
            ]
          })
        ]
      }),

      // Band 2: Recording Setup (Take card + Stems card)
      u.jsxs("div", {
        className: "xen-mrec-cards",
        children: [
          u.jsxs("div", {
            className: "xen-rec-card xen-mrec-take",
            role: "group",
            "aria-label": "Take",
            children: [
              u.jsx("div", {
                className: "xen-rec-card-head",
                children: u.jsxs("div", {
                  className: "xen-rec-card-title",
                  children: [
                    u.jsx("b", { children: "Take" }),
                    u.jsx("span", { children: "one stereo file" })
                  ]
                })
              }),
              u.jsxs("label", {
                className: "xen-master-take-name",
                children: [
                  u.jsxs("span", {
                    className: "xen-master-take-name-ink",
                    children: [
                      u.jsx("span", { className: "xen-master-take-name-glyph", children: "NAME" }),
                      u.jsx("span", { className: "xen-master-take-name-colon", children: ":" })
                    ]
                  }),
                  /* NAME-CLEAR-01: the field holds exactly what was typed (it may be empty); only the file name falls back to "xensonar-take" (shown as the placeholder). */
                  u.jsx("input", {
                    value: n.filenameBase ?? "",
                    onChange: (B) => s((O) => ({ ...O, filenameBase: B.target.value })),
                    className: "xen-master-take-input",
                    placeholder: "xensonar-take",
                    "aria-label": "Take name"
                  })
                ]
              }),
              u.jsxs("div", {
                className: "xen-rec-field xen-master-take-drums",
                role: "group",
                "aria-label": "Drums in Take",
                children: [
                  u.jsx("span", {
                    className: "xen-rec-field-label xen-master-take-drums-label",
                    children: "Drums in Take"
                  }),
                  u.jsxs("div", {
                    className: "xen-seg is-split",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        onClick: () => t("with_drums"),
                        disabled: n.isRecording,
                        "aria-pressed": e === "with_drums",
                        className: "xen-seg-opt" + (e === "with_drums" ? " is-on" : ""),
                        children: "with"
                      }),
                      u.jsx("button", {
                        type: "button",
                        onClick: () => t("without_drums"),
                        disabled: n.isRecording,
                        "aria-pressed": e === "without_drums",
                        className: "xen-seg-opt" + (e === "without_drums" ? " is-on" : ""),
                        children: "without"
                      })
                    ]
                  })
                ]
              }),
              longArchiveList?.length > 0 &&
                u.jsxs("label", {
                  className: "xen-mrec-archives-row",
                  children: [
                    u.jsx("span", {
                      className: "xen-rec-field-label",
                      children: "Browser archives"
                    }),
                    u.jsx("select", {
                      disabled: n.isRecording,
                      value: n.longSessionTake ? n.longTakeId || "" : "",
                      onChange: (ev) => selectLongArchive(ev.target.value),
                      className: "xen-mrec-select xen-mrec-archive-select",
                      children: [
                        u.jsx("option", { value: "", children: "Choose saved session…" }),
                        ...longArchiveList.map((meta) =>
                          u.jsx(
                            "option",
                            {
                              value: meta.id,
                              children:
                                new Date(meta.createdAt).toLocaleString() +
                                " · " +
                                Math.round(meta.frames / meta.sampleRate / 60) +
                                " min · " +
                                meta.status
                            },
                            meta.id
                          )
                        )
                      ]
                    })
                  ]
                })
            ]
          }),
          u.jsx(__XenStemRecorderControls, { masterRecording: n.isRecording, name: n.filenameBase })
        ]
      }),

      // Band 3: Unified Take Workspace (Status & Archive -> Playback & Timeline -> Export & Send)
      u.jsxs("div", {
        className: "xen-rec-card xen-mrec-workspace",
        children: [
          // Workspace Header: Take status & disk archive actions
          u.jsxs("div", {
            className: "xen-mrec-ws-head",
            children: [
              u.jsxs("div", {
                className: "xen-mrec-ws-status",
                children: [
                  u.jsx("div", {
                    className: "xen-mrec-ws-summary tabular-nums",
                    children: n.hasTake
                      ? `Take: ${o(n.durationMs)} · Markers: ${l.length}`
                      : n.isRecording
                        ? `Recording: ${o(n.durationMs)} / ${o(c)}`
                        : "No take yet"
                  }),
                  u.jsx("div", {
                    className: `xen-mrec-ws-msg ${n.exportStatus === "error" ? "is-error" : n.exportStatus === "ready" ? "is-ready" : ""}`,
                    children: n.exportMessage || "Recorder ready."
                  })
                ]
              }),
              n.hasTake &&
                n.longSessionTake &&
                u.jsxs("div", {
                  className: "xen-mrec-archive-bar",
                  children: [
                    u.jsx("span", {
                      className: "xen-mrec-archive-meta",
                      children:
                        "Lossless disk archive · full-length gapless stream · continuous WAV/FLAC"
                    }),
                    u.jsx("button", {
                      type: "button",
                      onClick: downloadLongSessionMarkers,
                      className: "xen-mrec-btn is-sm is-mint",
                      title: "Download all markers and session metadata as JSON",
                      children: "⤓ Markers JSON"
                    }),
                    u.jsx("button", {
                      type: "button",
                      onClick: deleteLongSessionTake,
                      className: "xen-mrec-btn is-sm is-danger",
                      title: "Permanently delete this archived session from browser storage",
                      children: "Delete archive…"
                    })
                  ]
                })
            ]
          }),

          // Workspace Body: Player + Stereo Timeline + Active Selection + Kept Crops
          showTakeEditor &&
            u.jsxs("div", {
              className: "xen-mrec-ws-body",
              children: [
                n.longSessionTake
                  ? u.jsxs("div", {
                      className: "xen-mrec-stream-player",
                      "data-xen-long-stream-player": "true",
                      role: "region",
                      "aria-label": "Full-length disk archive playback",
                      children: [
                        u.jsx("button", {
                          type: "button",
                          "data-xen-long-stream-play": "true",
                          onClick: () => {
                            if (longStreamPlayer?.playing) {
                              stopCropLoop?.();
                            } else {
                              longStreamPlayer?.togglePlay?.();
                            }
                          },
                          className: `xen-mrec-stream-play ${longStreamPlayer?.playing ? "is-playing" : ""}`,
                          title: longStreamPlayer?.playing
                            ? "Pause streaming playback"
                            : "Play full-length recording seamlessly from disk archive",
                          children: longStreamPlayer?.playing ? "⏸ Pause" : "▶ Play"
                        }),
                        u.jsxs("span", {
                          className: "xen-mrec-stream-time tabular-nums",
                          children: [
                            o(streamPlayheadMs),
                            " / ",
                            o(streamDurationMs),
                            longStreamPlayer?.buffering
                              ? " · Loading…"
                              : cropLooping
                                ? " · Loop"
                                : ""
                          ]
                        }),
                        u.jsx("input", {
                          type: "range",
                          min: 0,
                          max: streamDurationMs,
                          step: 100,
                          value: streamPlayheadMs,
                          "aria-label": "Seek position across full recording",
                          onChange: (ev) => seekTake?.(Number(ev.target.value)),
                          className: "xen-mrec-stream-scrub"
                        }),
                        u.jsxs("div", {
                          className: "xen-mrec-stream-vol",
                          children: [
                            u.jsx("button", {
                              type: "button",
                              onClick: () => longStreamPlayer?.toggleMute?.(),
                              className: "xen-mrec-btn is-xs",
                              title: longStreamPlayer?.muted ? "Unmute playback" : "Mute playback",
                              "aria-pressed": !!longStreamPlayer?.muted,
                              children: longStreamPlayer?.muted ? "Muted" : "Vol"
                            }),
                            u.jsx("input", {
                              type: "range",
                              min: 0,
                              max: 1,
                              step: 0.02,
                              value: longStreamPlayer?.muted ? 0 : (longStreamPlayer?.volume ?? 1),
                              "aria-label": "Playback volume",
                              onChange: (ev) =>
                                longStreamPlayer?.setVolume?.(parseFloat(ev.target.value)),
                              className: "xen-mrec-stream-vol-slider"
                            })
                          ]
                        })
                      ]
                    })
                  : u.jsx("audio", {
                      ref: y,
                      src: g,
                      controls: !0,
                      onEnded: n.longSessionTake ? () => onLongPreviewEnded?.() : void 0,
                      className: "xen-mrec-audio"
                    }),

                u.jsx(__XenMasterTakeTimeline, {
                  durationMs: n.durationMs,
                  waveform: M,
                  stereoPeaks: recordingStereoPeaks,
                  getRecordedBuffer,
                  markers: l,
                  playheadMs: w,
                  crop: b,
                  cropDraft: v,
                  setCrop: setRecordingCrop,
                  setCropDraft: setRecordingCropDraft,
                  savedCrops,
                  snapMode,
                  setSnapMode,
                  gridBpm,
                  setGridBpm,
                  countsPerBar,
                  setCountsPerBar,
                  gridOriginSec,
                  analyzingGrid,
                  analyzeTakeGrid,
                  takeAnalysis,
                  addSongPartsAsCrops,
                  seekTake,
                  auditionRange,
                  cropLooping,
                  stopCropLoop,
                  formatDuration: o,
                  focusRequest
                }),

                // Active Green Selection Row
                u.jsxs("div", {
                  className: "xen-mrec-sel-row",
                  children: [
                    hasGreen
                      ? u.jsxs("div", {
                          className: "xen-mrec-sel-info",
                          children: [
                            u.jsxs("label", {
                              className: "xen-mrec-check is-mint",
                              title:
                                "Check to export or send the active green selection (uncheck to target the full take without removing the selection)",
                              children: [
                                u.jsx("input", {
                                  type: "checkbox",
                                  checked: useGreenCrop && checkedSaved.length === 0,
                                  disabled: checkedSaved.length > 0,
                                  onChange: (ev) => setUseGreenCrop(ev.target.checked)
                                }),
                                u.jsx("span", {
                                  className: "font-medium",
                                  children: "Green selection"
                                })
                              ]
                            }),
                            u.jsx("span", {
                              className: "xen-mrec-sel-range tabular-nums",
                              children: `${o(b.startMs)} – ${o(b.endMs)} (${o(b.endMs - b.startMs)})`
                            }),
                            hasRhythmicAnalysis &&
                              u.jsx("span", {
                                className: "xen-mrec-sel-musical tabular-nums",
                                children: formatMusicalSpan(b)
                              })
                          ]
                        })
                      : u.jsx("div", {
                          className: "xen-mrec-sel-hint",
                          children: hasRhythmicAnalysis
                            ? "Drag on the stereo waveform or click a song part above to crop. Single click seeks without clearing."
                            : "Drag on the stereo waveform for a free crop, or click Analyze Audio & Parts to unlock Bar/Beat Snap and Song Parts."
                        }),
                    hasGreen &&
                      u.jsxs("div", {
                        className: "xen-mrec-sel-actions",
                        children: [
                          u.jsx("button", {
                            type: "button",
                            onClick: () => microCorrectCrop?.(b),
                            title:
                              "Wave-Editor micro-correction: snap crop edges cleanly to sample-accurate zero-crossing attacks",
                            className: "xen-mrec-btn is-sm is-cyan",
                            children: "Fit Attacks"
                          }),
                          u.jsx("button", {
                            type: "button",
                            onClick: () => addSavedCrop?.(b),
                            title: "Save this green selection into the checkable crop list below",
                            className: "xen-mrec-btn is-sm is-mint",
                            children: "+ Keep Crop"
                          }),
                          u.jsx("button", {
                            type: "button",
                            onClick: () => {
                              stopCropLoop?.();
                              setRecordingCrop?.(null);
                              setRecordingCropDraft?.(null);
                            },
                            title: "Clear the active green selection",
                            className: "xen-mrec-btn is-sm",
                            children: "× Clear"
                          })
                        ]
                      })
                  ]
                }),

                // Saved Crops Checklist (multi-crop checkbox workflow)
                savedCrops.length > 0 &&
                  u.jsxs("div", {
                    className: "xen-mrec-crops-list",
                    "data-xen-saved-crops": "true",
                    children: [
                      u.jsxs("div", {
                        className: "xen-mrec-crops-head",
                        children: [
                          u.jsx("span", {
                            className: "xen-mrec-crops-title tabular-nums",
                            children: `Kept Crops (${checkedSaved.length} / ${savedCrops.length} checked for Download / Send)`
                          }),
                          u.jsxs("div", {
                            className: "xen-mrec-crops-bulk",
                            children: [
                              u.jsx("button", {
                                type: "button",
                                onClick: () => toggleAllSaved(true),
                                className: "xen-mrec-btn is-xs",
                                children: "Check all"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => toggleAllSaved(false),
                                className: "xen-mrec-btn is-xs",
                                children: "Uncheck all"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => clearSavedCrops?.(),
                                className: "xen-mrec-btn is-xs is-danger",
                                children: "Clear list"
                              })
                            ]
                          })
                        ]
                      }),
                      savedCrops.map((item) =>
                        u.jsxs(
                          "div",
                          {
                            className: `xen-mrec-crop-row ${item.checked ? "is-checked" : ""}`,
                            children: [
                              u.jsx("input", {
                                type: "checkbox",
                                checked: !!item.checked,
                                "aria-label": `Select ${item.label}`,
                                onChange: () => toggleSavedCrop?.(item.id)
                              }),
                              u.jsx("input", {
                                type: "text",
                                value: item.label,
                                "aria-label": "Crop label",
                                placeholder: "Crop name",
                                onChange: (ev) => renameSavedCrop?.(item.id, ev.target.value),
                                className: "xen-mrec-crop-name"
                              }),
                              u.jsx("span", {
                                className: "xen-mrec-sel-range tabular-nums",
                                children: `${o(item.startMs)} – ${o(item.endMs)} (${o(item.endMs - item.startMs)})`
                              }),
                              hasRhythmicAnalysis &&
                                u.jsx("span", {
                                  className: "xen-mrec-sel-musical tabular-nums",
                                  children: formatMusicalSpan(item)
                                }),
                              u.jsxs("div", {
                                className: "xen-mrec-crop-actions",
                                children: [
                                  u.jsx("button", {
                                    type: "button",
                                    onClick: () => {
                                      setRecordingCrop?.({
                                        startMs: item.startMs,
                                        endMs: item.endMs
                                      });
                                      setFocusRequest({
                                        startMs: item.startMs,
                                        endMs: item.endMs,
                                        seq: Date.now()
                                      });
                                    },
                                    title: "Load this crop into the green mask and zoom to it",
                                    className: "xen-mrec-btn is-xs",
                                    children: "Focus"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    onClick: () =>
                                      auditionRange?.(
                                        { startMs: item.startMs, endMs: item.endMs },
                                        true
                                      ),
                                    title: "Loop preview this crop",
                                    className: "xen-mrec-btn is-xs is-mint",
                                    children: "▶"
                                  }),
                                  u.jsx("button", {
                                    type: "button",
                                    onClick: () => removeSavedCrop?.(item.id),
                                    title: "Remove crop from list",
                                    className: "xen-mrec-btn is-xs is-danger-hover",
                                    children: "×"
                                  })
                                ]
                              })
                            ]
                          },
                          item.id
                        )
                      )
                    ]
                  }),

                u.jsx("div", {
                  className: "xen-mrec-legend",
                  children:
                    "Stereo L (cyan) / R (violet) · green lines = markers (F9 / logo); blue = exported marker. Hold Alt while dragging to bypass Snap."
                })
              ]
            }),

          // Workspace Footer: Clean 2-group Export & Send bar
          u.jsxs("div", {
            className: "xen-mrec-export-bar",
            children: [
              u.jsxs("div", {
                className: "xen-mrec-export-group",
                children: [
                  u.jsxs("div", {
                    className: "xen-mrec-target-readout",
                    title: "Checked items that will be downloaded or sent",
                    children: [
                      u.jsx("span", { className: "xen-mrec-target-label", children: "Target" }),
                      u.jsx("span", {
                        className: `xen-mrec-target-val tabular-nums ${checkedSaved.length > 0 || (hasGreen && useGreenCrop) ? "is-crop" : "is-full"}`,
                        children: n.hasTake ? targetSummary : "—"
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "xen-seg is-split xen-mrec-format-seg",
                    role: "group",
                    "aria-label": "Export format",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        onClick: () => setFormat("wav"),
                        disabled: busy,
                        "aria-pressed": format === "wav",
                        className: "xen-seg-opt" + (format === "wav" ? " is-on" : ""),
                        children: "WAV"
                      }),
                      u.jsx("button", {
                        type: "button",
                        onClick: () => setFormat("flac24"),
                        disabled: busy,
                        "aria-pressed": format === "flac24",
                        className: "xen-seg-opt" + (format === "flac24" ? " is-on" : ""),
                        children: "FLAC 24",
                        title:
                          "Lossless FLAC of quantized 24-bit integer PCM; Float32 WAV preserves exact original"
                      }),
                      u.jsx("button", {
                        type: "button",
                        onClick: () => setFormat("flac16"),
                        disabled: busy,
                        "aria-pressed": format === "flac16",
                        className: "xen-seg-opt" + (format === "flac16" ? " is-on" : ""),
                        children: "FLAC 16",
                        title:
                          "16-bit lossless integer PCM; the Float32-to-integer conversion is not bit-identical"
                      })
                    ]
                  }),
                  format.startsWith("flac") &&
                    !n.longSessionTake &&
                    u.jsxs("label", {
                      className: "xen-mrec-check",
                      title:
                        "Add audible synchronization signals at recording markers for diagnostic analysis. Normal exports keep this off.",
                      children: [
                        u.jsx("input", {
                          type: "checkbox",
                          checked: syncTones,
                          disabled: busy,
                          onChange: (event) => setSyncTones(event.target.checked)
                        }),
                        "Sync tones"
                      ]
                    }),
                  u.jsx("button", {
                    type: "button",
                    onClick: handleDownload,
                    disabled: !canDownload,
                    className: "xen-mrec-btn is-primary",
                    title: `Download ${targetSummary} as ${format === "wav" ? "WAV" : format === "flac24" ? "FLAC 24" : "FLAC 16"}`,
                    children: "⤓ Download"
                  })
                ]
              }),
              u.jsxs("div", {
                className: "xen-mrec-send-group",
                role: "group",
                "aria-label": "Send the take to another room",
                children: [
                  u.jsx("button", {
                    type: "button",
                    "data-xen-send-wave-editor": "true",
                    onClick: () => handleSend("editor"),
                    disabled: !canSend,
                    className: "xen-mrec-btn is-amber",
                    title: isLongFullOnly
                      ? "Select or check a crop (up to 120 s) to send from a disk archive"
                      : `Send ${checkedSaved.length > 1 ? "the first checked crop" : targetSummary} to the Wave Editor`,
                    children: "Send to Wave Editor"
                  }),
                  u.jsx("button", {
                    type: "button",
                    "data-xen-send-multitrack": "true",
                    onClick: () => handleSend("multitrack"),
                    disabled: !canSend,
                    className: "xen-mrec-btn is-amber",
                    title: isLongFullOnly
                      ? "Select or check a crop (up to 120 s) to send from a disk archive"
                      : `Send ${targetSummary} to Multitrack as new track(s) (lossless Float32, live tempo)`,
                    children: "Send to Multitrack"
                  }),
                  u.jsx("button", {
                    type: "button",
                    "data-xen-send-material-track": "true",
                    onClick: () => handleSend("material"),
                    disabled: !canSend,
                    className: "xen-mrec-btn is-mint",
                    title: isLongFullOnly
                      ? "Select or check a crop (up to 120 s) to send from a disk archive"
                      : `Add ${targetSummary} directly to the Material Track with current BPM and counts per bar`,
                    children: "Send to Material Track"
                  })
                ]
              })
            ]
          })
        ]
      })
    ]
  });
}
const mI = "xensonar:resonance-control-perf-monitor",
  pI = "xensonar:resonance-transient-runtime-monitor";
function Eie(e) {
  typeof window > "u" || window.dispatchEvent(new CustomEvent(mI, { detail: e }));
}
function Fie(e) {
  typeof window > "u" || window.dispatchEvent(new CustomEvent(pI, { detail: e }));
}
function Tie({ initialControlPerfMonitor: e, initialTransientRuntimeMonitor: t }) {
  const [n, r] = P.useState(e),
    [a, o] = P.useState(t);
  return (
    P.useEffect(() => {
      const i = (l) => {
          r(l.detail);
        },
        s = (l) => {
          o(l.detail);
        };
      return (
        window.addEventListener(mI, i),
        window.addEventListener(pI, s),
        () => {
          (window.removeEventListener(mI, i), window.removeEventListener(pI, s));
        }
      );
    }, []),
    u.jsxs(u.Fragment, {
      children: [
        u.jsxs("div", {
          className:
            "rounded border border-neutral-800 bg-neutral-950/40 px-2 py-2 text-[11px] text-neutral-500",
          children: [
            "Control Load ",
            u.jsxs("span", {
              className: "text-neutral-300",
              children: [(n.workRatio * 100).toFixed(0), "%"]
            }),
            " · ",
            n.taskRuns,
            " Ticks/Window · ",
            n.avgWorkMs.toFixed(2),
            "ms work/frame"
          ]
        }),
        u.jsxs("div", {
          className:
            "rounded border border-neutral-800 bg-neutral-950/40 px-2 py-2 text-[11px] text-neutral-500",
          children: [
            "Transients",
            u.jsxs("span", {
              className: "text-neutral-300",
              children: [a.activeVoices, "/", a.hardLimit]
            }),
            " · Load ",
            u.jsxs("span", {
              className: "text-neutral-300",
              children: [(a.load * 100).toFixed(0), "%"]
            }),
            " · Drop ",
            u.jsx("span", { className: "text-neutral-300", children: a.droppedVoices }),
            " · Send-Trims ",
            u.jsx("span", { className: "text-neutral-300", children: a.gatedSends })
          ]
        })
      ]
    })
  );
}
function Lie({
  collectiveMemoryEnabled: e,
  setCollectiveMemoryEnabled: t,
  collectiveMemoryWindow: n,
  setCollectiveMemoryWindow: r,
  collectiveMemoryUi: a,
  updateCollectiveMemoryUi: o,
  collectiveMemoryMonitor: i,
  formatHzCompact: s,
  psychedelicSpiralEnabled: l,
  setPsychedelicSpiralEnabled: c,
  psychedelicSpiralUi: d,
  setPsychedelicSpiralUi: p,
  psychedelicSpiralFollow: f,
  setPsychedelicSpiralFollow: b,
  updatePsychedelicSpiralSource: g,
  psychedelicSpiralMonitor: y,
  enterHoldPsyFxEnabled: x,
  setEnterHoldPsyFxEnabled: A,
  enterHoldPsyFxUi: M,
  setEnterHoldPsyFxUi: v,
  schwarmEnabled: w,
  setSchwarmEnabled: R,
  schwarmUi: k,
  setSchwarmUi: I,
  schwarmMaterialOptions: E,
  controlPerfMonitor: F,
  transientRuntimeMonitor: L,
  updateSchwarmSource: B,
  schwarmMonitor: O,
  liveMasteringEnabled: T,
  setLiveMasteringEnabled: _,
  liveMasteringStrength: G,
  setLiveMasteringStrength: j,
  liveMasteringGlue: N,
  setLiveMasteringGlue: W,
  liveMasteringAir: V,
  setLiveMasteringAir: U,
  liveMasterMonitor: H
}) {
  const [rackOpen, setRackOpen] = P.useState(false);
  const enabledCount = [e, l, x, w, T].filter(Boolean).length;
  return u.jsxs("section", {
    className: "xen-effects-rack",
    "aria-label": "Parallel effects",
    children: [
      u.jsxs("button", {
        type: "button",
        className: "xen-effects-rack-toggle",
        onClick: () => setRackOpen((open) => !open),
        "aria-expanded": rackOpen,
        "aria-controls": "xen-effects-rack-content",
        children: [
          u.jsxs("span", {
            className: "xen-effects-rack-label",
            children: [
              u.jsx("span", { className: "xen-effects-rack-icon", children: "◈" }),
              u.jsxs("span", {
                children: [
                  u.jsx("strong", { children: "Effects" }),
                  u.jsx("small", {
                    children: "Collective Memory · Spiral · Enter Hold · Swarm · Live Mastering"
                  })
                ]
              })
            ]
          }),
          u.jsxs("span", {
            className: "xen-effects-rack-state",
            children: [
              u.jsxs("span", {
                className: "xen-effects-active-badge",
                children: [enabledCount, " / 5 active"]
              }),
              u.jsx("span", { className: "xen-effects-chevron", children: rackOpen ? "▴" : "▾" })
            ]
          })
        ]
      }),
      rackOpen &&
        u.jsx("div", {
          id: "xen-effects-rack-content",
          className: "xen-effects-rack-content",
          children: u.jsxs("div", {
            className: "grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3",
            children: [
              u.jsxs("div", {
                className:
                  "xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",
                children: [
                  u.jsx("h3", {
                    className:
                      "text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",
                    children: "Collective Memory · Harmonic"
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 gap-2 items-end",
                    children: [
                      u.jsxs("label", {
                        className:
                          "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
                        children: [
                          u.jsx("input", {
                            type: "checkbox",
                            checked: e,
                            onChange: (q) => t(q.target.checked)
                          }),
                          "Effect Device Enabled"
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Memory Window:", n.toFixed(1), "s"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "2",
                            max: "16",
                            step: "0.5",
                            value: n,
                            onChange: (q) => r(parseFloat(q.target.value)),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "grid grid-cols-2 md:grid-cols-4 gap-2",
                    children: [
                      ["drone", "Drone"],
                      ["particles", "Particles"],
                      ["waves", "Wave Starter"],
                      ["myzel", "Mycelium"]
                    ].map(([q, K]) => {
                      const Y = a[q];
                      return u.jsxs(
                        "div",
                        {
                          className:
                            "border border-neutral-800 bg-neutral-950/50 p-2 flex flex-col gap-2",
                          children: [
                            u.jsxs("label", {
                              className:
                                "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
                              children: [
                                u.jsx("input", {
                                  type: "checkbox",
                                  checked: Y.enabled,
                                  onChange: (J) => o(q, { enabled: J.target.checked })
                                }),
                                K
                              ]
                            }),
                            u.jsxs("div", {
                              children: [
                                u.jsxs("label", {
                                  className: "block text-[11px] text-neutral-500 mb-1",
                                  children: ["Send ", (Y.send * 100).toFixed(0), "%"]
                                }),
                                u.jsx(__XenRange, {
                                  type: "range",
                                  min: "0",
                                  max: "1.2",
                                  step: "0.01",
                                  value: Y.send,
                                  onChange: (J) => o(q, { send: parseFloat(J.target.value) }),
                                  className: "w-full cursor-pointer"
                                })
                              ]
                            }),
                            u.jsxs("div", {
                              children: [
                                u.jsxs("label", {
                                  className: "block text-[11px] text-neutral-500 mb-1",
                                  children: ["Wet ", (Y.wet * 100).toFixed(0), "%"]
                                }),
                                u.jsx(__XenRange, {
                                  type: "range",
                                  min: "0",
                                  max: "1",
                                  step: "0.01",
                                  value: Y.wet,
                                  onChange: (J) => o(q, { wet: parseFloat(J.target.value) }),
                                  className: "w-full cursor-pointer"
                                })
                              ]
                            })
                          ]
                        },
                        q
                      );
                    })
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-neutral-500",
                    children: [
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Energy ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [((i?.energy ?? 0) * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Brightness",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [((i?.brightness ?? 0) * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Root ",
                          u.jsx("span", {
                            className: "text-neutral-300",
                            children: i ? s(i.harmonicRootHz) : "—"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Tension",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [((i?.intervalTension ?? 0) * 100).toFixed(0), "%"]
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "text-xs text-neutral-500",
                    children:
                      "The device listens to the full mix, builds a harmonic memory over several seconds, and feeds Drone, Particles, Wave Starter and Mycelium back into the music bus as separate sends. Larger windows = slower memory; smaller windows = more reactive."
                  })
                ]
              }),
              u.jsxs("div", {
                className:
                  "xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",
                children: [
                  u.jsx("h3", {
                    className:
                      "text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",
                    children: "Psychedelic Spiral · Parallel Device"
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 gap-2 items-end",
                    children: [
                      u.jsxs("label", {
                        className:
                          "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
                        children: [
                          u.jsx("input", {
                            type: "checkbox",
                            checked: l,
                            onChange: (q) => c(q.target.checked)
                          }),
                          "Spiral Device Enabled"
                        ]
                      }),
                      u.jsx("div", {
                        className: "text-[11px] text-neutral-500",
                        children:
                          "Integrated carefully: not as a master effect, but as a coherent parallel space on the Space bus. Keyboard and grid controls remain untouched."
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 md:grid-cols-4 gap-2",
                    children: [
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Drive ", (d.drive * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: d.drive,
                            onChange: (q) =>
                              p((K) => ({ ...K, drive: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Color ", (d.color * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: d.color,
                            onChange: (q) =>
                              p((K) => ({ ...K, color: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Motion ", (d.motion * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: d.motion,
                            onChange: (q) =>
                              p((K) => ({ ...K, motion: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Feedback ", (d.feedback * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: d.feedback,
                            onChange: (q) =>
                              p((K) => ({ ...K, feedback: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 md:grid-cols-4 gap-2",
                    children: [
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Bloom ", (d.bloom * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: d.bloom,
                            onChange: (q) =>
                              p((K) => ({ ...K, bloom: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Mix ", (d.mix * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0.4",
                            max: "1",
                            step: "0.01",
                            value: d.mix,
                            onChange: (q) => p((K) => ({ ...K, mix: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Width ", (d.stereoWidth * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: d.stereoWidth,
                            onChange: (q) =>
                              p((K) => ({ ...K, stereoWidth: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Follow ", (f * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: f,
                            onChange: (q) => b(parseFloat(q.target.value)),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "grid grid-cols-2 md:grid-cols-4 gap-2",
                    children: [
                      ["drone", "Drone"],
                      ["particles", "Particles"],
                      ["waves", "Wave Starter"],
                      ["myzel", "Mycelium"]
                    ].map(([q, K]) => {
                      const Y = d[q];
                      return u.jsxs(
                        "div",
                        {
                          className:
                            "border border-neutral-800 bg-neutral-950/50 p-2 flex flex-col gap-2",
                          children: [
                            u.jsxs("label", {
                              className:
                                "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
                              children: [
                                u.jsx("input", {
                                  type: "checkbox",
                                  checked: Y.enabled,
                                  onChange: (J) => g(q, { enabled: J.target.checked })
                                }),
                                K
                              ]
                            }),
                            u.jsxs("div", {
                              children: [
                                u.jsxs("label", {
                                  className: "block text-[11px] text-neutral-500 mb-1",
                                  children: ["Send ", (Y.send * 100).toFixed(0), "%"]
                                }),
                                u.jsx(__XenRange, {
                                  type: "range",
                                  min: "0",
                                  max: "1",
                                  step: "0.01",
                                  value: Y.send,
                                  onChange: (J) => g(q, { send: parseFloat(J.target.value) }),
                                  className: "w-full cursor-pointer"
                                })
                              ]
                            })
                          ]
                        },
                        q
                      );
                    })
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-neutral-500",
                    children: [
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Drive ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [(y.drive * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Motion ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [(y.motion * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Bloom ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [(y.bloom * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Width ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [(y.width * 100).toFixed(0), "%"]
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "text-xs text-neutral-500",
                    children:
                      "The Spiral device sits as a modular parallel stage on the Space bus. Depending on send levels, it collects Drone, Particles, Wave Starter and Mycelium and therefore remains coherent with Room III instead of coloring everything with the same global master wash."
                  })
                ]
              }),
              u.jsxs("div", {
                className:
                  "xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",
                children: [
                  u.jsx("h3", {
                    className:
                      "text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",
                    children: "Enter Hold · Psy Pulse Phaser"
                  }),
                  u.jsxs("div", {
                    className: "flex items-center justify-between gap-3",
                    children: [
                      u.jsxs("label", {
                        className:
                          "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
                        children: [
                          u.jsx("input", {
                            type: "checkbox",
                            checked: x,
                            onChange: (q) => A(q.target.checked)
                          }),
                          "Device Enabled"
                        ]
                      }),
                      u.jsxs("div", {
                        className: "text-xs text-neutral-500",
                        children: [
                          "only applies while",
                          u.jsx("span", { className: "text-neutral-300", children: "Enter" }),
                          " is held"
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-1 md:grid-cols-3 gap-3",
                    children: [
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Depth ", (M.depth * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: M.depth,
                            onChange: (q) =>
                              v((K) => ({ ...K, depth: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Color ", (M.color * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: M.color,
                            onChange: (q) =>
                              v((K) => ({ ...K, color: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Flicker ", (M.flicker * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: M.flicker,
                            onChange: (q) =>
                              v((K) => ({ ...K, flicker: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Mix ", (M.mix * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: M.mix,
                            onChange: (q) => v((K) => ({ ...K, mix: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Bass Motion ", (M.bassMotion * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: M.bassMotion,
                            onChange: (q) =>
                              v((K) => ({ ...K, bassMotion: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Output ", (M.outputGain * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0.3",
                            max: "1.4",
                            step: "0.01",
                            value: M.outputGain,
                            onChange: (q) =>
                              v((K) => ({ ...K, outputGain: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-1 md:grid-cols-2 gap-3",
                    children: [
                      u.jsxs("div", {
                        className: "rounded border border-neutral-800 bg-neutral-950/50 p-3",
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Wave Send ", (M.waveSend * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: M.waveSend,
                            onChange: (q) =>
                              v((K) => ({ ...K, waveSend: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "rounded border border-neutral-800 bg-neutral-950/50 p-3",
                        children: [
                          u.jsxs("label", {
                            className:
                              "flex items-center gap-2 cursor-pointer text-sm text-neutral-300 mb-1",
                            children: [
                              u.jsx("input", {
                                type: "checkbox",
                                checked: M.bassLink,
                                onChange: (q) => v((K) => ({ ...K, bassLink: q.target.checked }))
                              }),
                              "Include Bass"
                            ]
                          }),
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Bass Send ", (M.bassSend * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: M.bassSend,
                            onChange: (q) =>
                              v((K) => ({ ...K, bassSend: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "text-xs text-neutral-500",
                    children:
                      "Enter remains the normal ring-wave trigger. While the key is held, Wave Starter receives a tempo-synced Psy Pulse Phaser; the bass can optionally join in with a darker, less hectic variant."
                  })
                ]
              }),
              u.jsxs("div", {
                className:
                  "xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",
                children: [
                  u.jsx("h3", {
                    className:
                      "text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",
                    children: "Swarm Interpreter · Particle Body Reader"
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 gap-2 items-end",
                    children: [
                      u.jsxs("label", {
                        className:
                          "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
                        children: [
                          u.jsx("input", {
                            type: "checkbox",
                            checked: w,
                            onChange: (q) => R(q.target.checked)
                          }),
                          "Swarm Interpreter Enabled"
                        ]
                      }),
                      u.jsx("div", {
                        className: "text-[11px] text-neutral-500",
                        children:
                          "Runs only when enabled sources actually have send level. Particle state is read; audio remains patchable as a modular parallel stage."
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-3 gap-2",
                    children: [
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Amount ", (k.amount * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: k.amount,
                            onChange: (q) =>
                              I((K) => ({ ...K, amount: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: [
                              "Interpretation ",
                              (k.interpretiveBias * 100).toFixed(0),
                              "%"
                            ]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: k.interpretiveBias,
                            onChange: (q) =>
                              I((K) => ({ ...K, interpretiveBias: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Sensitivity ", (k.sensitivity * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: k.sensitivity,
                            onChange: (q) =>
                              I((K) => ({ ...K, sensitivity: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-4 gap-2",
                    children: [
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Memory ", k.memorySeconds.toFixed(1), "s"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0.6",
                            max: "4",
                            step: "0.1",
                            value: k.memorySeconds,
                            onChange: (q) =>
                              I((K) => ({ ...K, memorySeconds: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Density ", (k.densityBias * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: k.densityBias,
                            title:
                              "How dense the swarm sounds: 50% = as measured, lower = sparse and thin, higher = dense, resonant and driven",
                            onChange: (q) =>
                              I((K) => ({ ...K, densityBias: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Weave ", (k.weave * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: k.weave,
                            onChange: (q) =>
                              I((K) => ({ ...K, weave: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Update ", Math.round(k.updateMs), "ms"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "80",
                            max: "260",
                            step: "10",
                            value: k.updateMs,
                            onChange: (q) =>
                              I((K) => ({ ...K, updateMs: parseFloat(q.target.value) })),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 gap-2 items-end",
                    children: [
                      u.jsxs("div", {
                        className: "grid grid-cols-2 gap-2",
                        children: [
                          u.jsxs("div", {
                            children: [
                              u.jsx("label", {
                                className: "block text-xs text-neutral-400 mb-1",
                                children: "Material"
                              }),
                              u.jsx("select", {
                                value: k.material,
                                onChange: (q) => I((K) => ({ ...K, material: q.target.value })),
                                className:
                                  "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                                children: E.map((q) =>
                                  u.jsx("option", { value: q.value, children: q.label }, q.value)
                                )
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            children: [
                              u.jsx("label", {
                                className: "block text-xs text-neutral-400 mb-1",
                                children: "Pitch diversity"
                              }),
                              u.jsxs("select", {
                                value: k.pitchEntropyMode ?? "chromatic12",
                                onChange: (q) =>
                                  I((K) => ({ ...K, pitchEntropyMode: q.target.value })),
                                className:
                                  "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                                children: [
                                  u.jsx("option", { value: "chromatic12", children: "Classic 12" }),
                                  u.jsx("option", { value: "microtonal", children: "Microtonal" })
                                ]
                              })
                            ]
                          })
                        ]
                      }),
                      u.jsx(Tie, {
                        initialControlPerfMonitor: F,
                        initialTransientRuntimeMonitor: L
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "rounded border border-neutral-800 bg-neutral-950/40 p-2",
                    children: [
                      u.jsx("div", {
                        className: "mb-2 text-[10px] uppercase tracking-widest text-neutral-500",
                        children: "Swarm Sources"
                      }),
                      u.jsx("div", {
                        className: "grid grid-cols-2 gap-2",
                        children: [
                          ["drone", "Drone"],
                          ["particles", "Particles"],
                          ["waves", "Wave Starter"],
                          ["myzel", "Mycelium"]
                        ].map(([q, K]) => {
                          const Y = k[q];
                          return u.jsxs(
                            "div",
                            {
                              className: "rounded border border-neutral-800 bg-neutral-950/50 p-2",
                              children: [
                                u.jsxs("label", {
                                  className:
                                    "mb-1 flex items-center gap-2 text-xs text-neutral-300",
                                  children: [
                                    u.jsx("input", {
                                      type: "checkbox",
                                      checked: Y.enabled,
                                      onChange: (J) => B(q, { enabled: J.target.checked })
                                    }),
                                    u.jsx("span", { children: K }),
                                    u.jsxs("span", {
                                      className: "ml-auto text-[10px] text-neutral-500",
                                      children: [(Y.send * 100).toFixed(0), "%"]
                                    })
                                  ]
                                }),
                                u.jsx(__XenRange, {
                                  type: "range",
                                  min: "0",
                                  max: "1",
                                  step: "0.01",
                                  value: Y.send,
                                  onChange: (J) => B(q, { send: parseFloat(J.target.value) }),
                                  className: "w-full cursor-pointer"
                                })
                              ]
                            },
                            q
                          );
                        })
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-neutral-500",
                    children: [
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Cohesion",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [((O?.descriptors.cohesion ?? 0) * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Turbulence ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [((O?.descriptors.turbulence ?? 0) * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Crystal ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [
                              ((O?.descriptors.crystallization ?? 0) * 100).toFixed(0),
                              "%"
                            ]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Pressure ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [((O?.descriptors.pressure ?? 0) * 100).toFixed(0), "%"]
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "text-xs text-neutral-500",
                    children:
                      "The Swarm Interpreter reads agent and particle states, not just the audio signal. This keeps the interpretation coupled to movement, density and recurrence. It can also be disabled as its own parallel stage and restrained through the update interval."
                  })
                ]
              }),
              u.jsxs("div", {
                className:
                  "xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",
                children: [
                  u.jsx("h3", {
                    className:
                      "text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",
                    children: "Live Mastering · Bus Glue"
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 gap-2 items-end",
                    children: [
                      u.jsxs("label", {
                        className:
                          "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
                        children: [
                          u.jsx("input", {
                            type: "checkbox",
                            checked: T,
                            onChange: (q) => _(q.target.checked)
                          }),
                          "Live Mastering Enabled"
                        ]
                      }),
                      u.jsx("div", {
                        className: "text-[11px] text-neutral-500",
                        children:
                          "Adopted carefully: the bus concept is useful, but here it is a conservative insert between submix buses and the output stage so routing and keyboard control remain stable."
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-3 gap-2",
                    children: [
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Balance ", (G * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: G,
                            onChange: (q) => j(parseFloat(q.target.value)),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Glue ", (N * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: N,
                            onChange: (q) => W(parseFloat(q.target.value)),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400 mb-1",
                            children: ["Air ", (V * 100).toFixed(0), "%"]
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: V,
                            onChange: (q) => U(parseFloat(q.target.value)),
                            className: "w-full cursor-pointer"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "grid grid-cols-2 md:grid-cols-5 gap-2 text-[11px] text-neutral-500",
                    children: [
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Main ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [(H.main * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Drone ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [(H.drone * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Rhythm ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [(H.rhythm * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Space ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [(H.space * 100).toFixed(0), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "border border-neutral-800 bg-neutral-950/40 px-2 py-1",
                        children: [
                          "Trim ",
                          u.jsxs("span", {
                            className: "text-neutral-300",
                            children: [(H.trim * 100).toFixed(0), "%"]
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "text-xs text-neutral-500",
                    children:
                      "Drone, Rhythm and Space run through separate submix paths, are gently balanced there, and only then feed the clip/limiter stage. Drums remain separate for stem recording; keyboard and window controls are untouched."
                  })
                ]
              })
            ]
          })
        })
    ]
  });
}
const Z6 = [16, 24, 27, 32, 64],
  sT = 24;
Array.from({ length: sT }, () => 1);
/** @returns {import('../../ts/live/holdGesture').HoldGestures} */
function Bie() {
  return {
    gestures: { wellenstart: {}, klaviatur: {} },
    immediateHitCount: 0,
    loopPulseCount: 0,
    repeatAbsorbedCount: 0,
    releaseCount: 0,
    skippedCatchupCount: 0,
    patternMutedPulseCount: 0
  };
}
function eG(/** @type {number} */ e) {
  return Z6.includes(e);
}
function M4(/** @type {number} */ e, /** @type {number} */ t, n = sT) {
  const r = Number.isFinite(e) ? Math.round(e) : n;
  if (eG(r)) return r;
  const a = Number.isFinite(t) ? Math.round(t) : r;
  return Math.max(1, Math.min(256, a));
}
function l0(e, /** @type {number} */ t) {
  const n = Math.max(1, Math.min(256, Math.round(t))),
    r = Array.isArray(e) ? e : [];
  return Array.from({ length: n }, (a, o) => (r[o] === 0 ? 0 : 1));
}
function tG(/** @type {number[] | undefined} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = l0(e, t);
  if (r.length <= 0) return !0;
  const a = ((Math.round(n) % r.length) + r.length) % r.length;
  return r[a] !== 0;
}
function nG(e) {
  const t = Math.max(30, Math.min(320, Number.isFinite(e.bpm) ? e.bpm : 108)),
    n = Math.max(1, Math.min(256, Math.round(e.segmentsPerBar)));
  return (
    (24e4 *
      Math.max(
        0.125,
        Math.min(16, Number.isFinite(e.referenceBars ?? NaN) ? Number(e.referenceBars) : 1)
      )) /
    t /
    n
  );
}
const /** @param {string} e */ lT = e => e.trim() || "unknown-hold-key",
  /** @param {boolean | undefined} e @param {boolean} [t] */
  Ux = (e, t) => (e || t ? "sustain-extend" : "normal"),
  /** @param {boolean | undefined} e @param {boolean} [t] */
  Kx = (e, t) => (e || t ? "apostrophe-safe-extend" : "none");
function rG(/** @type {Xen.HoldGesture} */ e, /** @type {boolean} */ t, /** @type {number} */ n) {
  t &&
    ((e.sustainExtendLatched = !0),
    e.sustainExtendSinceMs === null && (e.sustainExtendSinceMs = n));
} /* THUNDER-Q01: quantize only each new hold-gesture ATTACK, never its internal pattern.
 * Both lanes use the same AudioContext-origin lattice. A future boundary provides
 * a short scheduling lead; release before the boundary must cancel the gesture. */
function __xenThunderQ01AttackAtMs({ enabled, nowMs, ctx, bpm, segmentsPerBar, referenceBars }) {
  if (
    enabled !== true ||
    !Number.isFinite(nowMs) ||
    !ctx ||
    ctx.state !== "running" ||
    !Number.isFinite(ctx.currentTime)
  )
    return null;
  const stepMs = nG({ bpm, segmentsPerBar, referenceBars }),
    stepSec = stepMs / 1000;
  if (!(stepSec > 0)) return null;
  const audioNow = ctx.currentTime,
    leadSec = 0.028;
  const slot = Math.ceil((audioNow + leadSec - 1e-9) / stepSec);
  return nowMs + (slot * stepSec - audioNow) * 1000;
}
/** @returns {Xen.HoldGesture}
 * @param {Omit<import('../../ts/live/holdGesture').HoldPress, "isRepeat" | "bpm" | "activeSteps"> & { intervalMs: number; referenceBars: number }} e */
function Die(e) {
  const t = lT(e.keyId),
    n = e.state.gestures[e.lane],
    r = n[t],
    a = /** @type {number | null} */ (Number.isFinite(e.targetHz ?? NaN) ? e.targetHz : (r?.targetHz ?? null)),
    o = e.sustainExtendActive === !0;
  if (r?.active) {
    rG(r, o, e.nowMs);
    const s = r.sustainExtendLatched || o;
    return (
      (r.lastUpdatedAtMs = e.nowMs),
      (r.segmentsPerBar = e.segmentsPerBar),
      (r.intervalMs = e.intervalMs),
      (r.referenceBars = e.referenceBars),
      (r.targetHz = a),
      (r.sustainExtendActive = s),
      (r.articulation = Ux(o, r.sustainExtendLatched)),
      (r.extendPolicy = Kx(o, r.sustainExtendLatched)),
      (r.visualUpdateCount += 1),
      r
    );
  }
  const lastStart = (e.state.lastStartByLane ??
    (e.state.lastStartByLane = { wellenstart: {}, klaviatur: {} }))[e.lane];
  const previous = lastStart[t],
    quantized = Number.isFinite(e.quantizedAttackAtMs);
  const started = quantized
    ? Math.max(/** @type {number} */ (e.quantizedAttackAtMs), Number.isFinite(previous) ? previous + 0.01 : -Infinity)
    : Number.isFinite(previous)
      ? Math.max(e.nowMs, previous + 0.01)
      : e.nowMs;
  lastStart[t] = started;
  const /** @type {Xen.HoldGesture} */ i = {
    lane: e.lane,
    keyId: t,
    active: !0,
    startedAtMs: started,
    lastUpdatedAtMs: e.nowMs,
    lastPulseAtMs: e.nowMs,
    nextPulseAtMs: quantized ? started : e.nowMs + e.intervalMs,
    quantizedAttackPending: quantized,
    segmentsPerBar: e.segmentsPerBar,
    intervalMs: e.intervalMs,
    referenceBars: e.referenceBars,
    targetHz: a,
    sustainExtendActive: o,
    sustainExtendLatched: o,
    sustainExtendSinceMs: o ? e.nowMs : null,
    articulation: Ux(o, o),
    extendPolicy: Kx(o, o),
    pulseCount: 0,
    visualUpdateCount: 1,
    repeatUpdateCount: 0
  };
  return ((n[t] = i), i);
}
/** @returns {import('../../ts/live/holdGesture').HoldPressResult}
 * @param {import('../../ts/live/holdGesture').HoldPress} e */
function w4(e) {
  const t = nG({ bpm: e.bpm, segmentsPerBar: e.segmentsPerBar, referenceBars: e.referenceBars }),
    n = Math.max(1, Math.min(256, Math.round(e.segmentsPerBar))),
    r = lT(e.keyId);
  if (!Number.isFinite(e.nowMs) || !Number.isFinite(t))
    return {
      allowImmediateAudio: !1,
      visualRipple: !0,
      intervalMs: t,
      referenceBars: Math.max(
        0.125,
        Math.min(16, Number.isFinite(e.referenceBars ?? NaN) ? Number(e.referenceBars) : 1)
      ),
      segmentsPerBar: n,
      lane: e.lane,
      keyId: r,
      targetHz: Number.isFinite(e.targetHz ?? NaN) ? /** @type {number} */ (e.targetHz) : null,
      sustainExtendActive: e.sustainExtendActive === !0,
      articulation: Ux(e.sustainExtendActive),
      extendPolicy: Kx(e.sustainExtendActive),
      reason: "gesture-invalid-clock"
    };
  const a = !!e.state.gestures[e.lane][r]?.active,
    o = Die({
      state: e.state,
      lane: e.lane,
      keyId: r,
      nowMs: e.nowMs,
      segmentsPerBar: n,
      intervalMs: t,
      referenceBars: Math.max(
        0.125,
        Math.min(16, Number.isFinite(e.referenceBars ?? NaN) ? Number(e.referenceBars) : 1)
      ),
      targetHz: e.targetHz,
      sustainExtendActive: e.sustainExtendActive,
      quantizedAttackAtMs: e.quantizedAttackAtMs
    });
  if (e.deferFirstPulse && !a && !o.quantizedAttackPending) {
    o.quantizedAttackPending = true;
    o.pulseCount = 0;
    o.nextPulseAtMs = o.startedAtMs;
  }
  return e.isRepeat && a
    ? ((o.repeatUpdateCount += 1),
      (e.state.repeatAbsorbedCount += 1),
      {
        allowImmediateAudio: !1,
        visualRipple: !0,
        intervalMs: t,
        referenceBars: o.referenceBars,
        segmentsPerBar: n,
        lane: e.lane,
        keyId: r,
        targetHz: o.targetHz,
        sustainExtendActive: o.sustainExtendActive,
        articulation: o.articulation,
        extendPolicy: o.extendPolicy,
        reason: "gesture-loop-owned-repeat"
      })
    : o.quantizedAttackPending && !a
      ? {
          allowImmediateAudio: false,
          visualRipple: true,
          intervalMs: t,
          referenceBars: o.referenceBars,
          segmentsPerBar: n,
          lane: e.lane,
          keyId: r,
          targetHz: o.targetHz,
          sustainExtendActive: o.sustainExtendActive,
          articulation: o.articulation,
          extendPolicy: o.extendPolicy,
          reason: "gesture-quantized-attack-pending"
        }
      : ((o.lastPulseAtMs = e.nowMs),
        (o.nextPulseAtMs = e.nowMs + t),
        (o.pulseCount += 1),
        tG(e.activeSteps, n, 0)
          ? ((e.state.immediateHitCount += 1),
            {
              allowImmediateAudio: !0,
              visualRipple: !0,
              intervalMs: t,
              referenceBars: o.referenceBars,
              segmentsPerBar: n,
              lane: e.lane,
              keyId: r,
              targetHz: o.targetHz,
              sustainExtendActive: o.sustainExtendActive,
              articulation: o.articulation,
              extendPolicy: o.extendPolicy,
              reason: a ? "gesture-retarget-immediate-hit" : "gesture-start-immediate-hit"
            })
          : ((e.state.patternMutedPulseCount += 1),
            {
              allowImmediateAudio: !1,
              visualRipple: !0,
              intervalMs: t,
              referenceBars: o.referenceBars,
              segmentsPerBar: n,
              lane: e.lane,
              keyId: r,
              targetHz: o.targetHz,
              sustainExtendActive: o.sustainExtendActive,
              articulation: o.articulation,
              extendPolicy: o.extendPolicy,
              reason: "gesture-pattern-muted-step"
            }));
}
const __XenSampleClock04 = (() => {
  const sessions = /** @type {Map<string, import('../../ts/live/holdGesture').SampleStepToken['owner']>} */ (new Map());
  let sequence = 0;
  const key = (/** @type {string} */ lane, /** @type {string} */ code, /** @type {number} */ epoch) => lane + ":" + code + ":" + epoch;
  function get(/** @type {BaseAudioContext} */ ctx, /** @type {import('../../ts/live/holdGesture').HoldLane} */ lane, /** @type {string} */ code, /** @type {number} */ epoch) {
    const id = key(lane, code, epoch);
    let s = sessions.get(id);
    if (!s || s.ctx !== ctx) {
      s = { ctx, lane, code, epoch, generation: 1, ended: false, items: new Set() };
      sessions.set(id, s);
    }
    return s;
  }
  function live(/** @type {import('../../ts/live/holdGesture').SampleStepToken | null | undefined} */ t) {
    return !!(
      t &&
      !t.cancelled &&
      !t.owner.ended &&
      t.generation === t.owner.generation &&
      t.ctx.state === "running"
    );
  }
  /** @returns {import('../../ts/live/holdGesture').SampleStepToken} */
  function reserve(/** @type {BaseAudioContext} */ ctx, /** @type {import('../../ts/live/holdGesture').HoldLane} */ lane, /** @type {string} */ code, /** @type {number} */ epoch, atSec) {
    const s = get(ctx, lane, code, epoch);
    for (const t of s.items) if (t.atSec + 2 < ctx.currentTime) s.items.delete(t);
    const t = {
      ctx,
      atSec,
      owner: s,
      generation: s.generation,
      cancelled: s.ended,
      stop: null,
      id: ++sequence
    };
    if (!t.cancelled) s.items.add(t);
    return t;
  }
  function attach(/** @type {import('../../ts/live/holdGesture').SampleStepToken | null | undefined} */ t, stop) {
    if (!t) return false;
    t.stop = stop;
    if (!live(t)) {
      try {
        stop();
      } catch {}
      return false;
    }
    return true;
  }
  function finish(/** @type {import('../../ts/live/holdGesture').SampleStepToken | null | undefined} */ t) {
    if (!t) return;
    const s = t.owner;
    s.items.delete(t);
    if (s.ended && s.items.size === 0) sessions.delete(key(s.lane, s.code, s.epoch));
  }
  function cancelKey(/** @type {BaseAudioContext | AudioContext | undefined} */ ctx, /** @type {string} */ lane, /** @type {string} */ code, /** @type {number} */ epoch, terminal = true) {
    const s = sessions.get(key(lane, code, epoch));
    if (!s || s.ctx !== ctx) return;
    const now = ctx.currentTime;
    s.generation++;
    s.ended = terminal;
    for (const t of [...s.items])
      if (t.atSec > now + 0.003 || !t.stop) {
        t.cancelled = true;
        try {
          t.stop?.();
        } catch {}
        s.items.delete(t);
      }
    if (terminal && s.items.size === 0) sessions.delete(key(lane, code, epoch));
  }
  function stopAll(ctx) {
    for (const s of [...sessions.values()])
      if (s.ctx === ctx) cancelKey(ctx, s.lane, s.code, s.epoch, true);
  }
  const pooled = new WeakMap();
  function admitShared(t, start, end, allocate) {
    if (!live(t) || !(end > start && Number.isFinite(start) && Number.isFinite(end))) return null;
    const ctx = t.ctx;
    let slots = pooled.get(ctx);
    if (!slots) {
      slots = new Set();
      pooled.set(ctx, slots);
    }
    let slot = null;
    for (const candidate of slots) {
      if (
        candidate.items.size > 0 &&
        [...candidate.items].every((item) => item.end <= start + 1e-7 || end <= item.start + 1e-7)
      ) {
        slot = candidate;
        break;
      }
    }
    if (!slot) {
      const native = allocate();
      if (!native) return null;
      slot = { native, items: new Set() };
      slots.add(slot);
    }
    const item = { start, end, released: false };
    slot.items.add(item);
    return {
      ...slot.native,
      release() {
        if (item.released) return;
        item.released = true;
        slot.items.delete(item);
        if (!slot.items.size) {
          slots.delete(slot);
          slot.native.release?.();
        }
      }
    };
  }
  function stats() {
    return {
      sessions: sessions.size,
      pending: [...sessions.values()].reduce((n, s) => n + s.items.size, 0)
    };
  }
  return Object.freeze({ reserve, attach, finish, live, cancelKey, stopAll, stats, admitShared });
})();
/** @returns {import('../../ts/live/holdGesture').HoldPulse[]}
 * @param {import('../../ts/live/holdGesture').HoldTick} e */
function Nie(e) {
  if (!Number.isFinite(e.nowMs)) return [];
  const limit = Math.max(1, Math.min(12, Math.round(e.maxPulses))),
    out = /** @type {import('../../ts/live/holdGesture').HoldPulse[]} */ ([]);
  for (const lane of /** @type {const} */ (["wellenstart", "klaviatur"])) {
    const gestures = e.state.gestures[lane];
    const laneSegments = Math.max(1, Math.min(256, Math.round(e.segmentsByLane[lane] ?? sT)));
    const laneBars = Math.max(
      0.125,
      Math.min(
        16,
        Number.isFinite(e.referenceBarsByLane?.[lane] ?? NaN)
          ? Number(e.referenceBarsByLane?.[lane])
          : 1
      )
    );
    const laneInterval = nG({ bpm: e.bpm, segmentsPerBar: laneSegments, referenceBars: laneBars });
    for (const gesture of Object.values(gestures)) {
      if (!gesture.active) continue;
      // THUNDER-HPP01: a Hold Pattern Plan gesture carries its own frozen pattern (resolved at attack).
      const ov = gesture.hpp,
        segments = ov ? ov.slots : laneSegments,
        bars = ov ? ov.bars : laneBars;
      const interval = ov
        ? nG({ bpm: e.bpm, segmentsPerBar: segments, referenceBars: bars })
        : laneInterval;
      const steps = ov ? ov.steps : e.activeStepsByLane?.[lane],
        micro = ov ? ov.micro : e.microByLane?.[lane],
        vols = ov ? ov.volumes : e.volumesByLane?.[lane];
      const expressive = ov ? gesture.hpm02Expressive === true : e.expressiveByLane?.[lane];
      gesture.segmentsPerBar = segments;
      gesture.intervalMs = interval;
      gesture.referenceBars = bars;
      const sustain = e.sustainExtendActive === true;
      rG(gesture, sustain, e.nowMs);
      gesture.sustainExtendActive = gesture.sustainExtendLatched || sustain;
      gesture.articulation = Ux(sustain, gesture.sustainExtendLatched);
      gesture.extendPolicy = Kx(sustain, gesture.sustainExtendLatched);
      if (
        !(
          e.sampleLanes?.[lane] === true &&
          e.sampleAudioCtx?.state === "running" &&
          !gesture.sustainExtendActive
        ) &&
        gesture.sampleClock04Signature !== undefined
      ) {
        __XenSampleClock04.cancelKey(
          gesture.sampleClock04Ctx,
          lane,
          gesture.keyId,
          gesture.startedAtMs,
          true
        );
        delete gesture.sampleClock04Signature;
        gesture.pulseCount = Math.max(0, Math.floor((e.nowMs - gesture.startedAtMs) / interval));
        gesture.nextPulseAtMs = gesture.startedAtMs + (gesture.pulseCount + 1) * interval;
      }
      if (
        e.sampleLanes?.[lane] === true &&
        e.sampleAudioCtx?.state === "running" &&
        !gesture.sustainExtendActive
      ) {
        const ctx = e.sampleAudioCtx;
        gesture.sampleClock04Ctx = ctx;
        const signature =
            (e.sampleSignatures?.[lane] ?? "") +
            (ov ? "|" + ov.signature : "") +
            "|" +
            gesture.targetHz,
          horizon = Math.max(400, Math.min(650, Number(e.sampleLookaheadMs) || 550));
        if (gesture.sampleClock04Signature !== signature) {
          if (gesture.sampleClock04Signature !== undefined)
            __XenSampleClock04.cancelKey(ctx, lane, gesture.keyId, gesture.startedAtMs, false);
          gesture.sampleClock04Signature = signature;
          gesture.pulseCount = gesture.quantizedAttackPending
            ? 0
            : Math.max(1, Math.floor((e.nowMs - gesture.startedAtMs + 0.001) / interval) + 1);
          gesture.nextPulseAtMs = gesture.startedAtMs + gesture.pulseCount * interval;
        }
        let planned = 0;
        while (
          gesture.nextPulseAtMs - interval * 0.45 <= e.nowMs + horizon &&
          planned < 32 &&
          out.length < 96
        ) {
          const pulseIndex = gesture.pulseCount++,
            wasPending = pulseIndex === 0 && gesture.quantizedAttackPending;
          let due = __xenHoldSlotDueMs(gesture.startedAtMs, pulseIndex, interval, micro);
          if (pulseIndex === 0 && gesture.quantizedAttackPending)
            gesture.quantizedAttackPending = false;
          gesture.nextPulseAtMs += interval;
          planned++;
          if (due < e.nowMs + 8) {
            if (wasPending && due >= e.nowMs - 70) due = e.nowMs + 14;
            else {
              e.state.skippedCatchupCount++;
              continue;
            }
          }
          const active = tG(steps, segments, pulseIndex);
          if (!active || __xenHoldSlotGain(vols, pulseIndex) === 0) {
            e.state.patternMutedPulseCount++;
            continue;
          }
          out.push({
            lane,
            keyId: gesture.keyId,
            targetHz: gesture.targetHz,
            intervalMs: interval,
            segmentsPerBar: segments,
            referenceBars: bars,
            pulseIndex,
            sustainExtendActive: false,
            articulation: gesture.articulation,
            extendPolicy: gesture.extendPolicy,
            reason: "sample-audio-timeline-lookahead",
            sampleClock04: true,
            dueAtMs: due,
            slotGain: __xenHoldSlotGain(vols, pulseIndex)
          });
          e.state.loopPulseCount++;
        }
        continue;
      }
      if (!Number.isFinite(gesture.nextPulseAtMs)) {
        gesture.nextPulseAtMs = e.nowMs + interval;
        continue;
      }
      if (expressive) {
        // Schedule each dynamic gesture with its own epoch and phase. Never create
        // early first attacks; future pulses are deferred and key-up checks the owner.
        const horizon = Math.max(300, Math.min(580, Number(e.sampleLookaheadMs) || 550));
        let planned = 0;
        while (
          gesture.nextPulseAtMs - interval * 0.45 <= e.nowMs + horizon &&
          planned < 32 &&
          out.length < 96
        ) {
          const index = gesture.pulseCount++,
            wasPending = index === 0 && gesture.quantizedAttackPending;
          let due = __xenHoldSlotDueMs(gesture.startedAtMs, index, interval, micro);
          gesture.nextPulseAtMs += interval;
          planned++;
          if (due < e.nowMs + 6) {
            if (wasPending && due >= e.nowMs - 70) due = e.nowMs + 12;
            else {
              e.state.skippedCatchupCount++;
              continue;
            }
          }
          if (!tG(steps, segments, index) || __xenHoldSlotGain(vols, index) === 0) {
            e.state.patternMutedPulseCount++;
            continue;
          }
          if (index === 0 && gesture.quantizedAttackPending) gesture.quantizedAttackPending = false;
          out.push({
            lane,
            keyId: gesture.keyId,
            targetHz: gesture.targetHz,
            intervalMs: interval,
            segmentsPerBar: segments,
            referenceBars: bars,
            pulseIndex: index,
            sustainExtendActive: gesture.sustainExtendActive,
            articulation: gesture.articulation,
            extendPolicy: gesture.extendPolicy,
            reason: "dynamic-slot-ahead",
            expressive: true,
            dueAtMs: due,
            slotGain: __xenHoldSlotGain(vols, index)
          });
          e.state.loopPulseCount++;
        }
        continue;
      }
      if (e.nowMs + 0.5 < gesture.nextPulseAtMs) continue;
      // Keep musical phase anchored to the original start, not the latest RAF time.
      // If more than one step elapsed, discard stale steps, preserving pattern index.
      const late = Math.max(0, e.nowMs - gesture.nextPulseAtMs);
      const skipped = Math.floor(late / interval);
      if (skipped) {
        gesture.pulseCount += skipped;
        e.state.skippedCatchupCount += skipped;
      }
      const pulseIndex = gesture.pulseCount++;
      if (gesture.quantizedAttackPending) gesture.quantizedAttackPending = false;
      gesture.nextPulseAtMs += (skipped + 1) * interval;
      if (out.length >= limit) {
        e.state.skippedCatchupCount++;
        continue;
      }
      gesture.lastPulseAtMs = e.nowMs;
      const __c20cActive = tG(steps, segments, pulseIndex);
      globalThis.__XenC20C?.pulse({
        lane,
        keyId: gesture.keyId,
        epoch: gesture.startedAtMs,
        pulseIndex,
        active: __c20cActive,
        dueMs: gesture.nextPulseAtMs - (skipped + 1) * interval,
        observedMs: e.nowMs,
        intervalMs: interval,
        segments,
        targetHz: gesture.targetHz
      });
      if (__c20cActive) {
        out.push({
          lane,
          keyId: gesture.keyId,
          targetHz: gesture.targetHz,
          intervalMs: interval,
          segmentsPerBar: segments,
          referenceBars: bars,
          pulseIndex,
          sustainExtendActive: gesture.sustainExtendActive,
          articulation: gesture.articulation,
          extendPolicy: gesture.extendPolicy,
          reason: "gesture-loop-segment-pulse"
        });
        e.state.loopPulseCount++;
      } else {
        e.state.patternMutedPulseCount++;
        if (typeof __XenNodalSurfaces !== "undefined")
          __XenNodalSurfaces.muteFallbackHold?.(
            lane === "klaviatur" ? "keyboard" : "wave",
            gesture.keyId
          );
      }
    }
  }
  return out;
}
