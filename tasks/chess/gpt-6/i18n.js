(() => {
  "use strict";

  const chinese = {
    "Sicilian Defense · Open Sicilian": "西西里防御 · 开放变例",
    "Sicilian Defense · Najdorf": "西西里防御 · 纳道尔夫变例",
    "Sicilian Defense · Anti-Sicilian": "西西里防御 · 反西西里",
    "Italian Game": "意大利开局",
    "Italian Game · Two Knights Defense": "意大利开局 · 双马防御",
    "Ruy Lopez": "西班牙开局",
    "Scotch Game": "苏格兰开局",
    "Petrov Defense": "俄罗斯防御",
    "French Defense · Winawer": "法兰西防御 · 维纳维尔变例",
    "French Defense · Advance Variation": "法兰西防御 · 进兵变例",
    "Caro–Kann Defense": "卡罗–康防御",
    "Scandinavian Defense": "斯堪的纳维亚防御",
    "Queen’s Gambit Declined": "后翼弃兵 · 拒绝弃兵",
    "Queen’s Gambit Accepted": "后翼弃兵 · 接受弃兵",
    "Slav Defense": "斯拉夫防御",
    "King’s Indian Defense": "王翼印度防御",
    "Nimzo–Indian Defense": "尼姆佐印度防御",
    "Grünfeld Defense": "格林菲尔德防御",
    "London System": "伦敦体系",
    "English Opening · Symmetrical": "英格兰开局 · 对称变例",
    "English Opening · Reversed Sicilian": "英格兰开局 · 逆西西里",
    "Réti Opening": "列蒂开局",
    "Réti Opening · Indian Setup": "列蒂开局 · 印度体系",
    "{0} {1}": "{0}{1}",
    ", ": "、",
    "Depth {0} · {1}s": "深度 {0} · {1} 秒",
    "Resign": "认输",
    " can accept the draw or cancel the offer.": "可以接受和棋或取消提议。",
    " captures: ": "吃掉的棋子：",
    " moves": " 手",
    " moves.": " 手。",
    " pawns": " 兵",
    " resigns and the opponent wins.": "认输后，对方获胜。",
    " to move": "行棋",
    " will be promoted.": " 的兵将升变。",
    " wins": "获胜",
    " · Check": " · 将军",
    " · Depth ": " · 深度 ",
    ", legal destination": "，合法落点",
    "<span class=\"material\" title=\"Material advantage\">+": "<span class=\"material\" title=\"净子力领先\">+",
    "AI is thinking": "AI 思考中",
    "Accept draw": "接受和棋",
    "Beginner": "入门",
    "Bishop": "象",
    "Black": "黑方",
    "By agreement": "双方同意",
    "Checkmate": "将杀",
    "Choose a promotion piece": "选择升变棋子",
    "Confirm resignation": "确认认输",
    "Current FEN copied.": "已复制当前 FEN。",
    "Depth ": "深度 ",
    "Draw": "和棋",
    "Each FEN rank must contain exactly eight squares.": "FEN 每行必须恰好有八格。",
    "Each side needs exactly one king and must stay within the pawn and piece limits.": "FEN 每方必须有一个王，且兵或棋子总数不可超限。",
    "Empty": "空格",
    "Expert": "高手",
    "FEN castling rights do not match the piece positions.": "FEN 的易位权与棋子位置不符。",
    "FEN must contain six fields.": "FEN 必须包含六个字段。",
    "Fifty-move rule": "五十回合规则",
    "Finding a hint…": "正在寻找支招…",
    "Insufficient material": "子力不足",
    "Intermediate": "进阶",
    "Invalid FEN board format.": "FEN 棋盘格式无效。",
    "Invalid en passant target square.": "FEN 的吃过路兵目标格无效。",
    "Invalid piece placement in FEN.": "FEN 棋子位置无效。",
    "Invalid side to move, castling rights, or move counters in FEN.": "FEN 的行棋方、易位权或回合计数无效。",
    "King": "王",
    "Knight": "马",
    "Local two-player": "本地双人",
    "Master": "大师",
    "None": "无",
    "Offer a draw": "提议和棋",
    "Pawn": "兵",
    "Player 1": "玩家 1",
    "Player 2": "玩家 2",
    "Position imported. Repetition history starts here.": "已导入。重复局面历史从此处开始计算。",
    "Queen": "后",
    "Resignation": "认输",
    "Result: ": "结果 ",
    "Rook": "车",
    "Search failed. A legal move was played.": "搜索出错，已落下合法着法。",
    "Stalemate": "逼和",
    "Suggested move: ": "建议 ",
    "The AI declined the draw. Play continues.": "AI 拒绝和棋，棋局继续。",
    "The current FEN is selected. Use Ctrl+C or your system's Copy command.": "已选中当前 FEN，按 Ctrl+C 或使用系统复制菜单。",
    "The hint search did not finish.": "本次支招未完成。",
    "The king of the side that is not to move is in check.": "FEN 中非行棋方的王正在被将军。",
    "The pawn on ": "到达 ",
    "Threefold repetition": "三次重复",
    "Tournament green": "赛事绿白",
    "Undid ": "已撤回 ",
    "Vs. AI · ": "人机 · ",
    "White": "白方",
    "White's static advantage: ": "白方静态优势 ",
    "Wooden board": "木纹棋盘",
    "You": "玩家",
    "s": " 秒",
  };
  const originalLabels = {
    "西西里防御 · 开放变例": "Sicilian Defense · Open Sicilian",
    "西西里防御 · 纳道尔夫变例": "Sicilian Defense · Najdorf",
    "西西里防御 · 反西西里": "Sicilian Defense · Anti-Sicilian",
    "意大利开局": "Italian Game",
    "意大利开局 · 双马防御": "Italian Game · Two Knights Defense",
    "西班牙开局": "Ruy Lopez",
    "苏格兰开局": "Scotch Game",
    "俄罗斯防御": "Petrov Defense",
    "法兰西防御 · 维纳维尔变例": "French Defense · Winawer",
    "法兰西防御 · 进兵变例": "French Defense · Advance Variation",
    "卡罗–康防御": "Caro–Kann Defense",
    "斯堪的纳维亚防御": "Scandinavian Defense",
    "后翼弃兵 · 拒绝弃兵": "Queen’s Gambit Declined",
    "后翼弃兵 · 接受弃兵": "Queen’s Gambit Accepted",
    "斯拉夫防御": "Slav Defense",
    "王翼印度防御": "King’s Indian Defense",
    "尼姆佐印度防御": "Nimzo–Indian Defense",
    "格林菲尔德防御": "Grünfeld Defense",
    "伦敦体系": "London System",
    "英格兰开局 · 对称变例": "English Opening · Symmetrical",
    "英格兰开局 · 逆西西里": "English Opening · Reversed Sicilian",
    "列蒂开局": "Réti Opening",
    "列蒂开局 · 印度体系": "Réti Opening · Indian Setup",
    "FEN 中非行棋方的王正在被将军。": "The king of the side that is not to move is in check.",
    "FEN 必须包含六个字段。": "FEN must contain six fields.",
    "FEN 棋子位置无效。": "Invalid piece placement in FEN.",
    "FEN 棋盘格式无效。": "Invalid FEN board format.",
    "FEN 每方必须有一个王，且兵或棋子总数不可超限。": "Each side needs exactly one king and must stay within the pawn and piece limits.",
    "FEN 每行必须恰好有八格。": "Each FEN rank must contain exactly eight squares.",
    "FEN 的吃过路兵目标格无效。": "Invalid en passant target square.",
    "FEN 的易位权与棋子位置不符。": "FEN castling rights do not match the piece positions.",
    "FEN 的行棋方、易位权或回合计数无效。": "Invalid side to move, castling rights, or move counters in FEN.",
    "三次重复": "Threefold repetition",
    "五十回合规则": "Fifty-move rule",
    "入门": "Beginner",
    "兵": "Pawn",
    "双方同意": "By agreement",
    "后": "Queen",
    "大师": "Master",
    "子力不足": "Insufficient material",
    "将杀": "Checkmate",
    "王": "King",
    "白": "White",
    "空格": "Empty",
    "认输": "Resignation",
    "象": "Bishop",
    "车": "Rook",
    "进阶": "Intermediate",
    "逼和": "Stalemate",
    "马": "Knight",
    "高手": "Expert",
    "黑": "Black",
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
