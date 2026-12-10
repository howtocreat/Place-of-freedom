(() => {
  "use strict";

  const chinese = {
    "{0}, move {1}": "{0}，第 {1} 手",
    "": " 手",
    " to move": "回合",
    " wins": "获胜",
    ", move ": " 第 ",
    "0 moves · Waiting for first move": "0 手 · 等待落子",
    "AI is thinking": "AI 思考中",
    "AI wins": "AI 获胜",
    "Beginner": "入门",
    "Black": "黑棋",
    "Black has no legal move": "黑方无合法落点",
    "Black restrictions": "黑棋禁手",
    "Black wins with exactly five. Double threes, double fours, and overlines are forbidden for Black.": "黑方恰好五子为胜。三三、四四和长连拒绝落子。",
    "Block a four": "应对冲四",
    "Click a board intersection to play": "点击棋盘交叉点落子",
    "Dark stone theme": "深石主题",
    "Depth {0} · Evaluation {1}": "深度 {0} · 评估 {1}",
    "Draw": "棋局和局",
    "Either side wins with five or more in a row.": "双方连成五子及以上即胜。",
    "Empty intersection": "空点",
    "Evaluation {0}": "评估 {0}",
    "Five in a row": "连成五子",
    "Forbidden double four": "四四禁手",
    "Forbidden double three": "三三禁手",
    "Forbidden overline": "长连禁手",
    "Forced win in {0} (VCF)": "VCF {0} 手杀",
    "Freestyle": "自由规则",
    "Intermediate": "进阶",
    "Local two-player": "本地双人",
    "Losing": "败势",
    "Master": "大师",
    "Move {0} / {1}": "第 {0} / {1} 手",
    "Move {0} · {1} {2}": "第 {0} 手 · {1} {2}",
    "Return to game": "返回对局",
    "Review": "复盘",
    "Reviewing": "复盘中",
    "Sound off": "声音静音",
    "Sound on": "声音开启",
    "Start · Empty board": "开局 · 空棋盘",
    "The AI has no legal move": "AI 无合法落点",
    "The AI search stopped. You can undo or start a new game.": "AI 搜索中断，可悔棋或重新开局",
    "The board is full": "棋盘已满",
    "Vs. AI": "人机对战",
    "White": "白棋",
    "Win in one": "一步成五",
    "Winning": "杀势",
    "Wood theme": "木纹主题",
    "You win": "你赢了",
    "Your turn · ": "你的回合 · ",
    "{0} moves · {1} {2}": "{0} 手 · {1} {2}",
    "{0} · {1}. Choose a different intersection.": "{0} · {1}，请另选落点",
  };
  const originalLabels = {
    "三三禁手": "Forbidden double three",
    "入门": "Beginner",
    "四四禁手": "Forbidden double four",
    "大师": "Master",
    "自由规则": "Freestyle",
    "进阶": "Intermediate",
    "长连禁手": "Forbidden overline",
    "黑棋禁手": "Black restrictions",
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
