/**
 * Myzel — Spatial Effect Mapping & Decoupling Parameter Transforms
 *
 * Part of js-010-main-bundle. Maps playfield particle/swarm gestures and space
 * decoupling parameters into Myzel post-FX modulation targets. Resonance HUD and
 * material loop bridge controls continue in 01b_resonance_hud_and_loop_bridge.js.
 */

/* Myzel G2: JI interval and audio organ are independent coordinates.
   Spatial reset permutes the 11 real organ processors across 12 original nodes.
   A twelfth copy is deliberately chosen anew for every constellation.
   The chosen mapping is attached to the nodes and persisted with the constellation;
   no random choices occur on the audio thread or during a ball gesture. */
const MYZEL_JI_EFFECTS = Object.freeze([
  "resonator",
  "formant_filter",
  "spectral_tilt",
  "wavefolder",
  "sub_harmonic",
  "shimmer_delay",
  "comb_filter",
  "grain_blur",
  "drive",
  "chorus",
  "bitcrusher"
]);
const MYZEL_JI_EFFECT_LABELS = Object.freeze({
  resonator: "Resonator",
  formant_filter: "Formant",
  spectral_tilt: "Tilt",
  wavefolder: "Fold",
  sub_harmonic: "Sub",
  shimmer_delay: "Shimmer",
  comb_filter: "Comb",
  grain_blur: "Korn",
  drive: "Drive",
  chorus: "Chorus",
  bitcrusher: "Crush"
});
function myzelRandomEffectAssignments(nodes, random = Math.random) {
  const assignable = nodes.filter((node) => !node.isCustomResident).length;
  if (!assignable) return nodes.slice();
  // Use one random draw per selection, including the extra organ and each swap.
  const randomIndex = (/** @type {number} */ n) => {
    const value = random();
    return Math.max(0, Math.min(n - 1, Math.floor((Number.isFinite(value) ? value : 0) * n)));
  };
  // Every 12-node layout contains the complete eleven-colour palette and
  // one independently drawn duplicate. Shuffle before assigning to JI labels.
  const order = MYZEL_JI_EFFECTS.slice();
  while (order.length < assignable)
    order.push(MYZEL_JI_EFFECTS[randomIndex(MYZEL_JI_EFFECTS.length)]);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  let i = 0;
  return nodes.map((node) =>
    node.isCustomResident
      ? node
      : {
          ...node,
          myzelEffectModuleType: order[i++]
        }
  );
}
function myzelAssignEffectToNode(nodes, nodeId, effectType) {
  if (!MYZEL_JI_EFFECTS.includes(effectType)) return false;
  const node = nodes.find((n) => String(n.residentId ?? n.id ?? n.label) === String(nodeId));
  if (!node || node.isCustomResident) return false;
  node.myzelEffectModuleType = effectType;
  delete node.myzelEffectPresetId; // An explicit type takes precedence over a preset.
  return true;
}
function L6(/** @type {string} */ e, /** @type {string} */ t) {
  return e.includes(`· ${t}`) ? e : `${e} · ${t}`;
}
/* xen-lazy:nodal */
const Moe = hg
  .map((e) => ({
    value: e.value,
    label: L6(e.label, "Residents"),
    hint: "Built-in Resident Timbre",
    originLabel: "Residents"
  }))
  .sort((e, t) => e.label.localeCompare(t.label));
/* xen-lazy:nodal */

/* xen-lazy:nodal */
const Coe = {
  enhancer: {
    label: "Enhancer / Mastering Mode",
    eyebrow: ooe,
    description:
      "Mycelium remains a networked effects and coloring tool here. Routing, body, drive and post-FX remain openly visible."
  },
  installation: {
    label: "Art Installation Mode / Resident Constellations",
    eyebrow: ioe,
    description:
      "The root remains as a stable reference. The ball moves above it, while Resident Nodes can be observed and moved as fixed sound bodies and played differently in Classic and Variant modes."
  }
};
/* Advanced JI ↔ organ assignment: optional, outside the fixed-height performance canvas.
   Reads the same resident array consumed by the spatial/audio snapshot. */

/* xen-lazy:nodal */

/* xen-lazy:nodal */
function S2({ title: e }) {
  return u.jsx("div", {
    className:
      "mx-auto flex h-full max-w-2xl items-center justify-center p-4 text-center text-sm text-neutral-400",
    children: u.jsxs("div", {
      className: "rounded-2xl border border-neutral-800 bg-neutral-950/80 p-4",
      children: [e, " is archived in the Core build."]
    })
  });
}
const __XenNodalLazyRoom = P.lazy(() =>
  Promise.resolve().then(() => ({ default: __xenLoadDeferred("nodal").koe }))
);
function Poe({
  room: e,
  mainRoomProps: t,
  topologyPanelProps: n,
  xenpolarRoomProps: r
}) {
  return u.jsxs(u.Fragment, {
    children: [
      e === "MAIN" && u.jsx(S2, { title: "Xensonar Family" }),
      e === "NEXUS" &&
        u.jsx("div", {
          className: "flex items-center justify-center h-full opacity-50",
          children: u.jsx("p", {
            children:
              "II. The former Nexus has been folded into the Family Room in this UI iteration."
          })
        }),
      e === "TOPOLOGY" &&
        u.jsx(P.Suspense, {
          fallback: u.jsx("div", {
            className: "p-4 text-xs text-neutral-400",
            children: "Loading Nodal Center …"
          }),
          children: u.jsx(__XenNodalLazyRoom, { ...n })
        }),
      e === "XENPOLAR" &&
        u.jsx(P.Suspense, {
          fallback: u.jsx("div", {
            className: "p-4 text-xs text-neutral-400",
            children: "Loading Xensonar Variante …"
          }),
          children: u.jsx(__XenXenpolarLazyRoom, { ...r })
        }),
      e === "MULTITRACK" &&
        u.jsx(P.Suspense, {
          fallback: u.jsx("div", {
            className: "p-4 text-xs text-neutral-400",
            children: "Loading Multitrack …"
          }),
          children: u.jsx(__XenMultitrackLazyRoom, {})
        }),
      e === "PSYLAB" &&
        u.jsx(P.Suspense, {
          fallback: u.jsx("div", {
            className: "p-4 text-xs text-neutral-400",
            children: "Loading Psychedelic Lab …"
          }),
          children: u.jsx(__XenPsyLabLazyRoom, {})
        })
    ]
  });
}
/* ROOM4-01: Room IV (Multitrack) is a deferred chunk; nothing of it runs before the room is opened. */
/* ROOM5-01: Room V (Psychedelic Lab) is a deferred chunk as well. */
const __XenXenpolarLazyRoom = P.lazy(() =>
  Promise.resolve().then(() => ({ default: __xenLoadDeferred("xenpolar").XenpolarRoom }))
);
const __XenPsyLabLazyRoom = P.lazy(() =>
  Promise.resolve().then(() => ({ default: __xenLoadDeferred("psylab").XenPsyLabRoom }))
);
const __XenMultitrackLazyRoom = P.lazy(() =>
  Promise.resolve().then(() => ({ default: __xenLoadDeferred("multitrack").XenMultitrackRoom }))
); /* GNOME command helper: only prepares terminal text; browser cannot change OS policy. */
const __xenTouchpadTypingCommand = (/** @type {string} */ value) =>
  "gsettings set org.gnome.desktop.peripherals.touchpad disable-while-typing " + value;
