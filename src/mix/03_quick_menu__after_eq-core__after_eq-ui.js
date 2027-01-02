function __XenLaneControls(/** @type {Record<string, any>} */ { params, update, primaryId, extras = [] } = {}) {
  const [tab, setTab] = P.useState("material");
  const [eqOpen, setEqOpen] = P.useState(/** @type {string | null} */ (null));
  const eqDock = (/** @type {string} */ kind, id, /** @type {string} */ owner, /** @type {string} */ rowId) => {
    const key = __XenEQ.keyFor(kind, id);
    return u.jsx(
      __XenEQDock,
      {
        sourceKey: key,
        owner,
        rowId,
        open: eqOpen === key,
        onToggle: () => setEqOpen(eqOpen === key ? null : key),
        onClose: () => setEqOpen(null)
      },
      key
    );
  };
  // Live-only window scopes. A vertical control changes range, never audio pitch directly.
  const [windows, setWindows] = P.useState({});
  const [windowCenters, setWindowCenters] = P.useState({});
  const [openWindow, setOpenWindow] = P.useState(/** @type {string | null} */ (null));
  const [windowAnchor, setWindowAnchor] = P.useState(null);
  P.useEffect(() => {
    if (!openWindow) return;
    const close = () => setOpenWindow(null);
    window.addEventListener("xensonar:quickrack-move", close);
    return () => window.removeEventListener("xensonar:quickrack-move", close);
  }, [openWindow]);
  const [pulse, setPulse] = P.useState(null);
  const pulseClock = P.useRef(0);
  const nudgeGestures = P.useRef(new Map());
  const scopeFor = (/** @type {string} */ key, /** @type {number} */ value) => {
    const vertical = windows[key] ?? 0;
    const att = key.startsWith("att:");
    const requested = att
      ? Math.max(0.03125, Math.min(2, 0.25 * Math.pow(2, 3 * vertical)))
      : Math.max(3, Math.min(1200, 100 * Math.pow(2, 5 * vertical)));
    return (
      Math.round(Math.max(requested, Math.abs(Number(value) || 0)) * (att ? 1000 : 10)) /
      (att ? 1000 : 10)
    );
  };
  function changeScope(/** @type {string} */ key, /** @type {number} */ next, /** @type {number} */ value, /** @type {string} */ label) {
    const isLevel = label === "Volume" || label === "Pan";
    const before = windows[key] ?? (isLevel ? 1 : 0),
      after = Math.max(-1, Math.min(1, next));
    if (before === after) return;
    setWindows((old) => ({ ...old, [key]: after }));
    if (isLevel) setWindowCenters((old) => ({ ...old, [key]: Number(value) || 0 }));
    // Emit short-lived light cues only for user operations; never during render.
    const now = performance.now();
    if (now - pulseClock.current > 145) {
      pulseClock.current = now;
      setPulse({ key, direction: after > before ? "expand" : "contract", serial: now });
    }
  }

  const voiceState = P.useSyncExternalStore(
    __XenMaterialVoiceMix.subscribeUi,
    __XenMaterialVoiceMix.snapshot,
    __XenMaterialVoiceMix.snapshot
  );
  const panState = P.useSyncExternalStore(__XenPan.subscribe, __XenPan.snapshot, __XenPan.snapshot);
  const bassPitch = P.useSyncExternalStore(
    __XenBassPitch.subscribe,
    __XenBassPitch.snapshot,
    __XenBassPitch.snapshot
  );
  const rootPitch = P.useSyncExternalStore(
    __XenRootFollowPitch.subscribe,
    __XenRootFollowPitch.snapshot,
    __XenRootFollowPitch.snapshot
  );
  const attackState = P.useSyncExternalStore(
    __XenAttackLanes.subscribe,
    __XenAttackLanes.snapshot,
    __XenAttackLanes.snapshot
  );
  const djState = P.useSyncExternalStore(
    (fn) =>
      typeof window !== "undefined" && window.__XenDjStage
        ? window.__XenDjStage.subscribe(fn)
        : () => {},
    () =>
      typeof window !== "undefined" && window.__XenDjStage ? window.__XenDjStage.snapshot() : null,
    () => null
  );
  const djExpanded = !!djState?.expanded;
  const maxMaterialVoices = P.useSyncExternalStore(
    __XenMaterialLayers.subscribe,
    () => __XenMaterialLayers.maxVoices?.() ?? 3,
    () => 3
  );
  // Visible EQ rows use the canonical audible activation chronology, not
  // the technical Primary/extra playback ownership. Every row keeps its ID.
  const activeIds = [...new Set([primaryId, ...extras].filter(Boolean))].slice(
    0,
    maxMaterialVoices
  );
  const chronology = __XenMaterialLayers.oldestFirst(primaryId);
  const ids = [
    ...chronology.filter((id) => activeIds.includes(id)),
    ...activeIds.filter((id) => !chronology.includes(id))
  ].slice(0, maxMaterialVoices);
  const controlsRef = P.useRef(/** @type {HTMLElement | null} */ (null));
  P.useLayoutEffect(() => {
    if (djExpanded) return;
    const el = controlsRef.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const height = Math.max(
        64,
        Math.floor(__xenPlayAreaBottom() - el.getBoundingClientRect().top - 8)
      );
      el.style.maxHeight = height + "px";
      const count = el.querySelectorAll(".xen-lane-slider").length,
        step = parseFloat(el.style.getPropertyValue("--xen-lane-step")) || 22;
      const pageEl = el.querySelector(".xen-lane-page");
      if (!pageEl) return;
      const content =
        pageEl.getBoundingClientRect().bottom - el.getBoundingClientRect().top + el.scrollTop + 4;
      const overhead = content - count * step;
      el.style.setProperty(
        "--xen-lane-step",
        Math.max(17, Math.min(24, (height - overhead - 4) / Math.max(1, count))) + "px"
      );
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    queue();
    window.addEventListener("resize", queue);
    window.addEventListener("scroll", queue, { passive: true });
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(queue) : null;
    if (el instanceof Element) observer?.observe(el);
    const canvas = document.querySelector("[data-xen-play-area]");
    if (canvas instanceof Element) observer?.observe(canvas);
    /* LANE-FOLLOW-01: when the rack above grows or SHRINKS this panel moves without resizing itself; watch the rack so its height/step are re-measured both ways */
    const rack = el.closest(".xen-quick-collection");
    if (rack instanceof Element) observer?.observe(rack);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", queue);
      window.removeEventListener("scroll", queue);
    };
  }, [ids.length, tab, openWindow, djExpanded]);
  const items = __XenQuick.adapters.get("material")?.entries ?? [];
  const labelFor = (id) =>
    items.find((row) => row.id === id)?.name ??
    __XenQuick.snapshot().items.find((row) => row.kind === "material" && row.id === id)?.name ??
    id;
  const activeSlots = __XenQuick.snapshot().items.filter((row) => row.kind === "material");
  const currentSlot = (id) => {
    const index = activeSlots.findIndex((row) => row.id === id);
    return index < 0 ? null : index + 1;
  };
  const selectedTitle = (/** @type {string} */ kind) => {
    const adapter = __XenQuick.adapters.get(kind),
      id = adapter?.selected ?? __XenQuick.snapshot().selectedByKind?.[kind];
    return (
      adapter?.entries?.find((row) => row.id === id)?.name ??
      __XenQuick.snapshot().items.find((row) => row.kind === kind && row.id === id)?.name ??
      (kind === "bass" ? "Bass" : "Root Follow Loop")
    );
  };
  function slider(
    /** @type {string} */ owner,
    /** @type {string} */ label,
    /** @type {number} */ value,
    /** @type {number} */ min,
    /** @type {number} */ max,
    /** @type {number} */ step,
    onChange,
    disabled = false,
    /** @type {string | null} */ scopeKey = null
  ) {
    const usingWindow = !disabled && scopeKey != null;
    const isLevelWindow = label === "Volume" || label === "Pan";
    const vertical = windows[/** @type {string} */ (scopeKey)] ?? (isLevelWindow ? 1 : 0);
    const bounds =
      usingWindow && isLevelWindow
        ? __XenLevelWindowBounds(min, max, value, vertical, windowCenters[scopeKey])
        : null;
    const scope = usingWindow && !isLevelWindow ? scopeFor(scopeKey, value) : max;
    const inputMin = bounds ? bounds.min : usingWindow ? -scope : min;
    const inputMax = bounds ? bounds.max : scope;
    const inputStep = isLevelWindow && vertical < 1 ? "any" : step;
    const isOpen = usingWindow && openWindow === scopeKey;
    const rowPulse = usingWindow && pulse?.key === scopeKey ? pulse : null;
    // The framed label is the only toggle; values remain absent during live play.
    return u.jsxs("div", {
      className:
        "xen-lane-slider" + (disabled ? " is-dsp-pending" : "") + (isOpen ? " is-window-open" : ""),
      children: [
        usingWindow
          ? u.jsx("button", {
              type: "button",
              className: "xen-lane-slider-heading xen-lane-window-toggle",
              "aria-label": owner + " " + label + " range window",
              "aria-expanded": isOpen,
              onClick: (event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                setWindowAnchor({
                  left: Math.max(4, rect.left - 19),
                  top: Math.max(
                    6,
                    Math.min(window.innerHeight - 84, rect.top + rect.height / 2 - 39)
                  )
                });
                setOpenWindow(isOpen ? null : scopeKey);
                setPulse(null);
              },
              children: label
            })
          : u.jsx("span", { className: "xen-lane-slider-heading", children: label }),
        u.jsxs("div", {
          className: "xen-lane-range-wrap",
          children: [
            u.jsx(__XenRange, {
              type: "range",
              "aria-label": owner + " " + label,
              min: inputMin,
              max: inputMax,
              step: inputStep,
              value,
              disabled,
              onPointerDown: (/** @type {Xen.PointerInput} */ e) => {
                if (label !== "Nudge" || !scopeKey?.startsWith("att:") || disabled) return;
                const rect = e.currentTarget.getBoundingClientRect(),
                  span = Math.max(1, rect.width - 10);
                const at =
                  (Math.max(-scope, Math.min(scope, Number(e.currentTarget.value) || 0)) + scope) /
                  (2 * scope);
                const knobX = rect.left + 5 + at * span;
                const kind = Math.abs(e.clientX - knobX) <= 12 ? "drag" : "click";
                nudgeGestures.current.set(scopeKey, { pointerId: e.pointerId, kind });
                if (kind === "drag") __XenMaterialVoiceMix.beginGesture(scopeKey.slice(4), kind);
              },
              onPointerUp: (e) => {
                const g = nudgeGestures.current.get(scopeKey);
                if (g && g.pointerId === e.pointerId) {
                  nudgeGestures.current.delete(scopeKey);
                  __XenMaterialVoiceMix.endGesture(/** @type {string} */ (scopeKey).slice(4), g.kind);
                }
              },
              onPointerCancel: (e) => {
                const g = nudgeGestures.current.get(scopeKey);
                if (g && g.pointerId === e.pointerId) {
                  nudgeGestures.current.delete(scopeKey);
                  __XenMaterialVoiceMix.endGesture(/** @type {string} */ (scopeKey).slice(4), g.kind);
                }
              },
              onLostPointerCapture: (e) => {
                const g = nudgeGestures.current.get(scopeKey);
                if (g && g.pointerId === e.pointerId) {
                  nudgeGestures.current.delete(scopeKey);
                  __XenMaterialVoiceMix.endGesture(/** @type {string} */ (scopeKey).slice(4), g.kind);
                }
              },
              onBlur: () => {
                const g = nudgeGestures.current.get(scopeKey);
                if (g) {
                  nudgeGestures.current.delete(scopeKey);
                  __XenMaterialVoiceMix.endGesture(/** @type {string} */ (scopeKey).slice(4), g.kind);
                }
              },
              onChange: (e) => {
                if (!disabled)
                  onChange(
                    Number(e.target.value),
                    label === "Nudge"
                      ? (nudgeGestures.current.get(scopeKey)?.kind ?? "click")
                      : undefined
                  );
              },
              onDoubleClick: () => {
                if (!disabled) {
                  if (scopeKey === "pitch:rootFollow")
                    __XenRFLPitchReentryProbe.event("rfl-pitch-doubleclick-reset", {
                      priorCents: __XenRootFollowPitch.snapshot()
                    });
                  if (isLevelWindow) {
                    setWindows((old) => ({ ...old, [/** @type {string} */ (scopeKey)]: 1 }));
                    setWindowCenters((old) => ({ ...old, [/** @type {string} */ (scopeKey)]: label === "Volume" ? 1 : 0 }));
                  }
                  onChange(label === "Volume" ? 1 : 0, label === "Nudge" ? "click" : undefined);
                }
              }
            }),
            label === "Nudge" && scopeKey?.startsWith("att:")
              ? u.jsx(__XenNudgeMotion, { id: scopeKey.slice(4), scope })
              : null,
            rowPulse
              ? u.jsxs("span", {
                  key: rowPulse.serial,
                  className: "xen-lane-light-signal",
                  "data-direction": rowPulse.direction,
                  "aria-hidden": true,
                  onAnimationEnd: () =>
                    setPulse((state) => (state?.serial === rowPulse.serial ? null : state)),
                  children: [u.jsx("i", {}), u.jsx("i", {})]
                })
              : null
          ]
        }),
        isOpen && typeof document !== "undefined"
          ? ao.createPortal(
              u.jsxs("div", {
                className: "xen-lane-window-popover",
                style: { left: windowAnchor?.left ?? 0, top: windowAnchor?.top ?? 0 },
                children: [
                  u.jsxs("span", {
                    className: "xen-lane-window-ticks",
                    "aria-hidden": true,
                    children: [
                      u.jsx("i", {
                        style: {
                          top:
                            50 - 3 - ((windows[scopeKey] ?? (isLevelWindow ? 1 : 0)) + 1) * 19 + "%"
                        }
                      }),
                      u.jsx("i", {
                        style: {
                          top:
                            50 + 3 + ((windows[scopeKey] ?? (isLevelWindow ? 1 : 0)) + 1) * 19 + "%"
                        }
                      })
                    ]
                  }),
                  u.jsx(__XenRange, {
                    type: "range",
                    min: -1,
                    max: 1,
                    step: 0.025,
                    value: vertical,
                    "aria-label": owner + " " + label + " window size",
                    onChange: (e) => changeScope(scopeKey, Number(e.target.value), value, label)
                  })
                ]
              }),
              document.body
            )
          : null
      ]
    });
  }
  function materialRow(id, /** @type {number} */ index) {
    const data = __XenMaterialVoiceMix.get(id, voiceState),
      owner = labelFor(id);
    const isPrimary = id === primaryId;
    return u.jsxs(
      "div",
      {
        className: "xen-lane-row" + (openWindow === "att:" + id ? " has-nudge-options" : ""),
        "data-xen-lane-id": id,
        children: [
          u.jsxs("div", {
            className: "xen-lane-name",
            title: owner,
            style: { display: "flex", alignItems: "center", height: 16 },
            children: [
              u.jsx("span", {
                style: { overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, flex: 1 },
                children: "📀 " + (currentSlot(id) ?? "") + " · " + owner
              })
            ]
          }),
          u.jsxs("div", {
            className: "xen-lane-pair",
            children: [
              slider(
                owner,
                "Volume",
                isPrimary ? Math.max(0, Number(params?.materialLoopVolume) || 0) : data.volume,
                0,
                isPrimary ? 1 : 1.5,
                0.01,
                isPrimary
                  ? (v) => update({ materialLoopVolume: v })
                  : (v) => __XenMaterialVoiceMix.set(id, "volume", v),
                false,
                "volume:" + id
              ),
              slider(
                owner,
                "Pan",
                isPrimary ? (panState.material ?? 0) : data.pan,
                -1,
                1,
                0.01,
                isPrimary
                  ? (v) => __XenPan.set("material", v)
                  : (v) => __XenMaterialVoiceMix.set(id, "pan", v),
                false,
                "pan:" + id
              ),
              slider(
                owner,
                "Pitch",
                data.pitch,
                -1200,
                1200,
                0.1,
                (v) => __XenMaterialVoiceMix.set(id, "pitch", v),
                false,
                "pitch:" + id
              ),
              slider(
                owner,
                "Nudge",
                data.att - __xenNudgeCoarse(data.att),
                -2,
                2,
                0.001,
                (v, interaction) =>
                  __XenMaterialVoiceMix.set(id, "att", __xenNudgeCoarse(data.att) + v, interaction),
                false,
                "att:" + id
              )
            ]
          }),
          openWindow === "att:" + id
            ? u.jsx(__XenNudgeOptions, { id, owner, mode: data.nudgeMode, feel: data.nudgeFeel })
            : null,
          eqDock("material", id, owner, id)
        ]
      },
      id
    );
  }
  const labels = {
    material: ["📀", "Material"],
    rootFollow: ["🎼", "Root Follow"],
    bass: ["🎸", "Bass"],
    drum: ["🥁", "Drums"]
  };
  const rows =
    tab === "material"
      ? ids.map(materialRow)
      : tab === "drum"
        ? [
            u.jsxs("div", {
              className: "xen-lane-row xen-lane-single",
              "data-xen-lane-id": "eq-drum",
              children: [
                u.jsx("div", {
                  className: "xen-lane-name",
                  children:
                    __XenQuick.adapters
                      .get("drum")
                      ?.entries?.find((e) => e.id === __XenEQ.selected("drum"))?.name || "Drums"
                }),
                u.jsxs("div", {
                  className: "xen-lane-pair",
                  children: [
                    slider(
                      "Drums",
                      "Volume",
                      params?.drumVolume ?? 0.5,
                      0,
                      1,
                      0.01,
                      (v) => update({ drumVolume: v }),
                      false,
                      "volume:drum"
                    ),
                    slider(
                      "Drums",
                      "Pan",
                      params?.drumPan ?? 0,
                      -1,
                      1,
                      0.01,
                      (v) => update({ drumPan: v }),
                      false,
                      "pan:drum"
                    )
                  ]
                }),
                eqDock("drum", null, "Drums", "eq-drum")
              ]
            })
          ]
        : [
            u.jsxs("div", {
              className: "xen-lane-row xen-lane-single",
              "data-xen-lane-id": "eq-" + tab,
              children: [
                u.jsx("div", {
                  className: "xen-lane-name",
                  title: selectedTitle(tab === "bass" ? "bass" : "rootFollow"),
                  children: selectedTitle(tab === "bass" ? "bass" : "rootFollow")
                }),
                u.jsxs("div", {
                  className: "xen-lane-pair",
                  children: [
                    slider(
                      tab === "bass" ? "Bass" : "Root Follow",
                      "Volume",
                      Math.max(
                        0,
                        Number(params?.[tab === "bass" ? "bassVolume" : "rootFollowLoopVolume"]) ||
                          0
                      ),
                      0,
                      1,
                      0.01,
                      (v) =>
                        update({ [tab === "bass" ? "bassVolume" : "rootFollowLoopVolume"]: v }),
                      false,
                      tab === "bass" ? "volume:bass" : "volume:rootFollow"
                    ),
                    slider(
                      tab === "bass" ? "Bass" : "Root Follow",
                      "Pan",
                      panState[tab === "bass" ? "bass" : "rootFollow"] ?? 0,
                      -1,
                      1,
                      0.01,
                      (v) => __XenPan.set(tab === "bass" ? "bass" : "rootFollow", v),
                      false,
                      tab === "bass" ? "pan:bass" : "pan:rootFollow"
                    ),
                    tab === "bass"
                      ? slider(
                          "Bass",
                          "Pitch",
                          bassPitch,
                          -1200,
                          1200,
                          0.1,
                          (v) => __XenBassPitch.set(v),
                          false,
                          "pitch:bass"
                        )
                      : slider(
                          "Root Follow",
                          "Pitch",
                          rootPitch,
                          -1200,
                          1200,
                          0.1,
                          (v) => __XenRootFollowPitch.set(v),
                          false,
                          "pitch:rootFollow"
                        ),
                    tab === "bass"
                      ? slider(
                          "Bass",
                          "Attack",
                          attackState.bass,
                          -2,
                          2,
                          0.001,
                          (v) => __XenAttackLanes.set("bass", v),
                          false,
                          "att:bass"
                        )
                      : slider(
                          "Root Follow",
                          "Attack",
                          attackState.rootFollow,
                          -2,
                          2,
                          0.001,
                          (v) => __XenAttackLanes.set("rootFollow", v),
                          false,
                          "att:rootFollow"
                        )
                  ]
                }),
                eqDock(tab, null, selectedTitle(tab), "eq-" + tab)
              ]
            })
          ];
  if (djExpanded) {
    return u.jsx("section", {
      ref: controlsRef,
      className: "xen-lane-controls is-dj-stage-open",
      "aria-label": "Lane Alignment (Mixing Desk open)",
      children: u.jsxs("div", {
        className: "xen-lane-dj-docked-banner",
        children: [
          u.jsxs("div", {
            className: "xen-lane-dj-docked-info",
            children: [
              u.jsx("strong", { children: "Mixing Desk" }),
              u.jsx("span", {
                children:
                  ids.length + " / " + maxMaterialVoices + " tracks active in the Mixing Desk"
              })
            ]
          }),
          u.jsxs("button", {
            type: "button",
            className: "xen-lane-dj-return-btn",
            title: "Fold Mixing Desk back into the Quick Rack",
            onClick: () => window.__XenDjStage?.setExpanded(false),
            children: [
              u.jsx("svg", {
                width: 10,
                height: 10,
                viewBox: "0 0 12 12",
                fill: "none",
                "aria-hidden": true,
                children: u.jsx("path", {
                  d: "M3 9L9 3M9 3H4.5M9 3V7.5",
                  stroke: "currentColor",
                  strokeWidth: 1.6,
                  strokeLinecap: "round",
                  strokeLinejoin: "round"
                })
              }),
              u.jsx("span", { children: "Rack" })
            ]
          })
        ]
      })
    });
  }
  return u.jsxs(P.Fragment, {
    children: [
      u.jsxs("section", {
        ref: controlsRef,
        className: "xen-lane-controls",
        "aria-label": "Lane Alignment",
        onScroll: () => setOpenWindow(null),
        children: [
          u.jsx("div", {
            className: "xen-lane-tabs",
            role: "tablist",
            "aria-label": "Lane Alignment tabs",
            children: Object.entries(labels).map(([key, [icon, label]]) =>
              u.jsxs(
                "button",
                {
                  type: "button",
                  role: "tab",
                  id: "xen-lane-tab-" + key,
                  "aria-controls": "xen-lane-current-panel",
                  "aria-selected": key === tab,
                  "aria-label": icon + " " + label,
                  className: key === tab ? "is-active" : "",
                  ...__xenQuickPressProps(() => {
                    setTab(key);
                    setOpenWindow(null);
                    setEqOpen(null);
                  }),
                  children: [
                    u.jsx("span", {
                      className: "xen-lane-tab-icon",
                      "aria-hidden": true,
                      children: icon
                    }),
                    u.jsx("span", { className: "xen-lane-tab-title", children: label })
                  ]
                },
                key
              )
            )
          }),
          u.jsx("div", {
            className: "xen-lane-page",
            role: "tabpanel",
            id: "xen-lane-current-panel",
            "aria-labelledby": "xen-lane-tab-" + tab,
            children:
              tab === "material" && !ids.length
                ? u.jsx("div", { className: "xen-lane-empty", children: "Choose Material Track" })
                : rows
          })
        ]
      }),
      u.jsx("div", {
        className: "xen-lane-dj-corner-wrap",
        children: u.jsxs("button", {
          type: "button",
          className: "xen-lane-expand-dj-btn",
          title:
            "Swap Mixing Desk and playfield up next to the Instruments (Quick Rack moves below)",
          "aria-label": "Swap Mixing Desk and playfield up",
          onClick: () => {
            window.__XenStageLayout?.setDock?.("side");
            window.__XenStageLayout?.setSideTop?.(true);
            window.__XenDjStage?.setExpanded(true);
          },
          children: [
            u.jsx("span", {
              className: "xen-lane-expand-dj-emblem",
              "aria-hidden": true,
              children: u.jsxs("svg", {
                viewBox: "0 0 30 22",
                fill: "none",
                "aria-hidden": true,
                children: [
                  u.jsx("circle", {
                    cx: 10.8,
                    cy: 11,
                    r: 6.8,
                    stroke: "currentColor",
                    strokeWidth: 2.1
                  }),
                  u.jsx("circle", {
                    cx: 19.2,
                    cy: 11,
                    r: 6.8,
                    stroke: "currentColor",
                    strokeWidth: 2.1,
                    opacity: 0.88
                  }),
                  u.jsx("path", {
                    d: "M7.8 2.6 L11.4 4.1 L8.7 6.8",
                    stroke: "currentColor",
                    strokeWidth: 1.95,
                    strokeLinecap: "round",
                    strokeLinejoin: "round"
                  }),
                  u.jsx("path", {
                    d: "M22.2 19.4 L18.6 17.9 L21.3 15.2",
                    stroke: "currentColor",
                    strokeWidth: 1.95,
                    strokeLinecap: "round",
                    strokeLinejoin: "round"
                  })
                ]
              })
            }),
            u.jsx("span", { className: "xen-lane-expand-dj-label", children: "Mixing Desk" })
          ]
        })
      })
    ]
  });
}
/* XLR-LIVE-BAR-01: session-runtime PCM overrides, separate from durable library and Preview. */
/* XLR-LIVE-BAR-02: private Playground PCM plus compact Session edit specifications. */
const __XenRackLiveBarEdits = (() => {
  const overrides = new Map(),
    desired = new Map(),
    pending = new Map(),
    versions = new Map(),
    listeners = new Set(),
    buffers = new WeakMap();
  let serial = 0,
    epoch = 0;
  const notify = (id, audio = true) => {
    if (audio) versions.set(id, (versions.get(id) || 0) + 1);
    serial++;
    for (const fn of listeners) fn();
  };
  const valid = (id) => typeof id === "string" && id.length > 0;
  // A bar edit is an immediate Session intent, even if PCM preparation is pending.
  function setIntent(id, /** @type {number} */ front, /** @type {number} */ back, ticket = epoch) {
    if (ticket !== epoch || !valid(id) || !Number.isInteger(front) || !Number.isInteger(back))
      return false;
    if (front === 0 && back === 0) {
      clear(id);
      return true;
    }
    const previous = desired.get(id);
    if (previous?.front === front && previous?.back === back) return true;
    desired.set(id, Object.freeze({ id, front, back }));
    notify(id, false);
    return true;
  }
  function publish(id, draft, /** @type {number} */ front, /** @type {number} */ back) {
    const wanted = desired.get(id);
    if (wanted && (wanted.front !== front || wanted.back !== back)) return false;
    if (!valid(id) || !draft?.plan?.bars) return false;
    /* LOOP-TRIM-LIGHT-01: a pure trim needs no PCM at all (the live voice plays the original with narrower loop bounds): a light edit, nothing rendered. */
    const light = front <= 0 && back <= 0 && !draft.pcm;
    const pcm = light ? null : draft.pcm;
    if (
      !light &&
      (!pcm?.left?.length ||
        !pcm?.right?.length ||
        pcm.left.length !== pcm.right.length ||
        !Number.isFinite(pcm.rate) ||
        pcm.rate <= 0)
    )
      return false;
    const plan = draft.plan,
      duration = light
        ? (plan.bars * plan.beatsPerBar * 60) / plan.bpm
        : pcm.left.length / pcm.rate;
    if (!(duration > 0)) return false;
    desired.set(id, Object.freeze({ id, front, back }));
    const edit = Object.freeze({
      id,
      bars: plan.bars,
      front,
      back,
      duration,
      pcm,
      stamp: serial + 1
    });
    overrides.set(id, edit);
    notify(id);
    return true;
  }
  function clear(id) {
    const a = desired.delete(id),
      b = overrides.delete(id);
    if (!a && !b) return false;
    notify(id);
    return true;
  }
  function snapshot(/** @type {import('../ts/live/quickRack').LibraryRef[]} */ items) {
    const ids = new Set(
      (Array.isArray(items) ? items : [])
        .filter((row) => row.kind === "material")
        .map((row) => row.id)
    );
    return [...desired.values()]
      .filter((row) => ids.has(row.id))
      .map((row) => ({ id: row.id, front: row.front, back: row.back }));
  }
  async function hydrate(spec, /** @type {number} */ ticket) {
    const active = () => epoch === ticket && desired.get(spec.id) === spec;
    let /** @type {AudioContext | null} */ ctx = null;
    try {
      await __ensureMaterialLibraryHydrated();
      if (!active()) return;
      /* LOOP-TRIM-PERSIST: starter/demo materials get their PCM on demand; without this the restored trim found no audio ("Original loop data missing") and the loop came back untrimmed after a reload. */
      try {
        await __XenStarterMaterial.ensure({ kind: "material", id: spec.id });
      } catch {}
      if (!active()) return;
      const source = bs().entries.find((e) => e.id === spec.id);
      if (!source?.blob?.size || !(Number(source.bars) > 0) || !(Number(source.bpm) > 0))
        throw Error("Original loop data missing");
      // Remove only deterministically impossible edits for a known original length.
      // Missing/cold assets remain unresolved; do not silently drop their intent.
      if (
        Number.isInteger(source.bars) &&
        (Math.max(0, -spec.front) + Math.max(0, -spec.back) >= source.bars ||
          source.bars + spec.front + spec.back < 1 ||
          source.bars + spec.front + spec.back > 128)
      ) {
        if (active()) {
          desired.delete(spec.id);
          overrides.delete(spec.id);
          notify(spec.id);
        }
        throw Error("Persisted bar edit cannot fit original loop length");
      }
      /* LOOP-TRIM-LIGHT-01: a restored pure trim decodes and renders nothing (it used to decode the whole take at every Session load). */
      if (spec.front <= 0 && spec.back <= 0) {
        const plan = __xenRackBarPlan(
          {
            bars: Math.max(1, Math.round(Number(source.bars) || 1)),
            bpm: Number(source.bpm),
            beatsPerBar: Math.max(1, Math.round(Number(source.beatsPerBar) || 4)),
            rate: 48000
          },
          spec.front,
          spec.back
        );
        if (active()) publish(spec.id, { plan }, spec.front, spec.back);
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw Error("Audio decoding unavailable");
      ctx = new AC();
      const data = await source.blob.arrayBuffer();
      if (!active()) return;
      const decoded = await ctx.decodeAudioData(data);
      if (!active()) return;
      const draft = await __xenRackRenderBarEdit(
        decoded,
        source,
        spec.front,
        spec.back,
        () => !active(),
        null,
        true
      );
      if (active()) publish(spec.id, draft, spec.front, spec.back);
    } catch (error) {
      if (active() && error?.name !== "AbortError")
        console.warn("[xensonar][looprack] Playground edit restore failed:", spec.id, error);
    } finally {
      if (ctx)
        try {
          await ctx.close();
        } catch {}
    }
  }
  function restoreSession(/** @type {import('../ts/live/sessionStore').LoopBarEdit[] | undefined} */ rows, /** @type {import('../ts/live/quickRack').LibraryRef[]} */ items) {
    epoch++;
    const ticket = epoch,
      affected = new Set([...overrides.keys(), ...desired.keys()]);
    pending.clear();
    overrides.clear();
    desired.clear();
    for (const row of __xenLoopBarEditsSafe(rows, items)) {
      const spec = Object.freeze({ ...row });
      desired.set(row.id, spec);
      affected.add(row.id);
    }
    for (const id of affected) notify(id);
    // No offline PCM is stored in the Session archive. Decode originals asynchronously,
    // prepare outside the audio hotpath and publish only if this Session is still active.
    for (const spec of desired.values()) {
      const promise = hydrate(spec, ticket).finally(() => {
        if (pending.get(spec.id)?.ticket === ticket) pending.delete(spec.id);
      });
      pending.set(spec.id, { ticket, promise });
    }
  }
  function bufferFor(/** @type {BaseAudioContext} */ ctx, edit) {
    if (!ctx || ctx.state === "closed" || !edit?.pcm) return null;
    let byId = buffers.get(ctx);
    if (!byId) {
      byId = new Map();
      buffers.set(ctx, byId);
    }
    const found = byId.get(edit.id);
    if (found?.stamp === edit.stamp) return found.audio;
    const pcm = edit.pcm,
      audio = ctx.createBuffer(2, pcm.left.length, pcm.rate);
    audio.copyToChannel(pcm.left, 0);
    audio.copyToChannel(pcm.right, 1);
    if (typeof globalThis.__xenSealAudioBuffer === "function")
      globalThis.__xenSealAudioBuffer(audio, 1);
    // Cache belongs to the AudioContext and is bounded independently of Session references.
    byId.delete(edit.id);
    byId.set(edit.id, { stamp: edit.stamp, audio });
    while (byId.size > 8) byId.delete(byId.keys().next().value);
    return audio;
  }
  return Object.freeze({
    publish,
    setIntent,
    clear,
    intentFor: (id) => desired.get(id) || null,
    /** @param {string} id */ get: id => overrides.get(id) || null,
    snapshot,
    restoreSession,
    pendingFor: (/** @type {string} */ id) => pending.get(id)?.promise ?? null,
    scopeVersion: () => epoch,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    revision: () => serial,
    version: (/** @type {string} */ id) => versions.get(id) || 0,
    bufferFor
  });
})();

/* XLRBE1: shared, non-destructive Loop Rack bar editor. Never rewrite a source asset. */
/* XLRBE1 PURE START */
function __xenRackBarPlan(meta, front = 0, back = 0) {
  const bars = Number(meta.bars),
    bpm = Number(meta.bpm),
    beats = Number(meta.beatsPerBar),
    rate = Number(meta.rate);
  if (
    !Number.isInteger(bars) ||
    bars < 1 ||
    !Number.isFinite(bpm) ||
    bpm <= 0 ||
    !Number.isFinite(beats) ||
    beats <= 0 ||
    !Number.isFinite(rate) ||
    rate <= 0
  )
    throw Error("Invalid loop timing.");
  if (!Number.isInteger(front) || !Number.isInteger(back))
    throw Error("Edits must use whole bars.");
  const trimFront = Math.max(0, -front),
    trimBack = Math.max(0, -back);
  if (trimFront + trimBack >= bars) throw Error("At least one original bar must remain.");
  const result = bars + front + back;
  if (result < 1 || result > 128) throw Error("Edited loop must contain 1–128 bars.");
  const framesAt = (/** @type {number} */ bar) => Math.round((bar * rate * beats * 60) / bpm);
  const frames = framesAt(result);
  if (frames * 8 > 80 * 1024 * 1024)
    throw Error("Edited PCM would exceed the 80 MiB safety budget.");
  return Object.freeze({
    bars: result,
    frames,
    readStartFrame: framesAt(trimFront),
    readEndFrame: framesAt(bars - trimBack),
    padLeftFrames: framesAt(Math.max(0, front)),
    padRightFrames: framesAt(Math.max(0, back)),
    originalBars: bars,
    bpm,
    beatsPerBar: beats,
    rate
  });
}
/* XLRBE1 PURE END */
/* LOOPREC-BARS-01: a compact picture of the loop region of the take (max of both channels), the same region the bar edit reads */
function __xenLoopBarPeaks(/** @type {AudioBuffer} */ buffer, source, n = 720) {
  const rate = buffer.sampleRate,
    beats = Math.max(1, Math.round(Number(source.beatsPerBar) || 4)),
    start = Math.max(0, Math.round((Number(source.loopStartSec) || 0) * rate));
  const len = Math.max(
    0,
    Math.min(
      buffer.length - start,
      Math.round(((Number(source.bars) * beats * 60) / Number(source.bpm)) * rate)
    )
  );
  if (!len) return null;
  const out = new Float32Array(n),
    chs = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, i) =>
      buffer.getChannelData(i)
    );
  let top = 0;
  for (let k = 0; k < n; k++) {
    const a = start + Math.floor((k * len) / n),
      z = start + Math.floor(((k + 1) * len) / n);
    let m = 0;
    for (const c of chs)
      for (let i = a; i < z; i += 2) {
        const v = c[i] < 0 ? -c[i] : c[i];
        if (v > m) m = v;
      }
    out[k] = m;
    if (m > top) top = m;
  }
  if (top > 0) for (let k = 0; k < n; k++) out[k] = Math.min(1, out[k] / top);
  return out;
}
/* LOOPREC-SEAM-01: an edited loop (bars trimmed or silent bars added) starts and ends at a cut, not at a place where the music flows on:
   the wrap of the loop and every audio/silence seam would be a jump = a click. Raised-cosine fade (first / last sample exactly 0) over the copied audio, in place, once per edit (cold, not in the audio thread).
   Not for an unedited loop (front = back = 0: the original plays as recorded). */
