(function () {
  "use strict";
  const P = window.Pairs;
  const $ = id => document.getElementById(id);
  const board = $("board"), mat = $("mat"), panel = $("panel"), canvas = $("effects");
  const ctx = canvas.getContext("2d");
  const config = {
    casual: { rows: 8, cols: 10, kinds: 10, seconds: 180 },
    classic: { rows: 10, cols: 14, kinds: 12, seconds: 260 },
    journey: { rows: 8, cols: 10, kinds: 12, seconds: 180 }
  };
  const words = {
    title:["Pine Pairs","松林连连看"], score:["Score","得分"], pairs:["Pairs left","剩余对数"],
    hint:["Hint","提示"], shuffle:["Shuffle","重排"], freeze:["Freeze","冻结"], restart:["Restart","重新开始"],
    modes:["Game mode","游戏模式"], themes:["Tile theme","图案主题"], info:["How to play","玩法说明"],
    casual:["Casual","休闲单局"], classic:["Classic","经典单局"], journey:["Journey","闯关模式"],
    fruit:["Fruit","鲜果甜点"], animals:["Animals","动物徽章"], stage:["Stage","第"],
    still:["Stay in place","静止经典"], down:["Fall down","向下沉降"], up:["Rise up","向上靠拢"],
    left:["Slide left","向左靠拢"], center:["Meet in the middle ↕","上下向中线聚拢"], split:["Split to the sides","左右向两侧分离"],
    mute:["Mute","静音"], unmute:["Turn sound on","开启音效"], pause:["Pause","暂停"], paused:["Paused","已暂停"],
    resume:["Resume","继续游戏"], close:["Close","关闭"], ok:["Got it","知道了"], start:["Start","开始"],
    dead:["No matches left. Tiles reshuffled!","无可消组合，已自动重排"], combo:["Combo","连击"],
    win:["Board cleared!","清盘成功！"], all:["Journey complete!","六关全部通过！"], lost:["Time’s up!","时间到！"],
    next:["Next stage","下一关"], cleared:["Stage cleared!","本关完成！"], again:["Play again","再玩一次"],
    best:["Best","最高分"], fastest:["Fastest","最快"], elapsed:["Play time","用时"],
    board:["Tile board","方块棋盘"], retry:["Restart this game?","重新开始本局？"],
    warn:["Starting a new game ends your current run.","开始新游戏会结束当前对局。"],
    newTrip:["Restart from stage 1?","从第一关重新开始？"], cancel:["Cancel","取消"], levels:["6 stages","6 关"],
    snow:["Freeze the countdown for 8 seconds","冻结倒计时 8 秒"],
    rules1:["Pick two matching tiles. Link them through empty space with up to two right-angle turns. You can go around the outside.", "选择两个相同图案，连线只能经过空格，最多转两个直角。可以绕棋盘外框。"],
    rules2:["Your first pick or tool starts the clock. Each pair adds up to 2 seconds. Match again within 3.5 seconds to multiply points, up to ×8.", "选第一块或用道具开始计时。每对奖励最多 2 秒，3.5 秒内连续消除可叠加倍率，最高 ×8。"],
    rules3:["Hint shows a pair. Shuffle moves the tiles. Freeze stops the countdown for 8 seconds. Stuck boards shuffle for free.", "提示标出一对，重排打乱剩余图案，冻结暂停倒计时 8 秒。死局自动免费重排。"],
    rules4:["Journey changes gravity each stage. Press P to pause, H for a hint, S to shuffle or F to freeze.", "闯关每关改变位移规则。P 暂停，H 提示，S 重排，F 冻结。"]
  };
  let memory = {};
  const storageKey = "pine-pairs.records.v1";
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved === "object") {
      for (const id of Object.keys(config)) {
        const entry = saved[id];
        if (Number.isFinite(entry?.score) && entry.score >= 0) {
          memory[id] = { score:entry.score };
          if (Number.isFinite(entry.time) && entry.time >= 0) memory[id].time = entry.time;
        }
      }
      memory.theme = saved.theme;
      memory.muted = saved.muted === true;
    }
  } catch { /* Keep in-memory records if file storage is unavailable. */ }
  const save = () => { try { localStorage.setItem(storageKey, JSON.stringify(memory)); } catch {} };
  const requestLang = new URLSearchParams(location.search).get("lang");
  let zh = requestLang === "zh-CN";
  const t = key => words[key][zh ? 1 : 0];
  let theme = memory.theme === "animals" ? "animals" : "fruit";
  let muted = Boolean(memory.muted), audio = null;
  function sound(name, combo = 1) {
    if (muted) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") audio.resume().catch(() => {});
      const base = 440 * 2 ** (Math.min(combo - 1, 15) / 12);
      const notes = {
        pick:[620], link:[base, base * 1.5], error:[167,125], shuffle:[330,494,392,660],
        win:[523,659,784,1047], lost:[440,349,294,220], hint:[784,988], freeze:[1046,1318,1568]
      }[name];
      const long = name === "win" || name === "lost";
      notes.forEach((hz, i) => {
        const osc = audio.createOscillator(), gain = audio.createGain();
        const start = audio.currentTime + i * (long ? .135 : .058);
        const duration = long ? .38 : name === "pick" ? .09 : .18;
        osc.type = name === "error" ? "triangle" : "sine";
        osc.frequency.value = hz;
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(.105, start + .012);
        gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);
        osc.stop(start + duration + .01);
      });
    } catch { /* Play silently on browsers without Web Audio. */ }
  }

  const clock = ms => {
    const s = Math.ceil(ms / 1000);
    return String(Math.floor(s / 60)).padStart(2,"0") + ":" + String(s % 60).padStart(2,"0");
  };
  const duration = ms => clock(Math.floor(ms / 1000) * 1000) + "." + Math.floor(ms % 1000 / 100);
  let game, selection, lastTick, transition, message, popup = "", pendingMode;
  let cols, rows, unit, gutter, toastTimer, bonusTimer;
  const stages = P.stages;
  const trip = () => game.mode === "journey";
  const stageLabel = i => (zh ? "第 " + (i + 1) + " 关" : "Stage " + (i + 1)) + " · " + t(stages[i]);
  function modeLabel() {
    if (!trip()) return t(game.mode);
    const i = game.stage;
    const compact = innerWidth < 470 || innerHeight <= 560;
    const stage = zh ? "第 " + (i+1) + " 关" : "Stage " + (i+1);
    const names = zh ? ["静止","向下","向上","向左","向中线","向两侧"] : ["Still","Down","Up","Left","Center","Split"];
    return stage + (compact ? [""," ↓"," ↑"," ←"," ↕"," ↔"][i] : " · " + names[i]);
  }
  const coord = ([r,c]) => (r - 1) * cols + c - 1;
  const tile = pos => board.children[coord(pos)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tools = ["hint","shuffle","freeze"];
  const text = (id, value) => {
    if ($(id).textContent !== String(value)) $(id).textContent = value;
  };
  function label(id, value) {
    $(id).title = value;
    $(id).setAttribute("aria-label", value);
  }

  function start(mode, stage = 0) {
    if (panel.open) panel.close();
    popup = "";
    document.body.classList.remove("covered");
    const cfg = config[mode];
    rows = cfg.rows;
    cols = cfg.cols;
    const limit = (cfg.seconds - stage * 10) * 1000;
    const state = P.deal(rows, cols, cfg.kinds);
    game = {
      mode, stage, board: state.board, score: stage ? game.score : 0, elapsed: stage ? game.elapsed : 0,
      combo: 0, last: null, limit, time: limit, frozen: 0, left: rows * cols / 2,
      items: { hint:3, shuffle:2, freeze:1 }, started: false, end: ""
    };
    selection = transition = null;
    hideToast();
    text("bonus","");
    localize();
    render();
    resize();
    if (state.reshuffled) toast("dead");
    lastTick = performance.now();
  }

  function resize() {
    text("modeName",modeLabel());
    const main = document.querySelector("main"), controls = document.querySelector(".tools");
    const frame = document.querySelector(".console"), metrics = getComputedStyle(main);
    const compact = getComputedStyle(controls).position === "absolute";
    const allowedHeight = main.clientHeight - parseFloat(metrics.paddingTop) - parseFloat(metrics.paddingBottom)
      - (compact ? 0 : controls.offsetHeight + parseFloat(metrics.rowGap)) - document.querySelector(".hud").offsetHeight;
    const rim = parseFloat(getComputedStyle(frame).paddingBottom);
    const side = compact ? Math.max($("modes").parentElement.offsetWidth, document.querySelector("h1").offsetWidth, document.querySelector(".settings").offsetWidth) + innerWidth * .03 : 7;
    const space = main.clientWidth - 2 * side - 2 * rim - 6;
    unit = Math.max(10, Math.floor(Math.min(space / (cols + .72), (allowedHeight - rim - 6) / (rows + .72), 88) * 4) / 4);
    gutter = unit * .36;
    mat.style.setProperty("--cols", cols);
    mat.style.setProperty("--unit", unit + "px");
    mat.style.setProperty("--gutter", gutter + "px");
    frame.style.width = (cols * unit + 2 * gutter + 2 * rim + 6) + "px";
    const scale = Math.min(3, devicePixelRatio || 1);
    canvas.width = Math.round(mat.clientWidth * scale);
    canvas.height = Math.round(mat.clientHeight * scale);
    ctx.setTransform(scale,0,0,scale,0,0);
  }
  function render(moves = [], mix = false) {
    const frag = document.createDocumentFragment();
    for (let r = 1; r <= rows; r++) for (let c = 1; c <= cols; c++) {
      const type = game.board[r][c];
      const el = document.createElement(type ? "button" : "div");
      if (type) {
        el.className = "tile";
        el.dataset.r = r;
        el.dataset.c = c;
        el.dataset.type = type;
        el.setAttribute("aria-pressed","false");
        el.innerHTML = '<svg aria-hidden="true"><use href="#' + theme + type + '"/></svg>';
        el.setAttribute("aria-label", tileName(theme,type,zh) + " " + r + ", " + c);
      }
      frag.append(el);
    }
    board.replaceChildren(frag);
    if (reduced.matches) return;
    for (const { from, to } of moves) {
      const offset = "translate(" + ((from[1]-to[1])*unit) + "px," + ((from[0]-to[0])*unit) + "px)";
      tile(to).animate([{ transform:offset },{ transform:"none" }], {duration:145,easing:"ease-out"});
    }
    if (mix) board.animate([{ transform:"scale(.97)", opacity:.45 },{ transform:"none", opacity:1 }], {duration:230});
  }

  function localize() {
    document.documentElement.lang = zh ? "zh-CN" : "en";
    document.title = t("title") + (zh ? "" : " · Lianliankan");
    for (const el of document.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
    $("lang").querySelector("span").textContent = zh ? "English" : "简体中文";
    $("lang").lang = zh ? "en" : "zh-CN";
    for (const id of ["info","modes","themes","hint","shuffle","restart","board"]) label(id,t(id));
    label("freeze", t("snow"));
    label("pauseBtn", t("pause"));
    label("dismiss", t("close"));
    label("audio",t(muted ? "unmute" : "mute"));
    $("audio").querySelector("use").setAttribute("href", muted ? "#muted" : "#sound");
    text("modeName",modeLabel());
    if (trip()) label("modes",t("modes") + " · " + stageLabel(game.stage));
    text("themeName",t(theme));
    $("themeIcon").setAttribute("href","#" + (theme === "fruit" ? "fruit1" : "animals1"));
    for (const el of board.querySelectorAll(".tile")) {
      el.querySelector("use").setAttribute("href","#" + theme + el.dataset.type);
      el.setAttribute("aria-label",tileName(theme,el.dataset.type,zh) + " " + el.dataset.r + ", " + el.dataset.c);
    }
    if (message) text("toast",t(message));
    updateHUD();
  }
  function updateHUD() {
    text("score",game.score);
    text("pairs",game.left);
    text("time",clock(game.time));
    $("bar").style.transform = "scaleX(" + game.time / game.limit + ")";
    document.body.classList.toggle("low",game.time < 30000);
    document.body.classList.toggle("frozen",game.frozen > 0);
    $("combo").hidden = game.combo < 2 || !!game.end;
    text("combo", game.combo + " " + t("combo") + "  ×" + Math.min(8,game.combo));
    for (const id of tools) {
      const value = id === "freeze" && game.frozen > 0 ? Math.ceil(game.frozen / 1000) + "s" : game.items[id];
      const badge = $(id).querySelector("b");
      if (badge.textContent !== String(value)) badge.textContent = value;
      const disabled = !game.items[id] || !!game.end;
      if ($(id).disabled !== disabled) $(id).disabled = disabled;
    }
  }

  function hideToast() {
    clearTimeout(toastTimer);
    $("toast").hidden = true;
    message = "";
  }
  function toast(key) {
    hideToast();
    message = key;
    text("toast",t(key));
    $("toast").hidden = false;
    toastTimer = setTimeout(hideToast,1900);
  }
  function record() {
    const best = memory[game.mode] ??= {};
    best.score = Math.max(game.score,best.score || 0);
    if (game.end === "win") best.time = Math.min(best.time ?? Infinity, game.elapsed);
    save();
  }

  function sync(now = performance.now()) {
    const dt = Math.max(now - lastTick,0);
    lastTick = now;
    if (!game.started || game.end || popup) return;
    Object.assign(game,P.tick(game,dt));
    if (!game.time) {
      game.end = "lost";
      record();
      sound("lost");
      openPanel("result");
    }
    updateHUD();
  }
  function frame() {
    const now = performance.now();
    sync(now);
    if (transition) {
      const progress = (now - transition.start) / 220;
      if (progress >= 1) finishMove();
      else paintBeam(transition,progress);
    }
    requestAnimationFrame(frame);
  }
  function paintBeam(effect, progress) {
    const point = ([r,c]) => [gutter + (c - .5)*unit, gutter + (r - .5)*unit];
    const points = effect.route.map(point);
    // The logical outer row is drawn halfway across the narrow physical gutter.
    for (const pt of points) {
      pt[0] = Math.min(cols * unit + gutter * 1.5, Math.max(gutter / 2,pt[0]));
      pt[1] = Math.min(rows * unit + gutter * 1.5, Math.max(gutter / 2,pt[1]));
    }
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.globalAlpha = Math.min(1,(1-progress)*3);
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.shadowColor = "#ffff69";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.strokeStyle = "#ffd633";
    ctx.lineWidth = unit * .14;
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = unit * .065;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (!reduced.matches) for (const [x,y] of [points[0],points.at(-1)]) {
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4, d = unit * (.17 + progress * (.4 + i % 4 * .125));
        ctx.save();
        ctx.translate(x + Math.cos(a)*d,y + Math.sin(a)*d + progress*progress*unit*.22);
        ctx.rotate(a + progress * 4);
        ctx.fillStyle = ["#ffcf31","#fffef1","#8bffea"][i % 3];
        const size = (.12 - .095 * progress) * unit;
        ctx.fillRect(-size/2,-size/2,size,size*.68);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function finishMove() {
    if (!transition) return;
    const result = transition;
    transition = null;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    render(result.reshuffled ? [] : result.moves,result.reshuffled);
    if (result.reshuffled) { toast("dead"); sound("shuffle"); }
    if (result.won) {
      sound("win");
      openPanel("result");
    }
  }

  function deselect() {
    if (selection) {
      tile(selection).classList.remove("selected");
      tile(selection).setAttribute("aria-pressed","false");
    }
    selection = null;
    for (const el of board.querySelectorAll(".hinted")) el.classList.remove("hinted");
  }
  function ready() {
    sync();
    if (popup || transition || game.end) return false;
    game.started = true;
    return true;
  }
  function choose(pos) {
    if (!ready()) return;
    const other = selection;
    if (!other && tile(pos).classList.contains("hinted")) tile(pos).classList.remove("hinted");
    else deselect();
    if (other && coord(pos) === coord(other)) return;
    if (!other) {
      selection = pos;
      tile(pos).classList.add("selected");
      tile(pos).setAttribute("aria-pressed","true");
      sound("pick");
      return;
    }
    const result = P.removePair(game.board,other,pos,stages[game.stage]);
    if (!result) {
      sound("error");
      for (const el of [tile(other),tile(pos)]) {
        el.classList.add("wrong");
        setTimeout(() => el.classList.remove("wrong"),240);
      }
      return;
    }
    const before = game.time;
    Object.assign(game,P.reward(game,game.elapsed));
    game.board = result.board;
    game.left--;
    if (result.won) game.end = trip() && game.stage < stages.length - 1 ? "cleared" : "win";
    if (game.end || (memory[game.mode]?.score || 0) < game.score) record();
    sound("link",game.combo);
    if (game.time - before >= 1000) {
      text("bonus","+" + Math.floor((game.time-before)/1000) + "s");
      clearTimeout(bonusTimer);
      bonusTimer = setTimeout(() => text("bonus",""),700);
    }
    for (const el of [tile(other),tile(pos)]) el.classList.add("burst");
    transition = { ...result, start:performance.now() };
    paintBeam(transition,0);
    updateHUD();
  }
  function useItem(id) {
    if (!game.items[id] || !ready()) return;
    game.items[id]--;
    if (id === "hint") {
      deselect();
      const route = P.findPair(game.board);
      for (const pos of [route[0],route.at(-1)]) tile(pos).classList.add("hinted");
    } else if (id === "shuffle") {
      deselect();
      game.board = P.shuffle(game.board);
      render([],true);
    } else game.frozen = 8000;
    sound(id);
    updateHUD();
  }

  function addText(tag, value) {
    const el = document.createElement(tag);
    el.textContent = value;
    $("content").append(el);
  }
  function action(key, handler, primary = true) {
    const el = document.createElement("button");
    el.textContent = t(key);
    el.className = primary ? "primary" : "";
    el.dataset.action = key;
    el.onclick = handler;
    $("actions").append(el);
  }
  function option(key, summary, icon, current, handler) {
    const el = document.createElement("button");
    el.className = "option" + (current ? " current" : "");
    el.dataset.option = key;
    el.innerHTML = '<svg><use href="#' + icon + '"/></svg><span>' + t(key) +
      (summary ? '<small>' + summary + '</small>' : "") + '</span>';
    el.onclick = handler;
    $("content").append(el);
  }
  function stats(mode) {
    const best = memory[mode];
    return t("best") + " " + (best?.score || 0) + "  ·  " + t("fastest") + " " +
      (best?.time != null ? duration(best.time) : "—");
  }
  function resume() {
    if (game.end) return openPanel("result");
    popup = "";
    panel.close();
    document.body.classList.remove("covered");
    lastTick = performance.now();
  }
  function openPanel(kind) {
    if (!popup) {
      if (kind !== "result") sync();
      if (transition) finishMove();
      if (game.end) kind = "result";
    }
    popup = kind;
    document.body.classList.add("covered");
    $("dismiss").hidden = kind === "result";
    $("content").replaceChildren();
    $("actions").replaceChildren();
    let title = kind;
    if (kind === "paused") {
      addText("strong",trip() ? stageLabel(game.stage) : t(game.mode));
      addText("div",t("score") + "  " + game.score + "   ·   " + clock(game.time));
      action("resume",resume);
    } else if (kind === "info") {
      for (let i = 1; i <= 4; i++) addText("p",t("rules"+i));
      action("ok",resume);
    } else if (kind === "themes") {
      for (const name of ["fruit","animals"]) option(name,"",name+"1",theme === name,() => {
        memory.theme = theme = name;
        save();
        localize();
        resume();
        resize();
      });
    } else if (kind === "modes") {
      for (const [name,cfg] of Object.entries(config)) {
        const detail = cfg.rows + " × " + cfg.cols + " · " + (name === "journey" ? t("levels") : clock(cfg.seconds*1000));
        option(name,detail + "<br>" + stats(name),"flag",game.mode === name,() => {
          if (!game.started || game.end) return start(name);
          if (game.mode === name) return resume();
          pendingMode = name;
          openPanel("confirm");
        });
      }
    } else if (kind === "confirm") {
      title = pendingMode !== game.mode ? "modes" : trip() ? "newTrip" : "retry";
      addText("div",t("warn"));
      action("cancel",resume,false);
      action("start",() => start(pendingMode));
    } else if (kind === "result") {
      title = game.end === "win" && trip() ? "all" : game.end;
      addText("strong",t("score") + "  " + game.score + "  ·  " + t("elapsed") + "  " + duration(game.elapsed));
      if (game.end === "cleared") addText("div",stageLabel(game.stage+1));
      else addText("div",stats(game.mode));
      action("modes",() => openPanel("modes"),false);
      if (game.end === "cleared") action("next",() => start(game.mode,game.stage+1));
      else action("again",() => start(game.mode));
    }
    text("heading",t(title));
    if (!panel.open) panel.showModal();
    (panel.querySelector(".primary") || panel.querySelector(".current") || $("dismiss")).focus({preventScroll:true});
  }

  board.addEventListener("click",event => {
    const el = event.target.closest(".tile");
    if (el) choose([Number(el.dataset.r), Number(el.dataset.c)]);
  });
  for (const id of tools) $(id).onclick = () => useItem(id);
  for (const id of ["themes","modes","info"]) $(id).onclick = () => openPanel(id);
  $("pauseBtn").onclick = () => openPanel("paused");
  $("restart").onclick = () => {
    pendingMode = game.mode;
    if (game.started) openPanel("confirm");
    else start(game.mode);
  };
  $("audio").onclick = () => {
    memory.muted = muted = !muted;
    save();
    localize();
    if (!muted) sound("pick");
  };
  $("lang").onclick = () => {
    zh = !zh;
    localize();
    resize();
  };
  $("dismiss").onclick = resume;
  panel.addEventListener("cancel",event => { event.preventDefault(); resume(); });
  document.addEventListener("keydown",event => {
    if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
    const key = event.key.toLowerCase();
    if (popup) {
      if (key === "p" && popup === "paused") resume();
    } else if (key === "p" || key === "escape") {
      event.preventDefault();
      openPanel("paused");
    } else if (["h","s","f"].includes(key)) useItem({ h:"hint", s:"shuffle", f:"freeze" }[key]);
  });
  function autoPause() {
    if (!popup && game.started && !game.end) openPanel("paused");
  }
  document.addEventListener("visibilitychange",() => { if (document.hidden) autoPause(); });
  window.addEventListener("blur",autoPause);
  window.addEventListener("resize",resize);
  start("casual");
  requestAnimationFrame(frame);
})();
