<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { useWindowStore } from '@/core/windowStore'
import type { WindowInstance } from '@/core/types'

const props = defineProps<{
  win: WindowInstance
}>()

const store = useWindowStore()
const isDragging = ref(false)

const isFocused = computed<boolean>(
  () => store.activeWindowId === props.win.id && !props.win.isMinimized,
)

const windowStyle = computed<Record<string, string | number>>(() => {
  if (store.isMobile) {
    return {
      top: '0px',
      left: '0px',
      width: '100%',
      height: '100%',
      zIndex: props.win.zIndex,
    }
  }
  return {
    top: `${props.win.y}px`,
    left: `${props.win.x}px`,
    width: `${props.win.width}px`,
    height: `${props.win.height}px`,
    zIndex: props.win.zIndex,
  }
})

let dragStartX = 0
let dragStartY = 0
let origWinX = 0
let origWinY = 0

function onPointerMove(e: PointerEvent): void {
  if (!isDragging.value) return
  const dx = e.clientX - dragStartX
  const dy = e.clientY - dragStartY
  store.updateWindowPosition(props.win.id, origWinX + dx, origWinY + dy)
}

function stopDragging(): void {
  if (!isDragging.value) return
  isDragging.value = false
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', stopDragging)
  window.removeEventListener('pointercancel', stopDragging)
}

function onTitleBarPointerDown(e: PointerEvent): void {
  if (store.isMobile || e.button !== 0) return
  const target = e.target as HTMLElement | null
  if (target?.closest('button')) return

  store.focusWindow(props.win.id)
  isDragging.value = true
  dragStartX = e.clientX
  dragStartY = e.clientY
  origWinX = props.win.x
  origWinY = props.win.y

  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', stopDragging)
  window.addEventListener('pointercancel', stopDragging)
}

function handleMinimize(): void {
  store.minimizeApp(props.win.id)
}

function handleClose(): void {
  store.closeApp(props.win.id)
}

onUnmounted(() => {
  stopDragging()
})
</script>

<template>
  <section
    class="retro-window retro-outset"
    :class="{
      focused: isFocused,
      mobile: store.isMobile,
      dragging: isDragging,
    }"
    :style="windowStyle"
    role="dialog"
    :aria-label="win.title"
    @pointerdown="store.focusWindow(win.id)"
  >
    <header class="title-bar" @pointerdown="onTitleBarPointerDown">
      <div class="title-text">
        <span class="title-icon">{{ win.icon }}</span>
        <span class="title-label">{{ win.title }}</span>
      </div>
      <div class="win-controls">
        <button
          type="button"
          class="retro-btn win-ctrl-btn"
          title="最小化"
          aria-label="最小化窗口"
          @pointerdown.stop
          @click.stop="handleMinimize"
        >
          _
        </button>
        <button
          type="button"
          class="retro-btn win-ctrl-btn"
          title="关闭"
          aria-label="关闭窗口"
          @pointerdown.stop
          @click.stop="handleClose"
        >
          X
        </button>
      </div>
    </header>
    <div class="win-body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.retro-window {
  position: absolute;
  display: flex;
  flex-direction: column;
  min-width: 280px;
  max-width: 100%;
  max-height: 100%;
}

.retro-window.mobile {
  min-width: 100%;
  box-shadow: none;
}

.title-bar {
  height: 28px;
  padding: 0 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
  background: var(--title-inactive);
  cursor: grab;
  border-bottom: 2px solid var(--win-border-dark);
  touch-action: none;
}

.retro-window.focused .title-bar {
  background: linear-gradient(
    90deg,
    var(--title-active-start),
    var(--title-active-end)
  );
}

.retro-window.dragging .title-bar {
  cursor: grabbing;
}

.retro-window.mobile .title-bar {
  cursor: default;
  touch-action: auto;
}

.title-text {
  font-size: 13px;
  font-weight: bold;
  color: #fff;
  text-shadow: 1px 1px 0 #000;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

.title-icon {
  flex-shrink: 0;
}

.title-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.win-controls {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.win-ctrl-btn {
  width: 20px;
  height: 18px;
  font-family: var(--font-en);
  font-size: 10px;
  padding: 0;
  line-height: 1;
}

.win-body {
  flex: 1;
  min-height: 0;
  min-width: 0;
  padding: 12px;
  overflow-y: auto;
  overflow-x: hidden;
  user-select: text;
}

@media (max-width: 767px) {
  .win-body {
    padding: 10px;
  }
}
</style>
