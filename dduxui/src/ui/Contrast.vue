<script setup lang="ts">
import { computed } from 'vue';
import { CONTRAST_PAIRS, contrast, hexOf, type Tokens } from '../../shared/tokens.ts';
const p = defineProps<{ tokens: Tokens }>();
const rows = computed(() => CONTRAST_PAIRS.map((c) => { const r = contrast(p.tokens[c.fg], p.tokens[c.bg], p.tokens); return { ...c, r, f: hexOf(p.tokens[c.fg], p.tokens), b: hexOf(p.tokens[c.bg], p.tokens) }; }));
</script>
<template><ul class="cx"><li v-for="r in rows" :key="r.label"><b :style="{ color: r.f || undefined, background: r.b || undefined }" aria-hidden="true">ก</b><span>{{ r.label }}</span><span class="num mono">{{ r.r ? r.r.toFixed(1) : '-' }}</span><span class="tag" :class="r.r === null ? '' : r.r >= r.min ? 'good' : 'bad'">{{ r.r === null ? 'วัดไม่ได้' : r.r >= r.min ? 'ผ่าน' : `ต้องถึง ${r.min}` }}</span></li></ul></template>
<style scoped>li { display: flex; align-items: center; gap: 10px; min-height: 42px; font-size: .9375rem; } li + li { border-top: 1px solid var(--line); } li span:nth-child(2) { flex: 1; } b { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 6px; border: 1px solid var(--line-2); font-weight: 600; flex: none; }</style>
