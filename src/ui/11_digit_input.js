/**
 * Shared Digit-Slot Numeric Input (`__XenDigitInput` + `__XenDigitMath`)
 *
 * Implements hardware/DAW fixed-place digit editing matching the Wave Editor's
 * Start-Sec / End-Sec / Frame controls — eliminating text-caret jumps where
 * deleting a zero in `200` collapses the value to `20`.
 *
 * Key UX guarantees:
 *  - Every numeric place (`hundreds`, `tens`, `ones`, …) is an individually
 *    selectable digit slot (`role="spinbutton"`).
 *  - Leading-zero slots stay visually invisible while idle (no `080` or `04`
 *    clutter), reveal a subtle `0` on hover, and show a crisp highlighted `0`
 *    when clicked or focused so the user can directly promote `80` → `180` or
 *    `4` → `14`.
 *  - Intermediate out-of-range digits (e.g., typing `2` in the hundreds slot
 *    of `190` on the way to `210` when `max=240`, or typing `0` in the tens
 *    slot of `10` on the way to `04`) stay in a live draft while focused,
 *    committing immediately once in-range or clamping cleanly on blur/Enter.
 */
const __XenDigitMath = (() => {
  function clampInt(value, min, max) {
    const lo = Math.ceil(Number.isFinite(min) ? min : 0);
    const hi = Math.floor(Number.isFinite(max) ? max : 999);
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return lo;
    return Math.max(lo, Math.min(hi, n));
  }

  function resolveDigits(max, explicitDigits) {
    if (Number.isInteger(explicitDigits) && explicitDigits >= 1) return explicitDigits;
    const absMax = Math.max(1, Math.floor(Math.abs(Number(max) || 99)));
    return Math.max(2, String(absMax).length);
  }

  function formatPadded(value, digits) {
    const n = Math.max(0, Math.round(Number(value) || 0));
    return String(n).padStart(digits, '0').slice(-digits);
  }

  function firstSignificantIndex(paddedText) {
    const idx = paddedText.search(/[1-9]/);
    return idx < 0 ? Math.max(0, paddedText.length - 1) : idx;
  }

  function placePower(digits, slotIndex) {
    const pos = Math.max(0, Math.min(digits - 1, slotIndex));
    return Math.pow(10, digits - 1 - pos);
  }

  /**
   * Replace a single digit slot with `digitChar` ('0'..'9').
   * Returns `{ nextText, nextValue, inRange, nextSlot }`.
   */
  function replaceSlot(paddedText, slotIndex, digitChar, min, max) {
    const digits = paddedText.length;
    const pos = Math.max(0, Math.min(digits - 1, slotIndex));
    const chars = paddedText.split('');
    chars[pos] = digitChar;
    const nextText = chars.join('');
    const rawNum = Number(nextText);
    const lo = Math.ceil(Number.isFinite(min) ? min : 0);
    const hi = Math.floor(Number.isFinite(max) ? max : 999);
    const inRange = Number.isFinite(rawNum) && rawNum >= lo && rawNum <= hi;
    return {
      nextText,
      rawValue: rawNum,
      clampedValue: clampInt(rawNum, lo, hi),
      inRange,
      nextSlot: Math.min(digits - 1, pos + 1)
    };
  }

  /**
   * Step the current integer value by `direction * placeValue`.
   * Shift multiplies step by 10; Alt forces step of 1.
   */
  function stepAtSlot(currentValue, digits, slotIndex, direction, min, max, mods = {}) {
    const baseStep = mods.altKey ? 1 : placePower(digits, slotIndex);
    const step = mods.shiftKey ? Math.max(10, baseStep * 10) : baseStep;
    return clampInt((Number(currentValue) || 0) + direction * step, min, max);
  }

  return Object.freeze({
    clampInt,
    resolveDigits,
    formatPadded,
    firstSignificantIndex,
    placePower,
    replaceSlot,
    stepAtSlot
  });
})();

globalThis.__XenDigitMath = __XenDigitMath;

