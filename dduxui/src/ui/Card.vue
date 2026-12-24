<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import type { Template } from '../types';
import { FIT, groupOf, has, motion, thumb, toggleTemplate } from '../store';
import { sim } from '../sim';
import Icon from './Icon.vue';
const p = defineProps<{ t: Template; plain?: boolean }>(), router = useRouter(), on = computed(() => has(p.t.id)), g = computed(() => groupOf(p.t.group));
let raf = 0, box: DOMRect | null = null;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
function enter(e: PointerEvent) { if (fine && motion.value) box = (e.currentTarget as HTMLElement).getBoundingClientRect(); }
function move(e: PointerEvent) { if (!box) return; const el = e.currentTarget as HTMLElement, x = (e.clientX - box.left) / box.width - .5, y = (e.clientY - box.top) / box.height - .5; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { el.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`; }); }
function leave(e: PointerEvent) { box = null; cancelAnimationFrame(raf); (e.currentTarget as HTMLElement).style.transform = ''; }
/** The clicked picture is the one that travels to the detail page. */
function open(e: MouseEvent) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; const pic = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('.pic'); if (pic) pic.style.viewTransitionName = 'pod'; }
function tryIt() { sim.template = p.t.id; void router.push('/simulate'); }
</script>
<template>
  <article class="card" :style="{ '--h': g.hue }" @pointerenter="enter" @pointermove="move" @pointerleave="leave">
    <RouterLink :to="`/catalog/${t.id}`" class="hit" @click="open">
      <span class="pic" :class="{ phone: t.platform === 'mobile' && t.thumb }"><img v-if="t.thumb" :src="thumb(t)" :alt="`ภาพตัวอย่าง ${t.title}`" loading="lazy" decoding="async" :width="t.platform === 'mobile' ? 300 : 560" :height="t.platform === 'mobile' ? 563 : 350" /><span v-else class="noimg"><Icon name="crew" :size="30" /></span></span>
      <span class="txt"><strong>{{ t.title }}</strong><span class="dim small">{{ t.use }}</span></span>
    </RouterLink>
    <div v-if="!plain" class="foot"><span class="fit small" :class="t.fit"><i />{{ FIT[t.fit] }}</span>
      <button class="act" :aria-label="`ลอง ${t.title} ในโหมดจำลอง`" title="ลองในโหมดจำลอง" @click="tryIt"><Icon name="sim" /></button>
      <button class="act add" :class="{ on }" :aria-pressed="on" :aria-label="on ? `เอา ${t.title} ออกจากชุดมาตรฐาน` : `เพิ่ม ${t.title} เข้าชุดมาตรฐาน`" :title="on ? 'อยู่ในชุดมาตรฐานแล้ว' : 'เพิ่มเข้าชุดมาตรฐาน'" @click="toggleTemplate(t)"><Icon :name="on ? 'check' : 'plus'" /></button></div>
  </article>
</template>
<style scoped>
.card { display: flex; flex-direction: column; background: var(--hull); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; transition: transform .2s var(--out), border-color .16s; content-visibility: auto; contain-intrinsic-size: 264px 300px; }
.hit { color: inherit; text-decoration: none; flex: 1; display: block; } .hit:focus-visible { outline-offset: -2px; } .pic { display: block; aspect-ratio: 16 / 10; overflow: hidden; background: oklch(.25 .05 var(--h)); } .pic img { width: 100%; height: 100%; object-fit: cover; object-position: top; } .phone { display: grid; place-items: center; } .phone img { width: auto; height: 100%; } .noimg { display: grid; place-items: center; height: 100%; color: oklch(.8 .12 var(--h)); }
.txt { display: grid; gap: 2px; padding: 13px 16px 6px; } .txt strong { font-weight: 600; line-height: 1.45; } .foot { display: flex; align-items: center; gap: 2px; padding: 0 6px 6px 16px; } .fit { flex: 1; color: var(--dim); display: flex; align-items: center; gap: 7px; } .fit i { width: 8px; height: 8px; border-radius: 50%; border: 1.5px solid var(--ice); } .fit.full i { background: var(--ice); } .fit.partial i { background: linear-gradient(90deg, var(--ice) 50%, transparent 50%); } .fit.own i { border-color: var(--line-2); }
.act { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 9px; color: var(--dim); transition: color .16s, transform .16s var(--out); } .act:active { transform: scale(.9); } .add.on { color: var(--sun); }
@media (hover: hover) { .card:hover { border-color: oklch(.6 .11 var(--h)); } .act:hover { color: var(--text); background: var(--hull-3); } }
</style>
