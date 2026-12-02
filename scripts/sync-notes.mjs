#!/usr/bin/env node
/**
 * 本地 Obsidian 白名单笔记同步脚本
 * 用法：
 *   npm run sync-notes
 *   npm run sync-notes -- "C:\path\to\Obsidian Vault"
 *   npm run sync-notes -- --dry-run
 *
 * 隐私双重保险：
 *   1. 硬编码永久黑名单（账号/、.obsidian/、.trash/、.git/ 等）绝不进入扫描
 *   2. 严格白名单机制：仅同步 YAML frontmatter 明确声明 publish: true 的 .md 文件
 */

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const PROJECT_ROOT = path.resolve(__dirname, '..')

const OUT_NOTES_FILE = path.join(
  PROJECT_ROOT,
  'src',
  'data',
  'notes',
  'generatedNotes.ts',
)
const OUT_IMAGES_DIR = path.join(PROJECT_ROOT, 'public', 'assets', 'notes')

// 永久黑名单目录（双重保险：即使在目录里手滑勾了 publish: true 也绝对跳过）
const PERMANENT_BLOCKED_DIRS = new Set([
  '账号',
  '.obsidian',
  '.trash',
  '.git',
  '.smart-env',
  '.stfolder',
  'node_modules',
  'templates',
])

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp'])
const MAX_IMAGE_WIDTH = 1200

/** 读取本地 .env / .env.local 中的键值对（不覆盖已有 process.env） */
function loadLocalEnv() {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.join(PROJECT_ROOT, filename)
    if (!fs.existsSync(filePath)) continue
    const raw = fs.readFileSync(filePath, 'utf8')
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx <= 0) continue
      const key = trimmed.slice(0, eqIdx).trim()
      let val = trimmed.slice(eqIdx + 1).trim()
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1)
      }
      if (!process.env[key] && val) {
        process.env[key] = val
      }
    }
  }
}

/** 解析命令行参数 */
function parseCliArgs(argv) {
  let dryRun = false
  let cliSource = ''
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--dry-run') {
      dryRun = true
    } else if (arg === '--source' && argv[i + 1]) {
      cliSource = argv[i + 1]
      i += 1
    } else if (!arg.startsWith('-') && !cliSource) {
      cliSource = arg
    }
  }
  return { dryRun, cliSource }
}

function isBlockedDirName(name) {
  const trimmed = name.trim()
  const lower = trimmed.toLowerCase()
  return (
    trimmed.includes('账号') ||
    PERMANENT_BLOCKED_DIRS.has(trimmed) ||
    PERMANENT_BLOCKED_DIRS.has(lower)
  )
}

/** 轻量 YAML frontmatter 解析器（零外部依赖，支持布尔、字符串与数组） */
function parseFrontmatter(rawText) {
  const match = rawText.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  if (!match) {
    return { data: {}, body: rawText }
  }

  const fmBlock = match[1]
  const body = rawText.slice(match[0].length)
  const data = {}
  const lines = fmBlock.split(/\r?\n/)

  let currentListKey = null
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith('#')) continue

    const listMatch = line.match(/^\s+-\s+(.*)$/)
    if (listMatch && currentListKey) {
      const val = stripQuotes(listMatch[1].trim())
      if (val) {
        if (!Array.isArray(data[currentListKey])) {
          data[currentListKey] = []
        }
        data[currentListKey].push(val)
      }
      continue
    }

    currentListKey = null
    const kvMatch = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/)
    if (!kvMatch) continue

    const key = kvMatch[1].trim()
    const rawVal = kvMatch[2].trim()

    if (rawVal === '') {
      data[key] = []
      currentListKey = key
      continue
    }

    if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      const inner = rawVal.slice(1, -1).trim()
      data[key] = inner
        ? inner
            .split(',')
            .map((item) => stripQuotes(item.trim()))
            .filter(Boolean)
        : []
      continue
    }

    const lower = rawVal.toLowerCase()
    if (lower === 'true') {
      data[key] = true
    } else if (lower === 'false') {
      data[key] = false
    } else {
      data[key] = stripQuotes(rawVal)
    }
  }

  return { data, body }
}

function stripQuotes(str) {
  if (
    (str.startsWith('"') && str.endsWith('"')) ||
    (str.startsWith("'") && str.endsWith("'"))
  ) {
    return str.slice(1, -1).trim()
  }
  return str
}

