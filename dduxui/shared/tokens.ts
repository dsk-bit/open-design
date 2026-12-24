/* Design tokens: what they are, how a template's own variable names map to them, and how they are written out. Used by the server and the browser. */
export type Tokens = Record<string, string>;
export type Fit = 'full' | 'partial' | 'own';

export const TOKEN_GROUPS: { id: string; label: string; tokens: string[] }[] = [
  { id: 'color', label: 'สี', tokens: ['bg', 'surface', 'surface-warm', 'fg', 'fg-2', 'muted', 'meta', 'border', 'border-soft', 'accent', 'accent-on', 'accent-hover', 'accent-active', 'success', 'warn', 'danger'] },
  { id: 'type', label: 'ตัวอักษร', tokens: ['font-display', 'font-body', 'font-mono', 'text-xs', 'text-sm', 'text-base', 'text-lg', 'text-xl', 'text-2xl', 'text-3xl', 'text-4xl', 'leading-body', 'leading-tight', 'tracking-display'] },
  { id: 'space', label: 'ระยะ', tokens: ['space-1', 'space-2', 'space-3', 'space-4', 'space-5', 'space-6', 'space-8', 'space-12', 'section-y-desktop', 'section-y-tablet', 'section-y-phone', 'container-max', 'container-gutter-desktop', 'container-gutter-tablet', 'container-gutter-phone'] },
  { id: 'shape', label: 'มุมและเงา', tokens: ['radius-sm', 'radius-md', 'radius-lg', 'radius-pill', 'elev-flat', 'elev-ring', 'elev-raised', 'focus-ring'] },
  { id: 'motion', label: 'จังหวะ', tokens: ['motion-fast', 'motion-base', 'ease-standard'] },
];
const COLORS = new Set(TOKEN_GROUPS[0].tokens);
export const TOKEN_NAMES = new Set(TOKEN_GROUPS.flatMap((g) => g.tokens));

export function parseTokens(css: string): Tokens {
  const out: Tokens = {};
  const root = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/:root[^{]*\{([\s\S]*?)\}/)?.[1] || '';
  for (const m of root.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].replace(/\s+/g, ' ').trim();
  return out;
}

/* ---------- colour ---------- */
type RGBA = [number, number, number, number];
const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
function rgbToLab([r, g, b]: number[]): number[] {
  const [R, G, B] = [toLin(r), toLin(g), toLin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function labToRgb([L, a, b]: number[]): number[] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((c) => clamp(toGam(c)));
}
const num = (s: string, scale = 1) => (s.endsWith('%') ? (parseFloat(s) / 100) * scale : parseFloat(s));
function splitTop(s: string): string[] { const out: string[] = []; let d = 0, cur = ''; for (const c of s) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += c; } out.push(cur.trim()); return out; }

