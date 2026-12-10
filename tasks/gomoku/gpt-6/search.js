(() => {
  "use strict";

  const { other, CELLS } = Gomoku.Board;
  const { threatEnds } = Gomoku.Rules;
  const { Position, WIN, probe, scan } = Gomoku.Candidates;

  const LEVELS = {
    beginner: { depth: 1, width: 6, ms: 100 },
    advanced: { depth: 3, width: 9, ms: 540 },
    master: { depth: 6, width: 12, ms: 1550 }
  };
  const STOP = Symbol("stop search");
  const VCF_LIMIT = 7;
  const clock = () => globalThis.performance.now();

  function* vcf(position, side, remaining, context, existing) {
    yield* context.checkpoint();
    if (clock() > context.vcfDeadline || remaining < 1) return null;
    context.vcfNodes++;
    const state = existing || (yield* scan(position, side, context.checkpoint));
    if (state.wins.length) return { at: state.wins[0], length: 1 };
    const opponent = other(side);
    const candidates = state.attack.filter(move => move.own?.four &&
      (!state.danger.length || (state.danger.length === 1 && state.danger[0] === move.at)));
    for (const move of candidates) {
      const at = move.at;
      position.change(at, side, 1);
      try {
        const ends = threatEnds(position.board, at, side, position.rule, move.own);
        if (!ends.length) continue;
        const reply = yield* scan(position, opponent, context.checkpoint);
        if (reply.wins.length) continue;
        if (ends.length > 1 || !probe(position, ends[0], opponent)) return { at, length: 3 };
        const block = ends[0];
        position.change(block, opponent, 1);
        try {
          const next = yield* vcf(position, side, remaining - 1, context);
          if (next) return { at, length: next.length + 2 };
        } finally {
          position.change(block, opponent, -1);
        }
      } finally {
        position.change(at, side, -1);
      }
      if (clock() > context.vcfDeadline) break;
    }
    return null;
  }

  function movesFor(state, width, preferred) {
    if (state.danger.length === 1) return state.attack.filter(move => move.at === state.danger[0]);
    const moves = state.attack.slice(0, width);
    const index = moves.findIndex(move => move.at === preferred);
    if (index > 0) moves.unshift(...moves.splice(index, 1));
    else if (index === -1 && preferred !== undefined) {
      const first = state.attack.find(move => move.at === preferred);
      if (first) moves.unshift(first);
    }
    return moves;
  }

  function* alphaBeta(position, side, depth, alpha, beta, ply, extensions, context) {
    context.nodes++;
    yield* context.checkpoint();
    if (position.pieces === CELLS) return 0;

    const table = context.table;
    const key = table && position.key(side);
    const old = table?.get(key);
    if (old && old.depth >= depth && old.extensions === extensions) {
      if (old.bound === "exact" || (old.bound === "lower" && old.score >= beta) ||
        (old.bound === "upper" && old.score <= alpha)) {
        context.hits++;
        return old.score;
      }
    }

    const state = yield* scan(position, side, context.checkpoint);
    if (state.wins.length) return WIN - ply;
    if (!state.attack.length) return -WIN + ply;
    if (state.danger.length > 1) return -WIN + ply + 1;
    if (!state.danger.length && state.attack.some(move => move.own?.openFour)) return WIN - ply - 2;
    const forced = state.danger.length === 1;
    if (forced && !state.attack.some(move => move.at === state.danger[0])) return -WIN + ply + 1;
    if (depth <= 0 && !(forced && extensions > 0)) return state.stand;
    const originalAlpha = alpha;
    const breadth = Math.max(5, context.width - Math.min(ply, 5));
    let best = -Infinity;
    let preferred;
    for (const move of movesFor(state, breadth, old?.at)) {
      position.change(move.at, side, 1);
      let score;
      try {
        score = -(yield* alphaBeta(position, other(side), depth - 1, -beta, -alpha, ply + 1,
          depth <= 0 ? extensions - 1 : extensions, context));
      } finally {
        position.change(move.at, side, -1);
      }
      if (score > best) {
        best = score;
        preferred = move.at;
      }
      alpha = Math.max(alpha, score);
      if (alpha >= beta) break;
    }

    if (table && table.size < 30_000 && (!old || old.depth <= depth)) {
      const bound = best <= originalAlpha ? "upper" : best >= beta ? "lower" : "exact";
      table.set(key, { score: best, depth, bound, at: preferred, extensions });
    }
    return best;
  }

  function* search(position, side, level, context, random) {
    const state = yield* scan(position, side, context.checkpoint);
    if (!state.attack.length) {
      context.best = { at: null, score: 0, depth: 0, method: "none" };
      return;
    }
    const immediate = state.wins[0];
    if (immediate !== undefined) {
      context.best = { at: immediate, score: WIN, depth: 1, method: "five" };
      return;
    }
    const moves = movesFor(state, level.width);
    const first = moves[0] || state.attack[0];
    context.best = { at: first.at, score: first.order, depth: 1, method: "evaluation" };
    if (state.danger.length) {
      const block = state.attack.find(move => state.danger.includes(move.at));
      if (block) context.best.at = block.at;
      context.best.method = "defense";
      context.best.score = moves.length && state.danger.length === 1 ? 0 : -WIN;
      return;
    }
    if (level === LEVELS.beginner) {
      const similar = moves.filter(move => move.order >= first.order * 0.7).slice(0, 4);
      const choice = similar[Math.floor(random() * similar.length)];
      context.best = { at: choice.at, score: choice.order, depth: 1, method: "evaluation" };
      return;
    }

    context.enforceDeadline = true;
    if (level === LEVELS.master) {
      context.vcfDeadline = clock() + 240;
      const forced = yield* vcf(position, side, VCF_LIMIT, context, state);
      if (forced) {
        context.best = { at: forced.at, score: WIN - forced.length, depth: 1,
          method: "vcf", mate: forced.length };
        return;
      }
    }

    if (moves.length < 2) return;
    const firstDepth = 2;
    for (let depth = firstDepth; depth <= level.depth; depth++) {
      let alpha = -Infinity;
      let best = context.best.at;
      for (const move of movesFor(state, level.width, best)) {
        position.change(move.at, side, 1);
        let score;
        try {
          score = -(yield* alphaBeta(position, other(side), depth - 1, -Infinity, -alpha, 1, 3, context));
        } finally {
          position.change(move.at, side, -1);
        }
        if (score > alpha) {
          alpha = score;
          best = move.at;
        }
      }
      context.best = { at: best, score: alpha, depth, method: "search" };
      context.report();
      if (Math.abs(alpha) > WIN - 100) break;
    }
  }

  async function choose(board, side, rule, difficulty, options = {}) {
    const start = clock();
    const level = LEVELS[difficulty] || LEVELS.advanced;
    const position = new Position(board, rule);
    const deadline = start + (options.budget ?? level.ms);
    const slice = options.slice ?? 8;
    let nextYield = start + slice;
    const context = {
      nodes: 0, hits: 0, vcfNodes: 0, width: level.width,
      table: level === LEVELS.master ? new Map() : null,
      enforceDeadline: false,
      best: null,
      *checkpoint() {
        const now = clock();
        if (options.signal?.aborted || (context.enforceDeadline && now >= deadline)) throw STOP;
        if (now >= nextYield) yield;
      },
      report() {
        if (options.progress && this.best) options.progress(summary());
      }
    };
    function summary() {
      return { ...context.best, nodes: context.nodes, hits: context.hits,
        vcfNodes: context.vcfNodes, elapsed: clock() - start };
    }

    const iterator = search(position, side, level, context, options.random || Math.random);
    try {
      if (options.signal?.aborted) return null;
      while (!iterator.next().done) {
        context.report();
        await new Promise(resolve => setTimeout(resolve, 0));
        nextYield = clock() + slice;
      }
    } catch (error) {
      if (error !== STOP) throw error;
    }
    return options.signal?.aborted ? null : summary();
  }

  globalThis.Gomoku.Search = { LEVELS, choose };
})();

