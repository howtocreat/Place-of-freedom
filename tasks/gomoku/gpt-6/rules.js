(() => {
  "use strict";

  const { BLACK, EMPTY, CELLS, AXES, index, other, chain, lines, overline } = Gomoku.Board;
  const { describe, winningEnds } = Gomoku.Patterns;
  const FREE = "free";
  const RESTRICTED = "restricted";
  const exact = (rule, side) => rule === RESTRICTED && side === BLACK;

  function forbiddenPlaced(board, point, profile = describe(board, point, BLACK, true)) {
    if (profile.long) return "overline";
    if (profile.win) return null;
    if (profile.four > 1) {
      let validFours = 0;
      for (let axis = 0; axis < 4; axis++) {
        const line = lines[point][axis];
        for (let mask of profile.shapes[axis].fours) {
          while (mask) {
            const flag = mask & -mask;
            const end = line[31 - Math.clz32(flag)];
            if (!overline(board, end, BLACK)) {
              if (++validFours === 2) return "doubleFour";
              break;
            }
            mask ^= flag;
          }
        }
      }
    }

    if (profile.openThree < 2) return null;
    let validThrees = 0;
    for (let axis = 0; axis < 4; axis++) {
      const line = lines[point][axis];
      for (const three of profile.shapes[axis].threes) {
        const valid = three.some(({ at, ends }) => {
          const next = line[at];
          board[next] = BLACK;
          try {
            if (ends.some(end => overline(board, line[end], BLACK))) return false;
            const continued = describe(board, next, BLACK, true);
            return !continued.win && !forbiddenPlaced(board, next, continued);
          } finally {
            board[next] = EMPTY;
          }
        });
        if (valid && ++validThrees === 2) return "doubleThree";
      }
    }
    return null;
  }

  function assess(board, point, side, rule) {
    if (!Number.isInteger(point) || point < 0 || point >= CELLS) return { reason: "bounds" };
    if (board[point] !== EMPTY) return { reason: "occupied" };
    const restricted = exact(rule, side);
    board[point] = side;
    try {
      const profile = describe(board, point, side, restricted);
      const reason = restricted ? forbiddenPlaced(board, point, profile) : null;
      return { ...profile, reason };
    } finally {
      board[point] = EMPTY;
    }
  }

  function threatEnds(board, point, side, rule, profile) {
    return winningEnds(board, point, side, exact(rule, side), profile);
  }

  function winningChains(board, point, side, rule) {
    return AXES.map(([dx, dy]) => chain(board, point, side, dx, dy))
      .filter(line => exact(rule, side) ? line.length === 5 : line.length >= 5);
  }

  class Game {
    constructor(rule = FREE) {
      this.rule = rule;
      this.board = new Uint8Array(CELLS);
      this.turn = BLACK;
      this.history = [];
      this.result = null;
    }

    play(x, y) {
      return this.playAt(index(x, y));
    }

    playAt(point) {
      if (this.result) return { reason: "finished" };
      const side = this.turn;
      const move = assess(this.board, point, side, this.rule);
      if (move.reason) return move;
      this.board[point] = side;
      this.history.push({ point, side });
      this.turn = other(side);
      if (move.win) this.result = { winner: side, chains: winningChains(this.board, point, side, this.rule) };
      else if (this.history.length === CELLS) this.result = { winner: EMPTY, chains: [] };
      else if (exact(this.rule, this.turn) && !this.board.some((piece, at) =>
        piece === EMPTY && !assess(this.board, at, this.turn, this.rule).reason)) {
        this.result = { winner: side, chains: [], blocked: true };
      }
      return { point, side, result: this.result };
    }

    undo(count = 1) {
      let removed = 0;
      while (removed < count && this.history.length) {
        const move = this.history.pop();
        this.board[move.point] = EMPTY;
        this.turn = move.side;
        this.result = null;
        removed++;
      }
      return removed;
    }
  }

  globalThis.Gomoku.Rules = { FREE, RESTRICTED, exact, assess, forbiddenPlaced, winningChains, threatEnds, Game };
})();

