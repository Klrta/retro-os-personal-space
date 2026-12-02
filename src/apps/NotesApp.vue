<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { parseMarkdownToBlocks } from '@/core/markdownParser'
import { soundEngine } from '@/core/soundEngine'
import { useWindowStore } from '@/core/windowStore'
import type { MarkdownBlock, NoteItem } from '@/core/types'
import { GENERATED_NOTES, NOTES_SYNC_META } from '@/data/notes/generatedNotes'

const store = useWindowStore()
const activeCategory = ref<string>('全部')
const searchQuery = ref<string>('')
const selectedSlug = ref<string | null>(
  store.activeNoteSlug ?? GENERATED_NOTES[0]?.slug ?? null,
)
const mobileView = ref<'list' | 'reader'>(
  store.activeNoteSlug ? 'reader' : 'list',
)
const copyToast = ref<string>('')
const brokenImages = ref<Set<string>>(new Set())
const zoomedImage = ref<{ alt: string; url: string } | null>(null)

let toastTimer: number | null = null

const categories = computed<string[]>(() => {
  const seen = new Set<string>()
  for (const note of GENERATED_NOTES) {
    if (note.category) seen.add(note.category)
  }
  return ['全部', ...Array.from(seen)]
})

const filteredNotes = computed<NoteItem[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return GENERATED_NOTES.filter((note) => {
    if (
      activeCategory.value !== '全部' &&
      note.category !== activeCategory.value
    ) {
      return false
    }
    if (!q) return true
    return (
      note.title.toLowerCase().includes(q) ||
      note.category.toLowerCase().includes(q) ||
      note.summary.toLowerCase().includes(q) ||
      note.tags.some((t) => t.toLowerCase().includes(q)) ||
      note.content.toLowerCase().includes(q)
    )
  })
})

const selectedNote = computed<NoteItem | null>(() => {
  if (!selectedSlug.value) return null
  return (
    filteredNotes.value.find((item) => item.slug === selectedSlug.value) ??
    GENERATED_NOTES.find((item) => item.slug === selectedSlug.value) ??
    null
  )
})

const parsedBlocks = computed<MarkdownBlock[]>(() => {
  if (!selectedNote.value) return []
  return parseMarkdownToBlocks(selectedNote.value.content)
})

// 响应来自 URL Hash (#note=xxx) 或外部触发的笔记直链跳转
watch(
  () => store.activeNoteSlug,
  (slug) => {
    if (!slug) return
    const target = GENERATED_NOTES.find((item) => item.slug === slug)
    if (!target) return
    activeCategory.value = '全部'
    searchQuery.value = ''
    selectedSlug.value = target.slug
    mobileView.value = 'reader'
  },
  { immediate: true },
)

watch(
  filteredNotes,
  (list) => {
    if (list.length === 0) {
      selectedSlug.value = null
      return
    }
    if (!list.some((item) => item.slug === selectedSlug.value)) {
      selectedSlug.value = list[0].slug
    }
  },
  { immediate: true },
)

function selectCategory(cat: string): void {
  if (activeCategory.value === cat) return
  activeCategory.value = cat
  soundEngine.playClick()
}

function selectNote(slug: string): void {
  selectedSlug.value = slug
  store.setActiveNoteSlug(slug)
  if (store.isMobile) {
    mobileView.value = 'reader'
  }
  soundEngine.playClick()
}

function backToList(): void {
  mobileView.value = 'list'
  soundEngine.playClick()
}

function clearSearch(): void {
  searchQuery.value = ''
  soundEngine.playClick()
}

function showCopyToast(msg: string): void {
  copyToast.value = msg
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer)
  }
  toastTimer = window.setTimeout(() => {
    copyToast.value = ''
    toastTimer = null
  }, 2400)
}

