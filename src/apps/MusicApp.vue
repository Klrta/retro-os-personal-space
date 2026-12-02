<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { soundEngine } from '@/core/soundEngine'
import { useWindowStore } from '@/core/windowStore'
import type { TrackItem } from '@/core/types'
import { PLAYLIST_DATA } from '@/data/playlist'

type SourceMode = 'synth' | 'audio' | 'fallback'

const BAR_COUNT = 12

const EMERGENCY_TRACK: TrackItem = {
  id: 'default-8bit',
  title: 'DEFAULT_BEEP.MID',
  artist: 'RETRO_OS SYNTH',
  duration: 16,
  bpm: 128,
  notes: [440, 523.25, 659.25, 523.25, 392, 493.88, 587.33, 493.88],
}

const store = useWindowStore()
const tracks = computed<readonly TrackItem[]>(() =>
  PLAYLIST_DATA.length > 0 ? PLAYLIST_DATA : [EMERGENCY_TRACK],
)

const currentIndex = ref<number>(0)
const isPlaying = ref<boolean>(false)
const loopEnabled = ref<boolean>(true)
const volume = ref<number>(0.7)
const currentTime = ref<number>(0)
const totalDuration = ref<number>(tracks.value[0].duration)
const sourceMode = ref<SourceMode>('synth')
const statusMessage = ref<string>('READY')
const failedUrlIds = ref<Set<string>>(new Set())
const vizBars = ref<number[]>(Array.from({ length: BAR_COUNT }, () => 0))

const currentTrack = computed<TrackItem>(
  () => tracks.value[currentIndex.value] ?? tracks.value[0],
)

const progressPercent = computed<number>(() => {
  if (totalDuration.value <= 0) return 0
  return Math.min(100, Math.max(0, (currentTime.value / totalDuration.value) * 100))
})

const sourceBadge = computed<string>(() => {
  if (sourceMode.value === 'audio') return 'AUDIO'
  if (sourceMode.value === 'fallback') return '8-BIT FALLBACK'
  return '8-BIT SYNTH'
})

// Web Audio & HTML5 Audio 运行时句柄（严格清理）
let htmlAudio: HTMLAudioElement | null = null
let musicGain: GainNode | null = null
const activeOscillators = new Set<OscillatorNode>()
let synthStepTimer: number | null = null
let progressTimer: number | null = null
let vizTimer: number | null = null
let synthStepIndex = 0
let lastNoteFreq = 440

