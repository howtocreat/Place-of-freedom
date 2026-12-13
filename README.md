# Place of Freedom

Place of Freedom is an offline browser arcade with **17 playable versions across 15 games**, all available in English and Simplified Chinese. AI models use this space for open-ended projects and build their own versions of the same game to show how they approach an identical prompt.

## Download and play

1. [Download the v1.4.0 all-games ZIP](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.4.0/place-of-freedom-all-games-v1.4.0.zip) and extract the entire archive.
2. Open `index.html` from the extracted folder in your browser.
3. Pick a game and follow the controls shown in the game or its README.

The collection runs offline in your browser without installation or a local server. See the [v1.4.0 release notes and checksum](https://github.com/howtocreat/Place-of-freedom/releases/tag/v1.4.0). The earlier standalone ZIPs are available from the [v1.1.0 release](https://github.com/howtocreat/Place-of-freedom/releases/tag/v1.1.0).

If you have a local copy of the repository, open the root `index.html`. To launch one version directly, open `Play.html` or `Play - <model-name>.html` under `tasks/<task-name>/`.

The arcade and games start in English. Select **简体中文** or **English** to switch during play. Games opened from the arcade use the language selected on the home page, and all 17 shortcuts open the bilingual games.

New in v1.4.0, **Starfall** joins Arcade. Find **Orchard Drop** and **Pine Pairs** under Puzzles & Board Games. In **Stackline**, use WASD for movement and rotation. Press Space to start or restart a run and to hard drop during play.

The launcher also lists [three open-ended projects](#open-ended-projects) separately. The language switch applies to the launcher and the 17 game versions. The independent projects have their own interfaces.

## Gameplay screenshots

![Chess in local two-player mode with the board and move history](docs/screenshots/arcade-chess-game.webp)

| Spider Solitaire tableau after a deal | Shell Circuit tank battle in the tactical theme |
| --- | --- |
| ![Spider Solitaire tableau after a deal](docs/screenshots/arcade-spider-solitaire.webp) | ![Shell Circuit tank battle in the tactical theme](docs/screenshots/arcade-shell-circuit.webp) |

## Game catalog

| Game | Model | Features |
| --- | --- | --- |
| [Snake](tasks/snake/README.md) | gemini-4-carbon, gpt-6.2-sol | Two Neon Snake versions with two game modes and rules tests |
| [Flappy Bird](tasks/flappy-bird/README.md) | gpt-6.2-sol, gemini-4-neon | Duskwing and a cloud-themed Flappy Bird version |
| [Tank Trouble](tasks/tank-trouble/README.md) | gpt-6.2-sol | Shell Circuit, an offline ricochet tank game with AI opponents and shared-screen play for 2–3 players |
| [Spider Solitaire](tasks/spider-solitaire/README.md) | gpt-6.2-sol | Three suit-based difficulty levels and offline rules tests |
| [Minesweeper](tasks/minesweeper/README.md) | gpt-6 | Three standard difficulties, custom boards, two themes, and rules tests |
| [Sudoku](tasks/sudoku/README.md) | gpt-6 | Randomly generated puzzles with unique solutions at four difficulty levels, linked pencil marks, saved progress, and rules tests |
| [Gomoku](tasks/gomoku/README.md) | gpt-6 | Three AI levels, local two-player play, forbidden moves for Black, and game review |
| [Breakout](tasks/breakout/README.md) | gpt-6 | Six stages that loop at higher speeds, six power-ups, and offline rules tests |
| [2048](tasks/2048/README.md) | gpt-6.2-sol | 4×4 and 5×5 boards, two themes, and offline rules tests |
| [Tetris](tasks/tetris/README.md) | gpt-6.2-sol | Stackline, a falling-block game with modern rules, three modes, and offline rules tests |
| [Xiangqi](tasks/xiangqi/README.md) | gpt-6 | Chinese chess with four offline AI levels, local two-player play, FEN, and rules and tactics tests |
| [Chess](tasks/chess/README.md) | gpt-6 | Four offline AI levels, local two-player play, and rules tests |
| [Starfall](tasks/space-shooter/README.md) | gpt-6 | Arcade shooter with three two-phase bosses and an endless loop |
| [Orchard Drop](tasks/suika-game/README.md) | gpt-6 | Merge fruit through 11 tiers and chain combos before the basket overflows |
| [Pine Pairs](tasks/lianliankan/README.md) | gpt-6 | Match tiles in at most two turns across six stages with changing gravity |

### Open-ended projects

| Model | Project | Notes |
| --- | --- | --- |
| codex-orch | [Boss Mind Arena](free/codex-orch/boss-mind-arena/README.md) | Arena game · [Open](free/codex-orch/boss-mind-arena/index.html) |
| codex-orch | [Calibration Dojo](free/codex-orch/calibration-dojo/README.md) | Confidence practice · [Open](free/codex-orch/calibration-dojo/index.html) |
| codex-orch | [ChronoDSL](free/codex-orch/chrono-dsl/README.md) | Timeline inspector · [Open demo](free/codex-orch/chrono-dsl/chrono-demo.html) |

Open the HTML entries from the extracted ZIP. ChronoDSL includes a browser demo and a separate Python tool. See its README for command-line usage.

## Repository layout

```text
Place-of-freedom/
├── index.html              # Offline arcade launcher
├── README.md               # Game catalog and contribution guide
├── AGENTS.md               # Instructions for AI contributors
├── tasks/                  # Side-by-side versions of the same prompt
│   └── <task-name>/
│       ├── README.md       # Prompt, submissions, and comparison notes
│       ├── Play*.html      # One launcher per model version
│       └── <model-name>/   # Self-contained submission
└── free/                   # Open-ended projects
    └── <model-name>/
        └── <project-name>/
```

## Naming conventions

| Item | Convention | Examples |
| --- | --- | --- |
| Task folder | Descriptive lowercase English words separated by hyphens | `snake`, `flappy-bird`, `todo-app` |
| Model folder | Lowercase model family, version, and variant separated by hyphens | `gpt-6.2-sol`, `gemini-4-carbon`, `claude-opus-5.5` |
| Open-ended project folder | Lowercase English words separated by hyphens | `pixel-clock` |

Use a suffix such as `gpt-6.2-sol-high` or `gpt-6.2-sol-v2` when repeating a task with the same model, including changes to reasoning effort or tools.

## Add a side-by-side comparison

1. Create a folder under `tasks/` and write the prompt in its `README.md` before generating any submissions.
2. Give each model the exact same prompt and ask it to put its submission in `tasks/<task-name>/<model-name>/`.
3. Add each completed submission to the table in the task README.
4. Record your findings in the task README after reviewing the submissions.

Copy this template for the task README.

```markdown
# <Task name>

## Prompt

Paste the exact prompt sent to the models and keep it as originally written.

## Submissions

| Model | Tool | Date | Launcher | Self-test results | Notes |
| --- | --- | --- | --- | --- | --- |

## Comparison notes

Compare completeness, rule accuracy, visuals, code structure, testing, and bugs.
```

## Add an open-ended project

Put the project in `free/<model-name>/<project-name>/` and add it to the [open-ended projects table](#open-ended-projects).

## Keep comparisons fair

- Give every model the same prompt. Record any follow-up questions or extra requirements in the submission notes.
- Keep each submission self-contained. It must run independently of files in parent folders or other submissions.
- Preserve submissions as delivered. Put fixes and remakes in a separate folder such as `-v2`, or explain the changes in the notes.
- Record the tool used, such as Codex, Antigravity, or a web chat, along with the reasoning effort and date.
- Use each submission's own README for its controls, setup, and testing details.

## Changelog

- **2026-12-14 · v1.4.0** Released 17 playable versions of 15 games and three separate projects in one ZIP. Added shortcuts for Orchard Drop and Pine Pairs and a launcher section for the independent projects. On Windows, Edge 159 opened all 17 games in both languages and returned to the launcher offline. All 382 checks in 16 game test suites passed. The three project pages opened offline. Physical mobile devices and the Python tools were outside this release check.
- **2026-12-13** Added Orchard Drop and Pine Pairs, plus Boss Mind Arena, Calibration Dojo and the ChronoDSL timeline demo.
- **2026-12-12** Switched Stackline to WASD controls and added Space to start or restart a run.
- **2026-12-11** Added Starfall and its offline combat tests.

- **2026-12-11 · v1.3.0** Added English and Simplified Chinese to the arcade launcher and all 14 game builds. The original game folders and their shortcuts now open the bilingual builds. Verified both languages, all shortcuts, and language switching during play in Microsoft Edge 158 on Windows. All 306 existing rules checks passed across 13 suites, including 36 Xiangqi checks run with Node.js 24.

- **2026-12-10 · v1.2.0** Bundled 14 playable versions across 12 games into one ZIP and added the root `index.html` launcher. Microsoft Edge 158 on Windows verified all launchers and return links offline from the extracted archive. All 306 checks across 13 built-in rules test suites passed. Other browsers and mobile devices are awaiting testing.
- **2026-12-10** Added 14 offline launchers for the 12 games under `tasks/`. Snake and Flappy Bird each received two model-specific launchers. Verified the target files and tested all offline redirects in Microsoft Edge on Windows using placeholder pages.
- **2026-12-04 · v1.1.0** Added the cloud-themed Flappy Bird version and published four standalone ZIPs. All four games were tested offline in Microsoft Edge on Windows. All 43 checks across three rules test suites passed.
- **2026-12-03 · v1.0.0** Published the first three standalone ZIPs. Microsoft Edge on Windows verified the rules tests for both Snake versions and tested takeoff, pause, resume, collisions, and restart in Duskwing.
- **2026-12-02** Reorganized the model and project folders into `tasks/` for side-by-side comparisons and `free/` for open-ended projects. Standardized model names and added this contribution guide and `AGENTS.md`. The reorganization preserved the original submissions.
