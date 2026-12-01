<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { soundEngine } from '@/core/soundEngine'
import { useWindowStore } from '@/core/windowStore'

type GameStatus = 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER'

interface Point {
  x: number
  y: number
}

const GRID_SIZE = 20
const CELL_SIZE = 14
const CANVAS_PX = GRID_SIZE * CELL_SIZE
const BEST_SCORE_KEY = 'retro_os_snake_best_score'

const DIR_UP: Point = { x: 0, y: -1 }
const DIR_DOWN: Point = { x: 0, y: 1 }
const DIR_LEFT: Point = { x: -1, y: 0 }
const DIR_RIGHT: Point = { x: 1, y: 0 }

const store = useWindowStore()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const status = ref<GameStatus>('IDLE')
const score = ref<number>(0)
const bestScore = ref<number>(loadBestScore())
const isNewBest = ref<boolean>(false)
const isVictory = ref<boolean>(false)

let snake: Point[] = []
let food: Point = { x: 14, y: 10 }
let currentDir: Point = DIR_RIGHT
let directionQueue: Point[] = []
let gameTimer: number | null = null
let keyListenerBound = false

const isWindowActive = computed<boolean>(
  () =>
    store.windows.game.isOpen &&
    !store.windows.game.isMinimized &&
    store.activeWindowId === 'game',
)

const statusLabel = computed<string>(() => {
  if (status.value === 'PLAYING') return 'RUN'
  if (status.value === 'PAUSED') return 'PAUSE'
  if (status.value === 'GAME_OVER') return isVictory.value ? 'CLEAR' : 'OVER'
  return 'READY'
})

function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY)
    if (!raw) return 0
    const parsed = Number.parseInt(raw, 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
  }
}

function saveBestScore(value: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(value))
  } catch {
    // 隐私模式禁用 localStorage 时静默降级
  }
}

function getTickMs(): number {
  return Math.max(85, 145 - Math.floor(score.value / 30) * 7)
}

function stopGameLoop(): void {
  if (gameTimer !== null) {
    window.clearTimeout(gameTimer)
    gameTimer = null
  }
}

function spawnFood(): boolean {
  const occupied = new Set<string>(snake.map((seg) => `${seg.x},${seg.y}`))
  const emptyCells: Point[] = []
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (!occupied.has(`${x},${y}`)) {
        emptyCells.push({ x, y })
      }
    }
  }
  if (emptyCells.length === 0) {
    return false
  }
  food = emptyCells[Math.floor(Math.random() * emptyCells.length)]
  return true
}

function resetBoardState(): void {
  snake = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ]
  currentDir = DIR_RIGHT
  directionQueue = []
  score.value = 0
  isNewBest.value = false
  isVictory.value = false
  spawnFood()
  drawCanvas()
}

function drawCanvas(): void {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // 背景底色
  ctx.fillStyle = '#110e1c'
  ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX)

  // 像素暗网格线
  ctx.strokeStyle = '#1d1833'
  ctx.lineWidth = 1
  for (let i = 1; i < GRID_SIZE; i += 1) {
    const pos = i * CELL_SIZE + 0.5
    ctx.beginPath()
    ctx.moveTo(pos, 0)
    ctx.lineTo(pos, CANVAS_PX)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(0, pos)
    ctx.lineTo(CANVAS_PX, pos)
    ctx.stroke()
  }

  // 食物（霓虹洋红 #ff55aa + 高亮像素核）
  const fx = food.x * CELL_SIZE
  const fy = food.y * CELL_SIZE
  ctx.fillStyle = '#ff55aa'
  ctx.fillRect(fx + 2, fy + 2, CELL_SIZE - 4, CELL_SIZE - 4)
  ctx.fillStyle = '#ffd1ea'
  ctx.fillRect(fx + 4, fy + 4, 4, 4)

  // 蛇身（从尾到头绘制，交替霓虹青 #66ccff / 荧光绿 #55ffaa）
  for (let i = snake.length - 1; i >= 0; i -= 1) {
    const seg = snake[i]
    const px = seg.x * CELL_SIZE
    const py = seg.y * CELL_SIZE

    if (i === 0) {
      ctx.fillStyle = '#55ffaa'
      ctx.fillRect(px + 1, py + 1, CELL_SIZE - 2, CELL_SIZE - 2)
      // 朝向像素眼
      ctx.fillStyle = '#0a0814'
      if (currentDir.x === 1) {
        ctx.fillRect(px + CELL_SIZE - 4, py + 3, 2, 2)
        ctx.fillRect(px + CELL_SIZE - 4, py + CELL_SIZE - 5, 2, 2)
      } else if (currentDir.x === -1) {
        ctx.fillRect(px + 2, py + 3, 2, 2)
        ctx.fillRect(px + 2, py + CELL_SIZE - 5, 2, 2)
      } else if (currentDir.y === -1) {
        ctx.fillRect(px + 3, py + 2, 2, 2)
        ctx.fillRect(px + CELL_SIZE - 5, py + 2, 2, 2)
      } else {
        ctx.fillRect(px + 3, py + CELL_SIZE - 4, 2, 2)
        ctx.fillRect(px + CELL_SIZE - 5, py + CELL_SIZE - 4, 2, 2)
      }
    } else {
      ctx.fillStyle = i % 2 === 1 ? '#66ccff' : '#3ea8e6'
      ctx.fillRect(px + 1, py + 1, CELL_SIZE - 2, CELL_SIZE - 2)
      ctx.fillStyle = '#0a0814'
      ctx.fillRect(px + 5, py + 5, 2, 2)
    }
  }
}