function __XenTouchpadTypingHelp() {
  const [selected, setSelected] = P.useState("false"),
    [copied, setCopied] = P.useState(false);
  const lastCopy = P.useRef(0);
  const select = (/** @type {string} */ value) => {
    ++lastCopy.current;
    setSelected(value);
    setCopied(false);
  };
  const copy = async () => {
    const copyId = ++lastCopy.current;
    setCopied(false);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(__xenTouchpadTypingCommand(selected));
      if (copyId === lastCopy.current) setCopied(true);
    } catch {
      /* Command is always visible for manual selection. */
    }
  };
  return u.jsxs("div", {
    className: "xen-touchpad-helper",
    "aria-label": "Linux touchpad while typing terminal commands",
    children: [
      u.jsxs("div", {
        className: "xen-touchpad-heading",
        children: [
          u.jsx("span", { children: "Touchpad · Disable while typing" }),
          u.jsx("span", { children: "GNOME" })
        ]
      }),
      u.jsxs("div", {
        className: "xen-touchpad-choices",
        children: [
          u.jsxs("button", {
            type: "button",
            "aria-label":
              "false — Play. Recommended for playing XenSonar. Keep the touchpad alive while pressing keys.",
            "aria-pressed": selected === "false",
            onClick: () => select("false"),
            title: "Recommended for playing XenSonar. Keep the touchpad alive while pressing keys.",
            children: [
              u.jsx("span", { className: "xen-touchpad-choice-main", children: "false · Play" }),
              u.jsx("small", {
                className: "xen-touchpad-choice-sub",
                children: "Recommended for playing XenSonar"
              })
            ]
          }),
          u.jsxs("button", {
            type: "button",
            "aria-label":
              "true — Normal. Restore GNOME protection while typing. Disable the touchpad while typing.",
            "aria-pressed": selected === "true",
            onClick: () => select("true"),
            title: "Restore GNOME protection while typing. Disable the touchpad while typing.",
            children: [
              u.jsx("span", { className: "xen-touchpad-choice-main", children: "true · Normal" }),
              u.jsx("small", {
                className: "xen-touchpad-choice-sub",
                children: "Restore GNOME protection while typing"
              })
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className: "xen-touchpad-command-card",
        role: "status",
        "aria-live": "polite",
        children: [
          u.jsx("code", {
            className: "xen-touchpad-code",
            children: __xenTouchpadTypingCommand(selected)
          }),
          u.jsx("button", {
            type: "button",
            className: "xen-touchpad-copy",
            onClick: copy,
            "aria-label": "Copy selected touchpad terminal command",
            title: copied ? "Copied" : "Copy command",
            children: copied ? "Copied" : "Copy"
          })
        ]
      }),
      u.jsx("div", {
        className: "xen-touchpad-terminal-instruction",
        style: { fontSize: 9, lineHeight: 1.2, color: "#b8d6d6" },
        children: "Copy, paste this into your terminal and press Enter."
      })
    ]
  });
}
/* TP-MOVE-01 · Mount the existing GNOME command copier in unused Time & Echo space.
   At desktop widths the card is absolutely bottom-aligned to the hotkeys row;
   at one-column widths only its compact trigger occupies existing header whitespace.
   Never changes GNOME OS settings, recording state, audio or session data. */
function __XenTouchpadDock() {
  return u.jsx("section", {
    className: "xen-touchpad-dock",
    "aria-label": "Touchpad disable while typing",
    children: [u.jsx(__XenTouchpadTypingHelp, {}), u.jsx(__XenHwKeyboardDock, {})]
  });
}
function __xenPrefixFilterGroups(groups, /** @type {string} */ query) {
  const prefix = String(query || "")
    .trim()
    .toLowerCase();
  if (!prefix) return groups;
  return groups
    .map((group) => {
      const groupMatch = String(group.label || "")
        .toLowerCase()
        .startsWith(prefix);
      return {
        ...group,
        entries: group.entries.filter((item) => {
          const label = String(item.label || "").toLowerCase();
          const category = label.split(" · ").at(-1);
          return groupMatch || label.startsWith(prefix) || category?.startsWith(prefix);
        })
      };
    })
    .filter((group) => group.entries.length);
}
/* Which families stand open in the sound menus: shared by all of them and kept over a reload.
   Until something was changed only the short list of recent sounds is open. */
const __XenPresetFamilies = (() => {
  const KEY = "xensonar-preset-families-open-v1";
  /** @type {Record<string, boolean>} */
  let state = {};
  const read = () => {
    state = {};
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      for (const label of Object.keys(saved || {}))
        if (typeof saved[label] === "boolean") state[label] = saved[label];
    } catch {}
  };
  read();
  window.addEventListener("storage", (event) => {
    if (event.key === KEY || event.key === null) read();
  });
  return Object.freeze({
    isOpen: (/** @type {string} */ label) => state[label] ?? label === "Latest",
    set(/** @type {string[]} */ labels, /** @type {boolean} */ open) {
      state = { ...state, ...Object.fromEntries(labels.map((label) => [label, open])) };
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch {}
    }
  });
})();
/* Single grouped preset selector: one closed row, search only inside the portaled overlay.
   Both Live-Room Instruments and Meta-Menu Session instruments use the same groups,
   prefix predicate, focus and option rendering. Popup never affects rack layout. */
function __XenPresetPopover({
  id,
  label,
  groups,
  value,
  onChange,
  disabled = false,
  theme = "live"
}) {
  const [open, setOpen] = P.useState(false),
    [query, setQuery] = P.useState(""),
    [, redraw] = P.useState(0);
  const anchorRef = P.useRef(/** @type {HTMLButtonElement | null} */ (null)),
    popoverRef = P.useRef(/** @type {HTMLElement | null} */ (null)),
    searchRef = P.useRef(/** @type {HTMLInputElement | null} */ (null));
  const [pos, setPos] = P.useState(
    /** @type {{ left: number; top?: number; bottom?: number; width: number; maxHeight: number }} */ ({
      left: 8,
      top: 8,
      width: 220,
      maxHeight: 360
    })
  );
  const searching = query.trim() !== "";
  const rows = __xenPrefixFilterGroups(groups, query);
  const canonicalValue =
    typeof __XenSynthRegistry !== "undefined" && __XenSynthRegistry.canonicalId
      ? __XenSynthRegistry.canonicalId(value)
      : value;
  const isChosen = (/** @type {{ value: string }} */ item) =>
    item.value === value || item.value === canonicalValue;
  const selection = groups.flatMap((g) => g.entries).find(isChosen);
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const locate = () => {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(
      Math.max(rect.width, theme === "meta" ? 210 : 190),
      window.innerWidth - 16
    );
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.right - width));
    const below = window.innerHeight - rect.bottom - 8,
      above = rect.top - 8;
    const goUp = below < 180 && above > below;
    const maxHeight = Math.max(100, Math.min(420, (goUp ? above : below) - 5));
    setPos({
      left,
      // Opened upwards it hangs on the button by its lower edge: its height changes with the open families.
      ...(goUp ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
      width,
      maxHeight
    });
  };
  P.useLayoutEffect(() => {
    if (!open) return;
    locate();
    const t = requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }));
    const onOutside = (e) => {
      if (!anchorRef.current?.contains(e.target) && !popoverRef.current?.contains(e.target))
        close();
    };
    const onScroll = (e) => {
      if (!popoverRef.current?.contains(e.target)) locate();
    };
    document.addEventListener("pointerdown", onOutside, true);
    window.addEventListener("resize", locate);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      cancelAnimationFrame(t);
      document.removeEventListener("pointerdown", onOutside, true);
      window.removeEventListener("resize", locate);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);
  const pick = (item) => {
    onChange(item.value);
    close();
    anchorRef.current?.focus({ preventScroll: true });
  };
  const key = (/** @type {Xen.KeyInput} */ e) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      if (query) setQuery("");
      else {
        close();
        anchorRef.current?.focus({ preventScroll: true });
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      /** @type {HTMLElement | null | undefined} */ (
        popoverRef.current?.querySelector(".xen-preset-pop-list button")
      )?.focus({ preventScroll: true });
    }
  };
  /** Up and down walk over families and sounds alike. */
  const walk = (/** @type {Xen.KeyInput} */ e) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      close();
      anchorRef.current?.focus({ preventScroll: true });
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const nodes = [
        .../** @type {NodeListOf<HTMLElement>} */ (
          /** @type {HTMLElement} */ (popoverRef.current).querySelectorAll(".xen-preset-pop-list button")
        )
      ];
      nodes[nodes.indexOf(e.currentTarget) + (e.key === "ArrowDown" ? 1 : -1)]?.focus();
    }
  };
  /** One small button beside the search: closes or opens every family of this menu. */
  const allButton = (/** @type {boolean} */ wanted, /** @type {string} */ name, /** @type {string} */ path) =>
    u.jsx("button", {
      type: "button",
      className: "xen-preset-pop-all",
      title: name,
      "aria-label": name,
      disabled: searching || groups.every((g) => __XenPresetFamilies.isOpen(g.label) === wanted),
      onKeyDown: walk,
      onClick: () => {
        __XenPresetFamilies.set(
          groups.map((g) => g.label),
          wanted
        );
        redraw((n) => n + 1);
        // The button has nothing left to do now and cannot keep the focus.
        searchRef.current?.focus({ preventScroll: true });
      },
      children: u.jsx("svg", {
        viewBox: "0 0 16 16",
        width: 13,
        height: 13,
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.7,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": true,
        children: u.jsx("path", { d: path })
      })
    });
  const toggle = (/** @type {string} */ family, /** @type {boolean} */ wanted, /** @type {HTMLElement} */ title) => {
    __XenPresetFamilies.set([family], wanted);
    redraw((n) => n + 1);
    if (!wanted) return;
    // Opened at the lower edge its sounds would be out of sight: bring the title up then.
    requestAnimationFrame(() => {
      const list = title.closest(".xen-preset-pop-list"),
        group = title.parentElement;
      if (!list || !group) return;
      const below = list.getBoundingClientRect().bottom - title.getBoundingClientRect().bottom;
      if (below < Math.min(100, group.offsetHeight - title.offsetHeight))
        list.scrollTop += group.getBoundingClientRect().top - list.getBoundingClientRect().top;
    });
  };
  return u.jsxs(P.Fragment, {
    children: [
      u.jsx("button", {
        type: "button",
        id,
        ref: anchorRef,
        className: "xen-preset-pop-trigger" + (theme === "meta" ? " is-meta" : ""),
        disabled,
        "aria-label": label,
        "aria-haspopup": "listbox",
        "aria-expanded": open,
        "data-xen-preset-trigger": theme,
        onClick: () => {
          if (!open) {
            locate();
            setOpen(true);
          } else close();
        },
        children: [
          u.jsx("span", {
            children: selection?.label || (value ? "Unavailable: " + value : "Select sound…")
          }),
          u.jsx("span", { "aria-hidden": true, children: "▾" })
        ]
      }),
      open &&
        ao.createPortal(
          u.jsxs("section", {
            ref: popoverRef,
            className: "xen-preset-popover",
            "data-xen-preset-overlay": theme,
            role: "dialog",
            "aria-label": label + " choices",
            style: pos,
            onClick: (e) => e.stopPropagation(),
            onPointerDown: (e) => e.stopPropagation(),
            onKeyDown: (e) => e.stopPropagation(),
            children: [
              u.jsxs("div", {
                className: "xen-preset-pop-search-row",
                children: [
                  u.jsx("input", {
                    ref: searchRef,
                    type: "search",
                    value: query,
                    placeholder: "Search presets…",
                    "aria-label": label + " search",
                    autoComplete: "off",
                    spellCheck: false,
                    onChange: (e) => setQuery(e.currentTarget.value),
                    onKeyDown: key,
                    onKeyUp: (e) => e.stopPropagation()
                  }),
                  // arrows towards each other, and apart
                  allButton(false, "Close all families", "M4.5 2.5 8 6l3.5-3.5M4.5 13.5 8 10l3.5 3.5"),
                  allButton(true, "Open all families", "M4.5 6 8 2.5 11.5 6M4.5 10 8 13.5 11.5 10")
                ]
              }),
              u.jsx("div", {
                className: "xen-preset-pop-list",
                role: "listbox",
                "aria-label": label + " presets",
                children: rows.length
                  ? rows.map((group) => {
                      const shown = searching || __XenPresetFamilies.isOpen(group.label);
                      const chosen = group.entries.find(isChosen);
                      return u.jsxs(
                        "div",
                        {
                          className: "xen-preset-pop-group",
                          role: "group",
                          "aria-label": group.label,
                          children: [
                            searching
                              ? u.jsx("div", {
                                  className: "xen-preset-pop-group-title",
                                  children: group.label
                                })
                              : u.jsxs("button", {
                                  type: "button",
                                  className: "xen-preset-pop-group-title",
                                  "aria-expanded": shown,
                                  "data-family": group.label,
                                  title: (shown ? "Close " : "Open ") + group.label,
                                  onClick: (e) => toggle(group.label, !shown, e.currentTarget),
                                  onKeyDown: walk,
                                  children: [
                                    u.jsx("span", { "aria-hidden": true, children: shown ? "▾" : "▸" }),
                                    u.jsx("span", { children: group.label }),
                                    u.jsx("small", {
                                      children: !shown && chosen ? chosen.label : group.entries.length
                                    })
                                  ]
                                }),
                            ...(shown ? group.entries : []).map((item) =>
                              u.jsx(
                                "button",
                                {
                                  type: "button",
                                  role: "option",
                                  className: "xen-preset-pop-option",
                                  "aria-selected": isChosen(item),
                                  title: item.label,
                                  onClick: () => pick(item),
                                  onKeyDown: walk,
                                  children: item.label
                                },
                                item.value
                              )
                            )
                          ]
                        },
                        group.label
                      );
                    })
                  : u.jsx("div", { className: "xen-preset-pop-no-match", children: "No matches" })
              })
            ]
          }),
          document.body
        )
    ]
  });
}
function __PerformanceSoundLane({
  lane,
  title,
  selection,
  entries,
  includeCurrent = false,
  onSelect,
  volume,
  maxVolume = 1,
  onVolume,
  enabled,
  onEnabled
}) {
  const history = P.useSyncExternalStore(
    __XenPerformanceCatalog.subscribe,
    __XenPerformanceCatalog.snapshot,
    __XenPerformanceCatalog.snapshot
  );
  const id = P.useId(),
    [eqOpen, setEqOpen] = P.useState(false);
  const choose = (/** @type {string} */ value) => {
    if (!value) return;
    onSelect(value);
    __XenPerformanceCatalog.remember(lane, value);
    if (lane === "keyboard" && value === __XenNodalFactoryTroodleKey) {
      const key = __XenEQ.keyFor("keyboard", "instrument");
      const applied = __XenEQ.applyPattern(
        __XenTroodleFactoryEQId,
        __XenEQ.keyFor("keyboard", "instrument")
      );
      if (applied?.ok) __XenEQ.set(key, { enabled: true });
    }
  };
  // SOUND-PANEL-01: an open sound window goes along when the lane plays another sound.
  P.useEffect(() => __XenSoundPanel.laneChanged(lane, selection, choose), [lane, selection]);
  // If Firefox restores the sound choice without its EQ, repair only missing EQ.
  // Existing (possibly edited) session EQ always wins.
  P.useEffect(() => {
    if (lane !== "keyboard" || selection !== __XenNodalFactoryTroodleKey) return;
    const key = __XenEQ.keyFor("keyboard", "instrument");
    if (Object.prototype.hasOwnProperty.call(__XenEQ.snapshot(), key)) return;
    const applied = __XenEQ.applyPattern(__XenTroodleFactoryEQId, key);
    if (applied?.ok) __XenEQ.set(key, { enabled: true });
  }, [lane, selection]);
  const panReady = __XenPerformanceCatalog.canPan(lane, selection),
    groups = __XenPerformanceCatalog.groups(entries, includeCurrent, history[lane], lane);
  const isDesktopVst =
    typeof window !== "undefined" &&
    !!window.__XenDesktop?.isDesktop &&
    typeof selection === "string" &&
    selection.startsWith("vst:");
  const soundEditor =
    typeof __XenSynthRegistry !== "undefined" ? __XenSynthRegistry.resolve(selection)?.edit : null;
  return u.jsxs("section", {
    className: "xen-performance-lane",
    "data-xen-lane-id": "instrument:" + lane,
    "aria-label": title,
    children: [
      u.jsxs("div", {
        className: "xen-source-heading",
        children: [
          u.jsx("label", { htmlFor: id, className: "xen-performance-title", children: title }),
          isDesktopVst &&
            u.jsx("button", {
              type: "button",
              className: "xen-eq-btn",
              title: "Open native VST3 / LV2 / AU plug-in editor",
              "aria-label": title + " plug-in editor",
              onClick: () => void __XenSynthRegistry?.vst?.openEditor?.(selection),
              children: "UI"
            }),
          u.jsx(__XenEQDock, {
            sourceKey: __XenEQ.keyFor(lane, "instrument"),
            owner: title,
            rowId: "instrument:" + lane,
            open: eqOpen,
            onToggle: () => setEqOpen((v) => !v),
            onClose: () => setEqOpen(false),
            placement: "instrument"
          }),
          onEnabled &&
            u.jsx("input", {
              type: "checkbox",
              checked: enabled,
              "aria-label": title + " enabled",
              onChange: (event) => onEnabled(event.currentTarget.checked)
            }),
          u.jsx(__SourceOctave, { lane, title })
        ]
      }),
      u.jsxs("div", {
        className: "xen-sound-pick",
        children: [
          u.jsx(__XenPresetPopover, {
            id,
            label: title + " sound",
            groups,
            value: selection,
            onChange: choose
          }),
          soundEditor &&
            u.jsx("button", {
              type: "button",
              title: "Change this sound while you play it",
              "aria-label": title + " sound editor",
              onClick: () => soundEditor(lane, selection, choose),
              children: "Edit"
            })
        ]
      }),
      u.jsxs("label", {
        className: "xen-performance-level",
        children: [
          u.jsxs("span", {
            children: [
              "Volume",
              u.jsx("output", { children: Math.round((volume / maxVolume) * 100) + "%" })
            ]
          }),
          u.jsx(__XenRange, {
            type: "range",
            min: 0,
            max: maxVolume,
            step: 0.005,
            value: volume,
            "aria-label": title + " volume",
            onChange: (e) => onVolume(Number(e.target.value))
          })
        ]
      }),
      u.jsx(__PerformancePan, { kind: lane, label: title, disabled: !panReady }),
      !panReady &&
        u.jsx("small", {
          className: "xen-performance-pan-note",
          children:
            "Pan: " +
            (typeof __XenSynthRegistry !== "undefined" && __XenSynthRegistry.panHint
              ? __XenSynthRegistry.panHint(lane)
              : "Nodal / Samples" + (lane === "particle" ? " / Classic" : ""))
        }),
      null
    ]
  });
}
/* Session instrument selection: the archived Session owns the sound identity.
   Live Room catalogs resolve labels and preview sounds, never substitute live
   selections or defaults for missing saved values. */
