<script setup lang="ts">
import { onMounted, ref } from 'vue';
import Icon from './Icon.vue';
defineProps<{ title: string }>(); const emit = defineEmits<{ close: [] }>(); const el = ref<HTMLDialogElement>(), leaving = ref(false);
onMounted(() => el.value!.showModal());
function close() { if (leaving.value) return; leaving.value = true; setTimeout(() => { el.value?.close(); emit('close'); }, 140); }
defineExpose({ close });
</script>
<template>
  <dialog ref="el" class="dlg" :class="{ leaving }" :aria-label="title" @cancel.prevent="close" @mousedown.self="close">
    <div class="in"><header><h2>{{ title }}</h2><button class="btn icon quiet" aria-label="ปิด" @click="close"><Icon name="x" /></button></header><div class="body"><slot :close="close" /></div></div>
  </dialog>
</template>
<style scoped>
.dlg { border: 0; padding: 0; background: transparent; color: inherit; width: min(560px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); margin: auto; overflow: visible; } .dlg::backdrop { background: rgba(6, 5, 18, .74); animation: vt-in .2s; }
.in { background: var(--hull-2); border: 1px solid var(--line-2); border-radius: 14px; animation: rise .2s var(--out); max-height: calc(100dvh - 32px); display: flex; flex-direction: column; } header { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 16px 16px 8px 24px; } .body { padding: 8px 24px 24px; overflow: auto; display: grid; gap: 16px; }
.leaving .in { animation: sink .14s both; } .leaving::backdrop { opacity: 0; transition: opacity .14s; } @keyframes rise { from { opacity: 0; transform: translateY(12px) scale(.98); } } @keyframes sink { to { opacity: 0; transform: translateY(6px); } }
</style>
