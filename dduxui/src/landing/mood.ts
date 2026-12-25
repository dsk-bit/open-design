/* The colours a template shows at first sight, read from its thumbnail, so the sky of its landing page belongs to it. */
export interface Mood { bg: string; surface: string; fg: string; accent: string; dark: boolean }
export const isDark = (c: string) => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114 < 120; };
const known = new Map<string, Mood>(), hex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
export async function moodOf(src: string): Promise<Mood> {
  const had = known.get(src); if (had) return had; const out: Mood = { bg: '#14122a', surface: '#1c1938', fg: '#ffffff', accent: '#ff9a4d', dark: true };
  try {
    const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'), W = c.width = 56, H = c.height = 35, x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, bins = new Map<number, number[]>(); let best = 0;
    for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]], k = (r >> 5) << 6 | (g >> 5) << 3 | b >> 5, l = bins.get(k) || [0, 0, 0, 0]; l[0] += r; l[1] += g; l[2] += b; l[3]++; bins.set(k, l); }
    const list = [...bins.values()].map((l) => ({ c: [l[0] / l[3], l[1] / l[3], l[2] / l[3]], n: l[3] })).sort((a, b) => b.n - a.n), top = list[0].c; out.bg = hex(top); out.dark = isDark(out.bg); out.surface = hex(top.map((v) => v + ((out.dark ? 255 : 255) - v) * .08)); out.fg = out.dark ? '#ffffff' : '#17142e';
    for (const l of list) { const hi = Math.max(...l.c), lo = Math.min(...l.c), v = ((hi - lo) / 255) ** 1.3 * Math.min(1, l.n / 14) ** .5; if (v > best && hi > 70) { best = v; out.accent = hex(l.c); } } if (best < .05) out.accent = out.dark ? '#8fd6ff' : '#6f7be8';
  } catch { /* keeps the house colours */ } known.set(src, out); return out;
}