const __XEN_LOOP_SEAM_SEC = 0.005;
function __xenRackSeamFade(/** @type {Float32Array} */ left, /** @type {Float32Array} */ right, /** @type {number} */ from, /** @type {number} */ length, /** @type {number} */ rate) {
  const f = Math.min(Math.max(2, Math.round(__XEN_LOOP_SEAM_SEC * rate)), length >> 1);
  if (f < 2) return 0;
  for (let i = 0; i < f; i++) {
    const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / f),
      a = from + i,
      z = from + length - 1 - i;
    left[a] *= g;
    right[a] *= g;
    left[z] *= g;
    right[z] *= g;
  }
  return f;
}
async function __xenRackRenderBarEdit(
  /** @type {AudioBuffer} */ buffer,
  /** @type {Xen.MaterialEntry} */ source,
  /** @type {number} */ front,
  /** @type {number} */ back,
  cancelled = () => false,
  /** @type {((prepared: any) => void) | null} */ onPcmReady = null,
  pcmOnly = false
) {
  const rate = buffer.sampleRate,
    beatsPerBar = Math.max(1, Math.round(Number(source.beatsPerBar) || 4));
  const plan = __xenRackBarPlan(
    {
      bars: Math.max(1, Math.round(Number(source.bars) || 1)),
      bpm: Number(source.bpm),
      beatsPerBar,
      rate
    },
    front,
    back
  );
  const start = Math.max(0, Math.round((Number(source.loopStartSec) || 0) * rate));
  const advertisedEnd = Number(source.loopEndSec);
  const bound =
    Number.isFinite(advertisedEnd) && advertisedEnd > 0
      ? Math.min(buffer.length, Math.round(advertisedEnd * rate))
      : buffer.length;
  const usable = Math.max(
    0,
    Math.min(
      bound - start,
      Math.round(((Number(source.bars) * beatsPerBar * 60) / Number(source.bpm)) * rate)
    )
  );
  if (!usable) throw Error("Selected material has no decodable loop audio.");
  const left = new Float32Array(plan.frames),
    right = new Float32Array(plan.frames);
  const inputL = buffer.getChannelData(0),
    inputR = buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1));
  const from = Math.min(plan.readStartFrame, usable),
    to = Math.min(plan.readEndFrame, usable);
  const length = Math.max(0, Math.min(to - from, plan.frames - plan.padLeftFrames));
  for (let i = 0; i < length; i += 32768) {
    if (cancelled()) throw new DOMException("Superseded bar edit.", "AbortError");
    const n = Math.min(32768, length - i),
      src = start + from + i,
      dst = plan.padLeftFrames + i;
    left.set(inputL.subarray(src, src + n), dst);
    right.set(inputR.subarray(src, src + n), dst);
    if (i + 32768 < length) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  /* LOOP-EDIT-SMOOTH-01: a pure trim (no added silent bar) wraps audio into audio, like the Wave Editor's Loop Mask: the SAME seam repair as there
    (click test; if it would click, the loop start is blended from what really follows the new loop end in the take, else the end glides onto the start).
    No fade to zero, so no gap at every wrap. With silent bars the audio borders silence on both sides: the short raised-cosine fade stays. */
  if (front !== 0 || back !== 0) {
    const seam = globalThis.__xenSeamChannels,
      a = start + from;
    if (
      plan.padLeftFrames === 0 &&
      plan.padRightFrames === 0 &&
      length === plan.frames &&
      typeof seam === "function"
    ) {
      try {
        const r = seam([inputL, inputR], null, a, a + length, rate);
        left.set(r.channels[0].subarray(0, length));
        right.set(r.channels[1].subarray(0, length));
      } catch {
        __xenRackSeamFade(left, right, plan.padLeftFrames, length, rate);
      }
    } else __xenRackSeamFade(left, right, plan.padLeftFrames, length, rate);
  }
  if (cancelled()) throw new DOMException("Superseded bar edit.", "AbortError");
  if (onPcmReady) onPcmReady({ plan, pcm: { left, right, rate } });
  if (pcmOnly) return { plan, pcm: { left, right, rate } };
  const blob = await __xenRecorderFloatWav(left, right, rate, cancelled);
  return { blob, plan, sourceFrames: usable, copiedFrames: length, pcm: { left, right, rate } };
}
/* XLRBE1 AUDIO PREVIEW START */
/* Independent preview transport: never render the metronome into saved audio. */
function __xenRackPhaseHandoff(old, edit, /** @type {number} */ now) {
  const barSec = (60 * old.beatsPerBar) / old.bpm;
  const origin = old.origin;
  const nextBar = Math.max(1, Math.ceil((now - origin + 0.004) / barSec));
  const at = origin + nextBar * barSec;
  const oldDuration = old.bars * barSec;
  const elapsed = Math.max(0, at - old.startAt + old.offset);
  const eps = 1e-6;
  let position = ((elapsed % oldDuration) + oldDuration) % oldDuration;
  const oldBoundary = elapsed > eps && Math.abs(position) < eps;
  // The old final bar must be followed by the newly inserted final bar,
  // NOT by an accidental restart at bar one.
  if (oldBoundary && edit.back > old.back && edit.front === old.front) position = oldDuration;
  let mapped = position + (edit.front - old.front) * barSec;
  const duration = edit.bars * barSec;
  if (oldBoundary && edit.front < old.front) mapped = 0; // removed leading bar has no equivalent at wrap
  mapped = ((mapped % duration) + duration) % duration;
  // Removed bars cannot be sounded. At the next boundary we wrap the new cycle.
  return Object.freeze({
    at,
    offset: mapped,
    barSec,
    nextBar,
    oldPosition: position,
    retainsClock: true
  });
}
function __xenRackClickBar(/** @type {BaseAudioContext} */ ctx, bpm, beatsPerBar) {
  const rate = ctx.sampleRate,
    seconds = (beatsPerBar * 60) / bpm,
    frames = Math.max(64, Math.round(seconds * rate));
  const buffer = ctx.createBuffer(1, frames, rate),
    out = buffer.getChannelData(0);
  for (let beat = 0; beat < beatsPerBar; beat++) {
    const first = Math.round((beat * frames) / beatsPerBar),
      length = Math.min(frames - first, Math.round(rate * 0.018));
    const frequency = beat === 0 ? 1450 : 940,
      level = beat === 0 ? 0.35 : 0.22;
    for (let i = 0; i < length; i++)
      out[first + i] +=
        level * Math.exp(-i / (rate * 0.005)) * Math.sin((2 * Math.PI * frequency * i) / rate);
  }
  return buffer;
}
function __xenRackCreatePreviewTransport() {
  let /** Set by start(). @type {AudioContext} */ ctx = /** @type {any} */ (null),
    output = null,
    current = null,
    pending = null,
    /** @type {AudioBufferSourceNode | null} */ clickSource = null,
    clickGain = null,
    metronome = false,
    closed = false;
  let /** @type {AudioContext | null} */ startingCtx = null,
    startEpoch = 0;
  const mkBuffer = (draft) => {
    const raw = draft.pcm;
    if (!raw || !raw.left || !raw.right) throw Error("PCM preview not prepared.");
    const buffer = ctx.createBuffer(2, raw.left.length, raw.rate);
    buffer.copyToChannel(raw.left, 0);
    buffer.copyToChannel(raw.right, 1);
    return buffer;
  };
  const makeSource = (draft, /** @type {number} */ at, /** @type {number} */ offset, gainStart = 1) => {
    const node = ctx.createBufferSource(),
      gain = ctx.createGain();
    node.buffer = mkBuffer(draft);
    node.loop = true;
    node.connect(gain);
    gain.connect(output);
    gain.gain.setValueAtTime(gainStart, at);
    node.start(at, Math.max(0, Math.min(offset, node.buffer.duration - 0.000001)));
    node.onended = () => {
      try {
        node.disconnect();
        gain.disconnect();
      } catch {}
    };
    return { node, gain, startAt: at, offset };
  };
  const fadeOut = (part, /** @type {number} */ at) => {
    if (!part) return;
    try {
      const /** @type {AudioParam} */ param = part.gain.gain;
      param.cancelScheduledValues(at);
      param.setValueAtTime(1, at);
      param.linearRampToValueAtTime(0, at + 0.012);
      part.node.stop(at + 0.014);
    } catch {}
  };
  const deactivate = (part, /** @type {number} */ now) => {
    if (!part) return;
    try {
      part.node.stop(now);
      part.node.disconnect();
      part.gain.disconnect();
    } catch {}
  };
  const tickOff = (/** @type {number} */ now) => {
    if (!clickSource) return;
    const old = clickSource;
    clickSource = null;
    try {
      clickGain.gain.cancelScheduledValues(now);
      clickGain.gain.setTargetAtTime(0, now, 0.003);
      old.stop(now + 0.035);
    } catch {}
    old.onended = () => {
      try {
        old.disconnect();
      } catch {}
    };
  };
  const tickOn = () => {
    if (!ctx || !current || clickSource) return;
    clickGain = ctx.createGain();
    clickGain.gain.value = 0;
    clickGain.connect(output);
    const meterSource = ctx.createBufferSource();
    meterSource.buffer = __xenRackClickBar(ctx, current.bpm, current.beatsPerBar);
    meterSource.loop = true;
    meterSource.connect(clickGain);
    const now = ctx.currentTime + 0.012,
      offset = (((now - current.origin) % current.barSec) + current.barSec) % current.barSec;
    meterSource.start(now, offset);
    clickGain.gain.setTargetAtTime(1, now, 0.004);
    clickSource = meterSource;
  };
  // Pending transitions are scheduled at audio time; React does not become
  // the transport clock. A new edit before the boundary replaces the plan.
  const settlePending = () => {
    if (pending && ctx.currentTime >= pending.at + 0.015) {
      current = pending.next;
      pending = null;
    }
  };
  async function start(draft, settings) {
    if (closed) return;
    const epoch = ++startEpoch;
    if (ctx || startingCtx) await releaseContext();
    if (closed || epoch !== startEpoch) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw Error("Web Audio preview unavailable.");
    const localCtx = new AC();
    startingCtx = localCtx;
    try {
      await localCtx.resume();
      if (closed || epoch !== startEpoch) return;
      startingCtx = null;
      ctx = localCtx;
      output = ctx.createGain();
      output.gain.value = 0.66;
      output.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(ctx) || ctx.destination);
      const startAt = ctx.currentTime + 0.045,
        barSec = (60 * settings.beatsPerBar) / settings.bpm;
      current = {
        ...settings,
        barSec,
        origin: startAt,
        ...makeSource(draft, startAt, 0)
      };
      if (metronome) tickOn();
    } catch (error) {
      if (epoch !== startEpoch) return;
      await releaseContext();
      if (epoch === startEpoch) throw error;
    }
  }
  function replace(draft, settings) {
    if (!ctx || !current) return false;
    settlePending();
    const handoff = __xenRackPhaseHandoff(current, settings, ctx.currentTime);
    const at = handoff.at;
    // Cancel an unplayed render if the user moves a regulator again.
    if (pending) {
      deactivate(pending.next, ctx.currentTime);
      pending = null;
    }
    const incoming = makeSource(draft, at, handoff.offset, 0);
    incoming.gain.gain.linearRampToValueAtTime(1, at + 0.012);
    const outgoing = current;
    fadeOut(outgoing, at);
    const next = {
      ...settings,
      barSec: handoff.barSec,
      origin: current.origin,
      ...incoming
    };
    pending = { at, next };
    // The click continues on the original musical clock, never restarts.
    return handoff;
  }
  function setMetronome(/** @type {boolean} */ on) {
    metronome = !!on;
    if (!ctx) return;
    if (on) tickOn();
    else tickOff(ctx.currentTime);
  }
  async function releaseContext() {
    const opening = startingCtx;
    startingCtx = null;
    if (opening) {
      await opening.close().catch(() => {});
      return;
    }
    if (!ctx) return;
    const c = ctx,
      now = c.currentTime;
    tickOff(now);
    if (pending) {
      deactivate(pending.next, now);
      pending = null;
    }
    fadeOut(current, now);
    ctx = /** @type {any} */ (null);
    output = null;
    current = null;
    clickGain = null;
    await new Promise((resolve) => setTimeout(resolve, 25));
    await c.close().catch(() => {});
  }
  function stop() {
    startEpoch++;
    return releaseContext();
  }
  function dispose() {
    closed = true;
    return stop();
  }
  return {
    start,
    replace,
    setMetronome,
    stop,
    dispose,
    running: () => !!ctx,
    clock: () => {
      if (!ctx) return null;
      settlePending();
      return {
        ...current,
        currentTime: globalThis.__XenVisualClock?.smoothTime?.(ctx) ?? ctx.currentTime,
        pendingAt: pending?.at ?? null
      };
    }
  };
}
/* XLRBE1 AUDIO PREVIEW END */

