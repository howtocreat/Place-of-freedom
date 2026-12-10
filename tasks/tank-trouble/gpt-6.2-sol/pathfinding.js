(() => {
  "use strict";
  const game = globalThis.ShellCircuit ??= {};

  function search(links, start) {
    const distance = new Int16Array(links.length).fill(-1);
    const previous = new Int16Array(links.length).fill(-1);
    const queue = [start];
    distance[start] = 0;
    for (let i = 0; i < queue.length; i++) {
      const from = queue[i];
      for (const to of links[from]) {
        if (distance[to] !== -1) continue;
        distance[to] = distance[from] + 1;
        previous[to] = from;
        queue.push(to);
      }
    }
    return { distance, previous };
  }

  function route(tree, goal) {
    if (!(tree.distance[goal] >= 0)) return [];
    const cells = [];
    for (let cell = goal; cell !== -1; cell = tree.previous[cell]) cells.push(cell);
    return cells.reverse();
  }

  game.Pathfinding = { search, route };
})();
