<script setup lang="ts">
/* The front door. One 3D flight behind the page, driven by scrolling; every scene shows a real part of the system. */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { active, groupOf, motion, s, themeOf, thumb, tokensOf } from '../store';
import { fromStandard, setTheme } from '../sim';
import { hexOf } from '../../shared/tokens.ts';
import type { Hit, Stage } from '../landing/stage';
import { makeSound, tapes } from '../landing/sound';
import Emblem from '../ui/Emblem.vue';
import Icon from '../ui/Icon.vue';
const router = useRouter(), root = ref<HTMLElement>(), canvas = ref<HTMLCanvasElement>(), secs = ref<HTMLElement[]>([]), tip = ref<HTMLElement>(), eq = ref<HTMLElement>(), stage = shallowRef<Stage>(), shown = ref(false), plain = ref(false), chapter = ref(0), over = ref<Hit | null>(null), leaving = ref(false);
const PARTS = ['เริ่ม', 'คลัง Template', 'ธีม', 'ทีม AI', 'ส่งออก'];

/* ---------- content ---------- */
const picks = computed(() => { const by = s.groups.map((g) => s.templates.filter((t) => t.group === g.id && t.thumb)), out = []; for (let i = 0; out.length < 48 && i < 60; i++) for (const l of by) if (l[i] && out.length < 48) out.push(l[i]); return out; });
const worlds = computed(() => [{ id: active.value.theme, name: active.value.name, own: true }, ...['tetris', 'theverge', 'voltagent', 'claude', 'colorful'].filter((x) => themeOf(x) && x !== active.value.theme).map((x) => ({ id: x, name: themeOf(x)!.name.replace(/\s*\(.*\)/, ''), own: false }))]), wear = ref(1), world = computed(() => worlds.value[wear.value] || worlds.value[0]);
const tokens = (w: { id: string; own: boolean }) => (w.own ? tokensOf(active.value) : themeOf(w.id)!.tokens), hex = (w: { id: string; own: boolean }, k: string, or: string) => { const t = tokens(w); return hexOf(t[k], t) || or; };
const look = (w: { id: string; own: boolean }) => ({ bg: hex(w, 'bg', '#0b0a1a'), surface: hex(w, 'surface', hex(w, 'bg', '#14122a')), fg: hex(w, 'fg', '#ffffff'), accent: hex(w, 'accent', '#ff9a4d') });
const isDark = (c: string) => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114 < 120; };
const cardStyle = computed(() => { const t = tokens(world.value), l = look(world.value); return { '--c-bg': l.bg, '--c-sf': l.surface, '--c-fg': l.fg, '--c-ac': l.accent, '--c-on': hex(world.value, 'accent-on', isDark(l.accent) ? '#ffffff' : '#111111'), '--c-mu': hex(world.value, 'muted', l.fg), '--c-ln': t.border || l.fg, '--c-r': t['radius-md'] || t['radius-sm'] || '8px', '--c-ft': `${t['font-display'] || t['font-body'] || 'inherit'}, var(--body)`, '--c-fb': `${t['font-body'] || 'inherit'}, var(--body)` }; });
function dress(i: number) { wear.value = i; const l = look(world.value); stage.value?.wear({ ...l, dark: isDark(l.bg) }); sound.fx('theme'); }
function tryTheme() { const w = world.value; fromStandard(); if (!w.own) setTheme(w.id); void router.push('/simulate'); }
const mate = ref(0), member = computed(() => s.crew[mate.value]); function meet(i: number, loud = true) { if (mate.value !== i && loud) sound.fx('hover'); mate.value = i; stage.value?.pick(i); }
const shot = computed(() => (over.value?.kind === 'shot' ? picks.value[over.value.index] : null));

