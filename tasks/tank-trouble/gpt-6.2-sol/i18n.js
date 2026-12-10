(() => {
  "use strict";

  const chinese = {
    " Classic theme": " 经典主题",
    " Sound off": " 音效关闭",
    " Sound on": " 音效开启",
    " Tactical theme": " 战术主题",
    "AI-only match": "全 AI 对战",
    "Aftermath": "等待结算",
    "Arena preview": "竞技场预览",
    "Draw": "平局",
    "First to 10": "先得 10 分",
    "First to 5": "先得 5 分",
    "Frag bomb": "破片弹",
    "Free play": "自由对战",
    "Gatling": "加特林",
    "Get ready": "准备",
    "Homing": "追踪弹",
    "Laser": "激光",
    "Mine": "地雷",
    "Next round soon": "下一回合即将开始",
    "Out": "已淘汰",
    "Paused": "已暂停",
    "Play again": "再来一场",
    "Player": "玩家",
    "P{0} wins {1}": "玩家 {0} 赢得{1}",
    "Resume": "继续",
    "Round {0} · Aftermath": "第 {0} 回合 · 等待结算",
    "Round {0} · Get ready": "第 {0} 回合 · 准备",
    "Round {0} · Live": "第 {0} 回合 · 交火中",
    "Shells": "炮弹",
    "Space": "空格",
    "Start another match or change the drivers.": "再来一场，或调整驾驶员。",
    "The round clock is stopped.": "回合计时已暂停。",
    "easy": "简单",
    "hard": "困难",
    "normal": "普通",
    "the match": "比赛",
    "the round": "本回合",
    "{0} of 5 shells available": "还可发射 {0} / 5 发炮弹",
    "{0} × {1} CELLS": "{0} × {1} 格",
    "{0}s remaining": "还剩 {0} 秒",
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

  window.GameLanguage = { t, get locale() { return language; } };
  apply();
})();