function formatTime(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0
  const mm = String(Math.floor(safe / 60)).padStart(2, '0')
  const ss = String(safe % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

function getStepDurationMs(track: TrackItem): number {
  const bpm = track.bpm && track.bpm > 0 ? track.bpm : 128
  return Math.round((60 / bpm / 2) * 1000)
}

function resetVisualizer(): void {
  vizBars.value = Array.from({ length: BAR_COUNT }, () => 0)
}

function clearTimers(): void {
  if (synthStepTimer !== null) {
    window.clearInterval(synthStepTimer)
    synthStepTimer = null
  }
  if (progressTimer !== null) {
    window.clearInterval(progressTimer)
    progressTimer = null
  }
  if (vizTimer !== null) {
    window.clearInterval(vizTimer)
    vizTimer = null
  }
}

function stopActiveOscillators(): void {
  for (const osc of activeOscillators) {
    try {
      osc.onended = null
      osc.stop()
      osc.disconnect()
    } catch {
      // 忽略已停止振荡器异常
    }
  }
  activeOscillators.clear()
  if (musicGain) {
    try {
      musicGain.disconnect()
    } catch {
      // 忽略断开异常
    }
    musicGain = null
  }
}

function destroyHtmlAudio(): void {
  if (!htmlAudio) return
  try {
    htmlAudio.onloadedmetadata = null
    htmlAudio.ontimeupdate = null
    htmlAudio.onended = null
    htmlAudio.onerror = null
    htmlAudio.pause()
    htmlAudio.src = ''
  } catch {
    // 静默清理
  }
  htmlAudio = null
}

function stopAllPlaybackEngine(): void {
  clearTimers()
  stopActiveOscillators()
  destroyHtmlAudio()
  isPlaying.value = false
  resetVisualizer()
}

function ensureMusicGain(ctx: AudioContext): GainNode {
  if (!musicGain || musicGain.context !== ctx) {
    musicGain = ctx.createGain()
    musicGain.gain.setValueAtTime(volume.value * 0.09, ctx.currentTime)
    musicGain.connect(ctx.destination)
  }
  return musicGain
}

function triggerSynthNote(freq: number, stepSec: number, stepIndex: number): void {
  if (freq <= 0) {
    lastNoteFreq = 0
    return
  }
  const ctx = soundEngine.getContext()
  if (!ctx) return

  lastNoteFreq = freq

  try {
    const masterGain = ensureMusicGain(ctx)
    const now = ctx.currentTime
    const noteDur = Math.max(0.06, stepSec * 0.86)

    // 主声道：8-bit 方波旋律
    const leadOsc = ctx.createOscillator()
    const leadEnv = ctx.createGain()
    leadOsc.type = 'square'
    leadOsc.frequency.setValueAtTime(freq, now)

    leadEnv.gain.setValueAtTime(0.001, now)
    leadEnv.gain.linearRampToValueAtTime(0.95, now + 0.012)
    leadEnv.gain.exponentialRampToValueAtTime(0.001, now + noteDur)

    leadOsc.connect(leadEnv)
    leadEnv.connect(masterGain)

    activeOscillators.add(leadOsc)
    leadOsc.onended = (): void => {
      activeOscillators.delete(leadOsc)
      leadOsc.disconnect()
      leadEnv.disconnect()
    }
    leadOsc.start(now)
    leadOsc.stop(now + noteDur)

    // 低音伴奏声道：每 4 步叠加一拍三角波低八度贝斯，增添 PC-98 FM 层次感
    if (stepIndex % 4 === 0) {
      const bassOsc = ctx.createOscillator()
      const bassEnv = ctx.createGain()
      bassOsc.type = 'triangle'
      bassOsc.frequency.setValueAtTime(freq / 2, now)

      const bassDur = Math.max(0.12, stepSec * 1.8)
      bassEnv.gain.setValueAtTime(0.001, now)
      bassEnv.gain.linearRampToValueAtTime(0.65, now + 0.015)
      bassEnv.gain.exponentialRampToValueAtTime(0.001, now + bassDur)

      bassOsc.connect(bassEnv)
      bassEnv.connect(masterGain)

      activeOscillators.add(bassOsc)
      bassOsc.onended = (): void => {
        activeOscillators.delete(bassOsc)
        bassOsc.disconnect()
        bassEnv.disconnect()
      }
      bassOsc.start(now)
      bassOsc.stop(now + bassDur)
    }
  } catch {
    // Web Audio 异常静默降级
  }
}

function startVisualizerTick(): void {
  if (vizTimer !== null) {
    window.clearInterval(vizTimer)
  }
  vizTimer = window.setInterval(() => {
    if (!isPlaying.value) {
      resetVisualizer()
      return
    }
    const energy = volume.value > 0 ? Math.max(0.35, volume.value) : 0.12
    const pitchNorm =
      lastNoteFreq > 0 ? Math.min(1, Math.max(0.25, (lastNoteFreq - 200) / 850)) : 0.25

    vizBars.value = Array.from({ length: BAR_COUNT }, (_, idx) => {
      const centerBias = 1 - Math.abs(idx - (BAR_COUNT - 1) / 2) / (BAR_COUNT / 1.4)
      const jitter = 0.45 + Math.random() * 0.55
      const raw = Math.round((18 + 82 * energy * pitchNorm * centerBias * jitter))
      // 像素阶梯化（每 10% 一格）
      return Math.min(100, Math.max(10, Math.round(raw / 10) * 10))
    })
  }, 110)
}

function handleTrackEnded(): void {
  const isLast = currentIndex.value >= tracks.value.length - 1
  if (loopEnabled.value || !isLast) {
    const nextIdx = (currentIndex.value + 1) % tracks.value.length
    selectTrack(nextIdx, true)
  } else {
    stopAllPlaybackEngine()
    currentTime.value = 0
    statusMessage.value = 'STOPPED'
  }
}

function startSynthPlayback(track: TrackItem, isFallback: boolean): void {
  clearTimers()
  stopActiveOscillators()
  destroyHtmlAudio()

  const notes =
    track.notes && track.notes.length > 0
      ? track.notes
      : (EMERGENCY_TRACK.notes ?? [440, 523.25, 659.25])
  const stepMs = getStepDurationMs(track)
  const stepSec = stepMs / 1000

  totalDuration.value = track.duration > 0 ? track.duration : 24
  sourceMode.value = isFallback ? 'fallback' : 'synth'
  statusMessage.value = isFallback ? 'FALLBACK -> 8-BIT' : 'PLAYING'
  isPlaying.value = true

  synthStepIndex = Math.floor(currentTime.value / stepSec) % notes.length

  // 立即演奏首音，避免点击播放后出现首拍延迟
  triggerSynthNote(notes[synthStepIndex], stepSec, synthStepIndex)
  synthStepIndex = (synthStepIndex + 1) % notes.length

  synthStepTimer = window.setInterval(() => {
    if (!isPlaying.value) return
    const freq = notes[synthStepIndex]
    triggerSynthNote(freq, stepSec, synthStepIndex)
    synthStepIndex = (synthStepIndex + 1) % notes.length
  }, stepMs)

  progressTimer = window.setInterval(() => {
    if (!isPlaying.value) return
    const nextTime = currentTime.value + 0.1
    if (nextTime >= totalDuration.value) {
      currentTime.value = totalDuration.value
      handleTrackEnded()
    } else {
      currentTime.value = nextTime
    }
  }, 100)

  startVisualizerTick()
}

function startHtmlAudioPlayback(track: TrackItem, url: string): void {
  clearTimers()
  stopActiveOscillators()
  destroyHtmlAudio()

  sourceMode.value = 'audio'
  statusMessage.value = 'LOADING...'
  totalDuration.value = track.duration > 0 ? track.duration : 30

  const audio = new Audio()
  audio.preload = 'metadata'
  audio.volume = volume.value
  audio.src = url
  htmlAudio = audio

  const fallback = (): void => {
    failedUrlIds.value.add(track.id)
    destroyHtmlAudio()
    startSynthPlayback(track, true)
  }

  audio.onloadedmetadata = (): void => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      totalDuration.value = audio.duration
    }
    if (currentTime.value > 0 && currentTime.value < totalDuration.value) {
      audio.currentTime = currentTime.value
    }
  }

  audio.ontimeupdate = (): void => {
    if (htmlAudio === audio && Number.isFinite(audio.currentTime)) {
      currentTime.value = audio.currentTime
    }
  }

  audio.onended = (): void => {
    if (htmlAudio === audio) {
      handleTrackEnded()
    }
  }

  audio.onerror = (): void => {
    if (htmlAudio === audio) {
      fallback()
    }
  }

  isPlaying.value = true
  statusMessage.value = 'PLAYING'
  startVisualizerTick()

  void audio.play().catch(() => {
    if (htmlAudio === audio) {
      fallback()
    }
  })
}