/* ---------- sound ---------- */
const sound = makeSound(Number(localStorage.getItem('ddux-volume') ?? .7)), playing = ref(false), vol = ref(Number(localStorage.getItem('ddux-volume') ?? .7)), wanted = () => localStorage.getItem('ddux-sound') !== 'off';
async function play(on: boolean, keep = true) { if (keep) localStorage.setItem('ddux-sound', on ? 'on' : 'off'); playing.value = on; if (on) { try { await sound.play(); sound.scene(at, 0); } catch { playing.value = false; } } else sound.pause(); }
const setVol = (v: number) => { vol.value = v; localStorage.setItem('ddux-volume', String(v)); sound.volume(v); };
/** Browsers allow sound only after a click or a key, so the music starts with the first one unless it was switched off before. */
const first = (e: Event) => { const el = e.target as Element; if (e instanceof KeyboardEvent && (['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key) || e.key.toLowerCase() === 'm')) return; if (el.closest?.('.snd, a, [data-leave]')) return; removeEventListener('pointerup', first); removeEventListener('keydown', first); if (!playing.value && wanted()) void play(true, false); };
const hidden = () => { if (document.hidden) { if (playing.value) sound.pause(); } else if (playing.value) void sound.play(); };

/* ---------- scrolling ---------- */
let at = 0, stops: [number, number][] = [], beat = 0; const ENTER = [0, .72, 1.86, 2.86, 3.94], LEAVE = [.12, 1.42, 2.4, 3.3, 4];
function measure() { const vh = innerHeight; stops = secs.value.flatMap((el, i): [number, number][] => [[el.offsetTop, ENTER[i]], [Math.max(el.offsetTop + 1, el.offsetTop + el.offsetHeight - vh), LEAVE[i]]]); follow(true); }
function follow(jump = false) { const y = scrollY; let i = 0; while (i < stops.length - 2 && y > stops[i + 1][0]) i++; const [a, b] = [stops[i], stops[i + 1]]; at = a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (y - a[0]) / Math.max(1, b[0] - a[0]))); chapter.value = at < .45 ? 0 : at < 1.65 ? 1 : at < 2.65 ? 2 : at < 3.6 ? 3 : 4; stage.value?.to(motion.value ? at : [0, 1, 2.1, 3, 4][chapter.value], jump); }
const scrolled = () => follow(), go = (i: number) => { const el = secs.value[i]; scrollTo({ top: el.offsetTop + (i ? Math.min(innerHeight * .25, (el.offsetHeight - innerHeight) / 2) : 0), behavior: motion.value ? 'smooth' : 'auto' }); };

/* ---------- pointer ---------- */
const clear = (e: Event) => !(e.target as Element).closest('a, button, input, .solid');
function hover(h: Hit | null, x: number, y: number) { const same = h?.kind === over.value?.kind && h?.index === over.value?.index; if (!same) { over.value = h; if (h) sound.fx('hover'); if (h?.kind === 'crew') meet(h.index, false); } if (h?.kind === 'shot' && tip.value) tip.value.style.transform = `translate(${Math.min(x + 18, innerWidth - 270)}px, ${Math.min(y + 18, innerHeight - 90)}px)`; }
const move = (e: PointerEvent) => { if (clear(e)) stage.value?.pointer(e.clientX, e.clientY, e.pointerType === 'mouse'); else stage.value?.leave(); };
function click(e: MouseEvent) { if (!clear(e) || leaving.value) return; const h = stage.value?.tap(e.clientX, e.clientY); if (!h) return; if (h.kind === 'pilot') { if (motion.value) stage.value!.pilot.happy(); else stage.value!.pilot.glad(1.5); sound.fx('trick'); } else if (h.kind === 'crew') { meet(h.index); sound.fx('tap'); } else { sound.fx('tap'); void router.push(`/catalog/${encodeURIComponent(picks.value[h.index].id)}`); } }
const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey) void play(!playing.value); };
/** The rocket goes first, then the door opens. */
function liftOff() { if (leaving.value) return; if (!motion.value || !stage.value || plain.value) { void router.push('/home'); return; } leaving.value = true; stage.value.launch(); sound.fx('launch'); const t0 = performance.now(), st = stage.value.st; const run = (now: number) => { if (!stage.value) return; const t = (now - t0) / 1650; st.warp = Math.max(0, t - .5) * 1.8; st.white = Math.max(0, t - .68) * 3.1; if (t < 1) requestAnimationFrame(run); else void router.push('/home'); }; requestAnimationFrame(run); }