async function copyShareLink(): Promise<void> {
  const note = selectedNote.value
  if (!note) return
  soundEngine.playClick()
  const url = `${window.location.origin}${window.location.pathname}#note=${encodeURIComponent(note.slug)}`
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url)
      showCopyToast('已复制文章直链！')
      return
    }
  } catch {
    // 剪贴板权限受限时更新地址栏 Hash 供用户手动复制
  }
  window.location.hash = `note=${encodeURIComponent(note.slug)}`
  showCopyToast('已写入地址栏，可直接复制')
}

function markImageBroken(url: string): void {
  const next = new Set(brokenImages.value)
  next.add(url)
  brokenImages.value = next
}

function openZoom(alt: string, url: string): void {
  if (!url || brokenImages.value.has(url)) return
  soundEngine.playClick()
  zoomedImage.value = { alt, url }
}

function closeZoom(): void {
  soundEngine.playClose()
  zoomedImage.value = null
}

onUnmounted(() => {
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer)
    toastTimer = null
  }
})
</script>

<template>
  <div class="notes-app" :class="{ mobile: store.isMobile }">
    <!-- 尚无公开笔记时的复古引导空态 -->
    <section
      v-if="GENERATED_NOTES.length === 0"
      class="empty-guide retro-inset"
      aria-label="尚未同步公开笔记"
    >
      <div class="font-en guide-title">DIGITAL GARDEN // 0 NOTES</div>
      <p class="guide-lead">
        当前还没有勾选公开发布的笔记（为保护隐私，采用严格白名单制，默认全部不公开）。
      </p>
      <div class="guide-steps">
        <p><span class="step-num">[1]</span> 在 Obsidian 打开任意想分享的笔记，顶栏「文档属性」添加 <code>publish: true</code></p>
        <p><span class="step-num">[2]</span> 在本项目终端运行 <code>npm run sync-notes</code>（<code>账号/</code> 目录已永久屏蔽）</p>
        <p><span class="step-num">[3]</span> 运行 <code>git commit &amp; push</code>，网站会自动展示你的笔记与配图</p>
      </div>
    </section>

    <!-- 正常浏览模式 -->
    <template v-else>
      <!-- 顶部筛选与搜索栏 -->
      <header class="notes-toolbar">
        <div class="cat-tabs" role="tablist" aria-label="笔记分类筛选">
          <button
            v-for="cat in categories"
            :key="cat"
            type="button"
            role="tab"
            class="retro-btn cat-btn"
            :class="{ active: activeCategory === cat }"
            :aria-selected="activeCategory === cat"
            @click="selectCategory(cat)"
          >
            {{ cat }}
          </button>
        </div>

        <div class="search-wrap">
          <input
            v-model="searchQuery"
            type="text"
            class="retro-input search-input"
            placeholder="搜索标题 / 正文..."
            aria-label="搜索笔记"
          />
          <button
            v-if="searchQuery"
            type="button"
            class="retro-btn clear-btn"
            title="清空搜索"
            aria-label="清空搜索"
            @click="clearSearch"
          >
            X
          </button>
          <span class="count-chip retro-inset font-en">
            {{ filteredNotes.length }}/{{ GENERATED_NOTES.length }}
          </span>
        </div>
      </header>

      <!-- 主内容区：桌面端双栏 / 移动端目录与正文切换 -->
      <div class="notes-body">
        <!-- 左侧目录清单 -->
        <aside
          v-show="!store.isMobile || mobileView === 'list'"
          class="note-list-pane retro-inset"
          aria-label="笔记目录"
        >
          <div v-if="filteredNotes.length === 0" class="no-match">
            <div class="font-en empty-code">NO MATCH</div>
            <p>没有匹配的公开笔记</p>
          </div>

          <ul v-else class="note-list">
            <li v-for="note in filteredNotes" :key="note.slug">
              <button
                type="button"
                class="note-card"
                :class="{ selected: selectedNote?.slug === note.slug }"
                @click="selectNote(note.slug)"
              >
                <div class="note-card-top">
                  <span class="note-card-title">{{ note.title }}</span>
                </div>
                <div class="note-card-meta">
                  <span class="cat-pill">{{ note.category }}</span>
                  <span class="note-date">{{ note.updatedAt }}</span>
                </div>
                <p class="note-card-summary">{{ note.summary }}</p>
              </button>
            </li>
          </ul>

          <div v-if="NOTES_SYNC_META.syncedAt" class="sync-foot">
            SYNC: {{ NOTES_SYNC_META.syncedAt }}
          </div>
        </aside>

        <!-- 右侧安全纯文本阅读器（严禁 v-html） -->
        <article
          v-show="!store.isMobile || mobileView === 'reader'"
          class="reader-pane retro-inset"
          aria-label="笔记正文阅读区"
        >
          <template v-if="selectedNote">
            <div class="reader-head">
              <div class="reader-head-top">
                <button
                  v-if="store.isMobile"
                  type="button"
                  class="retro-btn back-btn"
                  @click="backToList"
                >
                  ← 返回目录
                </button>
                <button
                  type="button"
                  class="retro-btn share-btn"
                  @click="copyShareLink"
                >
                  🔗 复制链接
                </button>
                <span v-if="copyToast" class="copy-toast">{{ copyToast }}</span>
              </div>

              <h1 class="reader-title">{{ selectedNote.title }}</h1>

              <div class="reader-meta">
                <span class="cat-pill">{{ selectedNote.category }}</span>
                <span>更新于 {{ selectedNote.updatedAt }}</span>
                <span>约 {{ selectedNote.wordCount }} 字</span>
                <span
                  v-for="tag in selectedNote.tags"
                  :key="tag"
                  class="tag-chip"
                >
                  #{{ tag }}
                </span>
              </div>
            </div>

            <!-- AST 结构化内容渲染（100% {{ }} 纯文本插值） -->
            <div class="md-content">
              <template v-for="(block, bIdx) in parsedBlocks" :key="bIdx">
                <component
                  :is="`h${block.level}`"
                  v-if="block.type === 'heading'"
                  class="md-heading"
                  :class="`h${block.level}`"
                >
                  <template v-for="(tok, tIdx) in block.tokens" :key="tIdx">
                    <strong v-if="tok.type === 'bold'" class="md-bold">{{ tok.text }}</strong>
                    <em v-else-if="tok.type === 'italic'" class="md-italic">{{ tok.text }}</em>
                    <del v-else-if="tok.type === 'strike'" class="md-strike">{{ tok.text }}</del>
                    <code v-else-if="tok.type === 'code'" class="md-inline-code">{{ tok.text }}</code>
                    <a
                      v-else-if="tok.type === 'link'"
                      :href="tok.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="md-link"
                    >
                      {{ tok.text }}
                    </a>
                    <template v-else>{{ tok.text }}</template>
                  </template>
                </component>

                <p v-else-if="block.type === 'paragraph'" class="md-para">
                  <template v-for="(tok, tIdx) in block.tokens" :key="tIdx">
                    <strong v-if="tok.type === 'bold'" class="md-bold">{{ tok.text }}</strong>
                    <em v-else-if="tok.type === 'italic'" class="md-italic">{{ tok.text }}</em>
                    <del v-else-if="tok.type === 'strike'" class="md-strike">{{ tok.text }}</del>
                    <code v-else-if="tok.type === 'code'" class="md-inline-code">{{ tok.text }}</code>
                    <a
                      v-else-if="tok.type === 'link'"
                      :href="tok.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="md-link"
                    >
                      {{ tok.text }}
                    </a>
                    <template v-else>{{ tok.text }}</template>
                  </template>
                </p>

                <ul v-else-if="block.type === 'list'" class="md-outline">
                  <li
                    v-for="(item, iIdx) in block.items"
                    :key="iIdx"
                    class="md-outline-item"
                    :class="`depth-${Math.min(item.depth, 4)}`"
                    :style="{ paddingLeft: `${item.depth * 18}px` }"
                  >
                    <span
                      class="outline-marker"
                      :class="{
                        ordered: item.ordered,
                        pink: item.depth % 3 === 1,
                        green: item.depth % 3 === 2,
                      }"
                    >
                      {{ item.ordered ? item.marker : '▪' }}
                    </span>
                    <span class="outline-text">
                      <template v-for="(tok, tIdx) in item.tokens" :key="tIdx">
                        <strong v-if="tok.type === 'bold'" class="md-bold">{{ tok.text }}</strong>
                        <em v-else-if="tok.type === 'italic'" class="md-italic">{{ tok.text }}</em>
                        <del v-else-if="tok.type === 'strike'" class="md-strike">{{ tok.text }}</del>
                        <code v-else-if="tok.type === 'code'" class="md-inline-code">{{ tok.text }}</code>
                        <a
                          v-else-if="tok.type === 'link'"
                          :href="tok.url"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="md-link"
                        >
                          {{ tok.text }}
                        </a>
                        <template v-else>{{ tok.text }}</template>
                      </template>
                    </span>
                  </li>
                </ul>

                <pre v-else-if="block.type === 'code'" class="md-code-block">
                  <div v-if="block.lang" class="code-lang font-en">{{ block.lang }}</div>
                  <code>{{ block.code }}</code>
                </pre>

                <blockquote v-else-if="block.type === 'quote'" class="md-quote">
                  <p v-for="(qLine, qIdx) in block.lines" :key="qIdx">
                    <template v-for="(tok, tIdx) in qLine" :key="tIdx">
                      <strong v-if="tok.type === 'bold'" class="md-bold">{{ tok.text }}</strong>
                      <em v-else-if="tok.type === 'italic'" class="md-italic">{{ tok.text }}</em>
                      <del v-else-if="tok.type === 'strike'" class="md-strike">{{ tok.text }}</del>
                      <code v-else-if="tok.type === 'code'" class="md-inline-code">{{ tok.text }}</code>
                      <a
                        v-else-if="tok.type === 'link'"
                        :href="tok.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="md-link"
                      >
                        {{ tok.text }}
                      </a>
                      <template v-else>{{ tok.text }}</template>
                    </template>
                  </p>
                </blockquote>

                <figure v-else-if="block.type === 'image'" class="md-figure">
                  <img
                    v-if="block.url && !brokenImages.has(block.url)"
                    :src="block.url"
                    :alt="block.alt"
                    class="md-img"
                    loading="lazy"
                    @click="openZoom(block.alt, block.url)"
                    @error="markImageBroken(block.url)"
                  />
                  <div v-else class="md-img-missing">
                    [ 配图未找到：{{ block.alt }} ]
                  </div>
                  <figcaption v-if="block.alt" class="md-caption">
                    {{ block.alt }}
                  </figcaption>
                </figure>

                <hr v-else-if="block.type === 'hr'" class="md-hr" />
              </template>
            </div>
          </template>

          <div v-else class="no-match">
            <div class="font-en empty-code">NO SELECTION</div>
            <p>请从左侧目录选择一篇笔记开始阅读</p>
          </div>
        </article>
      </div>
    </template>

    <!-- 窗口内图片点击放大预览 -->
    <div
      v-if="zoomedImage"
      class="zoom-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="zoomedImage.alt"
      @click.self="closeZoom"
    >
      <div class="zoom-dialog retro-outset">
        <div class="zoom-bar">
          <span class="zoom-title">{{ zoomedImage.alt }}</span>
          <button
            type="button"
            class="retro-btn zoom-close"
            aria-label="关闭预览"
            @click="closeZoom"
          >
            X
          </button>
        </div>
        <div class="zoom-body">
          <img :src="zoomedImage.url" :alt="zoomedImage.alt" class="zoom-img" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.notes-app {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  min-height: 0;
  min-width: 0;
  overflow-x: hidden;
}