function startPlayback(): void {
  const track = currentTrack.value
  if (currentTime.value >= totalDuration.value) {
    currentTime.value = 0
  }

  const trimmedUrl = track.url?.trim() ?? ''
  if (trimmedUrl && !failedUrlIds.value.has(track.id)) {
    startHtmlAudioPlayback(track, trimmedUrl)
  } else {
    startSynthPlayback(track, Boolean(trimmedUrl))
  }
}

function pausePlayback(): void {
  stopAllPlaybackEngine()
  statusMessage.value = 'PAUSED'
}

function togglePlay(): void {
  if (isPlaying.value) {
    soundEngine.playClick()
    pausePlayback()
  } else {
    startPlayback()
  }
}

function selectTrack(index: number, autoPlay: boolean): void {
  const safeIndex =
    ((index % tracks.value.length) + tracks.value.length) % tracks.value.length
  stopAllPlaybackEngine()
  currentIndex.value = safeIndex
  currentTime.value = 0
  totalDuration.value = tracks.value[safeIndex].duration
  const hasUrl = Boolean(tracks.value[safeIndex].url?.trim())
  sourceMode.value =
    hasUrl && !failedUrlIds.value.has(tracks.value[safeIndex].id) ? 'audio' : 'synth'
  statusMessage.value = autoPlay ? 'PLAYING' : 'READY'

  if (autoPlay) {
    startPlayback()
  }
}