/* LOOPREC-BARS-01: the bars of a loop made visible. The original audio is drawn over its bars (bar numbers of the take, beat lines when there is room);
   two handles mark the beginning and the end of the loop and snap to bar lines while dragged: drag inwards = trim bars, outwards = add silent bars.
   The handles drive the SAME front / back edit as the − / + buttons (one owner: __XenRackLiveBarEdits), so live play and preview follow at the next bar.
   The view is frozen while a handle is held, so the grid does not move under the pointer. */
function __XenLoopBarMap({ bars, beatsPerBar, front, back, peaks, disabled, onEdges }) {
  const canvas = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    box = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    drag = P.useRef(/** @type {string | null} */ (null)),
    [frozen, setFrozen] = P.useState(null),
    [width, setWidth] = P.useState(480);
  const s = -front,
    e = bars + back,
    live = { lo: Math.min(0, s) - 1, hi: Math.max(bars, e) + 1 },
    view = frozen || live,
    span = Math.max(1, view.hi - view.lo);
  const xOf = (/** @type {number} */ b) => ((b - view.lo) / span) * 100;
  P.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setWidth(Math.max(160, Math.round(el.clientWidth)));
    fit();
    if (typeof ResizeObserver === "function" && el instanceof Element) {
      const ro = new ResizeObserver(fit);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  P.useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1),
      W = width,
      H = 88;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const g = /** @type {CanvasRenderingContext2D} */ (cv.getContext("2d"));
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const X = (/** @type {number} */ b) => ((b - view.lo) / span) * W,
      top = 16,
      mid = top + (H - top) / 2,
      amp = (H - top) / 2 - 3;
    // the loop that will play (kept bars + added silence)
    g.fillStyle = "rgba(32,201,179,.12)";
    g.fillRect(X(s), top, X(e) - X(s), H - top);
    // silent bars outside the original audio, inside the loop: hatched
    g.save();
    g.beginPath();
    g.rect(X(s), top, X(e) - X(s), H - top);
    g.clip();
    g.strokeStyle = "rgba(143,206,204,.22)";
    g.lineWidth = 1;
    for (const [a, b] of [
      [s, 0],
      [bars, e]
    ])
      if (b > a)
        for (let x = X(a) - H; x < X(b); x += 7) {
          g.beginPath();
          g.moveTo(x, H);
          g.lineTo(x + H - top, top);
          g.stroke();
        }
    g.restore();
    // the original audio over its bars: bright inside the loop, dim where it is trimmed
    if (peaks && peaks.length) {
      const n = peaks.length;
      for (let x = Math.max(0, Math.floor(X(0))); x < Math.min(W, Math.ceil(X(bars))); x++) {
        const b = view.lo + ((x + 0.5) / W) * span;
        if (b < 0 || b >= bars) continue;
        const v = peaks[Math.min(n - 1, Math.floor((b / bars) * n))] || 0,
          y = Math.max(0.5, v * amp);
        g.fillStyle = b >= s && b < e ? "#7fe3d6" : "rgba(127,227,214,.25)";
        g.fillRect(x, mid - y, 1, 2 * y);
      }
    } else {
      g.fillStyle = "rgba(143,206,204,.18)";
      g.fillRect(X(0), mid - 1, X(bars) - X(0), 2);
    }
    // grid: bar lines (numbered after the bars of the take), beat lines when there is room
    const ppb = W / span,
      beat = ppb / Math.max(1, beatsPerBar) >= 7,
      every = Math.max(1, Math.ceil(22 / ppb));
    g.font = "10px ui-monospace,monospace";
    g.textBaseline = "top";
    for (let k = Math.ceil(view.lo); k <= Math.floor(view.hi); k++) {
      const x = Math.round(X(k)) + 0.5;
      g.strokeStyle = k >= 0 && k <= bars ? "rgba(217,245,244,.45)" : "rgba(217,245,244,.18)";
      g.beginPath();
      g.moveTo(x, top);
      g.lineTo(x, H);
      g.stroke();
      if (beat && k < view.hi)
        for (let q = 1; q < beatsPerBar; q++) {
          const xb = Math.round(X(k + q / beatsPerBar)) + 0.5;
          g.strokeStyle = "rgba(217,245,244,.08)";
          g.beginPath();
          g.moveTo(xb, top);
          g.lineTo(xb, H);
          g.stroke();
        }
      if (k < view.hi && (k - Math.ceil(view.lo)) % every === 0) {
        g.fillStyle = k >= 0 && k < bars ? "#a6dad8" : "#557a80";
        g.fillText(k >= 0 && k < bars ? String(k + 1) : "·", x + 3, 2);
      }
    }
    g.strokeStyle = "#ffe18d";
    g.lineWidth = 2;
    g.strokeRect(X(s) + 1, top + 1, X(e) - X(s) - 2, H - top - 2);
  }, [width, peaks, bars, beatsPerBar, s, e, view.lo, view.hi]);
  const toBar = (clientX) => {
    const r = /** @type {HTMLElement} */ (box.current).getBoundingClientRect();
    return Math.round(view.lo + ((clientX - r.left) / Math.max(1, r.width)) * span);
  };
  const down = (/** @type {string} */ edge, /** @type {Xen.PointerInput} */ ev) => {
    if (disabled) return;
    ev.preventDefault();
    ev.stopPropagation();
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    drag.current = edge;
    setFrozen({ ...view });
  };
  const move = (ev) => {
    const edge = drag.current;
    if (!edge) return;
    const b = toBar(ev.clientX);
    if (edge === "front") {
      if (b !== s) onEdges(-b, back);
    } else if (b - bars !== back) onEdges(front, b - bars);
  };
  const up = () => {
    drag.current = null;
    setFrozen(null);
  };
  const key = (/** @type {string} */ edge, /** @type {Xen.KeyInput} */ ev) => {
    const d = ev.key === "ArrowLeft" ? -1 : ev.key === "ArrowRight" ? 1 : 0;
    if (!d || disabled) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (edge === "front") onEdges(front - d, back);
    else onEdges(front, back + d);
  };
  const handle = (/** @type {string} */ edge, /** @type {number} */ at, /** @type {string} */ label, value) =>
    u.jsx("button", {
      type: "button",
      className: "xen-loop-bar-handle",
      "data-edge": edge,
      role: "slider",
      "aria-label": label,
      "aria-valuenow": value,
      "aria-valuetext":
        value === 0
          ? "unchanged"
          : (value > 0 ? "+" : "") + value + " bar" + (Math.abs(value) === 1 ? "" : "s"),
      disabled,
      title:
        label +
        " · drag to a bar line (inwards trims, outwards adds silent bars) · arrow keys: one bar",
      style: { left: "calc(" + xOf(at) + "% - 7px)" },
      onPointerDown: (ev) => down(edge, ev),
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: up,
      onKeyDown: (ev) => key(edge, ev)
    });
  return u.jsxs("div", {
    className: "xen-loop-bar-map",
    ref: box,
    "data-xen-loop-bar-map": "true",
    children: [
      u.jsx("canvas", { ref: canvas, style: { width: "100%", height: 88 }, "aria-hidden": true }),
      handle("front", s, "Loop beginning", front),
      handle("back", e, "Loop end", back),
      u.jsx("span", {
        className: "xen-loop-bar-legend",
        children:
          "Take: " +
          bars +
          " bar" +
          (bars === 1 ? "" : "s") +
          " · loop: " +
          (e - s) +
          " bar" +
          (e - s === 1 ? "" : "s") +
          (front || back
            ? " (" +
              (front ? "beginning " + (front > 0 ? "+" : "") + front : "") +
              (front && back ? ", " : "") +
              (back ? "end " + (back > 0 ? "+" : "") + back : "") +
              ")"
            : "")
      })
    ]
  });
}

