# ARCADE COLLECTION // 霓虹协议 & 酒馆女神的酒诡

双核网页独立游戏合集，基于 **Vite + TypeScript + HTML5 Canvas + Web Audio API** 构建，内置 **顶层游戏大厅** 与 **20 项跨游戏本地成就系统**，零后端依赖，纯静态打包即可部署。

---

## 收录游戏

### 1. ⚡ NEON PROTOCOL · 霓虹协议（弹幕割草肉鸽）
- **三色战术视觉体系**：冷青/冰蓝代表己方与友军弹幕，猩红/警示橙代表敌方与危险弹幕（置顶渲染），金色专用于碎片、精英与超武进化。
- **3 种作战模式 + 6 档威胁等级（LV.0 ~ LV.5）**：标准协议（10 分钟）/ 极速狂潮（3 分钟）/ 炼狱过载（高难）。
- **高压机制**：轨道轰炸红圈、风险祭坛（血祭 / 贪婪 / 试炼信标）、围杀环事件、护盾干扰者、狙击激光预警与半血狂暴 Boss。
- **完整构筑与技能**：6 主动武器 + 6 被动芯片 + 6 超武进化；左键/Space 冲刺、Q/右键 过载消弹波、E 矩阵超频；局外永久强化商店 + 本地排行榜 + 10 项专属成就。

### 2. 🍷 酒馆女神的酒诡 · DRUNKEN GAMBIT（心理战卡牌拼酒）
- **俄罗斯轮盘式 1v1 拼酒博弈**：配酒预览（可重调酒单）→ 洗杯隐藏 → 酒诡卡心理博弈 → 乾杯结算。
- **14 种「酒诡卡」策略卡池**：透视之眼、灵魂窥探、恶魔祝福（烈度 x2）、强行劝酒、偷梁换柱、冰块稀释、双杯连饮、防醉屏障，以及自身醉意 **≥ 50%** 才可发动的高风险 **「醉态禁术卡」**（血酒共饮、深渊加注 x3、规则撕裂）。
- **超醉斩杀与暗黑吧台**：使酒之女神「绯月·醺儿」醉意超出上限 ≥15° 触发超醉斩杀；在暗黑吧台永久升级灵魂蜡烛与手牌上限、解锁「七宗罪」秘酒与三大地狱秘宝。
- **6 重结局图鉴 + 10 项专属成就**：支持多结局收集、酒桌排行榜与 Web Audio 哥特酒馆音效。

---

## 目录结构

```text
├── .github/workflows/deploy.yml       # GitHub Pages 自动部署工作流
├── index.html                         # 应用入口与全局成就 Toast 容器
├── vite.config.ts                     # Vite 配置（base: './' 适配子路径）
└── src/
    ├── main.ts                        # 顶层大厅与游戏挂载/卸载路由
    ├── style.css                      # 游戏大厅与全局成就弹窗样式
    ├── hub/
    │   ├── achievements.ts            # 跨游戏 20 项成就系统与 Toast 通知
    │   └── hub.ts                     # ARCADE HUB 双游戏选择大厅
    └── games/
        ├── neon-protocol/             # 游戏一：霓虹协议（独立模块）
        └── drunken-gambit/            # 游戏二：酒馆女神的酒诡（独立模块）
```

---

## 本地运行指南

```bash
# 1. 克隆仓库
git clone https://github.com/lingwuzeng3/AI-Project.git
cd AI-Project

# 2. 安装依赖
npm install

# 3. 启动本地开发服务器
npm run dev
```

浏览器访问：`http://localhost:5173/`

### 生产构建

```bash
npm run build
npm run preview
```

---

## 在线部署指南

### 方式一：GitHub Pages（已内置自动部署）
1. 确保仓库为 **Public**（公开仓库免费使用 GitHub Pages）。
2. 进入仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 推送 `main` 分支后自动部署，访问：`https://lingwuzeng3.github.io/AI-Project/`

### 方式二：Vercel / Cloudflare Pages / Netlify（免费支持私有仓库）
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
