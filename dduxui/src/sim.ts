/* What the Simulator is showing. It starts from the active standard and changes nothing there until the user saves. */
import { computed, reactive, ref } from 'vue';
import type { Tokens } from '../shared/tokens.ts';
import { active, themeOf } from './store';

export const sim = reactive({ from: '', template: 'dashboard', theme: '', overrides: {} as Tokens, versus: 'linear-app', view: 'one' as 'one' | 'all' | 'versus', device: innerWidth < 760 ? 'mobile' : 'desktop', turned: false, zoom: 0, still: false, rtl: false, outline: false, inspect: false, meter: false, text: 1, vision: '' });
export const DEVICES = [{ id: 'desktop', label: 'เดสก์ท็อป', w: 1440, h: 900 }, { id: 'laptop', label: 'แล็ปท็อป', w: 1280, h: 760 }, { id: 'tablet', label: 'แท็บเล็ต', w: 820, h: 1180 }, { id: 'mobile', label: 'มือถือ', w: 390, h: 844 }];
type Look = { theme: string; overrides: Tokens };
const past = ref<Look[]>([]), next = ref<Look[]>([]); let last = { key: '', at: 0 };
const snap = (): Look => ({ theme: sim.theme, overrides: { ...sim.overrides } });
/** Dragging one slider is one step back, not fifty. */
function remember(key: string) { const t = Date.now(); if (key !== last.key || t - last.at > 900) { past.value = [...past.value.slice(-49), snap()]; next.value = []; } last = { key, at: t }; }
export const canUndo = computed(() => past.value.length > 0), canRedo = computed(() => next.value.length > 0);
export function undo() { const p = past.value.pop(); if (p) { next.value.push(snap()); Object.assign(sim, p); last.key = ''; } }
export function redo() { const p = next.value.pop(); if (p) { past.value.push(snap()); Object.assign(sim, p); last.key = ''; } }
export const simTokens = computed<Tokens>(() => ({ ...(themeOf(sim.theme)?.tokens || {}), ...sim.overrides }));
/** Hover and pressed shades follow a new accent, unless the theme already derives them or the user set their own. */
const SHADES: Tokens = { 'accent-hover': 'color-mix(in oklab, var(--accent), black 10%)', 'accent-active': 'color-mix(in oklab, var(--accent), black 18%)' };
export function setToken(k: string, v: string | null) {
  remember(k); const o = { ...sim.overrides }, base = themeOf(sim.theme)?.tokens || {}; if (v === null || v === base[k]) delete o[k]; else o[k] = v;
  if (k === 'accent') for (const [n, mix] of Object.entries(SHADES)) { if (!base[n] || base[n].includes('var(--accent)')) continue; if (!o.accent) { if (o[n] === mix) delete o[n]; } else if (!o[n]) o[n] = mix; }
  sim.overrides = o;
}
export function setTheme(id: string) { if (id === sim.theme) return; remember(`theme:${id}`); sim.theme = id; }
export function fromStandard(force = false) { const a = active.value; if (!force && sim.from === a.id) return; sim.from = a.id; sim.theme = a.theme; sim.overrides = { ...a.overrides }; past.value = []; next.value = []; last.key = ''; }
const same = (a: Tokens, b: Tokens) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((x) => a[x] === b[x]); };
export const dirty = computed(() => sim.theme !== active.value.theme || !same(sim.overrides, active.value.overrides));