function __XenLoopRackBarEditor({ entry, onClose, onRemove, onDelete, onSaved, onRenamed }) {
  const [source, setSource] = P.useState(/** @type {Xen.MaterialEntry | null} */ (null)),
    [front, setFront] = P.useState(0),
    [back, setBack] = P.useState(0);
  const [draft, setDraft] = P.useState(null),
    [busy, setBusy] = P.useState(true),
    [saving, setSaving] = P.useState(false),
    [error, setError] = P.useState("");
  const [playing, setPlaying] = P.useState(false),
    [metronome, setMetronome] = P.useState(false),
    [name, setName] = P.useState(""),
    [peaks, setPeaks] = P.useState(/** @type {Float32Array | null} */ (null));
  const engine = P.useRef(null),
    decoded = P.useRef(/** @type {AudioBuffer | null} */ (null)),
    job = P.useRef(0),
    closed = P.useRef(false),
    scopeAtOpen = P.useRef(__XenRackLiveBarEdits.scopeVersion());
  function stopPreview() {
    if (engine.current) {
      const old = engine.current;
      engine.current = null;
      void old.dispose();
    }
    setPlaying(false);
  }
  P.useEffect(() => {
    closed.current = false;
    scopeAtOpen.current = __XenRackLiveBarEdits.scopeVersion();
    let dead = false;
    setBusy(true);
    setError("");
    const prior = __XenRackLiveBarEdits.intentFor(entry.id) ?? __XenRackLiveBarEdits.get(entry.id);
    setFront(prior?.front ?? 0);
    setBack(prior?.back ?? 0);
    setDraft(null);
    setName(__xenMaterialDisplayName(entry));
    __ensureMaterialLibraryHydrated()
      .then(() => {
        if (dead) return;
        const found = bs().entries.find((row) => row.id === entry.id);
        if (!found?.blob?.size) throw Error("Saved PCM source is unavailable.");
        if (
          !Number.isFinite(found.bpm) ||
          found.bpm <= 0 ||
          !Number.isFinite(found.bars) ||
          found.bars <= 0
        )
          throw Error("Material needs valid BPM and bar metadata.");
        setSource(found);
      })
      .catch((e) => {
        if (!dead) setError(e.message);
      })
      .finally(() => {
        if (!dead) setBusy(false);
      });
    return () => {
      dead = true;
      closed.current = true;
      job.current++;
      stopPreview();
      decoded.current = null;
    };
  }, [entry.id]);
  P.useEffect(() => {
    if (!source) return;
    let abandoned = false;
    const version = ++job.current,
      scopeVersion = __XenRackLiveBarEdits.scopeVersion();
    setDraft(null);
    setBusy(true);
    setError("");
    const timer = setTimeout(
      async () => {
        try {
          if (!decoded.current) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) throw Error("Audio decoding is unavailable.");
            const ctx = new AC();
            try {
              const data = await source.blob.arrayBuffer();
              const decodedBuffer = await ctx.decodeAudioData(data);
              if (abandoned || version !== job.current) return;
              decoded.current = decodedBuffer;
              setPeaks(__xenLoopBarPeaks(decodedBuffer, source));
            } finally {
              await ctx.close().catch(() => {});
            }
          }
          const stale = () =>
            abandoned ||
            version !== job.current ||
            closed.current ||
            scopeVersion !== __XenRackLiveBarEdits.scopeVersion();
          /* LOOP-TRIM-LIGHT-01: nothing is rendered per edit any more. A pure trim publishes a light edit (no PCM); PCM is made only where it is
       needed: added silent bars (live), the running preview, and Save (then also the WAV, once). */
          const plan = __xenRackBarPlan(
            {
              bars: Math.max(1, Math.round(Number(source.bars) || 1)),
              bpm: Number(source.bpm),
              beatsPerBar: Math.max(1, Math.round(Number(source.beatsPerBar) || 4)),
              rate: decoded.current.sampleRate
            },
            front,
            back
          );
          const trim = front <= 0 && back <= 0;
          if (trim) {
            if (stale()) return;
            if (front === 0 && back === 0) __XenRackLiveBarEdits.clear(source.id);
            else __XenRackLiveBarEdits.publish(source.id, { plan }, front, back);
          }
          let result = /** @type {any} */ ({ plan, pcm: null, blob: null });
          if (!trim || engine.current)
            result = await __xenRackRenderBarEdit(
              decoded.current,
              source,
              front,
              back,
              stale,
              (prepared) => {
                if (stale() || trim) return;
                __XenRackLiveBarEdits.publish(source.id, prepared, front, back);
              },
              true
            );
          if (abandoned || version !== job.current) return;
          setDraft(result);
        } catch (e) {
          if (!abandoned && e.name !== "AbortError") setError(e.message || String(e));
        } finally {
          if (!abandoned && version === job.current) setBusy(false);
        }
      },
      decoded.current ? 40 : 120
    );
    return () => {
      abandoned = true;
      clearTimeout(timer);
    };
  }, [source, front, back]);
  /* LOOP-TRIM-LIGHT-01: PCM of the current edit on demand (preview, Save); a light draft is rendered once and kept. */
  const materialize = async (withBlob = false) => {
    if (!draft || !source || !decoded.current) throw Error("Loop not prepared.");
    if (draft.pcm && (!withBlob || draft.blob)) return draft;
    const f = front,
      b = back,
      r = await __xenRackRenderBarEdit(
        decoded.current,
        source,
        f,
        b,
        () => closed.current,
        null,
        !withBlob
      );
    if (f === front && b === back) setDraft(r);
    return r;
  };
  /* LOOPREC-BARS-01: both edges at once (the bar map); the same checks and the same owner as the − / + buttons */
  const setEdges = (f, b) => {
    if (!source || saving || (f === front && b === back)) return;
    try {
      __xenRackBarPlan(
        {
          bars: source.bars,
          bpm: source.bpm,
          beatsPerBar: source.beatsPerBar || 4,
          rate: decoded.current?.sampleRate || 48000
        },
        f,
        b
      );
      if (!__XenRackLiveBarEdits.setIntent(source.id, f, b, scopeAtOpen.current))
        throw Error("Session changed; reopen the Loop Editor.");
      setFront(f);
      setBack(b);
      setError("");
    } catch (e) {
      /* an impossible position (no bar of the take left, more than 128 bars) is simply not taken */
    }
  };
  const adjust = (/** @type {string} */ edge, /** @type {number} */ amount) => {
    if (!source || busy || saving) return;
    const f = front + (edge === "front" ? amount : 0),
      b = back + (edge === "back" ? amount : 0);
    try {
      __xenRackBarPlan(
        {
          bars: source.bars,
          bpm: source.bpm,
          beatsPerBar: source.beatsPerBar || 4,
          rate: decoded.current?.sampleRate || 48000
        },
        f,
        b
      );
      if (!__XenRackLiveBarEdits.setIntent(source.id, f, b, scopeAtOpen.current))
        throw Error("Session changed; reopen the Loop Editor.");
      if (edge === "front") setFront(f);
      else setBack(b);
    } catch (e) {
      setError(e.message);
    }
  };
  const preview = async () => {
    if (engine.current) {
      stopPreview();
      return;
    }
    if (!draft || !source) return;
    const transport = __xenRackCreatePreviewTransport();
    engine.current = transport;
    try {
      const ready = await materialize();
      if (engine.current !== transport) return;
      transport.setMetronome(metronome);
      await transport.start(ready, {
        bars: ready.plan.bars,
        front,
        back,
        bpm: source.bpm,
        beatsPerBar: source.beatsPerBar || 4
      });
      if (engine.current === transport) setPlaying(true);
    } catch (e) {
      if (engine.current === transport) {
        engine.current = null;
        setPlaying(false);
        setError("Preview: " + e.message);
      }
      void transport.dispose();
    }
  };
  const toggleMetro = () => {
    const next = !metronome;
    setMetronome(next);
    engine.current?.setMetronome(next);
  };
  P.useEffect(() => {
    if (!draft?.pcm || !engine.current || !playing || !source) return;
    try {
      engine.current.replace(draft, {
        bars: draft.plan.bars,
        front,
        back,
        bpm: source.bpm,
        beatsPerBar: source.beatsPerBar || 4
      });
    } catch (e) {
      setError("Live preview: " + e.message);
    }
  }, [draft]);
  const save = async () => {
    if (!draft || busy || saving || !source) return;
    setSaving(true);
    stopPreview();
    setError("");
    try {
      const n = String(name || "")
        .trim()
        .slice(0, 100);
      if (!n) throw Error("Please enter a name.");
      const ready = await materialize(true);
      const duration = ready.plan.frames / ready.plan.rate;
      const meta = {
        name: n,
        role: "loop",
        bars: ready.plan.bars,
        bpm: source.bpm,
        beatsPerBar: source.beatsPerBar || 4,
        durationSec: duration,
        loopStartSec: 0,
        loopEndSec: duration,
        intendedLoopDurationSec: duration,
        renderMode: "live-pcm",
        sourceVersion: "looprack-bar-editor-v1",
        rootHz: source.rootHz ?? null
      };
      const saved = await __registerDurableMaterial(Yd(meta, ready.blob), {
        selectOnRegister: false
      });
      __XenQuick.add({ kind: "material", id: saved.id, name: saved.name });
      onSaved(saved);
      onClose();
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setSaving(false);
    }
  };
  const renameOriginal = async () => {
    if (!source || saving) return;
    const desired = String(name || "").trim();
    if (!desired) {
      setError("Enter a name to rename the original.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await QA(entry.id, { name: desired });
      if (!saved || saved.id !== entry.id) throw Error("Original rename was not confirmed.");
      setSource(saved);
      setName(saved.name);
      onRenamed?.(saved);
    } catch (error) {
      setError("Rename Original failed: " + (error?.message || String(error)));
    } finally {
      setSaving(false);
    }
  };
  let plan = null;
  try {
    if (source)
      plan = __xenRackBarPlan(
        {
          bars: source.bars,
          bpm: source.bpm,
          beatsPerBar: source.beatsPerBar || 4,
          rate: decoded.current?.sampleRate || 48000
        },
        front,
        back
      );
  } catch {}
  const control = (/** @type {string} */ edge, /** @type {string} */ label, /** @type {number} */ delta) =>
    u.jsx("button", {
      type: "button",
      disabled: busy || saving || !source,
      "aria-label": label,
      onClick: () => adjust(edge, delta),
      children: delta < 0 ? "−" : "+",
      title: label
    });
  return ao.createPortal(
    u.jsx("div", {
      className: "xen-rack-bar-scrim",
      onPointerDown: (e) => e.stopPropagation(),
      onClick: (e) => {
        e.stopPropagation();
        if (e.currentTarget === e.target) onClose();
      },
      onKeyDown: (e) => {
        e.stopPropagation();
        if (e.key === "Escape") onClose();
      },
      children: u.jsxs("section", {
        className: "xen-rack-bar-dialog",
        role: "dialog",
        "aria-modal": true,
        "aria-label": "Material Loop Editor",
        children: [
          u.jsxs("header", {
            children: [
              u.jsxs("div", {
                children: [
                  u.jsx("small", { children: "LOOP RACK · MATERIAL" }),
                  u.jsx("h2", { children: __xenMaterialDisplayName(entry) })
                ]
              }),
              u.jsx("button", {
                type: "button",
                className: "xen-rack-bar-close",
                onClick: onClose,
                "aria-label": "Close editor",
                children: "×"
              })
            ]
          }),
          u.jsxs("div", {
            className: "xen-rack-bar-total",
            children: [
              u.jsx("span", { children: "LOOP LENGTH" }),
              u.jsxs("strong", {
                children: [plan?.bars ?? "—", u.jsx("small", { children: " BARS" })]
              })
            ]
          }),
          source
            ? u.jsx(__XenLoopBarMap, {
                bars: Math.max(1, Math.round(Number(source.bars) || 1)),
                beatsPerBar: Math.max(1, Math.round(Number(source.beatsPerBar) || 4)),
                front,
                back,
                peaks,
                disabled: saving,
                onEdges: setEdges
              })
            : null,
          u.jsxs("div", {
            className: "xen-rack-bar-edges",
            children: [
              u.jsxs("div", {
                children: [
                  u.jsx("b", { children: "BEGINNING" }),
                  u.jsxs("div", {
                    className: "xen-rack-bar-ctrl",
                    children: [
                      control("front", "Remove one bar at beginning", -1),
                      u.jsx("span", {
                        children: front === 0 ? "0" : (front > 0 ? "+" : "") + front
                      }),
                      control(
                        "front",
                        front < 0
                          ? "Restore one trimmed original bar at beginning"
                          : "Add one silent bar at beginning",
                        1
                      )
                    ]
                  })
                ]
              }),
              u.jsxs("div", {
                children: [
                  u.jsx("b", { children: "END" }),
                  u.jsxs("div", {
                    className: "xen-rack-bar-ctrl",
                    children: [
                      control("back", "Remove one bar at end", -1),
                      u.jsx("span", { children: back === 0 ? "0" : (back > 0 ? "+" : "") + back }),
                      control(
                        "back",
                        back < 0
                          ? "Restore one trimmed original bar at end"
                          : "Add one silent bar at end",
                        1
                      )
                    ]
                  })
                ]
              })
            ]
          }),
          u.jsx("p", {
            className: "xen-rack-bar-note",
            children:
              "Drag the yellow handles to a bar line, or use − / +: inwards trims bars, outwards adds silent bars. Live / preview changes at the next bar without restarting the beat clock. Original audio stays intact."
          }),
          u.jsxs("div", {
            className: "xen-rack-bar-preview",
            children: [
              u.jsx("button", {
                type: "button",
                onClick: preview,
                disabled: (!playing && (busy || !draft)) || saving,
                children: playing ? "■ Stop loop" : "▶ Preview in loop"
              }),
              u.jsx("button", {
                type: "button",
                "aria-pressed": metronome,
                onClick: toggleMetro,
                children: metronome ? "♩ Metronome ON" : "♩ Metronome OFF"
              }),
              u.jsx("span", {
                children: busy
                  ? "Preparing next loop…"
                  : draft
                    ? draft.plan.bars +
                      " bars · " +
                      (draft.plan.frames / draft.plan.rate).toFixed(2) +
                      " s"
                    : "No preview"
              })
            ]
          }),
          u.jsx("input", {
            type: "text",
            "aria-label": "Material name for Rename Original or Save as New Material",
            maxLength: 100,
            value: name,
            onChange: (e) => setName(e.target.value)
          }),
          error && u.jsx("p", { className: "xen-rack-bar-error", role: "alert", children: error }),
          u.jsxs("footer", {
            children: [
              u.jsx("button", { type: "button", onClick: onClose, children: "Done" }),
              u.jsx("button", {
                type: "button",
                disabled: !source || saving,
                onClick: renameOriginal,
                children: "Rename Original"
              }),
              u.jsx("button", {
                type: "button",
                className: "xen-rack-bar-save",
                disabled: !draft || busy || saving,
                onClick: save,
                children: saving ? "Saving…" : "Save as New Material"
              }),
              u.jsx("button", {
                type: "button",
                onClick: onRemove,
                children: "Remove from this Session"
              }),
              __XenMetaSessions.activeSessionTakeIds().includes(entry.id) &&
                u.jsx("button", {
                  type: "button",
                  className: "xen-rack-bar-delete",
                  onClick: onDelete,
                  children: "Delete original take"
                })
            ]
          })
        ]
      })
    }),
    document.body
  );
}

