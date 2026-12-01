<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { APP_LIST } from '@/core/appRegistry'
import { soundEngine } from '@/core/soundEngine'
import { useWindowStore } from '@/core/windowStore'
import type { AppId } from '@/core/types'
import { THEME_CONFIG } from '@/data/theme'
import WindowFrame from './WindowFrame.vue'

const DEFAULT_MASCOT_LINE = '欢迎连接至 RETRO_OS！试试打开左侧桌面程序吧~'

const store = useWindowStore()
const selectedIconId = ref<AppId | null>(null)
const wallpaperFailed = ref<boolean>(false)
const mascotImageFailed = ref<boolean>(false)
const mascotBubbleVisible = ref<boolean>(false)
const currentMascotLine = ref<string>(
  THEME_CONFIG.mascotLines[0] ?? DEFAULT_MASCOT_LINE,
)
let lastLineIndex = -1
let bubbleTimer: number | null = null

const showWallpaperImg = computed<boolean>(() => {
  const url = THEME_CONFIG.wallpaperUrl?.trim()
  return Boolean(url) && !wallpaperFailed.value
})

const showMascotImg = computed<boolean>(() => {
  const url = THEME_CONFIG.mascotUrl?.trim()
  return Boolean(url) && !mascotImageFailed.value
})

function pickRandomMascotLine(): string {
  const lines = THEME_CONFIG.mascotLines
  if (lines.length === 0) return DEFAULT_MASCOT_LINE
  if (lines.length === 1) {
    lastLineIndex = 0
    return lines[0]
  }
  let nextIndex = Math.floor(Math.random() * lines.length)
  if (nextIndex === lastLineIndex) {
    nextIndex = (nextIndex + 1) % lines.length
  }
  lastLineIndex = nextIndex
  return lines[nextIndex]
}

function handleDesktopClick(): void {
  selectedIconId.value = null
  store.closeStartMenu()
}

function handleIconClick(id: AppId): void {
  store.closeStartMenu()
  if (store.isMobile) {
    selectedIconId.value = null
    store.openApp(id)
    return
  }
  selectedIconId.value = id
  soundEngine.playClick()
}

function handleIconDblClick(id: AppId): void {
  if (store.isMobile) return
  selectedIconId.value = id
  store.openApp(id)
}

function handleMascotClick(): void {
  store.closeStartMenu()
  soundEngine.playClick()
  currentMascotLine.value = pickRandomMascotLine()
  mascotBubbleVisible.value = true
  if (bubbleTimer !== null) {
    window.clearTimeout(bubbleTimer)
  }
  bubbleTimer = window.setTimeout(() => {
    mascotBubbleVisible.value = false
    bubbleTimer = null
  }, 4000)
}

onUnmounted(() => {
  if (bubbleTimer !== null) {
    window.clearTimeout(bubbleTimer)
    bubbleTimer = null
  }
})
</script>

