<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { soundEngine } from '@/core/soundEngine'
import { useWindowStore } from '@/core/windowStore'
import type { ProjectCategory, ProjectItem } from '@/core/types'
import { PROJECTS_DATA } from '@/data/projects'

type FilterKey = 'all' | 'tool' | 'game' | 'other'

interface FilterTab {
  key: FilterKey
  label: string
}

const FILTER_TABS: readonly FilterTab[] = [
  { key: 'all', label: '全部' },
  { key: 'tool', label: '工具' },
  { key: 'game', label: '游戏' },
  { key: 'other', label: '其他' },
]

const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  tool: '工具',
  game: '游戏',
  web: '网页 / 桌面',
  other: '其他',
}

const store = useWindowStore()
const activeFilter = ref<FilterKey>('all')
const selectedId = ref<string | null>(PROJECTS_DATA[0]?.id ?? null)

const filteredProjects = computed<ProjectItem[]>(() => {
  if (activeFilter.value === 'all') {
    return [...PROJECTS_DATA]
  }
  if (activeFilter.value === 'other') {
    return PROJECTS_DATA.filter(
      (item) => item.category === 'other' || item.category === 'web',
    )
  }
  return PROJECTS_DATA.filter((item) => item.category === activeFilter.value)
})

const selectedProject = computed<ProjectItem | null>(() => {
  if (!selectedId.value) return null
  return (
    filteredProjects.value.find((item) => item.id === selectedId.value) ?? null
  )
})

watch(
  filteredProjects,
  (list) => {
    if (list.length === 0) {
      selectedId.value = null
      return
    }
    if (!list.some((item) => item.id === selectedId.value)) {
      selectedId.value = list[0].id
    }
  },
  { immediate: true },
)

function isSafeUrl(url?: string): boolean {
  if (!url) return false
  const trimmed = url.trim()
  return trimmed.startsWith('https://') || trimmed.startsWith('http://')
}

function handleSelectFilter(key: FilterKey): void {
  if (activeFilter.value === key) return
  activeFilter.value = key
  soundEngine.playClick()
}

function handleSelectProject(id: string): void {
  selectedId.value = id
  soundEngine.playClick()
}

function handleExternalClick(): void {
  soundEngine.playClick()
}
</script>

<template>
  <div class="projects-app" :class="{ stacked: store.isMobile }">
    <!-- 顶部资源管理器分类工具栏 -->
    <header class="explorer-toolbar">
      <div class="filter-group" role="tablist" aria-label="项目分类筛选">
        <button
          v-for="tab in FILTER_TABS"
          :key="tab.key"
          type="button"
          role="tab"
          class="retro-btn filter-btn"
          :class="{ active: activeFilter === tab.key }"
          :aria-selected="activeFilter === tab.key"
          @click="handleSelectFilter(tab.key)"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="explorer-path retro-inset" aria-live="polite">
        <span>C:\PROJECTS\{{ activeFilter.toUpperCase() }}</span>
        <span class="file-count">[{{ filteredProjects.length }}]</span>
      </div>
    </header>

    <!-- 内容区：桌面端左右分栏 / 移动端上下堆叠 -->
    <div class="explorer-body">
      <!-- 左侧项目文件夹列表 -->
      <aside class="folder-pane retro-inset" aria-label="项目列表">
        <div v-if="filteredProjects.length === 0" class="empty-dir">
          <div class="font-en empty-code">0 FILE(S)</div>
          <p class="empty-desc">当前分类目录下暂无项目</p>
        </div>

        <ul v-else class="folder-list">
          <li v-for="project in filteredProjects" :key="project.id">
            <button
              type="button"
              class="folder-item"
              :class="{ selected: selectedProject?.id === project.id }"
              @click="handleSelectProject(project.id)"
            >
              <span class="folder-icon" aria-hidden="true">{{ project.icon }}</span>
              <span class="folder-meta">
                <span class="folder-name-row">
                  <span class="folder-name">{{ project.name }}</span>
                  <span
                    class="status-dot"
                    :class="project.status === '已完成' ? 'done' : 'wip'"
                    :title="project.status"
                  />
                </span>
                <span class="folder-summary">{{ project.summary }}</span>
              </span>
            </button>
          </li>
        </ul>
      </aside>

      <!-- 右侧详情预览区 -->
      <section class="preview-pane retro-inset" aria-label="项目详情预览">
        <template v-if="selectedProject">
          <div class="preview-header">
            <div class="preview-title-wrap">
              <span class="preview-icon" aria-hidden="true">{{ selectedProject.icon }}</span>
              <div>
                <h2 class="preview-title">{{ selectedProject.name }}</h2>
                <div class="preview-sub">
                  分类：{{ CATEGORY_LABELS[selectedProject.category] }}
                </div>
              </div>
            </div>
            <span
              class="status-badge"
              :class="selectedProject.status === '已完成' ? 'done' : 'wip'"
            >
              {{ selectedProject.status }}
            </span>
          </div>

          <p class="preview-summary">{{ selectedProject.summary }}</p>
          <p class="preview-desc">{{ selectedProject.description }}</p>

          <div class="stack-section">
            <div class="section-label">TECH STACK</div>
            <div class="stack-tags">
              <span
                v-for="tech in selectedProject.techStack"
                :key="tech"
                class="tech-tag"
              >
                {{ tech }}
              </span>
            </div>
          </div>

          <div class="preview-actions">
            <a
              v-if="isSafeUrl(selectedProject.demoUrl)"
              :href="selectedProject.demoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="retro-btn action-btn primary"
              @click="handleExternalClick"
            >
              ▶ 启动项目
            </a>
            <button
              v-else
              type="button"
              class="retro-btn action-btn"
              disabled
              title="暂无可访问的在线演示地址"
            >
              ▶ 启动项目
            </button>

            <a
              v-if="isSafeUrl(selectedProject.repoUrl)"
              :href="selectedProject.repoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="retro-btn action-btn"
              @click="handleExternalClick"
            >
              &lt;/&gt; 查看源码
            </a>
            <button
              v-else
              type="button"
              class="retro-btn action-btn"
              disabled
              title="源码暂未公开"
            >
              &lt;/&gt; 查看源码
            </button>
          </div>
        </template>

        <div v-else class="empty-preview">
          <p class="font-en empty-code">NO SELECTION</p>
          <p class="empty-desc">请从左侧列表选择一个项目查看详情</p>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.projects-app {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  min-height: 0;
  min-width: 0;
  overflow-x: hidden;
}