/* M5: A Loop-Rec Session Take is an owned audio asset, not a disposable Session tile.
   Removing its Session reference releases the SAME native audio ID to the Material
   library. Never require Save as New Material or Delete Original Take. */
async function __xenReleaseSessionTakeToLibrary(entry) {
  if (!entry || entry.kind !== "material" || typeof entry.id !== "string")
    throw Error("Invalid Material reference.");
  if (!entry.id.startsWith("loop-rec-")) return __XenMetaSessions.detachLiveMaterial(entry);
  if (!__XenMetaSessions.activeSessionTakeIds().includes(entry.id))
    return __XenMetaSessions.detachLiveMaterial(entry);
  if (!__XenQuick.getItems().some((row) => row.kind === "material" && row.id === entry.id))
    throw Error("Take is not in the active Quick Rack.");
  if (__xenMaterialImportBusy) throw Error("Material import is in progress.");
  await __ensureMaterialLibraryHydrated();
  const original =
    bs().entries.find((row) => row.id === entry.id) ??
    (await Uhe(QT, entry.id, "Could not find original Session Take"));
  if (!original || original.id !== entry.id || !original.blob?.size)
    throw Error("Original Take audio is unavailable; no reference removed.");
  // Another saved Session may still reference a Take already released to the global library.
  // Its own Session inventory can be detached without promoting the same asset twice.
  if (!original.sessionTake) return __XenMetaSessions.detachLiveMaterial(entry);
  const promoted = { ...original, sessionTake: false, loopRecIntent: undefined };
  let ownerChanged = false;
  try {
    __materialNextWrite(entry.id);
    Ww.delete(entry.id);
    await KT(promoted);
    ownerChanged = true;
    const readBack = await Uhe(QT, entry.id, "Cannot verify released Take");
    if (!readBack || readBack.sessionTake || readBack.id !== original.id || !readBack.blob?.size)
      throw Error("Released Take failed IDB read-back.");
    if (!__XenMetaSessions.detachLiveMaterial(entry))
      throw Error(__XenMetaSessions.snapshot().error || "Could not remove Session Take reference.");
    // Durable Session and native owner are already committed. A view refresh
    // failure must NOT revert only the native owner and split this transaction.
    try {
      GS([...bs().entries.filter((row) => row.id !== entry.id), UT(promoted)]);
      Vw("updated", { id: entry.id, name: promoted.name, role: promoted.role });
    } catch (publicationError) {
      console.warn("[xensonar][take-release][view-refresh]", publicationError);
    }
    return true;
  } catch (error) {
    if (ownerChanged) {
      try {
        await KT(original);
      } catch (rollback) {
        throw Error(
          "Remove failed and original Take ownership could not be restored: " +
            error.message +
            " · " +
            rollback.message +
            " · BACK UP BEFORE RETRYING"
        );
      }
    }
    throw error;
  }
}