<template>
  <main id="desktop" class="desktop" @click.self="handleDesktopClick">
    <!-- 可选自定义像素壁纸（加载失败自动回退 CSS PC-98 网点背景） -->
    <img
      v-if="showWallpaperImg"
      :src="THEME_CONFIG.wallpaperUrl"
      alt=""
      aria-hidden="true"
      class="desktop-wallpaper pixelated"
      @error="wallpaperFailed = true"
    />

    <!-- 左侧 5 个程序图标网格 -->
    <nav class="icon-grid" aria-label="桌面应用程序" @click.self="handleDesktopClick">
      <button
        v-for="app in APP_LIST"
        :key="app.id"
        type="button"
        class="desktop-icon"
        :class="{ selected: selectedIconId === app.id }"
        @click.stop="handleIconClick(app.id)"
        @dblclick.stop="handleIconDblClick(app.id)"
      >
        <span class="icon-box" aria-hidden="true">{{ app.icon }}</span>
        <span class="icon-label">{{ app.shortTitle }}</span>
      </button>
    </nav>

    <!-- 右下角看板娘 / 立绘挂件（读取 src/data/theme.ts） -->
    <aside class="mascot-zone" @click.stop="handleMascotClick">
      <div v-show="mascotBubbleVisible" class="mascot-bubble retro-outset">
        {{ currentMascotLine }}
      </div>
      <div
        class="mascot-trigger"
        role="button"
        tabindex="0"
        :aria-label="THEME_CONFIG.mascotName"
        @keydown.enter.prevent="handleMascotClick"
        @keydown.space.prevent="handleMascotClick"
      >
        <img
          v-if="showMascotImg"
          :src="THEME_CONFIG.mascotUrl"
          :alt="THEME_CONFIG.mascotName"
          class="mascot-img pixelated"
          @error="mascotImageFailed = true"
        />
        <div v-else class="mascot-placeholder">
          <span>[ 立绘/看板娘位 ]</span>
          <span class="mascot-sub">点我查看台词</span>
        </div>
      </div>
    </aside>

    <!-- 多窗口管理器渲染层 -->
    <template v-for="app in APP_LIST" :key="app.id">
      <WindowFrame
        v-if="store.windows[app.id].isOpen"
        v-show="!store.windows[app.id].isMinimized"
        :win="store.windows[app.id]"
      >
        <component :is="app.component" />
      </WindowFrame>
    </template>
  </main>
</template>

<style scoped>
.desktop {
  position: relative;
  width: 100%;
  height: calc(100vh - var(--taskbar-h));
  height: calc(100dvh - var(--taskbar-h));
  padding: 18px;
  overflow: hidden;
}

.desktop-wallpaper {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
  z-index: 0;
  image-rendering: pixelated;
}

.icon-grid {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 16px 12px;
  max-height: 100%;
  width: fit-content;
}

.desktop-icon {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 96px;
  padding: 6px 4px;
  background: transparent;
  border: 1px dashed transparent;
  color: var(--text-main);
  font-family: var(--font-pixel);
  cursor: pointer;
  text-align: center;
}

.desktop-icon:hover,
.desktop-icon.selected {
  background: rgba(102, 204, 255, 0.14);
  border-color: var(--accent-cyan);
}

.icon-box {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  background: #25203b;
  border: 2px solid var(--accent-cyan);
  box-shadow: 3px 3px 0 #000;
}

.icon-label {
  font-size: 12px;
  line-height: 1.3;
  background: rgba(18, 14, 36, 0.85);
  padding: 1px 4px;
  text-shadow: 1px 1px 0 #000;
  word-break: keep-all;
}

.mascot-zone {
  position: absolute;
  right: 24px;
  bottom: 18px;
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  cursor: pointer;
}

.mascot-bubble {
  margin-bottom: 8px;
  padding: 8px 12px;
  max-width: 240px;
  font-size: 12px;
  line-height: 1.45;
  color: var(--accent-cyan);
}

.mascot-trigger {
  outline: none;
}

.mascot-trigger:focus-visible {
  outline: 1px dashed var(--accent-cyan);
  outline-offset: 2px;
}

.mascot-img {
  display: block;
  max-width: 150px;
  max-height: 190px;
  width: auto;
  height: auto;
  image-rendering: pixelated;
  pointer-events: none;
  background: #0d0a18;
  border: 2px solid var(--accent-cyan);
  box-shadow: 3px 3px 0 #000;
}

.mascot-placeholder {
  width: 120px;
  height: 150px;
  border: 2px dashed var(--accent-pink);
  background: rgba(255, 85, 170, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  font-size: 12px;
  color: var(--accent-pink);
  padding: 6px;
}

.mascot-sub {
  font-size: 11px;
  margin-top: 6px;
  color: var(--text-muted);
}

@media (max-width: 767px) {
  .desktop {
    padding: 12px;
  }

  .mascot-zone {
    right: 12px;
    bottom: 12px;
  }

  .mascot-img {
    max-width: 110px;
    max-height: 140px;
  }

  .mascot-placeholder {
    width: 96px;
    height: 116px;
    font-size: 11px;
  }
}
</style>
