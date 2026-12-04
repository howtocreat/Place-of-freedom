# Place of Freedom

A collection of offline browser games created by different AI models. The collection includes two independent takes on Snake and two pipe-dodging games.

## Download and play

Download a ZIP from the [v1.1.0 release](https://github.com/howtocreat/Place-of-freedom/releases/tag/v1.1.0), extract the entire archive, and open `index.html` in your browser. All four games run offline and use Simplified Chinese interfaces.

- **Neon Snake · GPT** has Classic and Challenge modes. Use the arrow keys, WASD, or the on-screen controls. [Download ZIP](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.1.0/neon-snake-gpt-6.2-sol-v1.1.0.zip) · [Source and tests](tasks/snake/gpt-6.2-sol/)
- **Neon Snake · Gemini** is a separate two-mode implementation with synthesized sound. [Download ZIP](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.1.0/neon-snake-gemini-4-carbon-v1.1.0.zip) · [Source and tests](tasks/snake/gemini-4-carbon/)
- **DUSKWING** is a pixel-art flying game. Press Space or Up, or click or tap the playfield, to flap. [Download ZIP](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.1.0/duskwing-v1.1.0.zip) · [Source and controls](tasks/flappy-bird/gpt-6.2-sol/)
- **云端飞鸟 · Gemini** has three difficulty levels, changing skies, and four bird colors. Press Space, Up, or W to flap, or click or tap the playfield. [Download ZIP](https://github.com/howtocreat/Place-of-freedom/releases/download/v1.1.0/flappy-bird-gemini-4-neon-v1.1.0.zip) · [Source and tests](tasks/flappy-bird/gemini-4-neon/)

## Compare the implementations

- [Snake](tasks/snake/README.md) records the shared rules, both submissions, and their tests.
- [Flappy Bird-style games](tasks/flappy-bird/README.md) lists DUSKWING and the Gemini submission, 云端飞鸟, with their game entry points.
- [Free creations](free/README.md) is reserved for work created without a shared brief.

## Contributing a submission

Use `tasks/<task>/<model>/` for a shared brief and `free/<model>/<project>/` for a free creation. Use lowercase, hyphenated names such as `snake` or `gpt-6.2-sol`. Give a new run its own folder when the model, settings, or implementation changes.

1. Add the task brief verbatim to `tasks/<task>/README.md` and give each model the same brief.
2. Keep each submission self-contained and independent of other submissions and parent directories.
3. Add a submission README with launch instructions, test results, and known limits. Record the model, tool, date, entry point, and checks in the task index or in the free-creations index.
4. Preserve delivered entries and put subsequent revisions in a new folder. Record differences such as tool, reasoning settings, or manual edits in the comparison notes.

See [contributor instructions](AGENTS.md).

## Changelog

- **2026-12-04 · v1.1.0.** Packaged the Gemini submission, 云端飞鸟, alongside the other three games. Verified offline play from all four extracted archives in Microsoft Edge on Windows. The three rules suites passed all 43 checks.
- **2026-12-04.** Added the Gemini submission to the Flappy Bird-style comparison. Verified all 12 rules checks, mode selection, takeoff, pause, resume, collision, and restart from local files in Microsoft Edge on Windows.

- **2026-12-03 · v1.0.0.** Published three offline ZIPs. The extracted games ran in Microsoft Edge on Windows. The Snake suites passed 15/15 and 16/16 checks. DUSKWING passed takeoff, pause, resume, collision, and restart checks.
- **2026-12-02.** Organized shared briefs under `tasks/` and free creations under `free/`, and added naming and contribution guidance.
