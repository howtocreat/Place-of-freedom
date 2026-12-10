(() => {
  "use strict";

  const chinese = {
    "Select a {0} piece": "请选择一枚{0}棋",
    "Resign": "认输",
    "Confirm resignation for {0}?": "确认{0}认输？",
    "Play on a marked intersection": "标记处可落子",
    "Select a piece, then choose a destination": "选中棋子后落子",
    " AI is thinking": " AI 正在思考",
    " in check": "被将军",
    " moves": " 步",
    " ms": " 毫秒",
    " piece": "棋",
    " to move": "行棋",
    " wins": "胜",
    ", do you accept the draw offer?": "，是否接受对方提出的和棋？",
    ", legal destination": "，可落子",
    "60 moves without a capture": "连续 60 回合无吃子",
    "Beginner": "入门",
    "Black": "黑方",
    "Central Cannon vs. Screen Horses": "中炮对屏风马",
    "Checkmate": "将死",
    "Confirm resignation?": "确认认输？",
    "Copied": "已复制",
    "Draw": "和棋",
    "Draw by agreement": "双方同意和棋",
    "Each rank must have exactly nine intersections.": "每条横线必须恰好有九个交叉点。",
    "Elephant Opening": "飞相局",
    "Elephants cannot cross the river.": "相象不能过河。",
    "Empty intersection": "空点",
    "Expert": "高手",
    "FEN needs a board and a side to move. It may also include - -, the half-move count without captures, and the full-move count.": "FEN 需含棋盘和行棋方，可附加 - -、无吃子半回合数及回合数。",
    "FEN selected. Use your system's Copy shortcut.": "已选中 FEN，请使用系统复制快捷键",
    "Fields three and four of a Xiangqi FEN must both be -.": "象棋 FEN 的第三、四栏均为 -。",
    "Finding a hint": "正在计算支招",
    "Generals and advisors must stay in their own palace.": "将帅与士仕必须位于各自九宫。",
    "Intermediate": "进阶",
    "Invalid FEN move counters.": "FEN 回合计数无效。",
    "Invalid FEN piece or rank length.": "FEN 棋子或横线长度无效。",
    "Last AI move · Depth ": "AI 上一步 · 深度 ",
    "Loss by perpetual check": "长将判负",
    "Master": "大师",
    "Mute": "静音",
    "Offer draw": "求和",
    "Opening · ": "开局 · ",
    "Palace Guard Horse": "反宫马",
    "Pawn Opening": "仙人指路",
    "Red": "红方",
    "Red and Black each need exactly one general.": "红帅与黑将必须各有一枚。",
    "Resignation": "认输",
    "Respond to the check": "请先应将",
    "Rice paper": "宣纸",
    "Same-side Cannons": "顺炮",
    "Select a ": "选择一枚",
    "Stalemate": "困毙",
    "Suggested move: ": "建议 ",
    "The AI declined the draw offer": "AI 未接受求和",
    "The FEN contains more pieces than the standard set allows.": "FEN 棋子数量超出标准编制。",
    "The board must have ten ranks.": "棋盘必须有十条横线。",
    "The generals face each other. Place a piece between them or change the position.": "局面中将帅照面，请在两将之间安置棋子或调整位置。",
    "The hint search did not finish": "暂时无法计算支招",
    "The side that is not to move is in check. Check the active side in the FEN.": "非行棋方正被将军，请核对 FEN 的行棋方。",
    "Threefold repetition": "三次重复局面",
    "Undid ": "已退回 ",
    "Unmute": "开声",
    "Use w for Red to move or b for Black to move.": "行棋方请使用 w（红）或 b（黑）。",
    "Walnut": "胡桃木",
    "You": "你",
    "instant": "即时",
  };
  const originalLabels = {
    "FEN 回合计数无效。": "Invalid FEN move counters.",
    "FEN 棋子或横线长度无效。": "Invalid FEN piece or rank length.",
    "FEN 棋子数量超出标准编制。": "The FEN contains more pieces than the standard set allows.",
    "FEN 需含棋盘和行棋方，可附加 - -、无吃子半回合数及回合数。": "FEN needs a board and a side to move. It may also include - -, the half-move count without captures, and the full-move count.",
    "三次重复局面": "Threefold repetition",
    "中炮对屏风马": "Central Cannon vs. Screen Horses",
    "仙人指路": "Pawn Opening",
    "入门": "Beginner",
    "双方同意和棋": "Draw by agreement",
    "反宫马": "Palace Guard Horse",
    "困毙": "Stalemate",
    "大师": "Master",
    "将帅与士仕必须位于各自九宫。": "Generals and advisors must stay in their own palace.",
    "将死": "Checkmate",
    "棋盘必须有十条横线。": "The board must have ten ranks.",
    "每条横线必须恰好有九个交叉点。": "Each rank must have exactly nine intersections.",
    "相象不能过河。": "Elephants cannot cross the river.",
    "红帅与黑将必须各有一枚。": "Red and Black each need exactly one general.",
    "行棋方请使用 w（红）或 b（黑）。": "Use w for Red to move or b for Black to move.",
    "认输": "Resignation",
    "象棋 FEN 的第三、四栏均为 -。": "Fields three and four of a Xiangqi FEN must both be -.",
    "进阶": "Intermediate",
    "连续 60 回合无吃子": "60 moves without a capture",
    "长将判负": "Loss by perpetual check",
    "顺炮": "Same-side Cannons",
    "飞相局": "Elephant Opening",
    "高手": "Expert",
  };
  let stored;
  try { stored = localStorage.getItem("place-of-freedom.language"); } catch {}
  const requested = new URLSearchParams(location.search).get("lang");
  let language = requested === "en" || requested === "zh-CN" ? requested :
    stored === "zh-CN" ? "zh-CN" : "en";
  const toggle = document.getElementById("language-toggle");

  function t(message, ...values) {
    const template = language === "zh-CN" && Object.hasOwn(chinese, message) ? chinese[message] : message;
    return values.length ? template.replace(/\{(\d+)\}/g, (_, index) => values[index]) : template;
  }

  function fromSource(message) {
    return t(Object.hasOwn(originalLabels, message) ? originalLabels[message] : message);
  }

  // Keep existing text nodes so game controls retain their icons and event handlers.
  const labels = [...document.querySelectorAll("[data-zh]")].flatMap(element => {
    const textNodes = [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
    return Object.entries(JSON.parse(element.dataset.zh)).map(([name, translation]) => {
      if (name.startsWith("text")) {
        const node = textNodes[Number(name.slice(4))];
        const english = node.data;
        return () => { node.data = language === "zh-CN" ? english.replace(english.trim(), () => translation) : english; };
      }
      const english = element.getAttribute(name);
      return () => element.setAttribute(name, language === "zh-CN" ? translation : english);
    });
  });

  function apply() {
    document.documentElement.lang = language;
    labels.forEach(update => update());
    toggle.textContent = language === "en" ? "简体中文" : "English";
    toggle.lang = language === "en" ? "zh-CN" : "en";
    toggle.title = language === "en" ? "Switch to Simplified Chinese" : "切换为英语";
  }

  toggle.addEventListener("click", () => {
    language = language === "en" ? "zh-CN" : "en";
    try { localStorage.setItem("place-of-freedom.language", language); } catch {}
    try {
      const url = new URL(location.href);
      url.searchParams.set("lang", language);
      history.replaceState(history.state, "", url);
    } catch {}
    apply();
    document.dispatchEvent(new Event("game-language-change"));
  });

  window.GameLanguage = { t, fromSource, get locale() { return language; } };
  apply();
})();
