(function () {
  "use strict";

  const PRESETS = Object.freeze({
    beginner: Object.freeze({ width: 9, height: 9, mines: 10 }),
    intermediate: Object.freeze({ width: 16, height: 16, mines: 40 }),
    expert: Object.freeze({ width: 30, height: 16, mines: 99 }),
  });

  function boundedInteger(value, minimum, maximum, fallback) {
    const number = typeof value === "number" || (typeof value === "string" && value.trim())
      ? Number(value)
      : NaN;
    return Number.isFinite(number)
      ? Math.max(minimum, Math.min(maximum, Math.trunc(number)))
      : fallback;
  }

  function normalizeCustom({ width, height, mines } = {}) {
    width = boundedInteger(width, 9, 30, PRESETS.beginner.width);
    height = boundedInteger(height, 9, 24, PRESETS.beginner.height);
    const maxMines = width * height - 1;
    mines = boundedInteger(mines, 1, maxMines, PRESETS.beginner.mines);
    return { width, height, mines, maxMines };
  }

  function neighbors(index, width, height) {
    const x = index % width;
    const y = Math.floor(index / width);
    const indices = [];
    for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row++) {
      for (let col = Math.max(0, x - 1); col <= Math.min(width - 1, x + 1); col++) {
        const adjacent = row * width + col;
        if (adjacent !== index) indices.push(adjacent);
      }
    }
    return indices;
  }

  class Game {
    constructor(config = PRESETS.beginner, random = Math.random) {
      const { width, height, mines } = normalizeCustom(config);
      this.width = width;
      this.height = height;
      this.mineCount = mines;
      this.random = random;
      this.phase = "ready";
      this.flagCount = 0;
      this.openCount = 0;
      this.exploded = -1;
      this.cells = Array.from({ length: width * height }, (_, index) => ({
        mine: false,
        count: 0,
        open: false,
        mark: "none",
        adjacent: neighbors(index, width, height),
      }));
    }

    get remainingMines() {
      return this.mineCount - this.flagCount;
    }

    get finished() {
      return this.phase === "won" || this.phase === "lost";
    }

    plantMines(first) {
      const safe = new Set([first, ...this.cells[first].adjacent]);
      if (this.mineCount > this.cells.length - safe.size) {
        safe.clear();
        safe.add(first);
      }

      const candidates = [];
      for (let index = 0; index < this.cells.length; index++) {
        if (!safe.has(index)) candidates.push(index);
      }
      for (let index = 0; index < this.mineCount; index++) {
        const selected = index + Math.floor(this.random() * (candidates.length - index));
        [candidates[index], candidates[selected]] = [candidates[selected], candidates[index]];
        const mine = this.cells[candidates[index]];
        mine.mine = true;
        for (const adjacent of mine.adjacent) this.cells[adjacent].count++;
      }
      this.phase = "playing";
    }

    mark(index, questions = true) {
      const cell = this.cells[index];
      if (this.finished || !cell || cell.open) return "none";

      if (cell.mark === "none") {
        cell.mark = "flag";
        this.flagCount++;
      } else if (cell.mark === "flag") {
        cell.mark = questions ? "question" : "none";
        this.flagCount--;
      } else {
        cell.mark = "none";
      }
      return "mark";
    }

    clearQuestions() {
      for (const cell of this.cells) {
        if (cell.mark === "question") cell.mark = "none";
      }
    }

    reveal(index) {
      const cell = this.cells[index];
      if (this.finished || !cell || cell.open || cell.mark === "flag") return "none";
      if (this.phase === "ready") this.plantMines(index);
      return this.openTargets([index]);
    }

    chordTargets(index) {
      const cell = this.cells[index];
      if (this.phase !== "playing" || !cell?.open || cell.count === 0) return [];
      return cell.adjacent.filter((adjacent) => {
        const neighbor = this.cells[adjacent];
        return !neighbor.open && neighbor.mark !== "flag";
      });
    }

    chord(index) {
      const targets = this.chordTargets(index);
      if (targets.length === 0) return "none";

      const cell = this.cells[index];
      const flags = cell.adjacent.filter((adjacent) => this.cells[adjacent].mark === "flag");
      return flags.length === cell.count ? this.openTargets(targets) : "none";
    }

    openTargets(targets) {
      const queue = [];
      const enqueue = (index) => {
        const cell = this.cells[index];
        if (cell.open || cell.mine || cell.mark === "flag") return;
        cell.open = true;
        cell.mark = "none";
        queue.push(index);
      };

      for (const index of targets) enqueue(index);
      for (let cursor = 0; cursor < queue.length; cursor++) {
        const cell = this.cells[queue[cursor]];
        if (cell.count === 0) {
          for (const adjacent of cell.adjacent) enqueue(adjacent);
        }
      }
      this.openCount += queue.length;

      const exploded = targets.find((index) => this.cells[index].mine);
      if (exploded !== undefined) {
        this.exploded = exploded;
        this.phase = "lost";
        return "loss";
      }
      if (this.openCount === this.cells.length - this.mineCount) {
        this.phase = "won";
        for (const cell of this.cells) {
          if (cell.mine) cell.mark = "flag";
        }
        this.flagCount = this.mineCount;
        return "win";
      }
      return queue.length > 1 ? "expand" : "open";
    }
  }

  const rules = { Game, PRESETS, normalizeCustom, neighbors };
  if (typeof module === "object" && module.exports) {
    module.exports = rules;
  } else {
    globalThis.MinesweeperRules = rules;
  }
}());
