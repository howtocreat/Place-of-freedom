(function () {
  'use strict';

  const node = typeof module === 'object' && module.exports;
  const rules = node ? require('./spider.js') : window.Spider;
  const { createGame, canLift, canMove, canDeal, isWon, applyAction, createSession, bestMove, hint } = rules;
  const results = [];

  function assert(ok, message) {
    if (!ok) throw new Error(message);
  }

  function equal(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
  }

  function test(name, run) {
    try { run(); results.push({ name, pass: true }); }
    catch (error) { results.push({ name, pass: false, error: error.message }); }
  }

  let id = 0;
  const card = (rank, suit = 'spades', faceUp = true) => ({ id: id++, suit, rank, faceUp });
  const down = (rank, suit) => card(rank, suit, false);
  const run = (suit = 'spades', count = 13) => Array.from({ length: count }, (_, index) => card(13 - index, suit));
  const stock = () => Array.from({ length: 10 }, () => down(7));
  const filled = columns => Array.from({ length: 10 }, (_, index) => columns[index] || [card(11, 'clubs')]);
  const ranks = column => column.map(card => card.rank);
  const layout = ({ tableau, stock, completed }) => ({ tableau, stock, completed });

  function fixture(columns, stock = [], completed = []) {
    return { difficulty: 4, tableau: Array.from({ length: 10 }, (_, index) => columns[index] || []), stock, completed, score: 500, moves: 0 };
  }

  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  test('All difficulties start with 104 unique cards and a 54 / 50 split', () => {
    for (const difficulty of [1, 2, 4]) {
      const state = createGame(difficulty, seeded(42));
      const tableau = state.tableau.flat();
      const deck = [...tableau, ...state.stock];
      equal([tableau.length, state.stock.length, new Set(deck.map(card => card.id)).size], [54, 50, 104]);
      equal(state.tableau.map(column => column.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
      assert(state.tableau.every(column => column.at(-1).faceUp && column.slice(0, -1).every(card => !card.faceUp)), 'Only the bottom card of each column should start face up.');
      assert(state.stock.every(card => !card.faceUp), 'Stock starts face down.');
      for (const [index, suit] of rules.SUITS.entries()) {
        for (let rank = 1; rank <= 13; rank++) {
          equal(deck.filter(card => card.suit === suit && card.rank === rank).length, index < difficulty ? 8 / difficulty : 0);
        }
      }
    }
  });

  test('A descending suited tail can move as a unit', () => {
    const state = fixture([[card(9), card(8), card(7)], [card(10)]]);
    assert(canLift(state.tableau[0], 0), 'The complete suited tail is movable.');
    const { state: moved } = applyAction(state, { type: 'move', from: 0, index: 0, to: 1 });
    equal(ranks(moved.tableau[1]), [10, 9, 8, 7]);
    equal([moved.score, moved.moves, moved.tableau[0].length], [499, 1, 0]);
    equal(ranks(state.tableau[0]), [9, 8, 7]);
  });

  test('Mixed-suit tails cannot lift. A single card can land on another suit', () => {
    const state = fixture([[card(9), card(8, 'hearts')], [card(9, 'clubs')], [card(10)]]);
    assert(!canMove(state, 0, 0, 2), 'Mixed suits cannot lift together.');
    assert(canMove(state, 0, 1, 1), 'Hearts 8 can land on clubs 9.');
    assert(!canMove(state, 0, 1, 2), 'Rank must differ by exactly one.');
  });

  test('Hidden cards, rank gaps, and same-column drops are invalid', () => {
    const state = fixture([[down(9), card(8), card(6)], [card(9)]]);
    assert(!canLift(state.tableau[0], 0) && !canLift(state.tableau[0], 1), 'A hidden card or rank gap invalidates a lift.');
    equal(applyAction(state, { type: 'move', from: 0, index: 2, to: 0 }), null);
    equal(applyAction(state, { type: 'move', from: 0, index: 2, to: 10 }), null);
  });

  test('An empty column accepts a legal run regardless of its first rank', () => {
    const state = fixture([[card(5, 'diamonds'), card(4, 'diamonds')]]);
    assert(canMove(state, 0, 0, 9), 'An empty column accepts a suited 5–4.');
    equal(ranks(applyAction(state, { type: 'move', from: 0, index: 0, to: 9 }).state.tableau[9]), [5, 4]);
  });

  test('Moving the last face-up card exposes exactly the next hidden card', () => {
    const state = fixture([[down(11), down(9), card(7)], [card(8)]]);
    const result = applyAction(state, { type: 'move', from: 0, index: 2, to: 1 });
    equal(result.state.tableau[0].map(card => card.faceUp), [false, true]);
    equal(result.events.map(event => event.type), ['move', 'flip']);
    assert(!state.tableau[0][1].faceUp, 'The previous snapshot retains the face-down card.');
  });

  test('An empty column blocks dealing without changing the state or history', () => {
    const state = fixture(filled([[]]), stock());
    const game = createSession(state);
    equal([canDeal(state), game.act({ type: 'deal' }), game.canUndo, state.stock.length], [false, null, false, 10]);
  });

  test('The five stock deals append one face-up card per column in deck order', () => {
    const initial = createGame(4, seeded(18));
    const game = createSession(initial);
    for (let row = 0; row < 5; row++) {
      const before = game.state;
      const result = game.act({ type: 'deal' });
      const cards = result.events[0].cards;
      equal(cards.map(card => card.id), before.stock.slice(-10).reverse().map(card => card.id));
      assert(result.state.tableau.every((column, index) => column.at(-1).id === cards[index].id && column.at(-1).faceUp), 'Every column received its stock card.');
      equal([result.state.stock.length, result.state.score, result.state.moves], [40 - row * 10, 499 - row, row + 1]);
    }
    equal(game.act({ type: 'deal' }), null);
  });

  test('A same-suit K–A is collected immediately and the hidden card below flips', () => {
    const state = fixture([[card(1)], [down(6), ...run('spades', 12)]]);
    const result = applyAction(state, { type: 'move', from: 0, index: 0, to: 1 });
    equal(result.events.map(event => event.type), ['move', 'collect', 'flip']);
    equal(ranks(result.state.completed[0]), [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    equal([result.state.tableau[1].length, result.state.tableau[1][0].faceUp, result.state.score], [1, true, 599]);
  });

  test('A complete descending run of mixed suits stays on the table', () => {
    const state = fixture([[card(1, 'hearts')], run('spades', 12)]);
    const result = applyAction(state, { type: 'move', from: 0, index: 0, to: 1 });
    equal([result.state.tableau[1].length, result.state.completed.length, result.state.score], [13, 0, 499]);
  });

  test('One stock deal can collect runs and uncover hidden cards in multiple columns', () => {
    const deck = [...Array.from({ length: 8 }, () => down(7)), down(1, 'hearts'), down(1)];
    const state = fixture(filled([[down(5), ...run('spades', 12)], run('hearts', 12)]), deck);
    const result = applyAction(state, { type: 'deal' });
    equal(result.events.map(event => event.type), ['deal', 'collect', 'flip', 'collect']);
    equal(result.state.completed.map(cards => cards[0].suit), ['spades', 'hearts']);
    equal([result.state.score, result.state.tableau[0][0].faceUp, result.state.tableau[1].length], [699, true, 0]);
  });

  test('Only eight runs win; the winning action emits a win and undo reopens play', () => {
    const state = fixture([[card(1)], run('spades', 12)], [], Array.from({ length: 7 }, () => run()));
    const game = createSession(state);
    assert(!isWon(state), 'Seven runs are insufficient to win.');
    const result = game.act({ type: 'move', from: 0, index: 0, to: 1 });
    assert(isWon(result.state), 'The eighth run wins.');
    equal(result.events.map(event => event.type), ['move', 'collect', 'win']);
    equal(hint(result.state), { type: 'win' });
    assert(!isWon(game.undo().state), 'Undo reopens the winning action.');
    equal(layout(game.state), layout(state));
  });

  test('Undo restores ordered cards, face orientation, and stock across mixed actions', () => {
    const initial = fixture(filled([[down(5), card(1)], [down(9), ...run('spades', 12)]]), stock());
    const game = createSession(initial);
    const { state: afterMove } = game.act({ type: 'move', from: 0, index: 1, to: 1 });
    game.act({ type: 'deal' });
    equal(layout(game.undo().state), layout(afterMove));
    equal([game.state.score, game.state.moves], [597, 3]);
    equal(layout(game.undo().state), layout(initial));
    equal([game.state.score, game.state.moves, game.canUndo, game.undo()], [496, 4, false, null]);
  });

  test('The undo history retains more than 100 legal actions without a cap', () => {
    const state = fixture([[card(7)], [card(8)], [card(8, 'hearts')]]);
    const game = createSession(state);
    let from = 0;
    for (let step = 0; step < 240; step++) {
      const to = step % 2 + 1;
      assert(game.act({ type: 'move', from, index: from ? 1 : 0, to }), 'Every move should be recorded.');
      from = to;
    }
    for (let step = 0; step < 240; step++) assert(game.undo(), 'Every snapshot should be available.');
    equal(layout(game.state), layout(state));
    equal([game.state.score, game.state.moves, game.canUndo], [20, 480, false]);
  });

  test('Hints and double-tap prefer a suited connection to progress in another suit', () => {
    const state = fixture([[card(8)], [card(9)], [card(8, 'clubs'), card(9, 'hearts')], [down(4), card(7, 'hearts')], [card(9, 'clubs')]]);
    const recommendation = hint(state);
    equal([recommendation.from, recommendation.to, recommendation.reason], [0, 1, 'suit']);
    equal(bestMove(state, { from: 0, index: 0 }).to, 1);
  });

  test('Hints prefer uncovering a hidden card or freeing a column to cross-suit shuffling', () => {
    const state = fixture(filled([[card(13), card(8)], [card(9, 'hearts')], [down(4), card(8)], [card(13), card(9, 'diamonds')]]));
    const uncover = hint(state);
    equal([uncover.from, uncover.reason], [2, 'flip']);
    const free = hint(fixture(filled([[card(13), card(8)], [card(9, 'hearts')], [card(8)], [card(13), card(9, 'diamonds')]])));
    equal([free.from, free.reason], [2, 'space']);
    const rank = hint(fixture(filled([[card(13), card(8)], [card(9, 'hearts')]])));
    equal([rank.from, rank.to, rank.reason], [0, 1, 'rank']);
  });

  test('The hint recommends stock, then distinguishes empty stock and blocked stock', () => {
    equal(hint(fixture(filled([]), stock())), { type: 'deal' });
    equal(hint(fixture(filled([]))), { type: 'stuck', empty: [], stockRemaining: false });
    const blocked = fixture(filled([[]]), stock());
    equal(hint(blocked), { type: 'stuck', empty: [0], stockRemaining: true });
    equal(bestMove(blocked, { from: 1, index: 0 }).to, 0);
  });

  test('Seeded playable sequences preserve every card identity in all three difficulties', () => {
    for (const difficulty of [1, 2, 4]) {
      for (const seed of [5, 31, 112]) {
        const game = createSession(createGame(difficulty, seeded(seed)));
        const seen = new Set();
        for (let step = 0; step < 100; step++) {
          const state = game.state;
          const ids = [...state.tableau.flat(), ...state.stock, ...state.completed.flat()].map(card => card.id);
          equal([ids.length, new Set(ids).size], [104, 104]);
          assert(state.tableau.every(column => !column.length || column.at(-1).faceUp), 'Each occupied column ends face-up.');
          const move = hint(state);
          if (move.type !== 'move' && move.type !== 'deal') break;
          const key = state.tableau.map(column => column.map(card => card.id).join(',')).join('|');
          if (seen.has(key)) break;
          seen.add(key);
          assert(game.act(move), 'Every move recommended by the engine must be executable.');
        }
      }
    }
  });

  const passed = results.filter(result => result.pass).length;
  const summary = `${passed} / ${results.length} rule tests passed`;
  if (node) {
    for (const result of results) console.log(`${result.pass ? 'PASS' : 'FAIL'} ${result.name}${result.error ? ` — ${result.error}` : ''}`);
    console.log(summary);
    process.exitCode = passed === results.length ? 0 : 1;
  } else {
    document.getElementById('summary').textContent = summary;
    for (const result of results) {
      const item = document.createElement('li');
      item.className = result.pass ? 'pass' : 'fail';
      item.textContent = `${result.pass ? 'PASS' : 'FAIL'} — ${result.name}`;
      if (result.error) {
        const error = document.createElement('small');
        error.textContent = result.error;
        item.append(error);
      }
      document.getElementById('results').append(item);
    }
  }
}());
