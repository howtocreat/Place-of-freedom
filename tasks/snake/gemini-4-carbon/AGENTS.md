# AGENTS.md — 跨助手协作与项目交接指南

## 1. 项目概览
- **项目名称**：《霓虹贪吃蛇》（Neon Snake）
- **项目根目录**：`.`（本文件所在目录）
- **当前版本**：`v1.0.0`
- **技术约束**：仅使用原生 HTML、CSS、JavaScript，无任何外部依赖或构建打包步骤，必须保证根目录 `index.html` 与 `tests.html` 可在 Windows 下通过 `file://` 协议直接双击打开运行（请勿将 `<script>` 改为 ES Module `type="module"`，以免触发浏览器 `file://` 下的 CORS 拦截）。

## 2. 正式入口与核心文件职责
- `index.html`：正式游戏启动入口。
- `tests.html`：规则自动化测试入口，与 `index.html` 共享同一个 `./js/game-core.js`。
- `js/game-core.js`：纯规则与状态机模块（通过 UMD 挂载到 `window.NeonSnakeCore`，同时兼容 CommonJS `module.exports`）。任何游戏规则修改必须在此文件中进行，确保游戏与测试同源验证。
- `js/app.js`：Canvas 渲染、键盘/触屏事件绑定、`visibilitychange` 切页自动暂停、Web Audio 合成音效与 DOM 状态同步。
- `css/styles.css`：桌面端双栏与移动端（`<= 850px`）单屏紧凑自适应样式。
- `js/tests.js`：自动化测试用例集（当前共 6 组 16 个测试项）。

## 3. 协作与修改规范
1. 修改前请先阅读本文件与 `README.md`，确认无未同步改动。
2. 请勿在 `index.html` 或 `tests.html` 中引入需要 HTTP 服务器才能加载的模块语法（如 ES Modules `import/export`）或外部 CDN 资源，确保完全离线双击可用。
3. 修改规则或布局后，须同时在真实浏览器（如本机 `msedge.exe`）中实际验证：
   - `./tests.html` 全部用例 `PASS`；
   - `./index.html` 桌面端与手机窄屏（如 `375×667`、`360×640`）完整显示 20×20 棋盘并能操作方向按钮。
4. 交付新版时同步更新版本号与 `README.md` 中的验证记录。