let ro: ResizeObserver, gone = false, bars: HTMLElement[] = [];
onMounted(async () => {
  ro = new ResizeObserver(measure); ro.observe(root.value!); addEventListener('scroll', scrolled, { passive: true }); addEventListener('pointerup', first); addEventListener('keydown', first); addEventListener('keydown', key); document.addEventListener('visibilitychange', hidden); measure(); bars = [...eq.value!.children] as HTMLElement[];
  if (wanted() && navigator.userActivation?.hasBeenActive) void play(true, false);
  try {
    const { makeStage } = await import('../landing/stage'); if (gone) return;
    const st = await makeStage({ canvas: canvas.value!, moving: motion.value, hues: s.crew.map((c) => c.hue), shots: picks.value.map((t) => ({ id: t.id, title: t.title, src: thumb(t), hue: groupOf(t.group).hue })), onHover: hover,
      onFrame(speed, now) { if (beat++ % 3) return; if (playing.value) { sound.scene(now, speed); sound.bars(5).forEach((v, i) => { bars[i].style.transform = `scaleY(${(.16 + v * .84).toFixed(2)})`; }); } } });
    if (gone) { st.dispose(); return; } stage.value = st; const l = look(world.value); st.wear({ ...l, dark: isDark(l.bg) }, true); follow(true); tapes(); st.start(); shown.value = true; (window as unknown as { __stage?: Stage }).__stage = st;
  } catch (e) { console.warn('ฉาก 3D เปิดไม่ได้ ใช้ภาพนิ่งแทน', e); plain.value = true; }
});
watch(motion, (v) => { stage.value?.move(v); follow(true); }); watch(playing, (v) => { if (!v) for (const b of bars) b.style.transform = 'scaleY(.16)'; });
onBeforeUnmount(() => { gone = true; ro?.disconnect(); removeEventListener('scroll', scrolled); removeEventListener('pointerup', first); removeEventListener('keydown', first); removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hidden); sound.dispose(); stage.value?.dispose(); stage.value = undefined; delete (window as unknown as { __stage?: Stage }).__stage; });
</script>
<template>
  <div ref="root" class="land" :class="{ hit: over, leaving }" @pointermove="move" @pointerleave="stage?.leave()" @click="click">
    <div class="view" aria-hidden="true"><canvas ref="canvas" :class="{ on: shown }" /></div>
    <header class="top"><RouterLink to="/home" class="brand solid" aria-label="DDUXUI เข้าใช้งาน"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><circle cx="16" cy="16" r="5.500" fill="var(--sun)" /><ellipse cx="16" cy="16" rx="13" ry="4.600" fill="none" stroke="var(--ice)" stroke-width="1.900" transform="rotate(-24 16 16)" /></svg><b>DDUXUI</b></RouterLink>
      <div class="snd solid" role="group" aria-label="เสียง"><button class="play" :aria-label="playing ? 'หยุดเสียง' : 'เล่นเสียง'" title="กด M เพื่อเปิดหรือหยุดเสียง" @click="play(!playing)"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path v-if="playing" d="M6 4.500h4v15H6zM14 4.500h4v15h-4z" /><path v-else d="M7 4l13 8-13 8z" /></svg><span ref="eq" class="eq" aria-hidden="true"><i v-for="i in 5" :key="i" /></span><span class="tx">{{ playing ? 'หยุดเสียง' : 'เล่นเสียง' }}</span></button><input type="range" min="0" max="1" step=".05" :value="vol" aria-label="ระดับเสียง" :style="{ '--v': vol }" @input="setVol(Number(($event.target as HTMLInputElement).value))" /></div>
      <RouterLink to="/home" class="btn enter solid">เข้าใช้งาน</RouterLink></header>
    <nav class="stops" aria-label="ส่วนของหน้า"><button v-for="(p, i) in PARTS" :key="p" :aria-current="chapter === i ? 'true' : undefined" @click="go(i)"><span>{{ p }}</span><i /></button></nav>
    <div ref="tip" class="tip" :class="{ on: shot && chapter === 1 }" aria-hidden="true"><b>{{ shot?.title }}</b><small>{{ shot ? groupOf(shot.group).label : '' }}</small></div>

    <section :ref="(el) => { secs[0] = el as HTMLElement; }" class="s0"><div class="copy"><h1>มาตรฐานเดียว<br />ไปได้ทุกโปรเจกต์</h1><p>เลือก template กับธีมที่ใช่ ลองกับหน้าจอจริง แล้วส่งออกไปใช้ต่อได้เลย</p><div class="row"><RouterLink to="/home" class="btn go big">เข้าใช้งาน</RouterLink><button class="btn big glass" @click="go(1)">พาบินดูระบบ<Icon name="down" /></button></div></div></section>
    <section :ref="(el) => { secs[1] = el as HTMLElement; }" class="s1"><div class="copy"><h2>{{ s.templates.length }} หน้าจอ<br />หยิบไปใช้ได้เลย</h2><p>จัดไว้ {{ s.groups.length }} กลุ่ม ตั้งแต่แดชบอร์ดถึงฉาก 3D กดที่ภาพรอบตัวเพื่อเปิดดูของจริง</p><RouterLink to="/catalog" class="btn big glass">เปิดคลัง Template</RouterLink></div></section>
    <section :ref="(el) => { secs[2] = el as HTMLElement; }" class="s2 right" :class="{ day: !isDark(look(world).bg) }"><div class="copy"><h2>เปลี่ยนธีม<br />เปลี่ยนทั้งเมือง</h2><p>ค่าสีชุดเดียวกันนี้เปลี่ยนหน้าจอของคุณทั้งระบบ มีให้เลือก {{ s.themes.length }} ธีม</p>
      <div class="worlds" role="group" aria-label="เลือกธีมให้เมือง"><button v-for="(w, i) in worlds" :key="w.id" :aria-pressed="wear === i" @click="dress(i)"><span class="sw"><i :style="{ background: look(w).bg }" /><i :style="{ background: look(w).fg }" /><i :style="{ background: look(w).accent }" /></span>{{ w.name }}</button></div>
      <div class="mini solid" :style="cardStyle"><div><b>คำขอลาพักร้อน</b><span>3 วัน เริ่ม 12 มกราคม</span></div><i class="ok">อนุมัติ</i></div>
      <button class="btn big glass" data-leave @click="tryTheme">ลองธีมนี้กับหน้าจอจริง</button></div></section>
    <section :ref="(el) => { secs[3] = el as HTMLElement; }" class="s3 right"><div class="copy"><h2>ทีม AI {{ s.crew.length }} คน<br />ช่วยคุณออกแบบ</h2><p class="who" aria-live="polite"><b>{{ member.name }}</b> {{ member.role }}<br />{{ member.duty }}</p>
      <div class="mates" role="group" aria-label="สมาชิกทีม AI"><button v-for="(m, i) in s.crew" :key="m.id" :aria-pressed="mate === i" :aria-label="`${m.name} ${m.role}`" @click="meet(i)" @pointerenter="meet(i)" @focus="meet(i)"><Emblem :m="m" :size="46" /></button></div><RouterLink to="/crew" class="btn big glass">คุยกับทีม AI</RouterLink></div></section>
    <section :ref="(el) => { secs[4] = el as HTMLElement; }" class="s4"><div class="copy"><h2>พร้อมส่งออก</h2><p>ได้ทั้ง CSS, Tailwind, SCSS, TypeScript และ Design Tokens โหลดเป็น ZIP หรือใส่ลงโฟลเดอร์โปรเจกต์ได้ทันที</p><button class="btn go big" data-leave :disabled="leaving" @click="liftOff"><Icon name="launch" />ปล่อยจรวด แล้วเริ่มออกแบบ</button></div></section>
  </div>
