(function () {
  'use strict';
  const { t } = window.GameLanguage;


  const $ = id => document.getElementById(id);
  const rules = window.Spider;
  const suits = { spades: '♠', hearts: '♥', clubs: '♣', diamonds: '♦' };
  const ranks = [null, 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const pipPositions = {
    2: ['CT', 'CB'],
    3: ['CT', 'CM', 'CB'],
    4: ['LT', 'RT', 'LB', 'RB'],
    5: ['LT', 'RT', 'CM', 'LB', 'RB'],
    6: ['LT', 'RT', 'LM', 'RM', 'LB', 'RB'],
    7: ['LT', 'RT', 'CU', 'LM', 'RM', 'LB', 'RB'],
    8: ['LT', 'RT', 'CU', 'LM', 'RM', 'CD', 'LB', 'RB'],
    9: ['LT', 'RT', 'LU', 'RU', 'CM', 'LD', 'RD', 'LB', 'RB'],
    10: ['LT', 'RT', 'LU', 'RU', 'CN', 'CS', 'LD', 'RD', 'LB', 'RB'],
  };
  const pipX = { L: 30, C: 50, R: 70 };
  const pipY = { T: 23, U: 41, N: 31, M: 50, S: 69, D: 59, B: 77 };
  const levels = { 1: '1 Suit', 2: '2 Suits', 4: '4 Suits' };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const tableau = $('tableau');
  const scroll = $('tableau-scroll');
  const stock = $('stock-button');
  const completed = $('completed');
  const effects = $('effects');
  const status = $('status');

  let memory = {};
  try {
    memory = JSON.parse(localStorage.getItem('spider-solitaire-v1')) || {};
  } catch { /* The in-memory state is already available. */ }
  const stats = memory.stats || {};
  const settings = { theme: 'green', muted: false, ...memory.settings };

  function save() {
    try {
      localStorage.setItem('spider-solitaire-v1', JSON.stringify({ stats, settings }));
    } catch { /* Retain the current session's records if storage is blocked. */ }
  }

  function record(level) {
    return stats[level] ||= { games: 0, wins: 0, high: null, best: null };
  }

  let session, selected, hint, gesture, lastTap, blocking, suppressClick;
  let elapsed, startedAt, recordedWin, startedGame;
  let audio;
  let soundQueue = [];

  function updateSettings() {
    const midnight = settings.theme === 'midnight';
    document.documentElement.dataset.theme = settings.theme;
    $('theme-button').setAttribute('aria-pressed', midnight);
    $('theme-button').title = midnight ? t("Switch to classic green") : t("Switch to midnight blue");
    $('theme-button').querySelector('use').setAttribute('href', midnight ? '#icon-sun' : '#icon-moon');
    $('sound-button').setAttribute('aria-pressed', settings.muted);
    $('sound-button').title = settings.muted ? t("Unmute sound") : t("Mute sound");
    $('sound-button').querySelector('use').setAttribute('href', settings.muted ? '#icon-muted' : '#icon-sound');
  }

  function enableAudio() {
    if (settings.muted) return;
    try {
      audio ||= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { /* Audio is optional on browsers that disable it. */ }
  }

  function play(name) {
    if (!audio || settings.muted) return;
    soundQueue = soundQueue.filter(({ end }) => end > audio.currentTime);
    function paper(delay, length, cutoff, volume) {
      const buffer = audio.createBuffer(1, Math.round(audio.sampleRate * length), audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      const time = audio.currentTime + delay;
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(cutoff, time);
      filter.frequency.exponentialRampToValueAtTime(cutoff * .53, time + length);
      gain.gain.setValueAtTime(.001, time);
      gain.gain.linearRampToValueAtTime(volume, time + .009);
      gain.gain.exponentialRampToValueAtTime(.001, time + length);
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start(time);
      soundQueue.push({ source, end: time + length });
    }
    function note(frequency, delay, length, volume) {
      const source = audio.createOscillator();
      const gain = audio.createGain();
      const time = audio.currentTime + delay;
      source.type = 'sine';
      source.frequency.value = frequency;
      gain.gain.setValueAtTime(.001, time);
      gain.gain.linearRampToValueAtTime(volume, time + .018);
      gain.gain.exponentialRampToValueAtTime(.001, time + length);
      source.connect(gain).connect(audio.destination);
      source.start(time);
      source.stop(time + length);
      soundQueue.push({ source, end: time + length });
    }
    switch (name) {
      case 'lift': paper(0, .066, 2200, .13); break;
      case 'move': paper(0, .085, 1000, .19); break;
      case 'flip': paper(.08, .09, 2700, .17); break;
      case 'deal':
        for (let i = 0; i < 10; i++) paper(i * .022, .052, 1600, .09);
        break;
      case 'collect':
        paper(.10, .19, 1800, .19);
        [523.25, 659.25, 783.99].forEach((frequency, index) => note(frequency, .25 + index * .047, .25, .045));
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => note(frequency, .56 + index * .115, .58, .055));
        break;
      case 'undo': paper(0, .105, 1900, .11); break;
    }
  }

  function silence() {
    for (const { source } of soundQueue) source.stop();
    soundQueue = [];
  }

  let currentStatus = () => "";
  function announce(format, tone = '') {
    currentStatus = format;
    status.textContent = format();
    status.dataset.tone = tone;
  }

  function timePlayed() {
    return Math.floor((elapsed + (startedAt === null ? 0 : performance.now() - startedAt)) / 1000);
  }

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function updateClock() {
    const time = formatTime(timePlayed());
    if ($('time').textContent !== time) $('time').textContent = time;
  }

  function face(card) {
    const suit = suits[card.suit];
    const corner = `<span>${ranks[card.rank]}</span><b>${suit}</b>`;
    const pip = `<span class="pip" aria-hidden="true">${suit}</span>`;
    let art = pip;
    if (card.rank > 10) art = `<span class="face-art" aria-hidden="true">${pip}</span>`;
    else if (pipPositions[card.rank]) {
      const spots = pipPositions[card.rank].map(([column, row]) => {
        const y = pipY[row];
        return `<span class="pip spot" style="--x:${pipX[column]}%;--y:${y}%;--turn:${y > 50 ? 180 : 0}deg">${suit}</span>`;
      }).join('');
      art = `<span class="pip-grid" aria-hidden="true">${spots}</span><span class="compact-pip">${pip}</span>`;
    }
    return `<span class="corner" aria-hidden="true">${corner}</span>${art}<span class="corner echo" aria-hidden="true">${corner}</span>`;
  }

  function color(card) {
    return card.suit === 'hearts' || card.suit === 'diamonds' ? ' red' : '';
  }

  function suitsLabel(card) {
    const rank = { 1: t("Ace"), 11: t("Jack"), 12: t("Queen"), 13: t("King") }[card.rank] || card.rank;
    return t("{0} of {1}", rank, t(card.suit));
  }

  function layout() {
    const state = session.state;
    if (!tableau.firstElementChild) return;
    let height = 0;
    for (const [index, column] of state.tableau.entries()) {
      const pile = tableau.children[index];
      const width = pile.getBoundingClientRect().width;
      const cardHeight = width * 7 / 5;
      const corner = pile.querySelector('.corner');
      const cornerHeight = corner ? corner.getBoundingClientRect().height : 10;
      const minimumFace = Math.ceil(cardHeight * .04 + cornerHeight + 2);
      const normalFace = Math.max(minimumFace, Math.round(width * .31));
      const normalBack = Math.max(4, Math.round(width * .115));
      const down = column.reduce((total, card) => total + !card.faceUp, 0);
      const up = Math.max(column.length - down - 1, 0);
      const minStack = down * 3 + up * minimumFace;
      const room = scroll.clientHeight - cardHeight - 5;
      const extra = down * (normalBack - 3) + up * (normalFace - minimumFace);
      const expansion = Math.max(0, Math.min(1, (room - minStack) / Math.max(1, extra)));
      let top = 0;
      for (const [cardIndex, card] of column.entries()) {
        pile.children[cardIndex].style.setProperty('--top', `${top}px`);
        if (cardIndex < column.length - 1) {
          top += card.faceUp ? minimumFace + expansion * (normalFace - minimumFace) : 3 + expansion * (normalBack - 3);
        }
      }
      height = Math.max(height, cardHeight + top + 5);
    }
    tableau.style.minHeight = `max(100%, ${Math.ceil(height)}px)`;
  }

  function paintMarks() {
    const { state } = session;
    const source = gesture?.dragging ? gesture : selected;
    for (const [index, pile] of [...tableau.children].entries()) {
      pile.classList.toggle('hint-target', hint?.type === 'move' && hint.to === index);
      pile.classList.toggle('blocked', blocking.includes(index));
      const legal = source && rules.canMove(state, source.from, source.index, index);
      pile.classList.toggle('legal', Boolean(legal));
      pile.classList.toggle('over', Boolean(legal && gesture?.dragging && gesture.over === index));
      for (const card of pile.querySelectorAll('[data-index]')) {
        const cardIndex = Number(card.dataset.index);
        card.classList.toggle('selected', Boolean(selected?.from === index && cardIndex >= selected.index && !gesture?.dragging));
        card.classList.toggle('drag-source', Boolean(gesture?.dragging && gesture.from === index && cardIndex >= gesture.index));
        card.classList.toggle('hint-source', Boolean(hint?.from === index && cardIndex >= hint.index));
      }
    }
    stock.classList.toggle('hint-stock', hint?.type === 'deal');
  }

  function render(focusColumn) {
    const { state, canUndo } = session;
    const active = document.activeElement;
    const focusedPile = active?.closest('.pile');
    const restoreFocus = focusColumn ?? (focusedPile ? Number(focusedPile.dataset.column) : null);
    const activeStock = active === stock;
    $('difficulty-label').textContent = t(levels[state.difficulty]);
    $('score').textContent = state.score;
    $('moves').textContent = state.moves;
    $('undo-button').disabled = !canUndo;
    $('hint-button').disabled = rules.isWon(state);
    updateClock();
    $('tableau').closest('.board').classList.toggle('won', rules.isWon(state));

    const deals = state.stock.length / rules.COLUMN_COUNT;
    $('stock-count').textContent = t("{0} Left", deals);
    stock.classList.toggle('has-stock', deals > 0);
    stock.disabled = deals === 0;
    stock.setAttribute('aria-label', deals ? t("Deal ten cards. {0} {1} left.", deals, deals === 1 ? 'deal' : 'deals') : t("Stock empty"));
    stock.innerHTML = deals ? [
      ...Array.from({ length: Math.min(3, deals - 1) }, (_, index) => `<span class="card back stock-layer" style="--offset:${2 * (Math.min(3, deals - 1) - index)}px" aria-hidden="true"></span>`),
      '<span class="card back stock-card" aria-hidden="true"><svg class="stock-arrow" viewBox="0 0 24 24"><path d="M12 4v15m-5-5 5 5 5-5M7 4h10"/></svg></span>',
    ].join('') : '<span class="slot-glyph" aria-hidden="true">×</span>';

    $('run-count').textContent = `${state.completed.length} / 8`;
    completed.innerHTML = Array.from({ length: rules.RUN_COUNT }, (_, index) => {
      const card = state.completed[index]?.[0];
      const slot = card ? `<span class="card face${color(card)}" aria-hidden="true">${face(card)}</span>` : '<span class="slot-glyph" aria-hidden="true">♠</span>';
      const label = card ? t("Completed {0} run", t(card.suit)) : t("Empty run slot {0}", index + 1);
      return `<div class="slot" role="img" aria-label="${label}">${slot}</div>`;
    }).join('');

    tableau.innerHTML = state.tableau.map((column, from) => {
      const cards = column.map((card, index) => {
        if (!card.faceUp) return `<span class="card back" aria-hidden="true" data-id="${card.id}"></span>`;
        const canLift = !rules.isWon(state) && rules.canLift(column, index);
        const end = index === column.length - 1;
        const label = t("{0}, column {1}{2}", suitsLabel(card), from + 1, canLift && !end ? t(", {0} card run", column.length - index) : '');
        return `<button type="button" class="card face${color(card)}${end ? ' landing' : ''}" data-id="${card.id}" data-index="${index}" data-lift="${canLift}" ${canLift || end ? '' : 'tabindex="-1"'} aria-label="${label}">${face(card)}</button>`;
      }).join('');
      const empty = `<button type="button" class="slot landing" aria-label="${t("Empty column {0}", from + 1)}"><span class="slot-glyph" aria-hidden="true">♠</span></button>`;
      return `<div class="pile" role="group" aria-label="${t("Column {0}, {1} cards", from + 1, column.length)}" data-column="${from}">${cards || empty}</div>`;
    }).join('');

    layout();
    paintMarks();
    if (restoreFocus !== null) tableau.children[restoreFocus]?.querySelector('.landing')?.focus({ preventScroll: true });
    else if (activeStock && stock.disabled) $(rules.isWon(state) ? 'undo-button' : 'hint-button').focus();
  }

  function clearMarks() {
    selected = null;
    hint = null;
    blocking = [];
  }

  function reset(difficulty) {
    cancelGesture();
    effects.replaceChildren();
    silence();
    session = rules.createSession(rules.createGame(difficulty));
    elapsed = 0;
    startedAt = null;
    startedGame = false;
    recordedWin = false;
    lastTap = null;
    suppressClick = false;
    clearMarks();
    scroll.scrollTop = 0;
    render();
    announce(() => t("Build suited runs from King to Ace."));
  }

  function cloneStack(cards, width, spacing, className) {
    const wrapper = document.createElement('div');
    wrapper.className = className;
    wrapper.style.width = `${width}px`;
    wrapper.innerHTML = cards.map((card, index) => `<div class="card face${color(card)}" style="--top:${index * spacing}px">${face(card)}</div>`).join('');
    return wrapper;
  }

  function flyRun(event, previousBounds, ordinal) {
    const { left, top, width } = previousBounds;
    const destination = completed.children[event.slot].getBoundingClientRect();
    const wrapper = cloneStack(event.cards, width, 1.6, 'flight');
    effects.append(wrapper);
    const frames = [
      { transform: `translate(${left}px, ${top}px) scale(1)`, opacity: 1 },
      { transform: `translate(${destination.left}px, ${destination.top}px) scale(.93)`, opacity: 1, offset: .84 },
      { transform: `translate(${destination.left}px, ${destination.top}px) scale(.93)`, opacity: 0 },
    ];
    const motion = wrapper.animate(frames, { duration: 465, delay: ordinal * 85, easing: 'cubic-bezier(.23,.75,.23,1)', fill: 'both' });
    motion.onfinish = () => wrapper.remove();
  }

  function celebrate() {
    const origin = completed.getBoundingClientRect();
    for (let index = 0; index < 24; index++) {
      const card = document.createElement('div');
      const suit = rules.SUITS[index % session.state.difficulty];
      card.className = `card face celebration-card${color({ suit })}`;
      card.innerHTML = face({ suit, rank: index % 13 + 1 });
      card.style.left = `${origin.left + origin.width * ((index % 8) + .4) / 8}px`;
      card.style.top = `${origin.top}px`;
      effects.append(card);
      const drift = (Math.random() - .5) * Math.min(window.innerWidth, 720);
      const rotate = (Math.random() - .5) * 620;
      const motion = card.animate([
        { transform: 'translateY(0) scale(.5)', opacity: 0 },
        { transform: `translate(${drift * .34}px, ${-40 - Math.random() * 130}px) rotate(${rotate * .23}deg) scale(.9)`, opacity: 1, offset: .26 },
        { transform: `translate(${drift}px, ${window.innerHeight}px) rotate(${rotate}deg) scale(.72)`, opacity: .15 },
      ], { duration: 1390 + Math.random() * 500, delay: 530 + index * 42, easing: 'ease-in', fill: 'both' });
      motion.onfinish = () => card.remove();
    }
  }

  function animateEvents(events, bounds) {
    if (reducedMotion.matches || !Element.prototype.animate) return;
    let collected = 0;
    for (const event of events) {
      if (event.type === 'collect') flyRun(event, bounds[event.column], collected++);
      if (event.type === 'win') celebrate();
      if (event.type === 'flip') {
        tableau.querySelector(`[data-id="${event.card.id}"]`)?.animate([
          { rotate: 'y 85deg', filter: 'brightness(.8)' }, { rotate: 'y 0deg', filter: 'brightness(1)' },
        ], { duration: 215, easing: 'ease-out' });
      }
      if (event.type === 'deal') {
        event.cards.forEach((card, index) => {
          tableau.querySelector(`[data-id="${card.id}"]`)?.animate([
            { translate: '0 -11px', opacity: .35 }, { translate: '0 0', opacity: 1 },
          ], { delay: index * 19, duration: 159, easing: 'ease-out', fill: 'backwards' });
        });
      }
    }
  }

  function act(action, keyboard = false) {
    const result = session.act(action);
    if (!result) return false;
    const bounds = [...tableau.querySelectorAll('.landing')].map(node => node.getBoundingClientRect());
    if (!startedGame) {
      startedGame = true;
      record(result.state.difficulty).games++;
      save();
    }
    if (startedAt === null) startedAt = performance.now();
    const won = rules.isWon(result.state);
    const collections = result.events.filter(event => event.type === 'collect');
    if (won) {
      elapsed += performance.now() - startedAt;
      startedAt = null;
      if (!recordedWin) {
        recordedWin = true;
        const entry = record(result.state.difficulty);
        entry.wins++;
        entry.high = Math.max(entry.high ?? -Infinity, result.state.score);
        entry.best = Math.min(entry.best ?? Infinity, timePlayed());
        save();
      }
    }
    clearMarks();
    lastTap = null;
    render(keyboard && action.type === 'move' ? action.to : undefined);
    animateEvents(result.events, bounds);
    for (const event of result.events) play(event.type);
    if (won) announce(() => t("You won! All eight runs completed in {0}.", formatTime(timePlayed())), 'notice');
    else if (collections.length) announce(() => t("Completed {0}.", collections.length === 1 ? t("a {0} run", t(collections[0].cards[0].suit)) : t("{0} runs", collections.length)), 'notice');
    else if (action.type === 'deal') announce(() => t("Dealt one card to each column."));
    else announce(() => t("Moved to column {0}.", action.to + 1));
    return true;
  }

  function undo() {
    const wasWon = rules.isWon(session.state);
    if (!session.undo()) return;
    if (wasWon) startedAt = performance.now();
    cancelGesture();
    effects.replaceChildren();
    silence();
    clearMarks();
    lastTap = null;
    render();
    play('undo');
    announce(() => t("Last action undone."));
  }

  function deal() {
    if (gesture || rules.isWon(session.state)) return;
    if (act({ type: 'deal' })) return;
    clearMarks();
    blocking = rules.emptyColumns(session.state);
    paintMarks();
    const columns = blocking.map(index => index + 1).join(', ');
    announce(() => t("Fill the empty {0} ({1}) before dealing.", blocking.length === 1 ? 'column' : 'columns', columns), 'warning');
  }

  function showHint() {
    if (gesture) return;
    clearMarks();
    lastTap = null;
    hint = rules.hint(session.state);
    if (hint.type === 'move') {
      const { from, to, reason, index } = hint;
      const source = tableau.children[from].querySelector(`[data-index="${index}"]`);
      source.scrollIntoView({ block: 'nearest' });
      const detail = {
        suit: "Join a suited run.", flip: "Turn over a hidden card.",
        space: "Free up a column.", rank: "Build down by one rank.", empty: "Use an empty column."
      }[reason];
      announce(() => t("Column {0} → {1}. {2}", from + 1, to + 1, t(detail)), 'notice');
    } else if (hint.type === 'deal') {
      announce(() => t("No useful moves. Deal the next row from the stock."), 'notice');
    } else if (hint.type === 'stuck') {
      if (hint.stockRemaining) blocking = hint.empty;
      announce(() => hint.stockRemaining ? t("No useful moves. Empty columns block the stock. Try Undo.") : t("No useful moves and the stock is empty. Try Undo or start a new game."), 'warning');
    }
    paintMarks();
  }

  function locationOf(element) {
    const pile = element?.closest('.pile');
    return pile ? Number(pile.dataset.column) : null;
  }

  function tap(event) {
    if (rules.isWon(session.state) || gesture?.dragging) return;
    if (suppressClick && event.detail > 0) {
      suppressClick = false;
      return;
    }
    const target = event.target.closest('button[data-index]');
    const from = locationOf(event.target);
    if (from === null) return;
    const index = target ? Number(target.dataset.index) : -1;
    const doubleTap = target && event.detail > 0 && (event.detail === 2 || (lastTap?.id === target.dataset.id && performance.now() - lastTap.time < 370));
    lastTap = target && event.detail > 0 ? { id: target.dataset.id, time: performance.now() } : null;
    if (doubleTap && target.dataset.lift === 'true') {
      const move = rules.bestMove(session.state, { from, index });
      if (move) act(move);
      else announce(() => t("This card or run has no legal destination."), 'warning');
      lastTap = null;
      return;
    }
    if (selected && from !== selected.from && act({ type: 'move', ...selected, to: from }, event.detail === 0)) return;
    const wasSelected = selected?.from === from && selected.index === index;
    clearMarks();
    if (target?.dataset.lift === 'true' && !wasSelected) {
      selected = { from, index };
      play('lift');
      const card = session.state.tableau[from][index];
      announce(() => t("Selected {0}. Choose a highlighted column.", suitsLabel(card)));
    } else if (target && target.dataset.lift !== 'true') {
      announce(() => t("Lift only a descending run of the same suit."), 'warning');
    } else {
      announce(() => wasSelected ? t("Selection cleared.") : t("Select a face-up card or suited run."));
    }
    paintMarks();
  }

  function beginGesture(event) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    const card = event.target.closest('[data-lift="true"]');
    if (!card || gesture) return;
    const rect = card.getBoundingClientRect();
    gesture = {
      from: locationOf(card), index: Number(card.dataset.index), pointer: event.pointerId,
      x: event.clientX, y: event.clientY, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top,
      width: rect.width, dragging: false, over: null, ghost: null,
    };
  }

  function moveGesture(event) {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    if (!gesture.dragging) {
      if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 6) return;
      clearMarks();
      lastTap = null;
      gesture.dragging = true;
      tableau.setPointerCapture(event.pointerId);
      const run = session.state.tableau[gesture.from].slice(gesture.index);
      const room = scroll.clientHeight - gesture.width * 7 / 5;
      const gap = Math.max(9, Math.min(gesture.width * .31, room / Math.max(1, run.length - 1)));
      gesture.ghost = cloneStack(run, gesture.width, gap, 'drag-ghost');
      effects.append(gesture.ghost);
      play('lift');
      paintMarks();
    }
    const left = Math.max(0, Math.min(window.innerWidth - gesture.width, event.clientX - gesture.offsetX));
    gesture.ghost.style.transform = `translate(${left}px, ${event.clientY - gesture.offsetY}px)`;
    const over = locationOf(document.elementFromPoint(event.clientX, event.clientY));
    if (over !== gesture.over) {
      gesture.over = over;
      paintMarks();
    }
  }

  function cancelGesture() {
    if (!gesture) return;
    const { ghost, pointer, dragging } = gesture;
    gesture = null;
    ghost?.remove();
    if (dragging && tableau.hasPointerCapture(pointer)) tableau.releasePointerCapture(pointer);
  }

  function endGesture(event) {
    if (!gesture || event.pointerId !== gesture.pointer) return;
    const { from, index, dragging } = gesture;
    const to = locationOf(document.elementFromPoint(event.clientX, event.clientY));
    cancelGesture();
    if (!dragging) return;
    suppressClick = true;
    if (event.type === 'pointerup' && to !== null && act({ type: 'move', from, index, to })) return;
    announce(() => t("Drag canceled. Drop on a highlighted column."), 'warning');
    paintMarks();
  }

  function openNewGame() {
    const { difficulty } = session.state;
    $('new-form').querySelector(`[value="${difficulty}"]`).checked = true;
    $('new-description').textContent = startedGame && !rules.isWon(session.state)
      ? t("Dealing a new game ends the current game.") : t("Choose how many suits to play with.");
    $('new-dialog').showModal();
  }

  function showStats() {
    $('statistics').innerHTML = Object.entries(levels).map(([level, label]) => {
      const { games, wins, high, best } = record(level);
      const percentage = games ? `${Math.round(wins / games * 100)}%` : '—';
      return `<section class="stat-group"><h3>${t(label)}</h3><dl>
        <div><dt>${t("Wins")}</dt><dd>${wins}</dd></div>
        <div><dt>${t("Win rate")}</dt><dd>${percentage}</dd></div>
        <div><dt>${t("High score")}</dt><dd>${high ?? '—'}</dd></div>
        <div><dt>${t("Best time")}</dt><dd>${best === null ? '—' : formatTime(best)}</dd></div>
      </dl></section>`;
    }).join('');
    $('stats-dialog').showModal();
  }

  reset(1);
  updateSettings();
  new ResizeObserver(layout).observe(scroll);
  window.setInterval(updateClock, 250);
  document.addEventListener('pointerdown', enableAudio, { capture: true });
  document.addEventListener('keydown', event => {
    enableAudio();
    if (document.querySelector('dialog[open]') || event.repeat || event.altKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key === 'z') {
      event.preventDefault();
      undo();
    } else if (key === 'h' && !event.ctrlKey && !rules.isWon(session.state)) {
      event.preventDefault();
      showHint();
    } else if (key === 'escape') {
      cancelGesture();
      clearMarks();
      lastTap = null;
      paintMarks();
      announce(() => t("Selection cleared."));
    }
  });
  tableau.addEventListener('click', tap);
  tableau.addEventListener('pointerdown', beginGesture);
  window.addEventListener('pointermove', moveGesture);
  window.addEventListener('pointerup', endGesture);
  window.addEventListener('pointercancel', endGesture);
  tableau.addEventListener('lostpointercapture', event => {
    if (event.target === tableau) endGesture(event);
  });
  stock.addEventListener('click', deal);
  $('undo-button').addEventListener('click', undo);
  $('hint-button').addEventListener('click', showHint);
  $('new-button').addEventListener('click', openNewGame);
  $('difficulty-button').addEventListener('click', openNewGame);
  $('new-form').addEventListener('submit', event => {
    event.preventDefault();
    reset(Number(new FormData(event.currentTarget).get('difficulty')));
    $('new-dialog').close();
  });
  $('stats-button').addEventListener('click', showStats);
  $('help-button').addEventListener('click', () => $('help-dialog').showModal());
  for (const button of document.querySelectorAll('.dialog-close')) {
    button.addEventListener('click', () => button.closest('dialog').close());
  }
  $('theme-button').addEventListener('click', () => {
    settings.theme = settings.theme === 'midnight' ? 'green' : 'midnight';
    updateSettings();
    save();
  });
  $('sound-button').addEventListener('click', () => {
    settings.muted = !settings.muted;
    if (settings.muted) silence();
    else { enableAudio(); play('lift'); }
    updateSettings();
    save();
  });
  document.addEventListener("game-language-change", () => {
    updateSettings();
    render();
    announce(currentStatus, status.dataset.tone);
  });
}());
