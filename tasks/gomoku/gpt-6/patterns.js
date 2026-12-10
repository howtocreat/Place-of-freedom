(() => {
  "use strict";

  const { lines, overline } = Gomoku.Board;
  const ANCHOR = 5;
  const ENCODINGS = 3 ** 11;
  const cache = [new Array(ENCODINGS), new Array(ENCODINGS)];
  const bit = offset => 1 << offset;
  const WEIGHTS = [0, 16, 100, 235, 1250, 5300, 42000, 3_000_000];
  const KIND = {
    quiet: 0, closedTwo: 1, openTwo: 2, closedThree: 3, openThree: 4,
    four: 5, openFour: 6, five: 7
  };

  function decode(code, exact) {
    const row = new Uint8Array(11);
    let occupied = 0;
    let blockers = 0;
    for (let i = 10; i >= 0; i--) {
      const value = code % 3;
      row[i] = value;
      if (value === 1) occupied |= bit(i);
      if (value === 2) blockers |= bit(i);
      code = Math.floor(code / 3);
    }

    let first = ANCHOR;
    let last = ANCHOR;
    while (row[first - 1] === 1) first--;
    while (row[last + 1] === 1) last++;
    const run = last - first + 1;
    const fours = new Map();
    const threes = new Map();
    let closedThree = false;
    let closedTwo = false;
    let openTwo = false;

    for (let start = 1; start <= ANCHOR; start++) {
      const window = 31 << start;
      if (window & blockers) continue;
      if (exact && (occupied & (bit(start - 1) | bit(start + 5)))) continue;
      const stones = window & occupied;
      let count = 0;
      for (let remaining = stones; remaining; remaining &= remaining - 1) count++;
      if (count === 4) fours.set(stones, (fours.get(stones) || 0) | (window ^ stones));
      if (count === 3) closedThree = true;
      if (count === 2) closedTwo = true;
    }

    for (let start = 2; start <= ANCHOR; start++) {
      const end = start + 4;
      if (row[start - 1] || row[end]) continue;
      if (exact && (row[start - 2] === 1 || row[end + 1] === 1)) continue;
      const window = 15 << start;
      if (window & blockers) continue;
      const stones = window & occupied;
      const gaps = window ^ stones;
      if (gaps && !(gaps & (gaps - 1))) {
        if (!threes.has(stones)) threes.set(stones, []);
        threes.get(stones).push({ at: 31 - Math.clz32(gaps), ends: [start - 1, end] });
      } else if (gaps) {
        const remaining = gaps & (gaps - 1);
        openTwo ||= Boolean(remaining && !(remaining & (remaining - 1)));
      }
    }

    const fourMasks = Array.from(fours.values());
    const best = exact ? run === 5 : run >= 5;
    const kind = best ? KIND.five :
      fourMasks.some(mask => mask & (mask - 1)) ? KIND.openFour :
      fourMasks.length ? KIND.four :
      threes.size ? KIND.openThree :
      closedThree ? KIND.closedThree :
      openTwo ? KIND.openTwo :
      closedTwo ? KIND.closedTwo : KIND.quiet;
    return { run, fours: fourMasks, threes: Array.from(threes.values()), kind };
  }

  function read(board, line, side, exact) {
    let code = 0;
    for (let i = 0; i < line.length; i++) {
      const point = line[i];
      const value = point === -1 ? 3 : board[point];
      code = 3 * code + (value === side ? 1 : value === 0 ? 0 : 2);
    }
    const table = cache[Number(exact)];
    return table[code] || (table[code] = decode(code, exact));
  }

  function describe(board, point, side, exact = false) {
    const shapes = lines[point].map(line => read(board, line, side, exact));
    let value = 0;
    let four = 0;
    let openThree = 0;
    let win = false;
    let long = false;
    let openFour = false;
    for (const shape of shapes) {
      value += WEIGHTS[shape.kind];
      four += shape.fours.length;
      openThree += shape.threes.length;
      win ||= shape.kind === KIND.five;
      long ||= shape.run > 5;
      openFour ||= shape.kind === KIND.openFour;
    }
    const doubleFour = four > 1;
    const fourThree = four > 0 && openThree > 0;
    const doubleThree = openThree > 1;
    if (doubleFour) value += 66_000;
    if (fourThree) value += 30_000;
    if (doubleThree) value += 14_000;
    return { shapes, value, four, openThree, openFour, win, long, doubleFour, fourThree, doubleThree };
  }

  function winningEnds(board, point, side, exact, profile) {
    const ends = new Set();
    for (let axis = 0; axis < lines[point].length; axis++) {
      const line = lines[point][axis];
      for (let mask of profile.shapes[axis].fours) {
        while (mask) {
          const flag = mask & -mask;
          const end = line[31 - Math.clz32(flag)];
          if (!exact || !overline(board, end, side)) ends.add(end);
          mask ^= flag;
        }
      }
    }
    return [...ends];
  }

  globalThis.Gomoku.Patterns = { KIND, describe, winningEnds };
})();

