<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { find, groupOf, s, thumb } from '../store';
import Icon from './Icon.vue';
const emit = defineEmits<{ close: [] }>(), router = useRouter(), q = ref(''), at = ref(0), el = ref<HTMLDialogElement>(), list = ref<HTMLElement>();
interface Hit { key: string; label: string; sub: string; icon: string; pic?: string; run: () => void }
const go = (to: string) => () => { void router.push(to); };
const PAGES: Hit[] = [['/home', 'หน้าหลัก', 'home'], ['/', 'หน้าเปิดตัว', 'launch'], ['/catalog', 'คลัง Template', 'grid'], ['/themes', 'ธีม', 'drop'], ['/simulate', 'จำลอง', 'sim'], ['/standard', 'ชุดมาตรฐาน', 'book'], ['/export', 'ส่งออก', 'launch'], ['/crew', 'ทีม AI', 'crew']].map(([to, label, icon]) => ({ key: to, label, sub: 'ไปหน้า', icon, run: go(to) }));
const hits = computed<Hit[]>(() => {
  const w = q.value.trim(); if (!w) return PAGES;
  return [...find(PAGES, w, (p) => p.label), ...find([...s.drafts, ...s.templates], w, (t) => `${t.title} ${t.id} ${t.use} ${groupOf(t.group).label}`).slice(0, 14).map((t) => ({ key: t.id, label: t.title, sub: groupOf(t.group).label, icon: 'grid', pic: t.thumb ? thumb(t) : undefined, run: go(`/catalog/${t.id}`) })), ...find(s.themes, w, (t) => `${t.name} ${t.id} ${t.group}`).slice(0, 8).map((t) => ({ key: `th-${t.id}`, label: t.name, sub: `ธีม ${t.group}`, icon: 'drop', run: go(`/themes/${t.id}`) })), { key: 'ask', label: `ถามทีม AI: ${w}`, sub: 'เริ่มแชทใหม่', icon: 'crew', run: () => { void router.push({ path: '/crew', query: { q: w } }); } }];
});
watch(q, () => { at.value = 0; }); watch(at, () => nextTick(() => list.value?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })));
const close = () => { el.value?.close(); emit('close'); }; const pick = (h?: Hit) => { if (h) { close(); h.run(); } };
function key(e: KeyboardEvent) { if (e.isComposing) return; if (e.key === 'ArrowDown') { e.preventDefault(); at.value = (at.value + 1) % hits.value.length; } if (e.key === 'ArrowUp') { e.preventDefault(); at.value = (at.value - 1 + hits.value.length) % hits.value.length; } if (e.key === 'Enter') { e.preventDefault(); pick(hits.value[at.value]); } }
onMounted(() => el.value!.showModal())
</script>
<template>
  <dialog ref="el" class="pal" aria-label="ค้นหาทั้งระบบ" @cancel.prevent="close" @mousedown.self="close"><div class="in">
    <div class="search"><Icon name="search" /><input v-model="q" class="input" autofocus placeholder="ค้นหา template ธีม หรือหน้า" aria-label="ค้นหา" role="combobox" aria-expanded="true" aria-controls="hits" :aria-activedescendant="`hit-${at}`" @keydown="key" /></div>
    <ul id="hits" ref="list" role="listbox"><li v-for="(h, i) in hits" :id="`hit-${i}`" :key="h.key" role="option" :aria-selected="i === at" @pointermove="at = i" @click="pick(h)"><img v-if="h.pic" :src="h.pic" alt="" /><span v-else class="ic"><Icon :name="h.icon" /></span><span class="l">{{ h.label }}</span><span class="dim small">{{ h.sub }}</span></li></ul></div>
  </dialog>
</template>
<style scoped>
.pal { border: 0; padding: 0; background: transparent; color: inherit; width: min(660px, calc(100vw - 24px)); margin: 12vh auto auto; } .pal::backdrop { background: rgba(6, 5, 18, .74); } .in { background: var(--hull-2); border: 1px solid var(--line-2); border-radius: 14px; overflow: hidden; animation: vt-in .14s; } .search { border-bottom: 1px solid var(--line); } .search .input { border: 0; border-radius: 0; background: transparent; min-height: 58px; font-size: 1.0625rem; padding-left: 48px; outline: 0; } .search svg { top: 20px; left: 18px; }
ul { max-height: 54vh; overflow: auto; padding: 8px; } li { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 6px 12px; border-radius: 8px; cursor: pointer; } li[aria-selected='true'] { background: var(--hull-3); } li img, .ic { width: 56px; height: 36px; object-fit: cover; object-position: top; border-radius: 4px; flex: none; } .ic { display: grid; place-items: center; color: var(--dim); } .l { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } @media (max-width: 560px) { li .dim { display: none; } }
</style>
