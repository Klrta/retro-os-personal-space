* # 系统架构与接口设计 (ARCHITECTURE)

  ## 1. 架构模式：微内核 + 插件化应用
  * **OS 内核层 (`src/core/`)**：负责应用注册、多窗口生命周期管理（打开/关闭/最小化/置顶/拖拽坐标）与全局 8-bit 音效引擎。
  * **桌面壳层 (`src/components/os/`)**：负责渲染网点壁纸、像素看板娘、桌面图标网格、通用窗口外框、任务栏、BIOS 开机画面与 CRT 遮罩。
  * **应用插件层 (`src/apps/`)**：5 个独立 Vue 组件，通过 `appRegistry.ts` 挂载，互不耦合。
  * **数据与服务层 (`src/data/` & `src/services/`)**：严格执行静动分离；动态数据（BBS）通过 Service 层屏蔽底层存储差异（Supabase / localStorage Mock）。

  ## 2. 目录结构规范
  ```text
  ├── docs/
  │   ├── PRD.md                 # 产品需求文档
  │   ├── ARCHITECTURE.md        # 本文档
  │   └── ui-prototype.html      # 视觉与 CSS 绝对参考样板
  ├── supabase/
  │   └── schema.sql             # 数据库建表与 RLS 策略脚本
  ├── public/
  │   └── assets/                # 静态资源（mascot.png, wallpaper.png, avatar 等）
  ├── src/
  │   ├── assets/retro.css       # 全局 Design Tokens、凹凸边框、滚动条样式
  │   ├── core/
  │   │   ├── types.ts           # 全局核心 TypeScript 类型定义
  │   │   ├── appRegistry.ts     # 5 个应用的静态元信息与组件映射
  │   │   ├── windowStore.ts     # Pinia：窗口状态与全局设置（CRT/SFX）
  │   │   └── soundEngine.ts     # Web Audio API 8-bit 音效合成器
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
  │   │   └── GameApp.vue        # 像素贪吃蛇
  │   ├── data/
  │   │   ├── theme.ts           # 壁纸、像素看板娘路径与随机台词配置
  │   │   ├── profile.ts         # 个人资料与 RPG 属性数据
  │   │   ├── projects.ts        # 项目作品集数据
  │   │   └── playlist.ts        # 歌单配置（支持外链与内置 8-bit 旋律）
  │   └── services/
  │       └── bbsService.ts      # BBS 数据访问层（Supabase + Mock 降级）
  ├── AGENTS.md                  # AI Agent 协作规范与编码红线
  └── .env.example               # 环境变量模板