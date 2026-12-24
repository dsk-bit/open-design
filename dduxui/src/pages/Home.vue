<script setup lang="ts">
/* The station: eleven modules (template groups) on one orbit. Positions are computed here and written as transforms, only while the ring is moving. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { active, activeTokens, motion, s, themeOf, thumb } from '../store';
import { hexOf } from '../../shared/tokens.ts';
import Icon from '../ui/Icon.vue';
import Planet from '../ui/Planet.vue';
const router = useRouter(), ring = ref<HTMLElement>(), pods = ref<HTMLElement[]>([]), front = ref(0), N = s.groups.length, STEP = (Math.PI * 2) / N;
const count = (id: string) => s.templates.filter((t) => t.group === id).length;
const LEAD: Record<string, string> = { web: 'web-prototype-taste-soft', mobile: 'gamified-app', document: 'invoice', 'deck-business': 'html-ppt-product-launch', 'deck-knowledge': 'hps-bauhaus', 'deck-creative': 'html-ppt-zhangzara-sakura-chroma', social: 'poster-hero', motion: 'motion-future', webgl: 'webgl-neon-grid', wireframe: 'wireframe-sketch', dashboard: 'live-artifact:stock-dashboard' };
const pic = (id: string) => { const l = s.templates.filter((t) => t.group === id); return thumb(l.find((t) => t.id === LEAD[id]) || l[0]); };
const g = computed(() => s.groups[front.value]), sw = computed(() => ['bg', 'surface', 'fg', 'muted', 'accent', 'success', 'warn', 'danger'].map((k) => hexOf(activeTokens.value[k], activeTokens.value) || 'transparent'));
let turn = 0, speed = 0, goal: number | null = 0, raf = 0, prev = 0, rx = 0, ry = 0, small = false, dragged = 0, opened = 1; const z: number[] = [];
function place() {
  for (let i = 0; i < N; i++) {
    const a = turn + i * STEP, depth = (Math.cos(a) + 1) / 2, el = pods.value[i]; if (!el) continue;
    const k = (small ? .5 : .46) + (small ? .5 : .54) * depth ** 1.4, x = Math.sin(a) * rx * opened, y = (Math.cos(a) * ry + Math.sin(a) * rx * -.05) * opened;
    el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${k.toFixed(3)})`; el.style.opacity = (.34 + .66 * depth).toFixed(2);
    const layer = Math.round(depth * 20); if (z[i] !== layer) { z[i] = layer; el.style.zIndex = String(layer); }
  }
  const f = ((Math.round(-turn / STEP) % N) + N) % N; if (f !== front.value) front.value = f;
}
function tick(now: number) {
  const dt = Math.min(40, now - prev) / 16.67; prev = now; let busy = false;
  if (opened < 1) { opened = Math.min(1, opened + .028 * dt); busy = true; const e = 1 - (1 - opened) ** 4, keep = opened; opened = e; turn = goal! + (1 - e) * 1.6; place(); opened = keep; }
  else if (hold) busy = true;
  else if (goal === null) { turn += speed * dt; speed *= .945 ** dt; if (Math.abs(speed) < .012) goal = Math.round(turn / STEP) * STEP; busy = true; }
  else { const d = goal - turn; speed += (d * .035 - speed * .28) * dt; turn += speed * dt; busy = Math.abs(d) > .0006 || Math.abs(speed) > .0006; if (!busy) { turn = goal; speed = 0; } }
  if (opened >= 1) place(); raf = busy ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(tick); } };
function to(i: number) { let d = -i * STEP - turn; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; goal = turn + d; if (motion.value) run(); else { turn = goal; speed = 0; place(); } }
const step = (n: number) => to((front.value + n + N) % N);
let hold = false, x0 = 0, t0 = 0;
function down(e: PointerEvent) { if (e.button) return; hold = true; dragged = 0; x0 = e.clientX; t0 = e.timeStamp; speed = 0; }
function move(e: PointerEvent) { if (!hold) return; const dx = e.clientX - x0; x0 = e.clientX; dragged += Math.abs(dx); if (dragged > 6) ring.value!.setPointerCapture(e.pointerId); const d = dx / Math.max(rx, 180); turn += d; const dt = Math.max(4, e.timeStamp - t0); t0 = e.timeStamp; speed = speed * .5 + ((d / dt) * 16.67) * .5; goal = null; run(); }
function up() { if (!hold) return; hold = false; if (dragged > 6) { goal = null; if (!motion.value) goal = Math.round(turn / STEP) * STEP; run(); } }
let wheelAt = 0; function wheel(e: WheelEvent) { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0; if (!d) return; e.preventDefault(); if (e.timeStamp - wheelAt > 180) { wheelAt = e.timeStamp; step(d > 0 ? 1 : -1); } }
function tap(e: MouseEvent, i: number) { if (dragged > 6) { e.preventDefault(); dragged = 0; return; } if (i !== front.value) { e.preventDefault(); to(i); } }
let ro: ResizeObserver;
onMounted(() => { ro = new ResizeObserver(([e]) => { const w = e.contentRect.width, h = e.contentRect.height; small = w < 760; rx = Math.min(w * (small ? .56 : .415), 720); ry = Math.min(h * (small ? .3 : .315), 230); place(); }); ro.observe(ring.value!); if (motion.value) { opened = 0; run(); } });
onBeforeUnmount(() => { ro.disconnect(); cancelAnimationFrame(raf); }); watch(motion, (v) => { if (!v) { opened = 1; place(); } });
</script>
<template>
  <div class="home">
    <Planet />
    <div class="top"><h1>เลือกมาตรฐาน ลองกับหน้าจอจริง แล้วส่งไปใช้ได้ทุกโปรเจกต์</h1></div>
    <section ref="ring" class="orbit" aria-label="กลุ่ม template" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @lostpointercapture="up" @wheel="wheel" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
      <svg class="track" viewBox="-100 -100 200 200" preserveAspectRatio="none" aria-hidden="true"><ellipse rx="83" ry="63" vector-effect="non-scaling-stroke" /></svg>
      <RouterLink v-for="(x, i) in s.groups" :key="x.id" :ref="(el: any) => { if (el) pods[i] = el.$el; }" :to="{ path: '/catalog', query: { group: x.id } }" class="pod" :class="{ front: i === front }" :style="{ '--h': x.hue }" draggable="false" :aria-label="`${x.label} ${count(x.id)} แบบ`" @click="tap($event, i)" @focus="($event.target as HTMLElement).matches(':focus-visible') && to(i)"><img :src="pic(x.id)" alt="" draggable="false" /><span class="cap"><b class="mono">{{ x.code }}</b><span>{{ x.label }}</span></span></RouterLink>
      <div class="core"><Transition name="swap" mode="out-in"><div :key="g.id"><p class="big">{{ g.label }}</p><p class="desc">{{ g.desc }}</p></div></Transition>
        <div class="row"><button class="btn icon quiet" aria-label="กลุ่มก่อนหน้า" @click="step(-1)"><Icon name="back" /></button><button class="btn go num" @click="router.push({ path: '/catalog', query: { group: g.id } })">เปิดดู {{ count(g.id) }} แบบ</button><button class="btn icon quiet" aria-label="กลุ่มถัดไป" @click="step(1)"><Icon name="next" /></button></div></div>
    </section>
    <section class="deck" aria-label="ชุดมาตรฐานที่ใช้อยู่"><div class="who"><RouterLink to="/standard" class="t">{{ active.name }}</RouterLink><p class="dim small num">ธีม {{ themeOf(active.theme)?.name }} · {{ active.templates.length }} template</p></div><span class="bars" aria-hidden="true"><i v-for="(c, i) in sw" :key="i" :style="{ background: c }" /></span>
      <div class="row"><RouterLink to="/simulate" class="btn"><Icon name="sim" />จำลอง</RouterLink><RouterLink to="/export" class="btn"><Icon name="launch" />ส่งออก</RouterLink><RouterLink to="/crew" class="btn"><Icon name="crew" />ให้ทีม AI ช่วย</RouterLink></div></section>
  </div>
</template>
<style scoped>
.home { position: relative; min-height: calc(100dvh - var(--bar)); display: grid; grid-template-rows: auto minmax(430px, 1fr) auto; overflow: hidden; } .top { position: relative; padding: clamp(20px, 4vh, 44px) var(--pad) 0; text-align: center; } h1 { font-size: clamp(1.375rem, 2.3vw, 2.125rem); font-weight: 500; }
.orbit { position: relative; touch-action: pan-y; cursor: grab; user-select: none; } .orbit:active { cursor: grabbing; } .track { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; } .track ellipse { fill: none; stroke: rgba(143, 214, 255, .28); stroke-width: 1.200; stroke-dasharray: 2 9; stroke-linecap: round; }
.pod { position: absolute; left: 50%; top: 50%; width: clamp(190px, 17vw, 270px); color: var(--text); text-decoration: none; will-change: transform, opacity; border-radius: 16px 5px 16px 5px; corner-shape: bevel; background: oklch(.42 .10 var(--h)); padding: 2px; transform: translate(-50%, -50%); } .pod::before { content: ''; position: absolute; inset: 0; border-radius: inherit; corner-shape: bevel; background: var(--sun); opacity: 0; transition: opacity .2s; } .pod.front::before { opacity: 1; } .pod img, .cap { position: relative; } .pod img { width: 100%; aspect-ratio: 16 / 10; object-fit: cover; object-position: top; border-radius: 14px 4px 0 0; corner-shape: bevel; background: var(--hull-2); } .cap { display: flex; gap: 9px; align-items: center; padding: 6px 12px; background: var(--hull-2); border-radius: 0 0 14px 4px; corner-shape: bevel; font-size: .9375rem; white-space: nowrap; overflow: hidden; } .cap b { color: oklch(.84 .12 var(--h)); font-weight: 400; }
.core { position: absolute; left: 50%; top: 45%; transform: translate(-50%, -50%); z-index: 12; width: min(500px, 82vw); text-align: center; display: grid; justify-items: center; gap: 14px; pointer-events: none; } .core .row { pointer-events: auto; flex-wrap: nowrap; } .core .quiet { background: var(--hull); } .big { font: 600 clamp(1.5rem, 2.9vw, 2.5rem)/1.3 var(--display); } .desc { color: #c9c5ea; } .swap-enter-active { transition: opacity .18s, transform .18s var(--out); } .swap-leave-active { transition: opacity .08s; } .swap-enter-from { opacity: 0; transform: translateY(6px); } .swap-leave-to { opacity: 0; }
.deck { position: relative; margin: 0 var(--pad) 24px; padding: 14px 16px 14px 22px; display: flex; flex-wrap: wrap; align-items: center; gap: 14px 28px; background: var(--hull); border: 1px solid var(--line-2); border-radius: 14px; } .who { flex: 1; min-width: 200px; } .t { color: var(--text); font: 600 1.125rem var(--display); text-decoration: none; } .t:hover { text-decoration: underline; } .bars { display: flex; border-radius: 6px; overflow: hidden; border: 1px solid var(--line-2); } .bars i { width: 30px; height: 30px; }
@media (max-width: 860px) { .home { padding-bottom: calc(62px + env(safe-area-inset-bottom)); min-height: calc(100dvh - var(--bar)); } .deck { margin-bottom: 14px; padding: 12px 14px; } .bars { display: none; } .deck .row { width: 100%; } .deck .btn { flex: 1; padding: 8px; font-size: .9375rem; } .pod { width: 168px; } .cap { font-size: .8125rem; } .core { top: 47%; } }
</style>
