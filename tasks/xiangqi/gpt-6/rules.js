"use strict";

function createXiangqiRules(board, formats) {
  const { RED, BLACK, K, A, E, H, R, C, P, x, y, palace, crossed, inside, square, from,
    to, encode, sideIndex, make, unmake } = board;
  const orthogonal = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const diagonal = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const rays = Array.from({ length: 90 }, () => []);
  const horsesIn = Array.from({ length: 90 }, () => []);
  const horsesOut = Array.from({ length: 90 }, () => []);
  const steps = Array.from({ length: 3 }, () => Array.from({ length: 8 }, () => Array.from({ length: 90 }, () => [])));

  for (let s = 0; s < 90; s++) {
    const file = x[s], rank = y[s];
    for (const [dx, dy] of orthogonal) {
      const ray = [];
      for (let a = file + dx, b = rank + dy; inside(a, b); a += dx, b += dy) ray.push(square(a, b));
      rays[s].push(ray);
      for (const bend of [-1, 1]) {
        const a = file + 2 * dx + bend * dy, b = rank + 2 * dy + bend * dx;
        if (!inside(a, b)) continue;
        const target = square(a, b), leg = square(file + dx, rank + dy);
        horsesOut[s].push(target, leg);
        horsesIn[target].push(s, leg);
      }
    }
    for (const side of [RED, BLACK]) {
      const list = steps[sideIndex(side)];
      for (const [dx, dy] of orthogonal) {
        const a = file + dx, b = rank + dy;
        if (!inside(a, b)) continue;
        if (palace(side, a, b)) list[K][s].push(square(a, b));
        if (dy === -side || (dy === 0 && crossed(side, rank))) list[P][s].push(square(a, b));
      }
      for (const [dx, dy] of diagonal) {
        const a = file + dx, b = rank + dy;
        if (inside(a, b) && palace(side, a, b)) list[A][s].push(square(a, b));
        const c = file + 2 * dx, d = rank + 2 * dy;
        if (inside(c, d) && !crossed(side, d)) list[E][s].push(square(c, d), square(a, b));
      }
    }
  }

  function kingsFace(pos) {
    const a = pos.kings[2], b = pos.kings[1];
    if (x[a] !== x[b]) return false;
    for (let s = a + 9; s < b; s += 9) if (pos.b[s]) return false;
    return true;
  }

  function inCheck(pos, side = pos.side) {
    const b = pos.b, king = pos.kings[sideIndex(side)], enemy = -side;
    const lines = rays[king];
    // An enemy advisor or elephant cannot reach a square in this palace.
    for (let d = 0; d < 4; d++) {
      const line = lines[d];
      let screen = false;
      for (let i = 0; i < line.length; i++) {
        const piece = b[line[i]];
        if (!piece) continue;
        if (screen) {
          if (piece === enemy * C) return true;
          break;
        }
        if (piece === enemy * R || ((d & 1) === 0 && piece === enemy * K)) return true;
        if (i === 0 && piece === enemy * P && (d === (side === RED ? 0 : 2) || ((d & 1) && crossed(enemy, y[king])))) return true;
        screen = true;
      }
    }
    const horses = horsesIn[king];
    for (let i = 0; i < horses.length; i += 2) if (b[horses[i]] === enemy * H && !b[horses[i + 1]]) return true;
    return false;
  }

  function pseudoMoves(pos, capturesOnly = false, moves = []) {
    moves.length = 0;
    const side = pos.side, b = pos.b, list = steps[sideIndex(side)];
    for (let s = 0; s < 90; s++) {
      const kind = b[s] * side;
      if (kind <= 0) continue;
      if (kind === R || kind === C) {
        for (const line of rays[s]) {
          let screen = false;
          for (const target of line) {
            const piece = b[target] * side;
            if (!screen && piece === 0) {
              if (!capturesOnly) moves.push(encode(s, target));
            } else if (kind === C && !screen) {
              screen = true;
            } else if (piece) {
              if (piece < 0 && piece !== -K) moves.push(encode(s, target));
              break;
            }
          }
        }
      } else {
        const blocked = kind === H || kind === E;
        const targets = kind === H ? horsesOut[s] : list[kind][s];
        for (let i = 0; i < targets.length; i += blocked ? 2 : 1) {
          const target = targets[i], piece = b[target] * side;
          if (blocked && b[targets[i + 1]]) continue;
          if (piece !== -K && (capturesOnly ? piece < 0 : piece <= 0)) moves.push(encode(s, target));
        }
      }
    }
    return moves;
  }

  function legalMoves(pos, first = false, scratch = []) {
    const result = first ? null : [];
    const undo = {}, side = pos.side;
    for (const move of pseudoMoves(pos, false, scratch)) {
      make(pos, move, undo);
      const legal = !inCheck(pos, side);
      unmake(pos, move, undo);
      if (!legal) continue;
      if (first) return true;
      result.push(move);
    }
    return first ? false : result;
  }

  function mark(pos, move = -1, undo = null, check = false, entry = {}) {
    entry.hash = pos.hash;
    entry.lock = pos.lock;
    entry.side = pos.side;
    entry.check = check;
    entry.reset = move === -1 || Boolean(undo.capture) || (Math.abs(pos.b[to(move)]) === P && y[from(move)] !== y[to(move)]);
    return entry;
  }

  function repetition(history, last = history.length - 1) {
    const current = history[last];
    if (!current || current.reset) return null;
    let matches = 0, made = 0, quiet = 0;
    for (let i = last; i > 0; i--) {
      const entry = history[i], previous = history[i - 1];
      const bit = entry.side === BLACK ? 1 : 2;
      made |= bit;
      if (!entry.check) quiet |= bit;
      if (previous.hash === current.hash && previous.lock === current.lock && ++matches === 2) {
        const perpetual = made & ~quiet;
        return perpetual === 1 ? { winner: BLACK, reason: "perpetual" } :
          perpetual === 2 ? { winner: RED, reason: "perpetual" } : { winner: 0, reason: "repetition" };
      }
      if (previous.reset) break;
    }
    return null;
  }

  function outcome(pos, history, legal = null) {
    const checked = inCheck(pos);
    if (!(legal === null ? legalMoves(pos, true) : legal.length)) {
      return { winner: -pos.side, reason: checked ? "mate" : "stalemate" };
    }
    return repetition(history) || (pos.half >= 120 ? { winner: 0, reason: "noCapture" } : null);
  }

  return { ...board, ...formats, rays, horsesOut, kingsFace, inCheck, pseudoMoves, legalMoves,
    mark, repetition, outcome };
}

globalThis.XiangqiRules = createXiangqiRules(globalThis.XiangqiPosition, globalThis.XiangqiFormats);
