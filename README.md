# Place of Freedom

An offline browser arcade with 14 playable versions across 12 game types, made by different AI models. [Download the all-games ZIP](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.2.0/place-of-freedom-all-games-v1.2.0.zip), extract it, and open `index.html` in your browser.

各类 AI 模型的自由创作场，同时用来**横向对比不同模型完成同一任务的能力**。

## 下载与游玩

下载 [v1.2.0 全游戏 ZIP](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.2.0/place-of-freedom-all-games-v1.2.0.zip)，完整解压后，用浏览器打开根目录的 `index.html`。12 类游戏共 14 个可玩版本，解压后可以断网游玩，无需安装或启动服务器。各游戏的操作方式见游戏界面及作品说明。校验值见 [v1.2.0 Release](https://github.com/howtocreat/Place-of-freedom/releases/tag/v1.2.0)。

从本地项目游玩时，也可以双击根目录的 `index.html`。想直接打开某款游戏时，可进入 `tasks/<任务名>/`，双击 `Play.html` 或 `Play - <模型名>.html`。

原有单款 ZIP 仍可从 [v1.1.0 发布页](https://github.com/howtocreat/Place-of-freedom/releases/tag/v1.1.0)下载。

## 目录结构

```text
Place-of-freedom/
├── index.html             # 离线游戏合集启动页
├── README.md              # 本文件：使用规范 + 作品总览
├── AGENTS.md              # 给 AI 助手看的入场须知
├── tasks/                 # 同题对比：同一题面，多个模型各做一份
│   └── <任务名>/
│       ├── README.md      # 题面 + 参赛作品表 + 对比笔记
│       ├── Play*.html     # 双击启动，每个模型版本一个入口
│       └── <模型名>/       # 某个模型的作品（独立、可单独运行）
└── free/                  # 自由创作：不给题，模型自己发挥
    └── <模型名>/
        └── <作品名>/
```

## 命名规范

| 对象 | 规则 | 示例 |
| --- | --- | --- |
| 任务名 | 小写英文 + 连字符，描述"做什么" | `snake`、`flappy-bird`、`todo-app` |
| 模型名 | 小写英文 + 连字符：`系列-版本-变体` | `gpt-6.2-sol`、`gemini-4-carbon`、`claude-opus-5.5` |
| 作品名（free） | 小写英文 + 连字符 | `pixel-clock` |

同一模型同题做多次（不同推理强度、不同工具或重做），加后缀区分：`gpt-6.2-sol-high`、`gpt-6.2-sol-v2`。

## 新增一次同题对比

1. 在 `tasks/` 下新建任务文件夹，**先写好 `README.md` 里的题面**（可直接复制下方模板）。
2. 把题面原样发给各个模型，要求作品放在 `tasks/<任务名>/<模型名>/`。
3. 每个作品完成后，在任务 `README.md` 的作品表里补一行。
4. 看完对比后，把结论写进任务 `README.md` 的"对比笔记"。

任务 `README.md` 模板：

```markdown
# <任务名>

## 题面
（发给模型的原始 prompt，原样粘贴，不要事后改）

## 作品
| 模型 | 工具 | 日期 | 入口 | 自测结果 | 备注 |
| --- | --- | --- | --- | --- | --- |

## 对比笔记
（完成度、规则准确度、视觉、代码结构、测试、有无 bug……）
```

## 新增一份自由创作

直接放进 `free/<模型名>/<作品名>/`，并在下方"作品总览"的自由创作表里补一行。

## 公平对比的基本规则

- **题面一致**：同一任务所有模型拿到的 prompt 完全相同；追问或补充要求写进备注。
- **作品自包含**：每个作品文件夹独立可运行，不引用其他作品或上级目录的文件。
- **保留原貌**：作品交付后不再手动修改。确需修 bug 或重做，另开文件夹（如 `-v2`）或在备注里写清楚改了什么。
- **记录环境**：工具（Codex / Antigravity / 网页聊天等）、推理强度、日期写进作品表。
- 作品内部有自己的 `README.md` 时，以作品自述为准；本层文档只负责索引和对比。

## 作品总览

### 同题对比

| 任务 | 参赛模型 | 说明 |
| --- | --- | --- |
| [snake](tasks/snake/README.md) | gemini-4-carbon、gpt-6.2-sol | 霓虹贪吃蛇，双模式 + 规则测试页 |
| [flappy-bird](tasks/flappy-bird/README.md) | gpt-6.2-sol、gemini-4-neon | 暮色飞行与云端飞鸟 |
| [tank-trouble](tasks/tank-trouble/README.md) | gpt-6.2-sol | Shell Circuit，离线迷宫弹射坦克、人机与 2–3 人同屏 |
| [spider-solitaire](tasks/spider-solitaire/README.md) | gpt-6.2-sol | 蜘蛛纸牌，三种花色难度与离线规则测试 |
| [minesweeper](tasks/minesweeper/README.md) | gpt-6 | 离线扫雷，三种标准难度、自定义棋盘、双主题与规则测试页 |
| [sudoku](tasks/sudoku/README.md) | gpt-6 | 离线数独，四档唯一解随机出题、笔记联动、存档与规则测试页 |
| [gomoku](tasks/gomoku/README.md) | gpt-6 | 拾伍五子棋，三档 AI、本地双人、黑棋禁手与复盘 |
| [breakout](tasks/breakout/README.md) | gpt-6 | 余烬打砖块，六关加速循环、六种道具与离线规则测试页 |
| [2048](tasks/2048/README.md) | gpt-6.2-sol | 叠序，4×4 / 5×5 双棋盘、双主题与离线规则测试 |
| [tetris](tasks/tetris/README.md) | gpt-6.2-sol | Stackline，现代落块规则、三种模式与离线规则测试页 |
| [xiangqi](tasks/xiangqi/README.md) | gpt-6 | 河界中国象棋，四档离线 AI、本地双人、FEN 与规则战术测试 |
| [chess](tasks/chess/README.md) | gpt-6 | 国际象棋，四档离线 AI、本地双人及规则测试 |

### 自由创作

| 模型 | 作品 | 说明 |
| --- | --- | --- |
| （暂无） | | |

## 变更记录

- **2026-12-10 · v1.2.0** 首次将 12 类游戏的 14 个可玩版本放入一个 ZIP，新增根目录 `index.html`。Windows Edge 158 从解压目录离线验证了全部入口及返回首页，13 套内置规则测试共 306 项通过。此次验证覆盖 Windows Edge，其他浏览器和移动设备尚未实测。
- **2026-12-10** 为 `tasks/` 下 12 款游戏添加 14 个离线启动入口，贪吃蛇和 Flappy Bird 各有两个模型入口。已核对实际目标文件，并在 Windows Edge 中用占位页验证全部离线跳转。
- **2026-12-04 · v1.1.0** 新增《云端飞鸟》下载，共发布四个离线 ZIP。四款游戏均通过 Windows Edge 离线实测，三套规则测试共 43 项全部通过。
- **2026-12-03 · v1.0.0** 首次发布三个离线 ZIP。Windows Edge 验证了两个贪吃蛇版本的规则测试和《暮色飞行》的起飞、暂停、继续、碰撞及重开。
- **2026-12-02**：从"模型/作品"结构整理为 `tasks/`（同题对比）+ `free/`（自由创作）；统一模型命名；新增本规范与 `AGENTS.md`。作品内容未改动。