/* P36-4 sample-length ownership: immutable session settings, never sample metadata.
   Active caps are installed ONLY when a performance is actually Engaged. They
   are ignored when a different sample is played or when no cap was configured. */
/* SAMPLE-LIVE-02: independent role-scoped playback policy, no global sample asset writes. */
const __XenLiveSampleProfiles = (() => {
  const roles = ["particle", "waveStarter", "keyboard"];
  /** @type {(value: any) => import('../ts/live/songPerformance').SamplePlaybackProfile} */
  const clean = (value) => {
    const o = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return {
      pitchMode:
        o.pitchMode === "granular" ? "granular" : o.pitchMode === "vb-tape" ? "vb-tape" : "legacy",
      speedPitchAnchor: __xenNormalizeSpeedPitchAnchor(o.speedPitchAnchor),
      maxAudibleSec:
        o.maxAudibleSec === null || o.maxAudibleSec === undefined
          ? null
          : typeof o.maxAudibleSec === "number" &&
              Number.isFinite(o.maxAudibleSec) &&
              o.maxAudibleSec >= 0.05 &&
              o.maxAudibleSec <= 5
            ? o.maxAudibleSec
            : 5,
      tailEdgeHardness: Number.isFinite(o.tailEdgeHardness)
        ? Math.round(Math.max(0, Math.min(100, o.tailEdgeHardness)))
        : 50
    };
  };
  const fresh = () => Object.fromEntries(roles.map((role) => [role, clean(null)]));
  let state = fresh();
  const subscribers = new Set();
  const notify = () => {
    for (const cb of subscribers)
      try {
        cb();
      } catch {}
  };
  /** @type {() => NonNullable<Xen.SongSources['samplePlaybackProfiles']>} */
  const capture = () =>
    /** @type {any} */ (Object.fromEntries(roles.map((role) => [role, { ...state[role] }])));
  return Object.freeze({
    get: (/** @type {string} */ role) => ({ ...state[roles.includes(role) ? role : "waveStarter"] }),
    active: (/** @type {string} */ role) => {
      const v = state[roles.includes(role) ? role : "waveStarter"];
      return v.pitchMode === "legacy" ? null : { ...v };
    },
    set: (/** @type {string} */ role, delta) => {
      if (!roles.includes(role)) throw Error("Unknown sample playback role");
      const requested = { ...state[role], ...delta };
      // A user edit to a legacy session must not be a silent, inaudible no-op.
      // Preserve legacy playback until the user changes an actual sound control.
      if (
        state[role].pitchMode === "legacy" &&
        !Object.prototype.hasOwnProperty.call(delta, "pitchMode")
      )
        requested.pitchMode = "granular";
      state = { ...state, [role]: clean(requested) };
      notify();
      return { ...state[role] };
    },
    /** @param {Record<"particle" | "keyboard" | "waveStarter", import('../ts/live/songPerformance').SamplePlaybackProfile> | null | undefined} value */ restore: value => {
      state = Object.fromEntries(
        roles.map((role) => [
          role,
          clean(value === undefined ? { pitchMode: "legacy" } : value?.[role])
        ])
      );
      notify();
      return capture();
    },
    capture,
    subscribe: (cb) => {
      subscribers.add(cb);
      return () => subscribers.delete(cb);
    }
  });
})();
function __xenLiveSampleDuration({ bufferDuration, playbackRate, profile }) {
  const rate = Number(playbackRate),
    raw = Number(bufferDuration);
  if (!(rate > 0 && Number.isFinite(rate) && raw > 0.001 && Number.isFinite(raw)))
    throw Error("Invalid live sample timing");
  const sliceEndSec = Math.min(raw, profile.maxAudibleSec ?? raw);
  const anchorRate = __xenNormalizeSpeedPitchAnchor(profile.speedPitchAnchor);
  const renderPlaybackRate = rate * anchorRate;
  // Source slice is bounded in original file seconds; the anchor chooses the new
  // reference duration. Granular live pitch changes RATE only, not this duration.
  const natural =
    profile.pitchMode === "granular" ? sliceEndSec / anchorRate : sliceEndSec / renderPlaybackRate;
  const duration = Math.max(0.001, natural);
  return {
    duration,
    rate,
    natural,
    sliceEndSec,
    anchorRate,
    playbackRate: renderPlaybackRate,
    tailFade: __xenSampleTailFadeSec(duration, profile.tailEdgeHardness)
  };
}

const __XenP36SessionSampleLength = (() => {
  let live = new Map();
  const sampleId = (/** @type {import('../ts/live/songPerformance').InstrumentRole | string} */ role, /** @type {string} */ preset) => {
    if (typeof preset !== "string" || !preset) return null;
    const native = role === "particle" ? particleSound(preset) : $w(preset);
    return native?.kind === "sample" && typeof native.sampleId === "string" && native.sampleId
      ? native.sampleId
      : null;
  };
  const activate = (/** @type {Xen.SongSources | null} */ sources) => {
    const next = new Map();
    for (const [role, key, identity] of [
      ["particle", "particle", "particlePreset"],
      ["wave", "waveStarter", "preset"],
      ["keyboard", "keyboard", "keyboardHoldSoundPreset"]
    ]) {
      const lane = sources?.[key] ?? {},
        id = sampleId(role, lane[identity]);
      const length = lane.samplePlaybackLengthSec;
      if (id && Number.isFinite(length) && length >= 0.05 && length <= 600)
        next.set(role, { id, length });
    }
    live = next;
  };
  const cap = (/** @type {string} */ role, /** @type {string | undefined} */ id) => {
    const record = live.get(role);
    return record && record.id === id ? record.length : null;
  };
  return Object.freeze({ sampleId, activate, cap });
})();
/* P36-5B: native sample PCM transfer is one tested adapter, not the definition
   of a playable One-Shot Fill. A synthetic/Nodal source is a valid source, but
   must NOT be committed until its native renderer has produced verified PCM.
   The sample-backed adapter below is deliberately fail-closed for other engines. */
