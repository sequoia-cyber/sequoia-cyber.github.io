# 班级工具箱 · 生存手册

> 青，取之于蓝，而青于蓝。——《荀子·劝学》

一个高三班级为自己做的日常仪式工具：**练字提醒、小组讨论、名言生成、高考倒计时、随机点名、作文赏析、大字报、小游戏、好词积累、反应测试**。

线上地址：https://sequoia-cyber.github.io/

两套视觉风格可随时切换：**生存**（Minecraft 像素风）/ **创造**（编辑排印风）。

---

## 设计

- **双风格体系**：生存模式为 Minecraft 视觉语言（体素天空、方块云、物品栏格子、像素字体）；创造模式为编辑排印风
- **原生 WebGL2 背景**：双场景着色器 —— 体素（MC 天空 / 方块云 / 远景方块地形）与墨流（域扭曲 FBM）；无 WebGL 时自动降级
- **三套主题**：夜观 / 宣纸 / 苔痕，与两种风格正交组合（6 种观感），全部由 CSS 变量驱动
- **动效语言**：Framer Motion 统一编排 —— 逐字揭示、滚动入场、页面转场、磁吸按钮、数字滚动
- **字体**：创造模式用系统宋体/黑体；生存模式用 Fusion Pixel 缝合像素字体（已子集化至 75KB，按需懒加载）
- **无障碍**：`prefers-reduced-motion` 下所有动效降级为直接呈现；所有装饰图形为内联 SVG，不依赖符号字体

## 技术栈

| | |
|---|---|
| 构建 | Vite 5 + TypeScript |
| 框架 | React 18 + React Router 6 |
| 样式 | Tailwind CSS 3（语义化 CSS 变量色板） |
| 动效 | Framer Motion 11 |
| 图形 | 原生 WebGL2（无 3D 库依赖） |
| 部署 | GitHub Pages（静态产物） |

## 目录

```
src/
├── components/       # InkBackground(WebGL) · Chrome(导航/目录/页脚/光标) · Motion(动效原语) · UI(通用构件) · Icons(SVG 图标集)
│   └── games/        # Minesweeper · Tetris · Pvz
├── data/             # students(名单) · quotes(名言) · words(雅词)
├── lib/              # schedule(时间口径) · nav(导航元数据) · hooks · theme · toast
├── pages/            # 12 个路由页面
└── styles/index.css  # 设计令牌与三套主题
```

## 常用修改

| 想改什么 | 改哪里 |
|---|---|
| 班级名单 / 权重 / 彩蛋 | `src/data/students.ts` |
| 名言库 | `src/data/quotes.ts` |
| 好词库 | `src/data/words.ts` |
| 练字 / 讨论时间 | `src/lib/schedule.ts` → `PRACTICE_WINDOW` / `DISCUSSION_WINDOW` |
| 高考年份与日期 | `src/lib/schedule.ts` → `GAOKAO_START` / `GAOKAO_END` |
| 导航条目 | `src/lib/nav.ts` |
| 主题配色 | `src/styles/index.css` → `[data-theme='…']` |

## Windows 桌面版（exe）

项目根目录的 `班级工具箱.exe` 是**自包含的桌面应用**（约 66MB），基于 Electron，内置了 Chromium 内核——**不需要安装任何浏览器**，双击即运行，所有功能与网页版一致。

- 直接双击 `班级工具箱.exe` 即可，无需安装、无需联网、不写注册表（portable 版）
- 打包源在 `desktop/`（Electron 主进程 `main.js` + 站点文件）

站点内容修改后，运行下面命令可一键重新生成 exe（自动重建离线站点 → 同步 → 打包 → 输出到根目录）：

```bash
node scripts/build-exe.mjs
```

> 首次运行需 `cd desktop && npm install` 安装打包依赖（已装好则跳过）。

## 本地直接打开（file://）

仓库里的 HTML 已经处理成**可直接双击打开**的版本：不需要启动本地服务器，直接用浏览器打开 `index.html` 即可，站内导航和各功能页都能正常使用。

- 离线入口：`index.html`、`practice.html` 等 11 个 HTML
- 离线脚本：`app-file.js`（由 `scripts/build-offline.mjs` 生成，已内联字体并打包成普通脚本）
- 离线补丁：`assets/offline-patch.css`（补像素字体缺字「册」、Minecraft 原版经验条、死亡界面、成就横幅）
- 原始 HTML 备份在 `scripts/original-pages/`

当前离线版相对原站点的调整（在 `scripts/build-offline.mjs` 中打补丁，重新生成会保留）：
- 标题「生存手册」的「册」字：FusionPixel 子集缺该字形，改用内联像素 SVG 遮罩补齐，颜色随主题金色
- 练字进度：首页练字卡片与练字详情页由圆环进度改为 Minecraft 原版经验条（黑边框、纯亮绿填充、青色 `LV.` 带黑描边）
- 练字页新增「我不想练字」按钮：点击弹出 MC 的 `You Died!` 死亡界面，点 `Title Screen` 返回练字页（讨论页不受影响）
- 交互反馈：所有可点元素有 toast 提示与 hover/按下动画；死亡界面不可点区域（背景、标题、Score、Respawn）点击也会弹提示
- 成就系统：练字时段结束解锁「妙笔生花」，点「我不想练字」解锁「人生掉链子」；右下角金色横幅展示，4.6 秒后自动消失，点击可提前关闭
- 背景随时间变化：MC 体素天空跟随本机真实时钟昼夜渐变（白天亮 / 黄昏渐暗 / 夜晚深色），夜晚有闪烁的像素星星；每 10 分钟自动重算。主题仍作基调微调（paper 更亮、ink 更暗），手动切主题优先级更高

如果日后重新用 Vite 构建并覆盖了 HTML，运行下面的命令即可重新生成本地可打开的版本：

```bash
node scripts/build-offline.mjs
```

> 注意：`app-file.js` 必须与 HTML 放在同一目录，`assets/` 和 `fonts/` 目录也要保留。

## 本地开发

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # 产物在 dist/
npm run preview    # 预览生产构建
```

## 质量校验

```bash
node scripts/verify.mjs    # 逐页渲染校验（DOM 状态 / 控制台报错 / 截图）
node scripts/interact.mjs  # 交互回归：22 项功能断言
```

两个脚本需要本机存在 Chrome，可用 `playwright-core` 驱动。

## 部署

产物为纯静态文件，构建后推送到仓库 `main` 分支根目录即可：

```bash
npm run build
GITHUB_TOKEN=xxx node scripts/deploy.mjs
```

`scripts/deploy.mjs` 通过 GitHub REST API 上传 `dist/`、清理仓库中的历史文件，并开启 Pages。
（走 API 而非 `git push` 是因为部分网络环境会拦截 git 协议端口。）

### SPA 深链接

GitHub Pages 不支持前端路由回退，因此：

- `public/404.html` 会把原始路径存入 `sessionStorage` 后跳回首页
- `src/main.tsx` 取回该路径并交给 React Router
- 旧的多页面地址（`/practice.html`、`/picker.html` …）会被自动映射到新路由，**旧链接不会失效**

## 许可

供班级内部使用。
