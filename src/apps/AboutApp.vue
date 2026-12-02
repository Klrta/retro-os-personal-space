<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { soundEngine } from '@/core/soundEngine'
import { useWindowStore } from '@/core/windowStore'
import type { SocialLink } from '@/core/types'
import { PROFILE_DATA } from '@/data/profile'

type MenuKey = 'file' | 'edit' | null

const store = useWindowStore()
const menuBarRef = ref<HTMLElement | null>(null)
const openMenu = ref<MenuKey>(null)
const showHelpModal = ref<boolean>(false)
const avatarFailed = ref<boolean>(false)
const menuToast = ref<string>('')
const typedSignature = ref<string>('')

let typeTimer: number | null = null
let toastTimer: number | null = null
let outsideListenerBound = false
let hasTypedOnce = false

const showAvatarImg = computed<boolean>(() => {
  const url = PROFILE_DATA.avatarUrl?.trim()
  return Boolean(url) && !avatarFailed.value
})

const validSocialLinks = computed<SocialLink[]>(() =>
  PROFILE_DATA.socialLinks.filter((item) => isSafeUrl(item.url)),
)

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim()
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:')
  )
}

function clearTypeTimer(): void {
  if (typeTimer !== null) {
    window.clearInterval(typeTimer)
    typeTimer = null
  }
}

function startTypewriter(): void {
  clearTypeTimer()
  const fullText = PROFILE_DATA.statusSignature
  typedSignature.value = ''
  if (!fullText) return

  let index = 0
  typeTimer = window.setInterval(() => {
    index += 1
    typedSignature.value = fullText.slice(0, index)
    if (index >= fullText.length) {
      clearTypeTimer()
    }
  }, 55)
}

function showInlineToast(text: string): void {
  menuToast.value = text
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer)
  }
  toastTimer = window.setTimeout(() => {
    menuToast.value = ''
    toastTimer = null
  }, 2400)
}

function toggleMenu(key: Exclude<MenuKey, null>): void {
  soundEngine.playClick()
  openMenu.value = openMenu.value === key ? null : key
}

function closeMenus(): void {
  openMenu.value = null
}

function openHelpDialog(): void {
  openMenu.value = null
  showHelpModal.value = true
  soundEngine.playOpen()
}

function closeHelpDialog(): void {
  showHelpModal.value = false
  soundEngine.playClose()
}

function handleReplaySignature(): void {
  openMenu.value = null
  soundEngine.playClick()
  startTypewriter()
  showInlineToast('已重播状态签名')
}

function handleCloseWindow(): void {
  openMenu.value = null
  store.closeApp('about')
}

async function handleCopySignature(): Promise<void> {
  openMenu.value = null
  soundEngine.playClick()
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(PROFILE_DATA.statusSignature)
      showInlineToast('已复制签名到剪贴板')
      return
    }
  } catch {
    // 剪贴板权限受限时静默降级提示
  }
  showInlineToast('当前环境不支持自动复制')
}

function handleReadOnlyHint(): void {
  openMenu.value = null
  soundEngine.playError()
  showInlineToast('只读模式：请编辑 src/data/profile.ts')
}

function handleSocialClick(): void {
  soundEngine.playClick()
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value))
}

function handleOutsideMenuPointerDown(e: PointerEvent): void {
  if (!openMenu.value) return
  const target = e.target as Node | null
  if (menuBarRef.value && target && menuBarRef.value.contains(target)) {
    return
  }
  openMenu.value = null
}

function unbindOutsideMenuListener(): void {
  if (!outsideListenerBound) return
  window.removeEventListener('pointerdown', handleOutsideMenuPointerDown, true)
  outsideListenerBound = false
}

watch(openMenu, (menu) => {
  if (menu !== null && !outsideListenerBound) {
    window.addEventListener('pointerdown', handleOutsideMenuPointerDown, true)
    outsideListenerBound = true
  } else if (menu === null) {
    unbindOutsideMenuListener()
  }
})

// 等 BIOS 开机引导结束后再启动打字机动画，确保首次访客完整看到效果
watch(
  () => store.bootCompleted,
  (completed) => {
    if (completed && !hasTypedOnce) {
      hasTypedOnce = true
      startTypewriter()
    }
  },
  { immediate: true },
)

onUnmounted(() => {
  clearTypeTimer()
  unbindOutsideMenuListener()
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer)
    toastTimer = null
  }
})
</script>

