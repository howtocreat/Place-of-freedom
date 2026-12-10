"use strict";
  const { t, fromSource } = window.GameLanguage;


(() => {
  const R = globalThis.XiangqiRules;
  const $ = id => document.getElementById(id);
  const red = R.RED, black = R.BLACK;
  const sideName = side => side === red ? t("Red") : t("Black");
  const levels = { novice: "入门", club: "进阶", expert: "高手", master: "大师" };
  const englishPieceNames = ["General", "Advisor", "Elephant", "Horse", "Chariot", "Cannon", "Soldier"];
  const reasonText = {
    mate: "将死", stalemate: "困毙", perpetual: "长将判负", repetition: "三次重复局面",
    noCapture: "连续 60 回合无吃子", resign: "认输", agreement: "双方同意和棋"
  };
  const storageKey = "hejiexq.v1.";
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(storageKey + key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key, data) => {
    try { localStorage.setItem(storageKey + key, JSON.stringify(data)); } catch { /* Keep the current session usable. */ }
  };
  const forceSlice = location.hash === "#slice";
  let theme = read("theme", "walnut"), muted = Boolean(read("muted", false));
  const stats = read("stats", {});
  let pos, history, played, legal, result, scored, mode, player, level, flipped;
  let selected = -1, focusSquare = 85, hintMove = -1, notice = null, aiDetail = null;
  let activeJob = null, aiTimer = null, bannerTimer = null, animation = null, confirmation = null, audioContext;
  const buttons = [], pieceAt = new Int8Array(90);

  const fileAt = s => flipped ? 8 - R.x[s] : R.x[s];
  const rankAt = s => flipped ? 9 - R.y[s] : R.y[s];
  const artX = file => 68 + file * 61;
  const artY = rank => 71 + rank * 61;

  function drawBoard() {
    const segments = [];
    const rule = (file1, rank1, file2, rank2) =>
      "M" + artX(file1) + " " + artY(rank1) + "L" + artX(file2) + " " + artY(rank2);
    for (let rank = 0; rank < 10; rank++) segments.push(rule(0, rank, 8, rank));
    for (let file = 0; file < 9; file++) {
      if (file === 0 || file === 8) segments.push(rule(file, 0, file, 9));
      else segments.push(rule(file, 0, file, 4), rule(file, 5, file, 9));
    }
    segments.push(rule(3, 0, 5, 2), rule(5, 0, 3, 2), rule(3, 7, 5, 9), rule(5, 7, 3, 9));
    const marks = [];
    const stars = [[1, 2], [7, 2], [1, 7], [7, 7]];
    for (const rank of [3, 6]) for (let file = 0; file <= 8; file += 2) stars.push([file, rank]);
    for (const [file, rank] of stars) {
      for (const dx of [-1, 1]) {
        if (file + dx < 0 || file + dx > 8) continue;
        for (const dy of [-1, 1]) {
          const a = artX(file), b = artY(rank);
          marks.push("M" + (a + 11 * dx) + " " + (b + 4 * dy) + "H" + (a + 4 * dx) + "V" + (b + 11 * dy));
        }
      }
    }
    const ticks = [];
    for (let file = 0; file < 9; file++) {
      const redNumber = "九八七六五四三二一"[flipped ? 8 - file : file];
      const blackNumber = flipped ? 9 - file : file + 1;
      ticks.push('<text x="' + artX(file) + '" y="30" fill="' + (flipped ? "#872f24" : "var(--grid)") +
        '">' + (flipped ? redNumber : blackNumber) + '</text><text x="' + artX(file) + '" y="666" fill="' +
        (flipped ? "var(--grid)" : "#872f24") + '">' + (flipped ? blackNumber : redNumber) + "</text>");
    }
    const grain = [];
    for (let i = 0; i < 130; i++) {
      const y = i * 5.2, bend = Math.sin(i * .41) * 13, rise = Math.sin(i * 1.23) * 14;
      grain.push('<path opacity="' + (i % 7 === 0 ? ".16" : ".065") + '" d="M-10 ' + y +
        " C 149 " + (y + bend + 15) + " 222 " + (y - 17 + rise) + " 333 " + (y + bend) +
        " S 526 " + (y + 11 + bend) + " 635 " + (y - 8) + '"/>');
    }
    $("board-art").innerHTML = '<svg class="board-art" viewBox="0 0 624 690" xmlns="http://www.w3.org/2000/svg">' +
      '<g fill="none" stroke="var(--grain)" stroke-width=".9">' + grain.join("") + '</g>' +
      '<rect x="8" y="8" width="608" height="674" rx="4" fill="none" stroke="var(--edge)" opacity=".56"/>' +
      '<rect x="13" y="13" width="598" height="664" rx="3" fill="none" stroke="var(--edge)" opacity=".33"/>' +
      '<rect x="62" y="65" width="500" height="561" fill="none" stroke="var(--grid)" stroke-width=".8"/>' +
      '<path fill="none" stroke="var(--grid)" stroke-width="1.45" d="' + segments.join("") + '"/>' +
      '<path fill="none" stroke="var(--grid)" stroke-width="1.35" d="' + marks.join("") + '"/>' +
      '<g fill="var(--river)" text-anchor="middle" font-family="KaiTi, STKaiti, Songti SC, SimSun, serif" font-size="32" letter-spacing="9">' +
      '<text x="192" y="357">楚河</text><text x="436" y="357">漢界</text></g>' +
      '<path d="M307 345l5-5 5 5-5 5z" fill="none" stroke="var(--edge)" opacity=".8"/>' +
      '<g font-family="Songti SC, SimSun, Georgia, serif" font-size="16" text-anchor="middle" dominant-baseline="middle">' +
      ticks.join("") + "</g></svg>";
    for (let s = 0; s < 90; s++) {
      buttons[s].style.left = (artX(fileAt(s)) / 624 * 100) + "%";
      buttons[s].style.top = (artY(rankAt(s)) / 690 * 100) + "%";
    }
  }

  function pieceArt(piece, s) {
    const glyph = R.GLYPHS[R.sideIndex(Math.sign(piece))][Math.abs(piece) - 1];
    const ink = piece > 0 ? "#992b22" : "#29251f";
    return '<svg viewBox="0 0 60 60" aria-hidden="true"><defs><radialGradient id="wood' + s +
      '" cx=".35" cy=".23" r=".85"><stop stop-color="#fff1ce"/><stop offset=".64" stop-color="#edc893"/>' +
      '<stop offset="1" stop-color="#b87e48"/></radialGradient><linearGradient id="rim' + s +
      '" x2="0" y2="1"><stop stop-color="#f6d9aa"/><stop offset=".5" stop-color="#be8a53"/>' +
      '<stop offset="1" stop-color="#704327"/></linearGradient></defs>' +
      '<circle cx="30" cy="31.8" r="27" fill="url(#rim' + s + ')" stroke="#754b31" stroke-width=".75"/>' +
      '<circle cx="30" cy="29.2" r="25.4" fill="url(#wood' + s + ')" stroke="#b47e48" stroke-width=".75"/>' +
      '<circle cx="30" cy="29.2" r="22.4" fill="none" stroke="' + ink + '" stroke-opacity=".85" stroke-width="1.35"/>' +
      '<circle cx="30" cy="29.2" r="20.1" fill="none" stroke="' + ink + '" stroke-opacity=".35" stroke-width=".6"/>' +
      '<text x="30" y="30.7" text-anchor="middle" dominant-baseline="central" fill="' + ink +
      '" font-family="KaiTi, STKaiti, Songti SC, SimSun, serif" font-size="29" font-weight="700">' + glyph + "</text></svg>";
  }

  function focusOn(s, moveFocus = false) {
    buttons[focusSquare].tabIndex = -1;
    focusSquare = s;
    buttons[s].tabIndex = 0;
    if (moveFocus) buttons[s].focus();
  }

  function chooseSquare(s) {
    if (result || (mode === "pve" && pos.side !== player)) return;
    if (selected >= 0) {
      const move = R.encode(selected, s);
      if (legal.includes(move)) { play(move); return; }
    }
    if (pos.b[s] * pos.side > 0) selected = selected === s ? -1 : s;
    else selected = -1;
    notice = null;
    render();
  }

  function initSquares() {
    for (let s = 0; s < 90; s++) {
      const button = document.createElement("button");
      button.className = "square";
      button.type = "button";
      button.tabIndex = s === focusSquare ? 0 : -1;
      button.addEventListener("click", () => { focusOn(s); chooseSquare(s); });
      button.addEventListener("keydown", event => {
        const delta = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] }[event.key];
        if (!delta) return;
        event.preventDefault();
        const sign = flipped ? -1 : 1;
        const x = R.x[s] + delta[0] * sign, y = R.y[s] + delta[1] * sign;
        if (x >= 0 && x < 9 && y >= 0 && y < 10) focusOn(R.square(x, y), true);
      });
      buttons.push(button);
      $("squares").append(button);
    }
  }

  function syncPreferences() {
    document.body.dataset.theme = theme;
    $("theme").textContent = theme === "paper" ? t("Walnut") : t("Rice paper");
    $("sound").setAttribute("aria-pressed", String(muted));
    $("sound-label").textContent = muted ? t("Unmute") : t("Mute");
  }

  function synth(kind) {
    if (muted) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audioContext ||= new Context();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      const now = audioContext.currentTime;
      const tone = (at, start, end, duration, volume, type = "sine") => {
        const osc = audioContext.createOscillator(), gain = audioContext.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(start, at);
        osc.frequency.exponentialRampToValueAtTime(end, at + duration);
        gain.gain.setValueAtTime(volume, at);
        gain.gain.exponentialRampToValueAtTime(.001, at + duration);
        osc.connect(gain).connect(audioContext.destination);
        osc.start(at);
        osc.stop(at + duration);
      };
      if (kind === "wood" || kind === "capture") {
        const heavy = kind === "capture";
        tone(now, heavy ? 170 : 246, heavy ? 57 : 103, heavy ? .18 : .11, heavy ? .24 : .13);
        tone(now, heavy ? 691 : 1050, 167, .035, .057, "triangle");
      } else {
        const notes = kind === "check" ? [440, 392] : kind === "draw" ? [294, 330, 392] : [330, 440, 587];
        notes.forEach((hz, i) => tone(now + .095 * i, hz, hz * .98, .19, .075, "triangle"));
      }
    } catch { /* Rendering and input do not depend on audio support. */ }
  }

  function renderSeats() {
    for (const [id, side] of [["top-player", flipped ? red : black], ["bottom-player", flipped ? black : red]]) {
      const seat = $(id);
      seat.className = "player" + (side === red ? " red" : "") + (side === pos.side && !result ? " active" : "");
      seat.replaceChildren(document.createTextNode(sideName(side)));
      if (mode === "pve") {
        const role = document.createElement("small");
        role.textContent = side === player ? t("You") : fromSource(levels[level]) + " AI";
        seat.append(role);
      }
    }
  }

  function coordinate(square) {
    return "abcdefghi"[R.x[square]] + (9 - R.y[square]);
  }

  function coordinateMove(move) {
    return coordinate(R.from(move)) + "–" + coordinate(R.to(move));
  }

  function renderRecord() {
    const log = $("records");
    log.replaceChildren();
    let row = null, number = null;
    played.forEach((entry, index) => {
      if (number !== entry.full) {
        number = entry.full;
        row = document.createElement("div");
        row.className = "record-row";
        for (const text of [number, "", ""]) {
          const cell = document.createElement("span");
          cell.textContent = text;
          row.append(cell);
        }
        log.append(row);
      }
      const cell = row.children[entry.side === red ? 1 : 2];
      cell.textContent = window.GameLanguage.locale === "en" ? coordinateMove(entry.move) : entry.note;
      if (entry.side === red) cell.classList.add("red-move");
      if (index === played.length - 1) cell.classList.add("latest");
    });
    $("empty-record").hidden = played.length > 0;
    log.scrollTop = log.scrollHeight;
  }

  function render() {
    const checked = R.inCheck(pos), checkedSquare = checked ? pos.kings[R.sideIndex(pos.side)] : -1;
    const lastMove = played.at(-1)?.move;
    const targets = new Set(legal.filter(move => R.from(move) === selected).map(R.to));
    for (let s = 0; s < 90; s++) {
      const button = buttons[s], piece = pos.b[s];
      button.className = "square";
      if (pieceAt[s] !== piece) {
        button.innerHTML = piece ? pieceArt(piece, s) : "";
        pieceAt[s] = piece;
      }
      if (piece) button.classList.add("occupied");
      if (s === selected) button.classList.add("selected");
      if (targets.has(s)) button.classList.add("target");
      if (lastMove !== undefined && (R.from(lastMove) === s || R.to(lastMove) === s)) button.classList.add("last");
      if (hintMove >= 0 && (R.from(hintMove) === s || R.to(hintMove) === s)) button.classList.add("hint");
      if (s === checkedSquare) button.classList.add("checked");
      const english = window.GameLanguage.locale === "en";
      const type = Math.abs(piece) - 1;
      const name = !piece ? t("Empty intersection") : english ?
        sideName(Math.sign(piece)) + " " + englishPieceNames[type] : sideName(Math.sign(piece))[0] + R.GLYPHS[R.sideIndex(Math.sign(piece))][type];
      const label = name + (english ? ", " : "，") + coordinate(s) + (targets.has(s) ? t(", legal destination") : "");
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(s === selected));
    }
    renderSeats();
    const aiTurn = mode === "pve" && pos.side !== player;
    const stoneSide = result?.winner || pos.side;
    $("turn-stone").textContent = stoneSide === red ? "帥" : "將";
    $("turn-stone").classList.toggle("black", stoneSide === black);
    $("turn").textContent = result ? (result.winner ? sideName(result.winner) + t(" wins") : t("Draw")) :
      sideName(pos.side) + (checked ? t(" in check") : t(" to move"));
    const detail = result ? fromSource(reasonText[result.reason]) :
      notice?.() || (aiTurn ? fromSource(levels[level]) + t(" AI is thinking") : activeJob ? t("Finding a hint") :
        checked ? t("Respond to the check") : aiDetail?.() || t("Select a {0} piece", window.GameLanguage.locale === "en" ? sideName(pos.side) : sideName(pos.side)[0]));
    if ($("detail").textContent !== detail) $("detail").textContent = detail;
    $("thinking").hidden = Boolean(result) || (!aiTurn && !activeJob);
    $("hint").disabled = Boolean(result || aiTurn || activeJob);
    $("undo").disabled = !undoCount();
    $("draw").disabled = Boolean(result || aiTurn);
    $("resign").disabled = Boolean(result);
    $("color-field").hidden = mode === "pvp";
    $("level-field").hidden = mode === "pvp";
    $("stats-panel").hidden = mode === "pvp";
    $("board-note").textContent = selected >= 0 ? t("Play on a marked intersection") : t("Select a piece, then choose a destination");
    const counts = stats[level] || {};
    $("stat-level").textContent = fromSource(levels[level]);
    for (const key of ["wins", "draws", "losses"]) $(key).textContent = counts[key] || 0;
  }

  function tally(revert = false) {
    if (revert && scored) {
      stats[scored.level][scored.key]--;
      scored = null;
    } else if (!revert && result && mode === "pve" && !scored && (played.length || result.reason === "resign")) {
      const key = result.winner === player ? "wins" : result.winner ? "losses" : "draws";
      const counts = stats[level] ||= { wins: 0, draws: 0, losses: 0 };
      counts[key]++;
      scored = { level, key };
    } else return;
    write("stats", stats);
  }

  function stopWork() {
    clearTimeout(aiTimer);
    aiTimer = null;
    activeJob?.cancel();
    activeJob = null;
  }

  function clearBanner() {
    clearTimeout(bannerTimer);
    $("check-banner").hidden = true;
  }

  function showCheck() {
    clearBanner();
    $("check-banner").hidden = false;
    bannerTimer = setTimeout(clearBanner, 720);
  }

  function animate(move) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const origin = buttons[R.from(move)], target = buttons[R.to(move)];
    const first = origin.getBoundingClientRect(), last = target.getBoundingClientRect();
    target.classList.add("moving");
    const stroke = target.animate([
      { transform: "translate(-50%, -50%) translate(" + (first.x - last.x) + "px," + (first.y - last.y) + "px)" },
      { transform: "translate(-50%, -50%)" }
    ], { duration: 184, easing: "cubic-bezier(.21,.72,.4,1)" });
    animation = stroke;
    stroke.onfinish = stroke.oncancel = () => { target.classList.remove("moving"); if (animation === stroke) animation = null; };
  }

  function play(move) {
    if (result || !legal.includes(move)) return;
    stopWork();
    clearBanner();
    animation?.cancel();
    const entry = { move, note: R.notation(pos, move), side: pos.side, full: pos.full };
    entry.undo = R.make(pos, move);
    const check = R.inCheck(pos);
    history.push(R.mark(pos, move, entry.undo, check));
    played.push(entry);
    legal = R.legalMoves(pos);
    result = R.outcome(pos, history, legal);
    selected = -1;
    hintMove = -1;
    notice = null;
    tally();
    renderRecord();
    render();
    animate(move);
    if (check) showCheck();
    synth(result ? (result.winner ? "end" : "draw") : check ? "check" : entry.undo.capture ? "capture" : "wood");
    scheduleAI();
  }

  function scheduleAI() {
    if (mode !== "pve" || result || pos.side === player) return;
    aiTimer = setTimeout(() => { aiTimer = null; startSearch(false); }, 190);
  }

  function startSearch(isHint) {
    if (activeJob || result) return;
    const request = { fen: R.toFEN(pos), history, level: isHint ? "expert" : level, book: !isHint };
    const job = requestXiangqiMove(request, { forceSlice });
    activeJob = job;
    notice = null;
    render();
    job.promise.then(answer => {
      if (job !== activeJob) return;
      activeJob = null;
      if (!answer || !legal.includes(answer.move)) { render(); return; }
      const elapsed = () => answer.ms < 10 ? t("instant") : answer.ms + t(" ms");
      if (isHint) {
        hintMove = answer.move;
        const note = R.notation(pos, answer.move);
        notice = () => t("Suggested move: ") + (window.GameLanguage.locale === "en" ? coordinateMove(answer.move) : note);
        render();
        return;
      }
      aiDetail = () => answer.book ? t("Opening · ") + fromSource(answer.book) : t("Last AI move · Depth ") + answer.depth + " · " + elapsed();
      play(answer.move);
    }).catch(() => {
      if (job !== activeJob) return;
      activeJob = null;
      if (!isHint && legal.length) { play(legal[0]); return; }
      notice = () => t("The hint search did not finish");
      render();
    });
  }

  function reset(next = R.parseFEN(R.START)) {
    stopWork();
    clearBanner();
    animation?.cancel();
    mode = $("mode").value;
    player = Number($("color").value);
    level = $("level").value;
    flipped = mode === "pve" && player === black;
    selected = -1;
    hintMove = -1;
    notice = null;
    aiDetail = null;
    pos = next;
    history = [R.mark(pos)];
    played = [];
    scored = null;
    legal = R.legalMoves(pos);
    result = R.outcome(pos, history, legal);
    drawBoard();
    renderRecord();
    render();
    scheduleAI();
  }

  function undoCount() {
    if (mode === "pvp") return Math.min(1, played.length);
    if (played.at(-1)?.side === player) return 1;
    return played.length >= 2 ? 2 : 0;
  }

  function undoMove() {
    const count = undoCount();
    if (!count) return;
    stopWork();
    clearBanner();
    animation?.cancel();
    tally(true);
    for (let i = 0; i < count; i++) {
      const entry = played.pop();
      R.unmake(pos, entry.move, entry.undo);
      history.pop();
    }
    result = null;
    legal = R.legalMoves(pos);
    selected = -1;
    hintMove = -1;
    notice = () => t("Undid ") + count + t(" moves");
    aiDetail = null;
    renderRecord();
    render();
    scheduleAI();
  }

  function complete(winner, reason) {
    if (result) return;
    stopWork();
    clearBanner();
    result = { winner, reason };
    tally();
    render();
    synth(winner ? "end" : "draw");
  }

  function decision(title, text, action) {
    $("decision-title").textContent = title;
    $("decision-text").textContent = text;
    confirmation = action;
    $("decision-dialog").showModal();
  }

  function offerDraw() {
    if (mode === "pvp") {
      decision(t("Offer draw"), sideName(-pos.side) + t(", do you accept the draw offer?"), () => complete(0, "agreement"));
      return;
    }
    const difference = globalThis.XiangqiSearch.evaluate(pos, true);
    if ((played.length >= 24 && Math.abs(difference) <= 80) || (pos.half >= 90 && Math.abs(difference) <= 175)) {
      complete(0, "agreement");
    } else {
      notice = () => t("The AI declined the draw offer");
      render();
    }
  }

  initSquares();
  syncPreferences();
  $("theme").addEventListener("click", () => { theme = theme === "paper" ? "walnut" : "paper"; syncPreferences(); write("theme", theme); });
  $("sound").addEventListener("click", () => { muted = !muted; syncPreferences(); write("muted", muted); if (!muted) synth("wood"); });
  $("flip").addEventListener("click", () => { animation?.cancel(); flipped = !flipped; drawBoard(); render(); });
  for (const id of ["mode", "color", "level"]) $(id).addEventListener("change", () => reset());
  $("new").addEventListener("click", () => reset());
  $("undo").addEventListener("click", undoMove);
  $("hint").addEventListener("click", () => startSearch(true));
  $("draw").addEventListener("click", offerDraw);
  $("resign").addEventListener("click", () => {
    const side = mode === "pve" ? player : pos.side;
    decision(t("Resign"), t("Confirm resignation for {0}?", sideName(side)), () => complete(-side, "resign"));
  });
  $("confirm").addEventListener("click", () => { $("decision-dialog").close(); confirmation?.(); });
  document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => $(button.dataset.close).close()));
  $("fen").addEventListener("click", () => {
    $("fen-text").value = R.toFEN(pos);
    $("fen-feedback").textContent = "";
    $("fen-dialog").showModal();
  });
  $("copy-fen").addEventListener("click", async () => {
    const field = $("fen-text");
    field.value = R.toFEN(pos);
    field.select();
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(field.value);
      else if (!document.execCommand("copy")) throw new Error();
      $("fen-feedback").textContent = t("Copied");
    } catch { $("fen-feedback").textContent = t("FEN selected. Use your system's Copy shortcut."); }
  });
  $("import").addEventListener("click", () => {
    try {
      const next = R.parseFEN($("fen-text").value);
      if (R.kingsFace(next)) throw new Error(t("The generals face each other. Place a piece between them or change the position."));
      if (R.inCheck(next, -next.side)) throw new Error(t("The side that is not to move is in check. Check the active side in the FEN."));
      $("fen-dialog").close();
      reset(next);
    } catch (error) { $("fen-feedback").textContent = fromSource(error.message); }
  });
  reset();
  document.addEventListener("game-language-change", () => {
    syncPreferences();
    renderRecord();
    render();
  });
})();