</template>
<style scoped>
.land { position: relative; color: #fff; background: #a55a8e; overflow-x: clip; } .hit { cursor: pointer; } .leaving { pointer-events: none; }
.view { position: fixed; inset: 0; background: #b5637f url(/landing.webp) center / cover; } canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; transition: opacity .7s var(--out); touch-action: pan-y; } canvas.on { opacity: 1; }
.top { position: fixed; inset: 0 0 auto; z-index: 20; display: flex; align-items: center; gap: 12px; padding: 18px var(--pad); } .solid { background: #14122a; } .brand { display: flex; align-items: center; gap: 9px; min-height: 48px; padding: 0 18px 0 13px; margin-right: auto; color: #fff; text-decoration: none; font: 700 1.1875rem var(--display); letter-spacing: .04em; border-radius: 12px 4px 12px 4px; corner-shape: bevel; }
.snd { display: flex; align-items: center; min-height: 48px; padding-right: 18px; border-radius: 12px 4px 12px 4px; corner-shape: bevel; } .play { display: flex; align-items: center; gap: 11px; min-height: 48px; padding: 0 14px 0 16px; white-space: nowrap; } .tx { min-width: 4.4em; } .eq { display: flex; align-items: center; gap: 3px; height: 20px; } .eq i { width: 3px; height: 100%; border-radius: 2px; background: var(--ice); transform: scaleY(.16); }
.snd input { appearance: none; width: 84px; height: 32px; margin: 0; background: none; cursor: pointer; } .snd input::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: linear-gradient(90deg, var(--ice) calc(var(--v) * 100%), var(--line-2) 0); } .snd input::-moz-range-track { height: 4px; border-radius: 2px; background: linear-gradient(90deg, var(--ice) calc(var(--v) * 100%), var(--line-2) 0); } .snd input::-webkit-slider-thumb { appearance: none; width: 16px; height: 16px; margin-top: -6px; border-radius: 50%; background: #fff; } .snd input::-moz-range-thumb { width: 16px; height: 16px; border: 0; border-radius: 50%; background: #fff; }
.enter { min-height: 48px; } .big { min-height: 54px; padding: 10px 26px; font-size: 1.0625rem; border-radius: 13px 4px 13px 4px; } .glass { background: #1a1640; } .btn.glass:not(:disabled):hover { background: #312a6b; }
.stops { position: fixed; right: calc(var(--pad) - 12px); top: 50%; z-index: 15; transform: translateY(-50%); display: grid; } .stops button { display: flex; align-items: center; justify-content: flex-end; gap: 12px; min-height: 40px; padding: 0 12px; } .stops i { width: 9px; height: 9px; background: #fff; border: 2px solid #14122a; box-sizing: content-box; transform: rotate(45deg); transition: transform .24s var(--out), background-color .2s; } .stops [aria-current] i { background: var(--sun); transform: rotate(45deg) scale(1.55); } .stops span { padding: 3px 11px; border-radius: 6px; background: #14122a; font-size: .875rem; opacity: 0; transform: translateX(6px); transition: opacity .16s, transform .2s var(--out); pointer-events: none; } .stops button:hover span, .stops button:focus-visible span { opacity: 1; transform: none; }
.tip { position: fixed; left: 0; top: 0; z-index: 18; max-width: 250px; padding: 10px 15px; border-radius: 10px 3px 10px 3px; corner-shape: bevel; background: #14122a; opacity: 0; pointer-events: none; transition: opacity .14s; } .tip.on { opacity: 1; } .tip b { display: block; font-weight: 600; line-height: 1.4; } .tip small { color: var(--ice); }

section { position: relative; } .s0 { height: 165vh; } .s1 { height: 290vh; } .s2 { height: 270vh; } .s3 { height: 240vh; } .s4 { height: 150vh; }
.copy { position: sticky; top: 0; z-index: 2; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 22px; width: min(600px, 47vw); min-height: 100vh; min-height: 100dvh; margin-left: clamp(16px, 6vw, 110px); padding: 90px 0 60px; pointer-events: none; } .copy > * { pointer-events: auto; } .copy h1, .copy h2, .copy p { pointer-events: none; } .right .copy { margin-left: auto; margin-right: clamp(64px, 8vw, 140px); width: min(500px, 40vw); }
.copy::before { content: ''; position: absolute; z-index: -1; inset: 4vh -16vw 4vh -18vw; background: radial-gradient(closest-side, rgba(22, 9, 54, .84), rgba(22, 9, 54, .58) 50%, transparent); pointer-events: none; }
h1 { font-size: clamp(2.5rem, 5.7vw, 5.75rem); font-weight: 700; line-height: 1.22; letter-spacing: -.01em; } h2 { font-size: clamp(2.125rem, 4.1vw, 4rem); font-weight: 700; line-height: 1.25; } .copy p { max-width: 33em; font-size: clamp(1.0625rem, 1.25vw, 1.3125rem); line-height: 1.7; color: #f3edff; } .row { gap: 14px; }
.s1 .copy p { max-width: 25em; } :is(.s4, .day) .copy { color: #1d1650; } :is(.s4, .day) .copy p { color: #322a68; } :is(.s4, .day) .copy::before { background: radial-gradient(closest-side, rgba(255, 246, 232, .9), rgba(255, 246, 232, .55) 52%, transparent); }
.worlds { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; width: 100%; } .worlds button { color: #fff; display: flex; align-items: center; gap: 11px; min-height: 50px; padding: 0 14px; background: #14122a; border-radius: 11px 3px 11px 3px; corner-shape: bevel; transition: background-color .16s, transform .16s var(--out); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .worlds button:active { transform: scale(.97); } .worlds button:not([aria-pressed='true']):hover { background: #312a6b; } .worlds [aria-pressed='true'] { background: var(--ice); color: #06202f; font-weight: 600; } .sw i { width: 15px; height: 20px; }
.mini { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 17px 20px; background: var(--c-sf); color: var(--c-fg); border: 1px solid var(--c-ln); border-radius: var(--c-r); font-family: var(--c-fb); transition: background-color .3s, color .3s; } .mini b { display: block; font: 600 1.0625rem/1.5 var(--c-ft); } .mini span { font-size: .9375rem; color: var(--c-mu); } .ok { flex: none; padding: 8px 18px; font-style: normal; font-weight: 600; background: var(--c-ac); color: var(--c-on); border-radius: var(--c-r); }
.who { min-height: 5.1em; } .who b { font: 600 1.3em var(--display); margin-right: .3em; color: var(--sun-2); } .mates { display: flex; flex-wrap: wrap; gap: 8px; } .mates button { padding: 4px; border-radius: 50%; border: 2px solid transparent; transition: transform .2s var(--out); } .mates [aria-pressed='true'] { border-color: var(--ice); transform: translateY(-4px); }
@media (max-width: 1000px) { .tx { display: none; } }
@media (max-width: 760px), (max-aspect-ratio: 19/20) {
  .top { padding: 12px 16px; gap: 8px; } .brand b, .snd input { display: none; } .brand { padding: 0 9px; } .snd { padding: 0; } .stops { display: none; }
  .copy, .right .copy { width: auto; margin: 0; padding: 84px 20px calc(30px + env(safe-area-inset-bottom)); justify-content: flex-end; gap: 14px; } .copy::before { inset: 38vh 0 0; background: linear-gradient(transparent, rgba(24, 10, 58, .8) 42%); } :is(.s4, .day) .copy::before { background: linear-gradient(transparent, rgba(255, 246, 232, .92) 42%); } .worlds button { min-height: 46px; padding: 0 11px; font-size: .9375rem; } .s2 .copy > p { display: none; } .mini { padding: 12px 15px; } .mates { gap: 2px; justify-content: space-between; width: 100%; } .mates button { padding: 1px; }
}
@media (max-width: 400px) { .mates { flex-wrap: nowrap; } .mates :deep(.em) { width: 41px !important; height: 41px !important; } }
</style>
