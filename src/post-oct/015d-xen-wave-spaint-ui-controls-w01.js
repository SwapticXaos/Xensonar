/**
 * Wave Editor Spectral Paint — UI Mount, Tool Rail & Worker Bridge
 * (split from 015d-xen-wave-spaint-w01.js within js-015d2-xen-chunk-wave-spaint)
 *
 * Owns overlay mounting, brush/stamp tool buttons, parameter strips, and
 * off-thread spectral paint render/retune worker coordination.
 */

    mount() {
      const ed = this.ed,
        canvas = ed.options.detailCanvas;
      if (!canvas || !ed.overlay) return;
      if (ed.keysOn && !this.keysOn) this.listenKeys(true);
      if (ed.scratchCanvas) this.bindScratchCanvas(ed.scratchCanvas);
      if (!this.toolsEl) /** @type {HTMLDivElement | null} */ this.toolsEl = this.buildTools();
      if (!this.bar) /** @type {HTMLDivElement | null} */ this.bar = this.buildParams();
      if (!this.layersDock) this.layersDock = this.buildLayersDock?.();
      const slot =
        canvas.parentElement?.querySelector("[data-xwe-spectral-tools-slot]") ||
        canvas.previousElementSibling?.querySelector?.("[data-xwe-spectral-tools-slot]");
      if (slot) {
        if (this.toolsEl.parentElement !== slot) slot.replaceChildren(this.toolsEl);
      } else if (this.toolsEl.parentElement !== this.bar)
        this.bar.prepend(this.toolsEl); /* host without the slot: tools lead the parameter row */
      const host = ed.overlay.parentElement;
      if (host && this.bar.parentElement !== host) host.insertBefore(this.bar, ed.overlay);
      if (host && this.layersDock.parentElement !== host)
        host.insertBefore(this.layersDock, ed.overlay);
      if (!this._recipeLibUnsub && MS()?.subscribe) {
        this._recipeLibUnsub = MS().subscribe((ev) => {
          if (ev?.kind === "recipe" || ev?.kind === "clip") this.syncLayersUI?.();
        });
      }
      this.sync();
      void this.tryAutoRestoreClipDraft?.();
    }
    buildTools() {
      const wrap = $("div", { class: "xwe-paint-head", "data-xwe-paint-tools": "true" });
      const tools = $("div", {
        class: "xwe-paint-tools",
        role: "group",
        "aria-label": "Spectral tools"
      });
      for (const [id, , title] of TOOLS) {
        const b = $("button", {
          type: "button",
          class: "xwe-paint-tool",
          "data-xwe-paint-tool": id,
          "aria-label": title.split(" — ")[0],
          title,
          "aria-pressed": "false",
          onclick: () => this.setTool(this.tool === id && id !== "select" ? "select" : id)
        });
        if (id === "morph")
          b.addEventListener("dblclick", (/** @type {Xen.FieldInput} */ e) => {
            e.preventDefault();
            if (this.tool !== "morph") this.setTool("morph");
            this.cycleMorphCursor();
          });
        b.innerHTML = iconFor(id);
        if (FORGE_ICON[id] && root.__XenForgeToolIcons) b.dataset.xweForgeIcon = "true";
        if (
          id === "partial" ||
          id === "brush" ||
          id === "stamp" ||
          id === "structure" ||
          id === "clone" ||
          id === "eraser"
        )
          tools.append($("span", { class: "xwe-paint-sep", "aria-hidden": "true" }));
        tools.append(b);
      }
      const zoom = $("div", {
        class: "xwe-paint-tools xwe-paint-zoom",
        role: "group",
        "aria-label": "Frequency zoom",
        "data-xwe-freq-zoom": "true"
      });
      const zb = (/** @type {string} */ icon, /** @type {string} */ label, fn) => {
        const b = $("button", {
          type: "button",
          class: "xwe-paint-tool",
          "aria-label": label,
          title: label,
          onclick: fn
        });
        b.innerHTML = ICONS[icon];
        return b;
      };
      /** @type {HTMLSpanElement} */ this.zoomLabel = $("span", { class: "xwe-paint-zoom-label", "aria-live": "polite" });
      /** @type {HTMLButtonElement} */ this.loupeBtn = $("button", {
        type: "button",
        class: "xwe-paint-tool",
        "data-xwe-loupe": "true",
        "aria-pressed": "false",
        "aria-label": "Listening loupe",
        title:
          "Listening loupe · H — click to toggle & adjust horizontal (time) and vertical (frequency) loupe size · hover over the spectrum to hear a smooth loop under the pointer",
        onclick: () => this.onLoupeBtnClick()
      });
      this.loupeBtn.innerHTML = ICONS.loupe;
      this.loupeBtn.addEventListener("contextmenu", (/** @type {Xen.FieldInput} */ e) => {
        e.preventDefault();
        this.toggleLoupePopover();
      });
      zoom.append(
        this.loupeBtn,
        zb("zoomIn", "Zoom the frequency axis in (Alt + wheel over the spectrum)", () =>
          this.zoomFreq(1 / 1.6)
        ),
        zb("zoomOut", "Zoom the frequency axis out", () => this.zoomFreq(1.6)),
        zb("zoomFull", "Whole frequency range (30 Hz – 20 kHz)", () => this.setFreqView(0, 1)),
        this.zoomLabel
      );
      wrap.append(tools, zoom);
      return wrap;
    }
    buildParams() {
      const bar = $("div", {
        class: "xwe-paint-bar",
        role: "toolbar",
        "aria-label": "Spectral paint",
        "data-xwe-paint-bar": "true"
      });
      /** @type {HTMLSpanElement} */ this.toolNameEl = $("span", { class: "xwe-paint-name" });
      const ctx = $("div", { class: "xwe-paint-context" });
      const seg = (/** @type {string[][]} */ items, /** @type {string} */ key, /** @type {string} */ attr, /** @type {string} */ label) => {
        const g = $("div", { class: "xwe-paint-seg", role: "group", "aria-label": label });
        for (const [id, text, title] of items)
          g.append(
            $(
              "button",
              {
                type: "button",
                [attr]: id,
                title,
                "aria-pressed": "false",
                onclick: () => {
                  this[key] = id;
                  this.sync();
                }
              },
              text
            )
          );
        return g;
      };
      /** @type {HTMLDivElement} */ this.brushModes = seg(
        [
          ["paint", "Paint", "Adds energy where you paint (Tone: noise … tonal)"],
          ["boost", "Boost", "Raises what is already there (up to +24 dB)"]
        ],
        "brushMode",
        "data-xwe-brush-mode",
        "Brush mode"
      );
      /** @type {HTMLDivElement} */ this.eraserModes = seg(
        [
          ["attenuate", "Attenuate", "Removes sound where you paint"],
          ["restore", "Restore", "Paints the edit back to the original audio"]
        ],
        "eraserMode",
        "data-xwe-eraser-mode",
        "Eraser mode"
      );
      /** @type {HTMLDivElement} */ this.morphModes = seg(MORPHS, "morphMode", "data-xwe-morph-mode", "Morph mode");
      const pushModeBtn = this.morphModes.querySelector('[data-xwe-morph-mode="push"]');
      if (pushModeBtn) {
        pushModeBtn.dataset.xweBaseTitle =
          "Drag: the spectrum under the brush follows the pointer in time and frequency (Shift: frequency only) · Hold Space: elastic Lift — the part under the brush is pulled out like a rubber band (its ends stay attached) and passes OVER the other lines, which stay (Alt at the start: copy)";
        pushModeBtn.addEventListener("dblclick", (/** @type {Xen.FieldInput} */ e) => {
          e.preventDefault();
          this.morphMode = "push";
          this.morphAxis = "free";
          this.cycleMorphCursor();
        });
      }
      const morphAxes = $("div", {
        class: "xwe-paint-seg xwe-morph-axes",
        role: "group",
        "aria-label": "Morph direction",
        "data-xwe-morph-axes": "true"
      });
      const MORPH_AXIS_ITEMS = [
        [
          "free",
          "Free (pitch & time)",
          "Free morph (default): moves both frequency and time freely in all directions",
          svg(
            '<path d="M9.45 8.7L9.45 4.5Q9.23 4.18 8.1 4.95Q9.32 3 10 0.5Q10.68 3 11.9 4.95Q10.77 4.18 10.55 4.5L10.55 8.7ZM11.3 9.45L15.5 9.45Q15.82 9.23 15.05 8.1Q17 9.32 19.5 10Q17 10.68 15.05 11.9Q15.82 10.77 15.5 10.55L11.3 10.55ZM10.55 11.3L10.55 15.5Q10.77 15.82 11.9 15.05Q10.68 17 10 19.5Q9.32 17 8.1 15.05Q9.23 15.82 9.45 15.5L9.45 11.3ZM8.7 10.55L4.5 10.55Q4.18 10.77 4.95 11.9Q3 10.68 0.5 10Q3 9.32 4.95 8.1Q4.18 9.23 4.5 9.45L8.7 9.45ZM10.53 8.83L12.83 6.54Q12.88 6.22 11.8 6.08Q13.66 5.6 15.44 4.56Q14.4 6.34 13.92 8.2Q13.78 7.12 13.46 7.17L11.17 9.47ZM11.17 10.53L13.46 12.83Q13.78 12.88 13.92 11.8Q14.4 13.66 15.44 15.44Q13.66 14.4 11.8 13.92Q12.88 13.78 12.83 13.46L10.53 11.17ZM9.47 11.17L7.17 13.46Q7.12 13.78 8.2 13.92Q6.34 14.4 4.56 15.44Q5.6 13.66 6.08 11.8Q6.22 12.88 6.54 12.83L8.83 10.53ZM8.83 9.47L6.54 7.17Q6.22 7.12 6.08 8.2Q5.6 6.34 4.56 4.56Q6.34 5.6 8.2 6.08Q7.12 6.22 7.17 6.54L9.47 8.83ZM10 7.8L12.2 10L10 12.2L7.8 10Z" fill="currentColor"/>',
            22
          )
        ],
        [
          "vert",
          "Vertical only (pitch)",
          "Vertical only: moves pitch / frequency up and down while keeping timing locked",
          svg(
            '<path d="M10 1.6V18.4M6.1 5.6L10 1.6L13.9 5.6M6.1 14.4L10 18.4L13.9 14.4" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>',
            20
          )
        ],
        [
          "horiz",
          "Horizontal only (time)",
          "Horizontal only: shifts / stretches timing left and right while keeping pitch locked",
          svg(
            '<path d="M1.6 10H18.4M5.6 6.1L1.6 10L5.6 13.9M14.4 6.1L18.4 10L14.4 13.9" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>',
            20
          )
        ]
      ];
      for (const [id, aria, title, ic] of MORPH_AXIS_ITEMS) {
        const b = $("button", {
          type: "button",
          "data-xwe-morph-axis": id,
          "aria-label": aria,
          title,
          "aria-pressed": "false",
          onclick: () => {
            this.morphAxis = id;
            this.sync();
          }
        });
        if (id === "free") {
          b.dataset.xweBaseTitle = title;
          b.addEventListener("dblclick", (/** @type {Xen.FieldInput} */ e) => {
            e.preventDefault();
            this.morphAxis = "free";
            this.cycleMorphCursor();
          });
        }
        b.innerHTML = ic;
        morphAxes.append(b);
      }
      /** @type {HTMLDivElement} */ this.morphAxes = morphAxes;
      const reRenderOpt = () => {
        this.sync();
        if (this.session && this.dirty) this.scheduleRender(0);
      };
      /** @type {HTMLDivElement} */ this.morphCrossSeg = $("div", {
        class: "xwe-paint-seg",
        role: "group",
        "aria-label": "Space cross mode",
        "data-xwe-morph-cross-group": "true"
      });
      for (const [id, text, title] of [
        [
          "penetrate",
          "Space: Pass",
          "Space-Hold Cross: Pass — lifted layers glide freely over & through each other (up to 4 independent crossing layers)"
        ],
        [
          "pin",
          "Space: Pin",
          "Space-Hold Cross: Pin — hold Space and paint protected anchor zones that resist morph warps (Alt: erase pin)"
        ],
        [
          "fuse",
          "Space: Fuse",
          "Space-Hold Cross: Fuse — crossing layers exchange spectral formants right where they intersect"
        ]
      ])
        this.morphCrossSeg.append(
          $(
            "button",
            {
              type: "button",
              "data-xwe-morph-cross": id,
              title,
              "aria-pressed": "false",
              onclick: () => {
                this.morphCrossMode = id;
                reRenderOpt();
              }
            },
            text
          )
        );
      /** @type {HTMLDivElement} */ this.starSpaceSeg = $("div", {
        class: "xwe-paint-seg",
        role: "group",
        "aria-label": "Star Space mode",
        "data-xwe-star-space-group": "true"
      });
      for (const [id, text, title] of [
        [
          "xsplit",
          "Star+Space: X-Split",
          "Chaos-Stern + Space: splits at the click pitch into two independent layers (highs & lows) that can cross straight through each other"
        ],
        [
          "band",
          "Star+Space: Band",
          "Chaos-Stern + Space: lifts only the frequency band under the brush onto a floating layer while the rest stays untouched"
        ]
      ])
        this.starSpaceSeg.append(
          $(
            "button",
            {
              type: "button",
              "data-xwe-star-space": id,
              title,
              "aria-pressed": "false",
              onclick: () => {
                this.starSpaceMode = id;
                this.sync();
              }
            },
            text
          )
        );
      /** @type {HTMLDivElement} */ this.morphQualSeg = $("div", {
        class: "xwe-paint-seg",
        role: "group",
        "aria-label": "Morph quality options",
        "data-xwe-morph-qual-group": "true"
      });
      /** @type {HTMLButtonElement} */ this.morphFormantBtn = $(
        "button",
        {
          type: "button",
          "data-xwe-morph-formant": "true",
          title:
            "Formant Lock: preserve vocal / instrument body formants when morphing pitch vertically",
          "aria-pressed": "false",
          onclick: () => {
            this.morphFormant = !this.morphFormant;
            reRenderOpt();
          }
        },
        "Formant"
      );
      /** @type {HTMLButtonElement} */ this.morphStnBtn = $(
        "button",
        {
          type: "button",
          "data-xwe-morph-stn": "true",
          title:
            "STN Hybrid (Tonal / Noise / Transient): eliminates metallic vocoder ringing on cymbals, breath & reverb during time-stretching",
          "aria-pressed": "true",
          onclick: () => {
            this.morphStn = !this.morphStn;
            reRenderOpt();
          }
        },
        "STN"
      );
      this.morphQualSeg.append(this.morphFormantBtn, this.morphStnBtn);
      /** @type {HTMLDivElement} */ this.phaseModes = seg(
        [
          [
            "whisper",
            "Whisper",
            "Scatters the phase every frame: the same colour without a steady pitch"
          ],
          [
            "robot",
            "Robot",
            "Pulls the phase straight every frame: a buzzing, metallic voice at the hop rate"
          ]
        ],
        "phaseMode",
        "data-xwe-phase-mode",
        "Phase mode"
      );
      /** @type {HTMLDivElement} */ this.cloneModes = seg(
        [
          [
            "clone",
            "Clone",
            "Clone: Alt-click a source, then paint — the content of the source appears under the brush · Right-click: clear the source (and its offset)"
          ],
          [
            "heal",
            "Heal",
            "Heal: fills the brush with what is right next to it in time (left of the brush; Alt: right) — for clicks, coughs and stray tones"
          ]
        ],
        "cloneMode",
        "data-xwe-clone-mode",
        "Clone mode"
      );
      /* CLONE-02 options (shown with Clone) */
      /** @type {HTMLDivElement} */ this.cloneShapeSeg = seg(
        [
          ["brush", "Brush", "Brush: Alt-click a source point, then paint with the brush"],
          [
            "lasso",
            "Lasso",
            "Lasso: trace around the structure to copy (Alt-drag: a new lasso), then click where the copy should go — it lands in exactly that shape (hold and drag to place it) · Hardness = soft edge · Right-click: clear"
          ]
        ],
        "cloneShape",
        "data-xwe-clone-shape",
        "Clone source shape"
      );
      /** @type {HTMLDivElement} */ this.cloneAlignSeg = seg(
        [
          [
            "aligned",
            "Aligned",
            "Aligned: the offset between source and brush is set by the first stroke and kept for every further stroke (continue a copy across several strokes) · Right-click clears it"
          ],
          [
            "stroke",
            "Per stroke",
            "Per stroke: every new stroke starts reading at the source point again (the offset is set anew at each stroke start)"
          ],
          [
            "pinned",
            "Pinned",
            "Pinned: the brush always copies the spot around the source point, wherever you paint — repeat one sound moment along a stroke"
          ]
        ],
        "cloneAlign",
        "data-xwe-clone-align",
        "Clone alignment"
      );
      /** @type {HTMLDivElement} */ this.cloneAxisSeg = seg(
        [
          ["free", "Free", "Free: the copy is shifted in time and frequency"],
          [
            "time",
            "Time",
            "Time only: copy from another moment at the SAME pitch (vertical offset ignored)"
          ],
          [
            "pitch",
            "Pitch",
            "Pitch only: copy from the SAME moment at another pitch (doubling, octaves; horizontal offset ignored)"
          ]
        ],
        "cloneAxis",
        "data-xwe-clone-axis",
        "Clone axis"
      );
      /** @type {HTMLDivElement} */ this.cloneBlendSeg = seg(
        [
          [
            "warp",
            "Warp",
            "Warp (the original clone): the cells under the brush read the source through the warp field — at a soft brush edge the reading point slides between brush and source, so the copy bulges and bends in softly · works for Heal and the Lasso too"
          ],
          [
            "replace",
            "Replace",
            "Replace: the copy crossfades in and the original under the brush fades out (soft brush edges blend cleanly)"
          ],
          [
            "layer",
            "Layer",
            "Layer: the copy is ADDED on top, the original stays (doubling, thickening) · Intensity = level of the copy"
          ]
        ],
        "cloneMix",
        "data-xwe-clone-blend",
        "Clone mix"
      );
      /** @type {HTMLButtonElement} */ this.cloneSnapBtn = $(
        "button",
        {
          type: "button",
          "data-xwe-clone-snap": "true",
          title:
            "Semitones: the pitch offset snaps to whole semitones (octave = 12) — a clean musical transposition",
          "aria-pressed": "false",
          onclick: () => {
            this.cloneSnap = !this.cloneSnap;
            this.sync();
          }
        },
        "♪ Semitones"
      );
      /** @type {HTMLDivElement} */ this.vowelSeg = seg(
        Object.keys(VOWELS).map((v) => [
          v,
          v,
          "Vowel " + v + ": formants " + VOWELS[v].map((f) => f[0]).join(" / ") + " Hz"
        ]),
        "vowel",
        "data-xwe-vowel",
        "Vowel"
      );
      /** @type {HTMLDivElement} */ this.stampGroup = this.buildStampGroup();
      /** @type {HTMLSelectElement} */ this.gradSelect = $("select", {
        class: "xwe-paint-select",
        "data-xwe-grad-tool": "true",
        title: "Which effect the gradient lays down (with that tool's current settings)"
      });
      for (const [v, l] of [
        ["fx", "FX Brush"],
        ["donor", "Donor"],
        ["brush", "Brush"],
        ["eraser", "Eraser"],
        ["dodge", "Dodge / Burn"],
        ["blur", "Blur / Sharpen"],
        ["smear", "Delay Smear"],
        ["phase", "Phase"],
        ["width", "Width"],
        ["freeze", "Freeze"],
        ["threshold", "Threshold"],
        ["formant", "Vowel"]
      ])
        this.gradSelect.append($("option", { value: v }, l));
      this.gradSelect.addEventListener("change", () => {
        this.gradTool = this.gradSelect.value;
        this.gradSelect.blur();
        if (this.gradTool === "fx") this.fillFxSelect();
        if (this.gradTool === "donor") this.loadDonorLib();
        this.sync();
      });
      /** @type {HTMLDivElement} */ this.tipGroup = this.buildTipGroup();
      /** @type {HTMLDivElement} */ this.partialGroup = this.buildPartialGroup();
      /** @type {HTMLDivElement} */ this.liveGridGroup = this.buildLiveGridGroup();
      this.structureGroup =
        this.ed.buildStructureRibbon?.() ||
        $("div", { class: "xwe-paint-structure", "data-xwe-structure-group": "true" });
      /** @type {HTMLDivElement} */ this.fxGroup = this.buildFxGroup();
      /** @type {HTMLDivElement} */ this.extractGroup = this.buildExtractGroup();
      /** @type {HTMLDivElement} */ this.donorGroup = this.buildDonorGroup();
      /** @type {HTMLDivElement} */ this.rhythmGroup = this.buildRhythmGroup();
      this.cloneSnapBtn.classList.add("xwe-paint-seg");
      ctx.append(
        this.cloneModes,
        this.cloneShapeSeg,
        this.cloneAlignSeg,
        this.cloneAxisSeg,
        this.cloneBlendSeg,
        this.cloneSnapBtn,
        this.gradSelect,
        this.extractGroup,
        this.donorGroup,
        this.fxGroup,
        this.partialGroup,
        this.liveGridGroup,
        this.structureGroup,
        this.brushModes,
        this.eraserModes,
        this.morphModes,
        this.morphAxes,
        this.morphCrossSeg,
        this.starSpaceSeg,
        this.morphQualSeg,
        this.phaseModes,
        this.vowelSeg,
        this.stampGroup
      );
      const cursorOnlyParams = new Set(["size", "hardness", "roundness", "angle", "flow"]);
      const slider = (/** @type {string} */ label, /** @type {string} */ key, /** @type {number} */ min, /** @type {number} */ max, /** @type {number} */ scale, fmt, /** @type {string} */ title) => {
        const wrap = $("label", { class: "xwe-paint-slider", title, "data-xwe-paint-slider": key }),
          input = $("input", { type: "range", min, max, step: 1, "data-xwe-paint-param": key }),
          out = $("span", { class: "xwe-paint-value" });
        input.value = String(Math.round(this[key] * scale));
        out.textContent = fmt(this[key]);
        input.addEventListener("input", () => {
          this[key] = Number(input.value) / scale;
          out.textContent = fmt(this[key]);
          if (key === "roundness") this.syncSliderStates();
          this.savePrefs();
          if (cursorOnlyParams.has(key) && !this.stroke && this.usesFastSprite()) {
            if (this.hover) this.updateCursorImmediate(null, true);
          } else this.requestDraw();
        });
        wrap.append($("span", { class: "xwe-paint-label" }, label), input, out);
        return wrap;
      };
      const pct = (v) => Math.round(v * 100) + " %";
      const params = $("div", { class: "xwe-paint-params" });
      this.sliders = {
        size: slider(
          "Size",
          "size",
          4,
          160,
          1,
          (v) => v + " px",
          "Brush radius on screen · [ and ]"
        ),
        intensity: slider(
          "Int",
          "intensity",
          5,
          100,
          100,
          pct,
          "Intensity: energy level (up to a −18 dBFS sine), boost up to +24 dB, cut / restore strength, morph follow and speed"
        ),
        soft: slider(
          "Soft",
          "stampSoft",
          0,
          100,
          100,
          pct,
          "Soft edges (feather) for Stamp and Cut-out: 0 % = hard rectangle, higher = smooth fade on all four edges to avoid hard seams"
        ),
        hardness: slider("Hard", "hardness", 0, 100, 100, pct, "Hardness of the brush edge"),
        tone: slider(
          "Tone",
          "tone",
          0,
          100,
          100,
          (v) => (v < 0.15 ? "noise" : v > 0.85 ? "tonal" : pct(v)),
          "Tone of the painted energy: 0 = noise (random phase), 100 = tonal (steady sines at the painted pitch)"
        ),
        partials: slider(
          "Partials",
          "partials",
          1,
          24,
          1,
          (v) => String(v),
          "Number of partials (fundamental + overtones) of the Harmonic brush"
        ),
        rolloff: slider(
          "Roll-off",
          "rolloff",
          0,
          100,
          100,
          pct,
          "How fast the overtones get quieter (0 = all equal, 100 = steep)"
        ),
        density: slider("Density", "density", 0, 100, 100, pct, "Grains per spray burst"),
        roundness: slider(
          "Round",
          "roundness",
          10,
          100,
          100,
          pct,
          "Roundness of the tip: 100 % = round, lower = a flat (elliptic) tip"
        ),
        angle: slider(
          "Angle",
          "angle",
          -90,
          90,
          1,
          (v) => Math.round(v) + "°",
          "Angle of a flat tip on the screen (0° = flat along time, 90° = upright along frequency) — a tilted tip follows a glide"
        ),
        flow: slider(
          "Flow",
          "flow",
          5,
          100,
          100,
          (v) => (v >= 1 ? "coat" : pct(v)),
          "Flow: 100 % = one even coat per stroke · lower = airbrush, the strength builds up as you paint over the same place or hold still (up to Int)"
        )
      };
      params.append(this.tipGroup, ...Object.values(this.sliders), this.rhythmGroup);
      /* two engines for the SAME strokes: switching re-renders at once, so the sound can be compared directly */
      const engine = $("div", {
        class: "xwe-paint-seg xwe-paint-engines",
        role: "group",
        "aria-label": "Resynthesis engine"
      });
      for (const [id, label, title] of ENGINES)
        engine.append(
          $(
            "button",
            {
              type: "button",
              "data-xwe-paint-engine": id,
              title,
              "aria-pressed": "false",
              onclick: () => this.setEngine(id)
            },
            label
          )
        );
      /** @type {HTMLDivElement} */ this.engineSeg = engine;
      /** @type {HTMLSpanElement} */ this.info = $("span", { class: "xwe-paint-info", "aria-live": "polite" });
      const act = $("div", { class: "xwe-paint-actions" });
      /** @type {HTMLDivElement} */ this.paintActions = act;
      /** @type {HTMLButtonElement} */ this.layersBtn = $(
        "button",
        {
          type: "button",
          class: "xwe-paint-layers-btn",
          "data-xwe-layers-toggle": "true",
          "aria-pressed": "false",
          title:
            "Non-destructive Spectral Layers: mute, solo, mix opacity (0–100%), reorder, merge, or offset independent spectral edit layers · Shift+L",
          onclick: () => this.toggleLayersDock?.()
        },
        "Layers (1)"
      );
      /** @type {HTMLButtonElement} */ this.reopenLayersBtn = $(
        "button",
        {
          type: "button",
          class: "xwe-paint-reopen-btn",
          "data-xwe-layers-reopen": "true",
          hidden: "hidden",
          title:
            "Restore the non-destructive Spectral Layer stack from before the last Apply Spectral so you can keep tweaking every layer live",
          onclick: () => this.reopenAppliedLayers()
        },
        "Reopen Layers"
      );
      /** @type {HTMLButtonElement} */ this.abBtn = $(
        "button",
        {
          type: "button",
          class: "xwe-paint-ab",
          "data-xwe-paint-ab": "true",
          "aria-pressed": "false",
          title:
            "A/B compare: toggle between your open spectral edits and the untouched original audio (key: \\)",
          onclick: () => this.toggleBypass()
        },
        "A/B"
      );
      /** @type {HTMLButtonElement} */ this.undoBtn = $(
        "button",
        {
          type: "button",
          title: "Undo last spectral stroke or layer action · Ctrl+Z",
          "aria-label": "Undo stroke",
          onclick: () => this.undo()
        },
        "↶"
      );
      /** @type {HTMLButtonElement} */ this.redoBtn = $(
        "button",
        {
          type: "button",
          title: "Redo spectral stroke or layer action · Ctrl+Shift+Z",
          "aria-label": "Redo stroke",
          onclick: () => this.redo()
        },
        "↷"
      );
      /** @type {HTMLButtonElement} */ this.clearBtn = $(
        "button",
        {
          type: "button",
          title: "Clear active spectral layer (reversible with Undo / Ctrl+Z)",
          onclick: () => this.clear()
        },
        "Clear"
      );
      /** @type {HTMLButtonElement} */ this.applyBtn = $(
        "button",
        {
          type: "button",
          class: "xwe-paint-apply",
          title:
            "Bake all visible spectral layers into the audio in one clean STFT pass (1 undo step — keeps a non-destructive Reopen Layers backup and preserves Offline Effect Chain)",
          "data-xwe-paint-apply": "true",
          onclick: () => this.apply()
        },
        "Apply Spectral"
      );
      act.append(
        this.layersBtn,
        this.reopenLayersBtn,
        this.abBtn,
        this.undoBtn,
        this.redoBtn,
        this.clearBtn,
        this.applyBtn
      );
      bar.append(this.toolNameEl, ctx, params, engine, this.info, act);
      return bar;
    }
    /** KEY-GRID-01/02/03: Live Room Harmony Grid controls directly under the Wave inside the Spectral Paint bar */
    buildLiveGridGroup() {
      const ed = this.ed;
      const g = $("div", { class: "xwe-paint-livegrid", "data-xwe-live-grid-group": "true" });
      const liveGridOpts = () => {
        const v = this.gridVoicing?.value || "keep";
        const fm = this.gridFormant?.value || "auto";
        return {
          mapMode: this.gridMapMode?.value || "snap",
          spread:
            v === "spread1"
              ? 1
              : v === "spread2"
                ? 2
                : v === "tight1"
                  ? -1
                  : v === "tetradSpread"
                    ? 1
                    : 0,
          addVoice: v === "tetrad" || v === "tetradSpread",
          rootSource: this.gridRootSource?.value || "song",
          contour: this.gridContour?.value || "natural",
          material: this.gridMaterial?.value || "full",
          xenTimbre: Number(this.gridXenTimbre?.value || 0),
          formantLock: fm === "on" ? true : fm === "off" ? false : undefined
        };
      };
      /** @type {HTMLButtonElement} */ this.gridStatusBadge = $("button", {
        type: "button",
        class: "xwe-harmony-status xwe-livegrid-wb-btn",
        "data-xwe-live-grid-status": "true",
        "data-xwe-live-grid-open-wb": "true",
        title:
          "Active Live Room grid (tuning, mode, open steps & root) — click to open the Grid Workbench"
      });
      const refreshGridStatus = () => {
        const snap = root.__XenLiveGrid?.snapshot?.();
        if (!this.gridStatusBadge) return;
        if (!snap) {
          this.gridStatusBadge.textContent = "🪜 Open Grid Workbench";
          this.gridStatusBadge.dataset.ready = "false";
          return;
        }
        const signature = [
          snap.rootHz,
          snap.period,
          snap.tuning,
          snap.mode,
          snap.allowed.join(",")
        ].join("|");
        if (this.gridSignature && signature !== this.gridSignature) {
          this.stopGridPreview();
          this.gridMapView?.update(null);
        }
        this.gridSignature = signature;
        const hz = snap.rootHz > 0 ? ` · ${Math.round(snap.rootHz)} Hz` : "";
        this.gridStatusBadge.textContent = `🪜 ${snap.tuningLabel} · ${snap.modeLabel} (${snap.allowed.length}/${snap.steps.length})${hz}`;
        this.gridStatusBadge.dataset.ready = String(snap.allowed.length > 0);
      };
      this.refreshGridStatus = refreshGridStatus;
      ed.gridStatusBadge = this.gridStatusBadge;
      ed.refreshGridStatus = refreshGridStatus;
      this.gridStatusBadge.addEventListener("click", () => {
        if (typeof root.__XenOpenGridWorkbench === "function") root.__XenOpenGridWorkbench();
        else root.dispatchEvent?.(new CustomEvent("xensonar:open-grid-workbench"));
        refreshGridStatus();
      });
      g.addEventListener("pointerenter", refreshGridStatus);
      this._gridUnsubs = this._gridUnsubs || [];
      const unsubLive = root.__XenLiveGrid?.subscribe?.(refreshGridStatus);
      if (typeof unsubLive === "function") this._gridUnsubs.push(unsubLive);
      if (typeof root.addEventListener === "function") {
        root.addEventListener("xensonar:grid-modes-changed", refreshGridStatus);
        root.addEventListener("xensonar:grid-tuning-library-updated", refreshGridStatus);
        this._gridUnsubs.push(() => {
          root.removeEventListener("xensonar:grid-modes-changed", refreshGridStatus);
          root.removeEventListener("xensonar:grid-tuning-library-updated", refreshGridStatus);
        });
      }
      const presetsRow = $("div", {
        class: "xwe-paint-seg xwe-livegrid-presets",
        role: "group",
        "aria-label": "Harmony presets"
      });
      const PRESETS = [
        [
          "tune",
          "Tune",
          "Snap each voice cleanly to the nearest open Live Room grid step (keeps original chord voicing)",
          "snap",
          "keep",
          0
        ],
        [
          "mode",
          "Mode Shift",
          "Map detected source scale degrees order-preservingly onto the Live Room mode (e.g. Phrygian → Lydian, Minor → Major)",
          "degree",
          "keep",
          0
        ],
        [
          "morph",
          "Period Morph",
          "Auto-morph detected source period & scale onto the Live Room tuning period (e.g. 12-EDO ↔ Bohlen-Pierce 1902 ct, 7-EDO, 19-EDO)",
          "morph",
          "keep",
          0
        ],
        [
          "lattice",
          "Lattice",
          "Polyphony-agnostic spectral lattice warp: bends all tonal partials onto the Live Room tuning lattice (ideal for dense mixes & xenharmonic worlds)",
          "lattice",
          "keep",
          0
        ],
        [
          "xentimbre",
          "Xen Timbre",
          "Maps notes onto the Live Room mode AND bends upper harmonics (Sethares overtone morph) into the target tuning lattice",
          "degree",
          "keep",
          1
        ],
        [
          "open",
          "Open Chord",
          "Anchor the bass voice and spread upper chord voices upward across open Live Room grid steps",
          "snap",
          "spread1",
          0
        ],
        [
          "tetrad",
          "+ Tetrad",
          "Transform triads into 4-voice chords by synthesizing a missing color tone (7th/6th/9th) from the recording's own harmonic stems",
          "snap",
          "tetrad",
          0
        ]
      ];
      const presetBtns = [];
      const syncHarmonyPresets = () => {
        const m = this.gridMapMode?.value || "snap",
          v = this.gridVoicing?.value || "keep",
          xt = Number(this.gridXenTimbre?.value || 0);
        for (const [btn, pm, pv, px] of presetBtns)
          btn.setAttribute(
            "aria-pressed",
            String(m === pm && v === pv && Math.abs(xt - px) < 0.05)
          );
      };
      for (const [id, lbl, tip, pm, pv, px] of PRESETS) {
        const b = $(
          "button",
          {
            type: "button",
            "data-xwe-live-grid-preset": id,
            "aria-pressed": "false",
            title: tip,
            onclick: () => {
              if (this.gridMapMode) this.gridMapMode.value = /** @type {string} */ (pm);
              if (this.gridVoicing) this.gridVoicing.value = /** @type {string} */ (pv);
              if (this.gridXenTimbre) this.gridXenTimbre.value = String(px);
              if (this.gridStrength) this.gridStrength.value = "100";
              this.stopGridPreview();
              this.gridMapView?.update(null);
              syncHarmonyPresets();
              refreshGridStatus();
            }
          },
          lbl
        );
        presetBtns.push([b, pm, pv, px]);
        presetsRow.append(b);
      }
      /** @type {HTMLSelectElement} */ this.gridStrength = $("select", {
        class: "xwe-paint-select",
        "data-xwe-live-grid-strength": "true",
        title: "How far the notes move onto the grid (100 % = exact)"
      });
      for (const v of [100, 75, 50, 25])
        this.gridStrength.append($("option", { value: String(v) }, v + " %"));
      /** @type {HTMLSelectElement} */ this.gridMapMode = $("select", {
        class: "xwe-paint-select",
        "data-xwe-live-grid-map": "true",
        title:
          "Nearest step: snaps each voice to the closest open step. Mode map: maps detected source scale degrees onto the Live Room mode. Period morph: stretches/compresses detected source period onto the target tuning period (e.g. 12-EDO ↔ Bohlen-Pierce). Spectral lattice: warps all tonal spectral peaks directly onto the Live Room lattice (no 6-voice ceiling)."
      });
      for (const [val, lbl] of [
        ["snap", "Nearest step"],
        ["degree", "Mode map (Scale → Scale)"],
        ["morph", "Period morph (Auto → Target)"],
        ["lattice", "Spectral lattice (Full mix)"]
      ])
        this.gridMapMode.append($("option", { value: val }, lbl));
      /** @type {HTMLSelectElement} */ this.gridVoicing = $("select", {
        class: "xwe-paint-select",
        "data-xwe-live-grid-voicing": "true",
        title:
          "Voicing: keep chord spacing, spread upper chord voices across open grid steps, or synthesize a missing 4th chord voice (Triad → Tetrad) from the recording's own harmonic stems."
      });
      for (const [val, lbl] of [
        ["keep", "Keep voicing"],
        ["spread1", "Spread +1 step"],
        ["spread2", "Spread +2 steps"],
        ["tight1", "Tighten −1 step"],
        ["tetrad", "+ 4th voice (Tetrad)"],
        ["tetradSpread", "+ 4th & Spread"]
      ])
        this.gridVoicing.append($("option", { value: val }, lbl));
      /** @type {HTMLSelectElement} */ this.gridRootSource = $("select", {
        class: "xwe-paint-select",
        "data-xwe-live-grid-root": "true",
        title:
          "Song root: analysed automatically from the selection. Live Room root: anchors directly to the Live Room's root frequency."
      });
      for (const [val, lbl] of [
        ["song", "Song root"],
        ["live", "Live Room root"]
      ])
        this.gridRootSource.append($("option", { value: val }, lbl));
      const choice = (/** @type {string} */ key, /** @type {string} */ title, /** @type {string[][]} */ values) => {
        const el = $("select", {
          class: "xwe-paint-select",
          ["data-xwe-live-grid-" + key]: "true",
          title
        });
        for (const [id, label] of values) el.append($("option", { value: id }, label));
        return el;
      };
      /** @type {HTMLSelectElement} */ this.gridContour = choice(
        "contour",
        "Natural moves the note centre and keeps bends. Steady corrects slow drift while retaining vibrato. Locked also corrects fast pitch changes within a note.",
        [
          ["natural", "Natural"],
          ["steady", "Steady"],
          ["locked", "Locked"]
        ]
      );
      /** @type {HTMLSelectElement} */ this.gridMaterial = choice(
        "material",
        "Full shifts the complete sound. Mix uses HPSS to separate sustained partials from percussive attacks and noise. Voice keeps the spectral envelope in place.",
        [
          ["full", "Full sound"],
          ["mix", "Mix · protect hits"],
          ["voice", "Voice · keep formants"]
        ]
      );
      /** @type {HTMLSelectElement} */ this.gridXenTimbre = choice(
        "xentimbre",
        "Sethares Xen-Timbre: bends upper harmonics (2×, 3×, 4×…) of each voice onto the Live Room target tuning lattice for consonant xenharmonic timbre.",
        [
          ["0", "Natural (Harmonic)"],
          ["0.5", "Hybrid (50 % Xen)"],
          ["1", "Xen-Grid (100 %)"]
        ]
      );
      /** @type {HTMLSelectElement} */ this.gridFormant = choice(
        "formant",
        "Formant envelope preservation. Auto follows Sound (on for Voice). Keep formants locks vocal/instrument formants even in Mix · protect hits mode.",
        [
          ["auto", "Auto"],
          ["on", "Keep formants"],
          ["off", "Off"]
        ]
      );
      for (const sel of [
        this.gridStrength,
        this.gridMapMode,
        this.gridVoicing,
        this.gridRootSource,
        this.gridContour,
        this.gridMaterial,
        this.gridXenTimbre,
        this.gridFormant
      ]) {
        sel.addEventListener("change", () => {
          this.stopGridPreview();
          this.gridMapView?.update(null);
          syncHarmonyPresets();
        });
      }
      ed.gridStrength = this.gridStrength;
      ed.gridMapMode = this.gridMapMode;
      ed.gridVoicing = this.gridVoicing;
      ed.gridRootSource = this.gridRootSource;
      ed.gridXenTimbre = this.gridXenTimbre;
      ed.gridFormant = this.gridFormant;
      const field = (/** @type {string} */ lbl, /** @type {HTMLSelectElement} */ el) => {
        const w = $("label", { class: "xwe-livegrid-field" });
        w.append($("span", { class: "xwe-paint-label" }, lbl), el);
        return w;
      };
      /** @type {HTMLButtonElement} */ this.gridPreviewBtn = $(
        "button",
        {
          type: "button",
          class: "xwe-grid-preview-btn",
          "data-xwe-live-grid-preview": "true",
          "aria-pressed": "false",
          title:
            "Non-destructive audition of the Live Room Grid harmony transform on the purple selection (does not modify audio; Apply immediately reuses this render)",
          onclick: () =>
            this.previewLiveGrid(
              this.gridApplyElement,
              Number(this.gridStrength?.value || 100) / 100,
              liveGridOpts()
            )
        },
        "▶ Preview"
      );
      /** @type {HTMLButtonElement} */ this.gridCompareBtn = $(
        "button",
        {
          type: "button",
          "data-xwe-grid-compare": "true",
          "aria-pressed": "false",
          title: "Switch between original and retuned sound at the same playback position",
          onclick: () => {
            const node = this.gridPreviewNode;
            if (!node?.compareGrid) return;
            node.compareGrid(!node.originalActive);
            this.syncGridPreviewUI();
          }
        },
        "Original"
      );
      this.gridCompareBtn.disabled = true;
      /** @type {import('../ts/wave/editorAndPaint').GridMapElement} */ this.gridMapView = this.buildGridMap();
      /** @type {HTMLButtonElement} */ this.gridApplyBtn = $("button", {
        type: "button",
        class: "xwe-paint-apply xwe-livegrid-apply",
        "data-xwe-live-grid": "true",
        title:
          "Retunes and re-harmonizes the purple selection (short notes, chords or a whole file) onto the Live Room grid: tuning, mode and mute pattern. Supports Nearest Step, Mode Map, Period Morph (12-EDO ↔ Bohlen-Pierce/xenharmonic), Spectral Lattice Warp, Sethares Xen-Timbre overtone morph, Voicing Spread, and Triad → Tetrad. One undoable edit.",
        onclick: () =>
          this.applyLiveGrid(
            this.gridApplyElement,
            Number(this.gridStrength?.value || 100) / 100,
            liveGridOpts()
          )
      });
      this.gridApplyBtn.append($("span", { class: "xwe-chromatic-label" }, "Apply Live Room Grid"));
      /** @type {HTMLSpanElement} */ this.gridApplyElement = $("span", {
        class: "xwe-livegrid-result xwe-hidden",
        "data-xwe-live-grid-result": "true",
        "aria-live": "polite"
      });
      ed.gridPreviewButton = this.gridPreviewBtn;
      ed.gridApplyButton = this.gridApplyBtn;
      ed.gridApplyElement = this.gridApplyElement;
      g.append(
        this.gridStatusBadge,
        presetsRow,
        field("Strength", this.gridStrength),
        field("Mapping", this.gridMapMode),
        field("Overtones", this.gridXenTimbre),
        field("Voicing", this.gridVoicing),
        field("Root", this.gridRootSource),
        field("Pitch motion", this.gridContour),
        field("Sound", this.gridMaterial),
        field("Formants", this.gridFormant),
        this.gridPreviewBtn,
        this.gridCompareBtn,
        this.gridApplyBtn,
        this.gridApplyElement,
        this.gridMapView
      );
      syncHarmonyPresets();
      refreshGridStatus();
      return g;
    }
    /* ---------- stamp library (Spectral Forge presets + Atlas 2026 + own captures) ---------- */
    /** tip profile chooser (mini curves) + editable curve */
    buildTipGroup() {
      const g = $("div", {
        class: "xwe-paint-seg xwe-paint-tipgroup",
        role: "group",
        "aria-label": "Brush tip profile",
        "data-xwe-tip-group": "true"
      });
      const icon = (fn) => {
        let d = "";
        for (let i = 0; i <= 24; i++) {
          const x = (i / 24) * 2 - 1,
            w = fn(Math.abs(x));
          d += (i ? "L" : "M") + (2 + i * 0.75).toFixed(2) + " " + (15 - 12 * w).toFixed(2);
        }
        return `<svg aria-hidden="true" viewBox="0 0 22 17" width="22" height="17" fill="none"><path d="M1 15.5h20" stroke="currentColor" stroke-width=".8" opacity=".35"/><path d="${d}" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
      };
      this.tipIcon = icon;
      for (const [id, label, fn, title] of PROFILES) {
        const b = $("button", {
          type: "button",
          class: "xwe-tip-btn",
          "data-xwe-tip": id,
          title: label + " · " + title,
          "aria-label": label,
          "aria-pressed": "false",
          onclick: () => {
            this.profile = id;
            this.sync();
          }
        });
        b.innerHTML = icon(
          fn ||
            ((t) => {
              const c = this.curve,
                x = t * (c.length - 1),
                i = Math.min(c.length - 2, Math.floor(x)),
                f = x - i;
              return c[i] * (1 - f) + c[i + 1] * f;
            })
        );
        g.append(b);
      }
      /* the custom curve: six points, centre left → rim right, dragged up / down */
      const cv = (this.curveCanvas = $("canvas", {
        class: "xwe-tip-curve",
        width: 132,
        height: 40,
        "data-xwe-tip-curve": "true",
        title: "Your brush curve: drag the points (left = centre of the tip, right = rim)"
      }));
      const pick = (/** @type {Xen.ClientPoint} */ e) => {
        const r = cv.getBoundingClientRect(),
          x = (e.clientX - r.left) / r.width,
          y = 1 - (e.clientY - r.top) / r.height,
          i = clamp(Math.round(x * (this.curve.length - 1)), 0, this.curve.length - 1);
        this.curve[i] = clamp((y - 0.08) / 0.84, 0, 1);
        this.drawCurve();
        this.refreshCustomIcon();
        this.requestDraw();
      };
      cv.addEventListener("pointerdown", (/** @type {Xen.PointerInput} */ e) => {
        e.preventDefault();
        cv.setPointerCapture?.(e.pointerId);
        pick(e);
        const mv = (/** @type {PointerEvent} */ ev) => pick(ev),
          up = () => {
            cv.removeEventListener("pointermove", mv);
            cv.removeEventListener("pointerup", up);
          };
        cv.addEventListener("pointermove", mv);
        cv.addEventListener("pointerup", up);
      });
      g.append(cv);
      return g;
    }
    refreshCustomIcon() {
      const b = this.tipGroup?.querySelector('[data-xwe-tip="custom"]');
      if (b)
        b.innerHTML = /** @type {any} */ (this.tipIcon)((t) => {
          const c = this.curve,
            x = t * (c.length - 1),
            i = Math.min(c.length - 2, Math.floor(x)),
            f = x - i;
          return c[i] * (1 - f) + c[i + 1] * f;
        });
    }
    drawCurve() {
      const cv = this.curveCanvas;
      if (!cv) return;
      const g = /** @type {CanvasRenderingContext2D} */ (cv.getContext("2d")),
        W = cv.width,
        H = cv.height,
        c = this.curve,
        X = (i) => 6 + (i / (c.length - 1)) * (W - 12),
        Y = (/** @type {number} */ v) => H - 4 - v * (H - 8);
      g.clearRect(0, 0, W, H);
      g.fillStyle = "#0a1222";
      g.fillRect(0, 0, W, H);
      g.strokeStyle = "rgba(103,232,249,.25)";
      g.beginPath();
      g.moveTo(0, Y(0) + 0.5);
      g.lineTo(W, Y(0) + 0.5);
      g.stroke();
      g.strokeStyle = "#67e8f9";
      g.lineWidth = 1.6;
      g.beginPath();
      c.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))));
      g.stroke();
      g.fillStyle = "#ecfeff";
      c.forEach((v, i) => {
        g.beginPath();
        g.arc(X(i), Y(v), 3.2, 0, TAU);
        g.fill();
      });
    }
    /* ---------- FX brush (X): an effect of the offline chain, painted ---------- */
    fxRegistry() {
      const r = root.__XenWaveDSPW01?.getRegistry?.() || root.__XenWaveDSPW01?.registry || {};
      return r;
    }
    fxDef(/** @type {string} */ type) {
      return this.fxRegistry()[type] || null;
    }
    /** the main parameters of an effect: up to three, without wet mix and output level (the brush is the mix) */
    fxMainParams(/** @type {string} */ type) {
      const d = this.fxDef(type);
      if (!d?.params) return [];
      return Object.entries(d.params)
        .filter(
          ([k, m]) =>
            typeof m === "object" && k !== "wet" && k !== "outputDb" && m.type !== "hidden"
        )
        .slice(0, 3);
    }
    fxValues(/** @type {string} */ type) {
      const d = this.fxDef(type),
        v = this.fxParams[type] || (this.fxParams[type] = {});
      if (d?.params)
        for (const [k, m] of Object.entries(d.params))
          if (typeof m === "object" && !(k in v)) v[k] = m.default ?? 0;
      if (d?.params?.wet) v.wet = 1;
      return v;
    }
    buildFxGroup() {
      const g = $("div", {
        class: "xwe-paint-seg xwe-paint-fxgroup",
        role: "group",
        "aria-label": "FX brush",
        "data-xwe-fx-group": "true"
      });
      /** @type {HTMLSelectElement} */ this.fxSelect = $("select", {
        class: "xwe-paint-select",
        "data-xwe-fx-type": "true",
        title: "Effect or full Offline Effect Chain that the brush paints"
      });
      this.fxSelect.addEventListener("change", () => {
        this.fxType = this.fxSelect.value;
        this.fxUserPickedQuick = !this.isChainFx(this.fxType);
        this.fxSelect.blur();
        this.buildFxParams();
        this.sync();
        this.prewarmFx();
      });
      /** @type {HTMLSpanElement} */ this.fxParamsEl = $("span", { class: "xwe-paint-fxparams" });
      g.append(this.fxSelect, this.fxParamsEl);
      return g;
    }
    isChainFx(/** @type {string} */ type) {
      return type === "__chain__" || type === "__stage__";
    }
    fxStageLabel(/** @type {import('../ts/wave/editorAndPaint').WaveEffectNode} */ node) {
      if (!node) return "";
      if (node.type === "liveRoomEQ") return "Live-Room EQ · Offline";
      if (node.type === "vstPlugin")
        return node.pluginName
          ? node.pluginName + (node.pluginFormat ? " · " + node.pluginFormat : "")
          : "VST3 / LV2 / AU Plug-in";
      const def = this.fxDef(node.type);
      return def?.label || FX_BRUSHES.find((f) => f[0] === node.type)?.[1] || node.type;
    }
    chainDspNodes(/** @type {string} */ type, /** @type {number} */ excerptStart, /** @type {number} */ len) {
      const ed = this.ed,
        nodes = ed?.nodes || [];
      if (!nodes.length) return [];
      const rawList =
        type === "__stage__"
          ? ed.currentNode()
            ? [{ ...ed.currentNode(), enabled: true, bypass: false }]
            : [{ ...nodes[nodes.length - 1], enabled: true, bypass: false }]
          : nodes;
      const expanded =
        typeof ed.offlineDSPNodes === "function"
          ? ed.offlineDSPNodes(rawList)
          : rawList.filter((n) => n && n.enabled !== false);
      return expanded
        .filter((n) => n && n.enabled !== false && n.bypass !== true)
        .map((n) => {
          const auto = {};
          for (const [k, lane] of Object.entries(n.automation || {})) {
            if (!Array.isArray(lane?.points)) continue;
            auto[k] = {
              ...lane,
              points: lane.points.map((q) => ({
                ...q,
                frame: clamp(Math.round(q.frame - excerptStart), 0, Math.max(0, len - 1))
              }))
            };
          }
          return {
            ...JSON.parse(JSON.stringify(n)),
            id: "spfx-" + (n.id || n.type),
            enabled: true,
            targetRange: { start: 0, end: len },
            channels: "all",
            automation: auto
          };
        });
    }
    chainSignature(/** @type {string} */ type) {
      const ed = this.ed,
        nodes = ed?.nodes || [];
      const rawList = /** @type {import('../ts/wave/editorAndPaint').WaveEffectNode[]} */ (
        type === "__stage__" ? (ed?.currentNode() ? [ed.currentNode()] : nodes.slice(-1)) : nodes);
      const eqBridge = root.__XenWaveOfflineEQ;
      return JSON.stringify({
        bp: !!ed?.bypass,
        n: rawList.map((n) => ({
          id: n.id,
          type: n.type,
          en: n.enabled !== false,
          bp: n.bypass === true,
          p: n.params || {},
          a: n.automation || {},
          eq: n.type === "liveRoomEQ" && eqBridge ? eqBridge.get(n.eqSourceKey) : null,
          vst:
            n.type === "vstPlugin"
              ? {
                  pid: n.pluginId || "",
                  rev: n.vstStateRev || 0,
                  len: n.vstStateB64 ? n.vstStateB64.length : 0
                }
              : null
        }))
      });
    }
    hasActiveOfflineChain() {
      const ed = this.ed;
      if (!ed || ed.bypass) return false;
      return (ed.nodes || []).some((n) => n && n.enabled !== false && n.bypass !== true);
    }
    donorChainSig() {
      return this.donorUseChain === true && this.hasActiveOfflineChain()
        ? this.chainSignature("__chain__")
        : "";
    }
    fillFxSelect(autoPreferChain = false) {
      const sel = this.fxSelect;
      if (!sel) return;
      const reg = this.fxRegistry(),
        ed = this.ed,
        nodes = ed?.nodes || [];
      const enabledCount = nodes.filter((n) => n.enabled !== false).length,
        curNode = ed?.currentNode?.() || nodes[nodes.length - 1] || null;
      const sig =
        nodes.map((n) => n.id + ":" + n.type + ":" + (n.enabled !== false ? 1 : 0)).join("|") +
        "#" +
        (curNode?.id || "") +
        "#" +
        Object.keys(reg).length;
      if (
        autoPreferChain &&
        nodes.length &&
        !this.fxUserPickedQuick &&
        !this.isChainFx(this.fxType)
      )
        this.fxType = "__chain__";
      if (!nodes.length && this.isChainFx(this.fxType)) this.fxType = "overdrive";
      if (sel.dataset.sig !== sig) {
        sel.dataset.sig = sig;
        sel.replaceChildren();
        if (nodes.length) {
          const og = $("optgroup", { label: "Offline Effect Chain" });
          og.append(
            $(
              "option",
              { value: "__chain__" },
              `Active Chain (${enabledCount}/${nodes.length} stage${nodes.length === 1 ? "" : "s"})`
            )
          );
          if (curNode)
            og.append(
              $("option", { value: "__stage__" }, `Selected Stage: ${this.fxStageLabel(curNode)}`)
            );
          sel.append(og);
        }
        const qg = $("optgroup", { label: "Quick FX" });
        for (const [type, label] of FX_BRUSHES)
          if (reg[type] && reg[type].available !== false)
            qg.append($("option", { value: type }, label));
        if (qg.children.length) sel.append(qg);
      }
      const hasVal = [...sel.options].some((o) => o.value === this.fxType);
      if (!hasVal && sel.options.length) this.fxType = sel.options[0].value;
      sel.value = this.fxType;
      this.buildFxParams();
    }
    onChainChanged() {
      const nodes = this.ed?.nodes || [];
      if (nodes.length && !this.fxUserPickedQuick && (this.tool === "fx" || this.gradTool === "fx"))
        this.fxType = "__chain__";
      if (!nodes.length && this.isChainFx(this.fxType)) this.fxType = "overdrive";
      this.fillFxSelect(false);
      const s = this.session;
      if (s) {
        const painted = [];
        for (const slot of ["__chain__", "__stage__"]) {
          if (s.wetKey) delete s.wetKey[slot];
          if (s.wetJobs) delete s.wetJobs[slot];
          if (s.wetAssets) delete s.wetAssets[slot];
          if (s.analysis?.wets) delete s.analysis.wets[slot];
          if (this.allSessionFieldNames(s).includes("fx:" + slot)) painted.push(slot);
        }
        if (painted.length) {
          for (const slot of painted) this.fxChanged(slot);
        } else if (this.tool === "fx" && this.isChainFx(this.fxType)) this.prewarmFx();
      }
      const hasChain = this.hasActiveOfflineChain();
      if (hasChain && !this._donorHadChain && this.donorUseChain === false)
        this.donorUseChain = null;
      this._donorHadChain = hasChain;
      for (const d of this.donors.values()) {
        d._chainCache = null;
        d._chainJob = null;
      }
      if (s && this.donorUseChain === true) {
        if (s.donorSent) s.donorSent = {};
        if (this.allSessionFieldNames(s).some((n) => n.startsWith("dn:"))) this.donorChainChanged();
      }
      this.syncDonorChainUI();
      this.syncFxGraphNode();
      this.syncLayersUI?.();
      if (!this._restoringDraft && !this._restoringRecipe && !this.isScratch()) {
        const hasAnyWork = !!(this.dirty || this.ed?.activePortableFxCount?.() > 0);
        if (hasAnyWork) this.scheduleAutoSaveDraft?.();
        else if (this._autoSavedClipKey && this._autoSavedClipKey === this.currentClipKey?.())
          void this.clearAutoSavedDraft?.();
      }
    }
    buildFxParams() {
      const box = this.fxParamsEl;
      if (!box) return;
      box.replaceChildren();
      const type = this.fxType;
      if (this.isChainFx(type)) {
        const nodes = this.ed?.nodes || [],
          enabled = nodes.filter((n) => n.enabled !== false).length;
        const hint =
          type === "__chain__"
            ? `Paints all ${enabled} enabled stage${enabled === 1 ? "" : "s"} from the Offline Effect Chain below — adjust any knob live`
            : `Paints the selected stage (${this.fxStageLabel(this.ed?.currentNode?.() || nodes[nodes.length - 1])}) from the chain below`;
        box.append(
          $(
            "span",
            { class: "xwe-paint-fxhint", title: hint },
            type === "__chain__"
              ? "Live from Offline Chain below"
              : "Live from Selected Stage below"
          )
        );
        return;
      }
      const vals = this.fxValues(type);
      for (const [k, m] of this.fxMainParams(type)) {
        const label = FX_PARAM_EN[m.label] || m.label || k;
        if (Array.isArray(m.options)) {
          const sel = $("select", {
            class: "xwe-paint-select",
            "data-xwe-fx-param": k,
            title: label
          });
          m.options.forEach((o, i) => sel.append($("option", { value: String(i) }, o)));
          sel.value = String(Math.round(vals[k]));
          sel.addEventListener("change", () => {
            vals[k] = Number(sel.value);
            sel.blur();
            this.fxChanged(type);
          });
          box.append(sel);
          continue;
        }
        const log = m.log && m.min > 0,
          toUi = (v) =>
            log
              ? (Math.log(v / m.min) / Math.log(m.max / m.min)) * 1000
              : ((v - m.min) / (m.max - m.min)) * 1000,
          fromUi = (/** @type {number} */ x) =>
            log ? m.min * Math.pow(m.max / m.min, x / 1000) : m.min + ((m.max - m.min) * x) / 1000;
        const fmt = (v) =>
          (Math.abs(v) >= 100 ? Math.round(v) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)) +
          (m.unit ? " " + m.unit : "");
        const w = $("label", {
            class: "xwe-paint-slider",
            title: label + " of the painted effect — the painted region follows at once"
          }),
          inp = $("input", { type: "range", min: 0, max: 1000, step: 1, "data-xwe-fx-param": k }),
          out = $("span", { class: "xwe-paint-value" });
        inp.value = String(Math.round(toUi(vals[k])));
        out.textContent = fmt(vals[k]);
        inp.addEventListener("input", () => {
          vals[k] = fromUi(Number(inp.value));
          out.textContent = fmt(vals[k]);
          this.fxChanged(type);
        });
        w.append($("span", { class: "xwe-paint-label" }, label), inp, out);
        box.append(w);
      }
    }
    /** pre-computes the current FX brush wet spectrum if a session is open so live painting immediately shows the real spectral change */
    prewarmFx() {
      const s = this.session;
      if (!s || !this.fxType) return;
      s.wetKey || (s.wetKey = {});
      s.wetJobs || (s.wetJobs = {});
      if (s.wetKey[this.fxType] !== this.fxKey(this.fxType)) void this.computeWet(s, this.fxType);
    }
    /** a parameter of an effect changed: its processed version is computed again (debounced) and the painted cells follow */
    fxChanged(/** @type {string} */ type) {
      const s = this.session;
      if (!s) return;
      const hasPainted = this.allSessionFieldNames(s).some(
        (k) =>
          k === "fx:" + type ||
          (type === "__chain__" && (k === "fx:__chain__" || k === "fx:__stage__"))
      );
      if (!hasPainted) return;
      if (this.fxTimer) root.clearTimeout(this.fxTimer);
      this.fxTimer = root.setTimeout(() => {
        this.fxTimer = 0;
        if (this.session !== s) return;
        s.paramRev = (s.paramRev || 0) + 1;
        this.warp = null;
        s.renderCache?.clear();
        s.version++;
        this.scheduleRender(0);
      }, 180);
    }
    fxKey(/** @type {string} */ type) {
      if (this.isChainFx(type)) return type + "|" + this.chainSignature(type);
      return type + "|" + JSON.stringify(this.fxValues(type));
    }
    /** the processed versions of the session window for every painted effect; null when all are ready, else a promise (true = ready) */
    wetsReady() {
      const s = this.session;
      if (!s) return null;
      s.wetKey || (s.wetKey = {});
      s.wetJobs || (s.wetJobs = {});
      const need = this.allSessionFieldNames(s)
        .filter((n) => n.startsWith("fx:"))
        .map((n) => n.slice(3))
        .filter((t) => s.wetKey[t] !== this.fxKey(t));
      if (!need.length) return null;
      return Promise.all(need.map((t) => this.computeWet(s, t))).then((r) => r.every(Boolean));
    }
    computeWet(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s, /** @type {string} */ type) {
      const key = this.fxKey(type);
      if (s.wetJobs[type]?.key === key) return s.wetJobs[type].p;
      const d = root.__XenWaveDSPW01,
        len = s.excerpt.channels[0].length,
        origId = s.id;
      if (!d?.render) return Promise.resolve(false);
      let nodes, label;
      if (this.isChainFx(type)) {
        nodes = this.chainDspNodes(type, s.excerpt.start, len);
        label = type === "__chain__" ? "Active Offline Chain" : "Selected Chain Stage";
        if (!nodes.length) {
          this.notice(
            "FX brush: no enabled stage in the Offline Effect Chain — enable a stage or pick a Quick FX.",
            3200
          );
          const dryEx = {
            start: s.excerpt.start,
            channels: s.excerpt.channels.slice(0, s.C).map((c) => Float32Array.from(c))
          };
          if (this.worker)
            this.worker.postMessage({
              kind: "wet",
              id: s.id,
              slot: type,
              excerpt: dryEx,
              sampleRate: s.sr,
              a: s.a,
              b: s.b
            });
          else if (s.analysis?.wets) delete s.analysis.wets[type];
          if (s.wetAssets) delete s.wetAssets[type];
          s.wetKey[type] = key;
          this.warp = null;
          this.requestDraw();
          return Promise.resolve(true);
        }
      } else {
        nodes = [
          {
            id: "spfx-" + type,
            type,
            enabled: true,
            params: { ...this.fxValues(type) },
            automation: {},
            targetRange: { start: 0, end: len },
            channels: "all",
            version: 1
          }
        ];
        label = FX_BRUSHES.find((f) => f[0] === type)?.[1] || type;
      }
      this.ed.setStatus("FX brush: processing the window with " + label + "…");
      const p = d
        .render({
          jobId: "spfx-" + ++this.job,
          documentId: s.doc.id,
          revision: s.doc.revision,
          sampleRate: s.sr,
          channels: s.excerpt.channels,
          range: { start: 0, end: len },
          nodes,
          tailMode: "truncate"
        })
        .then((res) => {
          if (this.session !== s || s.id !== origId || s.wetJobs[type]?.key !== key) return false;
          const chans = res.channels
            .slice(0, s.C)
            .map((c) =>
              c.length === len ? Float32Array.from(c) : Float32Array.from(c.subarray(0, len))
            );
          const ex = { start: s.excerpt.start, channels: chans };
          if (this.worker)
            this.worker.postMessage({
              kind: "wet",
              id: s.id,
              slot: type,
              excerpt: ex,
              sampleRate: s.sr,
              a: s.a,
              b: s.b
            });
          else {
            /** @type {any} */ (s.analysis).wets = /** @type {any} */ (s.analysis).wets || {};
            /** @type {any} */ (s.analysis).wets[type] = P().analyze(ex, s.sr, s.a, s.b);
          }
          /* the wet excerpt, placed in the song by __specOffset / __specFrames, so liveImage() shows the REAL spectral effect while painting
      (SPAINT-MEM-01: no full-song copy per FX type any more — the spectrogram reads the excerpt in place) */
          s.wetAssets = s.wetAssets || {};
          s.wetAssets[type] =
            s.C > 1
              ? {
                  channelCount: 2,
                  leftSamples: chans[0],
                  rightSamples: chans[1],
                  monoSamples: chans[0],
                  sampleRate: s.sr,
                  __specOffset: s.excerpt.start,
                  __specFrames: s.doc.frames
                }
              : {
                  channelCount: 1,
                  leftSamples: chans[0],
                  monoSamples: chans[0],
                  sampleRate: s.sr,
                  __specOffset: s.excerpt.start,
                  __specFrames: s.doc.frames
                };
          s.wetKey[type] = key;
          this.warp = null;
          this.requestDraw();
          const effs = res.metrics?.effects || [];
          if (this.isChainFx(type) && effs.length && effs.every((e) => e.neutral || e.bypassed)) {
            this.notice(
              "FX brush: your Offline Chain stage(s) are currently neutral (e.g. Gain 0 dB) — tweak a parameter below to see & hear the effect.",
              3800
            );
          }
          return true;
        })
        .catch((e) => {
          console.warn("[Spectral Paint] FX brush failed:", e);
          this.ed.setStatus("FX brush failed: " + (e?.message || e));
          return false;
        });
      s.wetJobs[type] = { key, p };
      return p;
    }
    /* ---------- KEY-GRID-01: Apply Live Room Grid (the Live Room's grid onto one song part, root from the song) ---------- */
    /** the range to transform: the purple mask (the whole file with a caret), at most ONE song part — the part with the largest overlap */
    /** @returns {import('../ts/wave/editorAndPaint').GridMapElement} */
    buildGridMap() {
      const panel = /** @type {import('../ts/wave/editorAndPaint').GridMapElement} */ ($("div", { class: "xwe-grid-map", "data-xwe-grid-map-view": "true" }));
      const canvas = $("canvas", {
        width: 1600,
        height: 120,
        tabindex: "0",
        role: "slider",
        "aria-label": "Detected notes and planned shifts. Use arrow keys to inspect notes.",
        "aria-valuemin": "1"
      });
      const label = $("span", { class: "xwe-grid-map-readout" });
      panel.append(canvas, label);
      panel.hidden = true;
      let points = [],
        index = 0;
      const inspect = (/** @type {number} */ i) => {
        index = clamp(i, 0, points.length - 1);
        const p = points[index];
        if (!p) return;
        const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
        ctx.clearRect(0, 0, 1600, 120);
        for (const q of points) {
          ctx.fillStyle = q === p ? "#fff" : "#94a3b8";
          ctx.fillRect(q.x, q.y - 2, q.w, 4);
          ctx.fillStyle = q.delta < 0 ? "#f9a8d4" : "#67e8f9";
          ctx.fillRect(q.x, q.ty - 3, q.w, 6);
          if (q === p) {
            ctx.strokeStyle = "#fde68a";
            ctx.strokeRect(q.x - 2, Math.min(q.ty, q.y) - 6, q.w + 4, Math.abs(q.ty - q.y) + 12);
          }
        }
        label.textContent =
          p.time.toFixed(2) +
          " s · " +
          p.from.toFixed(2) +
          " → " +
          p.to.toFixed(2) +
          " Hz · " +
          (p.delta > 0 ? "+" : "") +
          p.delta.toFixed(2) +
          " ct";
        canvas.setAttribute("aria-valuenow", String(index + 1));
        canvas.setAttribute("aria-valuetext", label.textContent);
      };
      const pick = (/** @type {Xen.ClientPoint} */ e) => {
        const rect = canvas.getBoundingClientRect(),
          x = ((e.clientX - rect.left) * 1600) / rect.width,
          y = ((e.clientY - rect.top) * 120) / rect.height;
        let best = Infinity,
          idx = 0;
        for (let i = 0; i < points.length; i++) {
          const q = points[i],
            d = Math.hypot(
              Math.max(0, q.x - x, x - q.x - q.w),
              Math.min(Math.abs(q.ty - y), Math.abs(q.y - y))
            );
          if (d < best) {
            best = d;
            idx = i;
          }
        }
        if (idx !== index) inspect(idx);
      };
      canvas.addEventListener("pointermove", pick);
      canvas.addEventListener("pointerdown", pick);
      canvas.addEventListener("keydown", (/** @type {Xen.KeyInput} */ e) => {
        const next = {
          ArrowRight: index + 1,
          ArrowLeft: index - 1,
          Home: 0,
          End: points.length - 1
        }[e.key];
        if (Number.isInteger(next)) {
          e.preventDefault();
          e.stopPropagation();
          inspect(next);
        }
      });
      panel.update = (pack) => {
        const notes = pack?.result.stats.events;
        panel.hidden = !notes?.length;
        points = [];
        if (panel.hidden) return;
        let lo = Infinity,
          hi = -Infinity;
        for (const n of notes) {
          lo = Math.min(lo, n.from, n.to);
          hi = Math.max(hi, n.from, n.to);
        }
        const span = Math.max(0.25, Math.log2(hi / lo)),
          y = (f) => 60 - (100 * Math.log2(f / Math.sqrt(hi * lo))) / span;
        const scale = 1580 / (pack.b - pack.a);
        points = notes.map((n) => ({
          ...n,
          time: n.start / pack.sr,
          x: 10 + (n.start - pack.a) * scale,
          w: Math.max(3, (n.end - n.start) * scale),
          y: y(n.from),
          ty: y(n.to)
        }));
        canvas.setAttribute("aria-valuemax", String(points.length));
        canvas.title =
          "Grey shows the detected note centre. Cyan and pink show the planned pitch. Point or use ← and → to inspect.";
        inspect(0);
      };
      return panel;
    }
    gridRange() {
      const ed = this.ed,
        doc = ed.doc,
        sr = doc.sampleRate,
        sel = doc.selection;
      let a = sel.start,
        b = sel.end,
        note = "";
      // A non-empty mask always has precedence, also across song-part markers.
      if (b <= a) {
        const asset = ed.committedAsset || ed.source?.sourceAsset;
        const parts = asset && root.__xenSongPartsExport?.(asset, doc.frames / sr)?.parts;
        const part = parts?.find((p) => p.s * sr <= a && a < p.e * sr);
        a = part ? Math.max(0, Math.round(part.s * sr)) : 0;
        b = part ? Math.min(doc.frames, Math.round(part.e * sr)) : doc.frames;
        if (part) note = "Song part " + (part.l || part.n || "") + " under the caret.";
      }
      return { a, b, note };
    }
    async playPreviewBuffer(channels, sr, onEnded, /** @type {Float32Array[] | null} */ original = null) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      const wasCold = !this.ed.audioContext || this.ed.audioContext.state !== "running";
      const /** @type {AudioContext} */ ctx =
        this.ed.ensureAudioContext?.() ||
        this.ed.audioContext ||
        (this.ed.audioContext = (() => {
          try {
            return new AC({ latencyHint: "playback" });
          } catch {
            return new AC();
          }
        })());
      if (!ctx) return null;
      if (ctx.state === "suspended") await ctx.resume?.();
      const chCount = Math.max(1, channels.length),
        len = channels[0].length,
        rate = sr || 44100;
      const buf = ctx.createBuffer(chCount, len, rate);
      for (let c = 0; c < chCount; c++) buf.copyToChannel(channels[c], c);
      const node = ctx.createBufferSource();
      node.buffer = buf;
      const dur = len / rate,
        lead = wasCold || ctx.currentTime < 0.05 ? 0.025 : 0.008,
        t0 = ctx.currentTime + lead;
      if (typeof ctx.createGain === "function") {
        const fade = ctx.createGain(),
          stopFade = ctx.createGain(),
          fadeIn = Math.min(0.01, dur * 0.25);
        stopFade.gain.value = 1;
        if (
          typeof fade.gain?.setValueAtTime === "function" &&
          typeof fade.gain?.linearRampToValueAtTime === "function"
        ) {
          fade.gain.value = 0;
          fade.gain.setValueAtTime(0, t0);
          fade.gain.linearRampToValueAtTime(1, t0 + fadeIn);
          if (dur > 0.024) {
            fade.gain.setValueAtTime(1, t0 + dur - 0.01);
            fade.gain.linearRampToValueAtTime(0, t0 + dur);
          }
        }
        if (original) {
          // Both sources share the same audio clock and stop envelope.
          const dry = ctx.createBufferSource(),
            a = ctx.createGain(),
            b = ctx.createGain();
          dry.buffer = ctx.createBuffer(chCount, len, rate);
          for (let c = 0; c < chCount; c++) dry.buffer.copyToChannel(original[c], c);
          a.gain.value = 0;
          b.gain.value = 1;
          dry.connect(a);
          a.connect(fade);
          node.connect(b);
          b.connect(fade);
          node.compareGrid = (on) => {
            node.originalActive = on;
            const t = ctx.currentTime;
            for (const [gain, to] of /** @type {[AudioParam, number][]} */ ([
              [a.gain, on ? 1 : 0],
              [b.gain, on ? 0 : 1]
            ])) {
              if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(t);
              else {
                gain.cancelScheduledValues(t);
                gain.setValueAtTime(gain.value, t);
              }
              gain.linearRampToValueAtTime(to, t + 0.018);
            }
          };
          node.__gridDry = dry;
          dry.start(t0);
        } else node.connect(fade);
        fade.connect(stopFade);
        stopFade.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(ctx) || ctx.destination);
        node.__fade = fade;
        node.__stopFade = stopFade;
        node.__ctx = ctx;
      } else {
        node.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(ctx) || ctx.destination);
      }
      node.onended = () => {
        try {
          node.__fade?.disconnect();
        } catch {}
        try {
          node.__stopFade?.disconnect();
        } catch {}
        onEnded?.(node);
      };
      node.start(t0);
      return node;
    }
    softStopPreviewNode(node) {
      if (!node || node.__stopping) return;
      node.__stopping = true;
      try {
        node.onended = null;
      } catch {}
      const fade = node.__fade,
        stopFade = node.__stopFade,
        ctx = node.__ctx;
      if (
        stopFade &&
        ctx &&
        ctx.state === "running" &&
        typeof stopFade.gain?.setValueAtTime === "function" &&
        typeof stopFade.gain?.linearRampToValueAtTime === "function"
      ) {
        try {
          const t0 = ctx.currentTime + 0.008;
          stopFade.gain.setValueAtTime(1, t0);
          stopFade.gain.linearRampToValueAtTime(0, t0 + 0.012);
          node.stop(t0 + 0.018);
          try {
            node.__gridDry?.stop(t0 + 0.018);
          } catch {}
          root.setTimeout(() => {
            try {
              node.disconnect();
            } catch {}
            try {
              node.__gridDry?.disconnect();
            } catch {}
            try {
              fade?.disconnect();
            } catch {}
            try {
              stopFade.disconnect();
            } catch {}
          }, 80);
          return;
        } catch {}
      }
      try {
        node.stop();
      } catch {}
      try {
        node.__gridDry?.stop();
      } catch {}
      try {
        node.disconnect();
      } catch {}
      try {
        node.__gridDry?.disconnect();
      } catch {}
      try {
        fade?.disconnect();
      } catch {}
      try {
        stopFade?.disconnect();
      } catch {}
    }
    /** Spawns a Blob Worker preloaded with canonical __XenFFT + SpectralPaintCore via __XenWorker.spawn */
    spawnCoreWorker(/** @type {string} */ body) {
      const fftSrc =
        typeof root.__XenFFT?.workerSource === "function"
          ? root.__XenFFT.workerSource() + "\n"
          : "";
      const src =
        "'use strict';" + fftSrc + "const P=(" + root.__XenSpectralPaintCoreSource + ")();" + body;
      if (root.__XenWorker?.spawn) return root.__XenWorker.spawn(src);
      const url = URL.createObjectURL(new Blob([src], { type: "application/javascript" }));
      const worker = new Worker(url);
      return {
        worker,
        dispose: () => {
          try {
            worker.terminate();
          } catch {}
          try {
            URL.revokeObjectURL(url);
          } catch {}
        }
      };
    }
    syncGridPreviewUI() {
      const btn = this.ed.gridPreviewButton;
      if (!btn) return;
      const playing = !!this.gridPreviewNode;
      if (this.gridCompareBtn) {
        this.gridCompareBtn.disabled = !this.gridPreviewNode?.compareGrid;
        this.gridCompareBtn.setAttribute(
          "aria-pressed",
          String(!!this.gridPreviewNode?.originalActive)
        );
      }
      btn.textContent = playing ? "■ Stop" : "▶ Preview";
      btn.setAttribute("aria-pressed", String(playing));
    }
    stopGridPreview(abortJob = true) {
      this.gridPreviewToken = (this.gridPreviewToken || 0) + 1;
      if (abortJob && this.gridJob) {
        try {
          this.gridJob.abort();
        } catch {}
      }
      if (this.gridPreviewNode) {
        const nd = this.gridPreviewNode;
        this.gridPreviewNode = null;
        this.softStopPreviewNode(nd);
      }
      this.syncGridPreviewUI();
    }
    gridCacheKey(
      /** @type {Xen.WaveDocument} */ doc,
      /** @type {number} */ a,
      /** @type {number} */ b,
      grid,
      /** @type {number} */ strength,
      mapMode,
      /** @type {number} */ spread,
      /** @type {boolean} */ addVoice,
      /** @type {string} */ rootSource,
      contour,
      material,
      /** @type {number} */ xenTimbre,
      /** @type {boolean | undefined} */ formantLock
    ) {
      return [
        doc.id,
        doc.revision,
        doc.frames,
        doc.sampleRate,
        a,
        b,
        grid.tuningLabel,
        grid.modeLabel,
        grid.period,
        grid.rootHz,
        grid.allowed.join(","),
        Math.round(strength * 1000),
        mapMode,
        spread,
        addVoice ? 1 : 0,
        rootSource,
        contour,
        material,
        Math.round((xenTimbre || 0) * 100),
        formantLock === true ? "f1" : formantLock === false ? "f0" : "fa",
        this.engine
      ].join("|");
    }
    async computeLiveGrid(/** @type {HTMLElement} */ out, /** @type {number} */ strength, opts, /** @type {AbortController} */ abort, /** @type {boolean} */ forPreview) {
      const ed = this.ed,
        doc = ed.doc,
        show = (/** @type {string} */ t) => {
          if (out) {
            out.classList.remove("xwe-hidden");
            out.textContent = t;
          }
          ed.setStatus(t.split("\n")[0]);
        };
      const grid = root.__XenLiveGrid?.snapshot?.();
      if (!grid) {
        show("No Live Room grid yet: open the Live Room once and choose a tuning / mode there.");
        return null;
      }
      if (!grid.allowed.length) {
        show(
          `The Live Room grid (${grid.tuningLabel} · ${grid.modeLabel}) has every step muted — nothing to snap to.`
        );
        return null;
      }
      const sr = doc.sampleRate,
        { a, b, note } = this.gridRange(),
        minimum = Math.max(4096, Math.round(sr * 0.16));
      if (b - a < minimum) {
        show(
          "Select at least " +
            Math.ceil((minimum * 1000) / sr) +
            " ms of pitched audio. A caret selects the current part or file."
        );
        return null;
      }
      const contour = ["locked", "steady"].includes(opts.contour) ? opts.contour : "natural";
      const material = ["mix", "voice"].includes(opts.material) ? opts.material : "full";
      const mapMode = ["degree", "morph", "lattice"].includes(opts.mapMode) ? opts.mapMode : "snap";
      const spread = Math.round(clamp(Number(opts.spread) || 0, -2, 2)),
        addVoice = !!opts.addVoice,
        rootSource = opts.rootSource === "live" ? "live" : "song";
      const xenTimbre = clamp(Number(opts.xenTimbre) || 0, 0, 1);
      const formantLock =
        opts.formantLock === true ? true : opts.formantLock === false ? false : undefined;
      const key = this.gridCacheKey(
        doc,
        a,
        b,
        grid,
        strength,
        mapMode,
        spread,
        addVoice,
        rootSource,
        contour,
        material,
        xenTimbre,
        formantLock
      );
      if (this.gridCache && this.gridCache.key === key && sameAudioDoc(this.gridCache.doc, doc)) {
        this.gridMapView?.update(this.gridCache);
        return { ...this.gridCache, cached: true };
      }
      this.gridMapView?.update(null);
      const core = P(),
        C = Math.min(2, doc.channels.length);
      const pad = sr >= 80000 ? 8192 : 4096;
      const e0 = Math.max(0, a - pad),
        e1 = Math.min(doc.frames, b + pad);
      const excerpt = {
        start: e0,
        channels: doc.channels.slice(0, C).map((ch) => ch.slice(e0, e1))
      };
      let rootHz = 0,
        rootName = "",
        rootConf = 1,
        sourceDegrees = null,
        sourcePeriod = 1200,
        rootDesc = "";
      if (rootSource === "live" && grid.rootHz > 0) {
        rootHz = grid.rootHz;
        rootDesc = `Live Room root ${rootHz.toFixed(2)} Hz`;
      } else {
        show(
          `${note ? note + "\n" : ""}Analysing harmony & root of ${(a / sr).toFixed(2)}–${(b / sr).toFixed(2)} s …`
        );
        const wa = root.__XenLazyLoader?.loadChunk?.("wave-analysis");
        const picked =
          ed.channel === "all" || doc.channels.length < 2
            ? doc.channels
            : [doc.channels[ed.channel === "R" ? 1 : 0]];
        const selSec = (b - a) / sr;
        let res = null;
        if (wa && selSec >= 4) {
          const bb = Math.min(b, a + Math.round(wa.MAX_SEC * sr)),
            mono = new Float32Array(bb - a);
          for (const ch of picked)
            for (let i = 0; i < mono.length; i++) mono[i] += ch[a + i] / picked.length;
          try {
            res = await wa.run(mono, sr, {
              signal: abort.signal,
              onProgress: (f) =>
                show(`${note ? note + "\n" : ""}Analysing the root … ${Math.round(f * 100)} %`)
            });
          } catch (e) {
            if (e?.name === "AbortError") throw e;
            res = null;
          }
        }
        if (!sameAudioDoc(ed.doc, doc))
          throw new DOMException("The audio changed during the analysis.", "AbortError");
        const rt = res?.tonal && !res.tonal.none ? res.tonal.root : null;
        if (rt?.hz > 0) {
          rootHz = rt.hz;
          rootName = rt.name || "";
          rootConf = rt.confidence || 0;
          const pSrc =
            res.tonal.period > 0
              ? res.tonal.period
              : res.tonal.tuning?.[0]?.id === "13ED3"
                ? 1901.955
                : 1200;
          sourcePeriod = pSrc;
          if (res.tonal.degrees?.length >= 2 && res.tonal.degreeCount > 0) {
            sourceDegrees = res.tonal.degrees.map((d) => (d * pSrc) / res.tonal.degreeCount);
          }
          rootDesc = `song root ${rootName ? rootName + " " : ""}${rootHz.toFixed(2)} Hz (confidence ${Math.round(rootConf * 100)} %)`;
        } else {
          const qAn = core.analyze(excerpt, sr, a, Math.min(b, a + sr * 20)),
            qEst = core.quickTonalEstimate?.(qAn, grid.period || 1200);
          if (qEst?.rootHz > 0) {
            rootHz = qEst.rootHz;
            rootConf = qEst.confidence || 0;
            sourceDegrees = qEst.degrees?.length >= 2 ? qEst.degrees : null;
            rootDesc = `quick song root ${rootHz.toFixed(2)} Hz`;
          }
        }
        if (!(rootHz > 0)) {
          show(
            "No clear root found in this range (no steady pitch lines). Try switching Root to “Live Room root”."
          );
          return null;
        }
      }
      const g = { rootHz, period: grid.period, allowed: grid.allowed, sourceDegrees, sourcePeriod };
      const mapLabel =
        mapMode === "degree"
          ? "Mode map"
          : mapMode === "morph"
            ? "Period morph"
            : mapMode === "lattice"
              ? "Spectral lattice"
              : "Nearest step";
      const extraTags = [
        mapLabel,
        xenTimbre > 0 ? `Xen overtones ${Math.round(xenTimbre * 100)}%` : "",
        spread ? `Spread ${spread > 0 ? "+" : ""}${spread}` : "",
        addVoice ? "+ 4th voice" : "",
        contour,
        material,
        formantLock === true ? "formant-lock" : formantLock === false ? "no-formant" : ""
      ]
        .filter(Boolean)
        .join(" · ");
      const head = `Live Room grid ${grid.tuningLabel} · ${grid.modeLabel} (${grid.allowed.length}/${grid.steps.length} steps open${grid.bypassed ? "; bypassed in Live Room, pattern still used" : ""}) · ${extraTags} on ${rootDesc}`;
      show(
        `${note ? note + "\n" : ""}${head}\n${forPreview ? "Rendering preview" : "Retuning"} … 0 %`
      );
      const result = await this.runGridWorker(
        {
          excerpt,
          sr,
          a,
          b,
          grid: g,
          strength,
          mapMode,
          spread,
          addVoice,
          contour,
          material,
          xenTimbre,
          formantLock,
          engine: this.engine
        },
        abort.signal,
        (f) =>
          show(
            `${note ? note + "\n" : ""}${head}\n${forPreview ? "Rendering preview" : "Retuning"} … ${Math.round(f * 100)} %`
          )
      );
      if (abort.signal.aborted || !sameAudioDoc(ed.doc, doc))
        throw new DOMException("The audio changed during the transform.", "AbortError");
      const gainInfo =
        result.stats.gain < 1
          ? " · level " + (20 * Math.log10(result.stats.gain)).toFixed(1) + " dB"
          : "";
      const pack = { key, doc, a, b, C, sr, note, head: head + gainInfo, result, strength };
      this.gridCache = pack;
      this.gridMapView?.update(pack);
      return { ...pack, cached: false };
    }
    async previewLiveGrid(/** @type {HTMLElement} */ out, strength = 1, opts = {}) {
      const ed = this.ed,
        show = (/** @type {string} */ t) => {
          if (out) {
            out.classList.remove("xwe-hidden");
            out.textContent = t;
          }
          ed.setStatus(t.split("\n")[0]);
        };
      if (this.gridPreviewNode) {
        this.stopGridPreview();
        return;
      }
      if (!ed.doc?.frames) return;
      if (this.gridJob) {
        this.gridJob.abort();
        return;
      }
      const doc = ed.doc,
        abort = new AbortController(),
        gTok = (this.gridPreviewToken = (this.gridPreviewToken || 0) + 1);
      /** @type {AbortController | null} */ this.gridJob = abort;
      /** @type {Xen.WaveDocument} */ this.gridDoc = doc;
      const pBtn = ed.gridPreviewButton;
      if (pBtn) {
        pBtn.textContent = "Cancel";
        pBtn.setAttribute("aria-pressed", "true");
      }
      try {
        const pack = await this.computeLiveGrid(out, strength, opts, abort, true);
        if (!pack || abort.signal.aborted || this.gridPreviewToken !== gTok || ed.overlay === null)
          return;
        ed.stopAudio?.({ keepGridPreview: true, keepContext: true });
        ed.options.stopSourcePreview?.();
        this.stopDonorPreview();
        const chs = pack.result.channels,
          len = chs[0].length;
        const node = await this.playPreviewBuffer(
          chs,
          pack.sr,
          (n) => {
            if (this.gridPreviewNode === n) {
              this.gridPreviewNode = null;
              this.syncGridPreviewUI();
            }
          },
          this.gridCompareBtn
            ? doc.channels.slice(0, pack.C).map((ch) => ch.subarray(pack.a, pack.b))
            : null
        );
        if (!node) {
          show("Audio playback is unavailable in this browser.");
          return;
        }
        if (abort.signal.aborted || this.gridPreviewToken !== gTok || ed.overlay === null) {
          this.softStopPreviewNode(node);
          return;
        }
        this.gridPreviewNode = node;
        this.syncGridPreviewUI();
        const st = pack.result.stats,
          addTxt = st.addedVoices
            ? `, +${st.addedVoices} tetrad voice${st.addedVoices > 1 ? "s" : ""}`
            : "",
          xenTxt = st.xenMoved ? ", xen overtones" : "";
        show(
          `${pack.note ? pack.note + "\n" : ""}${pack.head}\nPreviewing ${(len / pack.sr).toFixed(2)} s (${st.moved}/${st.notes} notes moved, mean ${st.meanAbs.toFixed(1)} ct${addTxt}${xenTxt}) — click Apply Live Room Grid to commit instantly.`
        );
      } catch (err) {
        show(
          err?.name === "AbortError"
            ? "Live Room Grid preview canceled."
            : "Live Room Grid preview failed: " + (err?.message || err)
        );
      } finally {
        if (this.gridJob === abort) this.gridJob = null;
        this.syncGridPreviewUI();
      }
    }
    async applyLiveGrid(/** @type {HTMLElement} */ out, strength = 1, opts = {}) {
      const ed = this.ed,
        show = (/** @type {string} */ t) => {
          if (out) {
            out.classList.remove("xwe-hidden");
            out.textContent = t;
          }
          ed.setStatus(t.split("\n")[0]);
        };
      this.stopGridPreview();
      if (!ed.doc?.frames) return;
      if (this.gridJob) {
        this.gridJob.abort();
        return;
      }
      if (this.dirty) {
        show("Applying open spectral strokes before Live Room Grid …");
        const ok = await this.apply();
        if (!ok || this.dirty) {
          show("Open spectral strokes could not be applied before Live Room Grid.");
          return;
        }
      }
      const doc = ed.doc;
      if (!doc?.frames) return;
      const abort = new AbortController();
      this.gridJob = abort;
      this.gridDoc = doc;
      const /** @type {HTMLElement} */ btn = ed.gridApplyButton,
        lab = btn?.querySelector(".xwe-chromatic-label"),
        label = lab?.textContent;
      if (lab) lab.textContent = "Cancel";
      try {
        const pack = await this.computeLiveGrid(out, strength, opts, abort, false);
        if (!pack) return;
        /* One undoable edit; purple mask and offline FX chain stay intact */
        const { a, b, C, sr, note, head, result } = pack;
        if (!result.stats.moved && !result.stats.addedVoices && !result.stats.xenMoved) {
          show(
            result.stats.notes
              ? "Detected notes already match the grid."
              : "No sustained pitches detected in this range."
          );
          return;
        }
        const channels = doc.channels.map((orig, c) => {
          if (c >= C) return orig;
          const o = orig.slice();
          o.set(result.channels[c], a);
          return o;
        });
        const edited = /** @type {NonNullable<typeof root.__XenWaveCoreW01>} */ (root.__XenWaveCoreW01).commitRender(
          doc,
          {
            documentId: doc.id,
            revision: doc.revision,
            channels,
            sampleRate: sr,
            selection: { ...doc.selection }
          },
          { label: "Live Room grid" }
        );
        this.gridCache = null;
        const st = result.stats,
          addTxt = st.addedVoices
            ? `, +${st.addedVoices} tetrad voice${st.addedVoices > 1 ? "s" : ""}`
            : "",
          xenTxt = st.xenMoved ? ", xen overtones" : "";
        await ed.publish(
          edited,
          `Live Room grid applied: ${st.moved} of ${st.notes} notes moved (mean ${st.meanAbs.toFixed(1)} ct${addTxt}${xenTxt})`,
          { preserveChain: true, dirtyRange: { start: a, end: b } }
        );
        ed.refreshGridStatus?.();
        show(
          `${note ? note + "\n" : ""}${head}\n${st.moved} of ${st.notes} notes moved onto the grid (mean ${st.meanAbs.toFixed(1)} ct, strength ${Math.round(strength * 100)} %${addTxt}${xenTxt}). Undo takes it back.`
        );
      } catch (err) {
        show(
          err?.name === "AbortError"
            ? "Apply Live Room Grid canceled."
            : "Apply Live Room Grid failed: " + (err?.message || err)
        );
      } finally {
        if (this.gridJob === abort) this.gridJob = null;
        if (lab) lab.textContent = /** @type {string | null} */ (label);
      }
    }
    runGridWorker(msg, /** @type {AbortSignal} */ signal, onProgress) {
      return new Promise((resolve, reject) => {
        const body =
          "self.onmessage=function(e){const d=e.data;try{const r=P.retuneRange(d.excerpt,d.sr,d.a,d.b,d.grid,{strength:d.strength,mapMode:d.mapMode,spread:d.spread,addVoice:d.addVoice,contour:d.contour,material:d.material,xenTimbre:d.xenTimbre,formantLock:d.formantLock,engine:d.engine,onProgress:function(p){self.postMessage({progress:p})}});self.postMessage({done:true,channels:r.channels,stats:r.stats},r.channels.map(function(c){return c.buffer}))}catch(err){self.postMessage({error:String(err&&err.message||err)})}};";
        const local = () => {
          try {
            const r = P().retuneRange(msg.excerpt, msg.sr, msg.a, msg.b, msg.grid, {
              strength: msg.strength,
              mapMode: msg.mapMode,
              spread: msg.spread,
              addVoice: msg.addVoice,
              contour: msg.contour,
              material: msg.material,
              xenTimbre: msg.xenTimbre,
              formantLock: msg.formantLock,
              engine: msg.engine,
              onProgress
            });
            resolve(r);
          } catch (e) {
            reject(e);
          }
        };
        let handle;
        try {
          handle = this.spawnCoreWorker(body);
        } catch {
          return root.setTimeout(local, 0);
        }
        const w = handle.worker,
          done = () => handle.dispose();
        w.onmessage = (e) => {
          const d = e.data;
          if (d.progress != null) onProgress?.(d.progress);
          else if (d.done) {
            done();
            resolve(d);
          } else if (d.error) {
            done();
            reject(new Error(d.error));
          }
        };
        w.onerror = (e) => {
          done();
          reject(new Error(e.message || "worker failed"));
        };
        signal?.addEventListener(
          "abort",
          () => {
            done();
            reject(new DOMException("canceled", "AbortError"));
          },
          { once: true }
        );
        w.postMessage(
          msg,
          msg.excerpt.channels.map((c) => c.buffer)
        );
      });
    }
