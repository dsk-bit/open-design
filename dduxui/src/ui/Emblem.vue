<script setup lang="ts">
/* A crew member's star: one mark each, drawn from what they do. */
import type { Member } from '../types';
withDefaults(defineProps<{ m: Member; size?: number; busy?: boolean }>(), { size: 40 });
</script>
<template>
  <span class="em" :class="{ busy }" :style="{ '--h': m.hue, width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <template v-if="m.shape === 'ring'"><circle cx="24" cy="24" r="6.500" fill="currentColor" stroke="none" /><ellipse cx="24" cy="24" rx="16" ry="6" transform="rotate(-28 24 24)" /></template>
      <path v-else-if="m.shape === 'wave'" d="M9 19c5-7 10-7 15 0s10 7 15 0M9 30c5-7 10-7 15 0s10 7 15 0" />
      <path v-else-if="m.shape === 'prism'" d="M24 9l14 25H10zM24 9v25M24 21l14 13" />
      <path v-else-if="m.shape === 'burst'" d="M24 8v9M24 31v9M8 24h9M31 24h9M13 13l6 6M29 29l6 6M35 13l-6 6M19 29l-6 6" />
      <path v-else-if="m.shape === 'scale'" d="M24 10v28M16 38h16M10 16h28M10 16l-4 10h8zM38 16l-4 10h8z" />
      <path v-else-if="m.shape === 'grid'" d="M11 11h11v11H11zM26 11h11v11H26zM11 26h11v11H11zM31.500 26v11M26 31.500h11" />
      <g v-else><circle cx="22" cy="22" r="11" /><path d="M30 30l9 9M17 22l4 4 7-8" /></g>
    </svg>
  </span>
</template>
<style scoped>
.em { position: relative; display: grid; place-items: center; flex: none; border-radius: 50%; background: oklch(.33 .08 var(--h)); color: oklch(.87 .11 var(--h)); } .em svg { width: 66%; height: 66%; }
.busy::after { content: ''; position: absolute; inset: -4px; border-radius: 50%; border: 2px solid transparent; border-top-color: var(--sun); animation: spin 1s linear infinite; }
</style>
