<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { BOOT_STORAGE_KEY } from '@/core/windowStore'

interface BootLine {
  text: string
  tone: 'cyan' | 'main' | 'green' | 'pink'
  delay: number
  tag?: string
}

const BOOT_SEQUENCE: readonly BootLine[] = [
  {
    text: 'PC-9821 RETRO_OS BIOS v1.0  (C) 1996 CYBER-RETRO LAB',
    tone: 'cyan',
    delay: 0,
  },
  {
    text: 'CPU : NEC V30 / 486DX2-66MHz  [TURBO MODE]',
    tone: 'main',
    delay: 180,
  },
  {
    text: 'Checking Memory.......... 640K Base + 15360K Extended',
    tone: 'main',
    tag: 'OK',
    delay: 380,
  },
  {
    text: 'Initializing FM Sound.... YM2608 WebAudio Synth',
    tone: 'main',
    tag: 'OK',
    delay: 620,
  },
  {
    text: 'Mounting VFS............. src/data/* Static Volume',
    tone: 'main',
    tag: 'OK',
    delay: 860,
  },
  {
    text: 'Loading Window Manager... 5 Built-in Apps Ready',
    tone: 'main',
    tag: 'OK',
    delay: 1100,
  },
  {
    text: 'Starting Desktop Environment...',
    tone: 'cyan',
    delay: 1320,
  },
]

const emit = defineEmits<{
  done: []
}>()

const visibleLines = ref<BootLine[]>([])
const isFadingOut = ref<boolean>(false)

const timers: number[] = []
let finished = false

function markBootedInSession(): void {
  try {
    window.sessionStorage.setItem(BOOT_STORAGE_KEY, '1')
  } catch {
    // 隐私模式禁用 sessionStorage 时静默忽略
  }
}

function cleanup(): void {
  while (timers.length > 0) {
    const id = timers.pop()
    if (id !== undefined) {
      window.clearTimeout(id)
    }
  }
  window.removeEventListener('keydown', handleSkipKey)
}

function finishImmediately(): void {
  if (finished) return
  finished = true
  markBootedInSession()
  cleanup()
  emit('done')
}

function startFadeAndFinish(): void {
  if (finished) return
  isFadingOut.value = true
  const fadeTimer = window.setTimeout(() => {
    finishImmediately()
  }, 240)
  timers.push(fadeTimer)
}

function handleSkipKey(e: KeyboardEvent): void {
  e.preventDefault()
  finishImmediately()
}

function handleSkipClick(): void {
  finishImmediately()
}

onMounted(() => {
  window.addEventListener('keydown', handleSkipKey)

  for (const line of BOOT_SEQUENCE) {
    const id = window.setTimeout(() => {
      if (!finished) {
        visibleLines.value.push(line)
      }
    }, line.delay)
    timers.push(id)
  }

  // 总时长约 1.5s 后平滑淡出进入桌面
  const doneTimer = window.setTimeout(() => {
    startFadeAndFinish()
  }, 1520)
  timers.push(doneTimer)
})

onUnmounted(() => {
  cleanup()
})
</script>

<template>
  <div
    class="boot-screen"
    :class="{ fading: isFadingOut }"
    role="status"
    aria-live="polite"
    aria-label="系统启动自检中"
    @click="handleSkipClick"
  >
    <div class="boot-inner">
      <header class="boot-banner">
        <span class="boot-brand font-en">RETRO_OS // PC-98</span>
        <span class="boot-build font-en">POST 1996.08</span>
      </header>

      <div class="boot-divider" />

      <ul class="boot-log">
        <li
          v-for="(line, idx) in visibleLines"
          :key="idx"
          class="boot-line"
          :class="line.tone"
        >
          <span class="line-text">{{ line.text }}</span>
          <span v-if="line.tag" class="line-tag">[{{ line.tag }}]</span>
        </li>
        <li class="boot-cursor-row" aria-hidden="true">
          <span class="cursor-block">_</span>
        </li>
      </ul>

      <footer class="boot-footer font-en">
        [ PRESS ANY KEY OR CLICK TO SKIP ]
      </footer>
    </div>
  </div>
</template>

<style scoped>
.boot-screen {
  position: fixed;
  inset: 0;
  z-index: 9500;
  background: #0a0814;
  color: var(--text-main);
  display: flex;
  align-items: stretch;
  justify-content: center;
  padding: 24px 20px;
  cursor: pointer;
  opacity: 1;
  transition: opacity 240ms linear;
  overflow: hidden;
}

.boot-screen.fading {
  opacity: 0;
}

.boot-inner {
  width: 100%;
  max-width: 720px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-family: var(--font-pixel);
}

.boot-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.boot-brand {
  font-size: 13px;
  color: var(--accent-cyan);
  text-shadow: 2px 2px 0 #002244;
}

.boot-build {
  font-size: 10px;
  color: var(--accent-pink);
}

.boot-divider {
  height: 2px;
  background: var(--accent-cyan);
  opacity: 0.7;
}

.boot-log {
  list-style: none;
  margin: 6px 0 0;
  padding: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  line-height: 1.5;
  overflow-y: auto;
}

.boot-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  word-break: break-word;
}

.boot-line.cyan {
  color: var(--accent-cyan);
}

.boot-line.main {
  color: var(--text-main);
}

.boot-line.green {
  color: var(--accent-green);
}

.boot-line.pink {
  color: var(--accent-pink);
}

.line-text {
  min-width: 0;
}

.line-tag {
  color: var(--accent-green);
  font-weight: bold;
  flex-shrink: 0;
}

.boot-cursor-row {
  margin-top: 4px;
}

.cursor-block {
  display: inline-block;
  color: var(--accent-green);
  font-weight: bold;
  animation: boot-blink 0.7s steps(2, start) infinite;
}

.boot-footer {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px dashed #2e284a;
  text-align: center;
  font-size: 9px;
  color: var(--text-muted);
  line-height: 1.6;
  animation: boot-blink 1.4s steps(2, start) infinite;
}

@keyframes boot-blink {
  0%,
  49% {
    opacity: 1;
  }
  50%,
  100% {
    opacity: 0.25;
  }
}

@media (max-width: 767px) {
  .boot-screen {
    padding: 16px 14px;
  }

  .boot-brand {
    font-size: 11px;
  }

  .boot-log {
    font-size: 12px;
  }

  .boot-footer {
    font-size: 8px;
  }
}
</style>
