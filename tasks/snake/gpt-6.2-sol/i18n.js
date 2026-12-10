(() => {
  "use strict";

  const chinese = {
    " Food is at row {0}, column {1}.": "食物在第 {0} 行第 {1} 列。",
    "20 × 20 board. Head at row {0}, column {1}.{2}": "20 × 20 棋盘。蛇头在第 {0} 行第 {1} 列。{2}",
    "Board filled": "满盘胜利",
    "Earn 10 points per food and speed up after every three.": "每个食物加 10 分，每吃三个加速。",
    "Game over": "游戏失败",
    "Paused": "已暂停",
    "Paused when you left the tab. Select Resume to continue.": "离开标签页时已暂停。点击继续恢复游戏。",
    "Playing": "进行中",
    "Ready": "待开始",
    "Select Resume to continue.": "点击继续恢复游戏。",
    "The snake filled every available square.": "蛇占满了所有可用格。",
    "The snake moves right when the game starts.": "开始后蛇会向右移动。",
    "You hit an obstacle.": "撞到障碍了。",
    "You hit the snake's body.": "撞到蛇身了。",
    "You hit the wall.": "撞到边界了。",
  };
  const originalLabels = {
    "已暂停": "Paused",
    "待开始": "Ready",
    "撞到蛇身了。": "You hit the snake's body.",
    "撞到边界了。": "You hit the wall.",
    "撞到障碍了。": "You hit an obstacle.",
    "游戏失败": "Game over",
    "满盘胜利": "Board filled",
    "蛇占满了所有可用格。": "The snake filled every available square.",
    "进行中": "Playing",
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
