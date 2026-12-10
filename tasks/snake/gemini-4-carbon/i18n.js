(() => {
  "use strict";

  const chinese = {
    "Board filled": "满盘获胜",
    "Challenge": "挑战模式",
    "Classic": "经典模式",
    "Game over": "已失败",
    "Game over (obstacle)": "已失败（撞障碍）",
    "Game over (self-collision)": "已失败（撞自身）",
    "Game over (wall)": "已失败（越界）",
    "NeonSnakeCore failed to load. Check the path to js/game-core.js.": "NeonSnakeCore 未加载，请确认 js/game-core.js 路径正确。",
    "Paused": "已暂停",
    "Paused (tab inactive)": "已暂停（切页）",
    "Paused when you left the tab. Select Resume to continue.": "切走标签页已自动暂停，请点击「继续」",
    "Paused · Select Resume to continue": "游戏已暂停 · 点击「继续」恢复",
    "Playing": "进行中",
    "Ready": "待开始",
    "Select Start to play": "点击「开始」启动霓虹引擎",
    "Sound: Off": "音效: 关",
    "Sound: On": "音效: 开",
    "You hit an obstacle! Select Restart to try again.": "撞上霓虹障碍！点击「重开」再战",
    "You hit the snake's body! Select Restart to try again.": "撞到蛇身！点击「重开」再战",
    "You hit the wall! Select Restart to try again.": "越出棋盘边界！点击「重开」再战",
    "You win! The snake filled every available square.": "满盘通关！占满全部可用格！",
  };
  const originalLabels = {
    "已失败": "Game over",
    "已失败（撞自身）": "Game over (self-collision)",
    "已失败（撞障碍）": "Game over (obstacle)",
    "已失败（越界）": "Game over (wall)",
    "已暂停": "Paused",
    "已暂停（切页）": "Paused (tab inactive)",
    "待开始": "Ready",
    "挑战模式": "Challenge",
    "满盘获胜": "Board filled",
    "经典模式": "Classic",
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