/* 零公开笔记时的引导卡片 */
.empty-guide {
  flex: 1;
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
}

.guide-title {
  font-size: 12px;
  color: var(--accent-cyan);
}

.guide-lead {
  margin: 0;
  font-size: 13px;
  color: var(--text-main);
}

.guide-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  background: #171327;
  border: 1px dashed var(--win-border-light);
  font-size: 12px;
  line-height: 1.65;
}

.guide-steps p {
  margin: 0;
}

.step-num {
  color: var(--accent-pink);
  font-weight: bold;
  margin-right: 4px;
}

.guide-steps code {
  background: #0a0814;
  color: var(--accent-green);
  padding: 1px 5px;
  border: 1px solid #2e284a;
  font-family: monospace;
}

/* 顶部工具栏 */
.notes-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}

.cat-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.cat-btn {
  font-size: 12px;
  padding: 3px 9px;
}

.search-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 170px;
  max-width: 280px;
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 26px;
  font-size: 12px;
  padding: 2px 7px;
}

.clear-btn {
  width: 24px;
  height: 24px;
  padding: 0;
  font-family: var(--font-en);
  font-size: 9px;
}

.count-chip {
  padding: 3px 6px;
  font-size: 8px;
  color: var(--accent-cyan);
  flex-shrink: 0;
}