const __XenP36InstrumentFillTransfer = (() => {
  const roles = new Set(["particle", "wave", "keyboard"]);
  const rendererPresetId = (/** @type {string} */ role, /** @type {string} */ preset) => {
    if (!roles.has(role) || typeof preset !== "string") return null;
    const parsed = /** @type {any} */ (role === "particle" ? particleSound(preset) : $w(preset));
    if (parsed?.kind === "nodal") return preset;
    if (parsed?.entrophonPreset) return parsed.entrophonPreset;
    if (parsed?.kind === "preset") {
      const id = (role === "particle" ? "particle:" : "wave:") + parsed.presetId;
      if (Uye(id)) return id;
    }
    return null;
  };
  const hex = /^[0-9a-f]{64}$/;
  /** @returns {item is import('../ts/live/oneShotFills').InstrumentFill} */
  const valid = (/** @type {any} */ item) =>
    item?.kind === "instrumentRendered" ? __xenP36InstrumentRenderedValid(item) : sampleValid(item);
  /** @returns {item is import('../ts/live/oneShotFills').SampledFill} */
  const sampleValid = (/** @type {any} */ item) => {
    const p = item?.sourceProvenance;
    return (
      item?.kind === "instrumentSample" &&
      typeof item.id === "string" &&
      item.id.length > 0 &&
      item.id.length <= 240 &&
      typeof item.name === "string" &&
      item.name.trim().length > 0 &&
      item.name.length <= 240 &&
      p &&
      roles.has(p.role) &&
      typeof p.presetId === "string" &&
      p.presetId.length > 0 &&
      p.presetId.length <= 240 &&
      typeof p.sampleId === "string" &&
      p.sampleId.length > 0 &&
      p.sampleId.length <= 240 &&
      hex.test(p.assetDigest || "") &&
      __xenP36FillInstanceIdValid(item.id, p.role + ":" + p.presetId) &&
      __XenP36SessionSampleLength.sampleId(p.role, p.presetId) === p.sampleId &&
      Number.isFinite(item.volume) &&
      item.volume >= 0 &&
      item.volume <= 2 &&
      Number.isFinite(item.pan) &&
      Math.abs(item.pan) <= 1 &&
      Number.isInteger(item.pitch) &&
      Math.abs(item.pitch) <= 24 &&
      (item.samplePlaybackLengthSec == null ||
        (Number.isFinite(item.samplePlaybackLengthSec) &&
          item.samplePlaybackLengthSec >= 0.05 &&
          item.samplePlaybackLengthSec <= 600))
    );
  };
  async function digest(/** @type {Blob} */ blob) {
    if (!blob?.size || !globalThis.crypto?.subtle)
      throw Error("SHA-256 for native sample verification requires a secure browser context.");
    const bytes = await blob.arrayBuffer();
    return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  async function build(/** @type {import('../ts/live/sessionStore').SessionSnapshot} */ snapshot, /** @type {string} */ role, selectedPresetId = null) {
    if (!roles.has(role)) throw Error("Unsupported instrument role.");
    const sid = snapshot?.loadedId,
      row = snapshot?.saved?.find((x) => x.id === sid);
    if (!sid || !row) throw Error("Select a saved Session before transferring its instrument.");
    const saved = __XenSessionInstrumentView.project(snapshot)?.[role];
    const selectedId = selectedPresetId === null ? saved?.id : selectedPresetId;
    if (typeof selectedId !== "string" || !selectedId)
      throw Error("No instrument chosen in the current selector.");
    const option = __XenSessionInstrumentView.options(role).find((o) => o.id === selectedId);
    if (selectedPresetId !== null && !option)
      throw Error("The chosen instrument is no longer in the native sound catalog.");
    const selected = {
      id: selectedId,
      name: option?.name ?? (saved?.id === selectedId ? saved.name : selectedId)
    };
    const sampleId = __XenP36SessionSampleLength.sampleId(role, selected.id);
    if (!sampleId) {
      const renderPresetId = rendererPresetId(role, selected.id);
      if (!renderPresetId)
        throw Error(
          "No native Melodic PCM renderer supports this saved sound yet. No Fill was assigned."
        );
      const settings = __XenSessionInstrumentView.settings(snapshot, role);
      const pitch = (settings?.octave ?? 0) * 12;
      if (!Number.isInteger(pitch) || Math.abs(pitch) > 24)
        throw Error("Session octave is outside the Melodic Fill +/-24 semitone range.");
      const item = {
        kind: "instrumentRendered",
        id: role + ":" + selected.id,
        name: selected.name,
        playbackRole: "one-shot",
        volume: settings?.hasVolume ? settings.volume : 1,
        pan: settings?.pan ?? 0,
        pitch,
        samplePlaybackLengthSec: null,
        sourceProvenance: {
          role,
          presetId: selected.id,
          renderPresetId,
          rendererId: "xensonar-melodic-native-adapter-v1"
        }
      };
      if (!valid(item)) throw Error("Invalid instrument adapter identity or settings.");
      return {
        sessionId: sid,
        presetId: selected.id,
        item,
        settingsFingerprint: JSON.stringify(settings)
      };
    }
    const settings = __XenSessionInstrumentView.settings(snapshot, role);
    const pitch = (settings?.octave ?? 0) * 12;
    if (!Number.isInteger(pitch) || Math.abs(pitch) > 24)
      throw Error("Session octave is outside the Melodic Fill +/-24 semitone range.");
    const record = await __xenSampleReadRecord(sampleId);
    if (!record?.blob?.size)
      throw Error("Saved instrument sample not found in the native Sample Database.");
    const assetDigest = await digest(record.blob);
    const item = {
      kind: "instrumentSample",
      id: role + ":" + selected.id,
      name: selected.name,
      playbackRole: "one-shot",
      volume: settings?.hasVolume ? settings.volume : 1,
      pan: settings?.pan ?? 0,
      pitch,
      // A duration cap from a *different saved preset* must never be inherited.
      samplePlaybackLengthSec: saved?.id === selected.id ? (settings?.lengthSec ?? null) : null,
      sourceProvenance: { role, presetId: selected.id, sampleId, assetDigest }
    };
    if (!valid(item)) throw Error("Invalid source settings or sample identity.");
    return { sessionId: sid, presetId: selected.id, item };
  }
  return Object.freeze({ valid, digest, build, rendererPresetId });
})();
const __XenSessionInstrumentView = (() => {
  const roles = ["particle", "wave", "keyboard"],
    listeners = new Set();
  let catalogs = { particle: [], wave: [] },
    previewers = { particle: null, wave: null, keyboard: null },
    revision = 0;
  function publish(props) {
    if (!props) return false;
    const p = Array.isArray(props.particlePresets) ? props.particlePresets : [],
      w = Array.isArray(props.waveSoundPresets) ? props.waveSoundPresets : [];
    const next = {
      particle: props.previewParticleSound ?? null,
      wave: props.previewWaveSound ?? null,
      keyboard: props.previewWaveSound ?? null
    };
    if (
      catalogs.particle === p &&
      catalogs.wave === w &&
      roles.every((role) => previewers[role] === next[role])
    )
      return false;
    catalogs = { particle: p, wave: w };
    previewers = next;
    revision++;
    for (const fn of listeners) fn();
    return true;
  }
  const empty = (reason = "Not saved in this Session") =>
    Object.freeze({ id: null, name: "—", reason });
  function nameFrom(/** @type {string} */ id, entries, includeCurrent = false, /** @type {string | null} */ lane = null) {
    if (!id) return "—";
    const rows = __XenPerformanceCatalog.groups(entries, includeCurrent, [], lane);
    const match = rows.flatMap((row) => row.entries).find((row) => row.value === id);
    return match ? String(match.label) : String(id); // unresolved user-owned sound: never invent one
  }
  function project(snapshot) {
    const id = snapshot?.loadedId ?? null;
    const row = id ? snapshot?.saved?.find((x) => x?.id === id) : null;
    const result = { sessionId: id, sessionName: row?.name ?? null };
    if (!row) {
      for (const role of roles) result[role] = empty("No saved Session selected");
      return Object.freeze(result);
    }
    const sources = row.songPerformance?.sources ?? null,
      room = row.roomSettings ?? null;
    const params = room?.nParamsUI ?? {};
    // A legacy room snapshot is valid only when the Session has no song-source
    // envelope at all. No fallback to the currently loaded Main Room settings.
    const ids = sources
      ? {
          particle: sources.particle?.particlePreset,
          wave: sources.waveStarter?.preset ?? sources.waveStarter?.waveSoundPreset,
          keyboard: sources.keyboard?.keyboardHoldSoundPreset
        }
      : room
        ? {
            particle: params.particlePreset,
            wave: room.wave?.preset ?? params.waveSoundPreset,
            keyboard: params.keyboardHoldSoundPreset
          }
        : {};
    for (const role of roles) {
      const value = typeof ids[role] === "string" && ids[role] ? ids[role] : null;
      result[role] = value
        ? Object.freeze({
            id: value,
            name: nameFrom(
              value,
              role === "particle" ? catalogs.particle : catalogs.wave,
              role !== "particle",
              role
            ),
            reason: null
          })
        : empty();
    }
    return Object.freeze(result);
  }
  // P36-3: Show only native instrument parameters. Octave is the actual
  // pitch owner; the engine does not expose independent semitone controls for
  // these roles. Keyboard has no separate per-instrument Volume owner.
  function settings(snapshot, role) {
    if (!roles.includes(role)) return null;
    const sid = snapshot?.loadedId ?? null;
    const row = sid ? snapshot?.saved?.find((x) => x?.id === sid) : null;
    if (!row) return null;
    const hasSong = !!row.songPerformance?.sources;
    const sources = hasSong ? row.songPerformance.sources : null,
      room = row.roomSettings ?? null;
    const laneKey = role === "wave" ? "waveStarter" : role;
    const lane = hasSong
      ? (sources?.[laneKey] ?? {})
      : role === "wave"
        ? { ...room?.nParamsUI, ...room?.wave }
        : { ...room?.nParamsUI };
    const savedPreset = project(snapshot)?.[role]?.id ?? null;
    const lengthSupported = !!__XenP36SessionSampleLength.sampleId(role, savedPreset);
    const rawLength = lane?.samplePlaybackLengthSec;
    const lengthSec =
      lengthSupported && Number.isFinite(rawLength) && rawLength >= 0.05 && rawLength <= 600
        ? rawLength
        : null;
    const volume =
      role === "particle"
        ? Number.isFinite(lane?.particleVolume)
          ? lane.particleVolume
          : 0.165
        : role === "wave"
          ? Number.isFinite(lane?.volume)
            ? lane.volume
            : 0.22
          : null;
    const pan = hasSong ? sources?.pan?.[role] : room?.pan?.[role];
    const octave = hasSong ? sources?.octaves?.[role] : room?.octaves?.[role];
    return Object.freeze({
      volume,
      pan: Number.isFinite(pan) ? pan : 0,
      octave: Number.isInteger(octave) ? octave : 0,
      hasVolume: role !== "keyboard",
      lengthSupported,
      lengthSec
    });
  }
  function draftPresetId(snapshot, role) {
    if (!roles.includes(role)) return null;
    const sid = snapshot?.loadedId;
    const perf = sid && snapshot?.songPerformance;
    const src = perf?.sources;
    const chosen =
      role === "particle"
        ? src?.particle?.particlePreset
        : role === "wave"
          ? src?.waveStarter?.preset
          : src?.keyboard?.keyboardHoldSoundPreset;
    return typeof chosen === "string" && chosen ? chosen : (project(snapshot)?.[role]?.id ?? null);
  }
  function groups(/** @type {string} */ role) {
    const pool = role === "particle" ? catalogs.particle : catalogs.wave;
    return __XenPerformanceCatalog.groups(
      pool,
      role !== "particle",
      __XenPerformanceCatalog.snapshot()[role] || [],
      role
    );
  }
  function options(/** @type {string} */ role) {
    return groups(role)
      .flatMap((g) =>
        g.entries.map((row) => ({ id: String(row.value), name: String(row.label), group: g.label }))
      )
      .filter((item) => item.id);
  }

  async function preview(/** @type {string} */ role, id) {
    if (!roles.includes(role) || !options(role).some((item) => item.id === id))
      throw Error("Sound not found in current catalog.");
    const fn = previewers[role];
    if (typeof fn !== "function") throw Error("Native sound preview unavailable in this room.");
    // Draft selection remains Full sample. Only the SAVED identity owns a cap.
    const state = __XenMetaSessions.snapshot(),
      saved = project(state)?.[role];
    const setting = saved?.id === id ? settings(state, role) : null;
    const played = await fn(id, { lengthSec: setting?.lengthSupported ? setting.lengthSec : null });
    if (played === false) throw Error("Native instrument preview did not start.");
    return true;
  }
  return Object.freeze({
    publish,
    project,
    draftPresetId,
    settings,
    groups,
    options,
    preview,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    snapshot: () => revision
  });
})();
// The Fill settings menu opens a shared EQ panel; only anchoring is Fill-specific.
function __XenFillStaticEQFlyout({ sourceKey, owner, top, left, onClose }) {
  const [expanded, setExpanded] = P.useState(false);
  const width = Math.max(280, Math.min(expanded ? 720 : 480, window.innerWidth - 24));
  const x = Math.max(12, Math.min(window.innerWidth - width - 12, left - width - 12));
  const bottom = Math.max(180, __xenPlayAreaBottom());
  const desired = expanded ? 700 : 520;
  const y = Math.max(12, Math.min(top, bottom - desired));
  return u.jsx("div", {
    className: "xen-eq-flyout xen-fill-eq-flyout",
    style: {
      left: x,
      top: y,
      width,
      maxHeight: bottom - y,
      "--xen-eq-canvas-height": Math.max(80, Math.min(210, bottom - y - 275)) + "px"
    },
    children: u.jsx(__XenEQPanel, { sourceKey, owner, onClose, expanded, setExpanded }, sourceKey)
  });
}
/* OSQR-PCMR-02: uncontrolled slider motion avoids MetaSession V2 transactions,
   React tree rerenders, and cold offline PCM preparation per pointer frame.
   The slider is still keyboard accessible, and one edit is one Session Undo. */

/* PCMR-03 silent OneShot editor. Only final parameter snapshots reach the
   canonical MetaSession store, after any required PCM has finished rendering.
   No action within this gate writes AudioParams or accesses running voices. */
const __XenOSQRSilentEdit = (() => {
  const pending = new Map();
  let ticket = 0;
  const token = (id, role, kind, sourceId) => JSON.stringify([id, role, kind, sourceId]);
  const idle = (fn) => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(fn);
    else setTimeout(fn, 240);
  };
  const activeId = () => {
    const s = __XenMetaSessions.snapshot();
    return s.activePalette?.id ?? s.loadedId ?? null;
  };
  const matches = (request) => {
    if (activeId() !== request.sessionId) return null;
    const row = __XenOneShotAssignments.read(request.sessionId)[request.role]?.[request.index];
    return row?.kind === request.kind && row.id === request.sourceId ? row : null;
  };
  const notify = (request, /** @type {string} */ status) => {
    for (const field of Object.keys(request.patch))
      try {
        request.callbacks.get(field)?.(status);
      } catch {}
  };
  const submit = ({ sessionId, role, index, item, field, value, onStatus }) => {
    if (!["volume", "pan", "pitch"].includes(field) || !Number.isFinite(value)) return false;
    if (role === "drum" && field === "pitch") return false;
    const saved = __XenOneShotAssignments.read(sessionId)[role]?.[index];
    if (!saved || saved.kind !== item.kind || saved.id !== item.id) return false;
    const key = token(sessionId, role, item.kind, item.id);
    let request = pending.get(key);
    if (!request) {
      request = {
        sessionId,
        role,
        index,
        kind: item.kind,
        sourceId: item.id,
        patch: {},
        callbacks: new Map(),
        timer: null,
        revision: 0
      };
      pending.set(key, request);
    }
    request.index = index;
    request.patch[field] = field === "pitch" ? Math.round(value) : value;
    if (onStatus) request.callbacks.set(field, onStatus);
    const revision = ++ticket;
    request.revision = revision;
    if (request.timer !== null) clearTimeout(request.timer);
    notify(request, "pending");
    request.timer = setTimeout(() => {
      request.timer = null;
      idle(() => void process(key, revision));
    }, 180);
    return true;
  };
  async function process(/** @type {string} */ key, /** @type {number} */ revision) {
    const request = pending.get(key);
    if (!request || request.revision !== revision) return;
    const current = matches(request);
    if (!current) {
      pending.delete(key);
      notify(request, "invalid");
      return;
    }
    const candidate = { ...current, ...request.patch };
    try {
      if (candidate.pitch !== current.pitch && request.role === "melodic") {
        // Prepare the candidate *before* making it visible to a future strike.
        // Raw audio arithmetic is worker-owned, not in an AudioWorklet quantum.
        await __XenOneShotAudio.prepare(candidate);
      }
      if (pending.get(key) !== request || request.revision !== revision) return;
      idle(() => {
        if (pending.get(key) !== request || request.revision !== revision) return;
        const latest = matches(request);
        if (!latest) {
          pending.delete(key);
          notify(request, "invalid");
          return;
        }
        // Merge all settings into one validated, canonical Session transaction.
        // Preserve any concurrent rename and source asset identity.
        const values = { ...latest, ...request.patch };
        const ok = __XenOneShotAssignments.setSettings(
          request.sessionId,
          request.role,
          request.index,
          request.kind,
          request.sourceId,
          {
            name: latest.name,
            volume: values.volume ?? 1,
            pan: values.pan ?? 0,
            pitch: values.pitch ?? 0,
            samplePlaybackLengthSec: latest.samplePlaybackLengthSec ?? null
          }
        );
        pending.delete(key);
        notify(request, ok ? "ready" : "failed");
      });
    } catch (error) {
      if (pending.get(key) !== request || request.revision !== revision) return;
      console.warn("[xensonar][silent-fill-prepare]", String(error?.message || error));
      pending.delete(key);
      notify(request, "failed");
    }
  }
  return Object.freeze({
    submit,
    pending: () =>
      [...pending.values()].map((r) => ({ sourceId: r.sourceId, patch: { ...r.patch } }))
  });
})();