function finishGame(victory: boolean): void {
  stopGameLoop()
  status.value = 'GAME_OVER'
  isVictory.value = victory
  if (victory) {
    soundEngine.playOpen()
  } else {
    soundEngine.playGameOver()
  }
}

function stepGame(): void {
  if (status.value !== 'PLAYING') return

  // 单步最多消费 1 个合法转向指令，杜绝单帧连按导致的 180° 自杀
  if (directionQueue.length > 0) {
    const nextDir = directionQueue.shift()
    if (nextDir) {
      currentDir = nextDir
    }
  }

  const head = snake[0]
  const nextHead: Point = {
    x: head.x + currentDir.x,
    y: head.y + currentDir.y,
  }

  // 撞墙检测
  if (
    nextHead.x < 0 ||
    nextHead.x >= GRID_SIZE ||
    nextHead.y < 0 ||
    nextHead.y >= GRID_SIZE
  ) {
    finishGame(false)
    return
  }

  const willEat = nextHead.x === food.x && nextHead.y === food.y
  // 若本步不吃食物，尾巴将会移走，允许头紧贴尾格前进
  const bodyToCheck = willEat ? snake : snake.slice(0, snake.length - 1)
  if (bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y)) {
    finishGame(false)
    return
  }

  snake.unshift(nextHead)

  if (willEat) {
    score.value += 10
    soundEngine.playEat()
    if (score.value > bestScore.value) {
      bestScore.value = score.value
      isNewBest.value = true
      saveBestScore(bestScore.value)
    }
    const spawned = spawnFood()
    drawCanvas()
    if (!spawned) {
      finishGame(true)
      return
    }
  } else {
    snake.pop()
    drawCanvas()
  }

  scheduleNextTick()
}

function scheduleNextTick(): void {
  stopGameLoop()
  if (status.value !== 'PLAYING') return
  gameTimer = window.setTimeout(stepGame, getTickMs())
}

function enqueueDirection(nextDir: Point): void {
  if (status.value !== 'PLAYING') return
  const lastPlanned =
    directionQueue.length > 0
      ? directionQueue[directionQueue.length - 1]
      : currentDir

  // 同向或反向均忽略（防止 180° 撞死）
  if (nextDir.x === lastPlanned.x && nextDir.y === lastPlanned.y) return
  if (nextDir.x === -lastPlanned.x && nextDir.y === -lastPlanned.y) return

  if (directionQueue.length < 2) {
    directionQueue.push(nextDir)
  }
}

function startNewGame(): void {
  soundEngine.playClick()
  resetBoardState()
  status.value = 'PLAYING'
  scheduleNextTick()
}

function pauseGame(): void {
  if (status.value !== 'PLAYING') return
  stopGameLoop()
  status.value = 'PAUSED'
}

function resumeGame(): void {
  if (status.value !== 'PAUSED') return
  soundEngine.playClick()
  status.value = 'PLAYING'
  scheduleNextTick()
}

function toggleStartOrPause(): void {
  if (status.value === 'IDLE' || status.value === 'GAME_OVER') {
    startNewGame()
  } else if (status.value === 'PLAYING') {
    soundEngine.playClick()
    pauseGame()
  } else {
    resumeGame()
  }
}

function handleDpad(dir: Point): void {
  store.focusWindow('game')
  if (status.value === 'PLAYING') {
    enqueueDirection(dir)
  }
}

