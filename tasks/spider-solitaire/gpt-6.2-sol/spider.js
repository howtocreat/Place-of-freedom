/* The game and the offline test page share this DOM-free engine. */
(function (root) {
  'use strict';

  const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
  const COLUMN_COUNT = 10;
  const RUN_LENGTH = 13;
  const RUN_COUNT = 8;
  const START_SCORE = 500;
  const RUN_BONUS = 100;

  function createGame(difficulty, random = Math.random) {
    if (![1, 2, 4].includes(difficulty)) throw new RangeError('Choose 1, 2, or 4 suits.');

    const deck = [];
    for (let copy = 0; copy < RUN_COUNT; copy++) {
      const suit = SUITS[copy % difficulty];
      for (let rank = 1; rank <= RUN_LENGTH; rank++) {
        deck.push({ id: deck.length, suit, rank, faceUp: false });
      }
    }
    for (let index = deck.length - 1; index > 0; index--) {
      const swap = Math.floor(random() * (index + 1));
      [deck[index], deck[swap]] = [deck[swap], deck[index]];
    }

    const tableau = Array.from({ length: COLUMN_COUNT }, () => []);
    for (let row = 0; row < 6; row++) {
      for (let column = 0; column < COLUMN_COUNT; column++) {
        const height = column < 4 ? 6 : 5;
        if (row < height) {
          const card = deck.pop();
          tableau[column].push({ ...card, faceUp: row === height - 1 });
        }
      }
    }
    return { difficulty, tableau, stock: deck, completed: [], score: START_SCORE, moves: 0 };
  }

  function isSuitedStep(upper, lower) {
    return upper.faceUp && lower.faceUp && upper.suit === lower.suit && upper.rank === lower.rank + 1;
  }

  function canLift(column, index) {
    if (!Number.isInteger(index) || !column?.[index]?.faceUp) return false;
    for (let next = index + 1; next < column.length; next++) {
      if (!isSuitedStep(column[next - 1], column[next])) return false;
    }
    return true;
  }

  function canMove(state, from, index, to) {
    const source = state.tableau[from];
    const target = state.tableau[to];
    if (from === to || !target || !canLift(source, index)) return false;
    const bottom = target.at(-1);
    return !bottom || (bottom.faceUp && bottom.rank === source[index].rank + 1);
  }

  function emptyColumns(state) {
    return state.tableau.flatMap((column, index) => column.length ? [] : [index]);
  }

  function canDeal(state) {
    return state.stock.length >= COLUMN_COUNT && emptyColumns(state).length === 0;
  }

  function isWon(state) {
    return state.completed.length === RUN_COUNT;
  }

  function settleColumn(state, columnIndex, events) {
    const column = state.tableau[columnIndex];
    if (column.length && !column.at(-1).faceUp) {
      const card = { ...column.at(-1), faceUp: true };
      column[column.length - 1] = card;
      events.push({ type: 'flip', column: columnIndex, card });
    }

    const start = column.length - RUN_LENGTH;
    if (start >= 0 && column[start].rank === RUN_LENGTH && canLift(column, start)) {
      const cards = column.splice(start, RUN_LENGTH);
      const slot = state.completed.length;
      state.completed.push(cards);
      state.score += RUN_BONUS;
      events.push({ type: 'collect', column: columnIndex, slot, cards });
      settleColumn(state, columnIndex, events);
    }
  }

  function applyAction(state, action) {
    if (isWon(state)) return null;
    const isMove = action.type === 'move';
    if (isMove ? !canMove(state, action.from, action.index, action.to) : action.type !== 'deal' || !canDeal(state)) {
      return null;
    }

    const next = {
      ...state,
      tableau: state.tableau.map(column => column.slice()),
      stock: state.stock.slice(),
      completed: state.completed.slice(),
      score: state.score - 1,
      moves: state.moves + 1,
    };
    const events = [];
    if (isMove) {
      const cards = next.tableau[action.from].splice(action.index);
      next.tableau[action.to].push(...cards);
      events.push({ type: 'move', from: action.from, to: action.to, cards });
      settleColumn(next, action.from, events);
      settleColumn(next, action.to, events);
    } else {
      const cards = next.tableau.map(column => {
        const card = { ...next.stock.pop(), faceUp: true };
        column.push(card);
        return card;
      });
      events.push({ type: 'deal', cards });
      next.tableau.forEach((_, index) => settleColumn(next, index, events));
    }
    if (isWon(next)) events.push({ type: 'win' });
    return { state: next, events };
  }

  function createSession(initialState) {
    let state = initialState;
    const history = [];

    return {
      get state() { return state; },
      get canUndo() { return history.length > 0; },
      act(action) {
        const result = applyAction(state, action);
        if (!result) return null;
        history.push(state);
        state = result.state;
        return result;
      },
      undo() {
        if (!history.length) return null;
        const previous = history.pop();
        // Restore the layout and reverse its bonuses. All action costs remain cumulative.
        const reversedBonus = (state.completed.length - previous.completed.length) * RUN_BONUS;
        state = { ...previous, score: state.score - reversedBonus - 1, moves: state.moves + 1 };
        return { state, events: [{ type: 'undo' }] };
      },
    };
  }

  function rankMove(state, from, index, to) {
    const source = state.tableau[from];
    const target = state.tableau[to];
    const suited = target.at(-1)?.suit === source[index].suit;
    const flips = index > 0 && !source[index - 1].faceUp;
    const frees = index === 0 && target.length > 0;
    // Moving a whole column to an empty column only swaps their labels.
    if (index === 0 && !target.length) return null;
    const priority = suited ? 3 : flips || frees ? 2 : 1;
    const reason = suited ? 'suit' : flips ? 'flip' : frees ? 'space' : target.length ? 'rank' : 'empty';
    const weight = (flips ? 30 : 0) + (frees ? 15 : 0) + source.length - index;
    return { type: 'move', from, index, to, reason, value: priority * 100 + weight };
  }

  function bestMove(state, source) {
    let best = null;
    for (let from = 0; from < COLUMN_COUNT; from++) {
      if (source && from !== source.from) continue;
      const column = state.tableau[from];
      for (let index = column.length - 1; index >= 0; index--) {
        if (!canLift(column, index)) break;
        if (source && index !== source.index) continue;
        for (let to = 0; to < COLUMN_COUNT; to++) {
          if (!canMove(state, from, index, to)) continue;
          const move = rankMove(state, from, index, to);
          if (move && (!best || move.value > best.value)) best = move;
          if (!move && source && !best) {
            best = { type: 'move', from, index, to, reason: 'empty', value: 0 };
          }
        }
      }
    }
    return best;
  }

  function hint(state) {
    if (isWon(state)) return { type: 'win' };
    const move = bestMove(state);
    if (move) return move;
    if (canDeal(state)) return { type: 'deal' };
    return { type: 'stuck', empty: emptyColumns(state), stockRemaining: state.stock.length > 0 };
  }

  const api = Object.freeze({
    SUITS, COLUMN_COUNT, RUN_LENGTH, RUN_COUNT, createGame, canLift, canMove,
    emptyColumns, canDeal, isWon, applyAction, createSession, bestMove, hint,
  });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Spider = api;
}(globalThis));
