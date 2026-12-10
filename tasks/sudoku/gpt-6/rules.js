(function (global) {
  "use strict";

  const SIZE = 9;
  const CELL_COUNT = SIZE * SIZE;
  const DIGITS = Array.from({ length: SIZE }, (_, index) => index + 1);
  const FULL_MASK = (1 << SIZE) - 1;
  const indices = Array.from({ length: CELL_COUNT }, (_, index) => index);
  const rowOf = (index) => Math.floor(index / SIZE);
  const columnOf = (index) => index % SIZE;
  const boxOf = (index) => 3 * Math.floor(rowOf(index) / 3) + Math.floor(columnOf(index) / 3);
  const makeUnits = (identify) => DIGITS.map((digit) => indices.filter((i) => identify(i) === digit - 1));
  const ROWS = makeUnits(rowOf);
  const COLUMNS = makeUnits(columnOf);
  const BOXES = makeUnits(boxOf);
  const UNITS = [...ROWS, ...COLUMNS, ...BOXES];
  const PEERS = indices.map((index) => [...new Set([
    ...ROWS[rowOf(index)], ...COLUMNS[columnOf(index)], ...BOXES[boxOf(index)]
  ])].filter((peer) => peer !== index));

  const bit = (digit) => 1 << (digit - 1);
  const digitOf = (singleBit) => 32 - Math.clz32(singleBit);
  const bitCounts = new Uint8Array(FULL_MASK + 1);
  for (let mask = 1; mask <= FULL_MASK; mask++) {
    bitCounts[mask] = bitCounts[mask >> 1] + (mask & 1);
  }
  const countBits = (mask) => bitCounts[mask];

  function isBoard(board) {
    return Array.isArray(board) && board.length === CELL_COUNT &&
      indices.every((index) => Number.isInteger(board[index]) && board[index] >= 0 && board[index] <= SIZE);
  }

  function conflicts(board) {
    const result = new Set();
    for (const unit of UNITS) {
      const first = Array(10).fill(-1);
      for (const index of unit) {
        const digit = board[index];
        if (!digit) continue;
        if (first[digit] === -1) {
          first[digit] = index;
        } else {
          result.add(first[digit]);
          result.add(index);
        }
      }
    }
    return result;
  }

  function candidateMask(board, index) {
    if (board[index]) return 0;
    let mask = FULL_MASK;
    for (const peer of PEERS[index]) {
      if (board[peer]) mask &= ~bit(board[peer]);
    }
    return mask;
  }

  function isComplete(board) {
    return isBoard(board) && board.every(Boolean) && conflicts(board).size === 0;
  }

  function shuffled(items, random = Math.random) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const rules = {
    SIZE, CELL_COUNT, DIGITS, FULL_MASK, ROWS, COLUMNS, BOXES, UNITS, PEERS,
    rowOf, columnOf, boxOf, bit, digitOf, countBits, isBoard, conflicts,
    candidateMask, isComplete, shuffled
  };
  if (typeof module === "object" && module.exports) module.exports = rules;
  else global.SudokuRules = rules;
})(globalThis);