function __XenFillSafeSlider({ sessionId, role, index, item, field, label, min, max, step }) {
  const initial = Number(item[field] ?? (field === "volume" ? 1 : 0));
  const range = P.useRef(/** @type {HTMLInputElement | null} */ (null)),
    display = P.useRef(/** @type {HTMLOutputElement | null} */ (null)),
    draft = P.useRef(initial);
  const committed = P.useRef(initial),
    dragging = P.useRef(false),
    pending = P.useRef(false),
    lastSubmitted = P.useRef(/** @type {number | null} */ (null));
  const show = (/** @type {number} */ value, suffix = "") => {
    if (range.current) range.current.value = String(value);
    if (display.current)
      display.current.textContent = (field === "pitch" ? value + " st" : value.toFixed(2)) + suffix;
  };
  // While dragging: pure DOM data, no Session transaction, Worklet message,
  // PCM renderer, AudioNode or active voice modification.
  const change = (/** @type {Xen.FieldInput} */ event) => {
    const value = Number(event.currentTarget.value);
    if (!Number.isFinite(value)) return;
    draft.current = value;
    show(value);
  };
  const commit = () => {
    const value = draft.current;
    if (value === committed.current && !pending.current) return;
    if (pending.current && lastSubmitted.current === value) return;
    pending.current = true;
    lastSubmitted.current = value;
    const ok = __XenOSQRSilentEdit.submit({
      sessionId,
      role,
      index,
      item,
      field,
      value,
      onStatus: (status) => {
        if (status === "pending") {
          show(draft.current, " · preparing");
          return;
        }
        pending.current = false;
        lastSubmitted.current = null;
        if (status === "ready") {
          committed.current = value;
          show(value);
          return;
        }
        const current = __XenOneShotAssignments.read(sessionId)[role]?.[index];
        const restored = Number(
          current?.kind === item.kind && current.id === item.id
            ? (current[field] ?? (field === "volume" ? 1 : 0))
            : committed.current
        );
        committed.current = restored;
        draft.current = restored;
        show(restored, " · not applied");
      }
    });
    if (!ok) {
      pending.current = false;
      lastSubmitted.current = null;
      draft.current = committed.current;
      show(committed.current, " · not applied");
    }
  };
  P.useEffect(() => {
    if (dragging.current || pending.current) return;
    committed.current = initial;
    draft.current = initial;
    show(initial);
  }, [initial]);
  P.useEffect(
    () => () => {
      // Closing a menu preserves a finished edit in the independent queue.
      if (!pending.current && draft.current !== committed.current) commit();
    },
    []
  );
  return u.jsxs("label", {
    children: [
      u.jsxs("span", {
        children: [
          label,
          " ",
          u.jsx("output", {
            ref: display,
            children: field === "pitch" ? initial + " st" : initial.toFixed(2)
          })
        ]
      }),
      u.jsx("input", {
        ref: range,
        type: "range",
        min,
        max,
        step,
        defaultValue: initial,
        "aria-label": "Fill settings " + item.name + " " + label,
        onInput: change,
        onChange: change,
        onPointerDown: () => {
          dragging.current = true;
        },
        onPointerUp: () => {
          dragging.current = false;
          commit();
        },
        onPointerCancel: () => {
          dragging.current = false;
          draft.current = committed.current;
          show(committed.current);
        },
        onKeyUp: commit,
        onBlur: commit
      })
    ]
  });
}
function __XenFillDock() {
  const session = P.useSyncExternalStore(
    __XenMetaSessions.subscribe,
    __XenMetaSessions.snapshot,
    __XenMetaSessions.snapshot
  );
  P.useSyncExternalStore(
    __XenOneShotAssignments.subscribe,
    __XenOneShotAssignments.snapshot,
    __XenOneShotAssignments.snapshot
  );
  const id = session.activePalette?.id ?? session.loadedId ?? null,
    slots = __XenOneShotAssignments.read(id);
  const [menu, setMenu] = P.useState(null),
    [eqEditor, setEqEditor] = P.useState(null),
    [message, setMessage] = P.useState("");
  const [fillCollapsed, setFillCollapsed] = P.useState(() => {
    try {
      return localStorage.getItem("xensonar.one-shot-fills.collapsed.v1") === "1";
    } catch {
      return false;
    }
  });
  const fillPanelId = P.useId();
  // OSQR-RESIZE-01: purely visual, instance-local dock geometry. No Session, audio,
  // pattern, trigger, or Quick Rack ownership changes. Resize is imperative so
  // pointermove never competes with the real-time One-Shot trigger via React renders.
  const fillDockRef = P.useRef(/** @type {HTMLElement | null} */ (null)),
    resizeHandleRef = P.useRef(/** @type {HTMLButtonElement | null} */ (null)),
    resizeGesture = P.useRef(null);
  const fillDrag = __xenUseDraggableDock({
    dockRef: fillDockRef,
    storageKey: "xensonar.one-shot-fills.offset.v1",
    cssDx: "--xen-osqr-dx",
    cssDy: "--xen-osqr-dy",
    handleSide: "right",
    collapsed: fillCollapsed
  });
  const { dragOffset, dragging, dragMoved } = fillDrag;
  const resizeBounds = () => {
    const dock = fillDockRef.current;
    const lanes = dock?.querySelectorAll(".xen-fill-live-lane") || [];
    let largest = 0;
    for (const lane of lanes)
      largest = Math.max(largest, lane.querySelectorAll(".xen-fill-onebar-source").length);
    const minimum = Math.max(124, Math.ceil(123 + largest * 34));
    return {
      min: minimum,
      max: Math.max(minimum, Math.min(780, Math.round(window.innerHeight * 0.82)))
    };
  };
  const setResizeHeight = (/** @type {number} */ raw) => {
    const dock = fillDockRef.current,
      knob = resizeHandleRef.current;
    if (!dock || !knob) return null;
    const { min, max } = resizeBounds(),
      height = Math.min(max, Math.max(min, Math.round(raw)));
    dock.style.height = height + "px";
    dock.setAttribute("data-xen-osqr-resized", "true");
    knob.setAttribute("aria-valuemin", String(min));
    knob.setAttribute("aria-valuemax", String(max));
    knob.setAttribute("aria-valuenow", String(height));
    return height;
  };
  const resizeDown = (/** @type {Xen.PointerInput} */ event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    if (resizeGesture.current) return;
    const current = fillDockRef.current?.getBoundingClientRect().height;
    if (!Number.isFinite(current)) return;
    resizeGesture.current = { id: event.pointerId, y: event.clientY, height: current };
    event.currentTarget.setAttribute("data-osqr-dragging", "true");
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {}
  };
  const resizeMove = (/** @type {Xen.PointerInput} */ event) => {
    const drag = resizeGesture.current;
    if (!drag || event.pointerId !== drag.id) return;
    event.preventDefault();
    event.stopPropagation();
    setResizeHeight(drag.height + event.clientY - drag.y);
  };
  const resizeStop = (/** @type {Xen.PointerInput} */ event) => {
    const drag = resizeGesture.current;
    if (!drag || drag.id !== event.pointerId) return;
    event.stopPropagation();
    resizeGesture.current = null;
    const knob = resizeHandleRef.current;
    knob?.removeAttribute("data-osqr-dragging");
    if (knob?.hasPointerCapture(event.pointerId)) knob.releasePointerCapture(event.pointerId);
  };
  const resizeKeys = (/** @type {Xen.KeyInput} */ event) => {
    const step = { ArrowUp: -20, ArrowDown: 20, PageUp: -80, PageDown: 80 }[event.key];
    if (step === undefined && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    event.stopPropagation();
    const current = fillDockRef.current?.getBoundingClientRect().height || 124;
    const bounds = resizeBounds();
    setResizeHeight(
      event.key === "Home" ? bounds.min : event.key === "End" ? bounds.max : current + step
    );
  };
  P.useEffect(() => {
    if (fillCollapsed) return;
    const sync = () => {
      const dock = fillDockRef.current,
        knob = resizeHandleRef.current;
      if (!dock || !knob) return;
      const bounds = resizeBounds();
      if (dock.hasAttribute("data-xen-osqr-resized"))
        setResizeHeight(dock.getBoundingClientRect().height);
      else {
        knob.setAttribute("aria-valuemin", String(bounds.min));
        knob.setAttribute("aria-valuemax", String(bounds.max));
        knob.setAttribute("aria-valuenow", String(Math.round(dock.getBoundingClientRect().height)));
      }
    };
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [fillCollapsed, slots.melodic?.length, slots.drum?.length]);
  const toggleFill = () => {
    const next = !fillCollapsed;
    if (next) setEqEditor(null);
    if (next) {
      setMenu(null);
      resizeGesture.current = null;
      const dock = fillDockRef.current;
      if (dock) {
        dock.style.removeProperty("height");
        dock.removeAttribute("data-xen-osqr-resized");
      }
    }
    setFillCollapsed(next);
    try {
      localStorage.setItem("xensonar.one-shot-fills.collapsed.v1", next ? "1" : "0");
    } catch {}
  };
  const menuRef = P.useRef(/** @type {HTMLElement | null} */ (null));
  const key = id === null ? "working" : String(id);
  P.useEffect(() => {
    setMenu(null);
    setEqEditor(null);
  }, [key]);
  // OSQR-PCMR-02: A complete slider gesture commits once, *not* on input.
  // Prewarm only genuinely changed variant keys, never all assigned Fills, and
  // never perform OfflineAudioContext setup inside a pointer event.
  const pcmFingerprint = JSON.stringify([
    key,
    ...["melodic", "drum"].flatMap((role) =>
      (slots[role] || []).map((item) => [
        role,
        item.kind,
        item.id,
        item.pitch ?? 0,
        item.samplePlaybackLengthSec ?? null,
        item.sourceProvenance?.assetDigest ?? null,
        item.sourceProvenance?.renderPresetId ?? null
      ])
    )
  ]);
  const prewarmFingerprints = P.useRef(new Map());
  P.useEffect(() => {
    const next = new Map();
    for (const row of [...(slots.drum || []), ...(slots.melodic || [])]) {
      const token = [row.kind, row.id].join("|");
      const fingerprint = JSON.stringify([
        key,
        row.kind,
        row.id,
        row.pitch ?? 0,
        row.samplePlaybackLengthSec ?? null,
        row.sourceProvenance?.assetDigest ?? null,
        row.sourceProvenance?.renderPresetId ?? null
      ]);
      next.set(token, fingerprint);
    }
    const old = prewarmFingerprints.current;
    const changed = [...next]
      .filter(([token, fp]) => old.get(token) !== fp)
      .map(([token]) => token);
    prewarmFingerprints.current = next;
    if (!changed.length) return;
    let cancelled = false,
      /** @type {number | null} */ idle = null,
      /** @type {number | null} */ timer = null,
      tries = 0;
    const ready = () => {
      if (cancelled) return;
      const current = __XenMetaSessions.snapshot();
      if ((current.activePalette?.id ?? current.loadedId ?? null) !== id) return;
      if (__XenOneShotAudio.activeVoices() > 0) {
        // Live sources always win over speculative rendering. Trigger() can still
        // await a cold variant if the user plays before the idle preparation.
        if (++tries < 18) timer = setTimeout(schedule, 180);
        return;
      }
      for (const token of changed) {
        const latest = [
          ...(__XenOneShotAssignments.read(id).drum || []),
          ...(__XenOneShotAssignments.read(id).melodic || [])
        ].find((row) => row.kind + "|" + row.id === token);
        if (latest)
          void __XenOneShotAudio
            .prepare(latest)
            .catch((error) => console.warn("[xensonar][fill-prewarm]", error));
      }
    };
    const schedule = () => {
      if (cancelled) return;
      if (typeof requestIdleCallback === "function") idle = requestIdleCallback(ready);
      else timer = setTimeout(ready, 240);
    };
    timer = setTimeout(schedule, 220);
    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      if (idle !== null && typeof cancelIdleCallback === "function") cancelIdleCallback(idle);
    };
  }, [pcmFingerprint]);
  P.useEffect(() => {
    if (!menu) return;
    const close = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenu(null);
    };
    const esc = (/** @type {KeyboardEvent} */ event) => {
      if (event.key === "Escape") setMenu(null);
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", esc, true);
    };
  }, [menu]);
  // FILL-ONSET-01: a Fill is a rhythm event. It fires on press (pointerdown),
  // never on release; the audio call runs before any React state update.
  const trigger = (item) => {
    let pending;
    try {
      pending = __XenOneShotAudio.trigger(item, id);
    } catch (error) {
      setMessage("Fill unavailable: " + String(error?.message || error));
      return;
    }
    Promise.resolve(pending).then(
      (outcome) => setMessage(outcome.message),
      (error) => setMessage("Fill unavailable: " + String(error?.message || error))
    );
  };
  // Hovering the rack re-checks every assigned variant at the CURRENT live
  // clock (a tempo change makes new keys): cached rows return at once, cold
  // ones render before the hand reaches the button.
  const warmFills = () => {
    for (const row of [...(slots.drum || []), ...(slots.melodic || [])])
      void __XenOneShotAudio.prepare(row).catch(() => {});
  };
  const lane = (/** @type {string} */ role, /** @type {string} */ title) =>
    u.jsxs("div", {
      className: "xen-fill-live-lane",
      children: [
        u.jsx("strong", { children: title }),
        ...(slots[role] || []).map((item, i) =>
          u.jsx(
            "button",
            {
              type: "button",
              className: "xen-fill-onebar-source",
              style: {
                "--xen-fill-accent": item.fillFrame || "#31637a",
                "--xen-fill-plate": item.fillPlate || "#123044"
              },
              title: item.name + " · left-click trigger · right-click settings",
              "aria-label": "Trigger " + item.name + " one-shot fill",
              onPointerEnter: () => void __XenOneShotAudio.prepare(item).catch(() => {}),
              onPointerDown: (event) => {
                if (event.button !== 0 || event.ctrlKey) return;
                trigger(item);
              },
              // Pointer presses already fired on pointerdown; only keyboard activation
              // (Enter/Space, event.detail===0) triggers here.
              onClick: (event) => {
                if (event.detail === 0) trigger(item);
              },
              onContextMenu: (event) => {
                event.preventDefault();
                event.stopPropagation();
                const bound = event.currentTarget.getBoundingClientRect();
                setMenu({
                  role,
                  index: i,
                  sourceId: item.id,
                  top: Math.min(window.innerHeight - 172, Math.max(8, bound.top)),
                  left: Math.min(window.innerWidth - 238, bound.right + 6)
                });
              },
              children: u.jsxs(P.Fragment, {
                children: [
                  u.jsx("span", { className: "xen-fill-onebar-label", children: item.name }),
                  u.jsx("span", {
                    "aria-hidden": true,
                    className: "xen-fill-onebar-arcade",
                    children: u.jsxs("span", {
                      className: "xen-fill-onebar-action",
                      children: [
                        u.jsx(r4, { side: "left" }),
                        u.jsx("span", { className: "xen-fill-onebar-dot" }),
                        u.jsx(r4, { side: "right" })
                      ]
                    })
                  })
                ]
              })
            },
            item.kind + "|" + item.id
          )
        ),
        !slots[role]?.length && u.jsx("small", { children: "—" })
      ]
    });
  const item = menu && (slots[menu.role] || [])[menu.index];
  const valid = item && item.id === menu.sourceId;
  const sliders = valid
    ? [
        ["volume", "Volume", 0, 2, 0.01],
        ["pan", "Pan", -1, 1, 0.01],
        ...(menu.role === "melodic" ? [["pitch", "Pitch", -24, 24, 1]] : [])
      ]
    : [];
  const osqrDragHandle =
    !fillCollapsed &&
    __xenWoodDragHandle({
      className: "xen-osqr-drag-handle",
      svgClassName: "xen-osqr-drag-handle-svg",
      gradPrefix: "xenOsQh",
      mirrored: true,
      name: "One-Shot Fills",
      dock: fillDrag
    });
  const osqrResizeSvg = u.jsxs("svg", {
    className: "xen-osqr-resize-svg",
    viewBox: "0 0 64 46",
    width: 64,
    height: 46,
    "aria-hidden": true,
    focusable: "false",
    children: [
      u.jsxs("defs", {
        children: [
          u.jsxs("linearGradient", {
            id: "xenOsRkMount",
            x1: "0",
            y1: "0",
            x2: "0",
            y2: "1",
            children: [
              u.jsx("stop", { offset: "0%", stopColor: "#286a7d" }),
              u.jsx("stop", { offset: "55%", stopColor: "#113442" }),
              u.jsx("stop", { offset: "100%", stopColor: "#081b24" })
            ]
          }),
          u.jsxs("linearGradient", {
            id: "xenOsRkStem",
            x1: "0",
            y1: "0",
            x2: "1",
            y2: "0",
            children: [
              u.jsx("stop", { offset: "0%", stopColor: "#245f70" }),
              u.jsx("stop", { offset: "35%", stopColor: "#8ee8f2" }),
              u.jsx("stop", { offset: "72%", stopColor: "#3c8ea0" }),
              u.jsx("stop", { offset: "100%", stopColor: "#10303d" })
            ]
          }),
          u.jsxs("linearGradient", {
            id: "xenOsRkRing",
            x1: "0",
            y1: "0",
            x2: "0",
            y2: "1",
            children: [
              u.jsx("stop", { offset: "0%", stopColor: "#a9f2fa" }),
              u.jsx("stop", { offset: "26%", stopColor: "#62c8d8" }),
              u.jsx("stop", { offset: "68%", stopColor: "#266c7e" }),
              u.jsx("stop", { offset: "100%", stopColor: "#103442" })
            ]
          }),
          u.jsxs("linearGradient", {
            id: "xenOsRkRingInner",
            x1: "0",
            y1: "0",
            x2: "0",
            y2: "1",
            children: [
              u.jsx("stop", { offset: "0%", stopColor: "#07161f" }),
              u.jsx("stop", { offset: "60%", stopColor: "#1e5768" }),
              u.jsx("stop", { offset: "100%", stopColor: "#7be0ec" })
            ]
          }),
          u.jsxs("linearGradient", {
            id: "xenOsRkCollar",
            x1: "0",
            y1: "0",
            x2: "1",
            y2: "0",
            children: [
              u.jsx("stop", { offset: "0%", stopColor: "#7a5324" }),
              u.jsx("stop", { offset: "40%", stopColor: "#f2cf94" }),
              u.jsx("stop", { offset: "75%", stopColor: "#b68242" }),
              u.jsx("stop", { offset: "100%", stopColor: "#543412" })
            ]
          })
        ]
      }),
      /* Compact mounting eyelet flush with the bottom border of One-Shot Fills */
      u.jsx("path", {
        d: "M22 0 H42 V3.6 Q42 7 38.4 7 H25.6 Q22 7 22 3.6 Z",
        fill: "url(#xenOsRkMount)",
        stroke: "#4c9aad",
        strokeWidth: 0.9
      }),
      u.jsx("circle", { cx: 32, cy: 3.6, r: 1.3, fill: "#9eeef7", fillOpacity: 0.78 }),
      /* Short vertical pull stem (blind-cord eyelet stem) */
      u.jsx("rect", {
        x: 29.7,
        y: 6.4,
        width: 4.6,
        height: 8.4,
        rx: 1.6,
        fill: "url(#xenOsRkStem)",
        stroke: "#0d2935",
        strokeWidth: 0.6
      }),
      /* Fine satin-brass ferrule collar joining stem and pull ring */
      u.jsx("rect", {
        x: 28.1,
        y: 12.6,
        width: 7.8,
        height: 3.2,
        rx: 1.4,
        fill: "url(#xenOsRkCollar)",
        stroke: "#3a220c",
        strokeWidth: 0.65
      }),
      /* True open circular finger pull-ring (shade/blind pull ring) */
      u.jsx("path", {
        fillRule: "evenodd",
        d: "M32 15.2 A13.6 13.6 0 1 0 32 42.4 A13.6 13.6 0 1 0 32 15.2 Z M32 20.1 A8.7 8.7 0 1 1 32 37.5 A8.7 8.7 0 1 1 32 20.1 Z",
        fill: "url(#xenOsRkRing)",
        stroke: "#123846",
        strokeWidth: 0.9
      }),
      /* Inner bevel rim for 3D machined ring depth */
      u.jsx("circle", {
        cx: 32,
        cy: 28.8,
        r: 8.8,
        fill: "none",
        stroke: "url(#xenOsRkRingInner)",
        strokeWidth: 1.1
      }),
      /* Upper specular highlight arcs on the ring shoulders */
      u.jsx("path", {
        d: "M22.2 23.6 A11.3 11.3 0 0 1 28.4 18",
        fill: "none",
        stroke: "#e3fbff",
        strokeOpacity: 0.72,
        strokeWidth: 1.1,
        strokeLinecap: "round"
      }),
      u.jsx("path", {
        d: "M41.8 23.6 A11.3 11.3 0 0 0 35.6 18",
        fill: "none",
        stroke: "#e3fbff",
        strokeOpacity: 0.52,
        strokeWidth: 1.0,
        strokeLinecap: "round"
      }),
      /* Subtle grip grooves at the bottom of the ring indicating downward pull */
      u.jsx("line", {
        x1: 29.2,
        y1: 39.4,
        x2: 34.8,
        y2: 39.4,
        stroke: "#9eeef7",
        strokeOpacity: 0.75,
        strokeWidth: 0.95,
        strokeLinecap: "round"
      }),
      u.jsx("line", {
        x1: 30.2,
        y1: 41.1,
        x2: 33.8,
        y2: 41.1,
        stroke: "#9eeef7",
        strokeOpacity: 0.55,
        strokeWidth: 0.85,
        strokeLinecap: "round"
      })
    ]
  });
  return u.jsxs(P.Fragment, {
    children: [
      u.jsxs("aside", {
        ref: fillDockRef,
        className:
          "xen-fill-live" + (dragMoved ? " is-drag-moved" : "") + (dragging ? " is-dragging" : ""),
        style:
          dragMoved || dragging
            ? { "--xen-osqr-dx": dragOffset.dx + "px", "--xen-osqr-dy": dragOffset.dy + "px" }
            : undefined,
        role: "group",
        "aria-label": "One-Shot Fills",
        "data-xen-live-fill-dock": true,
        "data-xen-fill-collapsed": fillCollapsed ? "true" : "false",
        children: [
          u.jsxs("header", {
            className: "xen-fill-live-header",
            children: [
              !fillCollapsed && u.jsx("span", { children: "ONE-SHOT FILLS" }),
              u.jsx("button", {
                type: "button",
                onClick: toggleFill,
                "aria-label": fillCollapsed ? "Expand One-Shot Fills" : "Collapse One-Shot Fills",
                "aria-expanded": !fillCollapsed,
                "aria-controls": fillPanelId,
                title: fillCollapsed ? "Expand One-Shot Fills" : "Collapse One-Shot Fills",
                children: fillCollapsed ? "▶" : "◀"
              })
            ]
          }),
          osqrDragHandle,
          u.jsxs("div", {
            id: fillPanelId,
            className: "xen-fill-live-content",
            hidden: fillCollapsed,
            children: [
              u.jsxs("div", {
                className: "xen-fill-live-grid",
                onPointerEnter: warmFills,
                children: [lane("melodic", "🎵 Melodic Fills"), lane("drum", "🥁 Drum Fills")]
              }),
              u.jsx("small", {
                role: "status",
                children: message || "Left-click: trigger fill · right-click: settings"
              })
            ]
          }),
          !fillCollapsed &&
            u.jsx("button", {
              ref: resizeHandleRef,
              type: "button",
              className: "xen-osqr-resize-handle",
              "data-xen-osqr-resize-handle": true,
              role: "slider",
              "aria-label": "One-Shot Fills height",
              "aria-orientation": "vertical",
              "aria-valuemin": 124,
              "aria-valuemax": 780,
              "aria-valuenow": 124,
              title: "Drag vertically to resize One-Shot Fills · Arrow keys adjust height",
              onPointerDown: resizeDown,
              onPointerMove: resizeMove,
              onPointerUp: resizeStop,
              onPointerCancel: resizeStop,
              onLostPointerCapture: resizeStop,
              onKeyDown: resizeKeys,
              onClick: (event) => {
                event.preventDefault();
                event.stopPropagation();
              },
              children: u.jsx("span", {
                className: "xen-osqr-resize-knob",
                "aria-hidden": true,
                children: osqrResizeSvg
              })
            })
        ]
      }),
      valid &&
        ao.createPortal(
          u.jsxs("section", {
            ref: menuRef,
            className: "xen-fill-mini-menu",
            role: "dialog",
            "aria-label": "Fill settings " + item.name,
            style: { top: menu.top, left: menu.left },
            onContextMenu: (e) => e.preventDefault(),
            children: [
              u.jsxs("header", {
                children: [
                  u.jsx("strong", { children: item.name }),
                  u.jsxs("span", {
                    className: "xen-fill-mini-actions",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        className: "xen-fill-mini-eq",
                        "aria-label": "Open " + item.name + " EQ",
                        title: "Static EQ for this One-Shot",
                        onClick: () => {
                          setEqEditor({
                            kind: item.kind,
                            id: item.id,
                            owner: item.name,
                            top: menu.top,
                            left: menu.left
                          });
                          setMenu(null);
                        },
                        children: "EQ"
                      }),
                      u.jsx("button", {
                        type: "button",
                        "aria-label": "Close Fill settings",
                        onClick: () => setMenu(null),
                        children: "×"
                      })
                    ]
                  })
                ]
              }),
              ...sliders.map(([field, label, min, max, step]) =>
                u.jsx(
                  __XenFillSafeSlider,
                  {
                    sessionId: id,
                    role: menu.role,
                    index: menu.index,
                    item,
                    field,
                    label,
                    min,
                    max,
                    step
                  },
                  field
                )
              )
            ]
          }),
          document.body
        ),
      eqEditor &&
        ao.createPortal(
          u.jsx(__XenFillStaticEQFlyout, {
            sourceKey: __XenEQ.keyFor("oneShot", eqEditor.kind + "|" + eqEditor.id),
            owner: eqEditor.owner,
            top: eqEditor.top,
            left: eqEditor.left,
            onClose: () => setEqEditor(null)
          }),
          document.body
        )
    ]
  });
}
function Ioe({
  isRecording: e,
  recordingActive: o,
  sideMarkerPulses: t,
  scrollbarInsetPx: n,
  onAddRightMarker: a,
  soundPaletteProps: p
}) {
  const [collapsed, setCollapsed] = P.useState(() => {
    try {
      return localStorage.getItem("xensonar.performance.collapsed.v1") === "1";
    } catch {
      return false;
    }
  });
  const handle = P.useRef(/** @type {HTMLButtonElement | null} */ (null)),
    panelId = P.useId();
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("xensonar.performance.collapsed.v1", next ? "1" : "0");
    } catch {}
  };
  const params = p?.nParamsUI ?? {},
    waveId = __xenWaveStarterMenuValue(p?.waveSoundPreset ?? __XenFactoryStartSounds.waveStarter);
  P.useEffect(() => __XenMainRoomSessionBridge.attach(p), [p]);
  P.useEffect(() => {
    __XenSessionInstrumentView.publish(p);
  }, [p?.particlePresets, p?.waveSoundPresets, p?.previewParticleSound, p?.previewWaveSound]);
  return u.jsxs(u.Fragment, {
    children: [
      p && u.jsx(__QuickDock, { params: p.nParamsUI, update: p.updateNParams }),
      p && u.jsx(__XenBassGridRuntime, { params: p.nParamsUI, update: p.updateNParams }),
      p &&
        u.jsxs("aside", {
          className: "xen-performance",
          "aria-label": "Instrument sound, mix and one-shot fills",
          children: [
            u.jsxs("section", {
              "data-xen-side-performance": collapsed ? "collapsed" : "expanded",
              className: "xen-performance-instruments",
              "aria-label": "Instrument sound and mix",
              onKeyDown: (event) => {
                if (event.key === "Escape" && !collapsed) {
                  event.stopPropagation();
                  toggle();
                  handle.current?.focus();
                }
              },
              children: [
                u.jsxs("header", {
                  children: [
                    !collapsed && u.jsx("span", { children: "Instruments" }),
                    u.jsx("button", {
                      ref: handle,
                      type: "button",
                      onClick: toggle,
                      "aria-label": collapsed ? "Expand Instruments" : "Collapse Instruments",
                      "aria-expanded": !collapsed,
                      "aria-controls": panelId,
                      title: collapsed ? "Expand Instruments" : "Collapse Instruments",
                      children: collapsed ? "▶" : "◀"
                    })
                  ]
                }),
                !collapsed &&
                  u.jsxs("div", {
                    id: panelId,
                    className: "xen-performance-lanes",
                    children: [
                      u.jsx(__PerformanceSoundLane, {
                        lane: "particle",
                        title: "Particles",
                        enabled: !params.particleMute,
                        onEnabled: (enabled) =>
                          p.updateNParams({
                            particleMute: !enabled,
                            agentEnabled: (p.activeParticleNodes ?? params.agentEnabled ?? []).map(
                              () => enabled
                            )
                          }),
                        selection: params.particlePreset ?? "dust_chime",
                        entries: p.particlePresets,
                        onSelect: p.onParticlePresetChange,
                        volume: params.particleVolume ?? 0,
                        maxVolume: p.particleVolumeMax ?? 0.3,
                        onVolume: (value) => p.updateNParams({ particleVolume: value })
                      }),
                      u.jsx(__PerformanceSoundLane, {
                        lane: "wave",
                        title: "Wave Starter",
                        enabled: p.waveSoundEnabled,
                        onEnabled: p.setWaveSoundEnabled,
                        selection: waveId,
                        entries: p.waveSoundPresets,
                        includeCurrent: true,
                        onSelect: (value) =>
                          __xenChooseWaveStarterSource(value, {
                            selectPreset: p.onWaveSoundPresetChange,
                            setNParams: p.updateNParams,
                            setWaveEnabled: p.setWaveSoundEnabled
                          }),
                        volume: p.waveSoundVolume ?? 0,
                        onVolume: p.setWaveSoundVolume
                      }),
                      u.jsx(__PerformanceSoundLane, {
                        lane: "keyboard",
                        title: "Keyboard",
                        selection:
                          params.keyboardHoldSoundPreset ?? __XenFactoryStartSounds.keyboard,
                        entries: p.waveSoundPresets,
                        includeCurrent: true,
                        onSelect: (value) =>
                          __xenChooseKeyboardSource(value, { setNParams: p.updateNParams }),
                        volume: params.keyboardMixVolume ?? 0.3,
                        onVolume: (value) => p.updateNParams({ keyboardMixVolume: value })
                      })
                    ]
                  })
              ]
            }),
            u.jsx(__XenFillDock, {})
          ]
        }),
      u.jsxs("button", {
        type: "button",
        onClick: a,
        disabled: !o,
        className: `hidden xl:flex fixed items-start justify-end px-3 py-3 text-right transition-colors overflow-hidden ${o ? "cursor-pointer hover:bg-neutral-950/25" : "cursor-default opacity-40 pointer-events-none"}`,
        style: {
          top: "var(--xen-quick-marker-top, 156px)",
          bottom: 24,
          right: `${n}px`,
          width: `max(0px, calc((100vw - 72rem) / 2 - ${n + 16}px))`
        },
        "aria-label": "Place a marker in the recording",
        title: "Mark a moment in the recording",
        children: [
          u.jsx("span", {
            className: "relative z-10 text-[10px] leading-tight text-neutral-500",
            children: "Click the area to place a marker in the recording."
          })
        ]
      })
    ]
  });
}
/* P7.38.7: one factual description shared by both performance-strip hovers and the bottom User Guide.
   The held value is root pitch, not the playback clock; a grid step is involved only when snapped. */
