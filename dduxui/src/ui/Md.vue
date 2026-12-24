<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { templateOf, themeOf } from '../store';
const p = defineProps<{ text: string; refs?: boolean }>(), router = useRouter();
const html = computed(() => {
  const el = document.createElement('div'); el.innerHTML = DOMPurify.sanitize(marked.parse(p.text, { async: false, gfm: true, breaks: true }), { FORBID_TAGS: ['style', 'form', 'input', 'iframe'], FORBID_ATTR: ['style', 'id'] });
  for (const a of el.querySelectorAll('a')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  // `dashboard` in an answer becomes a way to open it
  if (p.refs) for (const c of el.querySelectorAll('code:not(pre code)')) { const id = c.textContent!.trim(), to = templateOf(id) ? `/catalog/${id}` : themeOf(id) ? `/themes/${id}` : ''; if (to) { const a = document.createElement('a'); a.className = 'ref'; a.href = `#${to}`; a.dataset.to = to; a.textContent = id; c.replaceWith(a); } }
  return el.innerHTML;
});
const click = (e: MouseEvent) => { const to = (e.target as HTMLElement).closest<HTMLElement>('a[data-to]')?.dataset.to; if (to && !e.ctrlKey && !e.metaKey) { e.preventDefault(); void router.push(to); } };
</script>
<template><div class="md" v-html="html" @click="click" /></template>