function formatDateYmd(date) {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function normalizeDate(rawValue, fallbackDate) {
  if (typeof rawValue === 'string' && rawValue.trim()) {
    const m = rawValue.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
    if (m) {
      return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
    }
  }
  return formatDateYmd(fallbackDate)
}

function isEmptyStubBody(body) {
  const cleaned = body
    .replace(/^#\s+.*$/gm, '')
    .replace(/\s+/g, '')
    .trim()
  if (!cleaned) return true
  if (
    cleaned === '（幕布中为空文档，仅标题）' ||
    cleaned === '(幕布中为空文档，仅标题)'
  ) {
    return true
  }
  return false
}

/** 推导默认分类（自动略过顶层容器名“幕布备份”，取真实主题文件夹名） */
function deriveCategory(relPath, fmCategory) {
  if (typeof fmCategory === 'string' && fmCategory.trim()) {
    return fmCategory.trim()
  }
  const parts = relPath.split(path.sep)
  const dirParts = parts.slice(0, -1)
  const meaningful = dirParts.filter((p) => p && p !== '幕布备份')
  if (meaningful.length > 0) {
    return meaningful[0]
  }
  return '随笔'
}

/** 生成稳定且对 URL 友好的唯一 slug */
function makeSlug(relPath, title, usedSlugs) {
  const baseName = path.basename(relPath, '.md')
  const rawBase = (baseName || title)
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[/?#%\\:*|"<>]+/g, '')
  let slug = rawBase || 'note'
  if (usedSlugs.has(slug)) {
    const hash = crypto
      .createHash('sha256')
      .update(relPath)
      .digest('hex')
      .slice(0, 6)
    slug = `${slug}-${hash}`
  }
  usedSlugs.add(slug)
  return slug
}

/** 提取纯文本摘要（剥离 Markdown 标记与图片语法） */
function extractSummary(body) {
  const lines = body.split(/\r?\n/)
  const chunks = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (/^#{1,6}\s/.test(trimmed)) continue
    if (/^```/.test(trimmed)) break
    if (/^!\[/.test(trimmed)) continue
    const plain = trimmed
      .replace(/^[-*+]\s+/, '')
      .replace(/^\d+\.\s+/, '')
      .replace(/^>\s*/, '')
      .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[`*_~]/g, '')
      .trim()
    if (plain) {
      chunks.push(plain)
      if (chunks.join(' ').length >= 88) break
    }
  }
  const joined = chunks.join(' ')
  return joined.length > 90 ? `${joined.slice(0, 88)}…` : joined
}

/** 统计正文有效字数（不含 Markdown 语法符号与空白） */
function countWords(body) {
  const plain = body
    .replace(/```[\s\S]*?```/g, '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*`~_\-\s]/g, '')
  return plain.length
}

/** 扫描整个 Vault（跳过黑名单目录），同时收集 .md 文件与可解析图片索引 */
function scanVault(vaultRoot) {
  const mdFiles = []
  const imageIndex = new Map() // filename.toLowerCase() -> fullPath[]
  let blockedDirHits = 0

  function walk(currentDir) {
    let entries
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name)
      if (entry.isDirectory()) {
        if (isBlockedDirName(entry.name)) {
          blockedDirHits += 1
          continue
        }
        walk(fullPath)
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase()
        if (ext === '.md') {
          mdFiles.push(fullPath)
        } else if (IMAGE_EXTENSIONS.has(ext)) {
          const key = entry.name.toLowerCase()
          if (!imageIndex.has(key)) {
            imageIndex.set(key, [])
          }
          imageIndex.get(key).push(fullPath)
        }
      }
    }
  }

  walk(vaultRoot)
  mdFiles.sort((a, b) => a.localeCompare(b, 'zh-CN'))
  return { mdFiles, imageIndex, blockedDirHits }
}

/** 检测本地是否可用 Python + Pillow */
function detectPythonPillow() {
  for (const cmd of ['python', 'python3']) {
    const res = spawnSync(cmd, ['-I', '-c', 'import PIL'], {
      stdio: 'ignore',
      windowsHide: true,
    })
    if (res.status === 0) {
      return cmd
    }
  }
  return null
}

/** 拷贝并按需压缩单张配图；若无 Python/Pillow 或压缩失败则优雅降级为直接拷贝 */
function copyOrCompressImage(srcPath, destPath, pythonCmd, fallbackState) {
  if (!pythonCmd) {
    if (!fallbackState.warnedNoPillow) {
      console.log(
        '[提示] 未检测到可用的 Python / Pillow 环境，图片同步已自动降级为直接拷贝原图。',
      )
      fallbackState.warnedNoPillow = true
    }
    fs.copyFileSync(srcPath, destPath)
    return { mode: 'copy' }
  }

  const pyScript = [
    'import sys',
    'from PIL import Image',
    'src, dst, max_w = sys.argv[1], sys.argv[2], int(sys.argv[3])',
    'with Image.open(src) as im:',
    '    w, h = im.size',
    '    if w > max_w:',
    '        new_h = max(1, round(h * (max_w / w)))',
    '        im = im.resize((max_w, new_h), Image.Resampling.LANCZOS)',
    '    ext = dst.lower().rsplit(".", 1)[-1]',
    '    if ext in ("jpg", "jpeg"):',
    '        if im.mode not in ("RGB", "L"):',
    '            im = im.convert("RGB")',
    '        im.save(dst, "JPEG", quality=85, optimize=True)',
    '    elif ext == "png":',
    '        im.save(dst, "PNG", optimize=True)',
    '    elif ext == "webp":',
    '        im.save(dst, "WEBP", quality=85)',
    '    else:',
    '        im.save(dst)',
  ].join('\n')

  const res = spawnSync(
    pythonCmd,
    ['-I', '-c', pyScript, srcPath, destPath, String(MAX_IMAGE_WIDTH)],
    { stdio: 'pipe', windowsHide: true },
  )

  if (res.status === 0 && fs.existsSync(destPath)) {
    return { mode: 'compressed' }
  }

  // 单图压缩失败时自动降级直接拷贝
  console.log(
    `[提示] 图片压缩失败（${path.basename(srcPath)}），已自动降级为直接拷贝原图。`,
  )
  fs.copyFileSync(srcPath, destPath)
  return { mode: 'copy' }
}

/** 按 Obsidian 习惯解析图片实际路径（同级 -> attachments -> 向上级 attachments -> 全局安全索引） */
function resolveImagePath(rawRef, mdDir, vaultRoot, imageIndex) {
  const cleaned = rawRef.split('|')[0].trim().replace(/\\/g, '/')
  if (!cleaned) return null

  const candidates = [
    path.resolve(mdDir, cleaned),
    path.resolve(mdDir, 'attachments', cleaned),
    path.resolve(mdDir, 'attachments', path.basename(cleaned)),
  ]

  let cursor = mdDir
  while (cursor.startsWith(vaultRoot)) {
    candidates.push(path.join(cursor, 'attachments', path.basename(cleaned)))
    const parent = path.dirname(cursor)
    if (parent === cursor) break
    cursor = parent
  }

  for (const cand of candidates) {
    // 再次校验路径不包含黑名单目录
    const relFromVault = path.relative(vaultRoot, cand)
    if (relFromVault.startsWith('..')) continue
    const segments = relFromVault.split(path.sep)
    if (segments.some((seg) => isBlockedDirName(seg))) continue
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
      return cand
    }
  }

  const byName = imageIndex.get(path.basename(cleaned).toLowerCase())
  if (byName && byName.length > 0) {
    return byName[0]
  }
  return null
}

