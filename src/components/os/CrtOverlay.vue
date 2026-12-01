<script setup lang="ts">
import { useWindowStore } from '@/core/windowStore'

const store = useWindowStore()
</script>

<template>
  <div v-show="store.crtEnabled" class="crt-overlay" aria-hidden="true" />
</template>

<style scoped>
.crt-overlay {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 9999;
  background: repeating-linear-gradient(
    0deg,
    rgba(0, 0, 0, 0.18),
    rgba(0, 0, 0, 0.18) 1px,
    transparent 1px,
    transparent 3px
  );
  box-shadow: inset 0 0 60px rgba(0, 0, 0, 0.45);
}
</style>
