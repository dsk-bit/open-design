<script setup lang="ts">
/* Pick a template or a theme without leaving the Simulator. */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { active, find, groupOf, s, thumb } from '../store';
import { hexOf } from '../../shared/tokens.ts';
import type { Theme } from '../types';
import Icon from './Icon.vue';
const p = defineProps<{ kind: 'template' | 'theme'; now: string }>(), emit = defineEmits<{ pick: [string]; close: [] }>();
const el = ref<HTMLDialogElement>(), q = ref(''), group = ref(p.kind === 'template' ? 'mine' : ''), leaving = ref(false);
const groups = computed(() => (p.kind === 'template' ? [{ id: 'mine', label: 'ในชุดของฉัน' }, ...(s.drafts.length ? [groupOf('draft')] : []), ...s.groups] : [{ id: '', label: 'ทุกกลุ่ม' }, ...s.themeGroups.map((g) => ({ id: g, label: g }))]));
const tpls = computed(() => { const all = [...s.drafts, ...s.templates]; return q.value.trim() ? find(all, q.value, (t) => `${t.title} ${t.use} ${t.id} ${groupOf(t.group).label}`) : group.value === 'mine' ? all.filter((t) => active.value.templates.includes(t.id)) : all.filter((t) => t.group === group.value); });
const ths = computed(() => find(s.themes, q.value, (t) => `${t.name} ${t.id} ${t.group} ${t.desc}`).filter((t) => q.value.trim() || !group.value || t.group === group.value));
const c = (t: Theme, k: string) => hexOf(t.tokens[k], t.tokens) || 'transparent';
function close() { if (leaving.value) return; leaving.value = true; setTimeout(() => { el.value?.close(); emit('close'); }, 130); }
const choose = (id: string) => { emit('pick', id); close(); };
onMounted(() => { el.value!.showModal(); void nextTick(() => el.value?.querySelector('.now')?.scrollIntoView({ block: 'center' })); }); watch([q, group], () => el.value?.querySelector('.list')?.scrollTo(0, 0));
</script>
<template>
  <dialog ref="el" class="pk" :class="{ leaving }" :aria-label="kind === 'template' ? 'เลือก template' : 'เลือกธีม'" @cancel.prevent="close" @mousedown.self="close"><div class="in">
    <div class="top"><label class="search"><Icon name="search" /><input v-model="q" class="input" autofocus type="search" :placeholder="kind === 'template' ? 'ค้นหา template' : 'ค้นหาธีม'" :aria-label="kind === 'template' ? 'ค้นหา template' : 'ค้นหาธีม'" /></label><button class="btn icon quiet" aria-label="ปิด" @click="close"><Icon name="x" /></button></div>
    <div v-show="!q.trim()" class="gs"><button v-for="g in groups" :key="g.id" :aria-pressed="group === g.id" @click="group = g.id">{{ g.label }}</button></div>
    <div v-if="kind === 'template'" class="list"><button v-for="t in tpls" :key="t.id" class="it" :class="{ now: t.id === now }" @click="choose(t.id)"><img v-if="t.thumb" :src="thumb(t)" alt="" loading="lazy" decoding="async" /><span v-else class="ph"><Icon name="crew" :size="26" /></span><span>{{ t.title }}</span></button></div>
    <div v-else class="list"><button v-for="t in ths" :key="t.id" class="it th" :class="{ now: t.id === now }" @click="choose(t.id)"><span class="demo" :style="{ background: c(t, 'bg'), color: c(t, 'fg'), fontFamily: t.tokens['font-display'] }">Aa<i :style="{ background: c(t, 'accent') }" /><i :style="{ background: c(t, 'surface'), boxShadow: `inset 0 0 0 1px ${c(t, 'border')}` }" /></span><span>{{ t.name }}</span></button></div>
    <p v-if="!(kind === 'template' ? tpls : ths).length" class="empty">{{ group === 'mine' && !q ? 'ชุดนี้ยังไม่มี template เลือกจากกลุ่มอื่นได้' : 'ไม่พบรายการที่ตรง' }}</p></div></dialog>
</template>
<style scoped>
.pk { border: 0; padding: 0; background: none; color: inherit; width: min(1020px, calc(100vw - 24px)); height: min(720px, calc(100dvh - 24px)); max-height: none; margin: auto; } .pk::backdrop { background: rgba(6, 5, 18, .74); } .in { height: 100%; display: flex; flex-direction: column; background: var(--hull-2); border: 1px solid var(--line-2); border-radius: 14px; overflow: hidden; animation: vt-in .18s; } .leaving .in { opacity: 0; transition: opacity .12s; } .top { display: flex; gap: 10px; padding: 16px; } .search { flex: 1; } .gs { display: flex; gap: 6px; overflow-x: auto; padding: 0 16px 12px; flex: none; scrollbar-width: thin; } .gs button { min-height: 38px; padding: 0 13px; border-radius: 99px; color: var(--dim); white-space: nowrap; background: var(--hull); } .gs button[aria-pressed='true'] { background: var(--ice); color: #06202f; }
.list { flex: 1; overflow: auto; padding: 4px 16px 20px; display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 14px; align-content: start; } .it { display: grid; gap: 7px; font-size: .9375rem; line-height: 1.4; border-radius: 9px; content-visibility: auto; contain-intrinsic-size: 168px 140px; } .it img, .ph, .demo { width: 100%; height: 106px; object-fit: cover; object-position: top; border-radius: 8px; border: 2px solid var(--line); transition: border-color .14s; } .ph { display: grid; place-items: center; background: var(--hull-3); } .now img, .now .demo, .now .ph { border-color: var(--sun); } @media (hover: hover) { .it:hover :is(img, .demo, .ph) { border-color: var(--ice); } } .demo { height: 84px; padding: 12px 14px; font-size: 1.625rem; font-weight: 600; line-height: 1.2; } .demo i { display: inline-block; width: 26px; height: 16px; border-radius: 5px; margin-left: 9px; }
</style>
