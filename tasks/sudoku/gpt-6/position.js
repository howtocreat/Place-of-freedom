(function (global) {
  "use strict";

  const rules = typeof module === "object" && module.exports ? require("./rules.js") : global.SudokuRules;

  function start(puzzle) {
    return { board: puzzle.slice(), notes: Array(rules.CELL_COUNT).fill(0) };
  }

  function enter(position, puzzle, index, digit, pencil = false) {
    if (!Number.isInteger(index) || index < 0 || index >= rules.CELL_COUNT ||
        puzzle[index] || !Number.isInteger(digit) || digit < 0 || digit > rules.SIZE) return position;

    const { board, notes } = position;
    if (pencil && digit) {
      if (board[index]) return position;
      const nextNotes = notes.slice();
      nextNotes[index] ^= rules.bit(digit);
      return { board, notes: nextNotes };
    }

    if (board[index] === digit && !notes[index]) return position;
    const nextBoard = board.slice();
    const nextNotes = notes.slice();
    nextBoard[index] = digit;
    nextNotes[index] = 0;
    if (digit) {
      const flag = rules.bit(digit);
      for (const peer of rules.PEERS[index]) nextNotes[peer] &= ~flag;
    }
    return { board: nextBoard, notes: nextNotes };
  }

  function fillCandidates(position) {
    return {
      board: position.board,
      notes: position.board.map((_, index) => rules.candidateMask(position.board, index))
    };
  }

  const position = { start, enter, fillCandidates };
  if (typeof module === "object" && module.exports) module.exports = position;
  else global.SudokuPosition = position;
})(globalThis);
