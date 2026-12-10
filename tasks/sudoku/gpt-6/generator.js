(function (global) {
  "use strict";

  const node = typeof module === "object" && module.exports;
  const rules = node ? require("./rules.js") : global.SudokuRules;
  const solver = node ? require("./solver.js") : global.SudokuSolver;
  const logic = node ? require("./logic.js") : global.SudokuLogic;

  const DIFFICULTIES = Object.freeze({
    easy: Object.freeze({ label: "入门", min: 42, max: 46 }),
    normal: Object.freeze({ label: "普通", min: 34, max: 38 }),
    hard: Object.freeze({ label: "困难", min: 29, max: 32 }),
    expert: Object.freeze({ label: "专家", min: 24, max: 28 })
  });

  function logicBand(rating) {
    if (!rating.solved) return "expert";
    if (rating.hardest >= 3) return "hard";
    return rating.hardest === 2 ? "normal" : "easy";
  }

  function* generateSteps(difficulty, random = Math.random) {
    if (!Object.hasOwn(DIFFICULTIES, difficulty)) throw new RangeError("Unknown sudoku difficulty");
    const { min, max } = DIFFICULTIES[difficulty];
    const target = min + Math.floor(random() * (max - min + 1));

    // Each yield lets the caller return to the browser between independent checks.
    for (;;) {
      const solution = solver.solve(Array(rules.CELL_COUNT).fill(0), random);
      const puzzle = solution.slice();
      let clues = puzzle.length;
      for (const index of rules.shuffled(puzzle.map((_, index) => index), random)) {
        if (puzzle[index] === 0) continue;
        puzzle[index] = 0;
        if (solver.countSolutions(puzzle) === 1) {
          clues--;
          if (clues <= target) {
            const rating = logic.analyze(puzzle);
            if (logicBand(rating) === difficulty) return { puzzle, solution, difficulty, clues };
          }
          if (clues === min) break;
        } else {
          puzzle[index] = solution[index];
        }
        yield;
      }
      yield;
    }
  }

  function generate(difficulty, random) {
    const steps = generateSteps(difficulty, random);
    let step = steps.next();
    while (!step.done) step = steps.next();
    return step.value;
  }

  const generator = { DIFFICULTIES, logicBand, generateSteps, generate };
  if (node) module.exports = generator;
  else global.SudokuGenerator = generator;
})(globalThis);
