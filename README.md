# RETRO_OS // PC-98 赛博复古桌面个人主页

一款以 90 年代日系 **PC-98 / Windows 95 赛博复古桌面** 为视觉主题的交互式单页个人主页系统。采用**微内核 + 插件化应用**架构，包含 BIOS 开机自检、多窗口管理器、Web Audio API 8-bit 音效、可开关 CRT 扫描线滤镜，以及 5 个内置桌面应用程序，并在无后端配置或离线状态下支持零报错优雅降级。

---

## 核心特性

- **PC-98 赛博复古视觉**：深蓝紫网点桌面背景（`#120e24`）、深色复古灰紫窗口（`#1e1b2e`）、天青蓝渐变标题栏（`#66ccff`）、霓虹洋红点缀（`#ff55aa`）、纯 CSS 立体凹凸像素边框与可开关 CRT 扫描线。
- **OS 桌面内核**：
  - `1.5s` BIOS 开机自检引导（任意键/点击跳过，同一会话刷新不重复播放）
  - 多窗口自由拖拽（不可拖出视口顶部）、点击动态 `zIndex` 置顶、最小化与关闭
  - 底部任务栏（`START` 开始菜单、窗口标签切换、CRT 开关、SFX 音效静音、实时像素时钟）
  - 右下角透明像素看板娘立绘挂件（点击弹出随机台词气泡）
- **5 个内置应用程序**：
  1. **关于我.txt**：复古记事本 + RPG 角色属性卡、伪菜单栏（“帮助”内置彩蛋弹窗）、打字机状态签名、社交外链。
  2. **我的项目**：复古资源管理器作品集，支持分类筛选、状态徽章、技术栈像素标签及演示/源码外链。
  3. **像素音乐播放器**：Winamp / PC-98 液晶屏风格，含滚动歌名、实时像素柱状频谱、进度/音量调节、外部音频支持及 3 首 Web Audio API 内置 8-bit 合成旋律兜底。
  4. **BBS 留言板**：90 年代日系文本论坛，支持楼层号（`#001` 起）、8 款像素头像、30 秒前端防刷冷却、严格纯文本防 XSS；接入 Supabase，未配置 `.env` 时自动静默降级至 `localStorage` 本地 Mock 模式。
  5. **小游戏（NEON SNAKE）**：霓虹像素贪吃蛇，支持键盘方向键/`WASD` + 虚拟十字键、`localStorage` 最高分、聚焦隔离防误触、防单步 180° 反向自杀及 8-bit 音效联动。
- **多端响应式**：屏幕宽度 `< 768px` 时自动切换为移动端体验（桌面图标单击打开、窗口自动全屏保留任务栏、禁用拖拽防滚动冲突）。

---

## 技术栈

| 类别 | 选型 |
| :--- | :--- |
| 构建与框架 | Vite 8 + Vue 3（`<script setup lang="ts">`） |
| 语言与状态 | TypeScript（严格模式）+ Pinia |
| 样式体系 | Tailwind CSS v4 + 自定义复古令牌 `src/assets/retro.css` |
| 音效与合成 | 原生 Web Audio API（零外部音频依赖） |
| 动态后端 | Supabase（可选，无配置自动降级 `localStorage` Mock） |

---

## 本地启动步骤

> 环境要求：Node.js `>= 20` 与 `npm`。

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 执行严格 TypeScript 检查与生产构建
npm run build

