(function () {
  "use strict";

  const HISTORY_LIMIT = 32;
  const DIRECTIONS = ["left", "right", "up", "down"];

  function createState(size) {
    return {
      size,
      board: Array(size * size).fill(null),
      score: 0,
      moves: 0,
      peak: 0,
      phase: "playing",
      endless: false,
      nextId: 1,
    };
  }

  // Supply two independent rolls in [0, 1) to keep spawning deterministic.
  function spawn(state, cellRoll, valueRoll) {
    const empty = state.board.flatMap((tile, index) => tile ? [] : [index]);
    if (!empty.length) return { state, spawned: null };
    const index = empty[Math.floor(cellRoll * empty.length)];
    const tile = { id: state.nextId, value: valueRoll < 0.9 ? 2 : 4 };
    const board = state.board.slice();
    board[index] = tile;
    return {
      state: { ...state, board, nextId: tile.id + 1 },
      spawned: { ...tile, index },
    };
  }

  function newGame(size, rolls) {
    const first = spawn(createState(size), rolls[0], rolls[1]).state;
    return { state: spawn(first, rolls[2], rolls[3]).state, history: [] };
  }

  // Read every line from the destination edge inward, for all four directions.
  function lineIndices(size, direction, line) {
    return Array.from({ length: size }, (_, step) => {
      switch (direction) {
        case "left": return line * size + step;
        case "right": return line * size + size - 1 - step;
        case "up": return step * size + line;
        case "down": return (size - 1 - step) * size + line;
      }
    });
  }

  function slide(state, direction) {
    if (!DIRECTIONS.includes(direction)) return null;
    const { size } = state;
    const board = Array(size * size).fill(null);
    const motions = [];
    const merges = [];
    let nextId = state.nextId;
    let gain = 0;
    let peak = state.peak;

    for (let lane = 0; lane < size; lane++) {
      const indices = lineIndices(size, direction, lane);
      const tiles = indices.filter(index => state.board[index]);
      let destination = 0;

      for (let cursor = 0; cursor < tiles.length; cursor++) {
        const from = tiles[cursor];
        const to = indices[destination++];
        const tile = state.board[from];
        const neighbor = state.board[tiles[cursor + 1]];
        if (neighbor?.value === tile.value) {
          const merged = { id: nextId++, value: tile.value * 2 };
          board[to] = merged;
          merges.push({ ...merged, index: to });
          motions.push({ id: tile.id, from, to }, { id: neighbor.id, from: tiles[++cursor], to });
          gain += merged.value;
          peak = Math.max(peak, merged.value);
        } else {
          board[to] = tile;
          if (from !== to) motions.push({ id: tile.id, from, to });
        }
      }
    }

    return motions.length ? { board, motions, merges, gain, peak, nextId } : null;
  }

  function canMove({ board, size }) {
    if (board.includes(null)) return true;
    return board.some((tile, index) => (
      (index % size < size - 1 && tile.value === board[index + 1].value) ||
      (index < board.length - size && tile.value === board[index + size].value)
    ));
  }

  function playTurn(game, direction, cellRoll, valueRoll) {
    const { state, history } = game;
    if (state.phase !== "playing") return null;
    const move = slide(state, direction);
    if (!move) return null;
    const placed = spawn({
      ...state,
      board: move.board,
      nextId: move.nextId,
      peak: move.peak,
      score: state.score + move.gain,
      moves: state.moves + 1,
    }, cellRoll, valueRoll);
    let phase = "playing";
    if (!state.endless && move.merges.some(tile => tile.value === 2048)) {
      phase = "won";
    } else if (!canMove(placed.state)) {
      phase = "lost";
    }
    return {
      game: {
        state: { ...placed.state, phase },
        history: [...history.slice(1 - HISTORY_LIMIT), state],
      },
      motions: move.motions,
      merges: move.merges,
      spawned: placed.spawned,
      gain: move.gain,
    };
  }

  function continueGame(game) {
    if (game.state.phase !== "won") return game;
    return {
      ...game,
      state: {
        ...game.state,
        phase: canMove(game.state) ? "playing" : "lost",
        endless: true,
      },
    };
  }

  function undo({ state, history }) {
    return history.length
      ? { state: history.at(-1), history: history.slice(0, -1) }
      : { state, history };
  }

  globalThis.TileRules = Object.freeze({
    HISTORY_LIMIT, createState, spawn, newGame, slide, canMove, playTurn, continueGame, undo,
  });
})();
