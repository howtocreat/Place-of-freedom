const Board = (() => {
  "use strict";
  const { LINE, WIDTH, HEIGHT, START, RADII, GRACE, COOLDOWN, canDrop, clamp } = OrchardRules;
  const { draw, colors, oval, path } = OrchardArt;
  const c = Scenery.prepare(document.getElementById("game"));
  const tau = Math.PI*2;
  let effects = [];
  function burst(e, time) {
    const pieces = [];
    const big = e.tier >= 11;
    for (let i=0;i<(big ? 92 : 19);i++) {
      const angle = Math.random()*tau, speed = (75+Math.random()*210)*(big ? 1.7 : 1);
      const tint = big ? [1,4,7,3,8][i%5] : e.tier;
      pieces.push({ dx:Math.cos(angle)*speed, dy:Math.sin(angle)*speed-(big ? 310 : 120),
        size:2+Math.random()*4, color:colors[tint][i%2] });
    }
    effects.push({ ...e, time, pieces, big });
  }
  function label(str,x,y,size,color) {
    c.font = "900 "+size+"px 'Segoe UI Black','Microsoft YaHei',sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.strokeStyle = "#fffbe6"; c.lineWidth = 5; c.strokeText(str,x,y);
    c.fillStyle = color; c.fillText(str,x,y);
  }
  function fireworks(age) {
    const palette=["#ff5d55","#ffa922","#65b766","#a966df"];
    for (const [x,y,delay] of [[85,205,0],[340,162,0.18],[264,306,0.43],[127,358,0.55]]) {
      const t=(age-delay)/0.94;
      if (t<0 || t>1) continue;
      c.save();
      c.translate(x,y+68*t*t);
      c.globalAlpha=1-t*t;
      const r=83*(1-(1-t)**3);
      for(let i=0;i<20;i++) {
        c.rotate(tau/20);
        const d=i%2 ? r : r*0.68;
        const tint=palette[(i+x)%4];
        c.beginPath(); c.moveTo(0,d*(0.49+t*0.46)); c.lineTo(0,d);
        c.lineWidth=3.2*(1-t)+0.6; c.strokeStyle=tint; c.stroke();
        oval(c,0,d,2.5,2.5,"#fffbc2",0,tint,1.2);
      }
      c.restore();
    }
  }
  function feedback(s,zh) {
    effects = effects.filter(e=>s.time-e.time < (e.big ? 1.6 : 0.93));
    const labels = [];
    for (let i=effects.length-1;i>=0;i--) {
      const e=effects[i];
      const age = s.time-e.time, t = age/(e.big ? 1.6 : 0.93), r = RADII[e.tier] || 104;
      if (e.tier===12) fireworks(age);
      c.save();
      c.globalAlpha = Math.max(0,1-3*t);
      oval(c,e.x,e.y,r+age*90,r+age*90,null,0,"#fffde5",7);
      c.globalAlpha = Math.max(0,1-t*1.46);
      for (const p of e.pieces) {
        const x=e.x+p.dx*age, y=e.y+p.dy*age+375*age*age;
        oval(c,x,y,p.size,p.size*1.4,p.color,age*10);
      }
      c.globalAlpha = Math.min(1,(1-t)*4);
      const x=clamp(e.x,93,WIDTH-93), y=Math.max(67,e.y-r-14-65*t);
      // Keep the latest combo readable, without cancelling earlier splashes.
      if (e.hidden || labels.some(p=>Math.abs(p.x-x)<164 && Math.abs(p.y-y)<68)) {
        e.hidden=true;
        c.restore();
        continue;
      }
      labels.push({x,y});
      const combo = e.combo>1;
      if (combo || e.big) {
        const title = e.tier===12 ? (zh?"超级大西瓜！":"SUPER!") :
          e.tier===11 ? (zh?"大西瓜！":"MELON!") :
          (zh ? e.combo+" 连合！" : e.combo+" COMBO!");
        label(title,x,y-32,25+4*Math.sin(3*t),"#ed542f");
      }
      label("+"+e.points+(combo?"  (×"+e.multiplier+")":""),x,y,combo?22:26,"#b0551c");
      c.restore();
    }
  }
  function warningLine(s) {
    c.save();
    const danger = s.warning>0;
    const red = danger ? "#ed3430" : "#f47863";
    if (danger) {
      c.globalAlpha = 0.68+Math.sin(s.time*17)*0.3;
      const g = c.createLinearGradient(0,0,0,LINE);
      g.addColorStop(0,"#fe552900"); g.addColorStop(1,"#ff50363b");
      c.fillStyle=g; c.fillRect(0,0,WIDTH,LINE);
    }
    c.setLineDash([9,9]);
    path(c,`M5 ${LINE} H435`,null,red,danger ? 4 : 2.4);
    c.setLineDash([]);
    for (const side of [0,1]) {
      c.save(); c.translate(side*WIDTH,LINE); c.scale(side ? -1 : 1,1);
      path(c,"M0 -7 L11 0 L0 7Z",red);
      c.restore();
    }
    c.restore();
  }
  function countdown(s) {
    const x=s.aim<WIDTH/2 ? WIDTH-40 : 40;
    const remaining = Math.max(0,GRACE-s.warning);
    oval(c,x,51,30,30,"#fffcf3",0,"#ffb9a2",3);
    c.lineWidth=5; c.strokeStyle="#ea442d"; c.beginPath();
    c.arc(x,51,29,-tau/4,tau*(remaining/GRACE-0.25)); c.stroke();
    label(remaining.toFixed(1),x,51,21,"#d7351e");
  }
  function preview(s) {
    const x = s.aim, t = s.current, r = RADII[t];
    let y = HEIGHT-r;
    for (const b of s.bodies) {
      const d = Math.abs(b.x-x);
      if (d < r+b.r) y = Math.min(y,b.y-Math.sqrt((r+b.r)**2-d*d));
    }
    c.save();
    if (canDrop(s)) {
      c.setLineDash([5,9]);
      path(c,`M${x} ${START+r+6} V${Math.max(START+r+6,y)}`,null,"#b8753ac4",2.7);
      c.setLineDash([6,6]);
      oval(c,x,y,r-1,r-1,colors[t][1]+"20",0,colors[t][2]+"ba",2.2);
      c.setLineDash([]);
      if (y > START+r+35) path(c,`M${x-6} ${y-4} l6 6 l6 -6`,null,"#b9793e",2.8);
    } else {
      c.globalAlpha = 0.4;
      if (!s.cooldown) oval(c,x,START,r,r,null,0,"#ef4334",4);
    }
    draw(c,t,x,START+Math.sin(s.time*3)*1.6,r,0,!canDrop(s)&&!s.cooldown?"worry":"smile");
    if (s.cooldown) {
      c.globalAlpha=1; c.strokeStyle="#ea9d46"; c.lineWidth=3;
      c.beginPath(); c.arc(x,START,r+3,-tau/4,tau*(0.75-s.cooldown/COOLDOWN)); c.stroke();
    }
    c.restore();
  }
  function render(s,zh) {
    c.clearRect(0,0,WIDTH,HEIGHT);
    warningLine(s);
    if (!s.over) preview(s);
    for (const b of s.bodies) {
      const ground = HEIGHT-b.y-b.r;
      if (ground<16) oval(c,b.x,HEIGHT-1,b.r*0.82,6,"#9e581d21");
      oval(c,b.x,b.y+3,b.r*0.99,b.r*0.99,"#a359251e");
    }
    s.bodies.forEach((b,i)=>{
      const mood = b.landed && b.y-b.r<LINE+35 ? "worry" : b.vy>135 || !b.landed ? "fall" :
        (s.time+i*2.23)%5.3>5.16 ? "blink" : "smile";
      draw(c,b.tier,b.x,b.y,b.r,b.angle,mood);
    });
    feedback(s,zh);
    if (s.warning) countdown(s);
  }
  return { burst, render, clear:()=>{ effects=[]; } };
})();