function handleKeyDown(e: KeyboardEvent): void {
  // 聚焦隔离：仅在 game 窗口激活置顶且未最小化时响应键盘
  if (!isWindowActive.value) return

  const target = e.target as HTMLElement | null
  if (
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable)
  ) {
    return
  }

  switch (e.key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      e.preventDefault()
      enqueueDirection(DIR_UP)
      break
    case 'ArrowDown':
    case 's':
    case 'S':
      e.preventDefault()
      enqueueDirection(DIR_DOWN)
      break
    case 'ArrowLeft':
    case 'a':
    case 'A':
      e.preventDefault()
      enqueueDirection(DIR_LEFT)
      break
    case 'ArrowRight':
    case 'd':
    case 'D':
      e.preventDefault()
      enqueueDirection(DIR_RIGHT)
      break
    case ' ':
    case 'Enter':
      e.preventDefault()
      toggleStartOrPause()
      break
    default:
      break
  }
}

function bindKeyListener(): void {
  if (keyListenerBound) return
  window.addEventListener('keydown', handleKeyDown)
  keyListenerBound = true
}

function unbindKeyListener(): void {
  if (!keyListenerBound) return
  window.removeEventListener('keydown', handleKeyDown)
  keyListenerBound = false
}

// AGENTS.md 安全红线：窗口最小化时自动暂停并清理定时器与 keydown 监听
watch(
  () => store.windows.game.isMinimized,
  (minimized) => {
    if (minimized) {
      pauseGame()
      stopGameLoop()
      unbindKeyListener()
    } else {
      bindKeyListener()
      drawCanvas()
    }
  },
)

onMounted(() => {
  resetBoardState()
  if (!store.windows.game.isMinimized) {
    bindKeyListener()
  }
})

onUnmounted(() => {
  stopGameLoop()
  unbindKeyListener()
})
</script>

<template>
  <div class="game-app">
    <!-- 顶部计分与状态 HUD -->
    <header class="game-hud">
      <div class="hud-box retro-inset">
        <span class="hud-label font-en">SCORE</span>
        <span class="hud-val cyan font-en">{{ String(score).padStart(4, '0') }}</span>
      </div>
      <div class="hud-box retro-inset">
        <span class="hud-label font-en">BEST</span>
        <span class="hud-val green font-en">{{ String(bestScore).padStart(4, '0') }}</span>
      </div>
      <div class="hud-status retro-inset font-en" :class="status.toLowerCase()">
        {{ statusLabel }}
      </div>
    </header>

    <!-- 霓虹像素游戏棋盘 -->
    <div class="stage-wrap">
      <div class="canvas-frame retro-inset">
        <canvas
          ref="canvasRef"
          :width="CANVAS_PX"
          :height="CANVAS_PX"
          class="snake-canvas pixelated"
        />

        <!-- 开始界面 -->
        <div v-if="status === 'IDLE'" class="stage-overlay">
          <div class="overlay-title font-en">NEON SNAKE</div>
          <p class="overlay-hint">WASD / 方向键 或 下方虚拟十字键</p>
          <button type="button" class="retro-btn overlay-btn" @click="startNewGame">
            ▶ PRESS START
          </button>
        </div>

        <!-- 暂停界面 -->
        <div v-else-if="status === 'PAUSED'" class="stage-overlay">
          <div class="overlay-title font-en">PAUSED</div>
          <div class="overlay-actions">
            <button type="button" class="retro-btn overlay-btn" @click="resumeGame">
              ▶ 继续游戏
            </button>
            <button type="button" class="retro-btn" @click="startNewGame">
              ↻ 重新开始
            </button>
          </div>
        </div>

        <!-- 结算界面 -->
        <div v-else-if="status === 'GAME_OVER'" class="stage-overlay">
          <div
            class="overlay-title font-en"
            :class="isVictory ? 'victory' : 'over'"
          >
            {{ isVictory ? 'STAGE CLEAR!' : 'GAME OVER' }}
          </div>
          <div class="overlay-score font-en">SCORE: {{ score }}</div>
          <div v-if="isNewBest" class="new-best font-en">★ NEW BEST! ★</div>
          <button type="button" class="retro-btn overlay-btn" @click="startNewGame">
            ↻ 再来一局
          </button>
        </div>
      </div>
    </div>

    <!-- 底部虚拟十字方向键与功能按钮 -->
    <footer class="controls-dock">
      <div class="dpad" role="group" aria-label="虚拟十字方向键">
        <button
          type="button"
          class="retro-btn dpad-btn up"
          aria-label="向上"
          @pointerdown.prevent="handleDpad(DIR_UP)"
        >
          ▲
        </button>
        <button
          type="button"
          class="retro-btn dpad-btn left"
          aria-label="向左"
          @pointerdown.prevent="handleDpad(DIR_LEFT)"
        >
          ◀
        </button>
        <div class="dpad-center" aria-hidden="true" />
        <button
          type="button"
          class="retro-btn dpad-btn right"
          aria-label="向右"
          @pointerdown.prevent="handleDpad(DIR_RIGHT)"
        >
          ▶
        </button>
        <button
          type="button"
          class="retro-btn dpad-btn down"
          aria-label="向下"
          @pointerdown.prevent="handleDpad(DIR_DOWN)"
        >
          ▼
        </button>
      </div>

      <div class="side-actions">
        <button
          type="button"
          class="retro-btn side-btn primary"
          @click="toggleStartOrPause"
        >
          {{ status === 'PLAYING' ? '⏸ 暂停' : status === 'PAUSED' ? '▶ 继续' : '▶ 开始' }}
        </button>
        <button
          type="button"
          class="retro-btn side-btn"
          @click="startNewGame"
        >
          ↻ 重开
        </button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.game-app {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  height: 100%;
  min-height: 0;
}