# 4. 本地预览生产构建产物
npm run preview
```

未配置 `.env` 时即可直接运行，BBS 留言板会自动进入 `LOCAL MOCK` 模式，浏览器控制台无报错。

---

## 零代码定制内容指南

项目严格遵循**静动分离**原则，个人文案、作品、歌单与看板娘配置全部集中在 `src/data/`，修改以下文件即可完成个性化定制，无需改动任何 `.vue` 组件代码：

| 定制内容 | 配置文件路径 | 说明 |
| :--- | :--- | :--- |
| 个人资料与属性卡 | `src/data/profile.ts` | 修改昵称、LV 等级、职业、RPG 属性条、简介段落、今日签名、社交外链及“帮助”彩蛋文案 |
| 项目作品集 | `src/data/projects.ts` | 增删项目，配置分类（`tool` / `game` / `web` / `other`）、状态、技术栈与外链（链接留空自动置灰禁用） |
| 音乐歌单 | `src/data/playlist.ts` | 调整内置 8-bit 旋律，或在 `url` 字段填入外部 `.mp3` / `.ogg` 音频直链（外链加载失败自动回退 8-bit 合成） |
| 壁纸与看板娘 | `src/data/theme.ts` | 配置壁纸路径、立绘路径与随机台词数组 `mascotLines` |
| 公开笔记 | Obsidian + `npm run sync-notes` | 见下方「公开笔记（数字花园）维护指南」 |

### 如何放置并启用像素看板娘立绘与壁纸

1. 准备透明底像素立绘图片（`png` / `jpg` 均可），放入 `public/assets/` 目录（项目已内置 `mascot.jpg` 示例立绘；自定义壁纸可放入 `public/assets/wallpaper.png`）。
2. 打开 `src/data/theme.ts`，将路径修改为：

```ts
export const THEME_CONFIG: ThemeConfig = {
  wallpaperUrl: '/assets/wallpaper.png', // 留空则使用默认 PC-98 网点背景
  mascotUrl: '/assets/mascot.jpg',       // 留空或图片加载失败时自动回退占位框
  mascotName: 'PC-98 赛博看板娘',
  mascotLines: [
    '欢迎光临！双击左侧图标打开程序~',
    // 在这里继续添加你的自定义台词
  ],
}
```

> 所有像素立绘、头像与壁纸已全局启用 `image-rendering: pixelated;`，缩放时不会出现浏览器插值模糊。

---

## 公开笔记（数字花园）维护指南

桌面第 6 个应用 **`📓 我的笔记`** 展示从 Obsidian（含幕布导入笔记）精选发布的公开笔记，采用**严格白名单制：默认全部不公开，只有你明确勾选的笔记才会出现在网站上**。

### 一次性配置

1. 在项目根目录新建 `.env.local`（已被 `.gitignore` 忽略，不会提交到 Git），填入你的 Vault 本地路径：

```env
OBSIDIAN_VAULT_DIR=C:\Users\你的用户名\Documents\Obsidian Vault
```

### 日常发布流程（3 步）

1. **Obsidian 里写/改笔记**，给想公开的笔记在顶部「文档属性」添加 `publish: true`（可选 `category: 分类名`、`tags`、`date: YYYY-MM-DD`、`summary: 一句话摘要`）。
2. **本地运行**：

```bash
npm run sync-notes        # 正式同步
npm run sync-notes -- --dry-run   # 仅预览不写入
```

3. **提交推送**：`git add -A && git commit -m "docs: sync notes" && git push`，Vercel 自动重新部署上线。

### 隐私与安全机制

- **永久黑名单双重保险**：`账号/`、`.obsidian/`、`.trash/`、`.git/`、`attachments/` 等目录被脚本硬编码永久排除，即使手滑勾了 `publish: true` 也绝不同步。
- **严格白名单**：只有 YAML frontmatter 明确写 `publish: true` 的 `.md` 才会导出；幕布空壳文档自动跳过。
- **元数据清洗**：`mubu_id` / `mubu_url` / `source` 等内部字段不会进入公开构建。
- **配图处理**：笔记里的 Obsidian 双链图 `![[xxx.jpg]]` 自动转换为网页路径并拷贝至 `public/assets/notes/`；本机有 Python + Pillow 时自动等比压缩（最大宽 `1200px`），无 Pillow 环境时自动降级为直接拷贝原图并在终端提示。取消公开后再跑一次脚本，旧文章与孤立配图会被自动清理。
- **前端防 XSS 红线**：笔记正文经 `src/core/markdownParser.ts` 解析为结构化 AST 后全部以 Vue `{{ }}` 纯文本渲染，**零 `v-html`**，笔记中出现的原始 HTML 标签只会按字面显示。

### 笔记直链分享

在《我的笔记》阅读页点击 **🔗 复制链接**，即得形如 `https://你的域名/#note=文章slug` 的直链；朋友打开该链接会自动弹出笔记窗口并直达对应文章。

---

## Supabase 云端 BBS 配置

如需让全网访客的 BBS 留言实时共享并持久化到云端，按以下步骤配置 Supabase：

1. 登录 [Supabase](https://supabase.com/) 并新建一个免费项目。
2. 进入项目后台的 **SQL Editor**，将仓库中的 [`supabase/schema.sql`](./supabase/schema.sql) 全部内容复制进去并执行。脚本会自动创建 `public.bbs_messages` 表、时间索引、RLS 行级安全策略（仅允许匿名 `SELECT` / `INSERT`，禁止修改与删除）以及一条初始欢迎留言。
3. 进入 Supabase 后台的 **Project Settings -> API**，复制 **Project URL** 和 **anon public key**。
4. 参考根目录的 [`.env.example`](./.env.example)，在本地新建 `.env` 文件并填入：

```env
VITE_SUPABASE_URL=https://你的项目id.supabase.co
VITE_SUPABASE_ANON_KEY=你的anon公钥
```

5. 重启开发服务器后，打开 `BBS 留言板` 窗口，左上角状态徽章会自动从 `LOCAL MOCK` 切换为绿色 `ONLINE`。

---

## Vercel 一键部署步骤

1. 将本项目推送至你的 GitHub / GitLab 仓库（注意 `.env` 已写入 `.gitignore`，不会被上传）。
2. 登录 [Vercel](https://vercel.com/)，点击 **Add New -> Project** 并导入该仓库。
3. 构建配置保持默认即可（Vercel 会自动识别 Vite）：
   - **Framework Preset**：`Vite`
   - **Build Command**：`npm run build`
   - **Output Directory**：`dist`
4. 如已启用 Supabase 云端留言板，在 **Environment Variables** 中添加与 `.env.example` 同名的两个变量：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   （若暂不配置，线上站点仍会以 `LOCAL MOCK` 模式完整正常运行。）
5. 点击 **Deploy** 等待构建完成即可获得公网访问地址。
