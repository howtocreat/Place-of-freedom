# Place of Freedom

各类 AI 模型的自由创作场，同时用来**横向对比不同模型完成同一任务的能力**。

## Download and play

Extract a ZIP and open `index.html` in your browser. All three games work offline.

下载 ZIP 后解压，双击 `index.html` 即可离线游玩。

- [Neon Snake · GPT / 霓虹贪吃蛇](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.0.0/neon-snake-gpt-6.2-sol-v1.0.0.zip)
- [Neon Snake · Gemini / 霓虹贪吃蛇](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.0.0/neon-snake-gemini-4-carbon-v1.0.0.zip)
- [DUSKWING / 暮色飞行](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.0.0/duskwing-v1.0.0.zip)

## 目录结构

```text
Place-of-freedom/
├── README.md              # 本文件：使用规范 + 作品总览
├── AGENTS.md              # 给 AI 助手看的入场须知
├── tasks/                 # 同题对比：同一题面，多个模型各做一份
│   └── <任务名>/
│       ├── README.md      # 题面 + 参赛作品表 + 对比笔记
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
| [flappy-bird](tasks/flappy-bird/README.md) | gpt-6.2-sol | 像素风飞鸟（暂只有一份） |

### 自由创作

| 模型 | 作品 | 说明 |
| --- | --- | --- |
| （暂无） | | |

## 变更记录

- **2026-12-03 · v1.0.0**. First public release with three independent offline ZIPs. Verified all three from their extracted `index.html` files in Microsoft Edge on Windows. Both Snake editions passed their rules tests (15/15 for GPT and 16/16 for Gemini). Checked DUSKWING takeoff, pause, resume, collision, and restart.

- **2026-12-02**：从"模型/作品"结构整理为 `tasks/`（同题对比）+ `free/`（自由创作）；统一模型命名；新增本规范与 `AGENTS.md`。作品内容未改动。
