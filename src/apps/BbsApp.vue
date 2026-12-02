<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { soundEngine } from '@/core/soundEngine'
import type { BbsMessage } from '@/core/types'
import {
  BbsCooldownError,
  fetchMessages,
  getCooldownRemaining,
  isMockMode,
  postMessage,
} from '@/services/bbsService'

interface BbsAvatarOption {
  id: number
  symbol: string
  label: string
}

const BBS_AVATARS: readonly BbsAvatarOption[] = [
  { id: 1, symbol: '👾', label: '赛博外星人' },
  { id: 2, symbol: '🤖', label: '机甲终端' },
  { id: 3, symbol: '🧙‍♂️', label: '像素术士' },
  { id: 4, symbol: '🐱', label: '霓虹猫' },
  { id: 5, symbol: '🕹️', label: '街机玩家' },
  { id: 6, symbol: '💾', label: '软盘幽灵' },
  { id: 7, symbol: '🎧', label: '芯片乐手' },
  { id: 8, symbol: '🌟', label: '星空旅人' },
]

const messages = ref<BbsMessage[]>([])
const isLoading = ref<boolean>(false)
const isSubmitting = ref<boolean>(false)
const loadError = ref<string>('')
const feedbackText = ref<string>('')
const feedbackType = ref<'info' | 'error' | 'success'>('info')

const nickname = ref<string>('')
const selectedAvatarId = ref<number>(1)
const content = ref<string>('')
const cooldownSeconds = ref<number>(0)

let cooldownTimer: number | null = null
let feedbackTimer: number | null = null
let loadRequestSeq = 0

const totalFloors = computed<number>(() => {
  if (messages.value.length === 0) return 0
  return messages.value[0].floor ?? messages.value.length
})

const contentLength = computed<number>(() => content.value.length)

function getAvatarSymbol(avatarId: number): string {
  return BBS_AVATARS.find((item) => item.id === avatarId)?.symbol ?? '👾'
}

function formatFloor(floor: number | undefined, index: number): string {
  const num = floor ?? Math.max(1, messages.value.length - index)
  return `#${String(num).padStart(3, '0')}`
}

