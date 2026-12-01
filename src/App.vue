<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useWindowStore } from '@/core/windowStore'
import BootScreen from '@/components/os/BootScreen.vue'
import Desktop from '@/components/os/Desktop.vue'
import Taskbar from '@/components/os/Taskbar.vue'
import CrtOverlay from '@/components/os/CrtOverlay.vue'

const BOOT_STORAGE_KEY = 'retro_os_booted'

function hasBootedInSession(): boolean {
  try {
    return window.sessionStorage.getItem(BOOT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

const store = useWindowStore()
const showBoot = ref<boolean>(!hasBootedInSession())

function handleBootDone(): void {
  showBoot.value = false
}

function handleResize(): void {
  store.setViewportWidth(window.innerWidth)
}

onMounted(() => {
  handleResize()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
})
</script>

<template>
  <BootScreen v-if="showBoot" @done="handleBootDone" />
  <Desktop />
  <Taskbar />
  <CrtOverlay />
</template>
