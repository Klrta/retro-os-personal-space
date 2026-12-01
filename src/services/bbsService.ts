import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { BbsMessage } from '@/core/types'

export interface PostMessagePayload {
  nickname: string
  avatar_id: number
  content: string
}

export class BbsCooldownError extends Error {
  public readonly remainingSeconds: number

  constructor(remainingSeconds: number) {
    super(`发言冷却中，请等待 ${remainingSeconds} 秒后再试`)
    this.name = 'BbsCooldownError'
    this.remainingSeconds = remainingSeconds
  }
}

export const POST_COOLDOWN_SECONDS = 30
const MOCK_STORAGE_KEY = 'retro_os_bbs_mock'
const COOLDOWN_STORAGE_KEY = 'retro_os_bbs_last_post_at'
const FETCH_LIMIT = 50
const TABLE_NAME = 'bbs_messages'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

let supabaseClient: SupabaseClient | null = null
if (SUPABASE_URL && SUPABASE_ANON_KEY) {
  try {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  } catch {
    supabaseClient = null
  }
}

/** 未配置有效 Supabase 环境变量时自动运行于 localStorage 本地 Mock 模式 */
export const isMockMode: boolean = supabaseClient === null

// 隐私模式下 localStorage 不可用时的内存兜底存储
let memoryMockMessages: BbsMessage[] | null = null
let memoryLastPostAt = 0

function createSeedMessages(): BbsMessage[] {
  const now = Date.now()
  return [
    {
      id: 'mock-seed-001',
      nickname: 'SYSOP',
      avatar_id: 1,
      content: '欢迎来到 90 年代 PC-98 复古 BBS！系统已就绪，请留下你的足迹。',
      created_at: new Date(now - 10 * 60 * 1000).toISOString(),
    },
    {
      id: 'mock-seed-002',
      nickname: '旅人',
      avatar_id: 3,
      content:
        '当前处于本地离线 Mock 模式（未配置 Supabase .env）。你可以直接发帖、切换像素头像并测试 30 秒防刷冷却，留言会自动保存在当前浏览器本地。',
      created_at: new Date(now - 3 * 60 * 1000).toISOString(),
    },
  ]
}

function isValidStoredMessage(item: unknown): item is BbsMessage {
  if (typeof item !== 'object' || item === null) return false
  const record = item as Record<string, unknown>
  return (
    typeof record.id === 'string' &&
    typeof record.nickname === 'string' &&
    typeof record.avatar_id === 'number' &&
    typeof record.content === 'string' &&
    typeof record.created_at === 'string'
  )
}

function readMockMessages(): BbsMessage[] {
  try {
    const raw = window.localStorage.getItem(MOCK_STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(isValidStoredMessage)
        if (valid.length > 0) {
          memoryMockMessages = valid
          return valid
        }
      }
    }
  } catch {
    // 隐私模式或数据损坏时降级使用内存兜底
  }

  if (memoryMockMessages && memoryMockMessages.length > 0) {
    return memoryMockMessages
  }

  const seeded = createSeedMessages()
  writeMockMessages(seeded)
  return seeded
}

function writeMockMessages(messages: BbsMessage[]): void {
  memoryMockMessages = messages
  try {
    window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(messages))
  } catch {
    // 隐私模式禁用 localStorage 时静默保留在内存
  }
}

function generateLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `mock-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
}

function readLastPostTimestamp(): number {
  let stored = 0
  try {
    const raw = window.localStorage.getItem(COOLDOWN_STORAGE_KEY)
    if (raw) {
      const parsed = Number.parseInt(raw, 10)
      if (Number.isFinite(parsed) && parsed > 0) {
        stored = parsed
      }
    }
  } catch {
    // 静默回退内存时间戳
  }
  return Math.max(stored, memoryLastPostAt)
}

function markLastPostTimestamp(ts: number): void {
  memoryLastPostAt = ts
  try {
    window.localStorage.setItem(COOLDOWN_STORAGE_KEY, String(ts))
  } catch {
    // 静默忽略存储异常
  }
}

/** 获取当前前端防刷冷却剩余秒数（0 表示可立即发言） */
export function getCooldownRemaining(): number {
  const lastPostAt = readLastPostTimestamp()
  if (lastPostAt <= 0) return 0
  const elapsedMs = Date.now() - lastPostAt
  const remainingMs = POST_COOLDOWN_SECONDS * 1000 - elapsedMs
  if (remainingMs <= 0) return 0
  return Math.ceil(remainingMs / 1000)
}

function attachFloorNumbers(
  descList: BbsMessage[],
  totalCount: number,
): BbsMessage[] {
  const safeTotal = Math.max(totalCount, descList.length)
  return descList.map((msg, index) => ({
    ...msg,
    floor: Math.max(1, safeTotal - index),
  }))
}

function clampAvatarId(avatarId: number): number {
  const intVal = Math.trunc(avatarId)
  if (!Number.isFinite(intVal) || intVal < 1 || intVal > 8) return 1
  return intVal
}

/**
 * 拉取留言列表（按时间倒序，最多 50 条，并计算每条留言的真实楼层号 #001 起）
 */
export async function fetchMessages(): Promise<BbsMessage[]> {
  if (isMockMode || !supabaseClient) {
    const all = readMockMessages()
    const sortedDesc = [...all].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    )
    const sliced = sortedDesc.slice(0, FETCH_LIMIT)
    return attachFloorNumbers(sliced, sortedDesc.length)
  }

  try {
    const { data, error, count } = await supabaseClient
      .from(TABLE_NAME)
      .select('id, nickname, avatar_id, content, created_at', {
        count: 'exact',
      })
      .order('created_at', { ascending: false })
      .limit(FETCH_LIMIT)

    if (error) {
      throw new Error('无法读取云端留言，请稍后点击刷新重试。')
    }

    const rows: BbsMessage[] = Array.isArray(data)
      ? data.filter(isValidStoredMessage).map((row) => ({
          id: row.id,
          nickname: row.nickname,
          avatar_id: clampAvatarId(row.avatar_id),
          content: row.content,
          created_at: row.created_at,
        }))
      : []

    return attachFloorNumbers(rows, count ?? rows.length)
  } catch (err) {
    if (err instanceof Error && err.message.includes('云端留言')) {
      throw err
    }
    throw new Error('网络连接异常，无法连接至云端 BBS 服务器，请稍后重试。')
  }
}

/**
 * 发布新留言（含字段校验、30 秒前端防刷冷却与 Supabase / Mock 双模式写入）
 */
export async function postMessage(
  payload: PostMessagePayload,
): Promise<BbsMessage> {
  const remaining = getCooldownRemaining()
  if (remaining > 0) {
    throw new BbsCooldownError(remaining)
  }

  const nickname = payload.nickname.trim()
  const content = payload.content.trim()
  const avatarId = clampAvatarId(payload.avatar_id)

  if (nickname.length < 1 || nickname.length > 20) {
    throw new Error('昵称长度需在 1–20 个字符之间')
  }
  if (content.length < 1 || content.length > 300) {
    throw new Error('留言正文长度需在 1–300 个字符之间')
  }

  if (isMockMode || !supabaseClient) {
    const all = readMockMessages()
    const created: BbsMessage = {
      id: generateLocalId(),
      nickname,
      avatar_id: avatarId,
      content,
      created_at: new Date().toISOString(),
      floor: all.length + 1,
    }
    const nextList = [...all, created]
    writeMockMessages(nextList)
    markLastPostTimestamp(Date.now())
    return created
  }

  try {
    const { data, error } = await supabaseClient
      .from(TABLE_NAME)
      .insert({
        nickname,
        avatar_id: avatarId,
        content,
      })
      .select('id, nickname, avatar_id, content, created_at')
      .single()

    if (error || !isValidStoredMessage(data)) {
      throw new Error('留言提交失败，请检查内容格式或网络后重试。')
    }

    markLastPostTimestamp(Date.now())
    return {
      id: data.id,
      nickname: data.nickname,
      avatar_id: clampAvatarId(data.avatar_id),
      content: data.content,
      created_at: data.created_at,
    }
  } catch (err) {
    if (err instanceof BbsCooldownError) {
      throw err
    }
    if (err instanceof Error && err.message.includes('留言提交失败')) {
      throw err
    }
    throw new Error('网络连接异常，留言发送失败，请稍后重试。')
  }
}
