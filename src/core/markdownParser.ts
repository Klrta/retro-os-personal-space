import type { InlineToken, MarkdownBlock, MarkdownListItem } from './types'

function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim()
  return trimmed.startsWith('https://') || trimmed.startsWith('http://')
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim()
  return (
    trimmed.startsWith('/assets/notes/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  )
}

/**
 * 行内 Markdown 分词（严格零 HTML 注入，所有内容最终通过 Vue {{ }} 纯文本渲染）
 * 支持：`code`、[text](url)、**bold**、~~strike~~、*italic*
 */
export function parseInlineTokens(input: string): InlineToken[] {
  const tokens: InlineToken[] = []
  const pattern =
    /(`[^`]+`|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*\n]+\*)/g

  let lastIndex = 0
  let match: RegExpExecArray | null = pattern.exec(input)

  while (match !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', text: input.slice(lastIndex, match.index) })
    }

    const tokenText = match[0]
    if (tokenText.startsWith('`') && tokenText.endsWith('`')) {
      tokens.push({ type: 'code', text: tokenText.slice(1, -1) })
    } else if (tokenText.startsWith('[') && tokenText.endsWith(')')) {
      const linkMatch = tokenText.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
        tokens.push({
          type: 'link',
          text: linkMatch[1],
          url: linkMatch[2].trim(),
        })
      } else {
        tokens.push({ type: 'text', text: tokenText })
      }
    } else if (tokenText.startsWith('**') && tokenText.endsWith('**')) {
      tokens.push({ type: 'bold', text: tokenText.slice(2, -2) })
    } else if (tokenText.startsWith('~~') && tokenText.endsWith('~~')) {
      tokens.push({ type: 'strike', text: tokenText.slice(2, -2) })
    } else if (tokenText.startsWith('*') && tokenText.endsWith('*')) {
      tokens.push({ type: 'italic', text: tokenText.slice(1, -1) })
    } else {
      tokens.push({ type: 'text', text: tokenText })
    }

    lastIndex = match.index + tokenText.length
    match = pattern.exec(input)
  }

  if (lastIndex < input.length) {
    tokens.push({ type: 'text', text: input.slice(lastIndex) })
  }

  return tokens.length > 0 ? tokens : [{ type: 'text', text: input }]
}

/** 将幕布/Obsidian 列表前导空白折算为层级深度（自动兼容 2 空格、4 空格与 Tab） */
function computeIndentSpaces(leadingWhitespace: string): number {
  let spaces = 0
  for (const ch of leadingWhitespace) {
    spaces += ch === '\t' ? 4 : 1
  }
  return spaces
}

function normalizeListDepths(
  rawItems: { indentSpaces: number; ordered: boolean; marker: string; text: string }[],
): MarkdownListItem[] {
  const nonZeroIndents = rawItems
    .map((item) => item.indentSpaces)
    .filter((n) => n > 0)
  const unit = nonZeroIndents.length > 0 ? Math.min(...nonZeroIndents) : 2
  const safeUnit = unit >= 2 ? unit : 2

  return rawItems.map((item) => ({
    depth: Math.min(6, Math.round(item.indentSpaces / safeUnit)),
    ordered: item.ordered,
    marker: item.marker,
    tokens: parseInlineTokens(item.text),
  }))
}

/**
 * 将 Markdown 正文解析为强类型 AST 块列表（零 v-html 防 XSS）
 */
export function parseMarkdownToBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const blocks: MarkdownBlock[] = []

  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // 1. 围栏代码块
    const fenceMatch = trimmed.match(/^```([A-Za-z0-9_-]*)\s*$/)
    if (fenceMatch) {
      const lang = fenceMatch[1] ?? ''
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length) i += 1
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') })
      continue
    }

    // 2. 分割线
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' })
      i += 1
      continue
    }

    // 3. 标题 H1–H4（H5/H6 归并为 H4）
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
    if (headingMatch) {
      const rawLevel = headingMatch[1].length
      const level = (rawLevel <= 4 ? rawLevel : 4) as 1 | 2 | 3 | 4
      blocks.push({
        type: 'heading',
        level,
        tokens: parseInlineTokens(headingMatch[2].trim()),
      })
      i += 1
      continue
    }

    // 4. 独立图片行 ![alt](url)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]*)\)$/)
    if (imgMatch) {
      const alt = imgMatch[1].trim() || '笔记配图'
      const rawUrl = imgMatch[2].trim()
      blocks.push({
        type: 'image',
        alt,
        url: isSafeImageUrl(rawUrl) ? rawUrl : '',
      })
      i += 1
      continue
    }

    // 5. 引用块
    if (trimmed.startsWith('>')) {
      const quoteLines: InlineToken[][] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const stripped = lines[i].trim().replace(/^>\s?/, '')
        if (stripped) {
          quoteLines.push(parseInlineTokens(stripped))
        }
        i += 1
      }
      if (quoteLines.length > 0) {
        blocks.push({ type: 'quote', lines: quoteLines })
      }
      continue
    }

    // 6. 列表（无序 / 有序，专治幕布多级缩进大纲）
    const listLineRegex = /^(\s*)(?:([-*+])|(\d+\.))\s+(.+)$/
    if (listLineRegex.test(line)) {
      const rawItems: {
        indentSpaces: number
        ordered: boolean
        marker: string
        text: string
      }[] = []
      while (i < lines.length) {
        const m = lines[i].match(listLineRegex)
        if (!m) break
        const indentSpaces = computeIndentSpaces(m[1])
        const ordered = Boolean(m[3])
        const marker = m[3] ?? m[2] ?? '-'
        rawItems.push({
          indentSpaces,
          ordered,
          marker,
          text: m[4].trim(),
        })
        i += 1
      }
      blocks.push({ type: 'list', items: normalizeListDepths(rawItems) })
      continue
    }

    // 7. 普通段落（合并连续非空普通行）
    const paraLines: string[] = []
    while (i < lines.length) {
      const cur = lines[i]
      const curTrim = cur.trim()
      if (
        !curTrim ||
        curTrim.startsWith('```') ||
        /^(?:-{3,}|\*{3,}|_{3,})$/.test(curTrim) ||
        /^#{1,6}\s+/.test(curTrim) ||
        /^!\[([^\]]*)\]\(([^)]*)\)$/.test(curTrim) ||
        curTrim.startsWith('>') ||
        listLineRegex.test(cur)
      ) {
        break
      }
      paraLines.push(curTrim)
      i += 1
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: 'paragraph',
        tokens: parseInlineTokens(paraLines.join(' ')),
      })
    }
  }

  return blocks
}