function __XenDigitInput({
  value,
  min = 0,
  max = 999,
  digits,
  onChange,
  onStepBoundary,
  onSlashKey,
  disabled = false,
  className = '',
  style = null,
  prefix = null,
  suffix = null,
  title,
  'aria-label': ariaLabel = 'Numeric value',
  ...rest
}) {
  const h = P.createElement;
  const slotCount = __XenDigitMath.resolveDigits(max, digits);
  const committed = __XenDigitMath.clampInt(value, min, max);
  const [focused, setFocused] = P.useState(false);
  const [activeSlot, setActiveSlot] = P.useState(slotCount - 1);
  const [draftText, setDraftText] = P.useState(null);
  const boxRef = P.useRef(null);

  // Sync out stale draft whenever the committed value changes externally while unfocused.
  P.useEffect(() => {
    if (!focused) setDraftText(null);
  }, [committed, focused]);

  // Keep activeSlot within bounds if `max` / `digits` changes dynamically.
  P.useEffect(() => {
    setActiveSlot(prev => Math.max(0, Math.min(slotCount - 1, prev)));
  }, [slotCount]);

  const displayText = draftText !== null && draftText.length === slotCount
    ? draftText
    : __XenDigitMath.formatPadded(committed, slotCount);
  const firstSig = __XenDigitMath.firstSignificantIndex(displayText);

  const commitDraft = () => {
    if (draftText === null) return;
    const clamped = __XenDigitMath.clampInt(Number(draftText), min, max);
    setDraftText(null);
    if (clamped !== committed) onChange?.(clamped);
  };

  const applyDigitChar = (digitChar, overrideSlot = null, advance = true) => {
    const slot = overrideSlot != null ? overrideSlot : activeSlot;
    const res = __XenDigitMath.replaceSlot(displayText, slot, digitChar, min, max);
    if (res.inRange) {
      setDraftText(null);
      if (res.clampedValue !== committed) onChange?.(res.clampedValue);
    } else {
      setDraftText(res.nextText);
    }
    if (advance) setActiveSlot(res.nextSlot);
  };

  const applyStep = (direction, mods = {}) => {
    const baseValue = draftText !== null ? Number(draftText) : committed;
    // Allow callers like Bars to transition below `min` (e.g. 1 -> 1/2) on ArrowDown.
    if (onStepBoundary && direction < 0 && baseValue <= min && activeSlot === slotCount - 1 && !mods.shiftKey) {
      if (onStepBoundary(direction)) {
        setDraftText(null);
        return;
      }
    }
    const next = __XenDigitMath.stepAtSlot(baseValue, slotCount, activeSlot, direction, min, max, mods);
    setDraftText(null);
    if (next !== committed) onChange?.(next);
  };

  const handlePointerDown = ev => {
    if (disabled || ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const digitEl = ev.target instanceof Element ? ev.target.closest('[data-xen-digit]') : null;
    if (digitEl) {
      const idx = Number(digitEl.getAttribute('data-xen-digit'));
      if (Number.isFinite(idx)) setActiveSlot(Math.max(0, Math.min(slotCount - 1, idx)));
    } else {
      const rect = ev.currentTarget.getBoundingClientRect();
      setActiveSlot((ev.clientX - rect.left) < rect.width * 0.5 ? 0 : slotCount - 1);
    }
    ev.currentTarget.focus({ preventScroll: true });
    setFocused(true);
  };

  const handleFocus = () => {
    if (disabled) return;
    setFocused(true);
    setActiveSlot(prev => Math.max(0, Math.min(slotCount - 1, prev)));
  };

  const handleBlur = () => {
    setFocused(false);
    commitDraft();
  };

  const handleKeyDown = ev => {
    if (disabled) return;
    const key = ev.key;
    if (/^[0-9]$/.test(key) && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault();
      ev.stopPropagation();
      applyDigitChar(key);
    } else if (key === '/' && onSlashKey) {
      ev.preventDefault();
      ev.stopPropagation();
      setDraftText(null);
      onSlashKey();
    } else if (key === 'ArrowLeft') {
      ev.preventDefault();
      ev.stopPropagation();
      setActiveSlot(prev => Math.max(0, prev - 1));
    } else if (key === 'ArrowRight') {
      ev.preventDefault();
      ev.stopPropagation();
      setActiveSlot(prev => Math.min(slotCount - 1, prev + 1));
    } else if (key === 'Home') {
      ev.preventDefault();
      ev.stopPropagation();
      setActiveSlot(0);
    } else if (key === 'End') {
      ev.preventDefault();
      ev.stopPropagation();
      setActiveSlot(slotCount - 1);
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      ev.preventDefault();
      ev.stopPropagation();
      applyStep(key === 'ArrowUp' ? 1 : -1, { shiftKey: ev.shiftKey, altKey: ev.altKey });
    } else if (key === 'Backspace') {
      ev.preventDefault();
      ev.stopPropagation();
      const prevSlot = Math.max(0, activeSlot - 1);
      setActiveSlot(prevSlot);
      applyDigitChar('0', prevSlot, false);
    } else if (key === 'Delete') {
      ev.preventDefault();
      ev.stopPropagation();
      applyDigitChar('0', activeSlot, false);
    } else if (key === 'Enter') {
      ev.preventDefault();
      ev.stopPropagation();
      commitDraft();
      ev.currentTarget.blur();
    } else if (key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      setDraftText(null);
      ev.currentTarget.blur();
    }
  };

  const handleWheel = ev => {
    if (disabled || !focused) return;
    ev.preventDefault();
    ev.stopPropagation();
    const dir = ev.deltaY < 0 ? 1 : ev.deltaY > 0 ? -1 : 0;
    if (dir !== 0) applyStep(dir, { shiftKey: ev.shiftKey, altKey: ev.altKey });
  };

  const defaultHint =
    'Click any digit (or the empty left slot) and type 0–9 · ←/→ switch digit · ↑/↓ or wheel adjust';

  const digitNodes = [];
  if (prefix) {
    digitNodes.push(h('span', { key: 'pre', className: 'xen-digit-affix', 'aria-hidden': 'true' }, prefix));
  }
  for (let i = 0; i < slotCount; i++) {
    const ch = displayText[i] || '0';
    const isLeading = i < firstSig;
    const isActive = focused && i === activeSlot;
    const cls =
      'xen-digit' +
      (isLeading ? ' is-leading-zero' : '') +
      (isActive ? ' is-active' : '');
    digitNodes.push(
      h('span', { key: 'd' + i, className: cls, 'data-xen-digit': String(i) }, ch)
    );
  }
  if (suffix) {
    digitNodes.push(h('span', { key: 'suf', className: 'xen-digit-affix', 'aria-hidden': 'true' }, suffix));
  }

  return h(
    'div',
    {
      ...rest,
      ref: boxRef,
      role: 'spinbutton',
      tabIndex: disabled ? -1 : 0,
      'aria-label': ariaLabel,
      'aria-valuemin': min,
      'aria-valuemax': max,
      'aria-valuenow': committed,
      'aria-disabled': disabled ? 'true' : undefined,
      'data-xen-digit-input': 'true',
      'data-xen-digit-value': String(committed),
      title: title || defaultHint,
      className:
        'xen-digit-field' +
        (focused ? ' is-focused' : '') +
        (disabled ? ' is-disabled' : '') +
        (draftText !== null ? ' is-draft' : '') +
        (className ? ' ' + className : ''),
      style: style || undefined,
      onPointerDown: handlePointerDown,
      onFocus: handleFocus,
      onBlur: handleBlur,
      onKeyDown: handleKeyDown,
      onKeyUp: ev => {
        if (focused) ev.stopPropagation();
      },
      onWheel: handleWheel
    },
    ...digitNodes
  );
}

globalThis.__XenDigitInput = __XenDigitInput;