<template>
  <div class="about-app" @click="closeMenus">
    <!-- 顶部记事本伪菜单栏 -->
    <div ref="menuBarRef" class="menu-bar" role="menubar" aria-label="记事本菜单" @click.stop>
      <div class="menu-items">
        <div class="menu-group">
          <button
            type="button"
            class="menu-trigger"
            :class="{ active: openMenu === 'file' }"
            role="menuitem"
            @click="toggleMenu('file')"
          >
            文件(F)
          </button>
          <div v-if="openMenu === 'file'" class="menu-dropdown retro-outset" role="menu">
            <button type="button" class="dropdown-item" role="menuitem" @click="handleReplaySignature">
              重播状态签名
            </button>
            <div class="dropdown-divider" />
            <button type="button" class="dropdown-item" role="menuitem" @click="handleCloseWindow">
              退出(X)
            </button>
          </div>
        </div>

        <div class="menu-group">
          <button
            type="button"
            class="menu-trigger"
            :class="{ active: openMenu === 'edit' }"
            role="menuitem"
            @click="toggleMenu('edit')"
          >
            编辑(E)
          </button>
          <div v-if="openMenu === 'edit'" class="menu-dropdown retro-outset" role="menu">
            <button type="button" class="dropdown-item" role="menuitem" @click="handleCopySignature">
              复制今日签名
            </button>
            <button type="button" class="dropdown-item" role="menuitem" @click="handleReadOnlyHint">
              修改文档内容...
            </button>
          </div>
        </div>

        <div class="menu-group">
          <button
            type="button"
            class="menu-trigger"
            :class="{ active: showHelpModal }"
            role="menuitem"
            @click="openHelpDialog"
          >
            帮助(H)
          </button>
        </div>
      </div>

      <span v-if="menuToast" class="menu-toast">{{ menuToast }}</span>
    </div>

    <!-- RPG 角色状态区 -->
    <section class="rpg-header" aria-label="角色属性面板">
      <div class="pixel-avatar">
        <img
          v-if="showAvatarImg"
          :src="PROFILE_DATA.avatarUrl"
          :alt="PROFILE_DATA.nickname"
          class="avatar-img pixelated"
          @error="avatarFailed = true"
        />
        <span v-else aria-hidden="true">{{ PROFILE_DATA.avatarFallback }}</span>
      </div>

      <div class="rpg-info">
        <div class="rpg-name">
          <span>{{ PROFILE_DATA.nickname }}</span>
          <span class="rpg-level font-en">LV.{{ PROFILE_DATA.level }}</span>
        </div>
        <div class="rpg-title">职业：{{ PROFILE_DATA.title }}</div>

        <div class="rpg-stats">
          <div v-for="stat in PROFILE_DATA.stats" :key="stat.label" class="stat-row">
            <span class="stat-label">{{ stat.label }}</span>
            <div
              class="stat-bar"
              role="progressbar"
              :aria-valuenow="clampPercent(stat.value)"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div
                class="stat-fill"
                :class="stat.color"
                :style="{ width: `${clampPercent(stat.value)}%` }"
              />
            </div>
            <span class="stat-val font-en">{{ clampPercent(stat.value) }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 凹陷等宽正文区 + 打字机签名 -->
    <section class="retro-inset bio-box" aria-label="个人简介">
      <p
        v-for="(paragraph, idx) in PROFILE_DATA.bioParagraphs"
        :key="idx"
        class="bio-line"
      >
        <span class="prompt-mark">&gt;</span> {{ paragraph }}
      </p>
      <p class="signature-line">
        <span class="prompt-mark">&gt;</span> {{ typedSignature }}<span class="cursor" aria-hidden="true">_</span>
      </p>
    </section>

    <!-- 底部社交外链按钮组 -->
    <footer v-if="validSocialLinks.length > 0" class="social-bar" aria-label="社交与外部链接">
      <a
        v-for="link in validSocialLinks"
        :key="link.id"
        :href="link.url"
        target="_blank"
        rel="noopener noreferrer"
        class="retro-btn social-btn"
        @click="handleSocialClick"
      >
        <span aria-hidden="true">{{ link.icon }}</span>
        <span>{{ link.label }}</span>
      </a>
    </footer>

    <!-- 窗口内部“帮助 / 彩蛋”复古弹窗 -->
    <div
      v-if="showHelpModal"
      class="egg-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="PROFILE_DATA.easterEgg.title"
      @click.self="closeHelpDialog"
    >
      <div class="egg-dialog retro-outset">
        <div class="egg-titlebar">
          <span class="egg-title-text">✨ {{ PROFILE_DATA.easterEgg.title }}</span>
          <button
            type="button"
            class="retro-btn egg-close-btn"
            aria-label="关闭弹窗"
            @click="closeHelpDialog"
          >
            X
          </button>
        </div>
        <div class="egg-body">
          <div class="egg-banner">
            <span class="font-en egg-sys">{{ PROFILE_DATA.easterEgg.systemName }}</span>
            <span class="egg-ver">{{ PROFILE_DATA.easterEgg.version }}</span>
          </div>
          <div class="retro-inset egg-console">
            <p v-for="(line, idx) in PROFILE_DATA.easterEgg.lines" :key="idx">
              &gt; {{ line }}
            </p>
          </div>
          <div class="egg-actions">
            <button type="button" class="retro-btn egg-ok-btn" @click="closeHelpDialog">
              {{ PROFILE_DATA.easterEgg.confirmText }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.about-app {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 100%;
}

/* 顶部伪菜单栏 */
.menu-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--win-border-dark);
  box-shadow: 0 1px 0 var(--win-border-light);
}