/* 顶部工具栏 */
.explorer-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.filter-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.filter-btn {
  font-size: 12px;
  padding: 4px 10px;
}

.explorer-path {
  padding: 3px 8px;
  font-family: var(--font-en);
  font-size: 9px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-count {
  color: var(--accent-cyan);
}

/* 内容双栏布局 */
.explorer-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 10px;
}

.folder-pane {
  width: 204px;
  flex-shrink: 0;
  padding: 6px;
  overflow-y: auto;
}

.folder-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.folder-item {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 6px;
  background: #181429;
  border: 1px solid #2e284a;
  color: var(--text-main);
  font-family: var(--font-pixel);
  text-align: left;
  cursor: pointer;
}

.folder-item:hover {
  background: #231d3d;
  border-color: var(--win-border-light);
}

.folder-item.selected {
  background: rgba(0, 68, 136, 0.45);
  border: 1px solid var(--accent-cyan);
  box-shadow: inset 2px 0 0 var(--accent-cyan);
}

.folder-icon {
  font-size: 16px;
  line-height: 1.2;
  flex-shrink: 0;
}

.folder-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.folder-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.folder-name {
  font-size: 12px;
  font-weight: bold;
  color: var(--text-main);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.folder-item.selected .folder-name {
  color: var(--accent-cyan);
}

.status-dot {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
}

.status-dot.done {
  background: var(--accent-green);
}

.status-dot.wip {
  background: var(--accent-pink);
}

.folder-summary {
  font-size: 11px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 右侧详情预览区 */
.preview-pane {
  flex: 1;
  min-width: 0;
  padding: 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.preview-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--win-border-light);
}

.preview-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.preview-icon {
  width: 32px;
  height: 32px;
  background: #25203b;
  border: 2px solid var(--accent-cyan);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
  flex-shrink: 0;
}

.preview-title {
  margin: 0;
  font-size: 14px;
  font-weight: bold;
  color: var(--accent-cyan);
  line-height: 1.3;
}

.preview-sub {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 2px;
}

.status-badge {
  flex-shrink: 0;
  font-size: 11px;
  padding: 2px 7px;
  border: 1px solid currentColor;
  background: rgba(10, 8, 20, 0.85);
}

.status-badge.done {
  color: var(--accent-green);
  border-color: var(--accent-green);
}

.status-badge.wip {
  color: var(--accent-pink);
  border-color: var(--accent-pink);
}

.preview-summary {
  margin: 0;
  font-size: 12px;
  color: #fff;
  background: #1b1630;
  border-left: 3px solid var(--accent-cyan);
  padding: 6px 8px;
}

.preview-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.65;
  color: var(--text-main);
}

.stack-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.section-label {
  font-family: var(--font-en);
  font-size: 9px;
  color: var(--text-muted);
}

.stack-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tech-tag {
  font-size: 11px;
  padding: 2px 7px;
  color: var(--accent-cyan);
  background: #1f1a36;
  border: 1px solid var(--win-border-light);
  box-shadow: 1px 1px 0 #000;
}

.preview-actions {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px dashed #2e284a;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.action-btn {
  text-decoration: none;
  font-size: 12px;
  padding: 5px 12px;
}

.action-btn.primary {
  color: var(--accent-green);
}

.action-btn.primary:hover {
  color: #fff;
}

/* 空状态 */
.empty-dir,
.empty-preview {
  height: 100%;
  min-height: 110px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  padding: 12px;
}

.empty-code {
  font-size: 10px;
  color: var(--accent-pink);
}

.empty-desc {
  margin: 0;
  font-size: 12px;
  color: var(--text-muted);
}

/* 移动端自适应上下布局 */
.projects-app.stacked .explorer-body {
  flex-direction: column;
}

.projects-app.stacked .folder-pane {
  width: 100%;
  max-height: 168px;
}

@media (max-width: 767px) {
  .explorer-body {
    flex-direction: column;
  }

  .folder-pane {
    width: 100%;
    max-height: 168px;
  }
}
</style>