/* 主体双栏 */
.notes-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 10px;
}

.note-list-pane {
  width: 226px;
  flex-shrink: 0;
  padding: 6px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.note-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.note-card {
  width: 100%;
  text-align: left;
  padding: 7px 8px;
  background: #171327;
  border: 1px solid #2b2546;
  color: var(--text-main);
  font-family: var(--font-pixel);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.note-card:hover {
  background: #231d3d;
  border-color: var(--win-border-light);
}

.note-card.selected {
  background: rgba(0, 68, 136, 0.45);
  border-color: var(--accent-cyan);
  box-shadow: inset 2px 0 0 var(--accent-cyan);
}

.note-card-title {
  font-size: 12px;
  font-weight: bold;
  color: var(--text-main);
  line-height: 1.35;
  word-break: break-word;
}

.note-card.selected .note-card-title {
  color: var(--accent-cyan);
}

.note-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 10px;
}

.cat-pill {
  padding: 1px 5px;
  font-size: 10px;
  color: var(--accent-pink);
  border: 1px solid var(--accent-pink);
  background: rgba(255, 85, 170, 0.08);
}

.note-date {
  color: var(--text-muted);
}

.note-card-summary {
  margin: 0;
  font-size: 11px;
  color: var(--text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.4;
}

.sync-foot {
  margin-top: auto;
  padding-top: 6px;
  border-top: 1px dashed #2b2546;
  font-family: var(--font-en);
  font-size: 8px;
  color: var(--text-muted);
  text-align: center;
}

/* 右侧阅读区 */
.reader-pane {
  flex: 1;
  min-width: 0;
  padding: 12px 14px;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reader-head {
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--win-border-light);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.reader-head-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.back-btn,
.share-btn {
  font-size: 11px;
  padding: 3px 9px;
}

.share-btn {
  color: var(--accent-cyan);
}

.copy-toast {
  font-size: 11px;
  color: var(--accent-green);
}

.reader-title {
  margin: 0;
  font-size: 16px;
  font-weight: bold;
  color: var(--accent-cyan);
  line-height: 1.35;
  word-break: break-word;
}

.reader-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
}

.tag-chip {
  color: var(--accent-green);
}

/* Markdown 纯文本 AST 排版 */
.md-content {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-main);
  word-break: break-word;
}

.md-heading {
  margin: 4px 0 0;
  font-weight: bold;
  line-height: 1.4;
}

.md-heading.h1,
.md-heading.h2 {
  color: var(--accent-cyan);
  padding-bottom: 4px;
  border-bottom: 1px dashed #312a52;
}

.md-heading.h1 {
  font-size: 15px;
}

.md-heading.h2 {
  font-size: 14px;
}

.md-heading.h3,
.md-heading.h4 {
  font-size: 13px;
  color: var(--accent-green);
}

.md-para {
  margin: 0;
}

.md-bold {
  color: #fff;
  font-weight: bold;
}

.md-italic {
  color: #d6cff2;
  font-style: italic;
}

.md-strike {
  color: var(--text-muted);
}

.md-inline-code {
  background: #1a1530;
  color: var(--accent-green);
  border: 1px solid #352d5c;
  padding: 0 4px;
  font-family: monospace;
  font-size: 12px;
}

.md-link {
  color: var(--accent-cyan);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.md-link:hover {
  color: var(--accent-pink);
}

/* 幕布多级大纲列表 */
.md-outline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.md-outline-item {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  position: relative;
}

.outline-marker {
  color: var(--accent-cyan);
  flex-shrink: 0;
  line-height: 1.7;
  font-size: 12px;
}

.outline-marker.pink {
  color: var(--accent-pink);
}

.outline-marker.green {
  color: var(--accent-green);
}

.outline-marker.ordered {
  font-family: var(--font-en);
  font-size: 9px;
}

.outline-text {
  flex: 1;
  min-width: 0;
}

/* 代码块、引用、分割线与图片 */
.md-code-block {
  margin: 0;
  padding: 9px 10px;
  background: #0a0814;
  border: 1px solid var(--win-border-light);
  overflow-x: auto;
  font-family: monospace;
  font-size: 12px;
  line-height: 1.55;
  color: var(--accent-green);
}

.code-lang {
  font-size: 8px;
  color: var(--accent-pink);
  margin-bottom: 6px;
}

.md-quote {
  margin: 0;
  padding: 6px 10px;
  background: #171327;
  border-left: 3px solid var(--accent-pink);
  color: #d6d0ed;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.md-quote p {
  margin: 0;
}

.md-hr {
  border: 0;
  border-top: 1px dashed var(--win-border-light);
  margin: 4px 0;
}

.md-figure {
  margin: 4px 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.md-img {
  display: block;
  max-width: 100%;
  height: auto;
  border: 2px solid var(--win-border-light);
  box-shadow: 2px 2px 0 #000;
  cursor: zoom-in;
  image-rendering: auto;
}

.md-img-missing {
  padding: 8px 10px;
  border: 1px dashed var(--accent-pink);
  color: var(--accent-pink);
  font-size: 11px;
}

.md-caption {
  font-size: 11px;
  color: var(--text-muted);
}

/* 无匹配提示 */
.no-match {
  height: 100%;
  min-height: 110px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--text-muted);
  font-size: 12px;
  text-align: center;
}

.empty-code {
  font-size: 10px;
  color: var(--accent-pink);
}

/* 大图查看弹窗 */
.zoom-backdrop {
  position: absolute;
  inset: 0;
  z-index: 70;
  background: rgba(10, 8, 20, 0.84);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
}

.zoom-dialog {
  max-width: 100%;
  max-height: 100%;
  display: flex;
  flex-direction: column;
}

.zoom-bar {
  height: 26px;
  padding: 0 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: linear-gradient(
    90deg,
    var(--title-active-start),
    var(--title-active-end)
  );
  border-bottom: 2px solid var(--win-border-dark);
}

.zoom-title {
  font-size: 11px;
  color: #fff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zoom-close {
  width: 18px;
  height: 16px;
  padding: 0;
  font-family: var(--font-en);
  font-size: 9px;
}

.zoom-body {
  padding: 8px;
  overflow: auto;
  background: #0a0814;
}

.zoom-img {
  display: block;
  max-width: 100%;
  max-height: 65vh;
  height: auto;
  image-rendering: auto;
}

/* 移动端切换视图 */
.notes-app.mobile .search-wrap {
  max-width: none;
  width: 100%;
}

.notes-app.mobile .note-list-pane {
  width: 100%;
}

@media (max-width: 767px) {
  .search-wrap {
    max-width: none;
    width: 100%;
  }

  .note-list-pane {
    width: 100%;
  }
}
</style>
