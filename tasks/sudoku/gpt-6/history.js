(function (global) {
  "use strict";

  const empty = () => ({ undo: [], redo: [] });

  function changesBetween(before, after, index) {
    const changes = [];
    for (let cell = 0; cell < before.board.length; cell++) {
      if (before.board[cell] !== after.board[cell] || before.notes[cell] !== after.notes[cell]) {
        changes.push([cell, before.board[cell], before.notes[cell], after.board[cell], after.notes[cell]]);
      }
    }
    return changes.length ? { index, changes } : null;
  }

  function record(history, before, after, index) {
    const move = changesBetween(before, after, index);
    return move ? { undo: [...history.undo, move], redo: [] } : history;
  }

  function travel(history, position, direction) {
    const source = history[direction];
    if (!source || !source.length) return null;
    const move = source.at(-1);
    const other = direction === "undo" ? "redo" : "undo";
    const board = position.board.slice();
    const notes = position.notes.slice();
    for (const [cell, before, beforeNotes, after, afterNotes] of move.changes) {
      board[cell] = direction === "undo" ? before : after;
      notes[cell] = direction === "undo" ? beforeNotes : afterNotes;
    }
    return {
      position: { board, notes }, index: move.index,
      history: { [direction]: source.slice(0, -1), [other]: [...history[other], move] }
    };
  }

  const history = { empty, record, travel };
  if (typeof module === "object" && module.exports) module.exports = history;
  else global.SudokuHistory = history;
})(globalThis);
