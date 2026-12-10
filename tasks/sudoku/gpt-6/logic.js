(function (global) {
  "use strict";

  const rules = typeof module === "object" && module.exports ? require("./rules.js") : global.SudokuRules;
  const { DIGITS, UNITS, PEERS, BOXES, ROWS, COLUMNS, rowOf, columnOf, boxOf, bit, countBits, digitOf } = rules;

  function findSingle(masks) {
    const naked = masks.findIndex((mask) => countBits(mask) === 1);
    if (naked >= 0) return { index: naked, digit: digitOf(masks[naked]), technique: 1 };

    for (const unit of UNITS) {
      let seen = 0;
      let repeated = 0;
      for (const index of unit) {
        repeated |= seen & masks[index];
        seen |= masks[index];
      }
      const unique = seen & ~repeated;
      if (!unique) continue;
      const flag = unique & -unique;
      return { index: unit.find((index) => masks[index] & flag), digit: digitOf(flag), technique: 2 };
    }
    return null;
  }

  function eliminate(masks, unit, flag, exclude) {
    let changed = false;
    for (const index of unit) {
      if ((masks[index] & flag) && !exclude(index)) {
        masks[index] &= ~flag;
        changed = true;
      }
    }
    return changed;
  }

  function lockedCandidates(masks) {
    for (let box = 0; box < BOXES.length; box++) {
      for (const digit of DIGITS) {
        const flag = bit(digit);
        const locations = BOXES[box].filter((index) => masks[index] & flag);
        if (locations.length < 2) continue;
        const row = rowOf(locations[0]);
        if (locations.every((index) => rowOf(index) === row) &&
            eliminate(masks, ROWS[row], flag, (index) => boxOf(index) === box)) return true;
        const column = columnOf(locations[0]);
        if (locations.every((index) => columnOf(index) === column) &&
            eliminate(masks, COLUMNS[column], flag, (index) => boxOf(index) === box)) return true;
      }
    }
    for (const line of [...ROWS, ...COLUMNS]) {
      for (const digit of DIGITS) {
        const flag = bit(digit);
        const locations = line.filter((index) => masks[index] & flag);
        if (locations.length < 2) continue;
        const box = boxOf(locations[0]);
        if (locations.every((index) => boxOf(index) === box) &&
            eliminate(masks, BOXES[box], flag, (index) => locations.includes(index))) return true;
      }
    }
    return false;
  }

  function nakedPair(masks) {
    for (const unit of UNITS) {
      for (const index of unit) {
        const pair = masks[index];
        if (countBits(pair) !== 2) continue;
        const matches = unit.filter((cell) => masks[cell] === pair);
        if (matches.length === 2 && eliminate(masks, unit, pair, (cell) => matches.includes(cell))) {
          return true;
        }
      }
    }
    return false;
  }

  function analyze(board, firstMoveOnly = false) {
    const masks = board.map((_, index) => rules.candidateMask(board, index));
    let remaining = board.filter((digit) => !digit).length;
    let hardest = 1;
    while (remaining) {
      const move = findSingle(masks);
      if (move) {
        hardest = Math.max(hardest, move.technique);
        if (firstMoveOnly) return { ...move, technique: hardest };
        masks[move.index] = 0;
        const flag = bit(move.digit);
        for (const peer of PEERS[move.index]) masks[peer] &= ~flag;
        remaining--;
      } else if (lockedCandidates(masks)) {
        hardest = Math.max(hardest, 3);
      } else if (nakedPair(masks)) {
        hardest = 4;
      } else {
        return firstMoveOnly ? null : { solved: false, hardest, remaining };
      }
    }
    return firstMoveOnly ? null : { solved: true, hardest, remaining };
  }

  const logic = { analyze, findHint: (board) => analyze(board, true) };
  if (typeof module === "object" && module.exports) module.exports = logic;
  else global.SudokuLogic = logic;
})(globalThis);