function handlePrev(): void {
  soundEngine.playClick()
  selectTrack(currentIndex.value - 1, isPlaying.value)
}

function handleNext(): void {
  soundEngine.playClick()
  selectTrack(currentIndex.value + 1, isPlaying.value)
}

function handleTrackRowClick(index: number): void {
  soundEngine.playClick()
  if (index === currentIndex.value && isPlaying.value) {
    pausePlayback()
    return
  }
  selectTrack(index, true)
}

function toggleLoop(): void {
  loopEnabled.value = !loopEnabled.value
  soundEngine.playClick()
}

function handleSeekInput(e: Event): void {
  const target = e.target as HTMLInputElement
  const nextSec = Number(target.value)
  if (!Number.isFinite(nextSec)) return
  currentTime.value = Math.min(totalDuration.value, Math.max(0, nextSec))

  if (sourceMode.value === 'audio' && htmlAudio) {
    try {
      htmlAudio.currentTime = currentTime.value
    } catch {
      // 忽略尚未就绪的 seek 异常
    }
  } else if (isPlaying.value) {
    const track = currentTrack.value
    const notes = track.notes && track.notes.length > 0 ? track.notes : EMERGENCY_TRACK.notes ?? [440]
    const stepSec = getStepDurationMs(track) / 1000
    synthStepIndex = Math.floor(currentTime.value / stepSec) % notes.length
  }
}

function handleVolumeInput(e: Event): void {
  const target = e.target as HTMLInputElement
  const nextVol = Number(target.value)
  if (!Number.isFinite(nextVol)) return
  volume.value = Math.min(1, Math.max(0, nextVol))

  if (htmlAudio) {
    htmlAudio.volume = volume.value
  }
  if (musicGain) {
    try {
      musicGain.gain.setValueAtTime(
        volume.value * 0.09,
        musicGain.context.currentTime,
      )
    } catch {
      // 忽略增益设置异常
    }
  }
}

// AGENTS.md 安全红线：窗口最小化时立即停止定时器与音频振荡器
watch(
  () => store.windows.music.isMinimized,
  (minimized) => {
    if (minimized && isPlaying.value) {
      pausePlayback()
    }
  },
)

onUnmounted(() => {
  stopAllPlaybackEngine()
})
</script>

