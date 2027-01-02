/**
 * Spectral Forge — Preview Controls & Transport Trim Panels
 * (split from 07_composition_and_preview_ui.js within js-019f-xen-chunk-forge-hearing-ui)
 *
 * Owns audition preview panels (M6e, w6e), transport trim sliders
 * (__F3564TransportTrim), and Forge hearing preview controls.
 */

function M6e({
  pendingAudioImport: e,
  audioPreviewCanvasRef: t,
  rendering: n,
  closeAudioImport: r,
  updatePendingAudioImport: a,
  handleConfirmAudioImport: o
}) {
  return u.jsx("div", {
    className: "fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4",
    children: u.jsxs("div", {
      className: "w-full max-w-5xl rounded-2xl border border-neutral-700 bg-neutral-950 shadow-2xl",
      children: [
        u.jsxs("div", {
          className: "flex items-start justify-between gap-4 border-b border-neutral-800 px-5 py-4",
          children: [
            u.jsxs("div", {
              children: [
                u.jsx("div", {
                  className: "text-[11px] uppercase tracking-[0.3em] text-cyan-300",
                  children: "Audio → SpectralForge"
                }),
                u.jsx("h3", {
                  className: "text-lg font-semibold text-neutral-100",
                  children: "Keep Source, Project Window, Continue Auditioning Original"
                }),
                u.jsx("p", {
                  className: "mt-1 max-w-3xl text-xs leading-relaxed text-neutral-400",
                  children:
                    "The Forge now receives not only the 10-second projection but also retains the original source as its own asset. This lets you audition Forge resynthesis and the original window directly against each other without losing provenance."
                })
              ]
            }),
            u.jsx("button", {
              type: "button",
              onClick: r,
              className:
                "rounded border border-neutral-700 px-3 py-1.5 text-sm text-neutral-300 hover:bg-neutral-900",
              children: "Close"
            })
          ]
        }),
        u.jsxs("div", {
          className: "grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_20rem]",
          children: [
            u.jsxs("div", {
              className: "space-y-3",
              children: [
                u.jsx("div", {
                  className: "rounded-xl border border-neutral-800 bg-neutral-900 p-3",
                  children: u.jsx("canvas", {
                    ref: t,
                    width: 800,
                    height: 220,
                    className: "h-auto w-full rounded-lg border border-neutral-700 bg-[#060913]"
                  })
                }),
                u.jsxs("div", {
                  className: "grid gap-3 md:grid-cols-3",
                  children: [
                    u.jsxs("div", {
                      className:
                        "rounded-xl border border-neutral-800 bg-neutral-900/70 p-3 text-xs text-neutral-300",
                      children: [
                        u.jsx("div", {
                          className: "text-[11px] uppercase tracking-[0.2em] text-neutral-500",
                          children: "Source"
                        }),
                        u.jsx("div", {
                          className: "mt-2 break-all font-medium text-neutral-100",
                          children: e.file.name
                        }),
                        u.jsxs("div", {
                          className: "mt-1 text-neutral-400",
                          children: [
                            e.source.originalDuration.toFixed(2),
                            "s ·",
                            " ",
                            e.source.channelCount,
                            " channels ·",
                            " ",
                            e.source.sampleRate,
                            " Hz"
                          ]
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      className:
                        "rounded-xl border border-neutral-800 bg-neutral-900/70 p-3 text-xs text-neutral-300",
                      children: [
                        u.jsx("div", {
                          className: "text-[11px] uppercase tracking-[0.2em] text-neutral-500",
                          children: "Forge Window"
                        }),
                        u.jsxs("div", {
                          className: "mt-2 font-medium text-neutral-100",
                          children: [Math.min(Ar, e.source.originalDuration).toFixed(2), "s"]
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-neutral-400",
                          children: "visible panorama surface remains 2048 × 512"
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      className:
                        "rounded-xl border border-neutral-800 bg-neutral-900/70 p-3 text-xs text-neutral-300",
                      children: [
                        u.jsx("div", {
                          className: "text-[11px] uppercase tracking-[0.2em] text-neutral-500",
                          children: "Future"
                        }),
                        u.jsx("div", {
                          className: "mt-2 text-neutral-100",
                          children: "Original Is Preserved"
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-neutral-400",
                          children: "future source-aware tools can connect to it"
                        })
                      ]
                    })
                  ]
                })
              ]
            }),
            u.jsxs("div", {
              className: "space-y-4 rounded-xl border border-neutral-800 bg-neutral-900/70 p-4",
              children: [
                u.jsxs("label", {
                  className: "block space-y-1 text-xs text-neutral-300",
                  children: [
                    u.jsx("span", {
                      className: "uppercase tracking-[0.2em] text-neutral-500",
                      children: "Window Start in Original"
                    }),
                    u.jsx(__XenRange, {
                      type: "range",
                      min: 0,
                      max: Math.max(
                        0,
                        e.source.originalDuration - Math.min(Ar, e.source.originalDuration)
                      ),
                      step: 0.01,
                      value: e.startSec,
                      disabled: e.source.originalDuration <= Ar,
                      onChange: (i) => a({ startSec: Number(i.target.value) }),
                      className: "w-full accent-cyan-400 disabled:opacity-40"
                    }),
                    u.jsxs("div", {
                      className: "flex justify-between text-[11px] text-neutral-500",
                      children: [
                        u.jsx("span", { children: "Start" }),
                        u.jsxs("span", { children: [e.startSec.toFixed(2), "s"] }),
                        u.jsx("span", { children: "End" })
                      ]
                    })
                  ]
                }),
                u.jsxs("label", {
                  className: "block space-y-1 text-xs text-neutral-300",
                  children: [
                    u.jsx("span", {
                      className: "uppercase tracking-[0.2em] text-neutral-500",
                      children: "Audio Interpretation / Projection"
                    }),
                    u.jsxs("select", {
                      value: e.readMode,
                      onChange: (i) => a({ readMode: i.target.value }),
                      className:
                        "w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-2 text-neutral-100",
                      children: [
                        u.jsx("option", {
                          value: "legacy",
                          children: "Legacy · raw spectral mass / darkpsy"
                        }),
                        u.jsx("option", {
                          value: "transient",
                          children: "Transient · Contours / Attacks / Grooves"
                        }),
                        u.jsx("option", {
                          value: "hybrid",
                          children: "Hybrid · mix mass + contour"
                        })
                      ]
                    })
                  ]
                }),
                u.jsx("div", {
                  className:
                    "rounded-lg border border-neutral-800 bg-neutral-950/60 p-3 text-[11px] leading-relaxed text-neutral-400",
                  children:
                    "First an explicit time window is selected, then the Forge projection is generated. The original source remains alongside it and can later be used for source-aware brushes, local effects, or A/B comparisons."
                }),
                u.jsx("div", {
                  className:
                    "rounded-lg border border-neutral-800 bg-neutral-950/60 p-3 text-[11px] leading-relaxed text-neutral-400",
                  children:
                    "Legacy remains the existing raw, darkpsy-adjacent path. Transient emphasizes attacks, spectral contours, and grooves; Hybrid sits between them. This is deliberately experimental and is meant to provoke audibly different input materials."
                }),
                u.jsxs("div", {
                  className: "flex items-center justify-between gap-3 pt-2",
                  children: [
                    u.jsx("button", {
                      type: "button",
                      onClick: r,
                      className:
                        "rounded border border-neutral-700 px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-900",
                      children: "Cancel"
                    }),
                    u.jsx("button", {
                      type: "button",
                      onClick: o,
                      disabled: n,
                      className:
                        "rounded bg-cyan-700 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-600 disabled:opacity-50",
                      children: "Import Audio into SpectralForge"
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    })
  });
}
function w6e({
  pendingImageImport: e,
  imagePreviewCanvasRef: t,
  spectralWidth: n,
  spectralHeight: r,
  rendering: a,
  closeImageImport: o,
  updatePendingImageImport: i,
  handleConfirmImageImport: s
}) {
  if (e?.carrierSnapshot)
    return u.jsx("div", {
      "data-sfpng-import-dialog": "true",
      role: "dialog",
      "aria-label": "Restore Spectral PNG",
      className: "fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4",
      children: u.jsxs("div", {
        className:
          "w-full max-w-3xl rounded-2xl border border-cyan-600 bg-neutral-950 p-5 shadow-2xl text-neutral-100",
        children: [
          u.jsx("div", {
            className: "text-[11px] uppercase tracking-[0.3em] text-cyan-300",
            children: "Spectral PNG · lossless roundtrip"
          }),
          u.jsx("h3", {
            className: "mt-2 text-lg font-semibold",
            children: "Restore Original Figure Project"
          }),
          u.jsx("p", {
            className: "mt-2 text-xs text-neutral-300",
            children:
              "XenSonar project data detected. Original spectral amplitudes, grain and project settings are recovered from the PNG. Crop, contrast and image interpretation are intentionally bypassed."
          }),
          u.jsx("div", {
            className: "mt-3 break-all text-xs text-cyan-100",
            children: e.file.name
          }),
          u.jsx("div", {
            className: "mt-3 rounded-xl border border-neutral-700 bg-neutral-900 p-3",
            children: u.jsx("canvas", {
              ref: t,
              width: 800,
              height: 200,
              className: "h-auto w-full rounded-lg"
            })
          }),
          u.jsxs("div", {
            className: "mt-4 flex justify-end gap-2",
            children: [
              u.jsx("button", {
                type: "button",
                onClick: o,
                className: "rounded border border-neutral-700 px-4 py-2 text-xs",
                children: "Cancel"
              }),
              u.jsx("button", {
                type: "button",
                "data-sfpng-restore": "true",
                onClick: s,
                disabled: a,
                className:
                  "rounded border border-cyan-500 bg-cyan-800 px-4 py-2 text-xs font-bold disabled:opacity-50",
                children: a ? "Restoring…" : "Restore Exact Figure"
              })
            ]
          })
        ]
      })
    });
  return u.jsx("div", {
    className: "fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4",
    children: u.jsxs("div", {
      className: "w-full max-w-5xl rounded-2xl border border-neutral-700 bg-neutral-950 shadow-2xl",
      children: [
        u.jsxs("div", {
          className: "flex items-start justify-between gap-4 border-b border-neutral-800 px-5 py-4",
          children: [
            u.jsxs("div", {
              children: [
                u.jsx("div", {
                  className: "text-[11px] uppercase tracking-[0.3em] text-cyan-300",
                  children: "Image → SpectralForge"
                }),
                u.jsx("h3", {
                  className: "text-lg font-semibold text-neutral-100",
                  children: "Import Asemic / Graphic Notation into Sound Surface"
                }),
                u.jsx("p", {
                  className: "mt-1 max-w-3xl text-xs leading-relaxed text-neutral-400",
                  children:
                    "Left → right becomes time, top → bottom becomes pitch. Dark traces become sound; bright areas remain silent. Crop fills the surface; left/right alignment leaves space for further construction."
                })
              ]
            }),
            u.jsx("button", {
              type: "button",
              onClick: o,
              className:
                "rounded border border-neutral-700 px-3 py-1.5 text-sm text-neutral-300 hover:bg-neutral-900",
              children: "Close"
            })
          ]
        }),
        u.jsxs("div", {
          className: "grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_20rem]",
          children: [
            u.jsxs("div", {
              className: "space-y-3",
              children: [
                u.jsx("div", {
                  className: "rounded-xl border border-neutral-800 bg-neutral-900 p-3",
                  children: u.jsx("canvas", {
                    ref: t,
                    width: 800,
                    height: 200,
                    className: "h-auto w-full rounded-lg border border-neutral-700 bg-white"
                  })
                }),
                u.jsxs("div", {
                  className: "grid gap-3 md:grid-cols-3",
                  children: [
                    u.jsxs("div", {
                      className:
                        "rounded-xl border border-neutral-800 bg-neutral-900/70 p-3 text-xs text-neutral-300",
                      children: [
                        u.jsx("div", {
                          className: "text-[11px] uppercase tracking-[0.2em] text-neutral-500",
                          children: "Source"
                        }),
                        u.jsx("div", {
                          className: "mt-2 break-all font-medium text-neutral-100",
                          children: e.file.name
                        }),
                        u.jsxs("div", {
                          className: "mt-1 text-neutral-400",
                          children: [e.image.naturalWidth, " ×", " ", e.image.naturalHeight, "px"]
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      className:
                        "rounded-xl border border-neutral-800 bg-neutral-900/70 p-3 text-xs text-neutral-300",
                      children: [
                        u.jsx("div", {
                          className: "text-[11px] uppercase tracking-[0.2em] text-neutral-500",
                          children: "Target"
                        }),
                        u.jsxs("div", {
                          className: "mt-2 font-medium text-neutral-100",
                          children: [n, " × ", r]
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-neutral-400",
                          children: "Forge Panorama Spectrum"
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      className:
                        "rounded-xl border border-neutral-800 bg-neutral-900/70 p-3 text-xs text-neutral-300",
                      children: [
                        u.jsx("div", {
                          className: "text-[11px] uppercase tracking-[0.2em] text-neutral-500",
                          children: "Interpretation"
                        }),
                        u.jsx("div", {
                          className: "mt-2 text-neutral-100",
                          children: "Time = X · Pitch = Y"
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-neutral-400",
                          children: "Legacy, Contour, or Hybrid Reading"
                        })
                      ]
                    })
                  ]
                })
              ]
            }),
            u.jsxs("div", {
              className: "space-y-4 rounded-xl border border-neutral-800 bg-neutral-900/70 p-4",
              children: [
                u.jsxs("label", {
                  className: "block space-y-1 text-xs text-neutral-300",
                  children: [
                    u.jsx("span", {
                      className: "uppercase tracking-[0.2em] text-neutral-500",
                      children: "Interpretation / Mapping"
                    }),
                    u.jsxs("select", {
                      value: e.readMode,
                      onChange: (l) => i({ readMode: l.target.value }),
                      className:
                        "w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-2 text-neutral-100",
                      children: [
                        u.jsx("option", {
                          value: "legacy",
                          children: "Legacy · read dark mass directly"
                        }),
                        u.jsx("option", {
                          value: "contour",
                          children: "Contour · prioritize edges / lines"
                        }),
                        u.jsx("option", {
                          value: "hybrid",
                          children: "Hybrid · mix mass + contour"
                        })
                      ]
                    })
                  ]
                }),
                u.jsxs("label", {
                  className: "block space-y-1 text-xs text-neutral-300",
                  children: [
                    u.jsx("span", {
                      className: "uppercase tracking-[0.2em] text-neutral-500",
                      children: "Fit Mode"
                    }),
                    u.jsxs("select", {
                      value: e.fitMode,
                      onChange: (l) => i({ fitMode: l.target.value }),
                      className:
                        "w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-2 text-neutral-100",
                      children: [
                        u.jsx("option", { value: "crop", children: "Crop / Fill Surface" }),
                        u.jsx("option", { value: "stretch", children: "Stretch / Full Surface" }),
                        u.jsx("option", {
                          value: "containLeft",
                          children: "Align Left / Leave Remainder Free"
                        }),
                        u.jsx("option", {
                          value: "containRight",
                          children: "Align Right / Leave Remainder Free"
                        })
                      ]
                    })
                  ]
                }),
                u.jsxs("label", {
                  className:
                    "flex items-center gap-2 rounded border border-neutral-800 bg-neutral-950/50 px-3 py-2 text-xs text-neutral-300",
                  children: [
                    u.jsx("input", {
                      type: "checkbox",
                      checked: e.hardContrast,
                      onChange: (l) => i({ hardContrast: l.target.checked })
                    }),
                    u.jsx("span", { children: "Hard Contrast · filter paper noise" })
                  ]
                }),
                u.jsxs("label", {
                  className: `block space-y-1 text-xs ${e.hardContrast ? "text-neutral-600" : "text-neutral-300"}`,
                  children: [
                    u.jsx("span", {
                      className: "uppercase tracking-[0.2em] text-neutral-500",
                      children: "Silence Filter / Contrast"
                    }),
                    u.jsx(__XenRange, {
                      type: "range",
                      min: 0,
                      max: 1,
                      step: 0.01,
                      value: e.contrast,
                      disabled: e.hardContrast,
                      onChange: (l) => i({ contrast: Number(l.target.value) }),
                      className: "w-full accent-cyan-400 disabled:opacity-40"
                    }),
                    u.jsxs("div", {
                      className: "flex justify-between text-[11px] text-neutral-500",
                      children: [
                        u.jsx("span", { children: "soft / more gray values" }),
                        u.jsx("span", {
                          children: e.hardContrast ? `Hard ${HE.toFixed(2)}` : e.contrast.toFixed(2)
                        }),
                        u.jsx("span", { children: "hard / more silence" })
                      ]
                    })
                  ]
                }),
                u.jsxs("label", {
                  className: `block space-y-1 text-xs ${e.fitMode === "crop" ? "text-neutral-300" : "text-neutral-600"}`,
                  children: [
                    u.jsx("span", {
                      className: "uppercase tracking-[0.2em] text-neutral-500",
                      children: "Horizontal Crop Shift"
                    }),
                    u.jsx(__XenRange, {
                      type: "range",
                      min: -1,
                      max: 1,
                      step: 0.01,
                      value: e.shiftX,
                      disabled: e.fitMode !== "crop",
                      onChange: (l) => i({ shiftX: Number(l.target.value) }),
                      className: "w-full accent-violet-400 disabled:opacity-40"
                    }),
                    u.jsxs("div", {
                      className: "flex justify-between text-[11px] text-neutral-500",
                      children: [
                        u.jsx("span", { children: "left" }),
                        u.jsx("span", { children: e.shiftX.toFixed(2) }),
                        u.jsx("span", { children: "right" })
                      ]
                    })
                  ]
                }),
                u.jsxs("label", {
                  className: `block space-y-1 text-xs ${e.fitMode === "crop" ? "text-neutral-300" : "text-neutral-600"}`,
                  children: [
                    u.jsx("span", {
                      className: "uppercase tracking-[0.2em] text-neutral-500",
                      children: "Vertical Crop Offset"
                    }),
                    u.jsx(__XenRange, {
                      type: "range",
                      min: -1,
                      max: 1,
                      step: 0.01,
                      value: e.shiftY,
                      disabled: e.fitMode !== "crop",
                      onChange: (l) => i({ shiftY: Number(l.target.value) }),
                      className: "w-full accent-emerald-400 disabled:opacity-40"
                    }),
                    u.jsxs("div", {
                      className: "flex justify-between text-[11px] text-neutral-500",
                      children: [
                        u.jsx("span", { children: "up" }),
                        u.jsx("span", { children: e.shiftY.toFixed(2) }),
                        u.jsx("span", { children: "down" })
                      ]
                    })
                  ]
                }),
                u.jsx("div", {
                  className:
                    "rounded-lg border border-neutral-800 bg-neutral-950/60 p-3 text-[11px] leading-relaxed text-neutral-400",
                  children:
                    "Hard contrast can filter photographed paper and bright areas from the imported image. This makes asemic writing, glyphs, and graphic notation behave more like painted-in structure than photographic noise."
                }),
                u.jsxs("div", {
                  className: "flex items-center justify-between gap-3 pt-2",
                  children: [
                    u.jsx("button", {
                      type: "button",
                      onClick: o,
                      className:
                        "rounded border border-neutral-700 px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-900",
                      children: "Cancel"
                    }),
                    u.jsx("button", {
                      type: "button",
                      onClick: s,
                      disabled: a,
                      className:
                        "rounded bg-cyan-700 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-600 disabled:opacity-50",
                      children: "Import Image into SpectralForge"
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    })
  });
}
function __F3564TransportTrim({ isPlaying, restartPreview }) {
  const st = P.useSyncExternalStore(
    __F3564Master.subscribe,
    __F3564Master.getSnapshot,
    __F3564Master.getSnapshot
  );
  const slider = (/** @type {string} */ label, /** @type {'volume' | 'tuning'} */ name, /** @type {number} */ min, /** @type {number} */ max, /** @type {number} */ step, /** @type {string} */ display) =>
    u.jsxs("label", {
      className: "f3564-trim-row",
      children: [
        u.jsxs("span", {
          className: "f3564-trim-heading",
          children: [u.jsx("span", { children: label }), u.jsx("output", { children: display })]
        }),
        u.jsx(__XenRange, {
          type: "range",
          min,
          max,
          step,
          value: st[name],
          onChange: (/** @type {Xen.FieldInput} */ e) => __F3564Master.set(name, Number(e.currentTarget.value)),
          onPointerUp: () => {
            if (name === "tuning" && isPlaying) restartPreview?.(true);
          },
          onKeyUp: (e) => {
            if (
              name === "tuning" &&
              isPlaying &&
              [
                "ArrowUp",
                "ArrowDown",
                "ArrowLeft",
                "ArrowRight",
                "Home",
                "End",
                "PageUp",
                "PageDown"
              ].includes(e.key)
            )
              restartPreview?.(true);
          },
          "aria-label": label,
          "data-f3564-carrier-tuning": name === "tuning" ? "true" : undefined,
          "data-f3564-carrier-volume": name === "volume" ? "true" : undefined,
          className: "w-full accent-teal-400"
        })
      ]
    });
  return u.jsxs("div", {
    className: "f3564-transport-trim",
    title:
      "Carrier Tuning shifts the pitch interpretation of the painted carrier by ±12 semitones without changing its shape or tempo. Carrier Volume applies to playback and rendered outputs.",
    children: [
      slider(
        "Carrier Tuning",
        "tuning",
        -12,
        12,
        0.5,
        (st.tuning > 0 ? "+" : "") + st.tuning.toFixed(1) + " st"
      ),
      slider("Carrier Volume", "volume", 0, 400, 5, st.volume + " %")
    ]
  });
}
function R6e(/** @type {Xen.Props<'updateMaterialExport'>} */ e) {
  if (e.variant === "forge3") return __ForgeTransportRack(e);
  return u.jsxs(u.Fragment, {
    children: [
      u.jsxs("div", {
        className:
          "bg-gray-900 border-t border-gray-700 px-4 py-2 flex flex-wrap items-center gap-x-3 gap-y-2",
        children: [
          u.jsx("input", {
            ref: e.fileInputRef,
            type: "file",
            accept:
              e.variant === "forge3"
                ? "image/*,.png,.jpg,.jpeg,.webp,.bmp,.gif"
                : "audio/*,image/*,.wav,.mp3,.ogg,.m4a,.aac,.flac,.png,.jpg,.jpeg,.webp,.bmp,.gif",
            className: "hidden",
            onChange: e.handleImportFile
          }),
          u.jsxs("button", {
            onClick: e.handlePlay,
            disabled: e.rendering,
            "aria-busy": e.renderFillActive || e.donorHearingPhase === "rendering",
            "data-xensonar-spectralforge-render-fill-button": "true",
            "data-xensonar-spectralforge-render-fill-layered": "true",
            "data-xensonar-spectralforge-render-fill-percent": e.renderFillActive
              ? e.renderFillPercent
              : void 0,
            style: f6e,
            className: e.playButtonView.className,
            title: e.playButtonView.title,
            children: [
              e.renderFillActive &&
                u.jsx("span", {
                  "aria-hidden": "true",
                  className:
                    "pointer-events-none absolute inset-x-0 bottom-0 z-0 bg-emerald-500/90",
                  style: {
                    height: `${e.renderFillPercent}%`
                  }
                }),
              u.jsx("span", {
                className:
                  "pointer-events-none relative z-10 flex h-full w-full items-center justify-center text-[18px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]",
                "aria-hidden": "true",
                children: e.playButtonView.symbol
              }),
              u.jsx("span", {
                className: "sr-only",
                children: e.playButtonView.screenReaderLabel
              })
            ]
          }),
          u.jsx("button", {
            onClick: e.handleStop,
            className:
              "w-10 h-8 rounded bg-gray-700 hover:bg-gray-600 text-lg flex items-center justify-center",
            title: "Stop preview",
            children: "⏹"
          }),
          e.donorHearingSelected &&
            u.jsx("span", {
              "data-forge-main-hearing": "donor-carrier",
              className:
                "rounded border border-violet-700/70 bg-violet-950/40 px-2 py-1 text-[10px] text-violet-200",
              title:
                "Play and export use the painted figure with the active donor. Listen to Donor Sample is a separate preview.",
              children: "Figure with Donor"
            }),
          e.variant === "forge3" &&
            !e.donorHearingSelected &&
            e.workingSource &&
            u.jsxs(u.Fragment, {
              children: [
                u.jsxs("div", {
                  className:
                    "flex items-center gap-1 rounded border border-neutral-700 bg-neutral-950/80 p-1 text-[10px]",
                  title: "Choose whether to hear only the workbench or the mediated body.",
                  children: [
                    u.jsx("button", {
                      type: "button",
                      onClick: () => e.onChangeForge3AudioMode?.("classic"),
                      className: `rounded px-2 py-1 ${e.forge3AudioMode === "classic" ? "bg-cyan-700 text-white" : "text-neutral-300 hover:bg-neutral-800"}`,
                      children: "Workbench"
                    }),
                    u.jsx("button", {
                      type: "button",
                      onClick: () => e.onChangeForge3AudioMode?.("body"),
                      className: `rounded px-2 py-1 ${e.forge3AudioMode === "body" ? "bg-emerald-700 text-white" : "text-neutral-300 hover:bg-neutral-800"}`,
                      children: "Body"
                    })
                  ]
                }),
                e.forge3TransportBadges.map((t) =>
                  u.jsx(
                    "span",
                    {
                      className: t.className,
                      title: t.title,
                      children: t.label
                    },
                    t.key
                  )
                )
              ]
            }),
          (e.variant === "forge3" || e.donorHearingSelected) &&
            u.jsxs("div", {
              style: {
                display: "flex",
                gap: 4,
                flexShrink: 0,
                whiteSpace: "nowrap"
              },
              children: [
                u.jsx("span", {
                  className: "self-center text-[11px] font-medium text-emerald-200",
                  children: "Listening Mode"
                }),
                u.jsx("button", {
                  onClick: () => e.handleDownloadCurrentPreview("wav"),
                  "data-f345-export-format": "wav",
                  "aria-label": "Download Listening Mode as WAV",
                  disabled: e.rendering,
                  className:
                    "h-8 px-3 rounded bg-emerald-700 hover:bg-emerald-600 text-xs font-medium disabled:opacity-50",
                  title: e.donorHearingSelected
                    ? "Download the painted figure with the active donor as WAV. Sample preview does not change this export target."
                    : "Download exactly the current Forge-3 interpretation as WAV",
                  children: "⬇ WAV"
                }),
                u.jsx("button", {
                  onClick: () => e.handleDownloadCurrentPreview("flac"),
                  "data-f345-export-format": "flac",
                  "aria-label": "Download Listening Mode as FLAC",
                  disabled: e.rendering,
                  className:
                    "h-8 px-3 rounded bg-emerald-800 hover:bg-emerald-700 text-xs font-medium disabled:opacity-50",
                  title:
                    "Download the current listening mode as lossless FLAC from the same audio buffer. Existing FLAC worker, 16-bit, dual mono.",
                  children: "⬇ FLAC"
                }),
                u.jsx("button", {
                  onClick: e.handleExport,
                  disabled: e.rendering,
                  className:
                    "h-8 px-3 rounded bg-blue-700 hover:bg-blue-600 text-xs font-medium disabled:opacity-50",
                  title:
                    e.variant === "forge3"
                      ? "Export the edited Forge canvas plus JSON. This is different from the raw loop in Material Intake."
                      : "Export as WAV and JSON metadata and write to the material database",
                  children: e.variant === "forge3" ? "💾 Canvas + JSON" : "💾 Export Material"
                })
              ]
            }),
          u.jsxs("div", {
            className: "flex items-center gap-1 text-[11px] text-neutral-300",
            title:
              "Preview tempo. The number sets the time base; the Loop checkbox beside it determines whether the main preview repeats.",
            children: [
              u.jsx("span", {
                className: "whitespace-nowrap",
                children: "Tempo"
              }),
              globalThis.__XenDigitInput
                ? u.jsx(globalThis.__XenDigitInput, {
                    value: e.previewBpmInputValue,
                    min: 20,
                    max: 320,
                    digits: 3,
                    disabled: e.previewBpmDisabled,
                    "aria-label": "Tempo BPM",
                    onChange: (n) => {
                      Number.isFinite(n) &&
                        e.updateMaterialExport({
                          bpm: Math.max(20, Math.min(320, Math.round(n)))
                        });
                    },
                    className: "h-7 w-[54px] text-[11px] text-emerald-100"
                  })
                : u.jsx("input", {
                    type: "number",
                    min: 20,
                    max: 320,
                    step: 1,
                    value: e.previewBpmInputValue,
                    disabled: e.previewBpmDisabled,
                    onChange: (t) => {
                      const n = Number(t.currentTarget.value);
                      Number.isFinite(n) &&
                        e.updateMaterialExport({
                          bpm: Math.max(20, Math.min(320, Math.round(n)))
                        });
                    },
                    onPointerUp: (t) => t.currentTarget.blur(),
                    className:
                      "h-7 w-16 rounded border border-neutral-700 bg-neutral-950 px-2 text-right font-mono text-[11px] text-emerald-100 disabled:opacity-50"
                  }),
              u.jsx("span", {
                children: "BPM"
              })
            ]
          }),
          u.jsxs("label", {
            className: `flex items-center gap-1 rounded border border-neutral-700 bg-neutral-950/70 px-2 py-1 text-[11px] ${e.previewLoopToggleDisabled ? "text-neutral-500" : "text-neutral-200"}`,
            title: e.previewLoopToggleDisabled
              ? "Loop applies to the main preview and listening modes; this source uses its own playback path."
              : "Repeat the current preview or play it once.",
            children: [
              u.jsx("input", {
                type: "checkbox",
                checked: e.previewLoopEnabled,
                disabled: e.previewLoopToggleDisabled,
                onChange: (t) =>
                  e.updateMaterialExport({
                    loopPreview: t.currentTarget.checked
                  }),
                onPointerUp: (t) => t.currentTarget.blur(),
                className: "accent-emerald-500 disabled:opacity-40"
              }),
              u.jsx("span", {
                children: "Loop"
              })
            ]
          }),
          e.variant === "forge3" &&
            u.jsx(__F3564TransportTrim, {
              isPlaying: e.isPlaying,
              restartPreview: e.handlePlay
            }),
          e.sourceAssetPresent &&
            !e.donorHearingSelected &&
            u.jsx("div", {
              className:
                "flex items-center gap-1 rounded border border-neutral-700 bg-neutral-950/70 p-1 text-[10px] text-neutral-300",
              children: h6e.map((t) =>
                u.jsx(
                  "button",
                  {
                    type: "button",
                    onClick: () => e.setSourcePreviewMode(t.id),
                    className: `rounded px-2 py-1 ${e.sourcePreviewMode === t.id ? "bg-cyan-700 text-white" : "hover:bg-neutral-800"}`,
                    children: t.label
                  },
                  t.id
                )
              )
            }),
          e.variant !== "forge3" &&
            u.jsx("span", {
              className: "text-[10px] text-neutral-500 w-28 text-right",
              children: e.transportDurationLabel
            }),
          e.variant !== "forge3" &&
            u.jsx(__ForgeLegacyPlayheadTime, {
              format: e.formatActivePreviewTime
            }),
          e.variant !== "forge3" &&
            e.statusMessage &&
            u.jsx("div", {
              className: "max-w-64 truncate text-[10px] text-cyan-300",
              title: e.statusMessage,
              children: e.statusMessage
            }),
          !(e.variant === "forge3" || e.donorHearingSelected) &&
            u.jsx("button", {
              onClick: e.handleExport,
              disabled: e.rendering,
              className:
                "h-8 px-3 rounded bg-blue-700 hover:bg-blue-600 text-xs font-medium disabled:opacity-50",
              title:
                e.variant === "forge3"
                  ? "Export the edited Forge canvas plus JSON. This is different from the raw loop in Material Intake."
                  : "Export as WAV and JSON metadata and write to the material database",
              children: e.variant === "forge3" ? "💾 Canvas + JSON" : "💾 Export Material"
            })
        ]
      }),
      e.variant === "forge3" &&
        u.jsxs("div", {
          "data-forge-hearing-destinations": "v1",
          className:
            "flex flex-wrap items-center gap-2 border-t border-neutral-800 bg-neutral-950/70 px-4 py-2",
          children: [
            u.jsxs("button", {
              type: "button",
              "data-f318-export-target": "material",
              onClick: () => e.handleSendCurrentPreviewToXensonar("material"),
              disabled: e.rendering,
              className:
                "h-9 inline-flex items-center gap-2 rounded border border-cyan-400 bg-cyan-800 px-3 text-xs font-semibold text-white shadow-sm hover:bg-cyan-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50",
              children: [
                u.jsx("span", {
                  "aria-hidden": "true",
                  className: "text-base leading-none",
                  children: "📀"
                }),
                u.jsx("span", {
                  children: "Send to Material Track"
                })
              ]
            }),
            u.jsxs("button", {
              type: "button",
              "data-f318-export-target": "root",
              onClick: () => e.handleSendCurrentPreviewToXensonar("root"),
              disabled: e.rendering,
              className:
                "h-9 inline-flex items-center gap-2 rounded border border-violet-400 bg-violet-800 px-3 text-xs font-semibold text-white shadow-sm hover:bg-violet-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50",
              children: [
                u.jsxs("span", {
                  "aria-hidden": "true",
                  className: "relative inline-flex h-5 w-5 shrink-0 items-center justify-center",
                  children: [
                    u.jsx("span", {
                      className: "absolute h-4 w-4 rounded-full bg-white shadow-sm"
                    }),
                    u.jsx("span", {
                      className: "relative z-10 text-[17px] leading-none",
                      children: "🎼"
                    })
                  ]
                }),
                u.jsx("span", {
                  children: "Use as Root Follow Loop"
                })
              ]
            }),
            u.jsxs("button", {
              type: "button",
              "data-f318-export-target": "pink",
              onClick: () => e.handleSendCurrentPreviewToXensonar("pink"),
              disabled: e.rendering,
              className:
                "h-9 inline-flex items-center gap-2 rounded border border-pink-400 bg-pink-800 px-3 text-xs font-semibold text-white shadow-sm hover:bg-pink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50",
              children: [
                u.jsxs("span", {
                  "aria-hidden": "true",
                  className: "relative inline-flex h-5 w-5 shrink-0 items-center justify-center",
                  children: [
                    u.jsx("span", {
                      className: "absolute h-4 w-4 rounded-full bg-white shadow-sm"
                    }),
                    u.jsx("span", {
                      className: "relative z-10 text-[17px] leading-none",
                      children: "🎶"
                    })
                  ]
                }),
                u.jsx("span", {
                  children: "Send to Pink Track (Melodic Loop)"
                })
              ]
            }),
            null
          ]
        }),
      e.pendingAudioImport &&
        u.jsx(M6e, {
          pendingAudioImport: e.pendingAudioImport,
          audioPreviewCanvasRef: e.audioPreviewCanvasRef,
          rendering: e.rendering,
          closeAudioImport: e.closeAudioImport,
          updatePendingAudioImport: e.updatePendingAudioImport,
          handleConfirmAudioImport: e.handleConfirmAudioImport
        }),
      e.pendingImageImport &&
        u.jsx(w6e, {
          pendingImageImport: e.pendingImageImport,
          imagePreviewCanvasRef: e.imagePreviewCanvasRef,
          spectralWidth: e.spectralWidth,
          spectralHeight: e.spectralHeight,
          rendering: e.rendering,
          closeImageImport: e.closeImageImport,
          updatePendingImageImport: e.updatePendingImageImport,
          handleConfirmImageImport: e.handleConfirmImageImport
        })
    ]
  });
}
function __ForgeLegacyPlayheadTime({ format }) {
  const p = pe((Fe) => Fe.playheadPosition);
  return u.jsxs("span", {
    className: "text-xs font-mono text-gray-400 w-24 text-right",
    children: [format(p), " / ", format(1)]
  });
}
const C6e = P.forwardRef(function (
  { variant: t = "legacy", forge3AudioMode: n = "classic", onChangeForge3AudioMode: r },
  a
) {
  const __forgeVisible = P.useContext(__ForgeWorkspaceVisibility);
  const __donorRoutingState = P.useSyncExternalStore(
    __ForgeDonorRoutingF317.subscribe,
    __ForgeDonorRoutingF317.getSnapshot,
    __ForgeDonorRoutingF317.getSnapshot
  );
  const __f31PlayRef = P.useRef(null);
  const __f333HybridStatus = P.useSyncExternalStore(
    __F352Runtime.subscribe,
    __F352Runtime.getSnapshot,
    __F352Runtime.getSnapshot
  );
  const __f333CachedRevision = P.useSyncExternalStore(
    __f333CacheReadySubscribe,
    __f333CacheReadySnapshot,
    __f333CacheReadySnapshot
  );
  const __f333TransportTuning = P.useSyncExternalStore(
    __F3564Master.subscribe,
    __F3564Master.getSnapshot,
    __F3564Master.getSnapshot
  ).tuning;
  const o = cU(),
    i = pe((Fe) => Fe.spectralData),
    s = pe((Fe) => Fe.synthMode),
    l = pe((Fe) => Fe.waveformMix),
    c = pe((Fe) => Fe.isPlaying),
    d = pe((Fe) => Fe.setIsPlaying),
    f = pe((Fe) => Fe.setPlayheadPosition),
    b = pe((Fe) => Fe.setShowPlayheadMarker);
  P.useEffect(() => {
    if (!o.selected) return;
    const Fe = o.phase === "playing" && o.auditionKind === "carrier";
    (d(Fe), b(Fe), Fe || f(0));
  }, [o.selected, o.phase, o.auditionKind, d, b, f]);
  const g = pe((Fe) => Fe.pushUndo),
    y = pe((Fe) => Fe.triggerRender),
    [x, __setDebouncedRev] = P.useState(() => pe.getState().renderVersion),
    A = pe((Fe) => Fe.materialExport),
    M = pe((Fe) => Fe.updateMaterialExport),
    v = pe((Fe) => Fe.basisHearingTransportBridge),
    w = pe((Fe) => Fe.sourceAsset),
    R = pe((Fe) => Fe.setSourceAsset),
    k = pe((Fe) => Fe.sourcePreviewMode),
    I = pe((Fe) => Fe.setSourcePreviewMode),
    E = pe((Fe) => Fe.sourceAssetContext),
    F = pe((Fe) => Fe.activeMediatedBody),
    L = pe((Fe) => Fe.carrierIntegralSelection),
    B = pe((Fe) => Fe.carrierIntegralSynthLab),
    O = pe((Fe) => Fe.carrierIntegralHarmonicXplore),
    T = pe((Fe) => Fe.createProjectSnapshot);
  P.useEffect(() => {
    let timer = 0,
      lastRev = pe.getState().renderVersion;
    const sync = () => {
      const rv = pe.getState().renderVersion;
      if (rv === lastRev) return;
      lastRev = rv;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = 0;
        __setDebouncedRev(pe.getState().renderVersion);
      }, 120);
    };
    const unsub = pe.subscribe(sync);
    return () => {
      unsub();
      if (timer) window.clearTimeout(timer);
    };
  }, []);
  const __f333DonorListening =
      t === "forge3"
        ? ["donor", "hybrid", "donor-pending"].includes(__f333Route(pe.getState()))
        : !!o.selected,
    _ = P.useMemo(
      () =>
        Xje({
          donorSelected: __f333DonorListening,
          variant: t,
          hasSourceAsset: !!w,
          sourcePreviewMode: k,
          sourceAssetContext: E,
          carrierIntegralSelection: L,
          carrierIntegralSynthLab: B,
          carrierIntegralHarmonicXplore: O,
          renderVersion: x,
          synthMode: s,
          waveformMix: l,
          materialExport: A
        }),
      [
        O,
        L,
        B,
        __f333DonorListening,
        A.bars,
        A.bpm,
        A.beatsPerBar,
        A.loopPreview,
        x,
        w,
        k,
        E,
        s,
        t,
        l
      ]
    ),
    {
      previewDurationSec: G,
      previewPlaybackRate: j,
      previewRenderRouteKind: N,
      previewRenderCanAutoAfterPaint: W,
      previewLoopAppliesToCurrentRoute: V,
      previewLoopEnabled: U,
      currentPreviewPreparedToken: H,
      currentPreviewRequest: q
    } = _,
    [K, Y] = P.useState(!1),
    [J, Z] = P.useState(0),
    te = P.useRef(0),
    [X, Q] = P.useState(""),
    {
      pendingImageImport: ne,
      pendingAudioImport: ee,
      fileInputRef: ie,
      imagePreviewCanvasRef: de,
      audioPreviewCanvasRef: oe,
      closeImageImport: ue,
      closeAudioImport: fe,
      handleImportFile: he,
      handleConfirmAudioImport: re,
      handleConfirmImageImport: le,
      updatePendingImageImport: Ae,
      updatePendingAudioImport: ce
    } = p6e({
      variant: t,
      spectralData: i,
      isPlaying: c,
      setIsPlaying: d,
      pushUndo: g,
      setSourceAsset: R,
      setSourcePreviewMode: I,
      setPlayheadPosition: f,
      setShowPlayheadMarker: b,
      triggerRender: y,
      setWorkflowBusy: Y,
      setWorkflowProgress: Z,
      setStatusMessage: Q
    }),
    ge = P.useRef(null),
    {
      discardRoomPreview: __f449DropPrepared,
      previewSessionDriver: Ce,
      getSessionState: Re,
      transportPrewarmState: se,
      getTransportPreparedPayload: xe,
      rememberTransportPreparedPayload: Be,
      clearTransportPreparedPayload: Ie,
      setTransportPreparedRequestKey: Qe,
      setTransportPrewarmRendering: Ne,
      setTransportPrewarmProgress: Ue,
      isSerialPrewarmInFlight: Ye,
      beginTransportSerialPrewarmRun: Ve,
      finishTransportSerialPrewarmRun: tt,
      requestTransportSerialPrewarmRerun: dt,
      requestTransportSerialPrewarmRerunIfInFlight: gt,
      hasSerialPrewarmRerun: Ge,
      consumeSerialPrewarmRerun: Te,
      beginTransportPrewarmSchedule: rt,
      isCurrentTransportPrewarmSchedule: lt,
      setTransportPrewarmTimer: ut,
      clearTransportPrewarmTimer: at
    } = $K(),
    qe = se.preparedRequestKey,
    mt = se.prewarmRendering,
    It = se.prewarmProgress,
    Ct = Yje({
      spectralData: i,
      synthMode: s,
      waveformMix: l,
      preview: _,
      carrierIntegralSelection: L,
      carrierIntegralSynthLab: B,
      carrierIntegralHarmonicXplore: O,
      previewBpm: A.bpm
    }),
    St = P.useRef(Ct);
  St.current = Ct;
  const { getQuietWindowState: At } = s6e(__forgeVisible);
  const retryPrewarm = P.useRef(/** @type {(() => void) | null} */ (null));
  P.useEffect(() => {
    if (t === "forge3" && !__forgeVisible) __f449DropPrepared();
  }, [t, __forgeVisible, __f449DropPrepared]);
  (P.useImperativeHandle(
    a,
    () => ({
      openImageImportDialog: () => {
        t === "forge3" && ie.current?.click();
      }
    }),
    [t]
  ),
    P.useEffect(() => {
      if (t !== "forge3") return;
      if (__f334TransferNotice && __f333ReadCarrier(pe.getState().spectralData))
        Q(__f334TransferNotice);
      const notice = (event) => Q(event.detail);
      window.addEventListener(__f334NoticeEvent, notice);
      return () => window.removeEventListener(__f334NoticeEvent, notice);
    }, [t]));
  const Et = P.useCallback(() => {
    if (!retryPrewarm.current || (t === "forge3" && !__forgeWorkspaceVisible)) return;
    Ve() &&
      (async () => {
        try {
          do {
            Te();
            const Fe = St.current;
            if (Fe.routeKind === "none") break;
            if (At(Fe.routeKind).blocked) {
              retryPrewarm.current?.();
              return;
            }
            const pt = n0({
                identity: {
                  requestKey: Fe.token,
                  routeKind: Fe.routeKind
                },
                reason: "after-paint-preview",
                loopPreview: U
              }),
              an = () => {
                const Yt = St.current;
                return Yt.token === Fe.token && Yt.routeKind === Fe.routeKind;
              };
            if (!Ce.beginPrewarm(pt)) {
              dt();
              continue;
            }
            (Qe((Yt) => (Yt === Fe.token ? null : Yt)),
              Fe.routeKind !== "basis-hearing" && Ie(),
              Ne(!0),
              Ue(0.035),
              Q(
                uA({
                  routeKind: Fe.routeKind,
                  phase: "start"
                })
              ),
              await /** @type {Promise<void>} */ (new Promise((Yt) => window.requestAnimationFrame(() => Yt()))),
              await new Promise((Yt) => window.setTimeout(Yt, 0)));
            // A gesture or edit can arrive while the progress indicator is painting.
            if (!retryPrewarm.current || !an() || !Ce.isCurrentRequest(pt)) return;
            if (At(Fe.routeKind).blocked) {
              Ce.schedule(pt);
              Ne(!1);
              Ue(0);
              retryPrewarm.current();
              return;
            }
            const Pt = Fe.routeKind === "basis-hearing" ? T() : null,
              Dn =
                Fe.routeKind === "basis-hearing" && t !== "forge3"
                  ? await EK({
                      snapshot: Pt,
                      machineId: Fe.machineId,
                      selection: Fe.selection,
                      synthLab: Fe.synthLab,
                      harmonicXplore: Fe.harmonicXplore,
                      previewBpm: Fe.previewBpm,
                      previewGain: 1,
                      previewPitchSemitones: __f3565PitchSemis(),
                      onRenderProgress: (Yt) => {
                        an() && (Ce.reportProgress(pt, Yt), Ue(Math.max(0.035, Yt)));
                      }
                    })
                  : await __f333RenderCurrent(pe.getState(), {
                      onProgress: (Yt) => {
                        an() && (Ce.reportProgress(pt, Yt), Ue(Math.max(0.035, Yt)));
                      }
                    }),
              er = St.current;
            if (er.token !== Fe.token || er.routeKind !== Fe.routeKind) {
              (Ce.markStale(pt),
                dt(),
                Ne(!1),
                Ue(0),
                Q(
                  uA({
                    routeKind: Fe.routeKind,
                    phase: "stale"
                  })
                ));
              continue;
            }
            const yn = !("warmed" in Dn) || Dn.warmed !== !1;
            (yn && Ce.markReady(pt, "cacheHit" in Dn ? !!Dn.cacheHit : !1),
              Ue(yn ? 1 : 0),
              Ge() ||
                (yn
                  ? (Qe(Fe.token), Fe.routeKind === "basis-hearing" && Pt && Be(Fe.token, Pt))
                  : Ie(Fe.token),
                Q(
                  uA({
                    routeKind: Fe.routeKind,
                    phase: yn ? "ready" : "unprepared",
                    rendered: !!Dn.rendered
                  })
                )),
              Ge() ||
                window.setTimeout(() => {
                  !Ye() && !Ge() && Q("");
                }, 900));
          } while (Ge());
        } catch (Fe) {
          (Ce.markError(
            n0({
              identity: {
                requestKey: St.current.token,
                routeKind: St.current.routeKind
              },
              reason: "after-paint-preview",
              loopPreview: U
            }),
            Fe instanceof Error ? Fe.message : String(Fe)
          ),
            console.warn("SpectralForge serial preview render failed:", Fe),
            Ue(0),
            Q(
              uA({
                routeKind: St.current.routeKind,
                phase: "failed"
              })
            ),
            window.setTimeout(() => Q(""), 1600));
        } finally {
          if (tt()) {
            retryPrewarm.current?.();
            return;
          }
          window.setTimeout(() => {
            !Ye() && !Ge() && Ne(!1);
          }, 140);
        }
      })();
  }, [Te, T, Ge, Ye, Ve, tt, U, Ce, dt, t, At]);
  P.useEffect(() => {
    if (t === "forge3" && !__forgeVisible) {
      at();
      return;
    }
    if (!W) {
      N === "basis-hearing" && L.machineId === "raw-darkpsy-oscillator" && Q("");
      return;
    }
    if (c || K || (N === "spectral" && x <= 0)) return;
    if (
      zB({
        currentRequest: q,
        preparedRequestKey: qe
      })
    ) {
      const Pt = n0({
        identity: q,
        reason: "transport-prepared-cache-hit",
        loopPreview: U
      });
      (Ce.schedule(Pt), Ce.markReady(Pt, !0), at(), Te(), Ne(!1), Ue(1));
      return;
    }
    (Ie(), at());
    const Fe = rt();
    (Ce.schedule(
      n0({
        identity: q,
        reason: "after-paint-preview",
        loopPreview: U
      })
    ),
      Qe((Pt) => (Pt === H ? null : Pt)),
      gt(),
      Ne(!1),
      Ue(0),
      Q(
        N === "basis-hearing"
          ? "Interpretation queued · waiting for controls to settle"
          : "Preview queued · renders after two seconds of tool idle time"
      ));
    const pt = At(N),
      an = () => {
        if (!lt(Fe) || c || K) return;
        const Pt = At(N);
        if (Pt.blocked) {
          (Q(C_e(N, Pt.pointerDown)),
            ut(window.setTimeout(an, Math.max(Pt.retryDelayMs, Pt.remainingQuietMs))));
          return;
        }
        (ut(null), Et());
      };
    retryPrewarm.current = () => {
      const quiet = At(N);
      ut(window.setTimeout(an, Math.max(quiet.retryDelayMs, quiet.remainingQuietMs)));
    };
    return (
      ut(window.setTimeout(an, pt.firstDelayMs)),
      () => {
        retryPrewarm.current = null;
        at();
      }
    );
  }, [rt, Ie, at, H, q, At, lt, c, W, U, Ce, qe, N, x, K, Et, ut, __forgeVisible, t]);
  const Se = P.useCallback(
      () =>
        Vt.getSnapshot().selected
          ? G
          : w && k === "sourceFull"
            ? Math.max(0.05, w.originalDuration)
            : w && k === "sourceWindow"
              ? Math.max(0.05, w.importDurationSec)
              : G,
      [G, w, k]
    ),
    be = P.useCallback(
      async (forceRestart = false) => {
        if (
          forceRestart !== true &&
          typeof __ForgeTransferTransport !== "undefined" &&
          __ForgeTransferTransport.stop()
        ) {
          __f31PlayRef.current = null;
          Y(false);
          Z(0);
          d(false);
          b(false);
          return;
        }
        if (__f31PlayRef.current && forceRestart !== true) {
          __f333Stop();
          __f31PlayRef.current = null;
          Y(false);
          Z(0);
          d(false);
          b(false);
          return;
        }
        if (forceRestart === true) {
          __f333Stop();
          d(false);
          b(false);
          f(0);
        } else if (c || Vt.getSnapshot().phase === "playing") {
          __f333Stop();
          d(false);
          b(false);
          f(0);
          return;
        }
        Id.stop();
        globalThis.__XenWaveUIW01?.stopAllAudio?.();
        const ticket = {};
        __f31PlayRef.current = ticket;
        const epoch = __f333Epoch;
        Y(true);
        Q("Preparing listening mode …");
        const warming = Re();
        te.current =
          warming.kind === "prewarming" && warming.requestKey === St.current.token
            ? Math.max(0.02, warming.progress)
            : 0.02;
        Z(te.current);
        try {
          // Let the initial busy/fill state paint before cold synchronous setup.
          // A finished PCM cache needs no extra frame or simulated loading.
          if (!__f333CachedPreviewReady(pe.getState())) {
            await new Promise((resolve) =>
              window.requestAnimationFrame(() => window.setTimeout(resolve, 0))
            );
            if (epoch !== __f333Epoch || __f31PlayRef.current !== ticket) return;
          }
          const played = await __f333PlayCurrent(pe.getState(), {
            audioMode: n,
            fromPosition: pe.getState().playheadPosition,
            onProgress: (p) => {
              if (epoch !== __f333Epoch || __f31PlayRef.current !== ticket) return;
              te.current = p;
              Z(p);
            },
            onPosition: (p) => f(p),
            onEnd: () => {
              d(false);
              b(false);
              f(0);
            }
          });
          if (epoch !== __f333Epoch) return;
          d(played);
          b(played);
          Q(
            played
              ? __f333CurrentLabel(pe.getState())
              : "The figure has changed; please play again."
          );
        } catch (error) {
          if (epoch === __f333Epoch) {
            d(false);
            b(false);
            Q(error instanceof Error ? error.message : "Preview failed");
          }
        } finally {
          if (__f31PlayRef.current === ticket) {
            __f31PlayRef.current = null;
            Y(false);
            Z(0);
          }
        }
      },
      [c, n, d, b, f, Re]
    ),
    ve = P.useCallback(() => {
      __f333Stop();
      __f31PlayRef.current = null;
      Y(false);
      Z(0);
      Q("");
      const Fe = ge.current;
      (Fe && (Ce.markPlayEnded(Fe), (ge.current = null)), d(!1), f(0), b(!1));
    }, [Ce, d, f, b]),
    {
      handleDownloadCurrentPreview: Je,
      handleSendCurrentPreviewToXensonar: Oe,
      handleExport: Xe
    } = x6e({
      variant: t,
      forge3AudioMode: n,
      activeMediatedBody: F,
      previewDurationSec: G,
      sourceAsset: w,
      sourcePreviewMode: k,
      sourceAssetContext: E,
      spectralData: i,
      synthMode: s,
      waveformMix: l,
      materialExport: A,
      getActivePreviewDuration: Se,
      setWorkflowBusy: Y,
      setWorkflowProgress: Z,
      setStatusMessage: Q
    }),
    it = (Fe) => b6e(Fe, Se()),
    Ze = __f333WorkingSource(pe.getState()),
    st = D4e(Ze),
    ft = A6e({
      undoBadgeLabel: "Undo: Workbench",
      sourceAssetContext: E,
      forge3BodyActive: Ze,
      forge3BodyLabel: st
    }),
    Ot = v6e({
      routeKind: N,
      bridgeRequestKey: v.requestKey,
      currentRequestKey: H,
      bridgeMachineId: v.machineId,
      currentMachineId: L.machineId,
      bridgePhase: v.phase,
      bridgeProgress: v.progress,
      isPlaying: c
    }),
    un = F_e({
      currentRequest: q,
      preparedRequestKey: qe,
      rendering: K,
      renderProgress: J,
      prewarmRendering: mt,
      prewarmProgress: It,
      isPlaying: c,
      sessionState: Re()
    }),
    __f333PcmCached = P.useMemo(
      () => t === "forge3" && __forgeVisible && __f333CachedPreviewReady(pe.getState()),
      [
        t,
        __forgeVisible,
        __f333HybridStatus,
        __f333CachedRevision,
        __f333TransportTuning,
        x,
        s,
        l,
        L,
        B,
        O,
        A.bars,
        A.bpm,
        A.beatsPerBar,
        w,
        k,
        E,
        o.selected,
        o.modelRevision,
        __F35611DonorIntent
      ]
    ),
    Xt = !!o.selected && o.phase === "rendering",
    hn =
      !!o.selected &&
      !!o.preparedFigureKey &&
      o.preparedFigureRenderVersion === x &&
      o.phase !== "rendering",
    fn =
      t === "forge3"
        ? o.selected && __f333Route(pe.getState()) === "donor"
          ? hn
          : __f333PcmCached
        : un.readyForImmediatePlay,
    Ut = Xt || (!fn && (un.renderFillActive || Ot.fillActive)),
    He = Xt
      ? Math.max(2, Math.min(99, Math.round(o.renderProgress * 100)))
      : Ot.fillActive
        ? Ot.fillPercent
        : un.renderFillPercent,
    _e = g6e({
      renderFillActive: Ut,
      renderFillPercent: He,
      isPlaying: c,
      rendering: K,
      previewReadyForImmediatePlay: fn,
      previewRenderRouteKind: N
    }),
    ot = S6e({
      variant: t,
      hasSourceAsset: !!w,
      sourcePreviewMode: k,
      previewDurationSec: G,
      sourceOriginalDuration: w?.originalDuration,
      sourceImportStartSec: w?.importStartSec,
      sourceImportDurationSec: w?.importDurationSec
    }),
    kt = Number.isFinite(A.bpm) ? Math.round(A.bpm) : 108,
    Ke = !!w && k !== "forge",
    Mt = !V;
  // Clear the previous synthesis status when the hearing mode changes: a stale Emilia label is not Donor state.
  P.useEffect(() => {
    if (t !== "forge3") return;
    const clear = () => Q("");
    window.addEventListener("xensonar:forge:listening-choice", clear);
    return () => window.removeEventListener("xensonar:forge:listening-choice", clear);
  }, [t, Q]);
  const __transportRef = P.useRef(null);
  __transportRef.current = {
    play: be,
    stop: ve,
    activate: () => {
      const busy = K || __donorRoutingState.phase === "applying" || o.phase === "analyzing";
      return busy ? ve() : be();
    }
  };
  P.useEffect(
    () =>
      t === "forge3" && __forgeVisible
        ? __ForgeTransportAccess.attach({
            play: () => __transportRef.current?.play?.(),
            stop: () => __transportRef.current?.stop?.(),
            activate: () => __transportRef.current?.activate?.()
          })
        : undefined,
    [t, __forgeVisible]
  );
  P.useEffect(() => {
    if (t === "forge3" && __forgeVisible)
      __ForgeTransportAccess.update({
        phase: K || Ut ? "preparing" : c || o.phase === "playing" ? "playing" : "idle",
        progress: He,
        ready: fn
      });
  }, [t, K, Ut, c, o.phase, He, fn, __forgeVisible]);
  return u.jsx(R6e, {
    materialExport: A,
    variant: t,
    forge3AudioMode: n,
    onChangeForge3AudioMode: r,
    fileInputRef: ie,
    handleImportFile: he,
    handlePlay: be,
    handleStop: ve,
    isPlaying: c || o.phase === "playing",
    rendering: K || __donorRoutingState.phase === "applying" || o.phase === "analyzing",
    renderFillActive: Ut,
    renderFillPercent: He,
    donorHearingPhase: o.phase,
    donorHearingSelected: !!o.selected,
    playButtonView:
      N === "basis-hearing" && !W && !c && !K && !fn
        ? {
            ..._e,
            title: "Listen · rendering starts on Play",
            screenReaderLabel: "Listen"
          }
        : _e,
    forge3TransportBadges: ft,
    handleSendCurrentPreviewToXensonar: Oe,
    handleDownloadCurrentPreview: Je,
    setPlayheadPosition: f,
    setShowPlayheadMarker: b,
    previewBpmInputValue: kt,
    previewBpmDisabled: Ke,
    updateMaterialExport: M,
    previewLoopToggleDisabled: Mt,
    previewLoopEnabled: U,
    sourceAssetPresent: !!w,
    workingSource: __f333WorkingSource(pe.getState()),
    sourcePreviewMode: k,
    setSourcePreviewMode: I,
    transportDurationLabel: ot,
    formatActivePreviewTime: it,
    statusMessage: X,
    handleExport: Xe,
    pendingAudioImport: ee,
    audioPreviewCanvasRef: oe,
    closeAudioImport: fe,
    updatePendingAudioImport: ce,
    handleConfirmAudioImport: re,
    pendingImageImport: ne,
    imagePreviewCanvasRef: de,
    spectralWidth: i.width,
    spectralHeight: i.height,
    closeImageImport: ue,
    updatePendingImageImport: Ae,
    handleConfirmImageImport: le
  });
});

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
function xi({
  tone: e = "neutral",
  active: t = !1,
  pending: n = !1,
  success: r = !1,
  disabled: a = !1,
  className: o = "",
  children: i,
  onClick: s,
  title: helpTitle
}) {
  const l = {
      neutral: "border-neutral-700 text-neutral-100 hover:bg-neutral-900",
      cyan: "border-cyan-700 text-cyan-100 hover:bg-cyan-950/30",
      violet: "border-violet-700 text-violet-100 hover:bg-violet-950/30",
      emerald: "border-emerald-700 text-emerald-100 hover:bg-emerald-950/30",
      amber: "border-amber-700 text-amber-100 hover:bg-amber-950/30",
      pink: "border-pink-600 text-pink-100 hover:bg-pink-950/30"
    },
    c = {
      neutral: "bg-neutral-800/90 shadow-[0_0_0_1px_rgba(255,255,255,0.06)]",
      cyan: "bg-cyan-950/60 shadow-[0_0_0_1px_rgba(34,211,238,0.38)]",
      violet: "bg-violet-950/60 shadow-[0_0_0_1px_rgba(168,85,247,0.4)]",
      emerald: "bg-emerald-950/65 shadow-[0_0_0_1px_rgba(16,185,129,0.42)]",
      amber: "bg-amber-950/60 shadow-[0_0_0_1px_rgba(245,158,11,0.4)]",
      pink: "bg-pink-950/60 shadow-[0_0_0_1px_rgba(236,72,153,0.42)]"
    };
  return u.jsx("button", {
    type: "button",
    onClick: s,
    disabled: a,
    title: helpTitle,
    className: `rounded border px-3 py-2 transition ${l[e]} ${t || n || r ? c[e] : ""} ${a ? "opacity-40" : ""} ${o}`,
    children: u.jsxs("span", {
      className: "inline-flex items-center gap-2",
      children: [
        u.jsx("span", { children: i }),
        n ? u.jsx("span", { className: "text-[11px] opacity-80", children: "…" }) : null,
        !n && r ? u.jsx("span", { className: "text-[11px] text-emerald-300", children: "✓" }) : null
      ]
    })
  });
}
const Jk = 0.05,
  Yb = 0.001,
  r0 = (/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) => Math.max(t, Math.min(n, e)),
  P6e = (/** @type {Xen.SourceAsset} */ e) => (e.sampleRate <= 0 ? 0 : e.monoSamples.length / e.sampleRate),
  O_ = (e, /** @type {number} */ t) => {
    const n = Math.max(Jk, Math.min(Math.max(Jk, t), e.durationSec)),
      r = r0(e.startSec, 0, Math.max(0, t - n));
    return { startSec: r, durationSec: Math.min(n, Math.max(Jk, t - r)) };
  },
  __ = (e) => e.startSec + e.durationSec;
class I6e {
  /** @type {AudioContext | null} */
  ctx = null;
  /** @type {AudioBufferSourceNode | null} */
  sourceNode = null;
  /** @type {GainNode | null} */
  gainNode = null;
  /** @type {any} */
  rawPreviewAsset = null;
  playing = !1;
  oneShot = !1;
  playbackStartedAtCtxSec = 0;
  playbackLoopStartSec = 0;
  playbackLoopDurationSec = 0;
  playbackInitialAbsoluteSec = 0;
  assetDurationSec = 0;
  _clkSmoothElapsed = 0;
  /** @type {any} */
  _vclk = null;
  getContext() {
    if (!this.ctx || this.ctx.state === "closed") {
      if (typeof globalThis.__xenCreateForgePreviewAudioContext === "function") {
        this.ctx = globalThis.__xenCreateForgePreviewAudioContext();
      } else {
        const isElectron = globalThis.__xenDesktopRuntime === "electron";
        const cfgSec = Number(globalThis.__XenDesktop?.audioBuffer?.playbackLatencySec);
        const hint = Math.max(0.15, Math.min(0.25, Number.isFinite(cfgSec) && cfgSec > 0 ? cfgSec : 0.15));
        try {
          this.ctx = isElectron
            ? new AudioContext({ latencyHint: hint })
            : new AudioContext({ latencyHint: "playback", sampleRate: 44100 });
        } catch {
          this.ctx = new AudioContext();
        }
        if (isElectron) this.ctx.__xenSkipDesktopTap = !0;
      }
    }
    __xenForgePreviewIdle(this).schedule();
    return this.ctx;
  }
  isPlaying() {
    return this.playing;
  }
  _resetClockAnchor(/** @type {number} */ startCtxSec) {
    const p = performance.now() * 0.001,
      lead =
        this.ctx && Number.isFinite(startCtxSec)
          ? Math.max(0, startCtxSec - this.ctx.currentTime)
          : 0;
    this._clkStartPerf = p + lead;
    this._clkLastPerf = p;
    this._clkSmoothElapsed = 0;
    this._clkRate = 1;
    const vc = globalThis.__XenVisualClock;
    this._vclk = vc && this.ctx ? vc.create(this.ctx, startCtxSec) : null;
  }
  _smoothElapsedSec(rafMs) {
    const ctx = this.ctx,
      vc = globalThis.__XenVisualClock;
    if (vc && this._vclk) {
      const stepFn = vc.stepAudible || vc.step;
      const v = stepFn(this._vclk, ctx, this.playbackStartedAtCtxSec, rafMs);
      this._clkSmoothElapsed = v;
      return v;
    }
    const ctxNow = /** @type {NonNullable<typeof ctx>} */ (ctx).currentTime,
      ctxElapsed = Math.max(0, ctxNow - this.playbackStartedAtCtxSec),
      perfNow = (Number.isFinite(rafMs) ? rafMs : performance.now()) * 0.001;
    if (/** @type {NonNullable<typeof ctx>} */ (ctx).state !== "running") {
      this._clkLastPerf = perfNow;
      this._clkSmoothElapsed = ctxElapsed;
      this._clkRate = 1;
      return ctxElapsed;
    }
    if (perfNow < /** @type {number} */ (this._clkStartPerf)) {
      this._clkLastPerf = perfNow;
      this._clkSmoothElapsed = 0;
      return 0;
    }
    const prev = Math.max(/** @type {number} */ (this._clkStartPerf), /** @type {number} */ (this._clkLastPerf)),
      dt = Math.max(0, Math.min(0.1, perfNow - prev));
    this._clkLastPerf = perfNow;
    let next = this._clkSmoothElapsed + dt * this._clkRate;
    const err = ctxElapsed - next;
    if (err > 0.35 || err < -1.5) {
      next = ctxElapsed;
      this._clkRate = 1;
    } else if (err < -0.04) {
      this._clkRate = Math.max(0.25, Math.min(0.95, 1 + err * 2));
      next = Math.max(this._clkSmoothElapsed, this._clkSmoothElapsed + dt * this._clkRate);
    } else if (err > 0.04) {
      this._clkRate = Math.max(1.02, Math.min(1.4, 1 + err * 1.2));
      next = Math.max(this._clkSmoothElapsed, this._clkSmoothElapsed + dt * this._clkRate);
    } else {
      this._clkRate = 1;
    }
    this._clkSmoothElapsed = next;
    return next;
  }
  _exactPlaybackPositionSec(/** @type {number} */ atCtxSec) {
    if (!this.playing || !this.ctx || this.playbackLoopDurationSec <= 0) return null;
    const nowSec = Number.isFinite(atCtxSec) ? atCtxSec : this.ctx.currentTime,
      t = Math.max(0, nowSec - this.playbackStartedAtCtxSec);
    if (this.oneShot) return Math.min(this.assetDurationSec, this.playbackInitialAbsoluteSec + t);
    const n = this.playbackLoopStartSec,
      r = this.playbackLoopDurationSec,
      a = r0(this.playbackInitialAbsoluteSec - n, 0, Math.max(0, r - Yb));
    return n + ((a + t) % r);
  }
  getPlaybackPositionSec(rafMs) {
    if (!this.playing || !this.ctx || this.playbackLoopDurationSec <= 0) return null;
    const t = this._smoothElapsedSec(rafMs);
    if (this.oneShot) return Math.min(this.assetDurationSec, this.playbackInitialAbsoluteSec + t);
    const n = this.playbackLoopStartSec,
      r = this.playbackLoopDurationSec,
      a = r0(this.playbackInitialAbsoluteSec - n, 0, Math.max(0, r - Yb));
    return n + ((a + t) % r);
  }
  getPlaybackOffsetSec(rafMs) {
    const t = this.getPlaybackPositionSec(rafMs);
    return t == null || this.playbackLoopDurationSec <= 0
      ? null
      : r0(t - this.playbackLoopStartSec, 0, Math.max(0, this.playbackLoopDurationSec - Yb));
  }
  async playLoop(t, n, r = 0) {
    this.stop();
    globalThis.__XenWaveUIW01?.stopAllAudio?.();
    const __generation = this.previewGeneration,
      __wasCold = !this.ctx || this.ctx.state !== "running",
      a = this.getContext();
    if (
      !(await __xenForgePreviewIdle(this).ready(a, () => this.previewGeneration === __generation))
    )
      return false;
    if (this.previewGeneration !== __generation) return false;
    if (this.sourceNode) {
      try {
        this.sourceNode.onended = null;
        this.sourceNode.stop();
      } catch {}
      try {
        this.sourceNode.disconnect();
      } catch {}
      this.sourceNode = null;
    }
    const o = P6e(t),
      i = O_(n, o),
      s = Math.min(o, __(i)),
      d = __xenRawLoopBuffer(a, t),
      sr = d.sampleRate || t.sampleRate || 44100,
      a0 = Math.max(0, Math.min(Math.max(0, d.length - 1), Math.round(i.startSec * sr))),
      b0 = Math.max(a0 + 1, Math.min(d.length, Math.round(s * sr))),
      lsSec = a0 / sr,
      leSec = b0 / sr,
      ldSec = Math.max(Yb, leSec - lsSec),
      l = r0(r, 0, Math.max(0, ldSec - Yb)),
      c = r0(lsSec + l, 0, Math.max(0, o - Yb)),
      cached = __xenSeamRegionGet(d, a0, b0);
    const p = a.createBufferSource();
    if (cached?.buf) {
      ((p.buffer = cached.buf),
        (p.loop = !0),
        (p.loopStart = 0),
        (p.loopEnd = cached.buf.duration),
        (p.__seamRegion = !0),
        (this.seamTest = cached.test));
    } else {
      ((p.buffer = d), (p.loop = !0), (p.loopStart = lsSec), (p.loopEnd = leSec));
      if (cached) {
        p.__seamCachedClean = !0;
        this.seamTest = cached.test;
      }
    }
    const f = a.createGain();
    f.gain.value = globalThis.__XenForgeRawGain?.forAsset(t) ?? 1;
    p.__fade = a.createGain();
    p.__stopFade = a.createGain();
    p.__stopFade.gain.value = 1;
    const __hasRamp =
      typeof p.__fade.gain?.setValueAtTime === "function" &&
      typeof p.__fade.gain?.linearRampToValueAtTime === "function";
    if (__hasRamp) p.__fade.gain.value = 0;
    (p.connect(p.__fade),
      p.__fade.connect(p.__stopFade),
      p.__stopFade.connect(f),
      f.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(a) || a.destination));
    const __isDesk = globalThis.__xenDesktopRuntime === "electron",
      __lead =
        __wasCold || a.currentTime < 0.05 ? (__isDesk ? 0.055 : 0.025) : __isDesk ? 0.02 : 0.008,
      __t0 = a.currentTime + __lead;
    if (__hasRamp) {
      p.__fade.gain.setValueAtTime(0, __t0);
      p.__fade.gain.linearRampToValueAtTime(1, __t0 + 0.01);
    }
    (p.start(__t0, p.__seamRegion ? r0(c - lsSec, 0, Math.max(0, cached.buf.duration - 1e-4)) : c),
      (this.sourceNode = p),
      (this.gainNode = f),
      (this.rawPreviewAsset = t),
      (this.__seamFull = d),
      (this.__seamAsset = t),
      (this.playing = !0),
      (this.oneShot = !1),
      (this.assetDurationSec = o),
      (this.playbackStartedAtCtxSec = __t0),
      this._resetClockAnchor(__t0),
      (this.playbackLoopStartSec = lsSec),
      (this.playbackLoopDurationSec = ldSec),
      (this.playbackInitialAbsoluteSec = c),
      (p.onended = () => {
        if (this.sourceNode === p) {
          try {
            p.__fade?.disconnect();
          } catch {}
          try {
            p.__stopFade?.disconnect();
          } catch {}
          ((this.sourceNode = null),
            (this.gainNode = null),
            (this.rawPreviewAsset = null),
            (this.playing = !1),
            (this.oneShot = !1),
            (this.playbackStartedAtCtxSec = 0),
            this._resetClockAnchor(0),
            (this.playbackLoopStartSec = 0),
            (this.playbackLoopDurationSec = 0),
            (this.playbackInitialAbsoluteSec = 0),
            (this.assetDurationSec = 0),
            __xenForgePreviewIdle(this).schedule(),
            globalThis.dispatchEvent?.(new CustomEvent("xensonar:forge:raw-preview-state")));
        }
      }));
  }
  async playOnceFrom(t, startSec = 0) {
    this.stop();
    globalThis.__XenWaveUIW01?.stopAllAudio?.();
    const __generation = this.previewGeneration,
      __wasCold = !this.ctx || this.ctx.state !== "running",
      a = this.getContext();
    if (
      !(await __xenForgePreviewIdle(this).ready(a, () => this.previewGeneration === __generation))
    )
      return false;
    if (this.previewGeneration !== __generation) return false;
    if (this.sourceNode) {
      try {
        this.sourceNode.onended = null;
        this.sourceNode.stop();
      } catch {}
      try {
        this.sourceNode.disconnect();
      } catch {}
      this.sourceNode = null;
    }
    const o = P6e(t);
    if (o <= 0) return false;
    const c = r0(startSec, 0, Math.max(0, o - Yb)),
      d = __xenRawLoopBuffer(a, t),
      p = a.createBufferSource();
    ((p.buffer = d), (p.loop = !1));
    const f = a.createGain();
    f.gain.value = globalThis.__XenForgeRawGain?.forAsset(t) ?? 1;
    p.__fade = a.createGain();
    p.__stopFade = a.createGain();
    p.__stopFade.gain.value = 1;
    const __hasRamp =
      typeof p.__fade.gain?.setValueAtTime === "function" &&
      typeof p.__fade.gain?.linearRampToValueAtTime === "function";
    if (__hasRamp) p.__fade.gain.value = 0;
    (p.connect(p.__fade),
      p.__fade.connect(p.__stopFade),
      p.__stopFade.connect(f),
      f.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(a) || a.destination));
    const __isDesk = globalThis.__xenDesktopRuntime === "electron",
      __lead =
        __wasCold || a.currentTime < 0.05 ? (__isDesk ? 0.055 : 0.025) : __isDesk ? 0.02 : 0.008,
      __t0 = a.currentTime + __lead;
    if (__hasRamp) {
      p.__fade.gain.setValueAtTime(0, __t0);
      p.__fade.gain.linearRampToValueAtTime(1, __t0 + 0.01);
    }
    (p.start(__t0, c),
      (this.sourceNode = p),
      (this.gainNode = f),
      (this.rawPreviewAsset = t),
      (this.playing = !0),
      (this.oneShot = !0),
      (this.assetDurationSec = o),
      (this.playbackStartedAtCtxSec = __t0),
      this._resetClockAnchor(__t0),
      (this.playbackLoopStartSec = 0),
      (this.playbackLoopDurationSec = o),
      (this.playbackInitialAbsoluteSec = c),
      (p.onended = () => {
        if (this.sourceNode === p) {
          try {
            p.__fade?.disconnect();
          } catch {}
          try {
            p.__stopFade?.disconnect();
          } catch {}
          ((this.sourceNode = null),
            (this.gainNode = null),
            (this.rawPreviewAsset = null),
            (this.playing = !1),
            (this.oneShot = !1),
            (this.playbackStartedAtCtxSec = 0),
            this._resetClockAnchor(0),
            (this.playbackLoopStartSec = 0),
            (this.playbackLoopDurationSec = 0),
            (this.playbackInitialAbsoluteSec = 0),
            (this.assetDurationSec = 0),
            __xenForgePreviewIdle(this).schedule(),
            globalThis.dispatchEvent?.(new CustomEvent("xensonar:forge:raw-preview-state")));
        }
      }));
    return true;
  }
  setRawGainLive() {
    if (!this.playing || !this.gainNode || !this.ctx || !this.rawPreviewAsset) return;
    const next = globalThis.__XenForgeRawGain?.forAsset(this.rawPreviewAsset) ?? 1;
    const now = this.ctx.currentTime,
      parameter = this.gainNode.gain;
    if (typeof parameter.cancelAndHoldAtTime === "function") parameter.cancelAndHoldAtTime(now);
    else if (typeof parameter.cancelScheduledValues === "function")
      parameter.cancelScheduledValues(now);
    if (typeof parameter.setTargetAtTime === "function")
      parameter.setTargetAtTime(next, now, 0.008);
    else parameter.value = next;
  }
  updateLoopRangeLive(t) {
    if (
      !this.playing ||
      this.oneShot ||
      !this.ctx ||
      !this.sourceNode ||
      this.assetDurationSec <= 0
    )
      return !1;
    const at = Math.max(this.ctx.currentTime, this.playbackStartedAtCtxSec),
      n = this._exactPlaybackPositionSec(at) ?? t.startSec,
      r = O_(t, this.assetDurationSec),
      a = Math.min(this.assetDurationSec, __(r)),
      buf = this.sourceNode.buffer,
      sr = buf?.sampleRate || 0,
      lsSec =
        sr > 0
          ? Math.max(0, Math.min(Math.max(0, /** @type {AudioBuffer} */ (buf).length - 1), Math.round(r.startSec * sr))) / sr
          : r.startSec,
      leSec =
        sr > 0
          ? Math.max(Math.round(lsSec * sr) + 1, Math.min(/** @type {AudioBuffer} */ (buf).length, Math.round(a * sr))) / sr
          : a,
      ldSec = Math.max(Yb, leSec - lsSec);
    ((this.sourceNode.loopStart = lsSec), (this.sourceNode.loopEnd = leSec));
    const o = n - lsSec,
      i = o >= 0 && o < ldSec ? n : lsSec + (((o % ldSec) + ldSec) % ldSec);
    return (
      (this.playbackStartedAtCtxSec = at),
      this._resetClockAnchor(at),
      (this.playbackLoopStartSec = lsSec),
      (this.playbackLoopDurationSec = ldSec),
      (this.playbackInitialAbsoluteSec = r0(i, lsSec, Math.max(lsSec, leSec - Yb))),
      !0
    );
  }
  stop() {
    this.previewGeneration = (this.previewGeneration ?? 0) + 1;
    this.rawPreviewAsset = null;
    const __ctx = this.ctx,
      __fadeStop = (nd, /** @type {GainNode | undefined} */ fd, /** @type {GainNode | undefined} */ sfd, /** @type {GainNode | null} */ gn) => {
        if (!nd || nd.__stopping) return;
        nd.__stopping = !0;
        try {
          nd.onended = null;
        } catch {}
        if (sfd?.__fadingOut) return;
        const __can =
          sfd &&
          __ctx &&
          __ctx.state === "running" &&
          typeof sfd.gain?.setValueAtTime === "function" &&
          typeof sfd.gain?.linearRampToValueAtTime === "function";
        if (__can) {
          try {
            sfd.__fadingOut = !0;
            const __t0 = __ctx.currentTime + 0.008;
            sfd.gain.setValueAtTime(1, __t0);
            sfd.gain.linearRampToValueAtTime(0, __t0 + 0.012);
            nd.stop(__t0 + 0.018);
            setTimeout(() => {
              try {
                nd.disconnect();
              } catch {}
              try {
                fd?.disconnect();
              } catch {}
              try {
                sfd.disconnect();
              } catch {}
              try {
                gn?.disconnect();
              } catch {}
            }, 80);
            return;
          } catch {}
        }
        try {
          nd.stop();
        } catch {}
        try {
          fd?.disconnect();
        } catch {}
        try {
          sfd?.disconnect();
        } catch {}
        try {
          nd.disconnect();
        } catch {}
        try {
          gn?.disconnect();
        } catch {}
      };
    const __seamNode = this.__seamOldNode,
      __seamFade = this.__seamOldFade,
      __seamStopFade = this.__seamOldStopFade;
    this.__seamOldNode = null;
    this.__seamOldFade = null;
    this.__seamOldStopFade = null;
    if (__seamNode) __fadeStop(__seamNode, __seamFade, __seamStopFade, null);
    else {
      try {
        __seamFade?.disconnect();
      } catch {}
      try {
        __seamStopFade?.disconnect();
      } catch {}
    }
    const __oldNode = this.sourceNode,
      __oldGain = this.gainNode,
      __oldFade = __oldNode?.__fade,
      __oldStopFade = __oldNode?.__stopFade;
    ((this.sourceNode = null),
      (this.gainNode = null),
      (this.playing = !1),
      (this.oneShot = !1),
      (this.playbackStartedAtCtxSec = 0),
      this._resetClockAnchor(0),
      (this.playbackLoopStartSec = 0),
      (this.playbackLoopDurationSec = 0),
      (this.playbackInitialAbsoluteSec = 0),
      (this.assetDurationSec = 0));
    if (__oldNode) __fadeStop(__oldNode, __oldFade, __oldStopFade, __oldGain);
    else if (__oldGain)
      try {
        __oldGain.disconnect();
      } catch {}
    __xenForgePreviewIdle(this).schedule();
  }
} /* SEEK-JANK-01: every click into the Taktometer while looping restarts the raw loop (playLoop). It copied the WHOLE recording into a new AudioBuffer each time (hundreds of ms on a long
   file = the page stutters). The buffer of an asset is built once per audio context and reused; the samples of an asset object never change (an edit makes a new asset). */
const __xenRawLoopBuffers = new WeakMap();
function __xenRawLoopBuffer(/** @type {BaseAudioContext} */ ctx, /** @type {Xen.SourceAsset} */ t) {
  const sk = t?.__specStateKey || "";
  const hit = __xenRawLoopBuffers.get(t);
  if (hit && hit.ctx === ctx && hit.len === t.monoSamples.length && hit.stateKey === sk)
    return hit.buffer;
  const d = ctx.createBuffer(
    t.channelCount > 1 && t.leftSamples?.length && t.rightSamples?.length ? 2 : 1,
    Math.max(1, t.monoSamples.length),
    t.sampleRate
  );
  if (d.numberOfChannels === 2) {
    d.copyToChannel(/** @type {Float32Array} */ (t.leftSamples), 0, 0);
    d.copyToChannel(/** @type {Float32Array} */ (t.rightSamples), 1, 0);
  } else
    d.copyToChannel(
      t.monoSamples instanceof Float32Array ? t.monoSamples : Float32Array.from(t.monoSamples),
      0,
      0
    );
  __xenRawLoopBuffers.set(t, { ctx, len: t.monoSamples.length, stateKey: sk, buffer: d });
  return d;
}
/* LOOP-SEAM-04: cache repaired seam buffers (and clean-seam verdicts) per AudioBuffer + exact sample bounds [a, b] so repeat Taktometer seeks
   inside the same mask start directly on the clean loop buffer without a 120 ms post-start mid-playback swap. */
const __xenSeamRegionCache = new WeakMap();
function __xenSeamRegionGet(/** @type {AudioBuffer} */ full, /** @type {number} */ a, /** @type {number} */ b) {
  if (!full) return null;
  const m = __xenSeamRegionCache.get(full);
  return m ? m.get(a + ":" + b) || null : null;
}
function __xenSeamRegionSet(/** @type {AudioBuffer} */ full, /** @type {number} */ a, /** @type {number} */ b, entry) {
  if (!full) return;
  let m = __xenSeamRegionCache.get(full);
  if (!m) {
    m = new Map();
    __xenSeamRegionCache.set(full, m);
  }
  const k = a + ":" + b;
  if (m.has(k)) m.delete(k);
  m.set(k, entry);
  while (m.size > 12) m.delete(m.keys().next().value);
}
/* LOOP-SEAM-03: the raw loop is tested for a click at its wrap shortly after Play and after every change of the mask (debounced). A loop that
   clicks is handed over, while it plays, to a repaired copy of just that loop (LOOP-SEAM-02: continuation blend, no fade); the hand-over is a
   25 ms crossfade of identical audio at the same position, inaudible. A mask change returns to the recording (live update as before), then the
   new loop is tested again. The recording itself is never changed. */
class SeamlessLoopPlayer extends I6e {
  /** @type {AudioBuffer | null} the recording as it is */
  __seamFull = null;
  /** @type {any} */
  __seamAsset = null;
  /** @type {any} result of the last click test */
  seamTest = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  __seamTimer = undefined;
  /** @type {AudioBufferSourceNode | null} fading out after a hand-over */
  __seamOldNode = null;
  /** @type {GainNode | null} */
  __seamOldFade = null;
  /** @type {GainNode | null} */
  __seamOldStopFade = null;
  async playLoop(t, n, r = 0) {
    const ok = await super.playLoop(t, n, r);
    if (ok !== false && this.playing && this.sourceNode) {
      this.__seamFull = this.__seamFull || this.sourceNode.buffer;
      this.__seamAsset = t;
      if (!this.sourceNode.__seamRegion && !this.sourceNode.__seamCachedClean)
        this.__seamSchedule(120);
    }
    return ok;
  }
  updateLoopRangeLive(t) {
    if (this.sourceNode?.__seamRegion) {
      const done = this.__seamSwapTo(null, t);
      if (done) this.__seamSchedule(260);
      return done;
    }
    const ok = super.updateLoopRangeLive(t);
    if (ok) this.__seamSchedule(260);
    return ok;
  }
  stop() {
    clearTimeout(this.__seamTimer);
    this.__seamFull = null;
    this.__seamAsset = null;
    return super.stop();
  }
  __seamSchedule(/** @type {number} */ ms) {
    clearTimeout(this.__seamTimer);
    this.__seamTimer = setTimeout(() => {
      try {
        this.__seamApply();
      } catch (e) {
        console.warn("[xensonar][loop-seam]", e);
      }
    }, ms);
  }
  __seamApply() {
    if (
      !this.playing ||
      !this.__seamFull ||
      !this.sourceNode ||
      this.sourceNode.__seamRegion ||
      typeof __xenSeamChannels !== "function"
    )
      return;
    const full = this.__seamFull,
      sr = full.sampleRate,
      a = Math.round(this.playbackLoopStartSec * sr),
      b = Math.min(
        full.length,
        Math.round((this.playbackLoopStartSec + this.playbackLoopDurationSec) * sr)
      );
    if (b - a < 256) return;
    const cached = __xenSeamRegionGet(full, a, b);
    if (cached) {
      this.seamTest = cached.test;
      if (cached.buf && this.__seamSwapTo(cached.buf, null))
        window.dispatchEvent(
          new CustomEvent("xensonar:forge:loop-seam", {
            detail: { ...cached.test, repaired: true }
          })
        );
      return;
    }
    const chans = [];
    for (let c = 0; c < full.numberOfChannels; c++) chans.push(full.getChannelData(c));
    const mono =
        this.__seamAsset?.monoSamples?.length === full.length
          ? this.__seamAsset.monoSamples
          : chans[0],
      r = __xenSeamChannels(chans, mono, a, b, sr);
    this.seamTest = r.test;
    if (!r.test.click) {
      __xenSeamRegionSet(full, a, b, { buf: null, test: r.test });
      return;
    }
    const buf = new AudioBuffer({ numberOfChannels: chans.length, length: b - a, sampleRate: sr });
    r.channels.forEach((d, i) => buf.copyToChannel(d, i));
    buf.__seamStartSec = a / sr;
    __xenSeamRegionSet(full, a, b, { buf, test: r.test });
    if (this.__seamSwapTo(buf, null))
      window.dispatchEvent(
        new CustomEvent("xensonar:forge:loop-seam", { detail: { ...r.test, repaired: true } })
      );
  }
  __seamSwapTo(/** @type {AudioBuffer | null} */ region, range) {
    const ctx = this.ctx,
      old = this.sourceNode,
      full = this.__seamFull;
    if (!ctx || !old || !full || !this.playing || !this.gainNode) return false;
    if (this.__seamOldNode) {
      /* Never hard-stop an in-flight crossfade node with zero fade: let its scheduled fade-out & cleanup timer finish cleanly. */
      if (!this.__seamOldStopFade?.__fadingOut) {
        try {
          this.__seamOldNode.stop();
        } catch {}
        try {
          this.__seamOldNode.disconnect();
        } catch {}
        try {
          this.__seamOldFade?.disconnect();
        } catch {}
        try {
          this.__seamOldStopFade?.disconnect();
        } catch {}
      }
      this.__seamOldNode = null;
      this.__seamOldFade = null;
      this.__seamOldStopFade = null;
    }
    let T = Math.max(ctx.currentTime + 0.035, this.playbackStartedAtCtxSec + 0.012);
    const X = 0.025;
    let ls = this.playbackLoopStartSec,
      ld = this.playbackLoopDurationSec;
    if (!(ld > 0)) return false;
    const regionLs = /** @type {number} */ (region && Number.isFinite(region.__seamStartSec) ? region.__seamStartSec : ls);
    const rate = old.playbackRate?.value || 1;
    const calcPos = (/** @type {number} */ t) => {
      const el = Math.max(0, (t - this.playbackStartedAtCtxSec) * rate),
        a0 = Math.max(0, Math.min(this.playbackInitialAbsoluteSec - ls, ld));
      return ls + ((a0 + el) % ld);
    };
    let pos = calcPos(T);
    /* Never crossfade inside the 30 ms continuation-blend zone or across the loop wrap where region differs from full */
    if (region && region.duration > 0.095) {
      const off = pos - regionLs;
      if (off < 0.035) {
        T += (0.036 - off) / rate;
        pos = calcPos(T);
      } else if (off > region.duration - 0.047) {
        T += (region.duration - off + 0.036) / rate;
        pos = calcPos(T);
      }
    }
    if (range) {
      const sr = full.sampleRate || 44100,
        sRaw = Math.max(0, Math.min(full.duration - 0.05, range.startSec)),
        dRaw = Math.max(0.05, Math.min(full.duration - sRaw, range.durationSec)),
        a0 = Math.max(0, Math.min(Math.max(0, full.length - 1), Math.round(sRaw * sr))),
        b0 = Math.max(a0 + 1, Math.min(full.length, Math.round((sRaw + dRaw) * sr))),
        s0 = a0 / sr,
        d0 = Math.max(Yb, (b0 - a0) / sr),
        o = pos - s0;
      pos = o >= 0 && o < d0 ? pos : s0 + (((o % d0) + d0) % d0);
      ls = s0;
      ld = d0;
    }
    const node = ctx.createBufferSource(),
      fade = ctx.createGain(),
      stopFade = ctx.createGain();
    node.playbackRate.value = rate;
    node.loop = true;
    if (region) {
      node.buffer = region;
      node.loopStart = 0;
      node.loopEnd = region.duration;
      node.__seamRegion = true;
    } else {
      node.buffer = full;
      node.loopStart = ls;
      node.loopEnd = Math.min(full.duration, ls + ld);
    }
    fade.gain.value = 0;
    stopFade.gain.value = 1;
    node.connect(fade);
    fade.connect(stopFade);
    stopFade.connect(this.gainNode);
    fade.gain.setValueAtTime(0, T);
    fade.gain.linearRampToValueAtTime(1, T + X);
    node.__fade = fade;
    node.__stopFade = stopFade;
    node.start(T, region ? Math.max(0, Math.min(region.duration - 1e-4, pos - regionLs)) : pos);
    const og = old.__fade,
      osf = old.__stopFade;
    old.onended = null;
    if (osf) {
      osf.__fadingOut = !0;
      osf.gain.setValueAtTime(1, T);
      osf.gain.linearRampToValueAtTime(0, T + X);
    } else if (og) {
      og.gain.cancelScheduledValues(T);
      og.gain.setValueAtTime(1, T);
      og.gain.linearRampToValueAtTime(0, T + X);
    }
    this.__seamOldNode = old;
    this.__seamOldFade = og || null;
    this.__seamOldStopFade = osf || null;
    const cleanDelayMs = Math.max(0, T - ctx.currentTime + X + 0.3) * 1000;
    try {
      old.stop(T + (osf || og ? X + 0.01 : 0));
    } catch {}
    setTimeout(() => {
      if (this.__seamOldNode === old) this.__seamOldNode = null;
      if (this.__seamOldFade === og) this.__seamOldFade = null;
      if (this.__seamOldStopFade === osf) this.__seamOldStopFade = null;
      try {
        old.disconnect();
      } catch {}
      try {
        og?.disconnect();
      } catch {}
      try {
        osf?.disconnect();
      } catch {}
    }, cleanDelayMs);
    node.onended = () => {
      if (this.sourceNode === node) this.stop();
    };
    this.sourceNode = node;
    this.playbackStartedAtCtxSec = T;
    this._resetClockAnchor(T);
    this.playbackLoopStartSec = ls;
    this.playbackLoopDurationSec = ld;
    this.playbackInitialAbsoluteSec = pos;
    return true;
  }
  refreshLoopAssetLive(newAsset, /** @type {Xen.SourceAsset} */ baseAsset) {
    if (!this.playing || this.oneShot || !this.ctx || !this.sourceNode || !newAsset) return false;
    const cur = this.rawPreviewAsset;
    const sameOwner =
      cur === newAsset ||
      cur === baseAsset ||
      (cur?.__specStateKey &&
        baseAsset &&
        cur.sampleRate === baseAsset.sampleRate &&
        cur.monoSamples?.length === baseAsset.monoSamples?.length);
    if (!sameOwner) return false;
    const buf = __xenRawLoopBuffer(this.ctx, newAsset);
    this.__seamFull = buf;
    this.__seamAsset = newAsset;
    this.rawPreviewAsset = newAsset;
    const swapped = this.__seamSwapTo(null, null);
    if (swapped) this.__seamSchedule(180);
    return swapped;
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("xensonar:spectral-preview-updated", (/** @type {any} */ e) => {
    const d = e?.detail;
    if (d?.asset && typeof Id !== "undefined" && Id?.isPlaying?.())
      try {
        Id.refreshLoopAssetLive?.(d.asset, d.baseAsset);
      } catch {}
  });
}
const Id = new SeamlessLoopPlayer(),
  ZK = new Map();
globalThis.__XenRawPreviewPlaying = () =>
  Id.isPlaying(); /* Presets and database stamps are accessible from the same visible library. */

/* xen-lazy:lab */
