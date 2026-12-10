'use strict';

(() => {
  const core = ChessCore;
  const engine = createChessEngine(core, createChessBook(core));
  const pieces = ChessPieces;
  const $ = id => document.getElementById(id);
  const board = $('board');
  const dialog = $('dialog');
  const levels = { beginner: '入门', casual: '进阶', expert: '高手', master: '大师' };
  const reasons = {
    mate: '将杀', stalemate: '逼和', repetition: '三次重复', fifty: '五十回合规则',
    material: '子力不足', resign: '认输', agreed: '双方同意'
  };
  const sideName = side => side === core.WHITE ? '白方' : '黑方';
  const weights = [0, 1, 3, 3, 5, 9, 0];
  const storeKey = 'place-of-freedom-chess-gpt-6-v1';
  let scores = Object.fromEntries(Object.keys(levels).map(level => [level, [0, 0, 0]]));
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey));
    for (const level of Object.keys(levels)) {
      if (saved?.[level]?.length === 3 && saved[level].every(n => Number.isInteger(n) && n >= 0)) scores[level] = saved[level];
    }
  } catch {
    // File origins and private browsing can restrict storage.
  }

  let draftMode = 'ai', mode = 'ai', level = 'casual', human = core.WHITE, flipped = false;
  let p, moves, end, rated, recorded, last, selected, suggestion, records;
  let job, jobKind, startTimer, depth, botNote, drag, suppressClick;
  let audio, muted = false, green = false;
  const cells = Array.from({ length: 64 }, (_, index) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.index = index;
    el.tabIndex = index === 60 ? 0 : -1;
    board.append(el);
    return el;
  });
  $('brand-piece').innerHTML = pieces.svg(-core.KNIGHT);

  const displayed = index => core.SQUARES[flipped ? 63 - index : index];
  const isHumanTurn = () => mode === 'local' || p.side === human;
  const mayMove = () => !end && isHumanTurn() && !dialog.open;

  function announce(message = '') {
    $('announcement').textContent = message;
  }

  function updateScores() {
    const root = $('scores');
    root.replaceChildren();
    for (const [difficulty, name] of Object.entries(levels)) {
      const row = document.createElement('div');
      row.className = 'score-row';
      for (const value of [name, ...scores[difficulty]]) {
        const col = document.createElement('span');
        col.textContent = value;
        row.append(col);
      }
      root.append(row);
    }
  }

  function storeScores() {
    updateScores();
    try { localStorage.setItem(storeKey, JSON.stringify(scores)); } catch { /* Memory still holds the scores. */ }
  }

  function recordEnd() {
    if (end && mode === 'ai' && rated && recorded === null) {
      recorded = end.winner ? (end.winner === human ? 0 : 2) : 1;
      scores[level][recorded]++;
      storeScores();
    }
  }

  function renderBoard() {
    const checkedKing = core.checked(p) ? p.kings[p.side === core.WHITE ? 0 : 1] : -1;
    const destinations = new Map();
    for (const move of moves) {
      if (core.from(move) === selected) destinations.set(core.to(move), Boolean(core.flags(move) & core.CAPTURE));
    }
    cells.forEach((cell, index) => {
      const sq = displayed(index), piece = p.board[sq], name = core.name(sq);
      const rank = index >> 3, file = index & 7;
      const css = ['cell'];
      if ((rank + file) & 1) css.push('dark');
      if (last && (core.from(last) === sq || core.to(last) === sq)) css.push('last');
      if (selected === sq) css.push('selected');
      if (destinations.has(sq)) css.push('available', ...(destinations.get(sq) ? ['capture'] : []));
      if (suggestion && (core.from(suggestion) === sq || core.to(suggestion) === sq)) css.push('hint');
      if (checkedKing === sq) css.push('check');
      if (drag?.ghost && drag.from === sq) css.push('drag-source');
      cell.className = css.join(' ');
      const marker = sq + ':' + piece;
      if (cell.dataset.marker !== marker) {
        cell.dataset.marker = marker;
        cell.innerHTML = pieces.svg(piece)
          + (file === 0 ? '<span aria-hidden="true" class="coord rank">' + name[1] + '</span>' : '')
          + (rank === 7 ? '<span aria-hidden="true" class="coord file">' + name[0] + '</span>' : '');
      }
      cell.dataset.square = name;
      cell.setAttribute('aria-label', name + ' ' + pieces.label(piece) + (destinations.has(sq) ? '，合法落点' : ''));
      cell.setAttribute('aria-pressed', String(selected === sq));
    });
  }

  function renderPlayers() {
    let material = 0;
    for (const sq of core.SQUARES) material += Math.sign(p.board[sq]) * weights[Math.abs(p.board[sq])];
    for (const [id, side] of [['top-player', flipped ? core.WHITE : core.BLACK], ['bottom-player', flipped ? core.BLACK : core.WHITE]]) {
      const player = $(id);
      const taken = records.filter(entry => entry.side === side && entry.victim)
        .map(entry => entry.victim).sort((a, b) => Math.abs(b) - Math.abs(a));
      const label = mode === 'ai' ? (side === human ? '玩家' : 'AI · ' + levels[level]) : (side === core.WHITE ? '玩家 1' : '玩家 2');
      player.classList.toggle('active', !end && p.side === side);
      player.innerHTML = '<div class="player-icon">' + pieces.svg(side * core.KING) + '</div>'
        + '<div class="player-info"><strong>' + sideName(side) + '</strong><small>' + label + '</small></div>'
        + '<div class="captured" aria-label="' + sideName(side) + '吃掉的棋子：'
        + (taken.length ? taken.map(pieces.label).join('、') : '无') + '">'
        + taken.map(pieces.svg).join('')
        + (material * side > 0 ? '<span class="material" title="净子力领先">+' + material * side + '</span>' : '') + '</div>';
    }
  }

  function renderNotation() {
    const list = $('moves');
    list.replaceChildren();
    const rows = new Map();
    for (const entry of records) {
      if (!rows.has(entry.full)) rows.set(entry.full, {});
      rows.get(entry.full)[entry.side] = entry;
    }
    for (const [full, turns] of rows) {
      const row = document.createElement('li');
      row.className = 'move-row';
      for (const [index, value] of [full + '.', turns[core.WHITE], turns[core.BLACK]].entries()) {
        const col = document.createElement('span');
        col.textContent = index === 0 ? value : value?.san || '—';
        if (value === records.at(-1)) col.className = 'current-move';
        row.append(col);
      }
      list.append(row);
    }
    list.scrollTop = list.scrollHeight;
    $('empty-moves').hidden = records.length > 0;
    $('move-count').textContent = records.length + ' 手';
  }

  function renderEval() {
    const cp = engine.evaluate(p);
    let advantage = Math.max(3, Math.min(97, 50 + 50 * Math.tanh(cp / 445)));
    let label = cp === 0 ? '0.0' : (cp / 100).toFixed(1);
    let description = '白方静态优势 ' + label + ' 兵';
    if (end) {
      advantage = end.winner === core.WHITE ? 100 : end.winner === core.BLACK ? 0 : 50;
      label = end.winner ? (end.winner === core.WHITE ? '1–0' : '0–1') : '½–½';
      description = '结果 ' + label;
    }
    $('evaluation').hidden = !$('eval-toggle').checked;
    $('evaluation').classList.toggle('flipped', flipped);
    $('evaluation').setAttribute('aria-label', description);
    $('evaluation').title = description;
    $('eval-fill').style.height = advantage + '%';
    $('eval-number').value = label;
  }

  function undoCount() {
    if (mode === 'local') return Math.min(1, records.length);
    if (records.at(-1)?.side === human) return 1;
    return records.at(-2)?.side === human ? 2 : 0;
  }

  function renderControls() {
    const status = $('status');
    const check = core.checked(p);
    let message = sideName(p.side) + '行棋' + (check ? ' · 将军' : '');
    if (jobKind === 'move') message = 'AI 思考中' + (depth ? ' · 深度 ' + depth : '') + (check ? ' · 将军' : '');
    if (end) message = (end.winner ? sideName(end.winner) + '获胜' : '和棋') + ' · ' + reasons[end.reason];
    status.querySelector('span').textContent = message;
    status.classList.toggle('thinking', jobKind === 'move');
    status.classList.toggle('alert', check && !end);
    $('game-type').textContent = mode === 'ai' ? '人机 · ' + levels[level] : '本地双人';
    $('undo').disabled = !undoCount();
    $('hint').disabled = !mayMove() || jobKind === 'hint';
    $('draw').disabled = Boolean(end) || !isHumanTurn();
    $('resign').disabled = Boolean(end);
  }

  function refreshPosition() {
    renderBoard();
    renderPlayers();
    renderNotation();
    renderEval();
    renderControls();
    $('fen').value = core.toFen(p);
    $('fen-info').textContent = '';
  }

  function unlockAudio() {
    if (muted) return;
    try {
      if (!audio) audio = new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { /* Sound is optional on older or restricted browsers. */ }
  }

  function sound(move = 0) {
    if (!audio || audio.state !== 'running' || muted) return;
    const start = audio.currentTime;
    const flags = core.flags(move), strike = flags & core.CAPTURE ? 220 : 164;
    function note(frequency, time, duration, volume, type = 'sine') {
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, time);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(60, frequency * .72), time + duration);
      gain.gain.setValueAtTime(volume, time);
      gain.gain.exponentialRampToValueAtTime(.001, time + duration);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(time);
      oscillator.stop(time + duration);
    }
    if (move) {
      note(strike, start, .085, .21, 'triangle');
      note(strike * 3.8, start, .045, .055, 'triangle');
      if (flags & core.CASTLE) note(186, start + .075, .075, .16, 'triangle');
      if (core.promotion(move)) {
        note(523, start + .06, .13, .12);
        note(784, start + .13, .19, .10);
      }
      if (core.checked(p) && !end) note(465, start + .07, .16, .12);
    }
    if (end) {
      note(392, start + .10, .22, .14);
      note(end.winner ? 523 : 349, start + .22, .24, .115);
      note(end.winner ? 659 : 294, start + .34, .33, .105);
    }
  }

  function cancelSearch() {
    clearTimeout(startTimer);
    if (job) job.cancel();
    job = jobKind = null;
    depth = 0;
  }

  function startSearch(kind) {
    cancelSearch();
    depth = 0;
    jobKind = kind;
    const isHint = kind === 'hint';
    if (isHint) announce('正在寻找支招…');
    renderControls();
    startTimer = setTimeout(async () => {
      const next = createSearchJob(core, engine, p, isHint ? { level: 'expert', book: false } : { level }, progress => {
        if (job !== next) return;
        depth = progress.depth;
        if (!isHint) renderControls();
      });
      job = next;
      try {
        const response = await next.promise;
        if (job !== next || !response) return;
        job = jobKind = null;
        const { result } = response;
        if (!result || !moves.includes(result.move)) {
          renderControls();
          return;
        }
        $('status').dataset.transport = response.transport;
        if (isHint) {
          suggestion = result.move;
          announce('建议 ' + core.san(p, suggestion, moves) + ' · 深度 ' + result.depth);
          renderBoard();
          renderControls();
        } else {
          botNote = result.label || ('深度 ' + result.depth + ' · ' + (result.elapsed / 1000).toFixed(2) + ' 秒');
          play(result.move);
        }
      } catch {
        if (job !== next) return;
        cancelSearch();
        if (!isHint && moves.length) {
          botNote = '搜索出错，已落下合法着法。';
          play(moves[0]);
        } else {
          announce('本次支招未完成。');
          renderControls();
        }
      }
    }, 20);
  }

  function nextTurn() {
    if (!end && !isHumanTurn()) startSearch('move');
  }

  function play(move) {
    if (end || !moves.includes(move)) return;
    cancelSearch();
    const entry = {
      move, side: p.side, full: p.full, san: core.san(p, move, moves),
      victim: core.captured(p, move), restore: core.make(p, move)
    };
    records.push(entry);
    last = move;
    selected = -1;
    suggestion = 0;
    moves = core.legal(p);
    end = core.outcome(p, moves);
    recordEnd();
    sound(move);
    announce(botNote || '');
    botNote = '';
    refreshPosition();
    nextTurn();
  }

  function reset(position, countStats) {
    cancelSearch();
    clearDrag();
    if (dialog.open) dialog.close();
    p = position;
    rated = countStats;
    recorded = null;
    records = [];
    selected = -1;
    suggestion = last = 0;
    botNote = '';
    moves = core.legal(p);
    end = core.outcome(p, moves);
    delete $('status').dataset.transport;
    announce();
    refreshPosition();
    nextTurn();
  }

  function openDialog(title, description) {
    $('dialog-title').textContent = title;
    $('dialog-text').textContent = description;
    $('dialog-options').replaceChildren();
    dialog.showModal();
    renderControls();
    return $('dialog-options');
  }

  function confirm(title, description, label, action) {
    const panel = openDialog(title, description);
    const accept = document.createElement('button');
    accept.type = 'button';
    accept.className = 'primary dialog-confirm';
    accept.textContent = label;
    accept.addEventListener('click', () => {
      dialog.close();
      action();
    });
    panel.append(accept);
  }

  function finish(reason, winner) {
    cancelSearch();
    end = { reason, winner };
    selected = -1;
    suggestion = 0;
    recordEnd();
    sound();
    announce();
    refreshPosition();
  }

  function tryPlay(start, target) {
    const choices = moves.filter(move => core.from(move) === start && core.to(move) === target);
    if (!choices.length) return false;
    if (choices.length === 1) {
      play(choices[0]);
      return true;
    }
    const panel = openDialog('选择升变棋子', '到达 ' + core.name(target) + ' 的兵将升变。');
    for (const type of [core.QUEEN, core.ROOK, core.BISHOP, core.KNIGHT]) {
      const move = choices.find(option => core.promotion(option) === type);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'action promotion';
      button.innerHTML = pieces.svg(p.side * type) + '<span>' + pieces.names[type] + '</span>';
      button.addEventListener('click', () => { dialog.close(); play(move); });
      panel.append(button);
    }
    return true;
  }

  function clearDrag() {
    if (!drag) return;
    drag.ghost?.remove();
    drag = null;
  }

  board.addEventListener('click', event => {
    const cell = event.target.closest('.cell');
    if (!cell || !mayMove() || (suppressClick && event.detail)) return;
    unlockAudio();
    const sq = displayed(Number(cell.dataset.index));
    for (const other of cells) other.tabIndex = other === cell ? 0 : -1;
    if (selected >= 0 && tryPlay(selected, sq)) return;
    selected = selected !== sq && p.board[sq] * p.side > 0 ? sq : -1;
    if (selected >= 0) suggestion = 0;
    renderBoard();
  });

  board.addEventListener('keydown', event => {
    const cell = event.target.closest('.cell');
    if (!cell) return;
    const index = Number(cell.dataset.index);
    const deltas = {
      ArrowLeft: index % 8 === 0 ? 0 : -1, ArrowRight: index % 8 === 7 ? 0 : 1,
      ArrowUp: index < 8 ? 0 : -8, ArrowDown: index > 55 ? 0 : 8
    };
    const delta = deltas[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    cell.tabIndex = -1;
    cells[index + delta].tabIndex = 0;
    cells[index + delta].focus();
  });

  board.addEventListener('pointerdown', event => {
    suppressClick = false;
    const cell = event.target.closest('.cell');
    if (!cell || drag || !mayMove() || event.button !== 0 || !event.isPrimary) return;
    const sq = displayed(Number(cell.dataset.index));
    if (p.board[sq] * p.side <= 0) return;
    unlockAudio();
    drag = { id: event.pointerId, from: sq, x: event.clientX, y: event.clientY, size: cell.offsetWidth * .92 };
  });

  window.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (event.pointerType === 'mouse' && !(event.buttons & 1)) {
      clearDrag();
      renderBoard();
      return;
    }
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'ghost';
      drag.ghost.setAttribute('aria-hidden', 'true');
      drag.ghost.style.width = drag.ghost.style.height = drag.size + 'px';
      drag.ghost.innerHTML = pieces.svg(p.board[drag.from]);
      document.body.append(drag.ghost);
      selected = drag.from;
      suggestion = 0;
      renderBoard();
    }
    drag.ghost.style.transform = 'translate3d(' + (event.clientX - drag.size / 2) + 'px,' + (event.clientY - drag.size / 2) + 'px,0)';
  });

  window.addEventListener('pointerup', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const { from, ghost } = drag;
    clearDrag();
    if (!ghost) return;
    suppressClick = true;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.cell');
    if (mayMove() && target && board.contains(target) && tryPlay(from, displayed(Number(target.dataset.index)))) return;
    renderBoard();
  });
  window.addEventListener('pointercancel', event => {
    if (drag?.id !== event.pointerId) return;
    clearDrag();
    renderBoard();
  });
  window.addEventListener('blur', () => {
    if (!drag) return;
    clearDrag();
    renderBoard();
  });
  dialog.addEventListener('close', renderControls);

  for (const [id, choice] of [['mode-ai', 'ai'], ['mode-local', 'local']]) {
    $(id).addEventListener('click', () => {
      draftMode = choice;
      $('mode-ai').setAttribute('aria-pressed', String(choice === 'ai'));
      $('mode-local').setAttribute('aria-pressed', String(choice === 'local'));
      $('ai-settings').hidden = choice !== 'ai';
    });
  }

  $('new-game').addEventListener('click', () => {
    unlockAudio();
    mode = draftMode;
    level = $('level').value;
    const color = $('color').value;
    human = color === 'black' || (color === 'random' && Math.random() < .5) ? core.BLACK : core.WHITE;
    flipped = mode === 'ai' && human === core.BLACK;
    reset(core.fromFen(core.START), true);
  });
  $('undo').addEventListener('click', () => {
    const count = undoCount();
    if (!count) return;
    cancelSearch();
    if (recorded !== null) {
      scores[level][recorded]--;
      recorded = null;
      storeScores();
    }
    for (let i = 0; i < count; i++) {
      const entry = records.pop();
      core.unmake(p, entry.move, entry.restore);
    }
    selected = -1;
    suggestion = 0;
    last = records.at(-1)?.move || 0;
    moves = core.legal(p);
    end = core.outcome(p, moves);
    refreshPosition();
    announce('已撤回 ' + count + ' 手。');
    nextTurn();
  });
  $('hint').addEventListener('click', () => { if (mayMove()) startSearch('hint'); });
  $('flip').addEventListener('click', () => { flipped = !flipped; renderBoard(); renderEval(); renderPlayers(); });
  $('resign').addEventListener('click', () => {
    unlockAudio();
    const resigning = mode === 'ai' ? human : p.side;
    confirm('确认认输', sideName(resigning) + '认输后，对方获胜。', '认输', () => finish('resign', -resigning));
  });
  $('draw').addEventListener('click', () => {
    unlockAudio();
    if (mode === 'local') {
      confirm('提议和棋', sideName(-p.side) + '可以接受和棋或取消提议。', '接受和棋', () => finish('agreed', 0));
    } else {
      const aiValue = -human * engine.evaluate(p);
      if (aiValue < -100 || (p.full >= 35 && Math.abs(aiValue) <= 40)) finish('agreed', 0);
      else announce('AI 拒绝和棋，棋局继续。');
    }
  });
  $('theme').addEventListener('click', () => {
    green = !green;
    document.body.classList.toggle('green', green);
    $('theme').setAttribute('aria-pressed', String(green));
    $('theme').querySelector('span').textContent = green ? '赛事绿白' : '木纹棋盘';
  });
  $('sound').addEventListener('click', () => {
    muted = !muted;
    $('sound').setAttribute('aria-pressed', String(!muted));
    if (!muted) unlockAudio();
  });
  $('eval-toggle').addEventListener('change', renderEval);
  $('fen-load').addEventListener('click', () => {
    unlockAudio();
    try {
      const position = core.fromFen($('fen').value);
      reset(position, false);
      $('fen-info').textContent = '已导入。重复局面历史从此处开始计算。';
    } catch (error) {
      $('fen-info').textContent = error.message;
    }
  });
  $('fen-export').addEventListener('click', async () => {
    const fen = core.toFen(p);
    $('fen').value = fen;
    try {
      if (!navigator.clipboard?.writeText) throw new Error();
      await navigator.clipboard.writeText(fen);
      $('fen-info').textContent = '已复制当前 FEN。';
    } catch {
      $('fen').focus();
      $('fen').select();
      $('fen-info').textContent = '已选中当前 FEN，按 Ctrl+C 或使用系统复制菜单。';
    }
  });

  updateScores();
  reset(core.fromFen(core.START), true);
})();
