// Small hex <-> HSL helpers used to derive a matching gradient from a single
// extracted photo color (see lib/children/actions.ts) without pulling in a
// color-manipulation dependency for what's a handful of lines of math.

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) return [0, 0, l];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    default:
      h = (rn - gn) / d + 4;
  }
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let [r, g, b] = [0, 0, 0];
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Rotates hue and nudges saturation/lightness into a pleasant, vivid-but-not-
// garish range so a muted or dark photo still produces a lively gradient.
export function rotateHue(hex: string, degrees: number): string {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const vividS = Math.max(s, 0.55);
  const midL = Math.min(Math.max(l, 0.4), 0.65);
  return hslToHex(h + degrees, vividS, midL);
}

// A course's colours on its age group page: the accent (labels, buttons,
// dark enough for white text and for text on white), two light tints for
// backgrounds, and a border. The site's own course colours have hand-picked
// values; any other colour gets derived ones.
export type CoursePalette = { accent: string; tint: string; tint2: string; border: string };

const COURSE_PALETTES: Record<string, CoursePalette> = {
  '#f7b500': { accent: '#b87400', tint: '#fff8e6', tint2: '#ffefc4', border: '#f1d68a' },
  '#3d7fff': { accent: '#3d7fff', tint: '#eef4ff', tint2: '#dde9ff', border: '#c2d7ff' },
  '#8b6cff': { accent: '#7554f5', tint: '#f4f0ff', tint2: '#e8e0ff', border: '#d6caff' },
  '#00b894': { accent: '#0c8f82', tint: '#eafaf7', tint2: '#d4f3ed', border: '#b0e7de' },
  '#ff8c42': { accent: '#d96514', tint: '#fff3e9', tint2: '#ffe6d3', border: '#f8cfae' },
};

function luminance(hex: string): number {
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function mixWithWhite(hex: string, share: number): string {
  const [r, g, b] = hexToRgb(hex);
  const mix = (v: number) => Math.round(255 - (255 - v) * share).toString(16).padStart(2, '0');
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

export function coursePalette(color: string): CoursePalette {
  const key = color.toLowerCase();
  if (COURSE_PALETTES[key]) return COURSE_PALETTES[key];
  if (!/^#[0-9a-f]{6}$/.test(key)) return COURSE_PALETTES['#3d7fff'];
  // Darkened step by step until white text on it is readable (4.5:1)
  const [h, s, l] = rgbToHsl(...hexToRgb(key));
  let accent = key;
  for (let light = l; light > 0.15 && 1.05 / (luminance(accent) + 0.05) < 4.5; light -= 0.03) accent = hslToHex(h, s, light);
  return { accent, tint: mixWithWhite(key, 0.1), tint2: mixWithWhite(key, 0.22), border: mixWithWhite(key, 0.45) };
}
