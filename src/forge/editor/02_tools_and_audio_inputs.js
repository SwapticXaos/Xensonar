/**
 * Spectral Forge — Tool Icon Assets, Audio Intake & Normalization Helpers
 *
 * Part of js-010-main-bundle. Provides embedded SVG tool icons, decoded audio
 * intake normalization, and sample-buffer preprocessing for Forge canvases.
 */

/* Icon Lab 01: exact accepted ORIGINAL custom artwork, S01 Studio Press / P01 Aerosol / E01 Cut Edge.
 * Inline SVG only; no external font/CDN, no runtime-injected content. */
const __XenForgeEraseTools = new Set([
  "brush",
  "hardBrush",
  "line",
  "harmonicBrush",
  "noiseBrush",
  "spray",
  "formant",
  "stamp",
  "dodgeBurn",
  "blurSharpen",
  "delaySmear",
  "threshold",
  "sourceTrace"
]);
const __XenForgeAcceptedIcons = {
  stamp:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="presentation" aria-hidden="true" focusable="false"><g stroke="currentColor" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"><path d="M28 24v-5c-5-2-7-6-6-10 1-5 5-7 10-7s9 2 10 7c1 4-1 8-6 10v5" fill="#9bc0dd"/><path d="M23 22h18l3 10-3 7H23l-3-7z" fill="#344762"/><path d="M16 40h32l6 9v6H10v-6z" fill="#d2e9ef"/><path d="M9 59h46" fill="none"/><path d="M20 48h24" fill="none" stroke="#2b688c" stroke-width="2.5"/></g></svg>',
  blurSharpen:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="presentation" aria-hidden="true" focusable="false"><defs><linearGradient id="xenSfBlurFade01" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c7fbff"/><stop offset=".55" stop-color="#8de6f7"/><stop offset="1" stop-color="#7cb4f1" stop-opacity=".12"/></linearGradient><filter id="xenSfBlurSoft01" x="-60%" y="-80%" width="220%" height="260%"><feGaussianBlur stdDeviation="3"/></filter></defs><path d="M8 50 L20 15 L31 38" fill="none" stroke="#dffbff" stroke-width="4.4" stroke-linejoin="miter" stroke-linecap="butt"/><path d="M30 38 C39 39 46 25 58 27" fill="none" stroke="#7cdff5" stroke-width="10" stroke-linecap="round" opacity=".62" filter="url(#xenSfBlurSoft01)"/><path d="M30 38 C39 39 46 25 58 27" fill="none" stroke="url(#xenSfBlurFade01)" stroke-width="3.5" stroke-linecap="round"/><path d="M32 32 C41 34 49 18 57 21 M31 44 C40 46 50 32 58 34" fill="none" stroke="#a7e7f5" stroke-width="2.4" stroke-linecap="round" opacity=".36"/></svg>',
  spray:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="presentation" aria-hidden="true" focusable="false"><g stroke="currentColor" stroke-width="3" stroke-linejoin="round"><rect x="23" y="23" width="23" height="35" rx="5" fill="#334a63"/><path d="M27 20v-7h15v7" fill="#a3bfce"/><path d="M30 11V7h10v4" fill="none"/><path d="M25 32h19M25 48h19" stroke-width="2" stroke="#8ee9e8"/><path d="M14 16l-7-4M12 25l-8 0M16 8l-3-6" stroke-linecap="round" fill="none" stroke="#a6e4f4"/><circle cx="7" cy="33" r="2" fill="#9ddfea" stroke="none"/><circle cx="6" cy="4" r="1.9" fill="currentColor" stroke="none"/></g></svg>',
  erase:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="presentation" aria-hidden="true" focusable="false"><g stroke="currentColor" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"><path d="M9 37L34 10c2-2 5-2 7 0l15 15c2 2 2 5 0 7L31 58H21L8 45c-2-2-2-5 1-8Z" fill="#b3d0e1"/><path d="M20 25l22 22-11 11H21L8 45c-2-2-2-5 1-8z" fill="#77d0e2"/><path d="M25 58h31" fill="none"/></g><path d="M17 35l9 9" stroke="#eaffff" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg>',
  morph:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="presentation" aria-hidden="true" focusable="false"><defs><linearGradient id="xenSfMorphBg01" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05112b"/><stop offset="1" stop-color="#0e2963"/></linearGradient><radialGradient id="xenSfMorphDome01" cx="42%" cy="44%" r="48%"><stop offset="0" stop-color="#38bdf8" stop-opacity=".36"/><stop offset=".55" stop-color="#2563eb" stop-opacity=".16"/><stop offset="1" stop-color="#05112b" stop-opacity="0"/></radialGradient><radialGradient id="xenSfMorphCore01" cx="50%" cy="52%" r="32%"><stop offset="0" stop-color="#020714" stop-opacity=".68"/><stop offset=".65" stop-color="#020714" stop-opacity=".32"/><stop offset="1" stop-color="#020714" stop-opacity="0"/></radialGradient><linearGradient id="xenSfMorphGold01" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe78a"/><stop offset=".5" stop-color="#ffc130"/><stop offset="1" stop-color="#e58805"/></linearGradient><clipPath id="xenSfMorphClip01"><rect width="64" height="64" rx="10"/></clipPath><filter id="xenSfMorphDrop01" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="0" stdDeviation="1.6" flood-color="#010510" flood-opacity=".98"/></filter></defs><g clip-path="url(#xenSfMorphClip01)"><rect width="64" height="64" fill="url(#xenSfMorphBg01)"/><rect width="64" height="64" fill="url(#xenSfMorphDome01)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M8 -4.8L8 -2.2L8 0.4L7.9 2.8L7.9 5.1L7.8 7.4L7.6 9.6L7.4 11.8L7.1 14.2L6.8 16.6L6.5 19.3L6.2 22.3L6 25.4L5.9 28.8L5.9 32.4L6 36.1L6.2 39.9L6.5 43.6L6.7 47.3L7 50.9L7.2 54.4L7.4 57.8L7.6 61.2L7.7 64.4L7.8 67.6M57.1 -4.3L57.2 -1.5L57.3 1.4L57.4 4.2L57.5 7L57.6 9.9L57.8 12.9L57.9 16L58 19.4L58.1 22.9L58.1 26.6L58.1 30.4L58 34.2L57.9 37.8L57.8 41.2L57.6 44.2L57.5 47L57.4 49.6L57.2 52L57.2 54.4L57.1 56.9L57.1 59.5L57 62.3L57 65.1L57 68" stroke="#2557b8" stroke-width="1.35" opacity=".72"/><path d="M18.1 -5.4L18.2 -3.1L18.2 -0.9L18.3 1.1L18.3 2.9L18.2 4.5L18 6.1L17.8 7.7L17.4 9.5L16.8 11.6L16.1 14.1L15.4 17.2L14.8 20.9L14.5 24.9L14.5 29.1L14.8 33.3L15.1 37.6L15.6 41.7L16 45.8L16.4 49.7L16.8 53.5L17.1 57.2L17.4 60.7L17.6 64.1L17.7 67.4M48.3 -4.8L48.4 -2.1L48.6 0.5L48.8 3L49 5.6L49.3 8.2L49.6 10.9L49.9 13.9L50.2 17.2L50.4 20.9L50.4 24.9L50.3 29.2L50.1 33.4L49.8 37.5L49.4 41.2L49.1 44.5L48.7 47.4L48.5 49.9L48.3 52.2L48.1 54.5L48 56.9L48 59.4L48 62.2L48 65L48 67.9" stroke="#4282e6" stroke-width="1.55" opacity=".82"/><path d="M28.3 -5.7L28.5 -3.5L28.6 -1.5L28.8 0.3L29.1 1.9L29.3 3.4L29.5 4.8L29.6 6.3L29.7 8L29.5 10.1L29.1 12.7L28.1 16.3L26.5 21.6L25.9 26.4L25.7 30.7L25.7 34.8L25.9 38.7L26.1 42.6L26.4 46.4L26.7 50.1L27 53.7L27.2 57.3L27.4 60.7L27.6 64.1L27.7 67.4M38.4 -5.4L38.6 -3L38.8 -0.8L39.1 1.3L39.5 3.3L39.9 5.3L40.3 7.3L40.8 9.6L41.2 12.2L41.5 15.4L41.7 19.2L41.5 23.4L40.9 28L40 32.4L39.2 36.5L38.5 40.2L38.1 43.5L37.8 46.6L37.6 49.5L37.6 52.5L37.6 55.4L37.7 58.4L37.7 61.4L37.8 64.5L37.9 67.6" stroke="#68aaf9" stroke-width="1.75" opacity=".88"/><path d="M-4.1 6.2L-1.1 5.9L1.9 5.4L4.9 4.9L7.9 4.4L11 3.7L14.1 3.1L17.2 2.5L20.4 2L23.6 1.6L26.8 1.4L30.1 1.5L33.2 1.7L36.3 2.1L39.3 2.7L42.3 3.3L45.2 3.9L48 4.5L50.8 5.1L53.7 5.6L56.5 6L59.4 6.3L62.3 6.5L65.2 6.7L68.1 6.8" stroke="#2c63c9" stroke-width="1.65" opacity=".84"/><path d="M-4.2 13.6L-1.3 13L1.6 12.3L4.6 11.4L7.5 10.3L10.5 9.2L13.7 8.1L16.9 7L20.2 6.1L23.7 5.5L27.2 5.2L30.7 5.4L34.2 6L37.4 6.9L40.5 8L43.4 9.3L46.1 10.5L48.8 11.5L51.5 12.5L54.2 13.2L56.9 13.8L59.7 14.2L62.5 14.4L65.3 14.6L68.2 14.8" stroke="#5395f6" stroke-width="1.95" opacity=".92"/><path d="M-4.5 22L-1.7 21.2L1.1 20.2L3.9 18.9L6.7 17.5L9.5 15.9L12.4 14.3L15.5 12.8L18.8 11.6L22.5 10.7L26.5 10.5L30.9 11.2L35 12.6L38.5 14.6L41.6 16.6L44.4 18.6L47 20.3L49.6 21.8L52.1 22.9L54.6 23.6L57.2 24L59.9 24.2L62.6 24.2L65.4 24.2L68.3 24.1" stroke="#8fd0ff" stroke-width="2.35"/><path d="M-4.6 31L-1.9 30.2L0.8 29.1L3.4 27.9L6 26.6L8.5 25.1L11.1 23.7L13.7 22.5L16.5 21.7L19.6 21.5L23.2 22.2L28.1 24L33.2 25.8L37.2 27.5L40.6 29.5L43.6 31.4L46.4 33.2L49.1 34.5L51.8 35.3L54.4 35.6L57.1 35.5L59.8 35.1L62.6 34.6L65.4 34.1L68.3 33.7" stroke="#e4f6ff" stroke-width="2.65"/><path d="M-4.6 40.5L-1.8 39.9L0.9 39.2L3.5 38.3L6.1 37.4L8.7 36.4L11.3 35.5L14 34.9L16.8 34.6L19.9 34.7L23.3 35.4L27 36.5L30.9 38L34.7 39.6L38.3 41.3L41.7 42.9L44.9 44.3L48 45.3L50.9 45.8L53.8 45.8L56.6 45.4L59.5 44.8L62.4 44.1L65.3 43.4L68.2 42.9" stroke="#bde4ff" stroke-width="2.45"/><path d="M-4.4 50.2L-1.5 49.8L1.3 49.4L4.1 49L6.8 48.5L9.6 48L12.4 47.5L15.2 47.2L18.1 47L21.2 47L24.3 47.3L27.6 47.8L30.9 48.6L34.3 49.5L37.6 50.5L40.9 51.5L44.1 52.3L47.2 52.8L50.2 53.1L53.2 53.1L56.2 52.9L59.2 52.6L62.2 52.2L65.1 51.8L68.1 51.5" stroke="#78b8fc" stroke-width="2.1" opacity=".95"/><path d="M-4.2 58.6L-1.3 58.5L1.6 58.3L4.5 58.1L7.4 57.8L10.3 57.6L13.2 57.4L16.1 57.2L19.1 57.1L22.1 57.1L25.2 57.1L28.3 57.3L31.4 57.6L34.5 58L37.7 58.4L40.8 58.8L43.9 59.1L47 59.4L50 59.5L53 59.6L56.1 59.6L59.1 59.5L62 59.4L65 59.2L68 59.2" stroke="#4783e0" stroke-width="1.75" opacity=".88"/></g><rect width="64" height="64" fill="url(#xenSfMorphCore01)"/><g filter="url(#xenSfMorphDrop01)" stroke-linejoin="miter" stroke-miterlimit="6"><path d="M36 29.2L43.2 24.9Q41.5 23.4 39.1 22.7Q44.4 23.5 51.5 21.3Q46.2 26.5 44.4 31.6Q44.9 29.1 44.4 26.9L37.2 31.2ZM35.8 37L40.1 44.2Q41.6 42.5 42.3 40.1Q41.5 45.4 43.7 52.5Q38.5 47.2 33.4 45.4Q35.9 45.9 38.1 45.4L33.8 38.2ZM28 36.8L20.8 41.1Q22.5 42.6 24.9 43.3Q19.6 42.5 12.5 44.7Q17.8 39.5 19.6 34.4Q19.1 36.9 19.6 39.1L26.8 34.8ZM28.2 29L23.9 21.8Q22.4 23.5 21.7 25.9Q22.5 20.6 20.3 13.5Q25.5 18.8 30.6 20.6Q28.1 20.1 25.9 20.6L30.2 27.8Z" fill="url(#xenSfMorphGold01)" stroke="#020714" stroke-width="2.4" paint-order="stroke"/><path d="M51.5 21.3Q44.4 23.5 39.1 22.7Q41.5 23.4 44.2 25.7ZM43.7 52.5Q41.5 45.4 42.3 40.1Q41.6 42.5 39.3 45.2ZM12.5 44.7Q19.6 42.5 24.9 43.3Q22.5 42.6 19.8 40.3ZM20.3 13.5Q22.5 20.6 21.7 25.9Q22.4 23.5 24.7 20.8Z" fill="#fffbe8" opacity=".82"/><path d="M32 27.4L34.9 15.6Q32.1 15.8 29.4 17.1Q34.6 13.4 38.8 5.6Q38.9 14.5 41.8 20.2Q40 17.8 37.6 16.2L34.6 28.1ZM37.6 33L49.4 35.9Q49.2 33.1 47.9 30.4Q51.6 35.6 59.4 39.8Q50.5 39.9 44.8 42.8Q47.2 41 48.8 38.6L36.9 35.6ZM32 38.6L29.1 50.4Q31.9 50.2 34.6 48.9Q29.4 52.6 25.2 60.4Q25.1 51.5 22.2 45.8Q24 48.2 26.4 49.8L29.4 37.9ZM26.4 33L14.6 30.1Q14.8 32.9 16.1 35.6Q12.4 30.4 4.6 26.2Q13.5 26.1 19.2 23.2Q16.8 25 15.2 27.4L27.1 30.4Z" fill="url(#xenSfMorphGold01)" stroke="#020714" stroke-width="2.6" paint-order="stroke"/><path d="M38.8 5.6Q34.6 13.4 29.4 17.1Q32.1 15.8 36.4 15.5ZM59.4 39.8Q51.6 35.6 47.9 30.4Q49.2 33.1 49.5 37.4ZM25.2 60.4Q29.4 52.6 34.6 48.9Q31.9 50.2 27.6 50.5ZM4.6 26.2Q12.4 30.4 16.1 35.6Q14.8 32.9 14.5 28.6Z" fill="#fffce8" opacity=".88"/><path d="M32.5 32.5L32.8 32.6L33.1 32.8L33.4 33.2L33.4 33.7L33.3 34.3L32.9 34.9L32.3 35.3L31.5 35.5L30.7 35.4L29.8 35L29.1 34.3L28.6 33.3L28.4 32.2L28.7 31L29.3 29.9L30.4 29L31.7 28.5L33.2 28.4L34.7 28.8L36.1 29.7L37.1 31.1L37.7 32.8L37.7 34.6L37.1 36.5L35.9 38.1L34.1 39.2" fill="none" stroke="#020714" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.5 32.5L32.8 32.6L33.1 32.8L33.4 33.2L33.4 33.7L33.3 34.3L32.9 34.9L32.3 35.3L31.5 35.5L30.7 35.4L29.8 35L29.1 34.3L28.6 33.3L28.4 32.2L28.7 31L29.3 29.9L30.4 29L31.7 28.5L33.2 28.4L34.7 28.8L36.1 29.7L37.1 31.1L37.7 32.8L37.7 34.6L37.1 36.5L35.9 38.1L34.1 39.2" fill="none" stroke="#f59e0b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.5 32.5L32.8 32.6L33.1 32.8L33.4 33.2L33.4 33.7L33.3 34.3L32.9 34.9L32.3 35.3L31.5 35.5L30.7 35.4L29.8 35L29.1 34.3L28.6 33.3L28.4 32.2L28.7 31L29.3 29.9L30.4 29L31.7 28.5L33.2 28.4L34.7 28.8L36.1 29.7L37.1 31.1L37.7 32.8L37.7 34.6L37.1 36.5L35.9 38.1L34.1 39.2" fill="none" stroke="#fffbe6" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32.2" cy="32.8" r="1.65" fill="#fffef2"/></g></g><rect x=".75" y=".75" width="62.5" height="62.5" rx="9.5" fill="none" stroke="#60a5fa" stroke-opacity=".42" stroke-width="1.5"/></svg>'
};
function __XenForgeSvgIcon(/** @type {string} */ svg, /** @type {string} */ label) {
  return u.jsx("span", {
    className: "xen-forge-vector-icon",
    style: {
      display: "block",
      width: 28,
      height: 28,
      flexShrink: 0,
      lineHeight: 0,
      pointerEvents: "none"
    },
    "data-xen-forge-icon": label,
    "aria-hidden": !0,
    dangerouslySetInnerHTML: {
      __html: svg.replace("<svg ", '<svg style="width:100%;height:100%;display:block" ')
    }
  });
}
function __XenForgeToolIcon(tool) {
  return __XenForgeAcceptedIcons[tool.id]
    ? __XenForgeSvgIcon(__XenForgeAcceptedIcons[tool.id], tool.id)
    : tool.icon;
}
function __XenForgeEraseIcon() {
  return __XenForgeSvgIcon(__XenForgeAcceptedIcons.erase, "erase");
}