/** Hex, rgb(), hsl(), oklch(), oklab(), color-mix(in oklab…) and var(--token). Null for anything else. */
export function parseColor(value: string | undefined, tokens: Tokens = {}, depth = 0): RGBA | null {
  if (!value || depth > 8) return null;
  const v = value.trim().toLowerCase();
  if (v === 'transparent') return [0, 0, 0, 0];
  if (v === 'black') return [0, 0, 0, 1];
  if (v === 'white') return [1, 1, 1, 1];
  let m = v.match(/^#([0-9a-f]{3,8})$/);
  if (m) { let h = m[1]; if (h.length < 6) h = [...h].map((c) => c + c).join(''); if (h.length !== 6 && h.length !== 8) return null; const n = [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2) || 'ff', 16) / 255); return n as RGBA; }
  m = v.match(/^var\(--([\w-]+)(?:,(.*))?\)$/);
  if (m) return parseColor(tokens[m[1]] ?? m[2], tokens, depth + 1);
  m = v.match(/^(rgba?|hsla?|oklch|oklab)\((.*)\)$/);
  if (m) {
    const p = m[2].replace(/[,/]/g, ' ').split(/\s+/).filter(Boolean), a = p[3] === undefined ? 1 : num(p[3]);
    if (p.length < 3 || p.slice(0, 3).some((x) => Number.isNaN(parseFloat(x)))) return null;
    if (m[1].startsWith('rgb')) return [num(p[0], 255) / 255, num(p[1], 255) / 255, num(p[2], 255) / 255, a];
    if (m[1].startsWith('hsl')) { const h = parseFloat(p[0]), s = num(p[1]), l = num(p[2]); const f = (n: number) => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4), a]; }
    const L = num(p[0]);
    if (m[1] === 'oklab') return [...labToRgb([L, parseFloat(p[1]), parseFloat(p[2])]), a] as RGBA;
    const C = parseFloat(p[1]), H = (parseFloat(p[2]) * Math.PI) / 180;
    return [...labToRgb([L, C * Math.cos(H), C * Math.sin(H)]), a] as RGBA;
  }
  m = v.match(/^color-mix\((.*)\)$/);
  if (m) {
    const [, x, y] = splitTop(m[1]); if (!x || !y) return null;
    const part = (s: string) => { const pc = s.match(/\s([\d.]+)%$/); return { c: parseColor(pc ? s.slice(0, pc.index) : s, tokens, depth + 1), p: pc ? Number(pc[1]) / 100 : null }; };
    const A = part(x), B = part(y); if (!A.c || !B.c) return null;
    const pb = B.p ?? (A.p === null ? 0.5 : 1 - A.p), pa = A.p ?? 1 - pb, sum = pa + pb || 1, wa = pa / sum, wb = pb / sum;
    const alpha = A.c[3] * wa + B.c[3] * wb; if (!alpha) return [0, 0, 0, 0];
    const la = rgbToLab(A.c), lb = rgbToLab(B.c);
    return [...labToRgb(la.map((c, i) => (c * A.c![3] * wa + lb[i] * B.c![3] * wb) / alpha)), alpha] as RGBA;
  }
  return null;
}
export function toHex(c: RGBA): string { const h = (n: number) => Math.round(clamp(n) * 255).toString(16).padStart(2, '0'); return `#${h(c[0])}${h(c[1])}${h(c[2])}${c[3] < 0.995 ? h(c[3]) : ''}`; }
export const hexOf = (value: string | undefined, tokens: Tokens): string | null => { const c = parseColor(value, tokens); return c && toHex(c); };
export function contrast(a: string | undefined, b: string | undefined, tokens: Tokens): number | null {
  const x = parseColor(a, tokens), y = parseColor(b, tokens); if (!x || !y) return null;
  const over = x[3] < 1 ? x.map((c, i) => (i < 3 ? c * x[3] + y[i] * (1 - x[3]) : 1)) : x;
  const L = (c: number[]) => 0.2126 * toLin(c[0]) + 0.7152 * toLin(c[1]) + 0.0722 * toLin(c[2]);
  const [hi, lo] = [L(over), L(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}
/** The pairs every standard must keep readable (WCAG AA). */
export const CONTRAST_PAIRS: { fg: string; bg: string; label: string; min: number }[] = [
  { fg: 'fg', bg: 'bg', label: 'ข้อความหลักบนพื้น', min: 4.5 },
  { fg: 'fg', bg: 'surface', label: 'ข้อความหลักบนการ์ด', min: 4.5 },
  { fg: 'muted', bg: 'bg', label: 'ข้อความรองบนพื้น', min: 4.5 },
  { fg: 'accent-on', bg: 'accent', label: 'ข้อความบนปุ่มหลัก', min: 4.5 },
  { fg: 'accent', bg: 'bg', label: 'สีเน้นบนพื้น', min: 3 },
];

/* ---------- a template's own names → roles ---------- */
const ROLE_RULES: [string, RegExp][] = [
  ['bg', /^(bg|background|canvas|page|bg-primary|bg-page|bg0|board|parchment|slide-bg|color-canvas)$/],
  ['surface-warm', /^(surface-(2|warm|muted)|surface2|paper-(2|warm)|bg-(alt|secondary|soft|hover|light-alt)|cream-2|bg1|color-surface-muted)$/],
  ['surface', /^(surface|surface-1|card|panel|card-bg|ivory|screen|color-surface)$/],
  ['fg', /^(fg|ink|text|text-1|text-primary|foreground|near-black|text-dark|color-ink|color-text|color-text-primary|on-surface)$/],
  ['fg-2', /^(fg-2|ink-(2|soft|mid|dim|70|60)|text-(2|secondary|dark-soft)|body|dark-warm|on-surface-variant|color-text-secondary)$/],
  ['muted', /^(muted|mute|mut|muted-2|text-(3|muted|tertiary|dim|faint|light)|ink-(3|faint|mute|45|40)|fg-3|faint|soft|stone|pencil|gray|color-text-(tertiary|quiet))$/],
  ['border', /^(border|line|rule|hairline|grid|border-(strong|bright)|line-(strong|dark)|input-border|outline-variant|color-border)$/],
  ['border-soft', /^(border-soft|line-(soft|faint)|hairline-soft|color-hairline)$/],
  ['accent-soft', /^accent-(soft|bg|light|dim)$/],
  ['accent-on', /^(accent-(on|ink)|on-primary|btn-label|text-on-(card|neon))$/],
  ['accent-hover', /^(accent-hover|primary-hover|brand-light)$/],
  ['accent-active', /^accent-active$/],
  ['accent', /^(accent|accent-1|primary|brand|accent-(blue|neon)|cw-color-primary)$/],
  ['accent-2', /^accent-2$/],
  ['success', /^(success|good|positive|pos)$/],
  ['warn', /^(warn|warning)$/],
  ['danger', /^(danger|bad|negative|neg|error)$/],
  ['font-display', /^(font-(display|heading|serif|head|title)|serif|display|heading-font)$/],
  ['font-body', /^(font-(body|sans|text|base)|sans|body-font)$/],
  ['font-mono', /^(font-mono|mono)$/],
  ['radius-sm', /^(radius-sm|r-sm)$/], ['radius-md', /^(radius|radius-md|r-md|r)$/], ['radius-lg', /^(radius-lg|r-lg)$/],
];
const DERIVED: Record<string, string> = {
  'accent-soft': 'color-mix(in oklab, var(--accent) 14%, var(--bg))',
  'accent-2': 'color-mix(in oklab, var(--accent) 62%, var(--fg))',
};
const PAPER = /^(paper|cream|bone|offwhite|light)$/, DARK = /^(black|dark|navy)$/;
/** Which of a template's variables take which token. `vars` are the custom properties it declares and uses, with their values. */
export function mapVars(vars: [string, string][]): { map: Record<string, string>; fit: Fit } {
  const map: Record<string, string> = {}, has = (r: string) => Object.values(map).includes(r);
  for (const [name] of vars) {
    if (TOKEN_NAMES.has(name)) { map[name] = name; continue; }
    const n = name.toLowerCase().replace(/^c-/, '');
    const hit = ROLE_RULES.find(([, re]) => re.test(n));
    if (hit) map[name] = hit[0];
  }
  const paper = vars.filter(([n]) => PAPER.test(n) && !map[n]);
  if (paper.length) map[paper[0][0]] = has('bg') ? 'surface' : 'bg';
  if (!has('fg')) { const d = vars.find(([n]) => DARK.test(n)); if (d) map[d[0]] = 'fg'; }
  if (!has('accent')) {
    const vivid = vars.find(([n, v]) => { if (map[n]) return false; const c = parseColor(v); if (!c || c[3] < 0.9) return false; const [, a, b] = rgbToLab(c); return Math.hypot(a, b) > 0.11; });
    if (vivid) map[vivid[0]] = 'accent';
  }
  const roles = new Set(Object.values(map)), core = ['bg', 'fg', 'accent'].filter((r) => roles.has(r)).length;
  const fit: Fit = core === 3 && roles.size >= 5 ? 'full' : core >= 2 ? 'partial' : 'own';
  return { map: fit === 'own' ? {} : map, fit };
}
/** CSS that puts a theme on a template. The tokens themselves come first, so derived values can use them. */
export function themeCss(tokens: Tokens, map: Record<string, string> = {}): string {
  const lines = Object.entries(tokens).map(([k, v]) => `  --${k}: ${v} !important;`);
  for (const [name, role] of Object.entries(map)) if (name !== role) lines.push(`  --${name}: ${DERIVED[role] || `var(--${role})`} !important;`);
  return `:root, body {\n${lines.join('\n')}\n}`;
}

/* ---------- writing tokens out ---------- */
const HEAD = (name: string) => `${name} · สร้างจาก DDUXUI`;
export const tokensCss = (t: Tokens, name: string) => `/* ${HEAD(name)} */\n:root {\n${Object.entries(t).map(([k, v]) => `  --${k}: ${v};`).join('\n')}\n}\n`;
const flat = (t: Tokens, k: string): string => { const v = t[k]; if (COLORS.has(k)) return hexOf(v, t) || v; return v.replace(/var\(--([\w-]+)\)/g, (_, n: string) => (t[n] ? flat(t, n) : `var(--${n})`)); };
export const tokensScss = (t: Tokens, name: string) => `// ${HEAD(name)}\n${Object.keys(t).map((k) => `$${k}: ${flat(t, k)};`).join('\n')}\n`;
export const tokensTs = (t: Tokens, name: string) => `/* ${HEAD(name)} */\nexport const tokens = ${JSON.stringify(Object.fromEntries(Object.keys(t).map((k) => [k, flat(t, k)])), null, 2)} as const;\nexport type Token = keyof typeof tokens;\n`;
export function tokensTailwind(t: Tokens, name: string): string {
  const line = (k: string): string | null => {
    if (COLORS.has(k)) return `  --color-${k}: var(--${k});`;
    if (/^(font|text|radius|leading|tracking)-/.test(k)) return `  --${k}: var(--${k});`;
    if (k.startsWith('elev-')) return `  --shadow-${k.slice(5)}: var(--${k});`;
    return null;
  };
  // `inline` keeps utilities pointing at the live variable, so a theme change still applies
  return `/* ${HEAD(name)} · Tailwind CSS v4 */\n@import "tailwindcss";\n@import "./tokens.css";\n\n@theme inline {\n${Object.keys(t).map(line).filter(Boolean).join('\n')}\n}\n`;
}
export function tokensDtcg(t: Tokens, name: string): string {
  const type = (k: string) => (COLORS.has(k) ? 'color' : k.startsWith('font-') ? 'fontFamily' : k.startsWith('motion-') ? 'duration' : k.startsWith('ease-') ? 'cubicBezier' : /^(text|space|radius|section|container)-/.test(k) ? 'dimension' : k.startsWith('leading-') ? 'number' : 'string');
  const value = (k: string): unknown => { const v = flat(t, k); if (k.startsWith('font-')) return v.split(',').map((f) => f.trim().replace(/^["']|["']$/g, '')); if (k.startsWith('ease-')) { const m = v.match(/cubic-bezier\((.+)\)/); return m ? m[1].split(',').map(Number) : v; } if (k.startsWith('leading-') && !Number.isNaN(Number(v))) return Number(v); return v; };
  const out: Record<string, unknown> = { $description: HEAD(name) };
  for (const g of TOKEN_GROUPS) { const o: Record<string, unknown> = {}; for (const k of g.tokens) if (t[k]) o[k] = { $type: type(k), $value: value(k) }; out[g.id] = o; }
  return `${JSON.stringify(out, null, 2)}\n`;
}
