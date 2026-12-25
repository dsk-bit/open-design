<script setup lang="ts">
/* A live template on a simulated screen. The page keeps its real size and is scaled as one layer; themes are pushed in by message, so nothing reloads. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Template } from '../types';
import { fileId, motion, thumb } from '../store';
const p = withDefaults(defineProps<{ t: Template; css?: string; w: number; h: number; zoom?: number; maxH?: number; still?: boolean; rtl?: boolean; outline?: boolean; inspect?: boolean; meter?: boolean; text?: number; bezel?: boolean }>(), { css: '', zoom: 0, text: 1 });
const emit = defineEmits<{ fps: [number]; inspect: [any]; link: [string]; scale: [number]; live: [boolean] }>();
const box = ref<HTMLElement>(), frame = ref<HTMLIFrameElement>(), room = ref(0), live = ref(false), sweep = ref(0);
const scale = computed(() => p.zoom || Math.min(1, (room.value || p.w) / p.w, p.maxH ? p.maxH / p.h : 9)); watch(scale, (v) => emit('scale', v), { immediate: true });
const src = computed(() => `/t/${fileId(p.t.id)}/${p.t.entry}${p.t.at ? `?v=${Math.round(p.t.at)}` : ''}`);
let raf = 0, timer = 0, ro: ResizeObserver;
const post = (m: object) => frame.value?.contentWindow?.postMessage({ dduxui: 1, ...m }, '*');
const push = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => post({ type: 'state', css: p.t.fit === 'own' ? '' : p.css, still: p.still, rtl: p.rtl || undefined, outline: p.outline, inspect: p.inspect, meter: p.meter, text: p.text })); };
function hear(e: MessageEvent) {
  const m = e.data; if (!m || m.dduxui !== 1 || e.source !== frame.value?.contentWindow) return;
  if (m.type === 'hello') push(); else if (m.type === 'applied' || m.type === 'ready') { clearTimeout(timer); timer = window.setTimeout(() => { live.value = true; }, 120); }
  else if (m.type === 'fps' && Number.isFinite(m.fps)) emit('fps', m.fps); else if (m.type === 'inspect') emit('inspect', m.el); else if (m.type === 'link') emit('link', String(m.href));
}
watch(() => [p.still, p.rtl, p.outline, p.inspect, p.meter, p.text], (_n, o) => { if (o?.[1] && !p.rtl) post({ type: 'state', css: p.css, rtl: false }); push(); });
watch(() => p.css, () => { push(); if (motion.value && live.value && p.t.fit !== 'own') sweep.value++; });
watch(src, () => { live.value = false; }); watch(live, (v) => emit('live', v));
onMounted(() => { addEventListener('message', hear); ro = new ResizeObserver(([e]) => { room.value = e.contentRect.width; }); ro.observe(box.value!); });
onBeforeUnmount(() => { removeEventListener('message', hear); ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(timer); });
defineExpose({ key: (key: string) => post({ type: 'key', key }) });
</script>
<template>
  <div ref="box" class="room">
    <div class="screen" :class="{ bezel }" :style="{ width: `${w * scale}px`, height: `${h * scale}px` }">
      <iframe ref="frame" :key="src" :src="src" sandbox="allow-scripts" :title="`ตัวอย่างจริงของ ${t.title}`" :style="{ width: `${w}px`, height: `${h}px`, transform: `scale(${scale})` }" />
      <Transition name="poster"><div v-if="!live" class="poster"><img v-if="t.thumb" :src="thumb(t)" alt="" /></div></Transition>
      <i v-if="sweep" :key="sweep" class="sweep" />
    </div>
  </div>
</template>
<style scoped>
.room { width: 100%; min-width: 0; } .screen { position: relative; overflow: hidden; background: #fff; margin: 0 auto; border-radius: 8px; contain: strict; } .bezel { border-radius: 14px; box-shadow: 0 0 0 8px var(--hull-3), 0 0 0 9px var(--line-2); }
iframe { border: 0; transform-origin: 0 0; display: block; background: #fff; } .poster { position: absolute; inset: 0; background: var(--hull-2); } .poster img { width: 100%; height: 100%; object-fit: cover; object-position: top; } .poster-leave-active { transition: opacity .2s; } .poster-leave-to { opacity: 0; }
.sweep { position: absolute; left: 0; right: 0; top: 0; height: 38%; pointer-events: none; background: linear-gradient(to bottom, transparent, rgba(143, 214, 255, .20) 92%, rgba(143, 214, 255, .95) 99%, transparent); transform: translateY(-100%); animation: sweep .52s var(--out) both; } @keyframes sweep { to { transform: translateY(270%); } }
</style>
