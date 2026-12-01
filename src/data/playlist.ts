import type { TrackItem } from '@/core/types'

/**
 * 常用十二平均律音高常量（Hz），0 表示休止符
 */
const N = {
  R: 0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  Eb5: 622.25,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
} as const

/**
 * 像素音乐播放器歌单静态配置
 * - url 留空时默认由内置 Web Audio API 8-bit 合成器演奏
 * - 若填入外部 .mp3 / .ogg 音频直链，优先使用 HTML5 Audio 播放；加载失败自动降级回 8-bit 旋律
 */
export const PLAYLIST_DATA: readonly TrackItem[] = [
  {
    id: 'cyber-night',
    title: '8-BIT_NIGHT.MID - 赛博夜景',
    artist: 'PC-98 SYNTH // YM2608',
    duration: 28,
    url: '',
    bpm: 136,
    notes: [
      // Am 霓虹琶音段
      N.A4, N.C5, N.E5, N.A5, N.G5, N.E5, N.C5, N.E5,
      N.A4, N.C5, N.E5, N.A5, N.B5, N.A5, N.G5, N.E5,
      // Fmaj7 梦幻下行
      N.F4, N.A4, N.C5, N.F5, N.E5, N.C5, N.A4, N.C5,
      N.F4, N.A4, N.C5, N.E5, N.D5, N.C5, N.A4, N.R,
      // G 推升推进
      N.G4, N.B4, N.D5, N.G5, N.F5, N.D5, N.B4, N.D5,
      N.G4, N.B4, N.D5, N.G5, N.A5, N.G5, N.F5, N.D5,
      // Em -> E7 回环收束
      N.E4, N.G4, N.B4, N.E5, N.D5, N.B4, N.G4, N.B4,
      N.E4, N.Ab4, N.B4, N.E5, N.D5, N.B4, N.Ab4, N.R,
    ],
  },
  {
    id: 'pixel-adventure',
    title: 'PIXEL_QUEST.FM - 像素冒险',
    artist: 'CHIPTUNE RPG // 1995',
    duration: 26,
    url: '',
    bpm: 152,
    notes: [
      // 明快 C 大调主旋律
      N.C5, N.E5, N.G5, N.C6, N.B5, N.G5, N.E5, N.G5,
      N.A5, N.G5, N.F5, N.E5, N.D5, N.R, N.G4, N.R,
      N.C5, N.D5, N.E5, N.G5, N.A5, N.G5, N.E5, N.C5,
      N.D5, N.E5, N.F5, N.D5, N.G5, N.R, N.R, N.R,
      // 副歌跳跃节奏
      N.A5, N.R, N.G5, N.E5, N.F5, N.A5, N.G5, N.R,
      N.E5, N.G5, N.C6, N.B5, N.A5, N.G5, N.E5, N.R,
      N.F5, N.E5, N.D5, N.C5, N.D5, N.G5, N.B4, N.D5,
      N.C5, N.E5, N.G5, N.C6, N.C5, N.R, N.R, N.R,
    ],
  },
  {
    id: 'retro-lounge',
    title: 'NEON_LOUNGE.98 - 复古大厅',
    artist: 'MIDNIGHT BBS // FM-LOFI',
    duration: 32,
    url: '',
    bpm: 112,
    notes: [
      // 舒缓 Dm9 -> G13 -> Cmaj7 复古城市夜曲
      N.D5, N.R, N.F5, N.A5, N.G5, N.R, N.F5, N.E5,
      N.D5, N.C5, N.A4, N.R, N.C5, N.R, N.D5, N.R,
      N.G4, N.R, N.B4, N.D5, N.F5, N.R, N.E5, N.D5,
      N.B4, N.A4, N.G4, N.R, N.B4, N.R, N.R, N.R,
      N.C5, N.R, N.E5, N.G5, N.B5, N.R, N.A5, N.G5,
      N.E5, N.D5, N.C5, N.R, N.E5, N.R, N.G5, N.R,
      N.A4, N.R, N.C5, N.E5, N.G5, N.R, N.E5, N.D5,
      N.C5, N.A4, N.G4, N.R, N.A4, N.R, N.R, N.R,
    ],
  },
]
