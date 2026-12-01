* # AGENTS.md — 项目工程规范与 AI 协作红线

  在编写或修改本项目任何代码前，必须先阅读 `docs/PRD.md`、`docs/ARCHITECTURE.md` 与 `docs/ui-prototype.html`。

  ## 1. 视觉与样式红线（绝对禁止自由发挥）
  * **唯一视觉基准**：严格复刻 `docs/ui-prototype.html` 中的 CSS 变量（Design Tokens）、立体凹凸边框（`.retro-outset` / `.retro-inset`）、网点背景和配色方案（`#120e24`、`#1e1b2e`、`#66ccff`、`#ff55aa`）。
  * **禁止现代风格**：严禁在任何窗口、按钮、输入框中使用大圆角（`border-radius > 2px`）、毛玻璃（`backdrop-filter`）或柔和弥散阴影。
  * **像素图渲染**：所有像素立绘、头像、壁纸必须设置 `image-rendering: pixelated;`，防止浏览器插值模糊。

  ## 2. 架构与数据分离
  * **禁止硬编码业务文案**：个人简介、项目列表、歌单、看板娘台词和图片路径必须全部放在 `src/data/` 下，Vue 组件只负责渲染。
  * **严格遵循目录结构**：不要随意新建未在 `ARCHITECTURE.md` 中定义的顶层目录。

  ## 3. 代码质量与安全红线
  * **TypeScript 严格模式**：所有组件使用 `<script setup lang="ts">`，禁止使用 `any` 类型。
  * **防 XSS**：BBS 留言板及所有用户输入内容必须使用 Vue 默认插值 `{{ }}` 纯文本渲染，**严禁使用 `v-html`**。
  * **资源与事件清理**：
    * `GameApp.vue` 和 `MusicApp.vue` 在组件卸载（`onUnmounted`）或窗口最小化时，必须清理 `setInterval` / `requestAnimationFrame`、`window.addEventListener` 及音频振荡器，防止内存泄漏和后台报错。
    * Web Audio API 必须在用户首次交互后恢复 `AudioContext` 状态，避免浏览器自动播放策略报错。

  ## 4. 响应式与降级要求
  * 屏幕宽度 `< 768px` 时：桌面图标单击打开；窗口自动全屏（保留底部任务栏）；禁用窗口拖拽。
  * 未配置 `.env` 时：`bbsService.ts` 必须静默降级至 `localStorage` Mock 模式，控制台不得出现未捕获的 Promise 错误。

  ## 5. 交付前自检
  * 每个阶段开发完成后，必须执行 `npm run build` 确保零 TypeScript 编译错误、零打包报错后，再汇报完成。