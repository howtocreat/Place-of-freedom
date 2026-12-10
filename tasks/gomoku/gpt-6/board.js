(() => {
  "use strict";

  const SIZE = 15;
  const CELLS = SIZE * SIZE;
  const CENTER = Math.floor(CELLS / 2);
  const EMPTY = 0;
  const BLACK = 1;
  const WHITE = 2;
  const AXES = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const LETTERS = "ABCDEFGHIJKLMNO";
  const inside = (x, y) => Number.isInteger(x) && Number.isInteger(y) &&
    x >= 0 && y >= 0 && x < SIZE && y < SIZE;
  const index = (x, y) => inside(x, y) ? y * SIZE + x : -1;
  const xOf = point => point % SIZE;
  const yOf = point => Math.floor(point / SIZE);
  const other = side => 3 - side;
  const label = point => LETTERS[xOf(point)] + (yOf(point) + 1);

  const lines = Array.from({ length: CELLS }, (_, point) => AXES.map(([dx, dy]) =>
    Int16Array.from({ length: 11 }, (_, i) =>
      index(xOf(point) + (i - 5) * dx, yOf(point) + (i - 5) * dy)
    )
  ));

  const neighbors = Array.from({ length: CELLS }, (_, point) => {
    const result = [];
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const neighbor = index(xOf(point) + dx, yOf(point) + dy);
        if (neighbor !== -1 && neighbor !== point) result.push(neighbor);
      }
    }
    return result;
  });

  function chain(board, point, side, dx, dy) {
    let x = xOf(point) - dx;
    let y = yOf(point) - dy;
    while (board[index(x, y)] === side) {
      x -= dx;
      y -= dy;
    }
    const result = [];
    for (x += dx, y += dy; board[index(x, y)] === side; x += dx, y += dy) {
      result.push(index(x, y));
    }
    return result;
  }

  function overline(board, point, side) {
    return AXES.some(([dx, dy]) => {
      let length = 1;
      for (const sign of [-1, 1]) {
        let x = xOf(point) + sign * dx;
        let y = yOf(point) + sign * dy;
        while (board[index(x, y)] === side) {
          if (++length === 6) return true;
          x += sign * dx;
          y += sign * dy;
        }
      }
      return false;
    });
  }

  globalThis.Gomoku = {
    Board: { SIZE, CELLS, CENTER, EMPTY, BLACK, WHITE, AXES, LETTERS,
      index, xOf, yOf, other, label, lines, neighbors, chain, overline }
  };
})();