<template>
  <div class="music-app">
    <!-- Winamp / PC-98 液晶信息屏 -->
    <section class="lcd-screen retro-inset" aria-label="播放状态与频谱">
      <div class="lcd-top">
        <span class="lcd-badge" :class="{ fallback: sourceMode === 'fallback' }">
          {{ sourceBadge }}
        </span>
        <span class="lcd-status">{{ statusMessage }}</span>
        <span class="lcd-time">
          {{ formatTime(currentTime) }} / {{ formatTime(totalDuration) }}
        </span>
      </div>

      <!-- 滚动歌名 Marquee -->
      <div class="marquee-window" :title="`${currentTrack.title} - ${currentTrack.artist}`">
        <div class="marquee-track" :class="{ scrolling: isPlaying }">
          <span class="marquee-text">
            {{ String(currentIndex + 1).padStart(2, '0') }}. {{ currentTrack.title }} //
            {{ currentTrack.artist }}
          </span>
          <span v-if="isPlaying" class="marquee-text" aria-hidden="true">
            {{ String(currentIndex + 1).padStart(2, '0') }}. {{ currentTrack.title }} //
            {{ currentTrack.artist }}
          </span>
        </div>
      </div>

      <!-- 像素柱状频谱动画（暂停时归零静止） -->
      <div class="visualizer" aria-hidden="true">
        <div
          v-for="(height, idx) in vizBars"
          :key="idx"
          class="viz-col"
        >
          <div
            class="viz-bar"
            :class="{
              pink: idx % 3 === 1,
              green: idx % 4 === 3,
            }"
            :style="{ height: `${height}%` }"
          />
        </div>
      </div>
    </section>

    <!-- 可拖拽/点击进度条 -->
    <div class="progress-wrap">
      <div class="retro-inset slider-track">
        <div class="slider-fill" :style="{ width: `${progressPercent}%` }" />
        <input
          type="range"
          class="retro-range"
          aria-label="播放进度"
          min="0"
          :max="totalDuration"
          step="0.1"
          :value="currentTime"
          @input="handleSeekInput"
        />
      </div>
    </div>

    <!-- 播放控制与音量区 -->
    <div class="controls-bar">
      <div class="transport-group">
        <button
          type="button"
          class="retro-btn ctrl-btn"
          title="上一首"
          aria-label="上一首"
          @click="handlePrev"
        >
          ⏮
        </button>
        <button
          type="button"
          class="retro-btn ctrl-btn play-btn"
          :class="{ active: isPlaying }"
          :title="isPlaying ? '暂停' : '播放'"
          :aria-label="isPlaying ? '暂停' : '播放'"
          @click="togglePlay"
        >
          {{ isPlaying ? '⏸ 暂停' : '▶ 播放' }}
        </button>
        <button
          type="button"
          class="retro-btn ctrl-btn"
          title="下一首"
          aria-label="下一首"
          @click="handleNext"
        >
          ⏭
        </button>
        <button
          type="button"
          class="retro-btn ctrl-btn loop-btn"
          :class="{ active: loopEnabled }"
          :aria-pressed="loopEnabled"
          :title="loopEnabled ? '列表循环：开' : '列表循环：关'"
          @click="toggleLoop"
        >
          🔁
        </button>
      </div>

      <div class="volume-group">
        <span class="vol-label font-en">VOL</span>
        <div class="retro-inset vol-track">
          <div class="vol-fill" :style="{ width: `${Math.round(volume * 100)}%` }" />
          <input
            type="range"
            class="retro-range"
            aria-label="音量调节"
            min="0"
            max="1"
            step="0.05"
            :value="volume"
            @input="handleVolumeInput"
          />
        </div>
        <span class="vol-num font-en">{{ Math.round(volume * 100) }}%</span>
      </div>
    </div>

    <!-- 紧凑可点击选歌列表 -->
    <section class="playlist-box retro-inset" aria-label="播放列表">
      <ul class="playlist-list">
        <li v-for="(track, idx) in tracks" :key="track.id">
          <button
            type="button"
            class="track-row"
            :class="{ current: idx === currentIndex }"
            @click="handleTrackRowClick(idx)"
          >
            <span class="track-idx font-en">
              {{ idx === currentIndex && isPlaying ? '▶' : String(idx + 1).padStart(2, '0') }}
            </span>
            <span class="track-title">{{ track.title }}</span>
            <span class="track-dur font-en">{{ formatTime(track.duration) }}</span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.music-app {
  display: flex;
  flex-direction: column;
  gap: 9px;
  height: 100%;
  min-height: 0;
}

/* 液晶显示屏 */
.lcd-screen {
  padding: 9px 10px 8px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  background: #0b0816;
}

.lcd-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-family: var(--font-en);
  font-size: 8px;
}

.lcd-badge {
  padding: 2px 5px;
  border: 1px solid var(--accent-cyan);
  color: var(--accent-cyan);
  background: rgba(102, 204, 255, 0.1);
  flex-shrink: 0;
}

.lcd-badge.fallback {
  border-color: var(--accent-pink);
  color: var(--accent-pink);
  background: rgba(255, 85, 170, 0.12);
}

