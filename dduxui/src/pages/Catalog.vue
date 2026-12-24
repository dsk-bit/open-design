<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { active, find, groupOf, s } from '../store';
import type { Template } from '../types';
import Card from '../ui/Card.vue';
import Icon from '../ui/Icon.vue';
const route = useRoute(), router = useRouter(), q = ref(String(route.query.q || '')), group = computed(() => String(route.query.group || '')), only = ref(''), typed = ref(q.value);
let t = 0; watch(q, (v) => { clearTimeout(t); t = window.setTimeout(() => { typed.value = v; }, 120); });
const all = computed(() => [...s.drafts, ...s.templates]);
const list = computed(() => find(all.value, typed.value, (x) => `${x.title} ${x.use} ${x.id} ${x.name} ${groupOf(x.group).label}`).filter((x) => !only.value || (only.value === 'mine' ? active.value.templates.includes(x.id) : only.value === 'full' ? x.fit === 'full' : x.kind === only.value)));
const counts = computed(() => { const m: Record<string, number> = {}; for (const x of list.value) m[x.group] = (m[x.group] || 0) + 1; return m; });
const groups = computed(() => [...(s.drafts.length ? [groupOf('draft')] : []), ...s.groups]);
// Cards are added a few per frame, so choosing a group answers at once. Coming back to a scroll position needs the full height straight away.
const limit = ref(history.state?.scroll ? 999 : 24); let raf = 0; const fill = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (limit.value < list.value.length) { limit.value += 18; fill(); } }); };
watch([group, only, typed], () => { limit.value = 24; fill(); }); onMounted(fill); onBeforeUnmount(() => cancelAnimationFrame(raf));
const shown = computed<{ g: ReturnType<typeof groupOf>; items: Template[] }[]>(() => { let left = limit.value; return groups.value.filter((g) => !group.value || g.id === group.value).map((g) => { const items = list.value.filter((x) => x.group === g.id).slice(0, Math.max(0, left)); left -= items.length; return { g, items }; }).filter((x) => x.items.length); });
const pick = (id: string) => { void router.replace({ query: id ? { group: id } : {} }); scrollTo({ top: 0 }); };
const clear = () => { q.value = typed.value = ''; only.value = ''; pick(''); };
</script>
<template>
  <div class="page cat">
    <aside><h1>คลัง Template</h1>
      <nav aria-label="กลุ่ม template"><button :aria-pressed="!group" @click="pick('')"><i style="--h: 280" /><span>ทั้งหมด</span><b class="num">{{ list.length }}</b></button><button v-for="g in groups" :key="g.id" :aria-pressed="group === g.id" :class="{ none: !counts[g.id] }" @click="pick(g.id)"><i :style="{ '--h': g.hue }" /><span>{{ g.label }}</span><b class="num">{{ counts[g.id] || 0 }}</b></button></nav></aside>
    <div class="main">
      <div class="tools"><label class="search"><Icon name="search" /><input v-model="q" class="input" type="search" placeholder="เช่น รายงาน, ใบแจ้งหนี้, kanban" aria-label="ค้นหา template" /></label>
        <div class="seg" role="group" aria-label="ตัวกรอง"><button v-for="[k, l] in [['', 'ทุกแบบ'], ['full', 'เปลี่ยนธีมได้ทั้งหน้า'], ['mine', 'ในชุดของฉัน']]" :key="k" :aria-pressed="only === k" @click="only = k">{{ l }}</button></div></div>
      <section v-for="x in shown" :key="x.g.id" :aria-label="x.g.label"><header :style="{ '--h': x.g.hue }"><h2>{{ x.g.label }}</h2><p class="dim">{{ x.g.desc }}</p></header><div class="grid"><Card v-for="tpl in x.items" :key="tpl.id" :t="tpl" /></div></section>
      <div v-if="!shown.length" class="empty"><h2>ไม่พบ template ที่ตรง</h2><p>ลองคำที่กว้างขึ้น หรือให้ทีม AI สร้างหน้าจอใหม่</p><div class="row"><button class="btn" @click="clear">ล้างตัวกรอง</button><RouterLink class="btn go" :to="{ path: '/crew', query: q ? { q: `ช่วยออกแบบหน้าจอ ${q}` } : {} }">ให้ทีม AI สร้าง</RouterLink></div></div>
    </div>
  </div>
</template>
<style scoped>
.cat { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 36px; max-width: 1640px; } aside { position: sticky; top: calc(var(--bar) + 28px); align-self: start; max-height: calc(100dvh - var(--bar) - 40px); overflow: auto; } h1 { font-size: 1.625rem; margin-bottom: 14px; } nav { display: grid; gap: 1px; } nav button { display: flex; align-items: center; gap: 11px; min-height: 44px; padding: 0 12px; border-radius: 8px; color: var(--dim); transition: background-color .16s, color .16s; } nav span { flex: 1; } nav b { font-weight: 400; font-size: .875rem; } nav i { width: 9px; height: 9px; border-radius: 50%; background: oklch(.76 .13 var(--h)); flex: none; } nav button[aria-pressed='true'] { background: var(--hull-3); color: var(--text); } .none { opacity: .5; } @media (hover: hover) { nav button:hover { color: var(--text); background: var(--hull); } nav button[aria-pressed='true']:hover { background: var(--hull-3); } }
.tools { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 30px; } .search { flex: 1; min-width: 240px; } section + section { margin-top: 48px; } section header { margin-bottom: 18px; } h2 { color: oklch(.88 .08 var(--h)); }
@media (max-width: 960px) { .cat { grid-template-columns: minmax(0, 1fr); gap: 16px; } aside { position: static; overflow: visible; } nav { display: flex; overflow-x: auto; gap: 6px; margin: 0 -16px; padding: 0 16px 4px; scrollbar-width: none; } nav button { background: var(--hull); white-space: nowrap; flex: none; } .seg { overflow-x: auto; max-width: 100%; } }
</style>
