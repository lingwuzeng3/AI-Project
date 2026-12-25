# NEON PROTOCOL // 霓虹协议

一款基于 **Vite + TypeScript + HTML5 Canvas + Web Audio API** 打造的暗黑战术风网页肉鸽幸存者游戏。零后端依赖，纯静态打包即可部署到任意托管平台。

---

## 核心特性

- **清晰的三色战术视觉体系**：冷青/冰蓝代表己方与友军弹幕，猩红/警示橙代表敌方与危险弹幕（置顶渲染），金色专用于碎片、精英与超武进化。
- **3 种作战模式 + 6 档威胁等级（THREAT LV.0 ~ LV.5）**：
  - **标准协议（10 分钟）** / **极速狂潮（3 分钟）** / **炼狱过载（高难）**
  - 威胁等级最高 **LV.5 终焉**（积分与碎片最高 **3.4x**）。
- **动态地图机制与高压敌人 AI**：
  - **轨道轰炸红圈**：定时锁定玩家位置生成充能红圈，杜绝站桩挂机。
  - **风险祭坛（血祭 / 贪婪 / 试炼信标）**：圈内驻留 2.6 秒激活高风险高回报局内增益或双精英试炼。
  - **围杀环事件**：定期 360° 包围圈压缩，逼迫冲刺突围或消弹波清场。
  - **多样敌种 & 狂暴 Boss**：狙击手（红线激光预警）、自爆虫、冲锋怪、护盾干扰者（加速光环）以及半血狂暴的 4 位 Boss。
- **6 主动武器 + 6 被动芯片 + 6 种超武进化**：满级武器（Lv.5）搭配对应被动芯片，即可通过宝箱或升级触发超武进化。
- **3 个主动战斗技能** + **局外永久强化商店** + **本地 Top 20 历史排行榜** + **Web Audio 实时合成音效/BGM**。

---

## 操作指南

| 按键 | 功能 |
| :--- | :--- |
| `W / A / S / D` 或 `方向键` | 移动机体 |
| `鼠标左键` / `Space` / `Shift` | **相位冲刺**（无敌帧 + 穿刺伤害） |
| `Q` / `鼠标右键` | **过载消弹波**（大范围清除敌方弹幕 + 击退伤害） |
| `E` | **矩阵超频**（5 秒爆发攻速 / 伤害 / 移速） |
| `R` | 切换 **智能自动瞄准 / 鼠标定向瞄准** |
| `1 / 2 / 3` | 升级三选一快捷选择 |
| `Esc` | 暂停 / 查看当前属性与超武合成路线 |
| `M` | 快捷开关电子 BGM |

---

## 本地运行指南

### 环境要求

- [Node.js](https://nodejs.org/) `>= 18`（推荐 `20 LTS` 或更高版本）
- `npm` `>= 9`

### 启动步骤

```bash
# 1. 克隆仓库
git clone https://github.com/lingwuzeng3/AI-Project.git
cd AI-Project

# 2. 安装依赖
npm install

# 3. 启动本地开发服务器（默认端口 5173）
npm run dev
```

启动后在浏览器访问：`http://localhost:5173/`

### 生产构建与本地预览

```bash
# 类型检查并打包到 dist/ 目录
npm run build

# 本地预览生产构建产物
npm run preview
```

---

## 在线部署指南

本项目构建产物为纯静态文件（`dist/` 目录，且已在 `vite.config.ts` 中配置 `base: './'` 相对路径），可无缝部署至任意静态托管平台。

### 方式一：GitHub Pages 自动部署（推荐，已内置工作流）

仓库已内置 [.github/workflows/deploy.yml](.github/workflows/deploy.yml)，推送至 `main` 分支即自动构建发布：

1. 打开 GitHub 仓库页面：**Settings** → **Pages**。
2. 在 **Build and deployment** → **Source** 中选择 **GitHub Actions**。
3. 保存后，在 **Actions** 页面等待 `Deploy to GitHub Pages` 工作流运行完成（或手动点击 `Run workflow`）。
4. 部署完成后即可通过以下地址在线游玩：
   - `https://lingwuzeng3.github.io/AI-Project/`

### 方式二：Vercel 一键部署

1. 登录 [Vercel](https://vercel.com/) 并点击 **Add New → Project**。
2. 导入 `lingwuzeng3/AI-Project` 仓库。
3. Vercel 会自动识别 Vite 框架，确认以下配置后点击 **Deploy**：
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

### 方式三：Cloudflare Pages / Netlify

- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Node version**: `20`

### 方式四：自有服务器（Nginx 静态托管）

1. 本地执行 `npm run build` 生成 `dist/` 目录。
2. 将 `dist/` 目录内的所有文件上传至服务器（例如 `/var/www/neon-protocol`）。
3. 配置 Nginx 指向该目录：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/neon-protocol;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

---

## 目录结构

```text
├── .github/workflows/deploy.yml  # GitHub Pages 自动构建部署工作流
├── index.html                    # 页面入口与 HUD / 弹窗结构
├── vite.config.ts                # Vite 配置（base: './' 适配子路径部署）
└── src/
    ├── main.ts                   # 主循环与输入事件绑定
    ├── style.css                 # 暗黑战术风 UI 样式与自适应布局
    └── game/
        ├── types.ts              # 完整 TypeScript 类型定义
        ├── data.ts               # 角色、武器、被动、超武、模式与威胁等级配置
        ├── save.ts               # localStorage 存档、局外商店与排行榜持久化
        ├── audio.ts              # Web Audio API 实时合成 SFX 与电子 BGM
        ├── engine.ts             # 战斗核心循环、波次、祭坛、轰炸区与 Boss AI
        ├── renderer.ts           # HTML5 Canvas 2D 高对比渲染器
        └── ui.ts                 # HUD、商店、图鉴、排行榜与升级弹窗控制
```
