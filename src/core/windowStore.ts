import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { APP_LIST, APP_REGISTRY } from './appRegistry'
import { soundEngine } from './soundEngine'
import type { AppId, WindowInstance } from './types'

export const MOBILE_BREAKPOINT = 768
export const TASKBAR_HEIGHT = 38
export const TITLEBAR_HEIGHT = 28
export const BOOT_STORAGE_KEY = 'retro_os_booted'

function hasBootedInSession(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(BOOT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function getViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 720 }
  }
  return { width: window.innerWidth, height: window.innerHeight }
}

function clampPosition(
  x: number,
  y: number,
  winWidth: number,
): { x: number; y: number } {
  const { width: vw, height: vh } = getViewportSize()
  const visibleMargin = 80
  const minX = Math.min(0, -(winWidth - visibleMargin))
  const maxX = Math.max(0, vw - visibleMargin)
  const maxY = Math.max(0, vh - TASKBAR_HEIGHT - TITLEBAR_HEIGHT)

  return {
    x: Math.round(Math.min(Math.max(x, minX), maxX)),
    y: Math.round(Math.min(Math.max(y, 0), maxY)),
  }
}

function clampInitialPosition(
  x: number,
  y: number,
  winWidth: number,
  winHeight: number,
): { x: number; y: number } {
  const { width: vw, height: vh } = getViewportSize()
  const maxX = Math.max(12, vw - winWidth - 12)
  const maxY = Math.max(0, vh - TASKBAR_HEIGHT - Math.min(winHeight, vh - TASKBAR_HEIGHT) - 8)
  return {
    x: Math.round(Math.min(Math.max(x, 12), maxX)),
    y: Math.round(Math.min(Math.max(y, 0), maxY)),
  }
}

function createInitialWindows(): Record<AppId, WindowInstance> {
  const record = {} as Record<AppId, WindowInstance>
  for (const app of APP_LIST) {
    const pos = clampInitialPosition(
      app.defaultX,
      app.defaultY,
      app.defaultWidth,
      app.defaultHeight,
    )
    record[app.id] = {
      id: app.id,
      title: app.title,
      shortTitle: app.shortTitle,
      icon: app.icon,
      isOpen: app.id === 'about',
      isMinimized: false,
      zIndex: app.id === 'about' ? 20 : 10,
      x: pos.x,
      y: pos.y,
      width: app.defaultWidth,
      height: app.defaultHeight,
    }
  }
  return record
}

