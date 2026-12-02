<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useWindowStore } from '@/core/windowStore'
import { GENERATED_NOTES } from '@/data/notes/generatedNotes'
import BootScreen from '@/components/os/BootScreen.vue'
import Desktop from '@/components/os/Desktop.vue'
import Taskbar from '@/components/os/Taskbar.vue'
import CrtOverlay from '@/components/os/CrtOverlay.vue'

const store = useWindowStore()

function handleBootDone(): void {
  store.markBootCompleted()
}

function handleResize(): void {
  store.setViewportWidth(window.innerWidth)
}

function syncNoteFromHash(): void {
  const hash = window.location.hash
  if (!hash.startsWith('#note=')) return
  let slug = ''
  try {
    slug = decodeURIComponent(hash.slice('#note='.length)).trim()
  } catch {
    return
  }
  if (!slug) return
  if (GENERATED_NOTES.some((item) => item.slug === slug)) {
    store.openNoteBySlug(slug)
  }
}

onMounted(() => {
  handleResize()
  syncNoteFromHash()
  window.addEventListener('resize', handleResize)
  window.addEventListener('hashchange', syncNoteFromHash)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('hashchange', syncNoteFromHash)
})
</script>

<template>
  <BootScreen v-if="!store.bootCompleted" @done="handleBootDone" />
  <Desktop />
  <Taskbar />
  <CrtOverlay />
</template>
