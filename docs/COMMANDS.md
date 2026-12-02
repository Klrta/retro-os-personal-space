# 常用命令速查手册 (CHEAT SHEET)

> 打印出来贴在桌边，或收藏到浏览器书签即可。
> 所有命令均在项目根目录 `D:\PC-98 赛博复古风` 下运行。

---

## 一、日常开发与发布（最常用）

| 场景 | 命令 | 说明 |
| :--- | :--- | :--- |
| 本地开发预览 | `npm run dev` | 启动后打开终端显示的地址（默认 `http://localhost:5173`） |
| 发布笔记到网站 | `npm run sync-notes` | 只同步 Obsidian 中勾选了 `publish: true` 的笔记（先预览就加 `--dry-run`，见下表） |
| 预演同步（不写入） | `npm run sync-notes -- --dry-run` | 只看会同步哪些笔记、搬哪些图，不改动任何文件 |
| 上线（部署到 Vercel） | `git add -A && git commit -m "写点备注" && git push` | push 后 Vercel 会自动重新部署，约 1 分钟生效 |

**笔记发布标准三连**（在 Obsidian 勾好 `publish: true` 之后）：

```bash
npm run sync-notes
git add -A
git commit -m "docs: sync notes"
git push
```

---

## 二、检查与排错

| 场景 | 命令 | 说明 |
| :--- | :--- | :--- |
| 类型检查 | `npm run typecheck` | 严格 TypeScript 校验，提交前建议跑一次 |
| 本地构建验证 | `npm run build` | 上线前自检，必须零报错 |
| 预览构建产物 | `npm run preview` | 本地模拟线上效果 |
| 安装依赖（换电脑/拉取后） | `npm install` | 首次克隆或依赖更新后运行 |
| 指定同步源目录 | `npm run sync-notes -- "C:\你的Vault路径"` | 临时覆盖 `.env.local` 里的配置，不改文件 |

---

## 三、Obsidian 端操作（写笔记）

| 操作 | 做法 |
| :--- | :--- |
| 公开一篇笔记 | 打开笔记 → 顶部「文档属性」→ 添加属性 `publish`，值选 `true` |
| 自定义网站分类 | 属性里加 `category: 分类名`（不填则自动用所在文件夹名） |
| 加标签 | 属性里加 `tags`，多个标签用列表逐行写 `- 标签名` |
| 自定义日期/摘要 | 属性里加 `date: YYYY-MM-DD`、`summary: 一句话摘要` |
| 下架一篇笔记 | 把该篇的 `publish: true` 删掉或改为 `false`，再跑一次 `npm run sync-notes` |

**隐私保险**：`账号/`、`.obsidian/`、`attachments/` 等目录已被脚本永久屏蔽，就算手滑勾了 `publish: true` 也不会同步；没勾的笔记默认 100% 不公开。

---

## 四、Git 后悔药（出问题时用）

| 场景 | 命令 | 说明 |
| :--- | :--- | :--- |
| 看改了哪些文件 | `git status` | 红色=未暂存，绿色=待提交 |
| 撤销某文件未提交的改动 | `git restore 文件名` | 恢复到上次提交的状态（改动会丢失，慎用） |
| 撤销最后一次提交（保留改动） | `git reset --soft HEAD~1` | 只退提交记录，文件内容还在 |
| 回看提交历史 | `git log --oneline` | 每行一条精简历史 |
| 推送失败先拉取 | `git pull --rebase` | 远端有新提交时先同步再推 |

---

## 五、一次性配置（已配好，仅备查）

| 项目 | 位置/命令 | 状态 |
| :--- | :--- | :--- |
| Obsidian Vault 路径 | `.env.local` → `OBSIDIAN_VAULT_DIR=...` | ✅ 已配置且被 `.gitignore` 屏蔽，不会上传 |
| Supabase 云端留言板 | 复制 `.env.example` 为 `.env`，填 `VITE_SUPABASE_URL` 与 `VITE_SUPABASE_ANON_KEY`（先在 Supabase SQL Editor 执行 `supabase/schema.sql`，可安全重复执行） | ⬜ 可选，不配则 BBS 走本地 Mock 模式 |
| 换看板娘立绘/壁纸 | 图片放 `public/assets/`，路径填 `src/data/theme.ts` | ✅ 已启用 `mascot.jpg` |

---

## 六、发布前 10 秒自检清单

```bash
npm run typecheck   # ① 类型零错误
npm run build       # ② 构建零报错
git status          # ③ 确认没有误加私密文件（.env.local 应不在列表中）
git add -A && git commit -m "..." && git push   # ④ 推送上线
```

> 详细原理与高级说明见 [README.md](./README.md)；工程规范见 [AGENTS.md](./AGENTS.md)。
