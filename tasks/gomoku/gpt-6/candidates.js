(() => {
  "use strict";

  const { CELLS, CENTER, BLACK, EMPTY, other, xOf, yOf, neighbors } = Gomoku.Board;
  const { describe, winningEnds } = Gomoku.Patterns;
  const { exact, forbiddenPlaced } = Gomoku.Rules;
  const WIN = 10_000_000;
  const salts = [new Uint32Array(CELLS * 3), new Uint32Array(CELLS * 3)];
  let seed = 0x76220bd5;
  for (const salt of salts) {
    for (let i = 0; i < salt.length; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      salt[i] = seed;
    }
  }

  class Position {
    constructor(board, rule) {
      this.rule = rule;
      this.board = new Uint8Array(CELLS);
      this.near = new Uint8Array(CELLS);
      this.pieces = 0;
      this.hash = [0, 0];
      for (let at = 0; at < CELLS; at++) {
        if (board[at]) this.change(at, board[at], 1);
      }
    }

    change(at, side, delta) {
      this.board[at] = delta > 0 ? side : EMPTY;
      this.pieces += delta;
      for (const point of neighbors[at]) this.near[point] += delta;
      const key = at * 3 + side;
      this.hash[0] ^= salts[0][key];
      this.hash[1] ^= salts[1][key];
    }

    key(side) {
      return ((this.hash[0] >>> 0) * 0x100000 + (this.hash[1] & 0xfffff)) * 2 + side - BLACK;
    }
  }

  function probe(position, at, side) {
    const { board, rule } = position;
    const restricted = exact(rule, side);
    board[at] = side;
    try {
      const info = describe(board, at, side, restricted);
      if (restricted && forbiddenPlaced(board, at, info)) return null;
      if (restricted && info.four && !info.win) {
        const ends = winningEnds(board, at, side, true, info);
        if (ends.length < 2 && (info.openFour || info.doubleFour)) {
          info.value = (ends.length ? 5300 : 0) + info.openThree * 1250;
        }
        info.openFour = ends.length > 1;
      }
      return info;
    } finally {
      board[at] = EMPTY;
    }
  }

  function* scan(position, side, checkpoint) {
    const attack = [];
    const wins = [];
    const danger = [];
    const opponent = other(side);
    const { board, near, pieces } = position;
    if (!pieces) {
      return { attack: [{ at: CENTER, order: 0 }], wins, danger, stand: 0 };
    }

    let ownBest = 0;
    let ownSecond = 0;
    let theirBest = 0;
    let theirSecond = 0;
    let count = 0;
    for (let at = 0; at < CELLS; at++) {
      if (board[at] || !near[at]) continue;
      if (++count % 10 === 0) yield* checkpoint();
      const own = probe(position, at, side);
      const theirs = probe(position, at, opponent);
      if (theirs?.win) danger.push(at);
      if (own?.win) wins.push(at);
      const defense = theirs?.value || 0;
      if (defense > theirBest) {
        theirSecond = theirBest;
        theirBest = defense;
      } else {
        theirSecond = Math.max(theirSecond, defense);
      }
      if (!own) continue;
      if (own.value > ownBest) {
        ownSecond = ownBest;
        ownBest = own.value;
      } else {
        ownSecond = Math.max(ownSecond, own.value);
      }
      const center = 14 - Math.abs(xOf(at) - 7) - Math.abs(yOf(at) - 7);
      const order = Math.max(own.value * 1.04, defense * 1.06) +
        Math.min(own.value, defense) * 0.35 + center * 4 + Math.min(near[at], 6);
      attack.push({ at, order, own, theirs });
    }

    if (!attack.length && pieces < CELLS) {
      const distant = board.findIndex((value, at) => !value && !near[at]);
      if (distant !== -1) attack.push({ at: distant, order: 0 });
    }
    attack.sort((a, b) => b.order - a.order || a.at - b.at);
    const stand = Math.round(ownBest * 0.8 + ownSecond * 0.24 - theirBest * 0.68 - theirSecond * 0.20);
    return { attack, wins, danger, stand };
  }

  globalThis.Gomoku.Candidates = { Position, WIN, probe, scan };
})();