/* 顶部 HUD */
.game-hud {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
}

.hud-box {
  flex: 1;
  padding: 5px 7px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.hud-label {
  font-size: 8px;
  color: var(--text-muted);
}

.hud-val {
  font-size: 10px;
}

.hud-val.cyan {
  color: var(--accent-cyan);
}

.hud-val.green {
  color: var(--accent-green);
}

.hud-status {
  padding: 5px 7px;
  font-size: 8px;
  color: var(--accent-cyan);
  flex-shrink: 0;
}

.hud-status.playing {
  color: var(--accent-green);
}

.hud-status.paused {
  color: var(--accent-cyan);
}

.hud-status.game_over {
  color: var(--accent-pink);
}

/* 游戏棋盘 */
.stage-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.canvas-frame {
  position: relative;
  display: inline-block;
  line-height: 0;
  padding: 2px;
  max-width: 100%;
}

.snake-canvas {
  display: block;
  width: min(280px, 100%);
  height: auto;
  aspect-ratio: 1 / 1;
  image-rendering: pixelated;
}

.stage-overlay {
  position: absolute;
  inset: 2px;
  background: rgba(10, 8, 20, 0.84);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 16px;
  text-align: center;
  line-height: 1.4;
}

.overlay-title {
  font-size: 14px;
  color: var(--accent-green);
  text-shadow: 2px 2px 0 #000;
}

.overlay-title.over {
  color: var(--accent-pink);
}

.overlay-title.victory {
  color: var(--accent-cyan);
}

.overlay-hint {
  margin: 0;
  font-size: 11px;
  color: var(--text-muted);
}

.overlay-score {
  font-size: 11px;
  color: var(--accent-cyan);
}

.new-best {
  font-size: 9px;
  color: var(--accent-green);
}

.overlay-actions {
  display: flex;
  gap: 8px;
}

.overlay-btn {
  color: var(--accent-cyan);
  font-size: 12px;
  padding: 5px 12px;
}

/* 底部虚拟十字方向键与侧键 */
.controls-dock {
  width: 100%;
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 2px;
}

.dpad {
  display: grid;
  grid-template-columns: repeat(3, 34px);
  grid-template-rows: repeat(3, 30px);
  gap: 3px;
}

.dpad-btn {
  padding: 0;
  font-size: 12px;
  touch-action: manipulation;
}

.dpad-btn.up {
  grid-column: 2;
  grid-row: 1;
}

.dpad-btn.left {
  grid-column: 1;
  grid-row: 2;
}

.dpad-center {
  grid-column: 2;
  grid-row: 2;
  background: #171327;
  border: 1px solid var(--win-border-dark);
}

.dpad-btn.right {
  grid-column: 3;
  grid-row: 2;
}

.dpad-btn.down {
  grid-column: 2;
  grid-row: 3;
}

.side-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  max-width: 132px;
}

.side-btn {
  width: 100%;
  padding: 7px 10px;
  font-size: 12px;
}

.side-btn.primary {
  color: var(--accent-green);
}

@media (max-width: 420px) {
  .hud-box {
    padding: 4px 5px;
    gap: 4px;
  }

  .hud-label {
    font-size: 7px;
  }

  .hud-val {
    font-size: 9px;
  }

  .hud-status {
    padding: 4px 5px;
    font-size: 7px;
  }
}
</style>
