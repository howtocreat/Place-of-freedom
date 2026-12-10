(() => {
  "use strict";

  const chinese = {
    "Auto": "自动",
    "BEST!": "新纪录！",
    "Bronze Wings": "青铜飞翼",
    "Casual": "休闲",
    "Classic": "经典",
    "Classic feel · Original proportions": "原味手感 · 黄金比例",
    "Crimson Phoenix": "绯红朱雀",
    "Dawn": "晨曦",
    "Daylight": "晴昼",
    "Dusk": "暮金",
    "Fast pace · Pipes move after 10 points": "极速穿梭 · 10分起浮动管",
    "Gold Wings": "黄金飞翼",
    "Golden Finch": "晨光金雀",
    "Master": "大师",
    "Night": "星夜",
    "Pause (P)": "暂停游戏 (P)",
    "Pink Lark": "樱粉云雀",
    "Platinum Wings": "铂金飞翼",
    "Resume (P)": "继续游戏 (P)",
    "Score 10 for a bronze medal": "10分获青铜徽章",
    "Silver Wings": "白银飞翼",
    "Sky Blue Robin": "晴空蓝鸲",
    "Wide gaps · Relaxed pace": "宽通道 · 节奏舒缓",
  };
  const originalLabels = {
    "休闲": "Casual",
    "原味手感 · 黄金比例": "Classic feel · Original proportions",
    "大师": "Master",
    "宽通道 · 节奏舒缓": "Wide gaps · Relaxed pace",
    "星夜": "Night",
    "晨光金雀": "Golden Finch",
    "晨曦": "Dawn",
    "晴昼": "Daylight",
    "晴空蓝鸲": "Sky Blue Robin",
    "暮金": "Dusk",
    "极速穿梭 · 10分起浮动管": "Fast pace · Pipes move after 10 points",
    "樱粉云雀": "Pink Lark",
    "白银飞翼": "Silver Wings",
    "经典": "Classic",
    "绯红朱雀": "Crimson Phoenix",
    "自动": "Auto",
    "铂金飞翼": "Platinum Wings",
    "青铜飞翼": "Bronze Wings",
    "黄金飞翼": "Gold Wings",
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
