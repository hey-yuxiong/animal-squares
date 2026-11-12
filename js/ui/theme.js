/**
 * Shared look: palette, animal roster, font helpers, color + glow helpers.
 * (Split out of the former js/render.js; code unchanged.)
 */
var COLORS = {
  bg: '#FFF4E8',
  // Lively text — never pure/near black
  ink: '#E85D75',
  inkMuted: '#9B6BB8',
  inkFaint: '#D4896A',
  inkBoard: '#C45C9A',
  inkTitle: '#E84A6A',
  inkBody: '#B86B9A',
  line: '#FFD9B8',
  lineStrong: '#FFC28A',
  card: '#FFFFFF',
  accent: '#FF6B8A',
  accentBright: '#FF8FA6',
  accentDeep: '#E84A6A',
  accentSoft: '#FFE0E8',
  teal: '#2EC4B6',
  tealBright: '#5EE0D4',
  tealDeep: '#1A9E92',
  purple: '#9B7BFF',
  purpleDeep: '#7B5CE0',
  purpleSoft: '#EEE8FF',
  // Lively coral / sunny orange (welcome icons + start)
  orange: '#FF8A3D',
  orangeBright: '#FFB06A',
  orangeDeep: '#E86A1A',
  orangeSoft: '#FFE8D6',
  sunny: '#FFC857',
  sunnySoft: '#FFF3D6',
  danger: '#FF5A5F',
  dangerSoft: '#FFE3E4',
  dim: 'rgba(120, 70, 110, 0.45)',
  toastSoft: 'rgba(155, 107, 184, 0.88)'
};

/**
 * Board / 图鉴 animals (Fluent Color). animalIndex is stored on in-progress boards;
 * after a roster refresh those indices just pick the new art at that slot (cosmetic).
 * CLASSIC_ANIMALS = daily-challenge decoration pool (always the friendly 8, independent of unlocks).
 */
var ANIMAL_NAMES = ['fox', 'panda', 'koala', 'penguin', 'otter', 'raccoon', 'owl', 'frog',
  'lion', 'tiger', 'flamingo', 'hedgehog', 'kangaroo', 'giraffe', 'dolphin', 'turtle'];
var CLASSIC_ANIMALS = ANIMAL_NAMES.slice(0, 8);

var fontMod = require('../platform/font.js');
var fontSpec = fontMod.fontSpec;
var fillTextSpaced = fontMod.fillTextSpaced;
var fillStickerText = fontMod.fillStickerText;

/**
 * Type scale (px, before DPR). One source of truth for small text so every screen reads the same.
 *   micro   12 — tiny tags in tight spots (stat labels, English sub-title, credits); was 9–11
 *   caption 14 — hint / helper / footnote text (已获得、重玩可以刷新星星、彩点说明、副标题小字); was 12–13
 *   label   14 — bold pill / subtitle labels (unchanged)
 *   body    15 — sheet / toast / popup body copy; was 14 (kept one step above caption)
 *   badge   12 — number badges inside fixed-size circles (unchanged)
 * Titles and buttons keep their own larger sizes.
 */
var TYPE = { micro: 12, caption: 14, label: 14, body: 15, badge: 12 };

/** Shrink-to-fit: set ctx.font to the largest size ≤ size (≥ min) whose text fits maxW. Returns the size used. */
function fitFont(ctx, text, size, weight, maxW, min) {
  var fs = size, lo = min || Math.max(10, size - 3);
  ctx.font = fontSpec(fs, weight);
  while (fs > lo && ctx.measureText(text).width > maxW) { fs--; ctx.font = fontSpec(fs, weight); }
  return fs;
}

