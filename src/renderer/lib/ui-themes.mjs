// Colour themes for the operator console (not the projector — slide looks are "slide themes").

const LIGHT = {
  bg: '#F3F2EE', panel: '#FFFFFF', panel2: '#FAF9F6', border: '#E2E0D9', borderStrong: '#D4D1C8',
  text: '#1C1F26', muted: '#5E6470', hover: '#F1F0EC', selBg: '#EEF0FC', selBorder: '#C9CEF3',
  accent: '#3443B8', accentText: '#FFFFFF', accentSoft: '#E8EAFB', accentInk: '#24308A',
  live: '#D93A3A', liveSoft: '#FBEAEA', liveInk: '#B02A2A', mark: '#FFE58A', markText: '#1C1F26',
  monitor: '#2B2A3A', scheme: 'light'
};
const DARK = {
  bg: '#0F1115', panel: '#171A21', panel2: '#14171D', border: '#2A2F3A', borderStrong: '#3A404D',
  text: '#E9EBF0', muted: '#A3AAB8', hover: '#1E222B', selBg: '#232838', selBorder: '#3A4460',
  accent: '#8E9BFF', accentText: '#10131C', accentSoft: '#262C4A', accentInk: '#C3CAFF',
  live: '#FF5A5F', liveSoft: '#3A1E22', liveInk: '#FF8A8E', mark: '#6B5A12', markText: '#FFF3C4',
  monitor: '#0B0C10', scheme: 'dark'
};

export const UI_PRESETS = {
  light: { name: 'Light', ...LIGHT },
  dark: { name: 'Dark', ...DARK },
  midnight: {
    name: 'Midnight', ...DARK, bg: '#0B1020', panel: '#121A30', panel2: '#0F1628', border: '#24304F', borderStrong: '#33416A',
    hover: '#18223D', selBg: '#1D2A4D', selBorder: '#3A4F86', accent: '#F0B44C', accentText: '#1A1305', accentSoft: '#3A2F17', accentInk: '#FFD27F'
  },
  warm: {
    name: 'Warm paper', ...LIGHT, bg: '#F1EBDF', panel: '#FFFDF8', panel2: '#F8F3EA', border: '#E2D8C6', borderStrong: '#D2C5AE',
    hover: '#F3ECDF', selBg: '#F6E9D8', selBorder: '#E3C49C', accent: '#9A4A18', accentSoft: '#F6E5D6', accentInk: '#7A3510'
  },
  contrast: {
    name: 'High contrast', ...DARK, bg: '#000000', panel: '#000000', panel2: '#000000', border: '#FFFFFF', borderStrong: '#FFFFFF',
    text: '#FFFFFF', muted: '#E6E6E6', hover: '#1A1A1A', selBg: '#003A8C', selBorder: '#FFFFFF', accent: '#FFD400', accentText: '#000000',
    accentSoft: '#332B00', accentInk: '#FFE866', live: '#FF4040', liveInk: '#FF8080', mark: '#FFD400', markText: '#000000'
  }
};

export const UI_CHOICES = [
  ['light', 'Light'], ['dark', 'Dark'], ['midnight', 'Midnight'], ['warm', 'Warm paper'],
  ['contrast', 'High contrast'], ['system', 'Match Windows'], ['custom', 'Custom…']
];

function hexToRgb(h) {
  const m = String(h).replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [52, 67, 184];
}
function luminance([r, g, b]) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function mix(a, b, t) {
  const A = hexToRgb(a); const B = hexToRgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

export function resolveUiTheme(cfg = {}) {
  let preset = cfg.preset || 'light';
  if (preset === 'system') {
    preset = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  if (preset === 'custom') {
    const base = cfg.customBase === 'dark' ? DARK : LIGHT;
    const accent = cfg.customAccent || base.accent;
    const lightAccent = luminance(hexToRgb(accent)) > 0.45;
    return {
      ...base,
      accent,
      accentText: lightAccent ? '#111111' : '#FFFFFF',
      accentSoft: mix(accent, base.panel, base.scheme === 'dark' ? 0.78 : 0.86),
      accentInk: base.scheme === 'dark' ? mix(accent, '#FFFFFF', 0.35) : mix(accent, '#000000', 0.25),
      selBg: mix(accent, base.panel, base.scheme === 'dark' ? 0.8 : 0.9),
      selBorder: mix(accent, base.panel, 0.6)
    };
  }
  return UI_PRESETS[preset] || UI_PRESETS.light;
}

export function applyUiTheme(cfg) {
  const t = resolveUiTheme(cfg);
  const root = document.documentElement;
  const vars = {
    '--bg': t.bg, '--panel': t.panel, '--panel-2': t.panel2, '--border': t.border, '--border-strong': t.borderStrong,
    '--text': t.text, '--muted': t.muted, '--hover': t.hover, '--sel-bg': t.selBg, '--sel-border': t.selBorder,
    '--accent': t.accent, '--accent-text': t.accentText, '--accent-soft': t.accentSoft, '--accent-ink': t.accentInk,
    '--live': t.live, '--live-soft': t.liveSoft, '--live-ink': t.liveInk, '--mark': t.mark, '--mark-text': t.markText,
    '--monitor': t.monitor
  };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.style.colorScheme = t.scheme;
  root.dataset.scheme = t.scheme;
}
