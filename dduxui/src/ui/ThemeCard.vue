<script setup lang="ts">
/* A theme shown the way it will be used: a small piece of interface drawn with its own tokens. */
import { computed } from 'vue';
import type { Theme } from '../types';
import { hexOf } from '../../shared/tokens.ts';
import { active } from '../store';
const p = defineProps<{ t: Theme }>();
const v = computed(() => { const t = p.t.tokens, c = (k: string, d: string) => hexOf(t[k], t) || d; return { '--b': c('bg', '#ffffff'), '--s': c('surface', c('bg', '#f6f6f6')), '--f': c('fg', '#111111'), '--m': c('muted', '#777777'), '--l': c('border', '#dddddd'), '--a': c('accent', '#5555ff'), '--o': c('accent-on', '#ffffff'), '--r': /^[\d.]+(px|rem|em)?$/.test(t['radius-md'] || '') ? `min(${t['radius-md']}, 14px)` : '6px', '--fd': t['font-display'] || 'inherit' }; });
</script>
<template>
  <RouterLink :to="`/themes/${t.id}`" class="tc"><span class="demo" :style="v" aria-hidden="true"><b>{{ t.name }}</b><i class="ln" /><i class="ln s" /><span class="bt"><i class="p">Aa</i><i class="q">Aa</i></span></span><span class="cap"><strong>{{ t.name }}</strong><span v-if="active.theme === t.id" class="tag sun">ใช้อยู่</span></span></RouterLink>
</template>
<style scoped>
.tc { display: block; color: inherit; text-decoration: none; background: var(--hull); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; transition: border-color .16s, transform .2s var(--out); content-visibility: auto; contain-intrinsic-size: 220px 210px; } .demo { display: block; height: 154px; padding: 18px; background: var(--b); color: var(--f); overflow: hidden; } .demo b { display: block; font: 600 1.25rem/1.25 var(--fd); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ln { display: block; height: 6px; border-radius: 3px; background: var(--m); opacity: .55; margin-top: 10px; width: 82%; } .ln.s { width: 56%; margin-top: 6px; } .bt { display: flex; gap: 8px; margin-top: 18px; } .bt i { font: 600 .8125rem/30px var(--fd); padding: 0 16px; border-radius: var(--r); } .p { background: var(--a); color: var(--o); } .q { background: var(--s); box-shadow: inset 0 0 0 1px var(--l); } .cap { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 11px 14px; min-height: 48px; } .cap strong { font-weight: 500; }
@media (hover: hover) { .tc:hover { border-color: var(--ice); transform: translateY(-3px); } }
</style>