/** 生成 ASCII 安全的目标图片文件名，规避不同平台中文 URL 编码问题 */
function makeSafeImageFilename(srcPath, vaultRoot) {
  const rel = path.relative(vaultRoot, srcPath)
  const ext = path.extname(srcPath).toLowerCase() || '.jpg'
  const hash = crypto.createHash('sha256').update(rel).digest('hex').slice(0, 10)
  const asciiStem = path
    .basename(srcPath, ext)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
  return asciiStem ? `${asciiStem}-${hash}${ext}` : `note-img-${hash}${ext}`
}

/** 清洗正文中的 Obsidian 图片双链与相对图片路径，并收集/同步配图 */
function processNoteBody(
  body,
  title,
  mdDir,
  vaultRoot,
  imageIndex,
  usedImages,
  imageStats,
  pythonCmd,
  fallbackState,
  dryRun,
) {
  // 去掉与标题完全重复的首行 # H1，避免阅读器里标题显示两遍
  let processed = body.replace(/^\s+/, '')
  const firstH1 = processed.match(/^#\s+(.+?)\r?\n+/)
  if (firstH1 && firstH1[1].trim() === title.trim()) {
    processed = processed.slice(firstH1[0].length)
  }

  const handleLocalImage = (rawTarget, explicitAlt) => {
    const resolved = resolveImagePath(rawTarget, mdDir, vaultRoot, imageIndex)
    const fallbackAlt =
      explicitAlt || path.basename(rawTarget.split('|')[0].trim())
    if (!resolved) {
      imageStats.missing += 1
      return `![${fallbackAlt}]()`
    }
    const outFilename = makeSafeImageFilename(resolved, vaultRoot)
    const destPath = path.join(OUT_IMAGES_DIR, outFilename)
    if (!usedImages.has(outFilename)) {
      usedImages.add(outFilename)
      if (!dryRun) {
        fs.mkdirSync(OUT_IMAGES_DIR, { recursive: true })
        const res = copyOrCompressImage(
          resolved,
          destPath,
          pythonCmd,
          fallbackState,
        )
        if (res.mode === 'compressed') {
          imageStats.compressed += 1
        } else {
          imageStats.copied += 1
        }
      } else {
        imageStats.copied += 1
      }
    }
    return `![${fallbackAlt}](/assets/notes/${outFilename})`
  }

  // 1) 转换 Obsidian 双链图片 ![[img.jpg]] 或 ![[img.jpg|说明]]
  processed = processed.replace(/!\[\[([^\]]+)\]\]/g, (_m, inner) => {
    const [target, maybeAlt] = inner.split('|')
    const alt = maybeAlt && !/^\d+(?:x\d+)?$/.test(maybeAlt.trim())
      ? maybeAlt.trim()
      : path.basename(target.trim(), path.extname(target.trim()))
    return handleLocalImage(target, alt)
  })

  // 2) 转换标准相对路径本地图片 ![alt](relative/img.png)（保留外链 http/https）
  processed = processed.replace(
    /!\[([^\]]*)\]\(([^)]+)\)/g,
    (full, alt, url) => {
      const trimmedUrl = url.trim()
      if (
        trimmedUrl.startsWith('http://') ||
        trimmedUrl.startsWith('https://') ||
        trimmedUrl.startsWith('/assets/notes/')
      ) {
        return full
      }
      return handleLocalImage(trimmedUrl, alt.trim())
    },
  )

  return processed.trim()
}