const a4e = [
  { id: "brush", icon: "🖌️", label: "Soft Brush", shortcut: "B" },
  { id: "hardBrush", icon: "✏️", label: "Hard Brush", shortcut: "H" },
  { id: "line", icon: "📐", label: "Line", shortcut: "L" },
  { id: "harmonicBrush", icon: "🎵", label: "Harmonic Brush", shortcut: "A" },
  { id: "noiseBrush", icon: "🌊", label: "Noise Brush", shortcut: "N" },
  { id: "spray", icon: "💨", label: "Spray", shortcut: "S" },
  { id: "formant", icon: "🗣️", label: "Vocal-Band Brush", shortcut: "F" },
  { id: "stamp", icon: "📋", label: "Stamp", shortcut: "T" },
  { id: "morph", icon: "🌀", label: "Morph", shortcut: "M" },
  { id: "smudge", icon: "🫟", label: "Smudge", shortcut: "J" },
  { id: "dodgeBurn", icon: "☀️", label: "Dodge / Burn", shortcut: "D" },
  { id: "blurSharpen", icon: "≋", label: "Blur / Sharpen", shortcut: "K" },
  { id: "delaySmear", icon: "⟿", label: "Delay Smear", shortcut: "Y" }
];
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const y4e = new Set([
    "brush",
    "harmonicBrush",
    "line",
    "noiseBrush",
    "smudge",
    "dodgeBurn",
    "blurSharpen",
    "delaySmear",
    "threshold",
    "sourceTrace"
  ]),
  S4e = [
    { id: "push", label: "Warp" },
    { id: "bloat", label: "Bulge" },
    { id: "pinch", label: "Pinch" },
    { id: "twirlCW", label: "Swirl ↻" },
    { id: "twirlCCW", label: "Swirl ↺" }
  ];
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const PE = (/** @type {Xen.FieldInput} */ e) => {
    e.currentTarget.blur();
  },
  tA = { tabIndex: -1, onPointerUp: PE, onMouseUp: (/** @type {Xen.FieldInput} */ e) => e.currentTarget.blur() };
