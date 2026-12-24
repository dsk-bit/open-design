<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { find, s } from '../store';
import Icon from '../ui/Icon.vue'; import ThemeCard from '../ui/ThemeCard.vue';
const q = ref(''), typed = ref(''), group = ref(''), tone = ref(''); let t = 0; watch(q, (v) => { clearTimeout(t); t = window.setTimeout(() => { typed.value = v; }, 120); });
const list = computed(() => find(s.themes, typed.value, (x) => `${x.name} ${x.id} ${x.group} ${x.desc}`).filter((x) => (!group.value || x.group === group.value) && (!tone.value || (tone.value === 'dark') === x.dark)));
</script>
<template>
  <div class="page"><div class="head"><div><h1>ธีม</h1><p>แต่ละธีมคือชุดสี ตัวอักษร ระยะ และมุม ที่ใช้กับ template ได้ทันที</p></div></div>
    <div class="tools"><label class="search"><Icon name="search" /><input v-model="q" class="input" type="search" placeholder="เช่น minimal, stripe, retro" aria-label="ค้นหาธีม" /></label><select v-model="group" class="input" aria-label="กลุ่มธีม"><option value="">ทุกกลุ่ม</option><option v-for="g in s.themeGroups" :key="g">{{ g }}</option></select><div class="seg" role="group" aria-label="โทน"><button v-for="[k, l] in [['', 'ทุกโทน'], ['light', 'สว่าง'], ['dark', 'มืด']]" :key="k" :aria-pressed="tone === k" @click="tone = k">{{ l }}</button></div><span class="dim num">{{ list.length }} ธีม</span></div>
    <div class="grid"><ThemeCard v-for="x in list" :key="x.id" :t="x" /></div><div v-if="!list.length" class="empty"><h2>ไม่พบธีมที่ตรง</h2><button class="btn" @click="q = typed = group = tone = ''">ล้างตัวกรอง</button></div>
    <p class="dim small note">ธีมที่ตั้งชื่อตามแบรนด์ศึกษาจากหน้าตาที่เผยแพร่สาธารณะ ไม่ใช่ของแบรนด์นั้น ใช้เป็นจุดเริ่มแล้วปรับให้เป็นของคุณ</p></div>
</template>
<style scoped>.tools { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 26px; } .search { flex: 1; min-width: 240px; } select { width: auto; } .grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); gap: 16px; } .note { margin-top: 36px; }</style>
