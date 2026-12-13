(() => {
  "use strict";
  const $ = id=>document.getElementById(id);
  const { prepare } = Scenery, { draw, path, oval } = OrchardArt;
  const { WIDTH, STEP, FRAME_CAP } = OrchardRules;
  const text = {
    score:["Score","得分"], best:["Best","最高分"], melons:["Melons","累计西瓜"], next:["Next","下一颗"],
    cycle:["Fruit cycle","合成进化环"], bonus:["+2,000 super bonus","超级奖励 +2,000"],
    bonusInfo:["Merge two watermelons","双瓜相碰，烟花消融"],
    click:["Click to drop","点击投放"], aim:["Aim","移动"], drop:["Drop","投放"],
    drag:["Drag to aim, release to drop","按住拖动瞄准，松手投放"],
    help:["How to play","玩法说明"], reset:["Restart","重新开始"], pause:["Pause","暂停"],
    paused:["Paused","已暂停"], resume:["Resume","继续游戏"], cancel:["Cancel","取消"],
    sound:["Enable sound","开启声音"], mute:["Mute","静音"], ok:["Got it","知道了"],
    gameover:["Basket full!","果篮满了！"], again:["Play again","再来一局"],
    newGame:["Restart this round?","重新开局？"], confirm:["Your score will reset. Your records are safe.","本局分数将清零，历史纪录会保留。"],
    pausedText:["The fruit will wait for you.","水果们在等你回来。"],
    blocked:["No space here. Aim elsewhere!","这里放不下，换个位置吧！"],
    game:["Fruit basket. Aim with ← → or A D, drop with Space.","果篮。左右方向键或 A D 移动，空格投放。"],
    rule1:["Move and click to drop, or drag and release. Use ← → or A D to aim and Space to drop. Press P to pause.","移动鼠标后点击，或触屏拖动后松手。也可用 ← → 或 A D 瞄准，空格投放，P 暂停。"],
    rule2:["Match two identical fruits to grow the next one. Tap the fruit cycle to see each level. Two watermelons burst for 2,000 points!","相同水果碰在一起就会升级。点选进化环查看等级。两颗大西瓜相碰会消融并奖励 2,000 分！"],
    rule3:["Merge again within 1.3 seconds for a combo, up to ×5. New drops come from levels 1–5.","1.3 秒内再次合成可连击，最高 5 倍。投放器只生成 1 至 5 级水果。"],
    rule4:["If the pile stays above the red line for 2.8 seconds, the round ends. Falling fruit is safe until it lands.","果堆持续越过红线 2.8 秒就会结束本局。刚投下、尚未落地或碰到果堆的水果不计时。"]
  };
  const names = [
    ["","Cherry","Strawberry","Grapes","Orange","Persimmon","Apple","Pear","Pineapple","Coconut","Melon","Watermelon"],
    ["","樱桃","草莓","葡萄","橘子","柿子","苹果","梨","菠萝","椰子","蜜瓜","大西瓜"]
  ];
  const key = "orchard-drop.v1";
  let memory = {};
  try { memory = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  function save() {
    try { localStorage.setItem(key,JSON.stringify({best,melons,muted,lang:zh?"zh-CN":"en"})); } catch {}
  }
  const requested = new URLSearchParams(location.search).get("lang");
  let zh = (["en","zh-CN"].includes(requested) ? requested : memory.lang)==="zh-CN";
  let best = Number.isSafeInteger(memory.best) ? memory.best : 0;
  let melons = Number.isSafeInteger(memory.melons) ? memory.melons : 0;
  let muted = memory.muted === true;
  const tr = id => text[id][Number(zh)];
  const name = tier => names[Number(zh)][tier];
  const number = n => n.toLocaleString("en-US");
  const canvas = $("game"), dialog = $("dialog");
  const held = new Set();
  let pointer = null, mode = "playing", selected = 11, last = 0, accumulator = 0;
  let round = Orchard.start();
  const tau = Math.PI*2;
  function drawWheel() {
    const c = prepare($("ring"));
    oval(c,145,145,81,81,"#fff2cd");
    c.setLineDash([3,6]); oval(c,145,145,76,76,null,0,"#e6ba70",1.5); c.setLineDash([]);
    for (let i=0;i<11;i++) {
      const theta = (i-5)*tau/12;
      const x = 145 + 114*Math.sin(theta), y = 145 - 114*Math.cos(theta);
      const b = document.createElement("button");
      b.style.left=x/2.9+"%"; b.style.top=y/2.9+"%";
      b.addEventListener("click",()=>select(i+1));
      b.addEventListener("pointerenter",e=>{ if (e.pointerType==="mouse") select(i+1); });
      b.addEventListener("focus",()=>select(i+1));
      $("choices").append(b);
      if (i!==10) {
        c.save();
        c.translate(145,145); c.rotate(theta+tau/24); c.translate(0,-114);
        path(c,"M-2 -3.5 L1.5 0 L-2 3.5",null,"#c58c4e",2.5);
        c.restore();
      }
      draw(c,i+1,x,y+1,14+i*0.98,0);
    }
    path(c,"M143 255 L145 250 L147 255 L153 257 L147 259 L145 265 L143 259 L137 257Z","#f6b032");
    const e = prepare($("equation"));
    draw(e,11,28,32,23,-0.2); draw(e,11,101,32,23,0.19);
    path(e,"M59 32 h12 M65 26 v12 M135 32 h19 m-7 -7 l7 7 -7 7",null,"#a87239",3);
    e.translate(187,29);
    for (let i=0;i<12;i++) {
      e.rotate(tau/12);
      path(e,"M0 9 V20",null,["#ef6042","#f8b52f","#7eb751"][i%3],3.4);
      oval(e,0,25,2,2,"#efac37");
    }
    oval(e,0,0,5,5,"#ffcb30");
  }
  function select(t) {
    selected=t;
    const c=prepare($("feature"));
    draw(c,t,44,45,t===1||t===8?27:31,0);
    $("fruitName").textContent=name(t);
    $("level").textContent=zh?"第 "+t+" 级":"Level "+t;
  }
  function score() {
    $("score").textContent=number(round.score);
    $("score").style.fontSize = round.score >= 10000 ? "1.8em" : round.score >= 1000 ? "2.2em" : "";
    $("best").textContent=number(best);
    $("melons").textContent=number(melons);
  }
  function preview() {
    const c=prepare($("next"));
    draw(c,round.next,64,69,30+round.next*3.2,-0.12);
    $("nextName").textContent=name(round.next);
  }
  function toolbar() {
    for (const [id,label,icon] of [["help","help","question"],["reset","reset","resetIcon"],
      ["audio",muted?"sound":"mute",muted?"muted":"speaker"],
      ["pause",mode==="paused"?"resume":"pause",mode==="paused"?"playIcon":"pauseIcon"]]) {
      $(id).title=tr(label);
      $(id).setAttribute("aria-label",tr(label));
      $(id).querySelector("use").setAttribute("href","#"+icon);
    }
    $("audio").setAttribute("aria-pressed",String(muted));
  }
  function translate() {
    document.documentElement.lang=zh?"zh-CN":"en";
    $("logo").innerHTML=zh?"果园<em>小站</em>":"Orchard <em>Drop</em>";
    document.title=zh?"果园小站 · 合成大西瓜":"Orchard Drop";
    $("lang").querySelector("span").textContent=zh?"English":"简体中文";
    canvas.setAttribute("aria-label",tr("game"));
    document.querySelectorAll("[data-i]").forEach(el=>el.textContent=tr(el.dataset.i));
    Array.from($("choices").children).forEach((b,i)=>{
      b.title=(i+1)+" · "+name(i+1); b.setAttribute("aria-label",b.title);
    });
    toolbar(); preview(); score(); select(selected);
  }
  function release() {
    held.clear();
    if (pointer!==null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    pointer=null;
  }
  function setMode(next) {
    release();
    mode=next; last=0; accumulator=0;
    toolbar();
    if (next==="playing") {
      dialog.close(); canvas.focus({preventScroll:true});
      return;
    }
    const [title,body,button,icon] = {
      paused:["paused","pausedText","resume",7],
      reset:["newGame","confirm","reset",4],
      help:["help",null,"ok",2],
      gameover:["gameover",null,"again",11]
    }[mode];
    const pic = document.createElement("canvas");
    pic.width=180; pic.height=170;
    draw(prepare(pic),icon,45,47,36,0,next==="gameover"?"worry":"smile");
    $("dialogIcon").replaceChildren(pic);
    $("dialogTitle").textContent=tr(title);
    $("message").textContent=body ? tr(body) : "";
    if (next==="help") {
      for (let i=1;i<=4;i++) {
        const row=document.createElement("p");
        row.textContent=tr("rule"+i); $("message").append(row);
      }
    } else if (next==="gameover") {
      $("message").textContent=tr("score")+" "+number(round.score)+"  ·  "+tr("best")+" "+number(best);
    }
    $("cancel").hidden=next!=="reset";
    $("cancel").textContent=tr("cancel"); $("confirm").textContent=tr(button);
    dialog.showModal();
  }
  function confirm() {
    if (mode==="reset" || mode==="gameover") {
      round=Orchard.start(); Board.clear(); score(); preview(); $("toast").textContent="";
    }
    setMode("playing");
  }
  $("lang").onclick=()=>{ zh=!zh; translate(); save(); };
  $("audio").onclick=()=>{ muted=!muted; OrchardAudio.silence(muted); toolbar(); save(); };
  $("reset").onclick=()=>setMode("reset");
  $("pause").onclick=()=>setMode("paused");
  $("help").onclick=()=>setMode("help");
  $("confirm").onclick=confirm;
  $("cancel").onclick=()=>setMode("playing");
  document.addEventListener("click",e=>{
    // Mouse/touch controls should not consume the next Space as a second click.
    if (e.detail && e.target.closest("button") && mode==="playing") canvas.focus({preventScroll:true});
  });
  dialog.addEventListener("cancel",e=>{
    e.preventDefault();
    if (mode!=="gameover") setMode("playing");
  });

  let toastTimer;
  function drop() {
    OrchardAudio.unlock();
    if (Orchard.drop(round)) { preview(); $("toast").textContent=""; }
    else if (!round.cooldown) {
      $("toast").textContent=tr("blocked");
      clearTimeout(toastTimer);
      toastTimer=setTimeout(()=>{ $("toast").textContent=""; },1100);
    }
  }
  function point(e) {
    const box=canvas.getBoundingClientRect();
    Orchard.aim(round,(e.clientX-box.left)*WIDTH/box.width);
  }
  canvas.addEventListener("pointerdown",e=>{
    if (mode!=="playing" || e.button!==0 || pointer!==null || !e.isPrimary) return;
    e.preventDefault(); canvas.focus({preventScroll:true}); OrchardAudio.unlock();
    pointer=e.pointerId; canvas.setPointerCapture(pointer); point(e);
  });
  canvas.addEventListener("pointermove",e=>{
    if (mode==="playing" && (pointer===e.pointerId || (pointer===null && e.pointerType==="mouse"))) point(e);
  });
  canvas.addEventListener("pointerup",e=>{
    if (pointer!==e.pointerId || mode!=="playing") return;
    point(e); release(); drop();
  });
  canvas.addEventListener("lostpointercapture",e=>{ if (pointer===e.pointerId) pointer=null; });
  canvas.addEventListener("pointercancel",release);
  window.addEventListener("keydown",e=>{
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code==="KeyP" && !e.repeat && (mode==="playing" || mode==="paused")) {
      setMode(mode==="paused"?"playing":"paused"); return;
    }
    if (mode!=="playing" || !["ArrowLeft","ArrowRight","KeyA","KeyD","Space"].includes(e.code)) return;
    if (e.code==="Space" && e.target.tagName==="BUTTON" && e.target.matches(":focus-visible")) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code==="Space") drop();
    else {
      held.add(e.code);
      Orchard.aim(round,round.aim+((e.code==="KeyA" || e.code==="ArrowLeft")?-7:7));
    }
  });
  window.addEventListener("keyup",e=>held.delete(e.code));
  window.addEventListener("blur",release);
  document.addEventListener("visibilitychange",()=>{
    if (document.hidden && mode==="playing") setMode("paused");
  });

  function step() {
    const dir=Number(held.has("KeyD") || held.has("ArrowRight"))-Number(held.has("KeyA") || held.has("ArrowLeft"));
    if (dir) Orchard.aim(round,round.aim+dir*345*STEP);
    const before=round.warning;
    Orchard.step(round);
    if (round.warning && (!before || Math.floor(before*2)!==Math.floor(round.warning*2))) OrchardAudio.tick();
    for (const e of round.events) {
      OrchardAudio.event(e);
      if (e.kind!=="merge") continue;
      Board.burst(e,round.time);
      best=Math.max(round.score,best);
      if (e.tier===11) melons++;
      score(); save();
    }
  }
  function frame(now) {
    if (mode==="playing") {
      accumulator+=last?Math.min(FRAME_CAP,(now-last)/1000):0;
      last=now;
      while (accumulator>=STEP && !round.over) { step(); accumulator-=STEP; }
      Board.render(round,zh);
      if (round.over) setMode("gameover");
    }
    requestAnimationFrame(frame);
  }
  if (muted) OrchardAudio.silence(true);
  Scenery.init();
  draw(prepare($("tiny")),11,22,24,20,-0.25);
  drawWheel(); translate(); Board.render(round,zh); requestAnimationFrame(frame);
})();