/* xen-lazy:lab */
function n_(/** @type {AudioBuffer} */ e, /** @type {number} */ t) {
  const { length: n, numberOfChannels: r } = e,
    a = new Float32Array(n);
  if (r <= 0) return a;
  const o = e.getChannelData(Math.max(0, Math.min(r - 1, t)));
  return (a.set(o), a);
}
function k4e(/** @type {AudioBuffer} */ e) {
  const { numberOfChannels: t, length: n } = e,
    r = new Float32Array(n);
  for (let a = 0; a < t; a++) {
    const o = e.getChannelData(a);
    for (let i = 0; i < n; i++) r[i] += o[i] / t;
  }
  return r;
}
function P4e(/** @type {Float32Array} */ e, /** @type {Float32Array} */ t) {
  const n = Math.min(e.length, t.length),
    r = new Float32Array(n),
    a = new Float32Array(n);
  for (let o = 0; o < n; o++) {
    const i = e[o] ?? 0,
      s = t[o] ?? 0;
    ((r[o] = (i + s) * 0.5), (a[o] = (i - s) * 0.5));
  }
  return { mid: r, side: a };
}
function I4e(/** @type {number} */ e) {
  const t = new Float32Array(e);
  for (let n = 0; n < e; n++) t[n] = 0.5 * (1 - Math.cos((2 * Math.PI * n) / Math.max(1, e - 1)));
  return t;
}
function E4e(/** @type {Float32Array} */ e, t = 1024) {
  const n = new Float32Array(t);
  if (e.length === 0) return n;
  for (let r = 0; r < t; r++) {
    const a = Math.floor((r / t) * e.length),
      o = Math.max(a + 1, Math.floor(((r + 1) / t) * e.length));
    let i = 0;
    for (let s = a; s < o && s < e.length; s++) {
      const l = Math.abs(e[s] ?? 0);
      l > i && (i = l);
    }
    n[r] = i;
  }
  return n;
}
function F4e(/** @type {Float32Array} */ e, /** @type {Float32Array} */ t, n = 1024) {
  const r = new Float32Array(n);
  if (e.length === 0 || t.length === 0) return r;
  for (let a = 0; a < n; a++) {
    const o = Math.floor((a / n) * e.length),
      i = Math.max(o + 1, Math.floor(((a + 1) / n) * e.length));
    let s = 0,
      l = 0,
      c = 0;
    for (let d = o; d < i && d < e.length && d < t.length; d++) {
      const p = e[d] ?? 0,
        f = t[d] ?? 0;
      ((s += p * p), (l += f * f), c++);
    }
    if (c > 0) {
      const d = Math.sqrt(s / c),
        p = Math.sqrt(l / c);
      r[a] = clampNumLo(p / Math.max(1e-4, d + p), 0, 1);
    }
  }
  return r;
}
function QU(/** @type {Float32Array} */ e, t = -160) {
  let n = -160;
  for (let o = 0; o < e.length; o++) e[o] > n && (n = e[o]);
  const r = n > -159 ? n - 85 : t,
    a = new Float32Array(e.length);
  for (let o = 0; o < e.length; o++) {
    let i = (e[o] - r) / Math.max(1, n - r);
    ((i = Math.max(0, Math.min(1, i))), (i = Math.pow(i, 0.78)), i < 0.02 && (i = 0), (a[o] = i));
  }
  return a;
}
async function UU(/** @type {Xen.SourceAsset} */ e, /** @type {number} */ t, /** @type {number} */ n, r) {
  const a = e.monoSamples,
    o = e.sampleRate,
    i = Math.max(0.05, e.importDurationSec),
    s = Math.max(0, Math.floor(e.importStartSec * o)),
    l = Math.min(a.length - s, Math.floor(i * o)),
    c = 2048,
    d = c / 2,
    p = I4e(c),
    f = new Float32Array(t * n);
  f.fill(-160);
  for (let b = 0; b < t; b++) {
    const y = (b / Math.max(1, t - 1)) * i;
    if (y > i || l <= 0) {
      b % 24 === 0 && (r?.(b / Math.max(1, t - 1)), await new Promise((w) => setTimeout(w, 0)));
      continue;
    }
    const x = s + Math.floor(y * o),
      A = new Float32Array(c);
    for (let w = 0; w < c; w++) {
      const R = x - d + w,
        k = R - s,
        I = k >= 0 && k < l && R < a.length ? a[R] : 0;
      A[w] = I * p[w];
    }
    const M = ah(A),
      v = o / c;
    for (let w = 0; w < n; w++) {
      const R = hs(w, n);
      if (R >= o * 0.5) continue;
      const k = R / v,
        I = Math.floor(k),
        E = Math.min(M.length - 1, I + 1),
        F = k - I,
        L = M[I] ?? 0,
        B = M[E] ?? 0,
        O = L + (B - L) * F;
      f[w * t + b] = 20 * Math.log10(O + 1e-9);
    }
    b % 24 === 0 && (r?.(b / Math.max(1, t - 1)), await new Promise((w) => setTimeout(w, 0)));
  }
  return (r?.(1), f);
}
function KU(/** @type {Xen.SourceAsset} */ e, /** @type {number} */ t) {
  const n = new Float32Array(t),
    r = e.sampleRate,
    a = Math.max(0.05, e.importDurationSec),
    o = Math.max(0, Math.floor(e.importStartSec * r)),
    i = Math.min(e.monoSamples.length - o, Math.floor(a * r));
  if (i <= 0) return n;
  let s = 0;
  const l = Math.max(32, Math.floor((a * r) / Math.max(1, t)));
  for (let d = 0; d < t; d++) {
    const f = (d / Math.max(1, t - 1)) * a;
    if (f > a) {
      n[d] = 0;
      continue;
    }
    const b = o + Math.floor(f * r),
      g = Math.max(o, b - Math.floor(l * 0.5)),
      y = Math.min(o + i, b + Math.floor(l * 0.5));
    let x = 0,
      A = 0,
      M = 0;
    for (let R = g; R < y; R++) {
      const k = e.monoSamples[R] ?? 0,
        I = Math.abs(k);
      (I > x && (x = I), (A += k * k), M++);
    }
    const v = M > 0 ? Math.sqrt(A / M) : 0,
      w = Math.max(0, x - s * 0.84) + v * 0.22;
    ((n[d] = w), (s = x));
  }
  let c = 0;
  for (let d = 0; d < n.length; d++) n[d] > c && (c = n[d]);
  if (c > 1e-6) for (let d = 0; d < n.length; d++) n[d] = Math.pow(clampNumLo(n[d] / c, 0, 1), 0.8);
  return n;
}
async function T4e(e, t) {
  const a = await UU(e, 4096, 256, (s) => t?.(s * 0.86)),
    o = QU(a),
    i = KU(e, 4096);
  return (t?.(1), { width: 4096, height: 256, data: o, transientEnvelope: i });
}
async function av(e, t) {
  const n = await T4e(e, t);
  return { ...e, analysisCache: n };
} // F3.5.1: replace legacy FLAC/audio preload without changing the exported audio-source contract.
async function Cg(/** @type {File} */ file, onProgress) {
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) throw new Error("AudioContext unavailable.");
  // A compressed file's byte length is not its decoded PCM footprint.
  // FLAC STREAMINFO (when present) gives an exact frame count before full decoding.
  if (/\.flac$/i.test(file.name) || /flac/i.test(file.type || "")) {
    const header = new Uint8Array(
      await file.slice(0, Math.min(65536, file.size || 65536)).arrayBuffer()
    );
    let off = 0;
    while (
      off + 10 <= header.length &&
      header[off] === 0x49 &&
      header[off + 1] === 0x44 &&
      header[off + 2] === 0x33
    ) {
      if ((header[off + 6] | header[off + 7] | header[off + 8] | header[off + 9]) & 0x80) break;
      const sz =
        ((header[off + 6] & 0x7f) << 21) |
        ((header[off + 7] & 0x7f) << 14) |
        ((header[off + 8] & 0x7f) << 7) |
        (header[off + 9] & 0x7f);
      const next = off + 10 + sz + (header[off + 5] & 0x10 ? 10 : 0);
      if (next <= off || next >= header.length) break;
      off = next;
    }
    if (
      off + 42 <= header.length &&
      String.fromCharCode(...header.subarray(off, off + 4)) === "fLaC" &&
      (header[off + 4] & 0x7f) === 0 &&
      ((header[off + 5] << 16) | (header[off + 6] << 8) | header[off + 7]) >= 34
    ) {
      const sampleRate =
        (header[off + 18] << 12) | (header[off + 19] << 4) | (header[off + 20] >> 4);
      const channels = ((header[off + 20] >> 1) & 7) + 1;
      const frames =
        (header[off + 21] & 15) * 0x100000000 +
        header[off + 22] * 0x1000000 +
        header[off + 23] * 0x10000 +
        header[off + 24] * 0x100 +
        header[off + 25];
      // Web Audio decodes into AudioContext sample rate (~48 kHz), and STAB-02 keeps peak copies to channels + 2.
      const decodedFrames = sampleRate > 48000 ? frames * (48000 / sampleRate) : frames;
      if (decodedFrames > 0 && decodedFrames * 4 * (channels + 2) > 768 * 1024 * 1024) {
        throw new Error(
          "This FLAC file may require too much decoded memory. Prepare a shorter excerpt before importing."
        );
      }
    }
  }
  const ctx = new AudioContextCtor();
  try {
    onProgress?.(0.08);
    const decoded = globalThis.__XenAudioDecode?.decode
      ? await globalThis.__XenAudioDecode.decode(file, { ctx, name: file.name, type: file.type })
      : await ctx.decodeAudioData(await file.arrayBuffer());
    onProgress?.(0.32);
    const channels = decoded.numberOfChannels;
    const length = decoded.length;
    if (!channels || !length || !Number.isFinite(length))
      throw new Error("Audio file contains no decodable samples.");
    let /** @type {Float32Array} */ mono, /** @type {Float32Array} */ left, /** @type {Float32Array} */ right, /** @type {Float32Array} */ mid, /** @type {Float32Array} */ side;
    if (channels === 2) {
      /* STAB-02: left / right ARE the decoded channels (read-only audio arrays, like every asset channel): no second copy of the
         file next to the decoder's (the import peak was AudioBuffer + 4 copies, now AudioBuffer + mono + side). */
      left = decoded.getChannelData(0);
      right = decoded.getChannelData(1);
      mono = new Float32Array(length);
      side = new Float32Array(length);
      const l = left,
        r = right;
      // One pass instead of five, periodically yield so UI can respond.
      for (let start = 0; start < length; start += 262144) {
        const end = Math.min(length, start + 262144);
        for (let i = start; i < end; i++) {
          const a = l[i],
            b = r[i];
          mono[i] = a * 0.5 + b * 0.5;
          side[i] = (a - b) * 0.5;
        }
        if (end < length) await new Promise((resolve) => setTimeout(resolve, 0));
      }
      mid = mono; // identical stereo mid and averaged mono; both are read-only audio arrays
    } else if (channels === 1) {
      // Mono audio: mono, left, right, and mid are identical read-only views; side is zero.
      mono = decoded.getChannelData(0); // STAB-02: the decoded channel itself, not a copy
      left = mono;
      right = mono;
      mid = mono;
      side = new Float32Array(length);
    } else {
      // Retain legacy channel semantics for multichannel (>2) imports.
      mono = k4e(decoded);
      left = n_(decoded, 0);
      right = n_(decoded, 1);
      const stereo = P4e(left, right);
      mid = stereo.mid;
      side = stereo.side;
    }
    const waveformPreview = E4e(mono, 1024);
    const stereoWidthPreview = F4e(mid, side, 1024);
    return {
      kind: "audio",
      fileName: file.name,
      monoSamples: mono,
      leftSamples: left,
      rightSamples: right,
      midSamples: mid,
      sideSamples: side,
      sampleRate: decoded.sampleRate,
      originalDuration: decoded.duration,
      channelCount: channels,
      importStartSec: 0,
      importDurationSec: Math.min(decoded.duration, Ar),
      waveformPreview,
      stereoWidthPreview
    };
  } finally {
    try {
      await ctx.close();
    } catch (_) {
      /* one failed decoder must not block the next import */
    }
  }
}
function sg(e, t) {
  const n = Math.max(0.05, Math.min(t.durationSec ?? Ar, e.originalDuration)),
    r = Math.max(0, e.originalDuration - n),
    a = clampNumLo(t.startSec, 0, r),
    o = Math.max(0.05, e.originalDuration - a),
    i = Math.max(0.05, Math.min(n, o));
  return { ...e, importStartSec: a, importDurationSec: i, analysisCache: void 0 };
}
function L4e(/** @type {CanvasRenderingContext2D} */ e, /** @type {Xen.SourceAsset} */ t, n, r, a = "window") {
  (e.clearRect(0, 0, n, r), (e.fillStyle = "#060913"), e.fillRect(0, 0, n, r));
  const o = t?.waveformPreview?.length
      ? t.waveformPreview
      : E4e(
          t?.monoSamples?.length
            ? t.monoSamples
            : t?.leftSamples?.length
              ? t.leftSamples
              : new Float32Array(1024),
          1024
        ),
    i = r * 0.5;
  if (
    ((e.strokeStyle = "rgba(148, 163, 184, 0.9)"),
    (e.lineWidth = 1),
    e.beginPath(),
    e.moveTo(0, i),
    e.lineTo(n, i),
    e.stroke(),
    a === "window")
  ) {
    const s = t.originalDuration > 0 ? t.importStartSec / t.originalDuration : 0,
      l =
        t.originalDuration > 0 ? (t.importStartSec + t.importDurationSec) / t.originalDuration : 1,
      c = Math.floor(s * n),
      d = Math.ceil(l * n);
    ((e.fillStyle = "rgba(34, 211, 238, 0.12)"),
      e.fillRect(c, 0, Math.max(2, d - c), r),
      (e.strokeStyle = "rgba(34, 211, 238, 0.8)"),
      (e.lineWidth = 1.5),
      e.strokeRect(c + 0.5, 0.5, Math.max(1, d - c - 1), r - 1));
  }
  ((e.strokeStyle = "rgba(248, 250, 252, 0.92)"), (e.lineWidth = 1), e.beginPath());
  for (let s = 0; s < n; s++) {
    const l = Math.min(o.length - 1, Math.floor((s / n) * o.length)),
      c = o[l] ?? 0,
      d = i - c * (r * 0.42),
      p = i + c * (r * 0.42);
    (e.moveTo(s + 0.5, d), e.lineTo(s + 0.5, p));
  }
  e.stroke();
}
async function PB(e, /** @type {Xen.SpectralGrid | ph} */ t, n, r) {
  const a = typeof n == "function" || !n ? { readMode: "legacy" } : n,
    o = typeof n == "function" ? n : r,
    i = a.readMode ?? "legacy";
  t.clear();
  const s = t.width,
    l = t.height,
    c = await UU(e, s, l, (f) => o?.(0.08 + f * 0.7)),
    d = QU(c),
    p = KU(e, s);
  for (let f = 0; f < l; f++) {
    const b = Math.max(0.15, Math.min(0.95, 0.88 - (f / Math.max(1, l - 1)) * 0.55));
    for (let g = 0; g < s; g++) {
      const y = f * s + g,
        x = d[y] ?? 0,
        A = g > 0 ? (d[y - 1] ?? x) : x,
        M = g < s - 1 ? (d[y + 1] ?? x) : x,
        v = f > 0 ? (d[y - s] ?? x) : x,
        w = f < l - 1 ? (d[y + s] ?? x) : x,
        R = p[g] ?? 0,
        k = Math.max(0, Math.abs(x - A) * 0.7 + Math.abs(M - x) * 0.7),
        I = Math.max(0, x - (v + w) * 0.5),
        E = clampNumLo(Math.pow(clampNumLo(I * 1.8 + k * 0.95, 0, 1), 0.82) * (0.3 + R * 0.82 + x * 0.28), 0, 1),
        F = clampNumLo(x * 0.62 + E * 0.86, 0, 1),
        L = i === "legacy" ? x : i === "transient" ? E : F;
      if (((t.data[y] = L), L > 0.001)) {
        const B = i === "legacy" ? 0 : i === "transient" ? 0.24 : 0.12;
        t.grainData[y] = clampNumLo(b - B * R - B * 0.75 * I + x * 0.06, 0.05, 0.95);
      } else t.grainData[y] = 0.5;
    }
    f % 24 === 0 &&
      (o?.(0.78 + 0.22 * (f / Math.max(1, l - 1))), await new Promise((g) => setTimeout(g, 0)));
  }
  return (
    o?.(1),
    {
      originalDuration: e.originalDuration,
      importedDuration: e.importDurationSec,
      sampleRate: e.sampleRate,
      importStartSec: e.importStartSec
    }
  );
}
function D4e(/** @type {boolean} */ e) {
  return e ? "Body active" : "Body inactive";
}
const _M = 512,
  zM = 2048;
