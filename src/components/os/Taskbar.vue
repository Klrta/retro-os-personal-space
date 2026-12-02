<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { APP_LIST } from '@/core/appRegistry'
import { useWindowStore } from '@/core/windowStore'
import type { AppId } from '@/core/types'

const store = useWindowStore()
const clockText = ref<string>('00:00')
let clockTimer: number | null = null

function updateClock(): void {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  clockText.value = `${hh}:${mm}`
}

function handleStartAppClick(id: AppId): void {
  store.openApp(id)
}

function handleKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && store.startMenuOpen) {
    store.closeStartMenu()
  }
}

onMounted(() => {
  updateClock()
  clockTimer = window.setInterval(updateClock, 1000)
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  if (clockTimer !== null) {
    window.clearInterval(clockTimer)
    clockTimer = null
  }
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <footer id="taskbar" class="taskbar" @click.self="store.closeStartMenu()">
    <!-- 开始菜单弹出面板 -->
    <nav
      v-if="store.startMenuOpen"
      class="start-menu retro-outset"
      aria-label="开始菜单"
      @click.stop
    >
      <div class="start-menu-rail" aria-hidden="true">
        <span>RETRO_OS 98</span>
      </div>
      <ul class="start-menu-list">
        <li v-for="app in APP_LIST" :key="app.id">
          <button
            type="button"
            class="start-menu-item"
            @click="handleStartAppClick(app.id)"
          >
            <span class="menu-icon">{{ app.icon }}</span>
            <span class="menu-title">{{ app.shortTitle }}</span>
          </button>
        </li>
      </ul>
    </nav>

    <!-- 左侧：START 按钮 -->
    <div class="taskbar-start">
      <button
        type="button"
        class="retro-btn start-btn"
        :class="{ active: store.startMenuOpen }"
        :aria-expanded="store.startMenuOpen"
        @click.stop="store.toggleStartMenu()"
      >
        START
      </button>
    </div>

    <!-- 中间：已打开窗口标签 -->
    <div
      class="task-tabs"
      role="tablist"
      aria-label="已打开窗口"
      @click.self="store.closeStartMenu()"
    >
      <button
        v-for="win in store.openWindows"
        :key="win.id"
        type="button"
        role="tab"
        class="retro-btn task-tab"
        :class="{
          active: !win.isMinimized && store.activeWindowId === win.id,
          minimized: win.isMinimized,
        }"
        :aria-selected="!win.isMinimized && store.activeWindowId === win.id"
        :title="win.title"
        @click="store.toggleTaskbarWindow(win.id)"
      >
        <span class="tab-icon">{{ win.icon }}</span>
        <span class="tab-label">{{ win.shortTitle }}</span>
      </button>
    </div>

    <!-- 右侧：CRT 开关 + SFX 开关 + 实时像素时钟 -->
    <div class="taskbar-right">
      <button
        type="button"
        class="retro-btn tray-btn"
        :class="{ active: store.crtEnabled }"
        :aria-pressed="store.crtEnabled"
        @click="store.toggleCrt()"
      >
        CRT: {{ store.crtEnabled ? 'ON' : 'OFF' }}
      </button>
      <button
        type="button"
        class="retro-btn tray-btn"
        :class="{ active: store.sfxEnabled }"
        :aria-pressed="store.sfxEnabled"
        @click="store.toggleSfx()"
      >
        SFX: {{ store.sfxEnabled ? 'ON' : 'OFF' }}
      </button>
      <div
        class="clock retro-inset"
        aria-label="当前时间"
        @click="store.closeStartMenu()"
      >
        {{ clockText }}
      </div>
    </div>
  </footer>
</template>

<style scoped>
.taskbar {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
  height: var(--taskbar-h);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 8px;
  z-index: 9000;
  border-top: 2px solid var(--win-border-light);
  background: var(--win-bg);
}

.taskbar-start {
  flex-shrink: 0;
}

.start-btn {
  font-family: var(--font-en);
  font-size: 11px;
  color: var(--accent-cyan);
  padding: 5px 10px;
}

.start-menu {
  position: fixed;
  left: 6px;
  bottom: calc(var(--taskbar-h) + 2px);
  z-index: 9100;
  display: flex;
  min-width: 210px;
}

.start-menu-rail {
  width: 26px;
  background: linear-gradient(
    0deg,
    var(--title-active-start),
    var(--title-active-end)
  );
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 8px 0;
  border-right: 2px solid var(--win-border-dark);
}

.start-menu-rail span {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  font-family: var(--font-en);
  font-size: 9px;
  color: #fff;
  text-shadow: 1px 1px 0 #000;
  letter-spacing: 1px;
}

.start-menu-list {
  list-style: none;
  margin: 0;
  padding: 4px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.start-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-main);
  font-family: var(--font-pixel);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
}

.start-menu-item:hover {
  background: var(--title-active-start);
  border-color: var(--accent-cyan);
  color: #fff;
}

.menu-icon {
  width: 18px;
  text-align: center;
  flex-shrink: 0;
}

.task-tabs {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}

.task-tabs::-webkit-scrollbar {
  display: none;
}

.task-tab {
  max-width: 150px;
  min-width: 44px;
  flex-shrink: 1;
  justify-content: flex-start;
  overflow: hidden;
  padding: 4px 8px;
  font-size: 12px;
}

.task-tab.minimized {
  color: var(--text-muted);
}

.tab-icon {
  flex-shrink: 0;
}

.tab-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.taskbar-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}

.tray-btn {
  font-size: 12px;
  padding: 4px 8px;
}

.clock {
  padding: 4px 8px;
  font-family: var(--font-en);
  font-size: 11px;
  color: var(--accent-green);
  line-height: 1.2;
}

@media (max-width: 767px) {
  .taskbar {
    gap: 4px;
    padding: 0 4px;
  }

  .start-btn {
    font-size: 9px;
    padding: 5px 6px;
  }

  .taskbar-right {
    gap: 4px;
  }

  .tray-btn {
    font-size: 10px;
    padding: 4px 5px;
  }

  .clock {
    font-size: 9px;
    padding: 4px 5px;
  }

  .task-tab {
    padding: 4px 6px;
    min-width: 36px;
  }
}
</style>