/** Soft body colors for home mascot silhouettes (Fluent-adjacent pastels). */
var MASCOT_PALETTE = {
  fox: { body: '#FF8C42', ear: '#E85D04', belly: '#FFE8D6', outline: '#9A3412' },
  panda: { body: '#F8F9FA', ear: '#5B3A8C', belly: '#FFFFFF', outline: '#7B5CE0' },
  koala: { body: '#B9BDC9', ear: '#A2A7B5', belly: '#F2F2F6', outline: '#6B7080', inner: '#F4E2EA' },
  penguin: { body: '#56648A', ear: '#46547A', belly: '#FFFFFF', outline: '#2E3A5C', feet: '#FFA53D' },
  otter: { body: '#C48A5A', ear: '#A86E42', belly: '#F3E0C8', outline: '#6B3E1A' },
  raccoon: { body: '#B7B7BD', ear: '#8E8E96', belly: '#F4F4F6', outline: '#4A4A52', mask: '#3A3A42' },
  owl: { body: '#C08E5E', ear: '#9E7046', belly: '#F4E3C8', outline: '#6E4A2A' },
  frog: { body: '#92D96C', ear: '#7CC95A', belly: '#E8F8C8', outline: '#3E8A3A' },
  lion: { body: '#FFC25A', ear: '#E8913A', belly: '#FFF0D2', outline: '#B0641A', mane: '#E08A3C' },
  tiger: { body: '#FFA24C', ear: '#F08A2C', belly: '#FFF1DE', outline: '#B4560E', stripe: '#7A3E12' },
  flamingo: { body: '#FF8FB3', ear: '#FF6B9A', belly: '#FFE0EC', outline: '#C4456E', beak: '#5B5B5B' },
  hedgehog: { body: '#C9A07A', ear: '#A87E58', belly: '#F0E0CC', outline: '#6B4A2A', spike: '#8B6340' },
  kangaroo: { body: '#E6A96A', ear: '#D4894A', belly: '#FFE8D2', outline: '#8B5A2B' },
  giraffe: { body: '#F0C56E', ear: '#E0A84A', belly: '#FFF3D6', outline: '#8B6914', spot: '#C4863A', horn: '#F3E2B8' },
  dolphin: { body: '#6BB7E8', ear: '#4A9FD4', belly: '#E8F6FF', outline: '#2E6A94' },
  turtle: { body: '#7BC96B', ear: '#5AA84A', belly: '#E8F8C8', outline: '#3E7A30', shell: '#4A8F3A' }
};


/** Hex #RRGGBB → rgba string. */
function hexRgba(hex, a) {
  hex = String(hex || '#FFFFFF').replace('#', '');
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  var r = parseInt(hex.slice(0, 2), 16);
  var g = parseInt(hex.slice(2, 4), 16);
  var b = parseInt(hex.slice(4, 6), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}

/** Soft pastel solid for ok / bad drag preview (not glass). */
function dragFill(ok, a) {
  return ok ? hexRgba('#2EC4B6', a) : hexRgba('#FF5A5F', a);
}

/**
 * Soft flowing halo around a round-rect.
 * Many low-alpha layers + quadratic falloff — no hard concentric ring lines.
 * Optional breathe (0..1) gently pulses expand for a "flowing" feel.
 */
function paintSoftGlow(ctx, roundRectFn, x, y, w, h, r, colorHex, strength, breathe) {
  strength = strength == null ? 1 : strength;
  breathe = breathe || 0;
  var layers = 14;
  var maxExpand = (15 + breathe * 4) * strength;
  var peak = 0.09 * strength;
  var i, t, expand, a;
  for (i = layers; i >= 1; i--) {
    t = i / layers;
    expand = maxExpand * t;
    // outer nearly invisible; denser near body → soft blur-like halo
    a = peak * (1 - t) * (1 - t);
    if (a < 0.006) continue;
    roundRectFn(x - expand, y - expand, w + expand * 2, h + expand * 2, r + expand * 0.55);
    ctx.fillStyle = hexRgba(colorHex, a);
    ctx.fill();
  }
}

/** Smoothstep ease (shadow-cell amp / settle). */
function fuseEase(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

module.exports = {
  ANIMAL_NAMES: ANIMAL_NAMES,
  CLASSIC_ANIMALS: CLASSIC_ANIMALS,
  COLORS: COLORS,
  MASCOT_PALETTE: MASCOT_PALETTE,
  dragFill: dragFill,
  fillStickerText: fillStickerText,
  fillTextSpaced: fillTextSpaced,
  fitFont: fitFont,
  fontSpec: fontSpec,
  fuseEase: fuseEase,
  hexRgba: hexRgba,
  paintSoftGlow: paintSoftGlow,
  TYPE: TYPE
};