function N4e(e) {
  if (e instanceof Float32Array) return e;
  if (ArrayBuffer.isView(e)) {
    const t = e;
    return new Float32Array(t.buffer.slice(t.byteOffset, t.byteOffset + t.byteLength));
  }
  return e instanceof ArrayBuffer
    ? new Float32Array(e)
    : Array.isArray(e)
      ? new Float32Array(e.map((t) => Number(t) || 0))
      : new Float32Array(zM * _M * 2);
}
function O4e(/** @type {Float32Array} */ e, t = _M) {
  const n = Math.max(1, Math.round(Number.isFinite(t) ? t : _M)),
    r = e.length >= zM * n * 2 ? e.length / 2 : e.length,
    a = r > 0 && r % n === 0 ? r / n : zM;
  return Math.max(8, Math.round(a));
}
function _4e(/** @type {Float32Array} */ e, t = {}) {
  const n = Math.max(1, Math.round(Number.isFinite(t.height ?? NaN) ? Number(t.height) : _M)),
    r = t.widthMode ?? "inferred-width",
    a = Math.max(8, Math.round(Number.isFinite(t.fixedWidth ?? NaN) ? Number(t.fixedWidth) : zM));
  return { width: r === "legacy-fixed-width" ? a : O4e(e, n), height: n, widthMode: r };
}
function TR(e, t = {}) {
  const n = N4e(e.spectralSnapshot),
    w = e.spectralWidth,
    h = e.spectralHeight;
  const explicit =
    Number.isSafeInteger(w) &&
    w >= 8 &&
    w <= 8192 &&
    Number.isSafeInteger(h) &&
    h >= 2 &&
    h <= 2048 &&
    n.length === w * h * 2;
  const r = explicit ? { width: w, height: h } : _4e(n, t),
    a = /** @type {any} */ (new ph(r.width, r.height));
  a.restoreData(n);
  a.melodicCarrier = e.melodicCarrier ?? null;
  return __forgeDetuneRenderGrid(a, e.carrierDetune);
}
const z4e = 6;
function j4e(e) {
  return (
    (Math.max(1, Math.min(32, Math.round(e.bars || 4))) *
      Math.max(1, Math.min(16, Math.round(e.beatsPerBar || 4))) *
      60) /
    Math.max(1, e.bpm || 108)
  );
}
function G4e(/** @type {import('../../ts/forge/hearing').HearingRequest} */ e) {
  return (
    e.valueSource ??
    (e.selectionOverride || e.synthLabOverride || e.harmonicXploreOverride
      ? "right-override"
      : "stored-entry")
  );
}
function $U(/** @type {string} */ e) {
  return e === "right-override" ? "right-hand device settings" : "saved entry values";
}
function H4e(/** @type {string} */ e, t) {
  const n = mo(e);
  return t && UQ(e, t)
    ? t
    : n.bodySourceModes.includes("neutral_pigment")
      ? "neutral_pigment"
      : (n.bodySourceModes[0] ?? "neutral_pigment");
}
function V4e(e) {
  return !!(
    e?.machineId ||
    e?.bodySourceMode ||
    e?.presetId ||
    Object.keys(e?.paramsPatch ?? {}).length > 0
  );
}
function W4e(e) {
  const t = F0({
    machineId: e.machineId,
    source: e.valueSource === "right-override" ? "user" : "project"
  });
  if (!V4e(e.sourceSelection)) return t;
  const n = F0(e.sourceSelection),
    r = ZS(n);
  return F0(
    {
      machineId: e.machineId,
      bodySourceMode: n.bodySourceMode,
      presetId: t.presetId,
      paramsPatch: r,
      updatedAt: n.updatedAt ?? Date.now(),
      source: e.valueSource === "right-override" ? "user" : "project"
    },
    t
  );
}
/** @param {import('../../ts/forge/hearing').HearingRequest} e @returns {import('../../ts/forge/hearing').HearingContext} */
function IB(e) {
  const t = mo(e.machineId),
    n = G4e(e),
    r = W4e({
      machineId: e.machineId,
      sourceSelection:
        n === "right-override"
          ? (e.selectionOverride ?? null)
          : (e.snapshot.carrierIntegralSelection ?? null),
      valueSource: n
    }),
    a = H4e(e.machineId, e.bodySourceMode ?? r.bodySourceMode),
    o = ZS(r),
    i = QQ({ machineId: e.machineId, bodySourceMode: a, params: o }),
    s = Rg(
      n === "right-override"
        ? (e.synthLabOverride ?? e.snapshot.carrierIntegralSynthLab ?? null)
        : (e.snapshot.carrierIntegralSynthLab ?? null)
    ),
    l =
      n === "right-override"
        ? oi(
            e.harmonicXploreOverride ?? e.snapshot.carrierIntegralHarmonicXplore ?? null,
            NM(e.synthLabOverride ?? e.snapshot.carrierIntegralSynthLab ?? null)
          )
        : oi(
            e.snapshot.carrierIntegralHarmonicXplore ?? null,
            NM(e.snapshot.carrierIntegralSynthLab ?? null)
          ),
    c = Math.max(1, e.previewBpm ?? e.snapshot.materialExport.bpm),
    d = Math.max(0, Math.min(1, e.previewGain ?? 0.72)),
    p = Math.pow(2, (e.previewPitchSemitones ?? 0) / 12),
    f = !!e.loopPreview,
    b = Number.isFinite(e.renderDurationSec)
      ? Math.max(0.25, Math.min(32, /** @type {number} */ (e.renderDurationSec)))
      : j4e({
          bars: e.snapshot.materialExport.bars,
          beatsPerBar: e.snapshot.materialExport.beatsPerBar,
          bpm: c
        }),
    g = Math.max(0.35, Math.min(b, e.maxPreviewDurationSec ?? z4e));
  return {
    machine: t,
    machineId: e.machineId,
    valueSource: n,
    valueSourceLabel: $U(n),
    auditionSelection: r,
    bodySourceMode: a,
    carrierIntegralParams: o,
    routeSignature: i,
    synthLab: s,
    harmonicXplore: l,
    previewBpm: c,
    previewGain: d,
    previewPitchRatio: p,
    loopPreview: f,
    durationSec: b,
    previewDurationSec: g
  };
}
function EB(e) {
  return {
    projectName: e.projectName,
    machineId: e.machineId,
    machineLabel: e.machineLabel,
    bodySourceMode: e.bodySourceMode,
    routeSummary: e.routeSummary,
    durationSec: e.durationSec,
    previewDurationSec: e.previewDurationSec,
    valueSource: e.valueSource
  };
}
const q4e = "carrier-integral-machine-capabilities-single-antonia-3.2.91-7.7.74",
  Q4e = "antonia-bert-cecilia-experimental-carrier-readings",
  U4e = ["branch-a-line-traffic", "branch-b573-synth-window", "branch-c-interval-body"];
