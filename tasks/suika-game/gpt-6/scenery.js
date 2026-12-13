// A painted orchard behind the stand. Repaint only when the viewport changes.
const Scenery = (() => {
  "use strict";
  const { oval, path, leaf, slice } = OrchardArt;
  const tau = Math.PI * 2;
  function prepare(canvas, scale = 2) {
    const c = canvas.getContext("2d");
    c.setTransform(scale,0,0,scale,0,0);
    c.clearRect(0,0,canvas.width / scale,canvas.height / scale);
    c.lineCap = c.lineJoin = "round";
    return c;
  }
  function awning(canvas) {
    const c = prepare(canvas);
    for (let i=0;i<11;i++) {
      const x = 5 + i*44, a = 25 + i*40.36;
      const light = i%2;
      const g = c.createLinearGradient(0,2,0,63);
      g.addColorStop(0,light ? "#fff5c8" : "#ffb37c");
      g.addColorStop(0.53,light ? "#fffdf0" : "#ff7857");
      g.addColorStop(0.54,light ? "#ffecb2" : "#e95736");
      g.addColorStop(1,light ? "#ffe7aa" : "#ff7757");
      const p = new Path2D(`M${x} 39 L${a} 6 h41 L${x+44} 39 v2 a22 21 0 0 1 -44 0Z`);
      c.fillStyle = g; c.fill(p);
      path(c,`M${x} 39 v2 a22 21 0 0 0 44 0 v-2`,null,"#9e512a",3.3);
      path(c,`M${x+5} 40 q0 8 6 12`,null,"#ffffff75",3);
    }
    path(c,"M5 40 L22 9 Q25 4 34 4 H460 Q468 4 472 9 L489 40",null,"#97552c",3.5);
    path(c,"M29 9 H465",null,"#fff9cc7d",4);
    path(c,"M6 38 H488",null,"#b8673152",2);
  }
  function flower(c,x,y,r) {
    c.save(); c.translate(x,y);
    for (let i=0;i<5;i++) {
      c.rotate(tau/5);
      oval(c,0,-r*0.67,r*0.44,r*0.61,"#fffef0");
    }
    oval(c,0,0,r*0.45,r*0.45,"#ffbf42");
    c.restore();
  }
  function shrub(c,x,y,r,tone) {
    const colors = [["#d1de8c","#e4e99b"],["#bdd873","#d4e988"],["#93c569","#b1da74"],["#75b968","#97ce73"]][tone];
    for (const [u,v,size] of [[-0.72,0.27,0.7],[0,-0.07,0.77],[0.68,0.18,0.6],[0.3,0.5,0.7]]) {
      oval(c,x+r*u,y+r*v,r*size,r*size,colors[0]);
    }
    for (let i=0;i<8;i++) {
      const a = i*3.72, d = r*(0.38+0.4*Math.sin(i));
      oval(c,x+Math.cos(a)*d,y-0.11*r+Math.sin(a)*d*0.56,r*0.052,r*0.105,colors[1],a);
    }
  }
  function tree(c,x,y,r) {
    path(c,`M${x} ${y} l${-r*0.06} ${-r*1.5} m0 ${r*0.9} l${r*0.56} ${-r*0.54}`,null,"#b99b52",r*0.19);
    shrub(c,x,y-r*1.72,r,1);
    for (const [dx,dy] of [[-0.7,0.14],[-0.12,-0.36],[0.5,0.28],[0.85,-0.1],[-0.21,0.46]]) {
      oval(c,x+dx*r,y+(dy-1.72)*r,r*0.125,r*0.125,"#ffb74c");
      oval(c,x+(dx-0.03)*r,y+(dy-1.76)*r,r*0.04,r*0.036,"#ffe090");
    }
  }
  function bough(c) {
    path(c,"M-20 215 Q-2 73 184 -24",null,"#af8741",14);
    for (const [x,y,a,s] of [[-10,171,0,2],[12,133,0.45,1.8],[45,87,0.76,2.2],
      [79,55,0.28,2.4],[112,28,1.4,1.6],[154,1,0.6,2.4],[48,84,-1.52,2.4],
      [91,42,-1.88,2.1],[8,144,1.65,2]]) {
      c.save(); c.translate(x,y); c.rotate(a); c.scale(s,s);
      path(c,"M0 0 Q5 -20 32 -15 Q24 8 0 0Z",x%2 ? "#accf65" : "#91c665");
      path(c,"M1 0 Q12 -9 26 -12 Q15 0 1 0","#cce280");
      c.restore();
    }
    flower(c,33,104,14); flower(c,152,14,11);
  }
  function backdrop(canvas) {
    const scale = Math.min(2,window.devicePixelRatio || 1);
    canvas.width = innerWidth * scale; canvas.height = innerHeight * scale;
    const unit = Math.max(innerHeight/880,innerWidth/2100);
    const c = prepare(canvas,scale * unit);
    const w = innerWidth / unit, h = innerHeight / unit;
    const sky = c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,"#ffe6a7"); sky.addColorStop(0.47,"#fff3d5"); sky.addColorStop(1,"#ffd88e");
    c.fillStyle = sky; c.fillRect(0,0,w+2,h+2);
    const glow = c.createRadialGradient(w*0.5,290,30,w*0.5,290,630);
    glow.addColorStop(0,"#fffcec"); glow.addColorStop(1,"#fffeed00");
    c.fillStyle = glow; c.fillRect(0,0,w,h);
    for (const [x,y,s] of [[w*0.12,203,0.8],[w*0.86,155,0.65],[w*0.99,350,1.12],[w*0.02,390,1.2],[w*0.36,124,0.49]]) {
      c.save(); c.translate(x,y); c.scale(s,s);
      path(c,"M-133 0 Q-135 -25 -94 -26 Q-93 -59 -54 -53 C-30 -121 59 -83 57 -38 Q98 -47 100 -16 Q135 -19 138 0Z","#fffdf0af");
      c.restore();
    }
    for (const x of [w*0.17,w*0.82]) {
      path(c,`M${x} 249 q9 -5 16 4 q5 -12 15 -11 m12 -18 q6 -3 11 3 q3 -8 11 -8`,null,"#dba6599c",3);
    }
    oval(c,w*0.14,h+86,w*0.56,h*0.47,"#e7e296");
    oval(c,w*0.93,h+52,w*0.52,h*0.44,"#dfe68c");
    for (const side of [0,1]) {
      c.save();
      if (side) { c.translate(w,0); c.scale(-1,1); }
      for (let i=0;i<7;i++) shrub(c,i*100,h-158+Math.sin(i)*17,70,0);
      tree(c,35,h-96,side ? 124 : 108);
      tree(c,212,h-82,side ? 61 : 48);
      c.restore();
    }
    oval(c,w*0.45,h+165,w*0.9,320,"#c2db79");
    for (let i=0;i<w;i+=46) oval(c,i,h-23-(i*7%101),9,3,"#e7ed99");
    for (const side of [0,1]) {
      c.save();
      if (side) { c.translate(w,0); c.scale(-1,1); }
      for (let i=4;i>=0;i--) shrub(c,i*87,h-104+i*37,109-i*7,i%2 ? 2 : 3);
      for (const [x,y,r] of [[29,105,13],[71,52,20],[106,79,9],[168,32,15],[209,51,8],[294,14,13]]) flower(c,x,h-y,r);
      if (w>800) {
        const k=Math.max(0.27,Math.min(1,(w-1060)/540));
        c.scale(k,k); bough(c);
      }
      c.restore();
    }
  }
  function init() {
    const el = id => document.getElementById(id);
    slice(prepare(el("brand")));
    awning(el("awning"));
    backdrop(el("landscape"));
    window.addEventListener("resize",()=>backdrop(el("landscape")));
  }
  return { init, prepare };
})();