function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`
}

function setFeedback(text: string, type: 'info' | 'error' | 'success'): void {
  feedbackText.value = text
  feedbackType.value = type
  if (feedbackTimer !== null) {
    window.clearTimeout(feedbackTimer)
  }
  feedbackTimer = window.setTimeout(() => {
    feedbackText.value = ''
    feedbackTimer = null
  }, 3500)
}

function clearCooldownTimer(): void {
  if (cooldownTimer !== null) {
    window.clearInterval(cooldownTimer)
    cooldownTimer = null
  }
}

function syncCooldownTicker(): void {
  cooldownSeconds.value = getCooldownRemaining()
  clearCooldownTimer()
  if (cooldownSeconds.value <= 0) return

  cooldownTimer = window.setInterval(() => {
    const remaining = getCooldownRemaining()
    cooldownSeconds.value = remaining
    if (remaining <= 0) {
      clearCooldownTimer()
    }
  }, 1000)
}

async function loadMessages(
  fromManualClick = false,
  force = false,
): Promise<void> {
  if (isLoading.value && !force) return
  if (fromManualClick) {
    soundEngine.playClick()
  }
  const reqId = ++loadRequestSeq
  isLoading.value = true
  loadError.value = ''
  try {
    const fetched = await fetchMessages()
    if (reqId === loadRequestSeq) {
      messages.value = fetched
    }
  } catch (err) {
    if (reqId === loadRequestSeq) {
      loadError.value =
        err instanceof Error ? err.message : '留言加载失败，请稍后重试。'
      if (fromManualClick) {
        soundEngine.playError()
      }
    }
  } finally {
    if (reqId === loadRequestSeq) {
      isLoading.value = false
    }
  }
}

function handleSelectAvatar(id: number): void {
  selectedAvatarId.value = id
  soundEngine.playClick()
}

async function handleSubmit(): Promise<void> {
  if (isSubmitting.value) return

  // 检查 30 秒防刷冷却
  const remaining = getCooldownRemaining()
  if (remaining > 0) {
    syncCooldownTicker()
    soundEngine.playError()
    setFeedback(`防刷冷却中，请等待 ${remaining} 秒后再发言`, 'error')
    return
  }

  const trimmedNick = nickname.value.trim()
  const trimmedContent = content.value.trim()

  if (trimmedNick.length < 1 || trimmedNick.length > 20) {
    soundEngine.playError()
    setFeedback('请填写昵称（1–20 个字符，不能为纯空格）', 'error')
    return
  }

  if (trimmedContent.length < 1 || trimmedContent.length > 300) {
    soundEngine.playError()
    setFeedback('请填写留言正文（1–300 个字符，不能为纯空格）', 'error')
    return
  }

  isSubmitting.value = true
  try {
    const created = await postMessage({
      nickname: trimmedNick,
      avatar_id: selectedAvatarId.value,
      content: trimmedContent,
    })
    content.value = ''
    soundEngine.playOpen()
    setFeedback('留言已投递至复古 BBS！', 'success')
    syncCooldownTicker()
    if (!messages.value.some((item) => item.id === created.id)) {
      const nextFloor = totalFloors.value + 1
      messages.value = [{ ...created, floor: created.floor ?? nextFloor }, ...messages.value]
    }
    await loadMessages(false, true)
  } catch (err) {
    soundEngine.playError()
    if (err instanceof BbsCooldownError) {
      syncCooldownTicker()
      setFeedback(err.message, 'error')
    } else {
      setFeedback(
        err instanceof Error ? err.message : '提交失败，请稍后重试。',
        'error',
      )
    }
  } finally {
    isSubmitting.value = false
  }
}

onMounted(() => {
  syncCooldownTicker()
  void loadMessages(false)
})

onUnmounted(() => {
  clearCooldownTimer()
  if (feedbackTimer !== null) {
    window.clearTimeout(feedbackTimer)
    feedbackTimer = null
  }
})
</script>

<template>
  <div class="bbs-app">
    <!-- 顶部论坛状态栏 -->
    <header class="bbs-header">
      <div class="header-left">
        <span
          class="mode-badge font-en"
          :class="isMockMode ? 'mock' : 'online'"
        >
          {{ isMockMode ? 'LOCAL MOCK' : 'ONLINE' }}
        </span>
        <span class="floor-count">共 {{ totalFloors }} 楼</span>
      </div>
      <button
        type="button"
        class="retro-btn refresh-btn"
        :disabled="isLoading"
        @click="loadMessages(true)"
      >
        {{ isLoading ? '刷新中...' : '↻ 刷新' }}
      </button>
    </header>

    <!-- 发帖表单区 -->
    <form class="post-form retro-outset" @submit.prevent="handleSubmit">
      <div class="form-top-row">
        <label class="nick-field">
          <span class="field-label">昵称 *</span>
          <input
            v-model="nickname"
            type="text"
            class="retro-input nick-input"
            maxlength="20"
            placeholder="输入你的代号 (1–20字)"
            autocomplete="off"
          />
        </label>

        <div class="avatar-field">
          <span class="field-label">像素头像</span>
          <div class="avatar-grid" role="radiogroup" aria-label="选择像素头像">
            <button
              v-for="avatar in BBS_AVATARS"
              :key="avatar.id"
              type="button"
              role="radio"
              class="avatar-btn"
              :class="{ selected: selectedAvatarId === avatar.id }"
              :aria-checked="selectedAvatarId === avatar.id"
              :title="avatar.label"
              @click="handleSelectAvatar(avatar.id)"
            >
              {{ avatar.symbol }}
            </button>
          </div>
        </div>
      </div>

      <div class="content-field">
        <div class="content-wrap">
          <textarea
            v-model="content"
            class="retro-input content-input"
            rows="3"
            maxlength="300"
            placeholder="写下你的复古 BBS 留言...（纯文本渲染，禁止 HTML）"
          />
          <span
            class="char-counter font-en"
            :class="{ warn: contentLength >= 270 }"
          >
            {{ contentLength }}/300
          </span>
        </div>
      </div>

      <div class="form-footer">
        <div class="feedback-slot" aria-live="polite">
          <span v-if="feedbackText" class="feedback-msg" :class="feedbackType">
            {{ feedbackText }}
          </span>
          <span v-else class="feedback-hint">
            2ch / PC-98 文本论坛 · 30s 防刷保护
          </span>
        </div>

        <button
          type="submit"
          class="retro-btn submit-btn"
          :class="{ cooldown: cooldownSeconds > 0 }"
          :disabled="isSubmitting"
          :aria-disabled="isSubmitting || cooldownSeconds > 0"
        >
          <template v-if="isSubmitting">发送中...</template>
          <template v-else-if="cooldownSeconds > 0">
            冷却中 ({{ cooldownSeconds }}s)
          </template>
          <template v-else>✉ 发送留言</template>
        </button>
      </div>
    </form>

    <!-- 留言列表区 -->
    <section class="feed-box retro-inset" aria-label="BBS 留言列表">
      <div v-if="loadError" class="state-panel error">
        <p>&gt; {{ loadError }}</p>
        <button
          type="button"
          class="retro-btn retry-btn"
          @click="loadMessages(true)"
        >
          重试连接
        </button>
      </div>

      <div v-else-if="isLoading && messages.length === 0" class="state-panel">
        <span class="font-en loading-text">CONNECTING TO BBS...</span>
      </div>

      <div v-else-if="messages.length === 0" class="state-panel">
        <p>&gt; 暂无留言记录，快来抢占 #001 沙发吧！</p>
      </div>

      <ul v-else class="msg-list">
        <li
          v-for="(msg, index) in messages"
          :key="msg.id"
          class="msg-item"
        >
          <div class="msg-meta">
            <div class="msg-author">
              <span class="msg-floor font-en">
                {{ formatFloor(msg.floor, index) }}
              </span>
              <span class="msg-avatar" aria-hidden="true">
                {{ getAvatarSymbol(msg.avatar_id) }}
              </span>
              <span class="msg-nick">{{ msg.nickname }}</span>
            </div>
            <time class="msg-time">{{ formatDateTime(msg.created_at) }}</time>
          </div>
          <div class="msg-divider" />
          <p class="msg-content">{{ msg.content }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.bbs-app {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  min-height: 0;
  min-width: 0;
  overflow-x: hidden;
}

/* 顶部状态栏 */
.bbs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.mode-badge {
  font-size: 9px;
  padding: 3px 7px;
  border: 1px solid currentColor;
  background: rgba(10, 8, 20, 0.85);
}

.mode-badge.mock {
  color: var(--accent-pink);
  border-color: var(--accent-pink);
}

.mode-badge.online {
  color: var(--accent-green);
  border-color: var(--accent-green);
}

.floor-count {
  font-size: 12px;
  color: var(--text-muted);
}

.refresh-btn {
  font-size: 12px;
  padding: 3px 10px;
}

/* 发帖表单区 */
.post-form {
  padding: 9px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
  box-shadow: none;
}

.form-top-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
}

.nick-field {
  flex: 1;
  min-width: 150px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 11px;
  color: var(--text-muted);
}

.nick-input {
  width: 100%;
  height: 28px;
  font-size: 12px;
}

.avatar-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.avatar-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.avatar-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  background: var(--win-inset-bg);
  border: 1px solid var(--win-border-light);
  cursor: pointer;
  padding: 0;
}

.avatar-btn:hover {
  background: #231d3d;
  border-color: var(--accent-cyan);
}

.avatar-btn.selected {
  background: rgba(102, 204, 255, 0.2);
  border: 2px solid var(--accent-cyan);
  box-shadow: 1px 1px 0 #000;
}

.content-field {
  width: 100%;
}

.content-wrap {
  position: relative;
}

.content-input {
  width: 100%;
  resize: none;
  font-size: 12px;
  line-height: 1.5;
  padding-bottom: 20px;
  display: block;
}

.char-counter {
  position: absolute;
  right: 8px;
  bottom: 5px;
  font-size: 8px;
  color: var(--text-muted);
  pointer-events: none;
}

.char-counter.warn {
  color: var(--accent-pink);
}

.form-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.feedback-slot {
  flex: 1;
  min-width: 0;
  font-size: 11px;
}

.feedback-hint {
  color: var(--text-muted);
}

.feedback-msg {
  display: inline-block;
}

.feedback-msg.error {
  color: var(--accent-pink);
}

.feedback-msg.success {
  color: var(--accent-green);
}

.feedback-msg.info {
  color: var(--accent-cyan);
}

.submit-btn {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--accent-cyan);
  padding: 4px 12px;
}

.submit-btn.cooldown {
  color: var(--text-muted);
  background: #221d36;
}

/* 留言列表区 */
.feed-box {
  flex: 1;
  min-height: 130px;
  padding: 8px 10px;
  overflow-y: auto;
}

.state-panel {
  height: 100%;
  min-height: 96px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

.state-panel.error {
  color: var(--accent-pink);
}

.loading-text {
  font-size: 10px;
  color: var(--accent-cyan);
}

.retry-btn {
  font-size: 12px;
}

.msg-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.msg-item {
  padding: 8px 9px;
  background: #171327;
  border: 1px solid #2b2546;
}

.msg-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.msg-author {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.msg-floor {
  font-size: 9px;
  color: var(--accent-pink);
  flex-shrink: 0;
}

.msg-avatar {
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  background: #0d0a18;
  border: 1px solid var(--win-border-light);
  flex-shrink: 0;
}

.msg-nick {
  font-size: 12px;
  font-weight: bold;
  color: var(--accent-cyan);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.msg-time {
  font-size: 11px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.msg-divider {
  margin: 6px 0;
  border-bottom: 1px dashed #312a52;
}

.msg-content {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-main);
  white-space: pre-wrap;
  word-break: break-word;
}

@media (max-width: 520px) {
  .form-footer {
    flex-direction: column;
    align-items: stretch;
  }

  .submit-btn {
    width: 100%;
  }
}
</style>