const __XenSpaceDecouplingHelp =
  "Hold Space: Decoupling Mode — freeze RFL, Bass and Drone Loop on a grid step while Keyboard, Wave Starter and Particles stay flexible.";
const B6 = "Numpad × forward · Numpad ÷ backward";
function Eoe(/** @type {Xen.KeyInput} */ e) {
  return e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey
    ? null
    : e.code === "NumpadMultiply"
      ? 1
      : e.code === "NumpadDivide"
        ? -1
        : null;
}
function Foe() {
  const isDesktop = typeof window !== "undefined" && window.__XenDesktop?.isDesktop === true;
  const browserUrl = "https://swapticxaos.github.io/Xensonar/";
  return u.jsxs("div", {
    className: "mt-4 bg-black p-4 border border-neutral-800 text-neutral-400 text-sm",
    children: [
      u.jsx("h3", {
        className:
          "text-xs text-pink-400 uppercase tracking-widest mb-2 font-bold border-b border-neutral-800 pb-1",
        children: "User Guide & Controls"
      }),
      u.jsxs("div", {
        className: "grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("h4", {
                className: "text-neutral-300 font-semibold mb-1",
                children: "Performance & Waves"
              }),
              u.jsxs("ul", {
                className: "space-y-1",
                children: [
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Mouse"
                      }),
                      " or ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Touch"
                      }),
                      ": move focus vector (pitch / spectrum)"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Arrow keys"
                      }),
                      ': move cursor (snaps exactly when "Snap Cursor to Grid" is enabled)'
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Left click"
                      }),
                      " or ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Enter"
                      }),
                      ": fire a resonance ripple (ring wave); when the Enter-Hold device is enabled, holding Enter additionally colors the Wave Starter"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Right-click"
                      }),
                      ": set grid root note at cursor (Active / All Steps / Free configurable under Controls & Settings; left-edge triangles always include muted degrees). Click the Echo icon in the status bar to toggle echo. Under Controls & Settings the right-click can instead toggle the echo, or switch Backspace between two tunable intervals."
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Y"
                      }),
                      " ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "X"
                      }),
                      " ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "C"
                      }),
                      " ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "V"
                      }),
                      ": fire directed sector waves (Left, Right, Up, Down)"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Space"
                      }),
                      ": ",
                      __XenSpaceDecouplingHelp
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "B"
                      }),
                      " (hold): raise keyboard expression; Pedal = returns on release, Knob = holds level"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Left Alt"
                      }),
                      " (hold, not AltGr): lower keyboard expression in the chosen mode"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "B + Left Alt"
                      }),
                      " (press together): toggle Pedal / Knob mode; both keys must be released before another toggle"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Backspace"
                      }),
                      " (hold): Wave Starter sound plus keyboard and arrow-key sound (same sound without a wave) are played at the Backspace interval (default one octave higher; tune it on the card under Controls & Settings)"
                    ]
                  })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsx("h4", {
                className: "text-neutral-300 font-semibold mb-1",
                children: "Harmonic Controls"
              }),
              u.jsxs("ul", {
                className: "space-y-1",
                children: [
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "1 - 0"
                      }),
                      " and ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Q - P"
                      }),
                      ": play the OR keyboard on the current grid"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "?/ß"
                      }),
                      " and ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Ü"
                      }),
                      " (German keyboard): shift the keyboard window;",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Ü"
                      }),
                      " is behind",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "P"
                      })
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "^/°"
                      }),
                      ": switch hotkeys between Material Track and Root Follow Loop; the former keyboard mirroring has been removed from this key"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "M / N"
                      }),
                      ", ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: ", / ."
                      }),
                      " and",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "AltGr / Ctrl"
                      }),
                      ": cycle Particle Mode / Grid System / Grid Mode"
                    ]
                  }),
                  u.jsx("li", {
                    children:
                      "The reference pitch acts as the root anchor: Grid System and Grid Mode interpret their steps relative to this Hz reference."
                  }),
                  u.jsx("li", {
                    children:
                      "Custom grid tuning: click the small triangle on the left of a line to mute/unmute it, or drag up/down for a manual step offset (fine tuning per step)"
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Tab"
                      }),
                      ": cycle particle time bodies (16/24/27/32/64 slots);",
                      u.jsx("span", { className: "text-neutral-300", children: "other" }),
                      " and set the reference bars in the quantization menu."
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "-_"
                      }),
                      ": cycle Particle System"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "´ / `"
                      }),
                      ": hold notes; releasing damps them quickly"
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "A - #"
                      }),
                      ": hotkey modes. In Particle Mode, A - # toggle particle sounds on and off; enabling one makes that particle sound."
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      "In the loop modes",
                      u.jsx("span", { className: "text-pink-300", children: "📀 Material Track" }),
                      " and ",
                      u.jsx("span", {
                        className: "text-cyan-200",
                        children: "🎼 Root Follow Loop"
                      }),
                      ": ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "A - L"
                      }),
                      " jump between the top nine playlist entries; their order can be organized in the corresponding header menu under 📀 and 🎼."
                    ]
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Ö"
                      }),
                      " / ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Ä"
                      }),
                      ": cycle through older entries.",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "#"
                      }),
                      ": toggle loop on/off or kill/restart."
                    ]
                  }),
                  u.jsx("li", {
                    children:
                      "You can upload Material Track and Root Follow Loop material pre-cut with bar information, or craft/compose it in the Material Forge."
                  }),
                  u.jsxs("li", {
                    children: [
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Numpad ×"
                      }),
                      " / ",
                      u.jsx("kbd", {
                        className: "bg-neutral-800 px-1 py-0.5 rounded text-xs text-white",
                        children: "Numpad ÷"
                      }),
                      ": Drum Pattern up/down (",
                      B6,
                      ") — under 🥁 in the header you can set the order of your favorite beats and jump directly to the Drum Machine in the Material Forge, where there is more to explore."
                    ]
                  }),
                  u.jsx("li", {
                    children:
                      "The bass menu 🎸 currently has no hotkey assignment, but you can already save your own bass patterns there."
                  })
                ]
              })
            ]
          })
        ]
      }),
      u.jsxs("div", {
        "data-xen-user-guide-support": "true",
        className:
          "mt-4 pt-3 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-xs text-neutral-400",
        children: [
          u.jsxs("div", {
            children: [
              "Contact/Feedback/Paypal-Support : ",
              u.jsx("a", {
                href: "mailto:stefan.ruthenfranz@gmail.com",
                className:
                  "text-pink-300 underline underline-offset-4 hover:text-pink-200 select-all",
                children: "stefan.ruthenfranz@gmail.com"
              })
            ]
          }),
          isDesktop &&
            u.jsxs("div", {
              "data-xen-desktop-browser-link": "true",
              children: [
                "Browser-Version: ",
                u.jsx("a", {
                  href: browserUrl,
                  target: "_blank",
                  rel: "noopener noreferrer",
                  onClick: (ev) => {
                    if (
                      typeof window !== "undefined" &&
                      typeof window.__XenDesktop?.openExternal === "function"
                    ) {
                      ev.preventDefault();
                      window.__XenDesktop.openExternal(browserUrl);
                    }
                  },
                  className: "text-cyan-300 underline underline-offset-4 hover:text-cyan-200",
                  children: browserUrl
                })
              ]
            })
        ]
      })
    ]
  });
}
