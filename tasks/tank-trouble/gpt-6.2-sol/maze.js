(() => {
  "use strict";
  const game = globalThis.ShellCircuit ??= {};
  const CELL = 86;
  const WALL = 8;
  const SIZES = [[7, 5], [8, 5], [9, 6], [10, 6], [11, 7]];

  function shuffled(items, random) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function generate(cols, rows, random = Math.random) {
    const size = cols * rows;
    const links = Array.from({ length: size }, () => []);
    const edges = [];
    const candidates = Array.from({ length: size }, () => []);
    const index = (x, y) => y * cols + x;
    function edge(a, b, x, y, vertical) {
      const item = { a, b, x, y, vertical, open: false };
      edges.push(item);
      if (a >= 0 && b >= 0) {
        candidates[a].push(item);
        candidates[b].push(item);
      }
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x <= cols; x++) {
        edge(x ? index(x - 1, y) : -1, x < cols ? index(x, y) : -1, x, y, true);
      }
    }
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x < cols; x++) {
        edge(y ? index(x, y - 1) : -1, y < rows ? index(x, y) : -1, x, y, false);
      }
    }
    function open(item) {
      item.open = true;
      links[item.a].push(item.b);
      links[item.b].push(item.a);
    }
    const start = Math.floor(random() * size);
    const visited = new Uint8Array(size);
    const stack = [start];
    visited[start] = 1;
    while (stack.length) {
      const from = stack.at(-1);
      const options = candidates[from].filter(item => !visited[item.a === from ? item.b : item.a]);
      if (!options.length) {
        stack.pop();
        continue;
      }
      const item = options[Math.floor(random() * options.length)];
      const next = item.a === from ? item.b : item.a;
      open(item);
      visited[next] = 1;
      stack.push(next);
    }
    const loops = shuffled(edges.filter(item => item.a >= 0 && item.b >= 0 && !item.open), random);
    const loopBudget = Math.round(size * 0.19);
    for (let i = 0; i < loopBudget && loops.length; i++) {
      const deadEnd = loops.findIndex(item => links[item.a].length === 1 || links[item.b].length === 1);
      open(loops.splice(Math.max(0, deadEnd), 1)[0]);
    }

    const walls = edges.filter(item => !item.open).map(({ x, y, vertical }) => {
      const left = x * CELL - WALL / 2;
      const top = y * CELL - WALL / 2;
      return { left, top, right: left + WALL + (vertical ? 0 : CELL),
        bottom: top + WALL + (vertical ? CELL : 0) };
    });
    return { cols, rows, width: cols * CELL, height: rows * CELL, links, walls };
  }

  function center(maze, cell) {
    return { x: (cell % maze.cols + 0.5) * CELL, y: (Math.floor(cell / maze.cols) + 0.5) * CELL };
  }

  function cellAt(maze, point) {
    const x = Math.min(maze.cols - 1, Math.max(0, Math.floor(point.x / CELL)));
    const y = Math.min(maze.rows - 1, Math.max(0, Math.floor(point.y / CELL)));
    return y * maze.cols + x;
  }

  function spawns(maze, count, random = Math.random) {
    const order = shuffled(maze.links.keys(), random);
    function choose(selected, remaining) {
      if (selected.length === count) return selected;
      for (let i = 0; i <= remaining.length - (count - selected.length); i++) {
        const cell = remaining[i];
        const x = cell % maze.cols;
        const y = Math.floor(cell / maze.cols);
        const next = remaining.slice(i + 1).filter(other =>
          Math.abs(x - other % maze.cols) + Math.abs(y - Math.floor(other / maze.cols)) >= 3);
        const result = choose([...selected, cell], next);
        if (result) return result;
      }
      return null;
    }
    return choose([], order).map(cell => ({ ...center(maze, cell), cell, angle: random() * Math.PI * 2 }));
  }

  game.Maze = { CELL, SIZES, generate, center, cellAt, spawns };
})();