export const useWindowStore = defineStore('window', () => {
  const windows = ref<Record<AppId, WindowInstance>>(createInitialWindows())
  const openOrder = ref<AppId[]>(['about'])
  const topZ = ref<number>(20)
  const activeWindowId = ref<AppId | null>('about')
  const crtEnabled = ref<boolean>(true)
  const sfxEnabled = ref<boolean>(true)
  const startMenuOpen = ref<boolean>(false)
  const isMobile = ref<boolean>(getViewportSize().width < MOBILE_BREAKPOINT)
  const bootCompleted = ref<boolean>(hasBootedInSession())
  const activeNoteSlug = ref<string | null>(null)

  const openWindows = computed<WindowInstance[]>(() =>
    openOrder.value
      .map((id) => windows.value[id])
      .filter((win) => win.isOpen),
  )

  function findNextTopVisibleWindow(excludeId?: AppId): AppId | null {
    let bestId: AppId | null = null
    let bestZ = -1
    for (const id of openOrder.value) {
      if (id === excludeId) continue
      const win = windows.value[id]
      if (win.isOpen && !win.isMinimized && win.zIndex > bestZ) {
        bestZ = win.zIndex
        bestId = id
      }
    }
    return bestId
  }

  function openApp(id: AppId): void {
    const win = windows.value[id]
    const config = APP_REGISTRY[id]
    startMenuOpen.value = false

    const wasClosed = !win.isOpen
    const wasMinimized = win.isMinimized

    if (wasClosed) {
      const pos = clampInitialPosition(
        config.defaultX,
        config.defaultY,
        win.width,
        win.height,
      )
      win.x = pos.x
      win.y = pos.y
      win.isOpen = true
      win.isMinimized = false
      if (!openOrder.value.includes(id)) {
        openOrder.value.push(id)
      }
    } else if (wasMinimized) {
      win.isMinimized = false
      const clamped = clampPosition(win.x, win.y, win.width)
      win.x = clamped.x
      win.y = clamped.y
    } else {
      const clamped = clampPosition(win.x, win.y, win.width)
      win.x = clamped.x
      win.y = clamped.y
    }

    topZ.value += 1
    win.zIndex = topZ.value
    activeWindowId.value = id

    if (wasClosed || wasMinimized) {
      soundEngine.playOpen()
    } else {
      soundEngine.playClick()
    }
  }

  function focusWindow(id: AppId): void {
    const win = windows.value[id]
    if (!win.isOpen || win.isMinimized) return
    startMenuOpen.value = false
    if (activeWindowId.value === id) return
    topZ.value += 1
    win.zIndex = topZ.value
    activeWindowId.value = id
  }

  function minimizeApp(id: AppId): void {
    const win = windows.value[id]
    if (!win.isOpen || win.isMinimized) return
    win.isMinimized = true
    if (activeWindowId.value === id) {
      activeWindowId.value = findNextTopVisibleWindow(id)
    }
    soundEngine.playClose()
  }

  function closeApp(id: AppId): void {
    const win = windows.value[id]
    if (!win.isOpen) return
    win.isOpen = false
    win.isMinimized = false
    openOrder.value = openOrder.value.filter((item) => item !== id)
    if (activeWindowId.value === id) {
      activeWindowId.value = findNextTopVisibleWindow(id)
    }
    soundEngine.playClose()
  }

  function toggleTaskbarWindow(id: AppId): void {
    const win = windows.value[id]
    startMenuOpen.value = false
    if (win.isOpen && !win.isMinimized && activeWindowId.value === id) {
      minimizeApp(id)
    } else {
      openApp(id)
    }
  }

  function updateWindowPosition(id: AppId, x: number, y: number): void {
    const win = windows.value[id]
    const clamped = clampPosition(x, y, win.width)
    win.x = clamped.x
    win.y = clamped.y
  }

  function clampAllWindows(): void {
    for (const app of APP_LIST) {
      const win = windows.value[app.id]
      const clamped = clampPosition(win.x, win.y, win.width)
      win.x = clamped.x
      win.y = clamped.y
    }
  }

  function setViewportWidth(width: number): void {
    isMobile.value = width < MOBILE_BREAKPOINT
    if (!isMobile.value) {
      clampAllWindows()
    }
  }

  function toggleCrt(): void {
    startMenuOpen.value = false
    crtEnabled.value = !crtEnabled.value
    soundEngine.playClick()
  }

  function toggleSfx(): void {
    startMenuOpen.value = false
    sfxEnabled.value = !sfxEnabled.value
    soundEngine.setMuted(!sfxEnabled.value)
    if (sfxEnabled.value) {
      soundEngine.playClick()
    }
  }

  function toggleStartMenu(): void {
    startMenuOpen.value = !startMenuOpen.value
    soundEngine.playClick()
  }

  function closeStartMenu(): void {
    startMenuOpen.value = false
  }

  function markBootCompleted(): void {
    bootCompleted.value = true
    try {
      window.sessionStorage.setItem(BOOT_STORAGE_KEY, '1')
    } catch {
      // 隐私模式禁用 sessionStorage 时静默降级
    }
  }

  function setActiveNoteSlug(slug: string | null): void {
    activeNoteSlug.value = slug
  }

  function openNoteBySlug(slug: string): void {
    activeNoteSlug.value = slug
    openApp('notes')
  }

  return {
    windows,
    openOrder,
    topZ,
    activeWindowId,
    crtEnabled,
    sfxEnabled,
    startMenuOpen,
    isMobile,
    bootCompleted,
    activeNoteSlug,
    openWindows,
    openApp,
    focusWindow,
    minimizeApp,
    closeApp,
    toggleTaskbarWindow,
    updateWindowPosition,
    clampAllWindows,
    setViewportWidth,
    toggleCrt,
    toggleSfx,
    toggleStartMenu,
    closeStartMenu,
    markBootCompleted,
    setActiveNoteSlug,
    openNoteBySlug,
  }
})