/** 清理 public/assets/notes/ 下已下架的孤立配图 */
function cleanOrphanImages(usedImages, dryRun) {
  if (!fs.existsSync(OUT_IMAGES_DIR)) return 0
  let removed = 0
  for (const entry of fs.readdirSync(OUT_IMAGES_DIR, { withFileTypes: true })) {
    if (!entry.isFile()) continue
    if (entry.name === '.gitkeep') continue
    if (!usedImages.has(entry.name)) {
      if (!dryRun) {
        fs.unlinkSync(path.join(OUT_IMAGES_DIR, entry.name))
      }
      removed += 1
    }
  }
  return removed
}

function main() {
  loadLocalEnv()
  const { dryRun, cliSource } = parseCliArgs(process.argv.slice(2))
  const rawVaultDir = (cliSource || process.env.OBSIDIAN_VAULT_DIR || '').trim()

  if (!rawVaultDir) {
    console.error('[错误] 未找到 Obsidian Vault 目录配置。')
    console.error(
      '请在项目根目录的 .env.local 中设置 OBSIDIAN_VAULT_DIR="你的Vault路径"，或运行：',
    )
    console.error('  npm run sync-notes -- "你的Vault路径"')
    process.exit(1)
  }

  const vaultRoot = path.resolve(rawVaultDir)
  if (!fs.existsSync(vaultRoot) || !fs.statSync(vaultRoot).isDirectory()) {
    console.error(`[错误] 指定目录不存在或不可读取：${vaultRoot}`)
    process.exit(1)
  }

  const pythonCmd = detectPythonPillow()
  const fallbackState = { warnedNoPillow: false }
  const { mdFiles, imageIndex, blockedDirHits } = scanVault(vaultRoot)

  const usedSlugs = new Set()
  const usedImages = new Set()
  const imageStats = { compressed: 0, copied: 0, missing: 0 }
  const notes = []
  let skippedPrivate = 0
  let skippedEmpty = 0

  for (const fullPath of mdFiles) {
    const relPath = path.relative(vaultRoot, fullPath)
    const segments = relPath.split(path.sep)
    if (segments.some((seg) => isBlockedDirName(seg))) {
      skippedPrivate += 1
      continue
    }

    const raw = fs.readFileSync(fullPath, 'utf8')
    const { data, body } = parseFrontmatter(raw)

    // 严格白名单：只有明确 publish: true 才允许导出
    if (data.publish !== true) {
      skippedPrivate += 1
      continue
    }

    if (isEmptyStubBody(body)) {
      skippedEmpty += 1
      continue
    }

    const stat = fs.statSync(fullPath)
    const fallbackTitle = path.basename(fullPath, '.md')
    const firstH1Match = body.match(/^\s*#\s+(.+?)\r?\n/)
    const title =
      (typeof data.title === 'string' && data.title.trim()) ||
      (firstH1Match && firstH1Match[1].trim()) ||
      fallbackTitle

    const category = deriveCategory(relPath, data.category)
    const tags = Array.isArray(data.tags)
      ? data.tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof data.tags === 'string' && data.tags.trim()
        ? [data.tags.trim()]
        : []
    const updatedAt = normalizeDate(data.date ?? data.updated, stat.mtime)

    const cleanedBody = processNoteBody(
      body,
      title,
      path.dirname(fullPath),
      vaultRoot,
      imageIndex,
      usedImages,
      imageStats,
      pythonCmd,
      fallbackState,
      dryRun,
    )

    const summary =
      (typeof data.summary === 'string' && data.summary.trim()) ||
      extractSummary(cleanedBody) ||
      title

    const slug = makeSlug(relPath, title, usedSlugs)
    notes.push({
      slug,
      title,
      category,
      tags,
      updatedAt,
      summary,
      wordCount: countWords(cleanedBody),
      content: cleanedBody,
    })
  }

  // 按更新日期倒序，同日按标题中文排序
  notes.sort((a, b) => {
    const dateDiff = b.updatedAt.localeCompare(a.updatedAt)
    if (dateDiff !== 0) return dateDiff
    return a.title.localeCompare(b.title, 'zh-CN')
  })

  const removedImages = cleanOrphanImages(usedImages, dryRun)
  const syncedAt = formatDateYmd(new Date())

  if (!dryRun) {
    fs.mkdirSync(path.dirname(OUT_NOTES_FILE), { recursive: true })
    const outputTs = [
      "import type { NoteItem } from '@/core/types'",
      '',
      '/**',
      ' * 本文件由 scripts/sync-notes.mjs 自动生成',
      ' * 请勿手动编辑；在 Obsidian 给笔记属性勾选 publish: true 后运行 npm run sync-notes 更新',
      ' */',
      `export const NOTES_SYNC_META = {`,
      `  syncedAt: ${JSON.stringify(syncedAt)},`,
      `  count: ${notes.length},`,
      `} as const`,
      '',
      `export const GENERATED_NOTES: readonly NoteItem[] = ${JSON.stringify(notes, null, 2)}`,
      '',
    ].join('\n')

    fs.writeFileSync(OUT_NOTES_FILE, outputTs, 'utf8')
  }

  console.log('==========================================')
  console.log(
    dryRun
      ? 'RETRO_OS 笔记同步预演完成 (DRY RUN，未写入文件)'
      : 'RETRO_OS 笔记同步完成',
  )
  console.log(`扫描源目录：${vaultRoot}`)
  console.log(`永久黑名单命中跳过目录：${blockedDirHits} 个（已强制隔离 账号/ 等目录）`)
  console.log(`扫描 .md 总数：${mdFiles.length} 篇`)
  console.log(`  - 已同步公开（publish: true）：${notes.length} 篇`)
  console.log(`  - 跳过未公开/私密笔记：${skippedPrivate} 篇`)
  console.log(`  - 跳过空壳文档：${skippedEmpty} 篇`)
  console.log(
    `配图处理：压缩 ${imageStats.compressed} 张 / 原图拷贝 ${imageStats.copied} 张 / 缺失 ${imageStats.missing} 张 / 清理孤立图 ${removedImages} 张`,
  )
  console.log(
    `图片压缩引擎：${pythonCmd ? `${pythonCmd} + Pillow` : '未检测到 Pillow（自动降级原图拷贝）'}`,
  )
  console.log('==========================================')
}

main()
