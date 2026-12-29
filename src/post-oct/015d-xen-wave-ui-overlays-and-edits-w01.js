/*
 * Wave Editor UI (Part 2/4) — Canvas Geometry, Meter/Selection Overlays, Update/Dispose, Edit Pipeline & Menus
 * Sequential class-body slice inside `js-015d-xen-chunk-wave-editor-ui` (`source-manifest.json`).
 * Zone: WARM (canvas hit-testing & overlay rendering) + COLD (document publish, edit jobs & menus).
 */
    /** @param {HTMLElement} canvas */
    cachedCanvasRect(canvas) {
      if (!canvas) return null;
      if (typeof globalThis.__xenGetCachedRect === "function")
        return globalThis.__xenGetCachedRect(canvas);
      const now = performance.now(),
        cache = this._rectCache || (this._rectCache = new WeakMap()),
        hit = cache.get(canvas);
      if (hit && hit.rect && hit.rect.width > 0 && hit.rect.height > 0 && now - hit.at < 200)
        return hit.rect;
      const rect = canvas.getBoundingClientRect();
      cache.set(canvas, { rect, at: now });
      return rect;
    }
    // The visible L/R letters painted by drawStereo are the sole channel controls.
    // Never create a duplicate toolbar control, square badge, or a second pointer overlay.
    waveformChannelHit(/** @type {Xen.MouseInput} */ event) {
      if (!this.overlay || this.doc.channels.length !== 2 || this.paint?._spaceHeld) return null;
      const canvas = event.currentTarget,
        rect = this.cachedCanvasRect(canvas);
      if (!rect || !rect.width || !rect.height) return null;
      const x = event.clientX - rect.left,
        y = event.clientY - rect.top,
        half = rect.height / 2,
        band = Math.min(25, Math.max(12, half - 1));
      const ch = y < band ? "L" : y >= half && y < half + band ? "R" : null;
      if (x < 18 || x > 48 || !ch) return null;
      // The blue viewport's left/right resize handles ALWAYS win over channel labels.
      if (canvas === this.options.overviewCanvas) {
        const view = this.doc.viewport,
          scale = rect.width / Math.max(1, this.doc.frames);
        if ([view.start, view.end].some((frame) => Math.abs(x - frame * scale) < 12)) return null;
      } else {
        const view = this.doc.viewport,
          span = Math.max(1, view.end - view.start);
        if (
          [this.doc.selection.start, this.doc.selection.end].some(
            (frame) => Math.abs(x - ((frame - view.start) / span) * rect.width) < 10
          )
        )
          return null;
      }
      return ch;
    }
    handleChannelPointerDown(event) {
      if (event.button !== 0) return;
      if (this.activeWorkspace === "scratch") {
        this._justLeftScratch = true;
        this.changeWorkspace("project");
      }
      const ch = this.waveformChannelHit(event);
      if (!ch) return;
      this._justLeftScratch = false;
      event.preventDefault();
      event.stopImmediatePropagation();
      event.stopPropagation();
      this.setChannel(ch);
    }
    applySavedDetailHeight(redraw = false) {
      const h = viewPrefs.detailHeight,
        canvas = this.options?.detailCanvas;
      if (!canvas || !(h >= 124 && h <= 900)) return;
      const pxCss = Math.round(clamp(h, 124, 900));
      if (canvas.style.height !== pxCss + "px") canvas.style.height = pxCss + "px";
      const syncBitmap = () => {
        if (!canvas.isConnected) return;
        const r = canvas.getBoundingClientRect();
        if (!(r.width > 10)) return;
        const pixels = Math.max(124, Math.round((pxCss * canvas.width) / Math.max(1, r.width)));
        if (canvas.height !== pixels) {
          canvas.height = pixels;
          this.options.onViewChange?.();
          this.paint?.requestDraw?.();
        } else if (redraw) {
          this.options.onViewChange?.();
          this.paint?.requestDraw?.();
        }
      };
      syncBitmap();
      if (!(canvas.getBoundingClientRect().width > 10)) root.requestAnimationFrame(syncBitmap);
    }
    attachLoopMaskResize() {
      const canvas = this.options.detailCanvas;
      canvas.dataset.xweWorkspaceResize = "true";
      this.applySavedDetailHeight(false);
      /** @type {(e: any) => void} */ this.detailResizeMove = (e) => {
        const g = this.paint?._ovGeo,
          now = performance.now();
        let r = g && g.canvas === canvas && g.rect?.width && now - g.at < 15000 ? g.rect : null;
        if (!r) {
          const c = this._detailRectCache;
          if (c && now - c.at < 1000) r = c.rect;
          else {
            r = canvas.getBoundingClientRect();
            this._detailRectCache = { at: now, rect: r };
          }
        }
        const near = String(
          !this.paint?._spaceHeld && e.clientY >= r.bottom - 11 && e.clientY <= r.bottom + 3
        );
        if (canvas.dataset.xweWorkspaceEdge !== near) {
          canvas.dataset.xweWorkspaceEdge = near;
          this.paint?.syncMorphStarCursor?.();
          if (this.paint?.updateCursorImmediate) this.paint.updateCursorImmediate();
          else this.paint?.requestDraw?.();
        }
      };
      /** @type {(e: any) => void} */ this.detailResizeDown = (/** @type {Xen.PointerInput} */ e) => {
        if (e.button !== 0 || this.paint?._spaceHeld) return;
        const r = canvas.getBoundingClientRect();
        if (e.clientY < r.bottom - 11 || e.clientY > r.bottom + 3) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const initial = canvas.getBoundingClientRect().height,
          top = e.clientY,
          id = e.pointerId;
        let scheduled = 0,
          pending = Math.round(initial);
        const queueHeight = (y) => {
          pending = Math.round(clamp(initial + (y - top), 124, 900));
          if (scheduled) return;
          scheduled = root.requestAnimationFrame(() => {
            scheduled = 0;
            canvas.style.height = pending + "px";
          });
        };
        const finish = (y) => {
          if (scheduled) {
            root.cancelAnimationFrame(scheduled);
            scheduled = 0;
          }
          pending = Math.round(clamp(initial + (y - top), 124, 900));
          canvas.style.height = pending + "px";
          this._detailRectCache = null;
          this.loopClockGeo = null;
          if (this.paint) this.paint._ovGeo = null;
          viewPrefs.detailHeight = pending;
          saveViewPrefs();
          // Reallocate the bitmap ONCE at pointer release. Doing this on every
          // pointermove cleared the waveform each time and caused visible flashes.
          const pixels = Math.max(124, Math.round((pending * canvas.width) / Math.max(1, r.width)));
          if (canvas.height !== pixels) canvas.height = pixels;
          this.options.onViewChange?.();
          this.paint?.requestDraw?.();
          for (const other of liveEditors) {
            if (other !== this) other.applySavedDetailHeight(true);
          }
        };
        const move = (/** @type {Xen.PointerInput} */ ev) => {
          if (ev.pointerId === id) queueHeight(ev.clientY);
        };
        const up = (/** @type {Xen.PointerInput} */ ev) => {
          if (ev.pointerId !== id) return;
          finish(ev.clientY);
          clean();
        };
        const cancel = () => {
          if (scheduled) {
            root.cancelAnimationFrame(scheduled);
            scheduled = 0;
          }
          this._detailRectCache = null;
          this.loopClockGeo = null;
          if (this.paint) this.paint._ovGeo = null;
          this.applySavedDetailHeight(true);
          clean();
        };
        const clean = () => {
          root.removeEventListener("pointermove", move, true);
          root.removeEventListener("pointerup", up, true);
          root.removeEventListener("pointercancel", cancel, true);
        };
        root.addEventListener("pointermove", move, true);
        root.addEventListener("pointerup", up, true);
        root.addEventListener("pointercancel", cancel, true);
      };
      canvas.addEventListener("pointermove", this.detailResizeMove, true);
      canvas.addEventListener("pointerdown", this.detailResizeDown, true);
    }
    overviewHeightBounds(canvas = this.options?.overviewCanvas) {
      const r = canvas?.getBoundingClientRect?.();
      const baseW = canvas?.width || 1200;
      const defaultH = r && r.width > 10 ? Math.max(48, Math.round(r.width * (102 / baseW))) : 102;
      const minH = Math.max(24, Math.round(defaultH / 3));
      return { defaultH, minH, maxH: defaultH, rect: r };
    }
    applySavedOverviewHeight(redraw = false) {
      const canvas = this.options?.overviewCanvas;
      if (!canvas) return;
      const sc = viewPrefs.overviewScale;
      const syncBitmap = () => {
        if (!canvas.isConnected) return;
        const { defaultH, minH, maxH, rect: r } = this.overviewHeightBounds(canvas);
        if (!(r && r.width > 10)) return;
        if (sc == null || sc >= 0.995) {
          if (canvas.style.height) canvas.style.height = "";
          if (canvas.height !== 102) {
            canvas.height = 102;
            this.options.onViewChange?.();
          } else if (redraw) this.options.onViewChange?.();
          return;
        }
        const pxCss = Math.round(clamp(defaultH * sc, minH, maxH));
        if (canvas.style.height !== pxCss + "px") canvas.style.height = pxCss + "px";
        const pixels = Math.max(32, Math.round((pxCss * canvas.width) / Math.max(1, r.width)));
        if (canvas.height !== pixels) {
          canvas.height = pixels;
          this.options.onViewChange?.();
        } else if (redraw) this.options.onViewChange?.();
      };
      syncBitmap();
      if (!(canvas.getBoundingClientRect?.().width > 10)) root.requestAnimationFrame?.(syncBitmap);
    }
    attachOverviewResize() {
      const canvas = this.options?.overviewCanvas;
      if (!canvas) return;
      canvas.dataset.xweOverviewResize = "true";
      this.applySavedOverviewHeight(false);
      const edgeZone = (r) => Math.min(10, Math.max(7, Math.round((r.height || 34) * 0.28)));
      const isNearEdge = (e, r) => e.clientY >= r.bottom - edgeZone(r) && e.clientY <= r.bottom + 3;
      /** @type {(e: any) => void} */ this.overviewResizeMove = (e) => {
        const now = performance.now();
        let r =
          this._overviewRectCache && now - this._overviewRectCache.at < 200
            ? this._overviewRectCache.rect
            : null;
        if (!r) {
          r = canvas.getBoundingClientRect();
          this._overviewRectCache = { at: now, rect: r };
        }
        const near = String(isNearEdge(e, r));
        if (canvas.dataset.xweOverviewEdge !== near) canvas.dataset.xweOverviewEdge = near;
      };
      /** @type {(e: any) => void} */ this.overviewResizeDown = (/** @type {Xen.PointerInput} */ e) => {
        if (e.button !== 0) return;
        const r = canvas.getBoundingClientRect();
        if (!isNearEdge(e, r)) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const { defaultH, minH, maxH } = this.overviewHeightBounds(canvas);
        const initial = clamp(r.height, minH, maxH),
          top = e.clientY,
          id = e.pointerId;
        let scheduled = 0,
          pending = Math.round(initial);
        const queueHeight = (y) => {
          pending = Math.round(clamp(initial + (y - top), minH, maxH));
          if (scheduled) return;
          scheduled = root.requestAnimationFrame(() => {
            scheduled = 0;
            canvas.style.height = pending + "px";
          });
        };
        const finish = (y) => {
          if (scheduled) {
            root.cancelAnimationFrame(scheduled);
            scheduled = 0;
          }
          pending = Math.round(clamp(initial + (y - top), minH, maxH));
          this._overviewRectCache = null;
          const scale = clamp(pending / Math.max(1, defaultH), 1 / 3, 1);
          if (scale >= 0.99) {
            viewPrefs.overviewScale = null;
            canvas.style.height = "";
            if (canvas.height !== 102) canvas.height = 102;
          } else {
            viewPrefs.overviewScale = Math.round(scale * 1000) / 1000;
            canvas.style.height = pending + "px";
            const pixels = Math.max(
              32,
              Math.round((pending * canvas.width) / Math.max(1, r.width))
            );
            if (canvas.height !== pixels) canvas.height = pixels;
          }
          saveViewPrefs();
          this.options.onViewChange?.();
          for (const other of liveEditors) {
            if (other !== this) other.applySavedOverviewHeight(true);
          }
        };
        const move = (/** @type {Xen.PointerInput} */ ev) => {
          if (ev.pointerId === id) queueHeight(ev.clientY);
        };
        const up = (/** @type {Xen.PointerInput} */ ev) => {
          if (ev.pointerId !== id) return;
          finish(ev.clientY);
          clean();
        };
        const cancel = () => {
          if (scheduled) {
            root.cancelAnimationFrame(scheduled);
            scheduled = 0;
          }
          this._overviewRectCache = null;
          this.applySavedOverviewHeight(true);
          clean();
        };
        const clean = () => {
          root.removeEventListener("pointermove", move, true);
          root.removeEventListener("pointerup", up, true);
          root.removeEventListener("pointercancel", cancel, true);
        };
        root.addEventListener("pointermove", move, true);
        root.addEventListener("pointerup", up, true);
        root.addEventListener("pointercancel", cancel, true);
      };
      /** @type {(e: any) => void} */ this.overviewResizeDblClick = (/** @type {Xen.FieldInput} */ e) => {
        const r = canvas.getBoundingClientRect();
        if (!isNearEdge(e, r)) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        this._overviewRectCache = null;
        viewPrefs.overviewScale = null;
        saveViewPrefs();
        this.applySavedOverviewHeight(true);
        for (const other of liveEditors) {
          if (other !== this) other.applySavedOverviewHeight(true);
        }
      };
      canvas.addEventListener("pointermove", this.overviewResizeMove, true);
      canvas.addEventListener("pointerdown", this.overviewResizeDown, true);
      canvas.addEventListener("dblclick", this.overviewResizeDblClick, true);
    }
    onWavePointerMove(/** @type {Xen.MouseInput} */ event) {
      const canvas = event.currentTarget;
      if (canvas === this.options.detailCanvas && this.paint?.painting?.()) {
        if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
        if (this.hoverChannelLabel?.canvas === canvas) {
          this.hoverChannelLabel = null;
          this.options.onViewChange?.();
        }
        return;
      }
      const ch = this.waveformChannelHit(event);
      const old = this.hoverChannelLabel;
      if (ch) {
        if (canvas.dataset.xweHoverHit !== "channel") canvas.dataset.xweHoverHit = "channel";
        if (!old || old.canvas !== canvas || old.channel !== ch) {
          this.hoverChannelLabel = { canvas, channel: ch };
          this.options.onViewChange?.();
        }
        return;
      }
      if (old?.canvas === canvas) {
        this.hoverChannelLabel = null;
        this.options.onViewChange?.();
      }
      if (canvas !== this.options.detailCanvas || !this.overlay) {
        if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
        return;
      }
      const region = this.selectionPointerRegion(event);
      if (region === "move" || region === "resize-left" || region === "resize-right") {
        if (canvas.dataset.xweHoverHit !== region) canvas.dataset.xweHoverHit = region;
      } else if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
    }
    onWavePointerLeave(/** @type {Xen.FieldInput} */ event) {
      const canvas = event.currentTarget;
      if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
      if (canvas === this.options.detailCanvas && canvas.dataset.xweWorkspaceEdge === "true") {
        canvas.dataset.xweWorkspaceEdge = "false";
        this.paint?.syncMorphStarCursor?.();
        if (this.paint?.updateCursorImmediate) this.paint.updateCursorImmediate();
        else this.paint?.requestDraw?.();
      }
      if (canvas === this.options.overviewCanvas && canvas.dataset.xweOverviewEdge === "true") {
        canvas.dataset.xweOverviewEdge = "false";
      }
      if (this.hoverChannelLabel?.canvas === canvas) {
        this.hoverChannelLabel = null;
        this.options.onViewChange?.();
      }
    }
    bindMeterCanvas(canvas) {
      if (!this.meterPointerDown) return;
      const next = canvas || null;
      if (this.meterCanvas === next) return;
      if (this.meterCanvas) {
        this.meterCanvas.removeEventListener("pointermove", this.meterPointerMove, true);
        this.meterCanvas.removeEventListener("pointerleave", this.meterPointerLeave, true);
        this.meterCanvas.removeEventListener("pointerdown", this.meterPointerDown, true);
        this.meterCanvas.removeEventListener("dblclick", this.meterDoubleClick, true);
        delete this.meterCanvas.dataset.xweHoverHit;
        delete this.meterCanvas.dataset.xweSuppressClick;
      }
      this.meterCanvas = next;
      if (next) {
        next.addEventListener("pointermove", this.meterPointerMove, true);
        next.addEventListener("pointerleave", this.meterPointerLeave, true);
        next.addEventListener("pointerdown", this.meterPointerDown, true);
        next.addEventListener("dblclick", this.meterDoubleClick, true);
      }
    }
    meterPointerRegion(/** @type {Xen.PointerInput} */ event) {
      const canvas = this.meterCanvas;
      if (!canvas || !this.overlay || !this.doc || this.activeWorkspace !== "project") return null;
      const selection = this.doc.selection,
        view = this.doc.viewport;
      if (!view || selection.end <= selection.start) return null;
      const rect = this.cachedCanvasRect(canvas);
      if (!rect || !rect.width || !rect.height) return null;
      const span = Math.max(1, view.end - view.start);
      const rawLeft = ((selection.start - view.start) / span) * rect.width;
      const rawRight = ((selection.end - view.start) / span) * rect.width;
      if (rawRight < 0 || rawLeft > rect.width) return null;
      const left = clamp(rawLeft, 0, rect.width),
        right = clamp(rawRight, 0, rect.width);
      const x = event.clientX - rect.left;
      const w = Math.max(0, right - left);
      const edge = Math.min(11, Math.max(6, w * 0.18));
      const dl = Math.abs(x - left),
        dr = Math.abs(x - right);
      if (x >= left - 4 && x <= left + edge && (dl <= dr || x < left)) return "resize-left";
      if (x >= right - edge && x <= right + 4) return "resize-right";
      if (x >= left - 2 && x <= right + 2) return "move";
      return null;
    }
    onMeterPointerMove(event) {
      const canvas = this.meterCanvas;
      if (!canvas) return;
      const region = this.meterPointerRegion(event);
      if (region) {
        if (canvas.dataset.xweHoverHit !== region) canvas.dataset.xweHoverHit = region;
      } else if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
    }
    onMeterPointerLeave() {
      if (this.meterCanvas) delete this.meterCanvas.dataset.xweHoverHit;
    }
    selectionPointerRegion(
      /** @type {Xen.ClientPoint} */ event,
      canvas = this.options.detailCanvas,
      doc = this.doc,
      mask = this.maskVertical,
      view = doc?.viewport
    ) {
      if (!this.overlay || !doc) return "select";
      const rect = this.cachedCanvasRect(canvas);
      if (!rect || !rect.width || !rect.height) return "select";
      const selection = doc.selection;
      if (selection.end <= selection.start) return "select";
      const y = event.clientY - rect.top,
        x = event.clientX - rect.left;
      const vertical = mask || { top: 0, bottom: 1 };
      const laneTop = rect.height * vertical.top,
        laneBottom = rect.height * vertical.bottom;
      const span = Math.max(1, view.end - view.start);
      const rawLeft = ((selection.start - view.start) / span) * rect.width,
        rawRight = ((selection.end - view.start) / span) * rect.width;
      if (rawRight < 0 || rawLeft > rect.width) return "select";
      /* GRAB-EDGE-01: a grabbed edge always resizes, never starts a new mask.
     - The mask is clipped to the view as it is drawn: a mask larger than the view has its edges at the view border (as in the import view).
     - The edges hold over the full height (an L- or R-only mask is also grabbed beside its lane).
     - Narrow mask: the NEAREST edge wins (before, the left one always did). */
      /* SAME-MASK-01: on the loop-mask canvas the import view's own hit test decides (host option maskHit = hA), so an edge grab is the same in both views */
      const hostHit =
        canvas === this.options.detailCanvas &&
        doc === this.doc &&
        typeof this.options.maskHit === "function";
      if (hostHit && y >= 0 && y <= rect.height) {
        const r = doc.sampleRate,
          vs = { startSec: view.start / r, durationSec: span / r },
          hit = /** @type {Required<import('../ts/wave/editorAndPaint').WaveEditorOptions>} */ (this.options).maskHit(
            (view.start + clamp(x / rect.width, 0, 1) * span) / r,
            { startSec: selection.start / r, durationSec: (selection.end - selection.start) / r },
            vs,
            vs.durationSec / Math.max(1, rect.width)
          );
        if (hit === "resize-start") return "resize-left";
        if (hit === "resize-end") return "resize-right";
      }
      const left = clamp(rawLeft, 0, rect.width),
        right = clamp(rawRight, 0, rect.width),
        tol = 9,
        dl = Math.abs(x - left),
        dr = Math.abs(x - right);
      if (!hostHit && Math.min(dl, dr) <= tol && y >= 0 && y <= rect.height)
        return dr < dl || (dr === dl && x >= right) ? "resize-right" : "resize-left";
      if (y < laneTop || y > laneBottom) return "select";
      if (
        x > left &&
        x < right &&
        Math.abs(y - laneTop) <= Math.max(5, Math.min(8, rect.height * 0.07))
      )
        return "move";
      // W17: no bottom edge on the purple mask; resize belongs to the entire
      // Loop Mask waveform's outer lower border (separate workflow).
      return "select";
    }
    drawEditOverlay(/** @type {CanvasRenderingContext2D} */ ctx, view, w, h) {
      const isDetail = ctx.canvas === this.options.detailCanvas;
      if (isDetail && view?.durationSec)
        this.lastDetailView = {
          startSec: view.startSec,
          durationSec: view.durationSec
        }; /* GOLDEN-FX-01: geometry of the painted waveform */
      if (!this.overlay || !this.doc || !view?.durationSec) {
        if (isDetail) this.hideGoldenInsertEdge();
        return;
      }
      if (this.activeWorkspace === "scratch") {
        if (isDetail) this.hideGoldenInsertEdge();
        return;
      }
      if (this.doc.markers?.length) {
        ctx.save();
        ctx.fillStyle = "rgba(107,241,210,.95)";
        ctx.strokeStyle = "#6bf1d2";
        ctx.lineWidth = 1.5;
        const visibleStart = view.startSec,
          visibleEnd = view.startSec + view.durationSec;
        for (const frame of this.doc.markers) {
          const sec = frame / this.doc.sampleRate;
          if (sec < visibleStart || sec > visibleEnd) continue;
          const mx = Math.round(((sec - visibleStart) / view.durationSec) * w) + 0.5;
          ctx.beginPath();
          ctx.moveTo(mx - 5, 0.5);
          ctx.lineTo(mx + 5, 0.5);
          ctx.lineTo(mx, 9);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(mx, 9);
          ctx.lineTo(mx, 16);
          ctx.stroke();
        }
        ctx.restore();
      }
      const a = this.doc.selection.start / this.doc.sampleRate,
        b = this.doc.selection.end / this.doc.sampleRate;
      if (b < view.startSec || a > view.startSec + view.durationSec) {
        if (isDetail) this.hideGoldenInsertEdge();
        return;
      }
      const x = clamp(((a - view.startSec) / view.durationSec) * w, 0, w),
        end = clamp(((b - view.startSec) / view.durationSec) * w, 0, w);
      const stereo = this.doc.channels.length === 2;
      const vertical = this.maskVertical || { top: 0, bottom: 1 };
      const y = h * vertical.top,
        laneH = h * (vertical.bottom - vertical.top);
      ctx.save();
      ctx.lineWidth = 1;
      if (a === b) {
        if (isDetail) this.hideGoldenInsertEdge();
        ctx.lineWidth = 1.35;
        ctx.strokeStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, y);
        ctx.lineTo(Math.round(x) + 0.5, y + laneH);
        ctx.stroke();
      } else {
        ctx.fillStyle =
          viewPrefs.mode === "spectral" ? "rgba(168,85,247,.20)" : "rgba(168,85,247,.16)";
        ctx.fillRect(x, y, end - x, laneH);
        if (this.goldenMoveArmed) {
          // The actual edited PCM is unchanged during drag; draw a light ghost
          // from source samples, sampled at a bounded per-pixel cost.
          const ghost = this.goldenGesture;
          if (ghost && this.selectionGestureActive) {
            const frames = ghost.sourceEnd - ghost.sourceStart;
            const columns = Math.min(1200, Math.max(1, Math.round(end - x)));
            const idx = (v) =>
              v === "all" ? ghost.channels.map((_, i) => i) : [v === "R" ? 1 : 0];
            const from = idx(ghost.src || this.channel),
              to = idx(ghost.dest || this.channel);
            const stereoLanes = ghost.channels.length === 2 && to.length === 2;
            if (viewPrefs.mode === "spectral") {
              /* WAVE-SPEC-02: in the Spectrum view the dragged ghost is the SPECTRUM of the source (slice of the picture taken at drag start), never a waveform */
              const snap = this.goldenSnapshot,
                sv = this.goldenSnapshotView;
              if (snap && sv?.durationSec > 0) {
                const sr = this.doc.sampleRate,
                  sw = snap.width,
                  sh = snap.height,
                  sx = ((ghost.sourceStart / sr - /** @type {NonNullable<typeof sv>} */ (sv).startSec) / /** @type {NonNullable<typeof sv>} */ (sv).durationSec) * sw,
                  sW = (frames / sr / /** @type {NonNullable<typeof sv>} */ (sv).durationSec) * sw;
                const stereoSrc = ghost.channels.length === 2;
                ctx.save();
                ctx.globalAlpha = 0.9;
                for (let k = 0; k < to.length; k++) {
                  const c = from.length === to.length ? from[k] : from[0],
                    srcY = stereoSrc ? (c * sh) / 2 : 0,
                    srcH = stereoSrc ? sh / 2 : sh;
                  const dY = stereoLanes ? y + (k * laneH) / 2 : y,
                    dH = stereoLanes ? laneH / 2 : laneH;
                  const cx0 = Math.max(0, sx),
                    cx1 = Math.min(sw, sx + sW);
                  if (cx1 - cx0 < 1 || sW <= 0) continue;
                  ctx.drawImage(
                    snap,
                    cx0,
                    srcY,
                    cx1 - cx0,
                    srcH,
                    x + ((cx0 - sx) / sW) * (end - x),
                    dY,
                    ((cx1 - cx0) / sW) * (end - x),
                    dH
                  );
                }
                ctx.restore();
              }
            } else {
              ctx.fillStyle = "rgba(255,215,90,.78)";
              for (let k = 0; k < to.length; k++) {
                const c = from.length === to.length ? from[k] : from[0];
                const cy = y + laneH * (stereoLanes ? (k === 0 ? 0.25 : 0.75) : 0.5);
                const hh = laneH * (stereoLanes ? 0.24 : 0.46);
                const channel = ghost.channels[c];
                for (let col = 0; col < columns; col++) {
                  const lo = Math.floor((frames * col) / columns),
                    hi = Math.max(lo + 1, Math.ceil((frames * (col + 1)) / columns));
                  let min = 0,
                    max = 0;
                  for (let j = lo; j < hi; j += Math.max(1, Math.floor((hi - lo) / 8))) {
                    const v = channel[ghost.sourceStart + j] || 0;
                    min = Math.min(min, v);
                    max = Math.max(max, v);
                  }
                  const top = cy - Math.min(1, max) * hh,
                    btm = cy - Math.max(-1, min) * hh;
                  ctx.fillRect(
                    x + (col * (end - x)) / columns,
                    top,
                    Math.max(0.7, (end - x) / columns),
                    Math.max(1, btm - top)
                  );
                }
              }
            }
          }
        }
        ctx.strokeStyle = this.goldenMoveArmed
          ? "#f6c453"
          : viewPrefs.mode === "spectral"
            ? "#d8b4fe"
            : "rgba(192,132,252,.85)";
        ctx.lineWidth = this.goldenMoveArmed ? 2.2 : viewPrefs.mode === "spectral" ? 1.8 : 1;
        ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, end - x - 1), Math.max(1, laneH - 1));
        if (this.goldenMoveArmed && this.goldenMoveMode !== "mix") {
          const isRight = this.goldenMoveMode === "insert-right";
          const edgeSec = isRight ? b : a;
          const edgeVisible =
            edgeSec >= view.startSec && edgeSec <= view.startSec + view.durationSec;
          const edgeFrame = isRight ? this.doc.selection.end : this.doc.selection.start;
          const blocked = !!(
            this.goldenGesture &&
            this.selectionGestureActive &&
            edgeFrame > this.goldenGesture.sourceStart &&
            edgeFrame < this.goldenGesture.sourceEnd
          );
          if (edgeVisible) {
            const edgeX = clamp(
              ((edgeSec - view.startSec) / view.durationSec) * w,
              1,
              Math.max(1, w - 1)
            );
            ctx.save();
            ctx.strokeStyle = blocked ? "rgba(253,224,71,.42)" : "#fef08a";
            ctx.lineWidth = isDetail ? 3 : 2.4;
            ctx.beginPath();
            ctx.moveTo(edgeX, y);
            ctx.lineTo(edgeX, y + laneH);
            ctx.stroke();
            ctx.fillStyle = blocked ? "rgba(253,224,71,.45)" : "#fde047";
            const tw = isDetail ? 5.5 : 4,
              th = isDetail ? 7.5 : 5.5;
            ctx.beginPath();
            ctx.moveTo(edgeX - tw, y);
            ctx.lineTo(edgeX + tw, y);
            ctx.lineTo(edgeX, y + th);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          if (isDetail)
            this.syncGoldenInsertEdge(
              edgeVisible,
              (edgeSec - view.startSec) / view.durationSec,
              vertical.top,
              vertical.bottom - vertical.top,
              blocked
            );
        } else if (isDetail) {
          this.hideGoldenInsertEdge();
        }
      }
      ctx.restore();
    }

    update(options) {
      this.options = options;
      this.applySavedDetailHeight(false);
      this.bindMeterCanvas(options.meterCanvas);
      if (!options.source) return;
      let fresh = false;
      if (this.source?.sourceAsset !== options.source.sourceAsset) {
        if (this.committedAsset === options.source.sourceAsset) {
          this.staleSourceAssets.clear();
          this.source = options.source;
        } else if (this.staleSourceAssets.has(options.source.sourceAsset)) {
          /* Ignore stale pre-commit React render echoes before onCommit flushes so we never revert committed audio or wipe Undo history. */
        } else {
          this.staleSourceAssets.clear();
          this.committedAsset = null;
          this.abort();
          this.stopAudio();
          root.__XenWaveGoldenFx?.stop();
          if (this.goldenGesture) this.cancelEditGesture?.();
          this.goldenMoveArmed = false;
          this.goldenGesture = null;
          this.goldenSnapshot = null;
          this.syncGoldenMoveUI();
          releaseWavePreview(this);
          this.doc = core().create(options.source, {
            selection: options.selection,
            viewport: options.selection?.detailViewport
          });
          {
            const steps = undoStepsSetting();
            if (steps) this.doc = core().limitHistory(this.doc, steps);
          }
          this.scratchContext = null;
          this.savedAudioScratchContext = null;
          this.scratchStampMeta = null;
          this.projectContext = null;
          this.activeWorkspace = "project";
          this.triangleZeroSource = null;
          this.syncScratchStampUI?.();
          this.releaseOfflineEQState();
          this.nodes = [];
          this.activeNode = null;
          this.lastResult = null;
          fresh = true;
          this.stopBluePan();
          this.stopRangeStep();
          if (this.doc.restoreWarning) this.setStatus(this.doc.restoreWarning);
          this.source = options.source;
          if (this.source?.sourceAsset && this.doc?.audioStateId)
            spectralApi()?.linkState?.(this.source.sourceAsset, this.doc.audioStateId);
          this.paint?.docChanged();
        }
      } else if (this.committedAsset && this.committedAsset === options.source.sourceAsset) {
        this.staleSourceAssets.clear();
      }
      let activeSelectionChanged = false;
      if (this.doc && options.selection) {
        // P2: the parent Import Audio navigator is a separate selection owner.
        // When Scratchpad is active, update the dormant *project* document instead
        // of erroneously moving the independent scratch selection.
        const context =
          this.activeWorkspace === "scratch" && this.projectContext ? this.projectContext : null;
        const owner = context || this;
        const rate = owner.doc.sampleRate,
          range = options.selection.fineLoopRange,
          view = options.selection.detailViewport;
        const rangeChanged =
          range &&
          (fresh ||
            !this.incomingRange ||
            range.startSec !== this.incomingRange.startSec ||
            range.durationSec !== this.incomingRange.durationSec);
        const viewChanged =
          view &&
          (fresh ||
            !this.incomingViewport ||
            view.startSec !== this.incomingViewport.startSec ||
            view.durationSec !== this.incomingViewport.durationSec);
        // Record the parent's new values before requesting any UI refresh: a
        // synchronous React rerender must not see the same update as new again.
        const outgoingEcho = !!(
          range &&
          this.pendingOutgoingRange &&
          range.startSec === this.pendingOutgoingRange.startSec &&
          range.durationSec === this.pendingOutgoingRange.durationSec
        );
        if (range) {
          this.incomingRange = { startSec: range.startSec, durationSec: range.durationSec };
          if (outgoingEcho) this.pendingOutgoingRange = null;
        }
        if (view)
          this.incomingViewport = { startSec: view.startSec, durationSec: view.durationSec };
        // Do not overwrite a live pointer gesture or the editor's local caret with
        // an echo of the last outgoing parent selection.
        if (rangeChanged && !this.selectionGestureActive && !this.rangeStepHeld && !outgoingEcho) {
          this.goldenMoveArmed = false;
          this.goldenGesture = null;
          this.syncGoldenMoveUI();
          const previous = owner.doc.selection;
          const selected = core().setSelection(
            owner.doc,
            Math.round(range.startSec * rate),
            Math.round((range.startSec + range.durationSec) * rate)
          );
          if (
            selected.selection.start !== previous.start ||
            selected.selection.end !== previous.end
          ) {
            owner.doc = selected;
            if (!context) {
              activeSelectionChanged = true;
              this.invalidate();
              if (this.audioNode) this.stopAudio();
            } // stale preview must not keep playing
            else context.lastResult = null;
            this.syncFxTargetsToSelection(context);
            if (
              !context &&
              this.nodes.length &&
              this.curveHint &&
              selected.selection.end <= selected.selection.start
            ) {
              this.curveHint.textContent =
                "No active time range · select a purple region before Preview FX or Apply.";
            }
          }
        }
        if (viewChanged && core().setViewport)
          owner.doc = core().setViewport(
            owner.doc,
            Math.round(view.startSec * rate),
            Math.round((view.startSec + view.durationSec) * rate)
          );
      }
      if (this.overlay) {
        this.refresh(false);
        if (activeSelectionChanged && this.nodes.length) {
          this.drawParameters();
          if (this.doc.selection.end <= this.doc.selection.start && this.curveHint)
            this.curveHint.textContent =
              "No active time range · select a purple region before Preview FX or Apply.";
        }
        this.syncSendPopover();
      } else if (this.doc && viewPrefs.editorOpen && forgeAwake) {
        this.scheduleAutoOpen();
      }
    }

    cancelAutoOpen() {
      if (this.autoOpenFrame != null) {
        root.cancelAnimationFrame?.(this.autoOpenFrame);
        this.autoOpenFrame = null;
      }
      if (this.autoOpenTimer != null) {
        root.clearTimeout?.(this.autoOpenTimer);
        this.autoOpenTimer = null;
      }
      if (this._autoOpenBootRelease) {
        const rel = this._autoOpenBootRelease;
        this._autoOpenBootRelease = null;
        try {
          rel();
        } catch {}
      }
    }
    scheduleAutoOpen() {
      if (!viewPrefs.editorOpen || !forgeAwake || !this.doc || this.overlay || this.disposed)
        return;
      if (this.autoOpenFrame != null || this.autoOpenTimer != null) return;
      const duringBoot = !!root.__XenBoot?.isBooting?.();
      if (duringBoot && !this._autoOpenBootRelease) {
        this._autoOpenBootRelease = root.__XenBoot.hold?.("wave-editor-auto-open", 5000) || null;
      }
      const releaseBootHold = () => {
        const rel = this._autoOpenBootRelease;
        if (!rel) return;
        this._autoOpenBootRelease = null;
        if (typeof root.requestAnimationFrame === "function") {
          root.requestAnimationFrame(() =>
            root.requestAnimationFrame(() => {
              root.setTimeout(() => {
                try {
                  rel();
                } catch {}
              }, 140);
            })
          );
        } else {
          root.setTimeout(() => {
            try {
              rel();
            } catch {}
          }, 140);
        }
      };
      const run = () => {
        this.autoOpenFrame = null;
        this.autoOpenTimer = root.setTimeout(
          () => {
            this.autoOpenTimer = null;
            if (
              !viewPrefs.editorOpen ||
              !forgeAwake ||
              !this.doc ||
              this.overlay ||
              this.disposed
            ) {
              releaseBootHold();
              return;
            }
            if (this.options.detailCanvas && this.options.detailCanvas.isConnected === false) {
              releaseBootHold();
              return;
            }
            this.open({ silent: true, persist: false });
            releaseBootHold();
          },
          duringBoot ? 140 : 40
        );
      };
      if (typeof root.requestAnimationFrame === "function") {
        this.autoOpenFrame = duringBoot
          ? root.requestAnimationFrame(() => {
              this.autoOpenFrame = root.requestAnimationFrame(run);
            })
          : root.requestAnimationFrame(run);
      } else run();
    }
    dispose() {
      if (this._strPlanTimer) {
        clearTimeout(this._strPlanTimer);
        this._strPlanTimer = null;
      }
      this.stopDetailRepair?.();
      this.detailCache = null;
      this.stopStructureTransfer?.();
      this.structureCache = null;
      releaseWavePreview(this);
      this.disposed = true;
      this.cancelAutoOpen();
      if (this._specProgress) spectralApi()?.removeOwner?.(this._specProgress);
      this.paint?.dispose();
      this.paint = null;
      this.detachPlayheadGeoObserver?.();
      globalThis.removeEventListener?.("xensonar:mask-undo-push", this.onMaskUndoPush);
      this.stopBluePan();
      this.stopRangeStep();
      root.removeEventListener("blur", this.bluePanStopOnBlur);
      document.removeEventListener("visibilitychange", this.bluePanStopOnVisibility);
      this.scratchPeakAsset = null;
      this.clearP5Warning();
      this.eqUnsubscribe?.();
      this.vstUnsubscribe?.();
      this.vstRackUnsubscribe?.();
      this.releaseOfflineEQState();
      this.closeSendPopover();
      this.closeMixPane();
      this.abort();
      this.stopAudio();
      this.close({ persist: false });
      this.closeMenu();
      this.cancelEditGesture?.();
      this.goldenInsertEdgeEl?.remove();
      this.goldenInsertEdgeEl = null;
      this.launch?.remove();
      this.launchClose?.remove();
      this.bindMeterCanvas(null);
      for (const canvas of [this.options.overviewCanvas, this.options.detailCanvas])
        if (canvas) {
          canvas.removeEventListener("pointerdown", this.channelPointerDown, true);
          canvas.removeEventListener("pointermove", this.hoverPointerMove, true);
          canvas.removeEventListener("pointerleave", this.hoverPointerLeave, true);
          canvasOwners.delete(canvas);
          delete canvas.dataset.xweHoverHit;
        }
      this.options.detailCanvas?.removeEventListener("pointerdown", this.editPointerDown, true);
      this.options.detailCanvas?.removeEventListener("dblclick", this.goldenDoubleClick, true);
      this.options.detailCanvas?.removeEventListener("pointermove", this.detailResizeMove, true);
      this.options.detailCanvas?.removeEventListener("pointerdown", this.detailResizeDown, true);
      this.options.detailCanvas?.removeEventListener("contextmenu", this.context);
      if (this.options.overviewCanvas) {
        this.options.overviewCanvas.removeEventListener(
          "pointermove",
          this.overviewResizeMove,
          true
        );
        this.options.overviewCanvas.removeEventListener(
          "pointerdown",
          this.overviewResizeDown,
          true
        );
        this.options.overviewCanvas.removeEventListener(
          "dblclick",
          this.overviewResizeDblClick,
          true
        );
        this.options.overviewCanvas.removeEventListener("contextmenu", this.context);
      }
      this.listenKeys(false);
    }
    /* FORGE-SLEEP-01: the editor's document listeners exist only while the Forge is the shown room. Parked (another room shown) it owns no key and no pointer: Backspace = octave hold in the Live Room, Delete/Backspace in Nodal/Multitrack belong to those rooms */
    listenKeys(on) {
      on = !!on;
      if (this.keysOn === on) return;
      this.keysOn = on;
      const m = on ? "addEventListener" : "removeEventListener";
      document[m]("keydown", this.key, true);
      document[m]("pointerdown", this.keyZone, true);
      this.paint?.listenKeys?.(on); /* the spectral tools' keys sleep with the editor */
    }
    setAwake(on) {
      this.listenKeys(on);
      if (on) {
        this.scheduleAutoOpen();
        return;
      }
      this.cancelAutoOpen();
      this.pointerOwnsKeys = false;
      this.cancelEditGesture?.();
      this.closeMenu();
      this.closeSendPopover();
      this.closeMixPane();
      this.paint?.closeDonorPopover?.();
      this.paint?.closeStampPerspective?.();
      this.paint?.closeLoupePopover?.();
      this.stopBluePan();
      this.stopRangeStep();
      root.__XenWaveGoldenFx?.stop();
      this.stopAudio();
      releaseWavePreview(this);
    }
    setStatus(text) {
      this.clearP5Warning();
      this.status = text;
      if (this.statusElement) this.statusElement.textContent = text;
    }
    clearP5Warning() {
      if (this.p5WarningTimer != null) {
        root.clearTimeout(this.p5WarningTimer);
        this.p5WarningTimer = null;
      }
      this.statusElement?.classList.remove("xwe-p5-warning");
    }
    async commitPendingSpectral(operation = "Action") {
      if (!this.paint?.dirty) return true;
      const ok = await this.paint.apply();
      if (ok === false || this.paint?.dirty) {
        this.setStatus(`${operation}: open spectral strokes could not be applied automatically.`);
        return false;
      }
      this.invalidate();
      return true;
    }
    warnUnappliedFx(operation = "Audio edit") {
      if (!this.nodes?.length) return false;
      this.setStatus(
        `${operation} not applied · ${this.nodes.length} unapplied effect stage(s) preserved. Use Apply / Bake, or remove the stages (×) first.`
      );
      // W12 uses an invisible ARIA status. Only a blocked action needs brief visible feedback.
      if (this.statusElement) {
        this.statusElement.classList.add("xwe-p5-warning");
        this.p5WarningTimer = root.setTimeout(() => this.clearP5Warning(), 5000);
      }
      return true;
    }
    setEnabled(value) {
      this.enabled = value;
      this.options.onViewChange?.();
      this.launch?.setAttribute("aria-pressed", String(value));
      if (this.launchClose) this.launchClose.hidden = !value;
    }
    range() {
      return { ...this.doc.selection };
    }
    target() {
      return this.channel === "all" ? "all" : this.channel;
    }
    // Keep every unapplied chain stage attached to the SINGLE visible purple range.
    // Morph automation is stored in absolute frames, so rebase it relatively whenever
    // the range moves/resizes; all stages and L/R ownership move together.
    syncFxTargetsToSelection(context = null) {
      const owner = context || this,
        doc = owner.doc,
        nodes = owner.nodes;
      if (!doc || !nodes?.length) return false;
      const target = { ...doc.selection },
        channels = owner.channel === "all" ? "all" : owner.channel;
      if (!(target.end > target.start)) return false; // A caret is not a valid FX range.
      let changed = false;
      for (const node of nodes) {
        const old = node.targetRange || target;
        if (old.start === target.start && old.end === target.end && node.channels === channels)
          continue;
        const oldSpan = Math.max(1, old.end - old.start - 1),
          newSpan = Math.max(1, target.end - target.start - 1);
        if (old.start !== target.start || old.end !== target.end) {
          const remap = (points) =>
            points.map((point) => ({
              ...point,
              frame: Math.round(
                target.start + clamp((point.frame - old.start) / oldSpan, 0, 1) * newSpan
              )
            }));
          for (const lane of Object.values(node.automation || {})) {
            if (Array.isArray(lane?.points)) lane.points = remap(lane.points);
          }
          // Undo snapshots are absolute too. Otherwise a later Morph Undo resurrects
          // automation from the old, now invisible location.
          for (const history of owner.curveHistory || []) {
            if (history.id === node.id && Array.isArray(history.lane?.points))
              history.lane.points = remap(history.lane.points);
          }
        }
        node.targetRange = { ...target };
        node.channels = channels;
        changed = true;
      }
      if (changed && !context) {
        this.invalidate();
        this.requestMorphRefresh();
      }
      return changed;
    }
    // A cursor-only selection used to silently create a zero-frame FX stage
    // (and therefore no Morph). Honor the whole-audio default visibly.
    ensureEffectSelection() {
      if (!this.doc || this.doc.selection.end > this.doc.selection.start) return;
      this.doc = core().setSelection(this.doc, 0, this.doc.frames);
      this.applySelection();
      this.refresh(false);
      this.setStatus("No range selected · the entire audio is now selected for the effect.");
    }
    abort(reason = "replace") {
      this.stopDetailRepair?.();
      this.detailCache = null;
      this.stopStructureTransfer?.();
      this.structureCache = null;
      this.renderToken++;
      const controller = this.controller;
      const job = this.computeJob;
      this.controller = null;
      if (controller && !controller.signal.aborted) controller.abort();
      if (job) this.finishComputeFeedback(job.token, reason === "choice" || reason === "manual");
    }
    beginComputeFeedback(token) {
      this.clearComputeNotice();
      /** @type {Record<string, any>} */
      const job = { token, startedAt: root.performance.now(), showTimer: null, longTimer: null };
      this.computeJob = job;
      if (this.computeStrip) {
        this.computeStrip.hidden = true;
        this.progressElement.hidden = false;
        this.progressElement.removeAttribute("value");
        this.computeCancel.hidden = true;
        this.computeMessage.textContent = "Processing…";
      }
      job.showTimer = root.setTimeout(() => {
        if (this.computeJob !== job || !this.controller || this.controller.signal.aborted) return;
        this.computeStrip.hidden = false;
      }, 700);
      job.longTimer = root.setTimeout(() => {
        if (this.computeJob !== job || !this.controller || this.controller.signal.aborted) return;
        this.computeStrip.hidden = false;
        this.computeCancel.hidden = false;
      }, 20000);
    }
    clearComputeNotice() {
      if (this.computeNoticeTimer != null) {
        root.clearTimeout(this.computeNoticeTimer);
        this.computeNoticeTimer = null;
      }
    }
    finishComputeFeedback(token, interrupted = false) {
      const job = this.computeJob;
      if (!job || job.token !== token) return;
      root.clearTimeout(job.showTimer);
      root.clearTimeout(job.longTimer);
      this.computeJob = null;
      if (!this.computeStrip) return;
      this.computeCancel.hidden = true;
      // Don't flash for subsecond invisible work; explicitly stopping stale long work
      // is shown briefly, without adding a permanent button or shifting the panel.
      if (
        interrupted &&
        (root.performance.now() - job.startedAt >= 600 || !this.computeStrip.hidden)
      ) {
        this.computeStrip.hidden = false;
        this.progressElement.hidden = true;
        this.computeMessage.textContent = "Interrupted";
        this.clearComputeNotice();
        this.computeNoticeTimer = root.setTimeout(() => {
          if (!this.computeJob && this.computeStrip) {
            this.computeStrip.hidden = true;
            this.progressElement.hidden = false;
          }
          this.computeNoticeTimer = null;
        }, 1450);
      } else {
        this.computeStrip.hidden = true;
        this.progressElement.hidden = false;
      }
    }
    async publish(
      /** @type {Xen.WaveDocument} */ next,
      message,
      {
        consumeChain = false,
        preserveChain = false,
        adoptAsset = null,
        dirtyRange = /** @type {{ start: number; end: number } | null} */ (null),
        materialized = /** @type {any} */ (null)
      } = {}
    ) {
      if (!next) return false;
      if (next === this.doc) {
        this.setStatus("Nothing changed.");
        return false;
      }
      if (this.nodes.length && !consumeChain && !preserveChain)
        return !this.warnUnappliedFx(message || "Audio edit");
      if (preserveChain && this.nodes.length) {
        for (const n of this.nodes) {
          if (n.targetRange) {
            const s = clamp(n.targetRange.start, 0, Math.max(0, next.frames - 1));
            const e = clamp(n.targetRange.end, s, next.frames);
            n.targetRange = { start: s, end: e };
          }
        }
      }
      if (this.activeWorkspace === "scratch") {
        this.retainExpandedScratchHeight();
        this.abort();
        this.stopAudio();
        releaseWavePreview(this);
        this.doc = next;
        this.lastResult = null;
        if (!preserveChain) {
          this.releaseOfflineEQState();
          this.nodes = [];
          this.activeNode = null;
        }
        this.scratchContext = { ...this.workspaceSnapshot(), paintState: null };
        this.paint?.docChanged?.();
        this.refresh();
        this.drawScratchpad();
        this.setStatus(message + " · Scratchpad only · revision " + next.revision);
        return;
      }
      const prevDoc = this.doc,
        prevAsset =
          this.committedAsset && this.committedAsset === this.source?.sourceAsset
            ? this.committedAsset
            : this.source?.sourceAsset || null;
      if (prevAsset && prevDoc?.audioStateId)
        spectralApi()?.linkState?.(prevAsset, prevDoc.audioStateId);
      this.goldenMoveArmed = false;
      this.goldenGesture = null;
      this.syncGoldenMoveUI();
      this.abort();
      this.stopAudio();
      releaseWavePreview(this);
      root.__XenWaveGoldenFx?.stop();
      this.doc = next;
      if (next.channels.length === 1 && this.channel === "R") this.channel = "all";
      this.lastResult = null;
      if (!preserveChain) {
        this.releaseOfflineEQState();
        this.nodes = [];
        this.activeNode = null;
      }
      // STAB-02: a sliced edit brings its result already materialized (same document, same prior source).
      const result =
        materialized &&
        materialized.doc === next &&
        materialized.prior === this.source &&
        materialized.result
          ? materialized.result
          : core().materialize(next, this.source);
      const spec = spectralApi(),
        nextAsset = result.source.sourceAsset;
      if (spec && nextAsset) {
        if (adoptAsset) spec.adoptState?.(adoptAsset, nextAsset);
        if (
          !spec.hasState?.(nextAsset) &&
          prevAsset &&
          prevDoc &&
          next.frames === prevDoc.frames &&
          next.channels.length === prevDoc.channels.length &&
          next.sampleRate === prevDoc.sampleRate
        ) {
          /** @type {{ start: number; end: number } | null} */
          let dr = dirtyRange;
          if (!dr) {
            const last = next.history?.past?.[next.history.past.length - 1];
            if (
              last &&
              !last.gain &&
              !last.permutation &&
              !last.sparse &&
              Number.isFinite(last.start) &&
              Number.isFinite(last.insert) &&
              last.remove === last.insert
            )
              dr = {
                start: /** @type {number} */ (last.start),
                end: /** @type {number} */ (last.start) + /** @type {number} */ (last.insert)
              };
          }
          if (dr) spec.seedFrom?.(prevAsset, nextAsset, dr.start, dr.end);
        }
      }
      if (next.selection.start === next.selection.end && result.selection?.fineLoopRange) {
        const prior = this.options.selection?.fineLoopRange;
        // The Wave caret is local. Loop/Donor consumers must not receive a zero-duration region.
        const sr = next.sampleRate,
          min = next.frames ? 1 / sr : 0;
        const originalFrames = Math.round((prior?.durationSec || min) * sr);
        const length = Math.min(next.frames, Math.max(next.frames ? 1 : 0, originalFrames));
        const start = Math.min(
          Math.max(0, next.frames - length),
          Math.round((prior?.startSec || 0) * sr)
        );
        result.selection.fineLoopRange = { startSec: start / sr, durationSec: length / sr };
        this.pendingOutgoingRange = { ...result.selection.fineLoopRange };
      }
      if (this.source?.sourceAsset && this.source.sourceAsset !== result.source.sourceAsset) {
        this.staleSourceAssets.add(this.source.sourceAsset);
        if (this.staleSourceAssets.size > 16)
          this.staleSourceAssets.delete(this.staleSourceAssets.values().next().value);
      }
      this.committedAsset = result.source.sourceAsset;
      this.source = result.source;
      this.paint?.docChanged();
      if (!this.triangleGainPending) {
        this.triangleZeroSource = null;
        globalThis.__XenForgeRawGain?.resetEditorGain();
      }
      globalThis.__XenForgeRawGain?.rebindCommitted(result.source);
      /** @type {Required<import('../ts/wave/editorAndPaint').WaveEditorOptions>} */ (this.options).onCommit(result);
      this.options.onViewChange?.();
      this.drawScratchpad();
      this.setStatus(
        message +
          " · revision " +
          next.revision +
          (next.history.lastWarning ? " · " + next.history.lastWarning : "")
      );
      this.refresh();
    }

    async applyTriangleGain(next, prior) {
      if (!this.overlay || this.activeWorkspace !== "project" || !this.doc) return false;
      if (this.warnUnappliedFx("Triangle Gain")) return false;
      if (!(await this.commitPendingSpectral("Triangle Gain"))) return false;
      if (
        !Number.isFinite(next) ||
        next < 0 ||
        next > 4 ||
        !Number.isFinite(prior) ||
        prior < 0 ||
        prior > 4
      )
        return false;
      if (next === prior) return true;
      const current = this.doc;
      let reference = current,
        factor;
      if (prior === 0) {
        const zero = this.triangleZeroSource;
        if (
          !zero ||
          zero.doc.frames !== current.frames ||
          zero.doc.channels.length !== current.channels.length
        ) {
          this.setStatus(
            "Gain from mute needs an unchanged audio document; Undo restores the earlier audio."
          );
          return false;
        }
        reference = zero.doc;
        factor = next / zero.gain;
      } else {
        factor = next / prior;
        if (next === 0) this.triangleZeroSource = { doc: current, gain: prior };
      }
      try {
        // Compute from frozen source channels, then publish one atomic render. Never
        // modify the clipboard or rescale later Insert / Mix Paste operations.
        const channels = reference.channels.map((input) => {
          const output = new Float32Array(input.length);
          for (let i = 0; i < input.length; i++) {
            const sample = input[i] * factor;
            if (!Number.isFinite(sample) || Math.abs(sample) > 3.4028234663852886e38)
              throw Error("Gain would exceed the supported Float32 amplitude; audio unchanged.");
            output[i] = sample;
          }
          return output;
        });
        const result = {
          documentId: current.id,
          revision: current.revision,
          channels,
          sampleRate: current.sampleRate,
          selection: { ...current.selection }
        };
        const edited = core().commitRender(current, result);
        if (edited === current) return true;
        this.triangleGainPending = true;
        try {
          await this.publish(
            edited,
            "Triangle Gain " + (next === 0 ? "mute" : (20 * Math.log10(next)).toFixed(1) + " dB")
          );
        } finally {
          this.triangleGainPending = false;
        }
        if (prior === 0 || next > 0) this.triangleZeroSource = null;
        return true;
      } catch (error) {
        if (next === 0) this.triangleZeroSource = null;
        this.setStatus(error.message || String(error));
        return false;
      }
    }

    /* STAB-02: a whole-file range edit (gain, normalize, fades, reverse, …) of a long file runs in slices and gives the page back
    between them, so playback, drawing and input stay alive. While one runs, further edits wait in order behind it; an idle
    editor starts an edit at once, exactly as before. */
    runEdit(type, extra = {}) {
      const run = () => this.runEditNow(type, extra),
        p = this.editBusy ? this.editBusy.then(run, run) : run();
      const tail = p.then(
        () => {},
        () => {}
      );
      this.editBusy = tail;
      tail.then(() => {
        if (this.editBusy === tail) this.editBusy = null;
      });
      return p;
    }
    async slicedSteps(gen) {
      let t = performance.now();
      for (;;) {
        const s = gen.next();
        if (s.done) return s.value;
        if (performance.now() - t > 8) {
          await sliceYield();
          t = performance.now();
        }
      }
    }
    async computeEdit(base, /** @type {import('../ts/wave/waveEditor').WaveEditOperation} */ op, label) {
      const steps = core().editSteps?.(base, op);
      if (!steps || base.frames * base.channels.length < SLICE_MIN_SAMPLES)
        return { next: steps ? drain(steps) : core().edit(base, op) };
      this.setStatus(label + " …");
      const next = await this.slicedSteps(steps);
      if (
        this.doc !== base &&
        (this.doc?.channels !== base.channels ||
          this.doc?.revision !== base.revision ||
          this.doc?.id !== base.id)
      ) {
        this.setStatus(label + " discarded: the audio changed while it was being computed.");
        return { next: null };
      }
      const prior = this.source,
        materialized =
          next && next !== base
            ? {
                doc: next,
                prior,
                result: await this.slicedSteps(core().materializeSteps(next, prior))
              }
            : null;
      return { next, materialized };
    }
    async runEditNow(type, extra = {}) {
      try {
        if (!this.doc) return;
        /* SPECTRAL-PAINT-01: open strokes are the newest steps of the one undo chain; other audio edits automatically commit them first */
        if (type === "undo" && this.paint?.undo()) return;
        if (type === "redo" && this.paint?.redo()) return;
        if (type === "undo" && this.takeMaskUndo()) return;
        // P5: destructive edits may not silently clear a draft FX chain.
        // Undo/Redo preserve the active FX chain cleanly so Spectral Paint & FX Brush stay fluid.
        if (type !== "copy" && type !== "undo" && type !== "redo" && this.nodes.length) {
          this.warnUnappliedFx(this.operationLabel(type));
          return;
        }
        if (type !== "copy" && type !== "undo" && type !== "redo" && this.paint?.dirty) {
          if (!(await this.commitPendingSpectral(this.operationLabel(type)))) return;
        }
        const autoWhole =
          this.activeWorkspace === "scratch" && !["undo", "redo"].includes(type)
            ? this.ensureScratchSelection()
            : false;
        if (type === "copy") {
          clipboard = core().copy(this.doc, this.range(), this.target());
          for (const ed of liveEditors) ed.syncStructureClipboard?.();
          this.setStatus(
            `${clipboard.frames} frames copied across ${clipboard.channels.length} channel(s).`
          );
          return;
        }
        if (type === "undo" || type === "redo") {
          if (!(type === "undo" ? this.doc.history.past.length : this.doc.history.future.length))
            return;
          const base = this.doc,
            next = core()[type](base);
          let materialized = null;
          if (
            next !== base &&
            core().materializeSteps &&
            next.frames * next.channels.length >= SLICE_MIN_SAMPLES
          ) {
            const prior = this.source;
            materialized = {
              doc: next,
              prior,
              result: await this.slicedSteps(core().materializeSteps(next, prior))
            };
            if (this.doc !== base) return;
          }
          await this.publish(next, type === "undo" ? "Edit undone" : "Edit redone", {
            preserveChain: true,
            materialized
          });
          return;
        }
        const selection = this.range();
        /** @type {import('../ts/wave/waveEditor').WaveEditOperation} */
        const op = {
          type: type === "insert" && selection.start < selection.end ? "replace" : type,
          range: selection,
          channels: this.target(),
          ...extra
        };
        if (["insert", "overwrite", "replace", "mix"].includes(type)) {
          if (!clipboard?.frames) throw Error("Copy an audio selection first.");
          op.clipboard = clipboard;
        }
        if (type === "cut") {
          clipboard = core().copy(this.doc, this.range(), this.target());
          for (const ed of liveEditors) ed.syncStructureClipboard?.();
        }
        if (type === "insertSilence") {
          op.frames = Math.max(
            1,
            Math.round(Number(this.silenceInput?.value || 1) * this.doc.sampleRate)
          );
          op.durationFrames = op.frames;
          op.durationSec = op.frames / this.doc.sampleRate;
        }
        if (type === "gain")
          op.db = Number.isFinite(extra.db) ? extra.db : Number(this.gainInput?.value || 0);
        if (type === "normalize") {
          const t = Number(this.peakInput?.value);
          op.targetDb = Number.isFinite(t) ? clamp(t, -60, 0) : -1;
        }
        if (type === "fadeIn" || type === "fadeOut")
          op.curve = extra.curve || this.fadeCurve?.value || "linear";
        if (type === "trimSilence" || type === "stripSilence") {
          const t = Number(this.silenceThreshold?.value),
            m = Number(this.silenceMinMs?.value);
          op.thresholdDb = Number.isFinite(t) ? clamp(t, -120, -6) : -50;
          op.minSilenceMs = Number.isFinite(m) ? clamp(m, 5, 60000) : 400;
          op.padMs = 20;
        }
        if (type === "swapChannels" && this.doc.channels.length < 2)
          throw Error("Swap L/R needs stereo audio.");
        if (type === "mix") {
          op.limitToSelection = true;
          op.existingGain = 1;
          op.insertGain = 1;
          op.crossfadeFrames = 0;
          op.clip = false;
        }
        const base = this.doc,
          label = this.operationLabel(type);
        const big =
          !!core().editSteps &&
          base.frames * base.channels.length >= SLICE_MIN_SAMPLES &&
          core().editSteps(base, op);
        if (big) {
          const out = await this.computeEdit(base, op, label);
          if (!out.next) return;
          if (
            this.doc !== base &&
            (this.doc?.channels !== base.channels || this.doc?.revision !== base.revision)
          )
            return;
          await this.publish(out.next, label + " applied", { materialized: out.materialized });
        } else await this.publish(core().edit(this.doc, op), label + " applied");
        if (
          this.activeWorkspace === "scratch" &&
          this.doc?.frames > 0 &&
          type !== "cut" &&
          autoWhole
        ) {
          // A whole-pad action stays visibly whole; never expand a deliberate subset.
          this.doc = core().setSelection(this.doc, 0, this.doc.frames);
          this.refresh(false);
          this.drawScratchpad();
        }
      } catch (error) {
        this.setStatus(error.message || String(error));
      }
    }
    operationLabel(type) {
      return (
        {
          copy: "Copy",
          cut: "Cut",
          insert: "Insert",
          overwrite: "Overwrite",
          replace: "Replace Selection",
          mix: "Mix Paste",
          delete: "Ripple Delete",
          trim: "Trim to Selection",
          silence: "Mute Selection",
          reverse: "Reverse",
          invert: "Invert Polarity",
          normalize: "Normalize Peak",
          dcRemove: "Remove DC",
          gain: "Amplify",
          fadeIn: "Fade In",
          fadeOut: "Fade Out",
          trimSilence: "Trim Silence (start / end)",
          stripSilence: "Strip Silence (gaps)",
          swapChannels: "Swap L ↔ R",
          insertSilence: "Insert Silence",
          split: "Add Split Marker",
          toMono: "Convert to Mono",
          toStereo: "Convert to Stereo",
          undo: "Undo",
          redo: "Redo"
        }[type] || type
      );
    }
    contextMenu(/** @type {Xen.MouseInput} */ event) {
      if (!this.doc) return;
      const /** @type {HTMLElement} */ surface = event.currentTarget;
      const scratch = surface === this.scratchCanvas;
      if (scratch) {
        if (this.activeWorkspace !== "scratch") this.changeWorkspace("scratch");
      } else if (this.activeWorkspace === "scratch") this.changeWorkspace("project");
      if ((surface === this.options.detailCanvas || scratch) && this.paint?.contextMenu?.(event))
        return;
      if (
        !scratch &&
        surface !== this.options.overviewCanvas &&
        surface !== this.options.detailCanvas
      )
        return;
      const bounds = surface.getBoundingClientRect();
      if (!bounds.width) return;
      const sec = this.doc.sampleRate,
        full = { start: 0, end: this.doc.frames },
        zoom = this.doc.viewport;
      const display = scratch ? full : surface === this.options.overviewCanvas ? full : zoom;
      const fraction = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
      const at = clamp(
        Math.round(display.start + fraction * (display.end - display.start)),
        0,
        this.doc.frames
      );
      event.preventDefault();
      event.stopPropagation();
      // Scratch context preserves empty selection: choosing a command will visibly
      // promote the entire pad. The project keeps its original caret semantics.
      if (
        !scratch &&
        (at < this.doc.selection.start ||
          at > this.doc.selection.end ||
          this.doc.selection.start === this.doc.selection.end)
      ) {
        this.invalidate();
        this.doc = core().setSelection(this.doc, at, at);
        this.refresh(false);
        this.options.onViewChange?.();
      }
      this.contextTarget = surface;
      // A context menu is NOT an opened Wave Editor. The Import Audio owner
      // must continue drawing the purple mask until the editor is actually mounted.
      if (this.overlay) this.setEnabled(true);
      this.menuX = event.clientX;
      this.menuY = event.clientY;
      this.menuPage("root");
    }

    /* UNDO-STEPS-01: right-click on Undo / Redo: how many undo steps are kept. */
    undoStepsMenu(/** @type {Xen.MouseInput} */ event) {
      event.preventDefault();
      event.stopPropagation();
      this.closeMenu();
      const opener = event.target?.closest?.("button") || this.undoApplyButton;
      const h = this.doc?.history,
        current = undoStepsSetting(),
        MB = (n) => (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
      const menu = $("div", {
        class: "xwe-menu",
        role: "menu",
        "aria-label": "Undo steps",
        "data-xwe-undo-steps-menu": "true"
      });
      /** @type {HTMLDivElement | null} */ this.menu = menu;
      menu.append($("div", { class: "xwe-menu-title" }, "Undo steps"));
      if (h)
        menu.append(
          $(
            "div",
            { class: "xwe-menu-title", "data-xwe-undo-steps-info": "true" },
            `Kept now: ${h.past.length} undo · ${h.future.length} redo · ${MB(h.bytes || 0)} (memory limit ${MB(h.maxBytes)})`
          )
        );
      const pick = (n) => {
        try {
          if (n) localStorage.setItem(UNDO_STEPS_KEY, String(n));
          else localStorage.removeItem(UNDO_STEPS_KEY);
        } catch {}
        if (this.doc) this.doc = core().limitHistory(this.doc, n || 64);
        this.closeMenu();
        this.refresh(false);
        this.setStatus(
          n
            ? `Undo keeps the last ${n} step${n > 1 ? "s" : ""}.`
            : "Undo steps: Auto (up to 64, limited by memory)."
        );
      };
      const row = (label, n) =>
        menu.append(
          button((current === n ? "✓ " : "   ") + label, () => pick(n), {
            role: "menuitemradio",
            "aria-checked": String(current === n),
            "data-xwe-undo-steps": String(n || "auto")
          })
        );
      row("Auto (up to 64, limited by memory)", null);
      for (const n of UNDO_STEP_CHOICES) row(n + (n === 1 ? " step" : " steps"), n);
      document.body.append(menu);
      const box = menu.getBoundingClientRect();
      menu.style.left = clamp(event.clientX, 8, Math.max(8, innerWidth - box.width - 8)) + "px";
      menu.style.top = clamp(event.clientY, 8, Math.max(8, innerHeight - box.height - 8)) + "px";
      this.menuOutside = (e) => {
        if (!menu.contains(e.target)) this.closeMenu();
      };
      this.menuKey = (/** @type {Xen.KeyInput} */ e) => {
        const items = [...menu.querySelectorAll("button")],
          index = items.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
        if (e.key === "Escape") {
          e.preventDefault();
          this.closeMenu();
          opener?.focus?.();
        }
        if (["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          items[(index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
        }
      };
      document.addEventListener("pointerdown", this.menuOutside, true);
      document.addEventListener("keydown", this.menuKey, true);
      menu.querySelector('[aria-checked="true"]')?.focus() || menu.querySelector("button")?.focus();
    }
    closeMenu() {
      this.menu?.remove();
      this.menu = null;
      if (this.menuOutside) document.removeEventListener("pointerdown", this.menuOutside, true);
      if (this.menuKey) document.removeEventListener("keydown", this.menuKey, true);
    }
    menuPage(page) {
      this.closeMenu();
      const menu = $("div", {
        class: "xwe-menu",
        role: "menu",
        "aria-label": "Wave Editor Context Menu"
      });
      this.menu = menu;
      const row = (label, action) =>
        menu.append(
          button(
            label,
            () => {
              this.closeMenu();
              action();
            },
            { role: "menuitem" }
          )
        );
      if (page !== "root") row("‹ Back", () => this.menuPage("root"));
      menu.append(
        $("div", { class: "xwe-menu-title" }, page === "root" ? "Wave Editor · Selection" : page)
      );
      if (page === "root") {
        if (root.__XenDesktop?.wavePlugin && !this.vstPluginsLoaded)
          void this.refreshVstPlugins(false);
        row("Open Editor & Effect Chain", () => this.open());
        row("Edit ›", () => this.menuPage("Edit"));
        for (const c of [...new Set(selectableEffects().map(category))])
          if (c !== "Stereo & Channels") row(c + " ›", () => this.menuPage(c));
        row("Stereo & Channels ›", () => this.menuPage("Stereo & Channels"));
        row("Analyze · Peaks / RMS / Loudness", () => {
          this.open();
          this.analyze();
        });
        row("Export Audio (WAV / FLAC)", () => {
          this.open();
          void this.downloadWav();
        });
      } else if (page === "Edit") {
        for (const key of [
          "undo",
          "redo",
          "copy",
          "cut",
          "insert",
          "overwrite",
          "mix",
          "delete",
          "trim",
          "split",
          "insertSilence",
          "silence",
          "reverse",
          "invert",
          "normalize",
          "dcRemove",
          "fadeIn",
          "fadeOut",
          "trimSilence",
          "stripSilence"
        ])
          row(this.operationLabel(key), () => {
            if (key === "insertSilence") {
              this.open();
              this.runEdit("insertSilence");
            } else if (key === "mix") {
              this.open();
              this.openMixPane();
            } else this.runEdit(key);
          });
        row("Structure Transfer (Clipboard → Selection)", () => {
          this.open();
          this.openStructurePanel();
        });
        row("Envelope", () => this.openVolumeEnvelope());
      } else if (page === "VST3 / LV2 / AU Plug-ins") {
        if (this.vstPlugins?.length) {
          for (const p of this.vstPlugins)
            row(
              p.name + (p.format ? " · " + p.format : "") + (p.vendor ? " (" + p.vendor + ")" : ""),
              () => {
                this.open();
                this.addVstPlugin(p);
              }
            );
        } else
          row("No effect plug-ins scanned yet — Add empty stage", () => {
            this.open();
            this.addVstPlugin();
          });
        row("Scan for VST3 / LV2 / AU Plug-ins…", () => {
          root.__XenDesktop?.scanPlugins?.();
        });
      } else if (page === "Stereo & Channels") {
        row("Both Channels Linked", () => {
          this.open();
          this.setChannel("all");
        });
        row("Edit L Only", () => {
          this.open();
          this.setChannel("L");
        });
        if (this.doc.channels.length > 1)
          row("Edit R Only", () => {
            this.open();
            this.setChannel("R");
          });
        row("Convert to Mono", () => this.runEdit("toMono"));
        row("Convert to Stereo", () => this.runEdit("toStereo"));
        if (this.doc.channels.length > 1) row("Swap L ↔ R", () => this.runEdit("swapChannels"));
        for (const effect of selectableEffects().filter((x) => category(x) === page))
          row(displayEffect(effect), () => {
            this.open();
            this.addNode(effect.type);
          });
      } else
        for (const effect of selectableEffects().filter((x) => category(x) === page))
          row(displayEffect(effect), () => {
            this.open();
            this.addNode(effect.type);
          });
      document.body.append(menu);
      const box = menu.getBoundingClientRect();
      menu.style.left = clamp(this.menuX, 8, Math.max(8, innerWidth - box.width - 8)) + "px";
      menu.style.top = clamp(this.menuY, 8, Math.max(8, innerHeight - box.height - 8)) + "px";
      this.menuOutside = (e) => {
        if (!menu.contains(e.target)) this.closeMenu();
      };
      this.menuKey = (/** @type {Xen.KeyInput} */ e) => {
        const items = [...menu.querySelectorAll("button")],
          index = items.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
        if (e.key === "Escape") {
          e.preventDefault();
          this.closeMenu();
          this.contextTarget?.focus?.();
        }
        if (["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          items[(index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
        }
        if (e.key === "ArrowLeft" && page !== "root") {
          e.preventDefault();
          this.menuPage("root");
        }
      };
      document.addEventListener("pointerdown", this.menuOutside, true);
      document.addEventListener("keydown", this.menuKey, true);
      menu.querySelector("button")?.focus();
    }