function XU(e) {
  return U4e.includes(e);
}
function K4e(e) {
  return e === "raw-darkpsy-oscillator" ||
    e === "harmonic-xplore-direct-carrier" ||
    e === "spektral-synthese-body"
    ? "raw-material-body"
    : XU(e)
      ? "synthetic-root-follow-config-body"
      : "unsupported-body";
}
function $4e(/** @type {string} */ e) {
  switch (e) {
    case "raw-material-body":
      return "raw-oscillator-carrier";
    case "synthetic-root-follow-config-body":
      return "synthetic-root-follow-config";
    default:
      return "unsupported-source";
  }
}
function X4e(/** @type {string} */ e) {
  switch (e) {
    case "raw-material-body":
      return "raw-rendered-audio-material";
    case "synthetic-root-follow-config-body":
      return "synthetic-root-follow-config";
    default:
      return "unsupported";
  }
}
function Y4e(/** @type {string} */ e) {
  switch (e) {
    case "raw-material-body":
      return "raw-spectral-buffer";
    case "synthetic-root-follow-config-body":
      return "root-follow-config-buffer";
    default:
      return "none";
  }
}
function J4e(e) {
  return e === "raw-darkpsy-oscillator"
    ? "raw-material-body-reading"
    : e === "harmonic-xplore-direct-carrier" || e === "spektral-synthese-body"
      ? "harmonic-ratio-carrier-reading"
      : "experimental-carrier-reading";
}
function Z4e(e) {
  switch (e) {
    case "branch-c-interval-body":
      return "implemented-branch-c-carrier-loop-body-adapter";
    case "branch-b573-synth-window":
      return "implemented-branch-b573-window-prism-adapter";
    case "branch-a-line-traffic":
      return "planned-distinct-line-adapter";
    case "legacy-supernote-5.69":
      return "not-applicable";
    case "harmonic-xplore-direct-carrier":
    case "spektral-synthese-body":
      return "direct-ratio-body-family";
    default:
      return "not-applicable";
  }
}
function e3e(e) {
  switch (e) {
    case "branch-c-interval-body":
      return "branch-c-interval-window-body-plan";
    case "branch-b573-synth-window":
      return "branch-b573-synth-window-body-plan";
    case "branch-a-line-traffic":
      return "branch-a-line-traffic-plan";
    case "legacy-supernote-5.69":
      return null;
    case "raw-darkpsy-oscillator":
    case "harmonic-xplore-direct-carrier":
    case "spektral-synthese-body":
      return "raw-material-body";
    default:
      return null;
  }
}
function t3e(e) {
  switch (e) {
    case "branch-c-interval-body":
      return "cecilia-version-preview-candidate";
    case "branch-b573-synth-window":
      return "bert-window-prism-preview-candidate";
    case "branch-a-line-traffic":
      return "future-adapter-preview-candidate";
    case "legacy-supernote-5.69":
      return "separate-body-preview";
    case "raw-darkpsy-oscillator":
    case "harmonic-xplore-direct-carrier":
    case "spektral-synthese-body":
      return "separate-body-preview";
    default:
      return "none";
  }
}
function n3e(e) {
  switch (e) {
    case "branch-c-interval-body":
      return "first-adapter-not-exclusive-owner";
    case "branch-a-line-traffic":
    case "branch-b573-synth-window":
      return "future-adapter-peer";
    case "legacy-supernote-5.69":
      return "separate-body-family-not-carrier-loop-body";
    case "raw-darkpsy-oscillator":
    case "harmonic-xplore-direct-carrier":
    case "spektral-synthese-body":
      return "separate-body-family-not-carrier-loop-body";
    default:
      return "no-ownership";
  }
}
function r3e(e) {
  switch (e) {
    case "branch-a-line-traffic":
      return "Antonia uses the Branch-A line-traffic reading as the single active Antonia variance reference; it is not folded into Bert or Cecilia.";
    case "branch-c-interval-body":
      return "Cecilia remains the first CarrierLoopBody curve adapter/audition path; Antonia and Bert remain peer readings with their own strategies.";
    case "legacy-supernote-5.69":
      return "The 5.69 direct route remains legacy/compatibility material and is not exposed as the active Antonia.";
    case "branch-b573-synth-window":
      return "Bert remains a stretch/prism reading with its own LocalField window strategy.";
    case "raw-darkpsy-oscillator":
      return "Pure Dieter remains a raw material body family and is not folded into Antonia/Bert/Cecilia.";
    case "harmonic-xplore-direct-carrier":
      return "HarmonicXplorE remains a direct ratio/timbre renderer.";
    case "spektral-synthese-body":
      return "SpektralSynthese derives HX-compatible parameters from image descriptors.";
    default:
      return "Archived/unsupported machine remains outside the active Core capability matrix.";
  }
}
function a3e(e) {
  switch (e) {
    case "branch-c-interval-body":
      return "Keep Cecilia direct and versioned without UI meta-labels; do not route Antonia or Bert through the Cecilia adapter.";
    case "branch-a-line-traffic":
      return "Do not alias Antonia to 5.69 Legacy, Bert or Cecilia; Branch-A is the single active Antonia surface.";
    case "legacy-supernote-5.69":
      return "Do not re-expose 5.69 Legacy as active Antonia.";
    case "branch-b573-synth-window":
      return "Do not route this peer through another Core synthetic adapter; keep its own route explicit.";
    case "raw-darkpsy-oscillator":
      return "Do not route Pure Dieter through synthetic CarrierLoopBody adapters; keep raw-material-body identity and send Melodic Direct only as raw material handoff.";
    case "harmonic-xplore-direct-carrier":
      return "Do not reduce HarmonicXplorE Direct to a Synth-Labor preset lens; it is a separate direct ratio renderer and may sound foreign.";
    case "spektral-synthese-body":
      return "Do not auto-replace HarmonicXplorE or Pure Dieter with SpektralSynthese; keep it as an explicit descriptor-informed hearing option.";
    default:
      return mo(e).guardrail;
  }
}
function o3e(e) {
  return e.bodyKind === "unsupported-body"
    ? "unsupported"
    : e.adapterCapability === "implemented-branch-c-carrier-loop-body-adapter" ||
        e.adapterCapability === "implemented-branch-b573-window-prism-adapter"
      ? "candidate"
      : e.adapterCapability === "planned-distinct-line-adapter"
        ? "fallback-only"
        : "ready";
}
function i3e(e) {
  return e === "harmonic-xplore-direct-carrier" || e === "spektral-synthese-body"
    ? "cooperative"
    : "blocking";
}
function s3e(e) {
  return e === "harmonic-xplore-direct-carrier" || e === "spektral-synthese-body"
    ? "content-addressed"
    : "parameter-addressed";
}
function l3e(e) {
  switch (e) {
    case "harmonic-xplore-direct-carrier":
      return "hx-direct-content-key-7.6.12";
    case "spektral-synthese-body":
      return "spektral-synthese-descriptor-key-7.7.6";
    case "raw-darkpsy-oscillator":
      return "raw-darkpsy-parameter-key-7.6.12";
    case "legacy-supernote-5.69":
      return "legacy-supernote-key-7.7.74";
    case "branch-a-line-traffic":
    case "branch-b573-synth-window":
    case "branch-c-interval-body":
      return "experimental-carrier-reading-key-7.6.12";
    default:
      return "unsupported-preview-key-7.6.12";
  }
}
function c3e(e) {
  switch (e) {
    case "branch-c-interval-body":
    case "branch-b573-synth-window":
    case "spektral-synthese-body":
    case "raw-darkpsy-oscillator":
      return "timbre-partial";
    case "legacy-supernote-5.69":
    case "branch-a-line-traffic":
      return "pitch-only";
    case "harmonic-xplore-direct-carrier":
      return "ratio-only";
    default:
      return "none";
  }
}
function u3e(e) {
  const t = mo(e),
    n = K4e(t.id),
    r = $4e(n),
    a = X4e(n),
    o = Z4e(t.id),
    i = n === "unsupported-body",
    s = !i;
  return {
    version: q4e,
    machineId: t.id,
    machineLabel: t.shortLabel,
    machineFamily: t.family,
    bodyKind: n,
    sourceKind: r,
    renderStrategy: a,
    fallbackPreviewBody: Y4e(n),
    capabilityLayer: J4e(t.id),
    adapterCapability: o,
    curveSourceKind: e3e(t.id),
    previewCapability: t3e(t.id),
    ownershipCapability: n3e(t.id),
    experimentalPeerGroupId: XU(t.id) ? Q4e : null,
    requiresMaterialBody: !1,
    requiresFormantPlan: !1,
    requiresDonorAtlas: !1,
    requiresNeutralPigment: !1,
    renderReady: s,
    contractOnly: i,
    rendererReadiness: o3e({ bodyKind: n, adapterCapability: o }),
    supportsPrewarm: s,
    supportsLoopPlayback: s,
    progressCallbacks: i3e(t.id),
    previewCache: s3e(t.id),
    cacheKeyVersion: l3e(t.id),
    rootFollowParity: c3e(t.id),
    supportsRootFollowSend: !!t.targetSupport["root-follow-export"],
    supportsMaterialTrackSend: !!t.targetSupport["materialspur-export"],
    supportsLoopTrackDirectSend: !!t.targetSupport["loop-track-direct-export"],
    supportsMelodicDirectSend: !!t.targetSupport["melodic-pink-export"],
    compatibilitySummary: r3e(t.id),
    guardrail: a3e(t.id)
  };
}
function FB(/** @type {string} */ e) {
  return e === "raw-darkpsy-oscillator"
    ? "pure-dieter-raw-rendered"
    : e === "harmonic-xplore-direct-carrier" || e === "spektral-synthese-body"
      ? "harmonic-xplore-direct"
      : "synthetic-root-follow";
}
const d3e = 3;
function $l(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  return Number.isFinite(e) ? (e < t ? t : e > n ? n : e) : t;
}
function YU(/** @type {number} */ e, /** @type {number} */ t) {
  return hs($l(e, 0, Math.max(1, t) - 1), Math.max(1, t));
}
function m3e(/** @type {number} */ e, /** @type {number} */ t, n = 1) {
  const r = YU(e, t) * $l(n, 0.0625, 16);
  return Math.log2($l(r, 16, 2e4));
}
function p3e(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const a = (1 - $l(e, 0, Math.max(1, t) - 1) / Math.max(1, t - 1) - 0.5) * d3e;
  return Math.log2($l(n, 16, 2e4)) + a;
}
function JU(/** @type {Xen.SpectralGrid} */ e, t = 1) {
  if (!e || e.width < 1 || e.height < 1) return 110 * $l(t, 0.0625, 16);
  const n = Math.max(1, Math.floor(e.width / 32)),
    r = Math.max(1, Math.floor(e.height / 96));
  let a = 0,
    o = 0;
  for (let i = 0; i < e.width; i += n)
    for (let s = 0; s < e.height; s += r) {
      const l = $l(e.get(i, s), 0, 1);
      if (l <= 0.01) continue;
      const c = l * l;
      ((a += Math.log2(YU(s, e.height)) * c), (o += c));
    }
  return o <= 1e-9 ? 110 * $l(t, 0.0625, 16) : $l(Math.pow(2, a / o) * $l(t, 0.0625, 16), 16, 2e4);
}
const IE = "harmonic-xplore-direct-carrier-engine-3.2.91.7.6.1-klangfarben-erweiterung",
  h3e = "harmonic-xplore-prime-spine";
