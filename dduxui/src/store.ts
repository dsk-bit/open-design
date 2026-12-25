import { computed, reactive, ref, watch } from 'vue';
import type { Engine, Group, Member, Project, Standard, Template, Theme } from './types';
import type { Tokens } from '../shared/tokens.ts';

export async function api<T = any>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  let r: Response; try { r = await fetch(`/api${path}`, { method, headers: { 'x-dduxui': '1', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }); } catch { throw new Error('ติดต่อระบบไม่ได้ ตรวจว่าหน้าต่างที่รัน DDUXUI ยังเปิดอยู่'); }
  const out = await r.json().catch(() => ({})); if (!r.ok) throw new Error(out.error || 'ทำรายการไม่สำเร็จ'); return out;
}
/** Downloads go through fetch so they carry the same header as every other write. */
export async function download(path: string, body: unknown): Promise<string> {
  const r = await fetch(`/api${path}`, { method: 'POST', headers: { 'x-dduxui': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'ดาวน์โหลดไม่สำเร็จ');
  const name = decodeURIComponent(r.headers.get('Content-Disposition')?.split("''")[1] || 'download'), url = URL.createObjectURL(await r.blob()), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); return name;
}

export const s = reactive({
  ready: false, lost: '', version: '', groups: [] as Group[], themeGroups: [] as string[], templates: [] as Template[], drafts: [] as Template[], themes: [] as Theme[],
  standards: [] as Standard[], active: '', projects: [] as Project[], crew: [] as Member[], engine: null as Engine | null, running: [] as string[],
});
export async function boot() { try { Object.assign(s, await api('/boot'), { ready: true, lost: '' }); } catch (e) { s.lost = (e as Error).message; } }

const byTemplate = computed(() => new Map([...s.templates, ...s.drafts].map((t) => [t.id, t]))), byTheme = computed(() => new Map(s.themes.map((t) => [t.id, t]))), byGroup = computed(() => new Map(s.groups.map((g) => [g.id, g])));
export const templateOf = (id: string) => byTemplate.value.get(id);
export const themeOf = (id: string) => byTheme.value.get(id);
export const groupOf = (id: string): Group => byGroup.value.get(id) || { id: 'draft', code: 'AI', label: 'แบบร่างจากทีม AI', desc: 'หน้าจอที่ทีม AI สร้างให้', hue: 285 };
export const memberOf = (id?: string) => s.crew.find((m) => m.id === id) || s.crew[0];
export const active = computed(() => s.standards.find((x) => x.id === s.active) || s.standards[0]);
export const tokensOf = (x: Pick<Standard, 'theme' | 'overrides'>): Tokens => ({ ...(themeOf(x.theme)?.tokens || {}), ...x.overrides });
export const activeTokens = computed(() => tokensOf(active.value));
export const fileId = (id: string) => id.replace(':', '~');
export const thumb = (t: Template) => `/thumbs/${fileId(t.id)}.webp`;
export const has = (id: string) => active.value.templates.includes(id);

export async function patchStandard(patch: Partial<Standard>, id = s.active) {
  const i = s.standards.findIndex((x) => x.id === id), before = s.standards[i]; s.standards[i] = { ...before, ...patch }; // shows at once, goes back if the server refuses
  try { s.standards[i] = await api(`/standards/${id}`, patch); } catch (e) { s.standards[i] = before; throw e; }
}
export async function toggleTemplate(t: Template) {
  const on = !has(t.id); try { await patchStandard({ templates: on ? [...active.value.templates, t.id] : active.value.templates.filter((x) => x !== t.id) }); say(on ? `เพิ่ม ${t.title} เข้า ${active.value.name}` : `เอา ${t.title} ออกแล้ว`); } catch (e) { oops(e); }
}
export async function useStandard(id: string) { const old = s.active; s.active = id; try { await api(`/standards/${id}/activate`, {}); } catch (e) { s.active = old; oops(e); } }
export async function newStandard(b: Partial<Standard>) { const x = await api<Standard>('/standards', b); s.standards.push(x); s.active = x.id; return x; }

/* ---------- messages ---------- */
export const toasts = ref<{ id: number; text: string; bad: boolean; go?: { label: string; run: () => void } }[]>([]); let n = 0;
export function say(text: string, bad = false, go?: { label: string; run: () => void }) { const id = ++n; toasts.value = [...toasts.value.slice(-2), { id, text, bad, go }]; setTimeout(() => drop(id), bad || go ? 7000 : 3200); }
export const drop = (id: number) => { toasts.value = toasts.value.filter((t) => t.id !== id); };
export const oops = (e: unknown) => say(e instanceof Error ? e.message : 'ทำรายการไม่สำเร็จ', true);
export async function copy(text: string, what = 'คัดลอกแล้ว') { try { await navigator.clipboard.writeText(text); say(what); } catch { say('เบราว์เซอร์ไม่ยอมให้คัดลอก เลือกข้อความแล้วคัดลอกเอง', true); } }

/* ---------- motion ---------- */
// On unless the user turns it off here. Many computers have Windows animation effects off for speed, which would leave this app looking broken.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const motionWant = ref<'auto' | 'on' | 'off'>((localStorage.getItem('ddux-motion') as 'on') || 'on'), calmNow = ref(calm.matches);
calm.addEventListener('change', () => { calmNow.value = calm.matches; });
export const motion = computed(() => (motionWant.value === 'auto' ? !calmNow.value : motionWant.value === 'on'));
watch(motionWant, (v) => localStorage.setItem('ddux-motion', v)); watch(motion, (v) => { document.documentElement.dataset.motion = v ? 'on' : 'off'; }, { immediate: true });

/* ---------- live events ---------- */
type Handler = (e: any) => void; const handlers = new Set<Handler>();
export const onEvent = (h: Handler) => { handlers.add(h); return () => { handlers.delete(h); }; };
export function listen() {
  const es = new EventSource('/api/events'); let dropped = false;
  es.onopen = () => { if (dropped) { dropped = false; void boot(); for (const h of handlers) h({ type: 'reconnected' }); } };
  es.onerror = () => { dropped = true; };
  es.onmessage = async (m) => {
    const e = JSON.parse(m.data);
    if (e.type === 'run') s.running = e.state === 'running' ? [...new Set([...s.running, e.chat])] : s.running.filter((x) => x !== e.chat);
    for (const h of handlers) h(e);
    try { if (e.type === 'drafts') s.drafts = await api('/drafts'); if (e.type === 'standards') { const r = await api('/standards'); s.standards = r.standards; if (!r.standards.some((x: { id: string }) => x.id === s.active)) s.active = r.active; /* another tab's choice must not replace what is being edited here */ } if (e.type === 'engine') s.engine = (await api('/boot')).engine; } catch { /* the next event or reload catches up */ }
  };
}
export const kb = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(b < 10240 ? 1 : 0)} KB` : `${(b / 1048576).toFixed(1)} MB`);
export const ago = (t: number) => { const d = (Date.now() - t) / 60000; return d < 1 ? 'เมื่อครู่' : d < 60 ? `${Math.floor(d)} นาทีก่อน` : d < 1440 ? `${Math.floor(d / 60)} ชม. ก่อน` : new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }); };
export function find<T>(list: T[], q: string, text: (x: T) => string): T[] { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return w.length ? list.filter((x) => { const t = text(x).toLowerCase(); return w.every((k) => t.includes(k)); }) : list; }
export const FIT = { full: 'เปลี่ยนธีมได้ทั้งหน้า', partial: 'เปลี่ยนธีมได้บางส่วน', own: 'ใช้สีเดิมของแบบ' };
export const KIND = { page: 'หน้าเว็บ', deck: 'สไลด์', motion: 'โมชั่น' };
