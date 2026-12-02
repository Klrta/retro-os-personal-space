# 系统架构与接口设计 (ARCHITECTURE)

## 1. 架构模式：微内核 + 插件化应用
- **OS 内核层 (`src/core/`)**：负责应用注册、多窗口生命周期管理（打开/关闭/最小化/置顶/拖拽坐标）、全局 8-bit 音效引擎与安全 Markdown 结构化解析器。
- **桌面壳层 (`src/components/os/`)**：负责渲染网点壁纸、像素看板娘、桌面图标网格、通用窗口外框、任务栏、BIOS 开机画面与 CRT 遮罩。
- **应用插件层 (`src/apps/`)**：6 个独立 Vue 组件，通过 `appRegistry.ts` 挂载，互不耦合。
- **数据与服务层 (`src/data/` & `src/services/`)**：严格执行静动分离；静态内容（含同步生成的公开笔记）由 `src/data/` 提供；动态数据（BBS）通过 Service 层屏蔽底层存储差异（Supabase / localStorage Mock）。
- **本地同步工具层 (`scripts/`)**：仅用于开发者本机将 Obsidian 白名单笔记（`publish: true`）与配图单向同步至 `src/data/notes/` 与 `public/assets/notes/`，线上生产构建与部署完全不依赖本地 Vault 路径。

## 2. 目录结构规范
```text
├── docs/
│   ├── PRD.md                 # 产品需求文档
│   ├── ARCHITECTURE.md        # 本文档
│   ├── TEST_PLAN.md           # QA 测试计划与验收清单
│   └── ui-prototype.html      # 视觉与 CSS 绝对参考样板
├── scripts/
│   └── sync-notes.mjs         # 本地 Obsidian 白名单笔记一键同步脚本
├── supabase/
│   └── schema.sql             # 数据库建表与幂等 RLS 策略脚本
├── public/
│   └── assets/                # 静态资源（mascot.jpg, wallpaper.png, notes/ 等）
│       └── notes/             # 同步脚本拷贝并压缩的公开笔记配图
├── src/
│   ├── assets/retro.css       # 全局 Design Tokens、凹凸边框、滚动条样式
│   ├── core/
│   │   ├── types.ts           # 全局核心 TypeScript 类型定义
│   │   ├── appRegistry.ts     # 6 个应用的静态元信息与组件映射
│   │   ├── windowStore.ts     # Pinia：窗口状态、开机完成状态与全局设置（CRT/SFX）
│   │   ├── soundEngine.ts     # Web Audio API 8-bit 音效合成器
│   │   └── markdownParser.ts  # 纯文本 AST Markdown 解析器（零 v-html 防 XSS）
│   ├── components/os/
│   │   ├── BootScreen.vue     # BIOS 开机自检动画
│   │   ├── Desktop.vue        # 桌面容器、图标网格、看板娘挂件
│   │   ├── WindowFrame.vue    # 通用可拖拽/响应式全屏窗口壳子
│   │   ├── Taskbar.vue        # 底部任务栏、开始菜单、开关与时钟
│   │   └── CrtOverlay.vue     # CRT 扫描线滤镜层
│   ├── apps/
│   │   ├── AboutApp.vue       # 关于我.txt
│   │   ├── ProjectsApp.vue    # 我的项目
│   │   ├── MusicApp.vue       # 像素音乐播放器
│   │   ├── BbsApp.vue         # BBS 留言板
│   │   ├── GameApp.vue        # 像素贪吃蛇
│   │   └── NotesApp.vue       # 我的笔记（Obsidian / 幕布大纲阅读器）
│   ├── data/
│   │   ├── theme.ts           # 壁纸、像素看板娘路径与随机台词配置
│   │   ├── profile.ts         # 个人资料与 RPG 属性数据
│   │   ├── projects.ts        # 项目作品集数据
│   │   ├── playlist.ts        # 歌单配置（支持外链与内置 8-bit 旋律）
│   │   └── notes/
│   │       └── generatedNotes.ts # 由 scripts/sync-notes.mjs 自动生成的公开笔记静态模块
│   └── services/
│       └── bbsService.ts      # BBS 数据访问层（Supabase + Mock 降级）
├── AGENTS.md                  # AI Agent 协作规范与编码红线
├── README.md                  # 项目说明、零代码定制与部署手册
└── .env.example               # 环境变量模板（含可选本地 OBSIDIAN_VAULT_DIR）
```
