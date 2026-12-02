interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext
}

class SoundEngine {
  private ctx: AudioContext | null = null
  private muted = false
  private unlocked = false

  constructor() {
    this.bindAutoUnlock()
  }

  private bindAutoUnlock(): void {
    if (typeof window === 'undefined') return
    const removeListeners = (): void => {
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('click', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
    const unlock = (): void => {
      this.unlocked = true
      const ctx = this.ensureContext()
      if (!ctx) {
        removeListeners()
        return
      }
      if (ctx.state === 'running') {
        removeListeners()
        return
      }
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            if (ctx.state === 'running') {
              removeListeners()
            }
          })
          .catch(() => {
            // 静默忽略浏览器自动播放策略限制，保留监听等待下一次有效手势
          })
      }
    }
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('click', unlock, true)
    window.addEventListener('keydown', unlock, true)
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtxCtor =
        window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext
      if (!AudioCtxCtor) return null
      try {
        this.ctx = new AudioCtxCtor()
      } catch {
        return null
      }
    }
    return this.ctx
  }

  public getContext(): AudioContext | null {
    const ctx = this.ensureContext()
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {})
    }
    return ctx
  }

  public setMuted(muted: boolean): void {
    this.muted = muted
  }

  public isMuted(): boolean {
    return this.muted
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.05,
    delay = 0,
  ): void {
    if (this.muted || !this.unlocked) return
    const ctx = this.ensureContext()
    if (!ctx) return

    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {})
      }

      const startTime = ctx.currentTime + delay
      const stopTime = startTime + duration

      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = type
      osc.frequency.setValueAtTime(freq, startTime)

      gain.gain.setValueAtTime(volume, startTime)
      gain.gain.exponentialRampToValueAtTime(0.001, stopTime)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.onended = (): void => {
        osc.disconnect()
        gain.disconnect()
      }

      osc.start(startTime)
      osc.stop(stopTime)
    } catch {
      // 零报错降级：音频异常不中断页面交互
    }
  }

  /** 短促清脆的 8-bit 按键点击音 */
  public playClick(): void {
    this.unlocked = true
    this.playTone(560, 0.045, 'square', 0.045)
  }

  /** 上扬双音：打开 / 恢复窗口 */
  public playOpen(): void {
    this.unlocked = true
    this.playTone(520, 0.055, 'square', 0.045, 0)
    this.playTone(880, 0.075, 'square', 0.045, 0.045)
  }

  /** 下沉双音：关闭 / 最小化窗口 */
  public playClose(): void {
    this.unlocked = true
    this.playTone(420, 0.055, 'square', 0.045, 0)
    this.playTone(260, 0.075, 'square', 0.045, 0.045)
  }

  /** 低沉复古错误 / 拦截提示音 */
  public playError(): void {
    this.unlocked = true
    this.playTone(190, 0.09, 'sawtooth', 0.055, 0)
    this.playTone(140, 0.13, 'sawtooth', 0.055, 0.095)
  }

  /** 游戏得分 / 吃到食物 8-bit 清脆双音 */
  public playEat(): void {
    this.unlocked = true
    this.playTone(659.25, 0.055, 'square', 0.05, 0)
    this.playTone(987.77, 0.085, 'square', 0.05, 0.05)
  }

  /** 游戏结束 8-bit 下行街机音效 */
  public playGameOver(): void {
    this.unlocked = true
    this.playTone(440, 0.1, 'sawtooth', 0.055, 0)
    this.playTone(392, 0.1, 'sawtooth', 0.055, 0.1)
    this.playTone(329.63, 0.12, 'sawtooth', 0.055, 0.2)
    this.playTone(220, 0.24, 'sawtooth', 0.055, 0.32)
  }
}

export const soundEngine = new SoundEngine()