.menu-items {
  display: flex;
  align-items: center;
  gap: 4px;
}

.menu-group {
  position: relative;
}

.menu-trigger {
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-main);
  font-family: var(--font-pixel);
  font-size: 12px;
  padding: 2px 7px;
  cursor: pointer;
}

.menu-trigger:hover,
.menu-trigger.active {
  background: var(--title-active-start);
  border-color: var(--accent-cyan);
  color: #fff;
}

.menu-dropdown {
  position: absolute;
  top: calc(100% + 2px);
  left: 0;
  z-index: 40;
  min-width: 146px;
  padding: 3px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dropdown-item {
  width: 100%;
  text-align: left;
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-main);
  font-family: var(--font-pixel);
  font-size: 12px;
  padding: 5px 8px;
  cursor: pointer;
}

.dropdown-item:hover {
  background: var(--title-active-start);
  border-color: var(--accent-cyan);
  color: #fff;
}

.dropdown-divider {
  height: 1px;
  background: var(--win-border-dark);
  border-bottom: 1px solid var(--win-border-light);
  margin: 2px 0;
}

.menu-toast {
  font-size: 11px;
  color: var(--accent-green);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* RPG 角色属性区 */
.rpg-header {
  display: flex;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--win-border-light);
}

.pixel-avatar {
  width: 64px;
  height: 64px;
  background: #0d0a18;
  border: 2px solid var(--accent-cyan);
  box-shadow: 2px 2px 0 #000;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  flex-shrink: 0;
  overflow: hidden;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  image-rendering: pixelated;
}

.rpg-info {
  flex: 1;
  min-width: 0;
}

.rpg-name {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  color: var(--accent-cyan);
  font-weight: bold;
  font-size: 14px;
}

.rpg-level {
  font-size: 10px;
  color: var(--accent-green);
}

.rpg-title {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

.rpg-stats {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 6px;
}

.stat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
}

.stat-label {
  width: 96px;
  flex-shrink: 0;
  color: var(--text-main);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stat-bar {
  flex: 1;
  height: 10px;
  background: #0a0814;
  border: 1px solid var(--win-border-light);
}

.stat-fill {
  height: 100%;
  background: var(--accent-cyan);
}

.stat-fill.pink {
  background: var(--accent-pink);
}

.stat-fill.green {
  background: var(--accent-green);
}

.stat-val {
  width: 24px;
  text-align: right;
  font-size: 9px;
  color: var(--text-muted);
  flex-shrink: 0;
}

/* 等宽正文与签名 */
.bio-box {
  flex: 1;
  padding: 10px;
  font-family: var(--font-pixel);
  font-size: 13px;
  line-height: 1.65;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.bio-line {
  margin: 0;
  color: var(--text-main);
}

.prompt-mark {
  color: var(--accent-cyan);
  margin-right: 2px;
}

.signature-line {
  margin: 4px 0 0;
  padding-top: 6px;
  border-top: 1px dashed #2e284a;
  color: var(--accent-pink);
}

.cursor {
  display: inline-block;
  margin-left: 2px;
  font-weight: bold;
  animation: retro-blink 0.9s steps(2, start) infinite;
}

@keyframes retro-blink {
  0%,
  49% {
    opacity: 1;
  }
  50%,
  100% {
    opacity: 0;
  }
}

/* 社交外链 */
.social-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.social-btn {
  text-decoration: none;
  font-size: 12px;
  padding: 4px 10px;
}

/* 窗口内部彩蛋弹窗 */
.egg-backdrop {
  position: absolute;
  inset: 0;
  z-index: 60;
  background: rgba(10, 8, 20, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
}

.egg-dialog {
  width: 100%;
  max-width: 340px;
  display: flex;
  flex-direction: column;
}

.egg-titlebar {
  height: 26px;
  padding: 0 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(
    90deg,
    var(--title-active-start),
    var(--title-active-end)
  );
  border-bottom: 2px solid var(--win-border-dark);
}

.egg-title-text {
  font-size: 12px;
  font-weight: bold;
  color: #fff;
  text-shadow: 1px 1px 0 #000;
}

.egg-close-btn {
  width: 18px;
  height: 16px;
  padding: 0;
  font-family: var(--font-en);
  font-size: 9px;
}

.egg-body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.egg-banner {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.egg-sys {
  font-size: 10px;
  color: var(--accent-cyan);
}

.egg-ver {
  font-size: 11px;
  color: var(--accent-green);
}

.egg-console {
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.55;
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--text-main);
}

.egg-console p {
  margin: 0;
}

.egg-actions {
  display: flex;
  justify-content: flex-end;
}

.egg-ok-btn {
  color: var(--accent-cyan);
  font-size: 12px;
}

@media (max-width: 480px) {
  .rpg-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .rpg-info {
    width: 100%;
  }

  .stat-label {
    width: 84px;
  }
}
</style>