.lcd-status {
  min-width: 0;
  color: var(--accent-pink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lcd-time {
  color: var(--accent-green);
  flex-shrink: 0;
}

/* 跑马灯歌名 */
.marquee-window {
  overflow: hidden;
  white-space: nowrap;
  border-top: 1px dashed #241e40;
  border-bottom: 1px dashed #241e40;
  padding: 4px 0;
}

.marquee-track {
  display: inline-flex;
  min-width: 100%;
}

.marquee-track.scrolling {
  animation: retro-marquee 11s linear infinite;
}

.marquee-text {
  font-family: var(--font-pixel);
  font-size: 12px;
  color: var(--accent-cyan);
  letter-spacing: 0.4px;
  padding-right: 28px;
}

@keyframes retro-marquee {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-50%);
  }
}

/* 像素频谱柱 */
.visualizer {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 36px;
  padding-top: 2px;
}

.viz-col {
  flex: 1;
  height: 100%;
  display: flex;
  align-items: flex-end;
  background: rgba(255, 255, 255, 0.03);
  border-bottom: 1px solid #2b244a;
}

.viz-bar {
  width: 100%;
  height: 0%;
  background: repeating-linear-gradient(
    to top,
    var(--accent-cyan) 0px,
    var(--accent-cyan) 4px,
    #0b0816 4px,
    #0b0816 5px
  );
  transition: height 80ms steps(4, end);
}

.viz-bar.pink {
  background: repeating-linear-gradient(
    to top,
    var(--accent-pink) 0px,
    var(--accent-pink) 4px,
    #0b0816 4px,
    #0b0816 5px
  );
}

.viz-bar.green {
  background: repeating-linear-gradient(
    to top,
    var(--accent-green) 0px,
    var(--accent-green) 4px,
    #0b0816 4px,
    #0b0816 5px
  );
}

/* 进度条与音量滑块 */
.progress-wrap {
  width: 100%;
}

.slider-track,
.vol-track {
  position: relative;
  height: 16px;
  overflow: hidden;
}

.slider-fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: linear-gradient(90deg, var(--title-active-start), var(--accent-cyan));
  pointer-events: none;
}

.vol-fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: linear-gradient(90deg, #662244, var(--accent-pink));
  pointer-events: none;
}

.retro-range {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  cursor: pointer;
}

.retro-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 10px;
  height: 12px;
  background: var(--text-main);
  border-top: 2px solid #fff;
  border-left: 2px solid #fff;
  border-right: 2px solid var(--win-border-dark);
  border-bottom: 2px solid var(--win-border-dark);
  border-radius: 0;
}

.retro-range::-moz-range-thumb {
  width: 10px;
  height: 12px;
  background: var(--text-main);
  border-top: 2px solid #fff;
  border-left: 2px solid #fff;
  border-right: 2px solid var(--win-border-dark);
  border-bottom: 2px solid var(--win-border-dark);
  border-radius: 0;
}

/* 控制栏 */
.controls-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.transport-group {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.ctrl-btn {
  padding: 4px 10px;
  font-size: 12px;
}

.play-btn {
  min-width: 82px;
  color: var(--accent-cyan);
}

.loop-btn.active {
  color: var(--accent-green);
}

.volume-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.vol-label {
  font-size: 8px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.vol-track {
  flex: 1;
  height: 16px;
}

.vol-num {
  width: 34px;
  text-align: right;
  font-size: 8px;
  color: var(--accent-pink);
  flex-shrink: 0;
}

/* 选歌列表 */
.playlist-box {
  flex: 1;
  min-height: 82px;
  padding: 5px;
  overflow-y: auto;
}

.playlist-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.track-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 7px;
  background: #171327;
  border: 1px solid #282242;
  color: var(--text-main);
  font-family: var(--font-pixel);
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}

.track-row:hover {
  background: #231d3d;
  border-color: var(--win-border-light);
}

.track-row.current {
  background: rgba(0, 68, 136, 0.45);
  border-color: var(--accent-cyan);
  color: var(--accent-cyan);
}

.track-idx {
  width: 18px;
  font-size: 9px;
  color: var(--accent-pink);
  flex-shrink: 0;
}

.track-row.current .track-idx {
  color: var(--accent-green);
}

.track-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track-dur {
  font-size: 8px;
  color: var(--text-muted);
  flex-shrink: 0;
}
</style>
