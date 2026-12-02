import { markRaw } from 'vue'
import type { AppConfig, AppId } from './types'
import AboutApp from '@/apps/AboutApp.vue'
import ProjectsApp from '@/apps/ProjectsApp.vue'
import MusicApp from '@/apps/MusicApp.vue'
import BbsApp from '@/apps/BbsApp.vue'
import GameApp from '@/apps/GameApp.vue'
import NotesApp from '@/apps/NotesApp.vue'

export const APP_LIST: readonly AppConfig[] = [
  {
    id: 'about',
    title: '关于我.txt - 记事本',
    shortTitle: '关于我.txt',
    icon: '📄',
    component: markRaw(AboutApp),
    defaultWidth: 468,
    defaultHeight: 452,
    defaultX: 145,
    defaultY: 36,
    minWidth: 300,
    minHeight: 260,
  },
  {
    id: 'projects',
    title: '我的项目 - Explorer',
    shortTitle: '我的项目',
    icon: '📁',
    component: markRaw(ProjectsApp),
    defaultWidth: 580,
    defaultHeight: 440,
    defaultX: 205,
    defaultY: 68,
    minWidth: 320,
    minHeight: 280,
  },
  {
    id: 'music',
    title: 'PC-98 AUDIO PLAYER',
    shortTitle: '像素音乐播放器',
    icon: '🎵',
    component: markRaw(MusicApp),
    defaultWidth: 368,
    defaultHeight: 400,
    defaultX: 310,
    defaultY: 140,
    minWidth: 290,
    minHeight: 320,
  },
  {
    id: 'bbs',
    title: 'BBS 留言板',
    shortTitle: 'BBS 留言板',
    icon: '💬',
    component: markRaw(BbsApp),
    defaultWidth: 540,
    defaultHeight: 510,
    defaultX: 230,
    defaultY: 46,
    minWidth: 320,
    minHeight: 360,
  },
  {
    id: 'game',
    title: 'NEON SNAKE.EXE',
    shortTitle: '小游戏',
    icon: '🕹️',
    component: markRaw(GameApp),
    defaultWidth: 344,
    defaultHeight: 504,
    defaultX: 285,
    defaultY: 48,
    minWidth: 310,
    minHeight: 440,
  },
  {
    id: 'notes',
    title: '我的笔记 - Reader',
    shortTitle: '我的笔记',
    icon: '📓',
    component: markRaw(NotesApp),
    defaultWidth: 680,
    defaultHeight: 490,
    defaultX: 175,
    defaultY: 42,
    minWidth: 320,
    minHeight: 340,
  },
]

export const APP_REGISTRY: Record<AppId, AppConfig> = APP_LIST.reduce(
  (acc, app) => {
    acc[app.id] = app
    return acc
  },
  {} as Record<AppId, AppConfig>,
)
