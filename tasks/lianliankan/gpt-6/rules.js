// Shared by the game, the offline test page and Node. Coordinates are [row, column].
(function (root) {
  "use strict";
  const stages = ["still", "down", "up", "left", "center", "split"];
  const comboWindow = 3500;
  const copy = board => board.map(row => row.slice());

  function pad(rows) {
    const edge = Array(rows[0].length + 2).fill(0);
    return [edge, ...rows.map(row => [0, ...row, 0]), edge.slice()];
  }

  function occupied(board) {
    const cells = [];
    for (let r = 1; r < board.length - 1; r++) {
      for (let c = 1; c < board[r].length - 1; c++) {
        if (board[r][c]) cells.push([r, c]);
      }
    }
    return cells;
  }

  // Only test the open segment. Each corner is checked separately.
  function clear(board, [r, c], [y, x]) {
    if (r !== y && c !== x) return false;
    const dr = Math.sign(y - r), dc = Math.sign(x - c);
    while (Math.abs(y - r) + Math.abs(x - c) > 1) {
      r += dr;
      c += dc;
      if (board[r][c]) return false;
    }
    return true;
  }

  function path(board, a, b) {
    const [r, c] = a, [y, x] = b;
    if (!board[r]?.[c] || board[r][c] !== board[y]?.[x] || (r === y && c === x)) return null;
    if (clear(board, a, b)) return [a, b];
    for (const k of [[r, x], [y, c]]) {
      if (!board[k[0]][k[1]] && clear(board, a, k) && clear(board, k, b)) return [a, k, b];
    }

    // A two-turn route has a horizontal or vertical middle segment.
    // Include rows 0/R+1 and columns 0/C+1. Prefer the shortest legal detour.
    let best = null, shortest = Infinity;
    function consider(p, q, length) {
      if (length >= shortest || board[p[0]][p[1]] || board[q[0]][q[1]]) return;
      if (clear(board, a, p) && clear(board, p, q) && clear(board, q, b)) {
        shortest = length;
        best = [a, p, q, b];
      }
    }
    if (c !== x) {
      for (let i = 0; i < board.length; i++) {
        consider([i, c], [i, x], Math.abs(i - r) + Math.abs(i - y) + Math.abs(c - x));
      }
    }
    if (r !== y) {
      for (let j = 0; j < board[0].length; j++) {
        consider([r, j], [y, j], Math.abs(j - c) + Math.abs(j - x) + Math.abs(r - y));
      }
    }
    return best;
  }

  function findPair(board) {
    const seen = new Map();
    for (const cell of occupied(board)) {
      const type = board[cell[0]][cell[1]];
      if (!seen.has(type)) seen.set(type, []);
      const group = seen.get(type);
      for (const other of group) {
        const route = path(board, other, cell);
        if (route) return route;
      }
      group.push(cell);
    }
    return null;
  }

  function shuffled(values, random) {
    const out = values.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function shuffle(board, random = Math.random) {
    const cells = occupied(board);
    const out = copy(board);
    const values = shuffled(cells.map(([r, c]) => board[r][c]), random);
    cells.forEach(([r, c], i) => { out[r][c] = values[i]; });
    if (!cells.length || findPair(out)) return out;

    // The first two cells in row order always connect, regardless of labels:
    // same row with an empty gap, or a clear route around the left edge
    // (the first occupied row then contains only one tile).
    const [r, c] = cells[1];
    const twin = values.indexOf(values[0], 1);
    if (twin < 0) throw new Error("Expected paired tiles");
    const [y, x] = cells[twin];
    [out[r][c], out[y][x]] = [out[y][x], out[r][c]];
    return out;
  }

  function ensureMove(board, random = Math.random) {
    if (!occupied(board).length) return { board, won: true, reshuffled: false };
    if (findPair(board)) return { board, won: false, reshuffled: false };
    return { board: shuffle(board, random), won: false, reshuffled: true };
  }

  function deal(rows, cols, kinds, random = Math.random) {
    if ((rows * cols) % 2 || rows < 1 || cols < 1 || kinds < 1) throw new Error("Invalid board dimensions");
    const pool = Array.from({ length: rows * cols }, (_, i) => 1 + Math.floor(i / 2) % kinds);
    const tiles = shuffled(pool, random);
    const board = pad(Array.from({ length: rows }, (_, r) => tiles.slice(r * cols, (r + 1) * cols)));
    return ensureMove(board, random);
  }

  function gravity(board, kind) {
    const rows = board.length - 2, cols = board[0].length - 2;
    const out = copy(board), moves = [];
    if (!stages.includes(kind)) throw new Error("Unknown stage");
    if (kind === "still") return { board: out, moves };
    const vertical = ["down", "up", "center"].includes(kind);
    const length = vertical ? rows : cols;
    const middle = Math.floor(length / 2);
    for (let lane = 1; lane <= (vertical ? cols : rows); lane++) {
      const point = i => vertical ? [i, lane] : [lane, i];
      function pack(start, end, towardEnd) {
        const step = towardEnd ? -1 : 1;
        let dest = towardEnd ? end : start;
        for (let i = dest; i >= start && i <= end; i += step) {
          const [r, c] = point(i);
          if (!board[r][c]) continue;
          const [y, x] = point(dest);
          if (i !== dest) {
            out[y][x] = board[r][c];
            out[r][c] = 0;
            moves.push({ from: [r, c], to: [y, x] });
          }
          dest += step;
        }
      }
      if (kind === "center" || kind === "split") {
        pack(1, middle, kind === "center");
        pack(middle + 1, length, kind === "split");
      } else {
        pack(1, length, kind === "down");
      }
    }
    return { board: out, moves };
  }

  function removePair(board, a, b, kind, random = Math.random) {
    const route = path(board, a, b);
    if (!route) return null;
    const next = copy(board);
    for (const [r, c] of [a, b]) next[r][c] = 0;
    const shifted = gravity(next, kind);
    return { route, moves: shifted.moves, ...ensureMove(shifted.board, random) };
  }

  // Milliseconds of active play. A freeze holds the countdown only.
  function reward(state, now) {
    const combo = state.last != null && now - state.last <= comboWindow ? state.combo + 1 : 1;
    const points = 100 * Math.min(combo, 8);
    return {
      combo, points, score: state.score + points, last: now,
      time: Math.min(state.limit, state.time + 2000)
    };
  }

  function tick(state, dt) {
    const running = Math.max(0, dt - state.frozen);
    const elapsed = state.elapsed + Math.min(dt, state.time + state.frozen);
    return {
      elapsed, time: Math.max(0, state.time - running), frozen: Math.max(0, state.frozen - dt),
      combo: state.last != null && elapsed - state.last <= comboWindow ? state.combo : 0
    };
  }

  const api = { stages, comboWindow, pad, occupied, path, findPair, shuffle, ensureMove, deal,
    gravity, removePair, reward, tick };
  if (typeof module !== "undefined") module.exports = api;
  else root.Pairs = api;
})(globalThis);
