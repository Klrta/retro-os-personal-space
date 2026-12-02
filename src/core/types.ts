import type { Component } from 'vue'

export type AppId = 'about' | 'projects' | 'music' | 'bbs' | 'game' | 'notes'

export interface AppConfig {
  id: AppId
  title: string
  shortTitle: string
  icon: string
  component: Component
  defaultWidth: number
  defaultHeight: number
  defaultX: number
  defaultY: number
  minWidth?: number
  minHeight?: number
}

export interface WindowInstance {
  id: AppId
  title: string
  shortTitle: string
  icon: string
  isOpen: boolean
  isMinimized: boolean
  zIndex: number
  x: number
  y: number
  width: number
  height: number
}

export interface BbsMessage {
  id: string
  nickname: string
  avatar_id: number
  content: string
  created_at: string
  floor?: number
}

export interface ThemeConfig {
  wallpaperUrl?: string
  mascotUrl?: string
  mascotName: string
  mascotLines: string[]
}

export type StatBarColor = 'cyan' | 'pink' | 'green'

export interface ProfileStat {
  label: string
  value: number
  color: StatBarColor
}

export interface SocialLink {
  id: string
  label: string
  icon: string
  url: string
}

export interface ProfileEasterEgg {
  title: string
  systemName: string
  version: string
  lines: string[]
  confirmText: string
}

export interface ProfileData {
  nickname: string
  level: number
  title: string
  avatarUrl?: string
  avatarFallback: string
  stats: ProfileStat[]
  bioParagraphs: string[]
  statusSignature: string
  socialLinks: SocialLink[]
  easterEgg: ProfileEasterEgg
}

export type ProjectCategory = 'tool' | 'game' | 'web' | 'other'
export type ProjectStatus = '已完成' | '开发中'

export interface ProjectItem {
  id: string
  name: string
  icon: string
  category: ProjectCategory
  status: ProjectStatus
  summary: string
  description: string
  techStack: string[]
  demoUrl?: string
  repoUrl?: string
}

export interface TrackItem {
  id: string
  title: string
  artist: string
  duration: number
  url?: string
  bpm?: number
  notes?: number[]
}

export interface NoteItem {
  slug: string
  title: string
  category: string
  tags: string[]
  updatedAt: string
  summary: string
  wordCount: number
  content: string
}

export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'strike'; text: string }
  | { type: 'code'; text: string }
  | { type: 'link'; text: string; url: string }

export interface MarkdownListItem {
  depth: number
  ordered: boolean
  marker: string
  tokens: InlineToken[]
}

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; tokens: InlineToken[] }
  | { type: 'paragraph'; tokens: InlineToken[] }
  | { type: 'list'; items: MarkdownListItem[] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'quote'; lines: InlineToken[][] }
  | { type: 'image'; alt: string; url: string }
  | { type: 'hr' }