function nn(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  return Number.isFinite(e) ? (e < t ? t : e > n ? n : e) : t;
}
function Ey(/** @type {number} */ e) {
  const t = nn(e, 0, 1);
  return t * t * (3 - 2 * t);
}
function Qb(/** @type {number} */ e, /** @type {number} */ t) {
  return e <= 0 ? 1 : 1 - Math.exp(-1 / (t * (e / 1e3)));
}
function ZU(/** @type {import('../../ts/runtime/harmonicXploreLens').HarmonicXploreOscillatorType} */ e, /** @type {number} */ t) {
  const n = (((t / (Math.PI * 2)) % 1) + 1) % 1;
  switch (e) {
    case "square":
      return n < 0.5 ? 1 : -1;
    case "sawtooth":
      return 2 * n - 1;
    case "triangle":
      return 1 - 4 * Math.abs(n - 0.5);
    case "sine":
    default:
      return Math.sin(t);
  }
}
function r_(/** @type {string} */ e, /** @type {number} */ t, n = 0) {
  let r = 2166136261;
  const a = `${e}|${t}|${n}`;
  for (let o = 0; o < a.length; o += 1)
    ((r ^= a.charCodeAt(o)), (r = Math.imul(r, 16777619) >>> 0));
  return (r / 4294967295) * 2 - 1;
}
function f3e(e) {
  const t = [500, 1500, 2500];
  let n = 0;
  for (const r of t) {
    const a = Math.log2(nn(e, 20, 2e4) / r),
      o = Math.exp(-(a * a) / (2 * 0.18 * 0.18));
    n = Math.max(n, o);
  }
  return n;
}
function g3e(e) {
  const t = nn(e.formantFocus, 0, 1);
  if (t <= 0 && e.flavor !== "resonator" && e.flavor !== "metallic") return e.baseTilt;
  /* SPEED2: only these two flavors consume the frequency-dependent formant envelope. */ if (
    e.flavor === "resonator" ||
    e.flavor === "formant"
  ) {
    const n = f3e(e.hz);
    return e.baseTilt * (1 - t + t * (0.58 + (1 - 0.58) * n));
  }
  if (e.flavor === "metallic") {
    const r = e.partialIndex / Math.max(1, e.partialCount - 1),
      a = 0.82 + 0.28 * Math.sin(r * Math.PI * 5);
    return e.baseTilt * nn(a, 0.62, 1.16);
  }
  if (e.flavor === "warm") {
    const r = e.partialIndex / Math.max(1, e.partialCount - 1),
      a = Math.pow(1 - r * 0.88, 2.1);
    return e.baseTilt * nn(0.18 + a * 0.82, 0.08, 1);
  }
  if (e.flavor === "bell") {
    const r = e.partialIndex / Math.max(1, e.partialCount - 1),
      a = Math.exp(-r * 3.2),
      o = 0.12 * Math.exp(-Math.pow(r - 0.34, 2) * 28);
    return e.baseTilt * nn(a + o, 0.05, 1.1);
  }
  if (e.flavor === "bright") {
    const r = e.partialIndex / Math.max(1, e.partialCount - 1),
      a = 0.42 + 1 * Math.pow(r, 0.55);
    return e.baseTilt * nn(a, 0.38, 1.38);
  }
  if (e.flavor === "chorus") {
    const r = e.partialIndex / Math.max(1, e.partialCount - 1),
      a = 0.72 + 0.42 * Math.sin(r * Math.PI);
    return e.baseTilt * nn(a, 0.58, 1.14);
  }
  return e.baseTilt;
}
function b3e(/** @type {number} */ e, /** @type {number} */ t, n = 2) {
  const r = Math.max(1, Math.round(e)),
    a = Math.max(8e3, Math.round(t || 44100)),
    o = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (o) return new o(n, r, a).createBuffer(n, r, a);
  const i = globalThis.AudioContext || globalThis.webkitAudioContext;
  return new i({ sampleRate: a }).createBuffer(n, r, a);
}
function y3e(/** @type {Xen.SpectralGrid} */ e) {
  if (!!!(e && e.width > 0 && e.height > 0))
    return {
      gestaltKey: da("harmonic-xplore-direct/no-spectral-gestalt"),
      hasSpectralData: !1,
      energyMean: 0.5,
      centroidMean: 0.5,
      entropyMean: 0,
      activeColumnRatio: 0,
      peakMotionMean: 0.5,
      grainMean: 0.5,
      paintedRegisterSpanOctaves: 0,
      columnSampleCount: 0
    };
  const n = e.width,
    r = e.height,
    a = Math.max(1, Math.floor(n / 32));
  let o = 0,
    i = 0,
    s = 0,
    l = 0,
    c = 0,
    d = 0,
    p = 0,
    f = 0,
    b = Number.POSITIVE_INFINITY,
    g = Number.NEGATIVE_INFINITY;
  for (let E = 0; E < n; E += a) {
    let F = 0,
      L = 0,
      B = 0,
      O = 0,
      T = r / 2;
    for (let _ = 0; _ < r; _ += 1) {
      const G = nn(e.get(E, _), 0, 1);
      if (G <= 0.01) continue;
      ((b = Math.min(b, _)), (g = Math.max(g, _)));
      const j = r - 1 - _;
      ((F += G),
        (L += G * j),
        (B += G * j * j),
        G > O && ((O = G), (T = j)),
        (p += nn(e.getGrain(E, _), 0, 1) * G),
        (f += G));
    }
    if (F > 0.01) {
      c += 1;
      const _ = L / F,
        G = Math.max(0, B / F - _ * _);
      ((o += Math.min(1, F / (r * 0.1))),
        (i += _ / Math.max(1, r - 1)),
        (s += nn(Math.sqrt(G) / (r * 0.1), 0, 1)),
        (l += T / Math.max(1, r - 1)));
    }
    d += 1;
  }
  const y = Math.max(1, c),
    x = _n(nn(o / y, 0, 1)),
    A = _n(nn(i / y, 0, 1)),
    M = _n(nn(s / y, 0, 1)),
    v = _n(nn(l / y, 0, 1)),
    w = _n(nn(c / Math.max(1, d), 0, 1)),
    R = _n(f > 1e-6 ? nn(p / f, 0, 1) : 0.5),
    k = _n(Number.isFinite(b) && Number.isFinite(g) ? Math.abs(EE(b, r) - EE(g, r)) : 0);
  return {
    gestaltKey: da(
      [
        "harmonic-xplore-direct/vector-momentum-carrier-gestalt",
        String(n),
        String(r),
        String(d),
        String(c),
        x,
        A,
        M,
        v,
        w,
        R,
        k,
        "grain-v1",
        "wide-interval-v1",
        "register-band-anchors-v1"
      ].join("|")
    ),
    hasSpectralData: !0,
    energyMean: x,
    centroidMean: A,
    entropyMean: M,
    activeColumnRatio: w,
    peakMotionMean: v,
    grainMean: R,
    paintedRegisterSpanOctaves: k,
    columnSampleCount: d
  };
}
function TB(/** @type {import('../../ts/runtime/carrierBodyProfiles').SynthLabState | null} */ e) {
  return Rg(e);
}
function LR(e) {
  return TB(e);
}
function eK(/** @type {import('../../ts/runtime/carrierBodyProfiles').SynthLabState} */ e, /** @type {import('../../ts/runtime/harmonicXploreLens').HarmonicXploreSelection} */ t) {
  const n = TB(e),
    r = oi(t ?? wR()),
    a = yB(n),
    o = RR({ synthLab: n, harmonicXplore: r });
  return {
    ...a,
    presetId: n.presetId,
    paramsHash: da(
      [IE, n.presetId, o.configHash, "timbre-ratio-truth-split", "wave-mix-truth-v1"].join("|")
    ),
    oscillators: nU(o.partials, 32)
  };
}
function EE(/** @type {number} */ e, /** @type {number} */ t, n) {
  return m3e(e, t);
}
function S3e(e) {
  const t = e.oscillators ?? e.timbre.oscillators,
    n = new Float64Array(t.length),
    r = nn(e.timbre.panSpread, 0, 1),
    a = Math.PI * 2;
  for (let o = 0; o < e.sampleCount; o += 1) {
    const i = o / Math.max(1, e.sampleCount - 1),
      s = Ey(Math.min(1, i / Math.max(0.005, e.timbre.attackScale * 0.1))),
      l =
        i < e.releaseStart ? 1 : 1 - Ey((i - e.releaseStart) / Math.max(0.001, 1 - e.releaseStart)),
      c = e.globalGain * s * l * 0.64;
    let d = 0,
      p = 0;
    for (let b = 0; b < t.length; b += 1) {
      const g = t[b],
        y = nn(Math.abs(g.freqMul || e.series[b % Math.max(1, e.series.length)] || 1), 0.0625, 16),
        x = nn(g.detune ?? 0, -90, 90),
        A = nn(e.anchorRootHz * y * Math.pow(2, x / 1200), 10, e.sampleRate * 0.42);
      ((n[b] += (a * A) / e.sampleRate), n[b] > a && (n[b] -= a * Math.floor(n[b] / a)));
      const v = ((b % 2 === 0 ? -1 : 1) * r * (b / Math.max(1, t.length - 1)) + 1) * 0.25 * Math.PI,
        w = ZU(g.type, n[b]) * nn(g.gain, 0, 1);
      ((d += w * Math.cos(v)), (p += w * Math.sin(v)));
    }
    const f = 1.02 + e.timbre.drive * 1.25;
    ((e.outL[o] = Math.tanh(Math.tanh(d * f) * c)), (e.outR[o] = Math.tanh(Math.tanh(p * f) * c)));
  }
}
/** @param {Xen.Props<'synthLab' | 'harmonicXplore' | 'spectralData'>} e */
async function BR(e) {
  const t = Math.max(8e3, Math.round(e.sampleRate ?? 44100)),
    n = Math.max(
      0.25,
      Math.min(
        Math.max(e.durationSec, e.previewDurationSec),
        e.previewDurationSec || e.durationSec || 2
      )
    ),
    r = Math.max(1, Math.round(n * t)),
    a = TB(e.synthLab),
    o = oi(e.harmonicXplore ?? wR()),
    i = e.derivedProfile ?? mc(o.profileId) ?? mc(h3e),
    s = e.derivedProfile
      ? oi({ ...o, seriesType: i.seriesType, phase: i.phase, count: i.count }, o)
      : o,
    l = RR({ synthLab: a, harmonicXplore: s, carrierVoiceCount: 6 }),
    c = eK(a, s),
    d = nU(l.partials, 32),
    p = l.renderSeries.filter((W) => W > 0),
    f = y3e(e.spectralData),
    b = nn(l.detailDensity, 0.2, 1),
    g = l.detailMode,
    y = g === "dense" || b >= 0.86 ? 10 : b >= 0.58 ? 8 : 6,
    x = g === "dense" || b >= 0.86 ? 32 : b >= 0.58 ? 24 : 16,
    A = Math.sqrt(6 / Math.max(6, y)),
    M = nn(e.gain, 0, 1) * 0.38 * A,
    v = nn(e.rootHz, 16, t * 0.24),
    w = b3e(r, t, 2),
    R = w.getChannelData(0),
    k = w.getChannelData(1),
    I = d.length,
    E = !!(e.spectralData && e.spectralData.width > 0 && e.spectralData.height > 0),
    F = E ? e.spectralData.width : 0,
    L = E ? e.spectralData.height : 0,
    B = Math.max(0.1, 1 - Math.max(0.04, c.releaseScale * 0.08)),
    O = nn(c.panSpread, 0, 1),
    T = !!(e.cooperative && e.onProgress),
    _ = Math.max(1024, Math.round(t / 60));
  let G = -_;
  const j = async (/** @type {number} */ W) => {
    T &&
      ((W - G < _ && W < r - 1) ||
        ((G = W),
        e.onProgress?.(nn(W / Math.max(1, r - 1), 0.02, 0.97)),
        await new Promise((V) => setTimeout(V, 0))));
  };
  if ((e.onProgress?.(0.02), !E))
    S3e({
      oscillators: d,
      series: p,
      timbre: c,
      sampleCount: r,
      sampleRate: t,
      anchorRootHz: v,
      globalGain: M,
      releaseStart: B,
      outL: R,
      outR: k
    });
  else {
    const W = y,
      V = x,
      U = Math.max(V, L),
      H = new Float64Array(W).fill(Math.log2(v)),
      q = new Float64Array(W).fill(Math.log2(v)),
      K = new Float64Array(W),
      Y = new Float64Array(W),
      J = new Float64Array(W),
      Z = new Uint8Array(W),
      te = new Float64Array(W * I),
      X = new Float64Array(W).fill(0.5),
      Q = new Float64Array(V),
      ne = new Float64Array(V),
      ee = new Uint8Array(V),
      ie = new Float64Array(V),
      de = new Uint8Array(V),
      oe = new Float64Array(U),
      ue = new Float64Array(U),
      fe = new Float64Array(U),
      he = new Uint8Array(U),
      re = new Float32Array(I),
      le = new Float32Array(I),
      Ae = i.timbreFlavor ?? "plain",
      ce = nn(i.swarmDispersion ?? 0, 0, 1),
      ge = nn(i.formantFocus ?? 0, 0, 1),
      Ce = `${l.configHash}|${i.id}|${f.gestaltKey}`,
      Re = new Float32Array(W),
      se = new Float32Array(W * I);
    if (Ae === "scatter" || Ae === "metallic" || Ae === "chorus") {
      const at = Ae === "chorus" ? 18 : 28,
        qe = Ae === "chorus" ? 0.22 : 0.33;
      for (let mt = 0; mt < W; mt += 1) {
        Re[mt] = r_(Ce, mt, 17) * ce * at;
        for (let It = 0; It < I; It += 1) se[mt * I + It] = r_(Ce, mt, It) * ce * Math.PI * qe;
      }
    }
    for (let at = 0; at < I; at++)
      ((re[at] = (at % 2 === 0 ? -1 : 1) * (at / Math.max(1, I - 1))),
        (le[at] = at / Math.max(1, I - 1)));
    /* SPEED2: column controls retain full Float64 precision; only unchanged work is moved. */ const __fSpeed2Ratios =
        Float64Array.from(d, (partial, index) =>
          nn(Math.abs(partial.freqMul || p[index % Math.max(1, p.length)] || 1), 0.0625, 16)
        ),
      __fSpeed2Gains = Float64Array.from(d, (partial) => nn(partial.gain, 0, 1)),
      __fSpeed2Detune = new Float64Array(W * I),
      __fSpeed2PanCos = new Float64Array(W * I),
      __fSpeed2PanSin = new Float64Array(W * I),
      __fSpeed2Tilt = new Float64Array(I),
      __fSpeed2Slew = new Float64Array(W);
    let xe = 0,
      Be = 0;
    const Ie = nn((b - 0.2) / 0.8, 0, 1),
      Qe = 0.052 - Ie * 0.031,
      Ne = 0.012 - Ie * 0.005,
      Ue = 0.026 - Ie * 0.014,
      Ye = 0.07 - Ie * 0.03,
      Ve = 0.86 - Ie * 0.24,
      tt = 0.28 + Ie * 0.18,
      dt = Qb(10 - Ie * 4, t),
      gt = Qb(82 - Ie * 42, t),
      Ge = Qb(150 - Ie * 55, t),
      Te = (t * Math.max(1, F)) / Math.max(1, r),
      rt = Qb(80, Te),
      lt = Math.PI * 2;
    let ut = -1;
    for (let at = 0; at < r; at += 1) {
      await j(at);
      const qe = at / Math.max(1, r - 1),
        mt = nn(Math.floor(qe * F), 0, F - 1);
      if (mt !== ut) {
        ut = mt;
        let ve = 0,
          Je = 0,
          Oe = 0,
          Xe = 0,
          it = Number.POSITIVE_INFINITY,
          Ze = Number.NEGATIVE_INFINITY;
        for (let He = 0; He < L; He += 1) {
          const _e = nn(e.spectralData.get(mt, He), 0, 1);
          ((ve += _e), _e > Ne && (Je += 1));
          const ot = He > 0 ? nn(e.spectralData.get(mt, He - 1), 0, 1) : 0,
            kt = He < L - 1 ? nn(e.spectralData.get(mt, He + 1), 0, 1) : 0,
            Ke = _e - 0.5 * (ot + kt),
            Mt = _e >= ot && _e >= kt,
            Fe = Ie > 0.15 && Mt && Ke > Ue && _e > Ne,
            pt =
              Ie > 0.55 &&
              _e > Ye &&
              Math.abs(kt - ot) < 0.018 + Ie * 0.014 &&
              (He + mt) % Math.max(2, Math.round(5 - Ie * 3)) === 0;
          Oe < U &&
            ((Mt && _e > Qe) || Fe || pt) &&
            ((oe[Oe] = EE(He, L)),
            (ue[Oe] = nn(_e + Math.max(0, Ke) * (0.55 + Ie * 0.85) + (pt ? Ie * 0.08 : 0), 0, 1)),
            (fe[Oe] = nn(e.spectralData.getGrain(mt, He), 0, 1)),
            (he[Oe] = 0),
            (it = Math.min(it, oe[Oe])),
            (Ze = Math.max(Ze, oe[Oe])),
            (Oe += 1));
        }
        for (let He = 0; He < Oe; He += 1)
          for (let _e = He + 1; _e < Oe; _e += 1)
            if (ue[_e] > ue[He]) {
              const ot = oe[He],
                kt = ue[He],
                Ke = fe[He];
              ((oe[He] = oe[_e]),
                (ue[He] = ue[_e]),
                (fe[He] = fe[_e]),
                (oe[_e] = ot),
                (ue[_e] = kt),
                (fe[_e] = Ke));
            }
        const st = (/** @type {number} */ He, _e = !1) => {
            Xe >= V ||
              he[He] ||
              ((Q[Xe] = oe[He]),
              (ne[Xe] = ue[He]),
              (ie[Xe] = fe[He]),
              (ee[Xe] = 0),
              (de[Xe] = _e ? 1 : 0),
              (he[He] = 1),
              (Xe += 1));
          },
          ht = 0.12 - Ie * 0.05,
          ft = Math.min(W, V, Oe),
          Ot = Number.isFinite(it) && Number.isFinite(Ze) ? Math.max(0, Ze - it) : 0,
          un = Math.min(ft, Math.max(1, Math.ceil(Ot / Math.max(0.05, ht))));
        for (let He = 0; He < un && Xe < ft; He += 1) {
          const _e = it + (Ot * He) / un,
            ot = He === un - 1 ? Ze + 1e-6 : it + (Ot * (He + 1)) / un;
          let kt = -1,
            Ke = -1;
          for (let Mt = 0; Mt < Oe; Mt += 1) {
            if (he[Mt]) continue;
            const Fe = oe[Mt];
            Fe < _e || Fe >= ot || (ue[Mt] > Ke && ((Ke = ue[Mt]), (kt = Mt)));
          }
          kt !== -1 && st(kt, !0);
        }
        for (let He = 0; He < Oe && Xe < ft; He += 1) {
          let _e = !1;
          for (let ot = 0; ot < Xe; ot += 1)
            if (Math.abs(Q[ot] - oe[He]) < ht) {
              _e = !0;
              break;
            }
          _e || st(He, !0);
        }
        for (let He = 0; He < Oe && Xe < V; He += 1) st(He, !1);
        for (let He = 0; He < W; He += 1) ((Z[He] = 0), Y[He] > 0.01 && (q[He] = H[He] + K[He]));
        for (let He = 0; He < Math.min(W, Xe); He += 1) {
          let _e = -1,
            ot = -1,
            kt = 1 / 0;
          for (let Ke = 0; Ke < W; Ke += 1)
            if (!(Z[Ke] || Y[Ke] < 0.01))
              for (let Mt = 0; Mt < Xe; Mt += 1) {
                if (ee[Mt]) continue;
                const Fe = Math.abs(q[Ke] - Q[Mt]);
                Fe < kt && ((kt = Fe), (_e = Ke), (ot = Mt));
              }
          if (_e !== -1 && ot !== -1 && kt < Ve) {
            ((Z[_e] = 1), (ee[ot] = 1));
            const Ke = Q[ot];
            ((K[_e] = (Ke - H[_e]) * tt),
              (q[_e] = Ke),
              (J[_e] = nn(ne[ot] * (1.28 + Ie * 0.26), 0, 1)),
              (X[_e] += (ie[ot] - X[_e]) * rt));
          }
        }
        for (let He = 0; He < Xe; He += 1)
          if (!ee[He]) {
            for (let _e = 0; _e < W; _e += 1)
              if (!Z[_e] && Y[_e] < 0.01) {
                ((Z[_e] = 1),
                  (ee[He] = 1),
                  (q[_e] = Q[He]),
                  (H[_e] = Q[He]),
                  (K[_e] = 0),
                  (J[_e] = nn(ne[He] * (1.28 + Ie * 0.26), 0, 1)),
                  (X[_e] = ie[He]));
                break;
              }
          }
        const Xt = ht * 1.15;
        for (let He = 0; He < Xe; He += 1) {
          if (ee[He] || !de[He]) continue;
          let _e = 1 / 0;
          for (let Ke = 0; Ke < W; Ke += 1)
            (J[Ke] <= 0.001 && Y[Ke] <= 0.001) || (_e = Math.min(_e, Math.abs(q[Ke] - Q[He])));
          if (_e < Xt) continue;
          let ot = -1,
            kt = 1 / 0;
          for (let Ke = 0; Ke < W; Ke += 1) {
            let Mt = 1 / 0;
            for (let Pt = 0; Pt < W; Pt += 1)
              Pt !== Ke &&
                ((J[Pt] <= 0.001 && Y[Pt] <= 0.001) ||
                  (Mt = Math.min(Mt, Math.abs(q[Ke] - q[Pt]))));
            const Fe = Mt < ht ? -1 : 0,
              pt = Math.max(J[Ke], Y[Ke]),
              an = Fe + pt;
            an < kt && ((kt = an), (ot = Ke));
          }
          if (ot !== -1) {
            ((Z[ot] = 1), (ee[He] = 1));
            const Ke = Q[He];
            (Math.abs(H[ot] - Ke) > 0.38 && Y[ot] < 0.14
              ? ((H[ot] = Ke), (K[ot] = 0))
              : (K[ot] = (Ke - H[ot]) * tt),
              (q[ot] = Ke),
              (J[ot] = nn(ne[He] * (1.28 + Ie * 0.26), 0, 1)),
              (X[ot] += (ie[He] - X[ot]) * (Y[ot] < 0.14 ? 1 : rt)));
          }
        }
        for (let He = 0; He < W; He += 1) Z[He] || (J[He] = 0);
        const hn = nn(Je / L, 0, 1);
        Be += (hn - Be) * Ge;
        const fn = Math.min(1, ve / (L * 0.1)),
          Ut = fn > xe ? dt : gt;
        xe += (fn - xe) * Ut;
        const controlAt = Ey(Be);
        for (let voice = 0; voice < W; voice++) {
          const grain = X[voice],
            spread = W > 1 ? (voice - (W - 1) / 2) / ((W - 1) / 2) : 0,
            width = (1 - grain) * 10;
          __fSpeed2Slew[voice] = Qb((8 + grain * 44) * (1 - Ie * 0.4), t);
          for (let partial = 0; partial < I; partial++) {
            const oscillator = d[partial],
              signed = partial % 2 === 0 ? 1 : -1,
              detune = nn(
                (oscillator.detune ?? 0) +
                  signed * controlAt * 6 +
                  signed * width * (partial / Math.max(1, I - 1)) +
                  Re[voice],
                -90,
                90
              ),
              index = voice * I + partial;
            __fSpeed2Detune[index] = Math.pow(2, detune / 1200);
            const chorus = Ae === "chorus" ? 1 + ce * 0.62 : 1,
              pan = O * (0.1 + controlAt * 0.58) * chorus,
              angle = (nn(re[partial] * pan + spread * 0.18 * pan, -1, 1) + 1) * 0.25 * Math.PI;
            __fSpeed2PanCos[index] = Math.cos(angle);
            __fSpeed2PanSin[index] = Math.sin(angle);
          }
        }
        for (let partial = 0; partial < I; partial++)
          __fSpeed2Tilt[partial] = nn(
            1 - le[partial] * (1 - xe * 0.88 - controlAt * 0.22),
            0.06,
            1
          );
      }
      const It = Ey(Math.min(1, qe / Math.max(0.005, c.attackScale * 0.1))),
        Ct = qe < B ? 1 : 1 - Ey((qe - B) / Math.max(0.001, 1 - B)),
        St = M * It * Ct,
        At = Ey(Be);
      let Et = 0,
        Se = 0;
      for (let ve = 0; ve < W; ve += 1) {
        const Je = J[ve] > Y[ve] ? dt : gt;
        if (((Y[ve] += (J[ve] - Y[ve]) * Je), Y[ve] <= 0.001)) continue;
        const it = __fSpeed2Slew[ve];
        H[ve] += (q[ve] - H[ve]) * it;
        const Ze = Math.pow(2, H[ve]);
        for (let ft = 0; ft < I; ft += 1) {
          const Ot = d[ft],
            He = ve * I + ft,
            Ut = nn(Ze * __fSpeed2Ratios[ft] * __fSpeed2Detune[He], 10, t * 0.42);
          ((te[He] += (lt * Ut) / t), te[He] > lt && (te[He] -= lt * Math.floor(te[He] / lt)));
          const kt = g3e({
              hz: Ut,
              baseTilt: __fSpeed2Tilt[ft],
              flavor: Ae,
              formantFocus: ge,
              partialIndex: ft,
              partialCount: I
            }),
            Ke = te[He] + se[He],
            Mt = ZU(Ot.type, Ke) * __fSpeed2Gains[ft] * kt;
          ((Et += Mt * __fSpeed2PanCos[He] * Y[ve]), (Se += Mt * __fSpeed2PanSin[He] * Y[ve]));
        }
      }
      const be = 1.02 + c.drive * 1.25 + At * 0.24;
      ((R[at] = Math.tanh(Math.tanh(Et * be) * St)), (k[at] = Math.tanh(Math.tanh(Se * be) * St)));
    }
  }
  const N = da(
    [
      IE,
      a.presetId,
      l.configHash,
      g,
      String(b),
      i.carrierReading,
      i.timbreFlavor ?? "plain",
      String(i.swarmDispersion ?? 0),
      String(i.formantFocus ?? 0),
      "flat-hearing-flavor-tilt-v1",
      "klangfarben-warm-bell-chorus-bright-v1",
      p.join(","),
      String(d.length),
      c.paramsHash,
      f.gestaltKey,
      f.energyMean,
      f.centroidMean,
      f.entropyMean,
      f.activeColumnRatio,
      f.grainMean,
      f.paintedRegisterSpanOctaves,
      "contour-provenance-clean/no-noise-dust/log-frequency-prediction",
      "wide-interval-voice-seeding-v1",
      "register-band-voice-anchors-v1",
      "grain-voice-character-v1",
      "wave-mix-truth-v1"
    ].join("|")
  );
  return (
    e.onProgress?.(1),
    {
      buffer: w,
      summary: {
        version: IE,
        rendererKind: "harmonic-xplore-direct-ratio-carrier-buffer",
        presetId: `${a.presetId}×${s.profileId}`,
        carrierReading: i.carrierReading,
        oscillatorCount: d.length,
        series: p,
        durationSec: n,
        sampleRate: t,
        carrierGestalt: f,
        vectorMomentum: {
          enabled: !0,
          maxVoices: y,
          maxPeaks: x,
          detailDensity: b,
          detailMode: g,
          peakThreshold: _n(E ? 0.052 - nn((b - 0.2) / 0.8, 0, 1) * 0.031 : 0),
          noiseDustSuppressed: !0,
          matchingSpace: "log-frequency-prediction"
        },
        antiWhoopContract: {
          rootMotionIsNotAttackGlide: !0,
          noPerNoteInitialPitchSwoop: !0,
          directRatioBodyMayOverformLegacySynth: !0,
          continuousCentroidGlideEnabled: !0,
          entropyDrivenDetuneAndWidth: !0,
          controlRateDecoupledFromAudioRate: !0,
          noiseDustSuppressedForPureCarrier: !0,
          vectorMomentumPolyphony: !0,
          lineProvenanceContinuity: !0,
          fretlessMicrotonalScaling: !0,
          grainChannelModulatesVoiceSlewAndDetune: !0,
          wideIntervalVoiceSeeding: !0,
          spectralEdgePeaksIncluded: !0,
          registerBandVoiceAnchors: !0,
          orphanRegisterVoiceActivation: !0
        },
        directEngineKey: N
      }
    }
  );
} /* SPECTRAL-PAINT-05: the accepted Forge tool artwork (stamp, blur/sharpen, spray, erase) for the Wave Editor's spectral tools */
globalThis.__XenForgeToolIcons = __XenForgeAcceptedIcons;
