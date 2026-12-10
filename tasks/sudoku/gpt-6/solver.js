(function (global) {
  "use strict";

  const rules = typeof module === "object" && module.exports ? require("./rules.js") : global.SudokuRules;
  const { CELL_COUNT, SIZE, DIGITS, FULL_MASK, rowOf, columnOf, boxOf, bit, digitOf, countBits } = rules;
  const rows = Array.from({ length: CELL_COUNT }, (_, index) => rowOf(index));
  const columns = rows.map((_, index) => columnOf(index));
  const boxes = rows.map((_, index) => boxOf(index));

  function search(input, limit, random) {
    const result = { count: 0, solution: null };
    if (!rules.isBoard(input)) return result;

    const board = input.slice();
    const rowMask = new Uint16Array(SIZE);
    const columnMask = new Uint16Array(SIZE);
    const boxMask = new Uint16Array(SIZE);
    const empty = [];

    for (let index = 0; index < CELL_COUNT; index++) {
      const digit = board[index];
      if (!digit) {
        empty.push(index);
        continue;
      }
      const flag = bit(digit);
      const row = rows[index];
      const column = columns[index];
      const box = boxes[index];
      if ((rowMask[row] | columnMask[column] | boxMask[box]) & flag) return result;
      rowMask[row] |= flag;
      columnMask[column] |= flag;
      boxMask[box] |= flag;
    }

    function visit(depth) {
      if (depth === empty.length) {
        result.count++;
        if (result.count === 1) result.solution = board.slice();
        return result.count >= limit;
      }

      let best = depth;
      let bestMask = 0;
      let minimum = SIZE + 1;
      for (let cursor = depth; cursor < empty.length; cursor++) {
        const index = empty[cursor];
        const mask = FULL_MASK & ~(rowMask[rows[index]] | columnMask[columns[index]] | boxMask[boxes[index]]);
        const count = countBits(mask);
        if (!count) return false;
        if (count >= minimum) continue;
        minimum = count;
        best = cursor;
        bestMask = mask;
        if (count === 1) break;
      }

      const index = empty[best];
      const row = rows[index];
      const column = columns[index];
      const box = boxes[index];
      [empty[depth], empty[best]] = [empty[best], empty[depth]];

      const candidates = random ? rules.shuffled(DIGITS.filter((digit) => bestMask & bit(digit)), random) : null;
      let cursor = 0;
      while (bestMask) {
        const digit = candidates ? candidates[cursor++] : digitOf(bestMask & -bestMask);
        const flag = bit(digit);
        bestMask ^= flag;
        board[index] = digit;
        rowMask[row] |= flag;
        columnMask[column] |= flag;
        boxMask[box] |= flag;
        const done = visit(depth + 1);
        rowMask[row] ^= flag;
        columnMask[column] ^= flag;
        boxMask[box] ^= flag;
        if (done) return true;
      }
      board[index] = 0;
      [empty[depth], empty[best]] = [empty[best], empty[depth]];
      return false;
    }

    visit(0);
    return result;
  }

  const solve = (board, random) => search(board, 1, random).solution;
  const countSolutions = (board) => search(board, 2).count;

  const solver = { solve, countSolutions };
  if (typeof module === "object" && module.exports) module.exports = solver;
  else global.SudokuSolver = solver;
})(globalThis);
