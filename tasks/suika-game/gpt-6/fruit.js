// Artwork uses a 100-unit disk. Cache each painted expression at display resolution.
const OrchardArt = (() => {
  "use strict";
  const TAU = Math.PI * 2;
  const ink = "#502b25";
  const colors = [
    null,
    ["#ff95a5","#ff385d","#d91444","#9b2742"],
    ["#ffac92","#ff595f","#ec2d42","#ba333a"],
    ["#ecbdff","#b679ed","#8550ce","#623892"],
    ["#ffdf69","#ffac26","#f37d16","#c86221"],
    ["#ffba64","#ff8238","#ee4c20","#c34918"],
    ["#ff9c85","#ff4b43","#e12232","#ac2723"],
    ["#eff879","#bfdf47","#88bd33","#598b2d"],
    ["#fff68a","#ffdb42","#ffa623","#c97e21"],
    ["#e1ad7c","#b07048","#874b32","#6d3e29"],
    ["#fff2a2","#cae67b","#85be55","#589447"],
    ["#b7ec73","#76cc5e","#409944","#236a3b"]
  ];
  function paint(c, p, fill, stroke, w = 2) {
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.lineWidth = w; c.strokeStyle = stroke; c.stroke(p); }
    return p;
  }
  function path(c, d, ...args) { return paint(c, new Path2D(d), ...args); }
  function oval(c,x,y,rx,ry,color,angle = 0,edge = null,w = 2) {
    const p = new Path2D();
    p.ellipse(x,y,rx,ry,angle,0,TAU);
    return paint(c,p,color,edge,w);
  }
  function leaf(c, x, y, angle, size = 1) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.scale(size,size);
    path(c,"M0 0 Q5 -20 32 -15 Q24 8 0 0Z","#7fc74a","#457830",2.8);
    path(c,"M2 -1 Q11 -9 24 -12 Q13 0 2 -1","#a9df5a");
    path(c,"M0 0 Q9 -7 19 -9",null,"#508536",1.9);
    c.restore();
  }
  function crown(c,t) {
    if (t === 8) {
      for (const a of [-1.12,1.12,-0.6,0.6,0]) {
        c.save(); c.translate(0,-37); c.rotate(a);
        path(c,"M0 3 Q-15 -8 -3 -34 Q12 -15 0 3Z",a ? "#6ec345" : "#9bdc49","#467e2f",2.4);
        path(c,"M0 1 L-2 -18",null,"#5b9c36",2);
        c.restore();
      }
    } else if (t === 2 || t === 5) {
      c.save(); c.translate(0,-40); c.scale(t === 5 ? 1.15 : 1,1);
      path(c,"M-2 -2 Q-19 -16 -31 -6 L-18 -1 L-29 9 Q-13 11 -6 5 L0 17 L8 5 Q21 10 28 6 L17 -2 L29 -8 Q13 -14 4 -5 L3 -13 L-3 -13 Z","#77bf3a","#487c2e",2.6);
      path(c,"M-14 -4 L0 0 L14 -5 M0 -2 L0 7",null,"#b4dd53",3);
      c.restore();
    } else if (t !== 9) {
      const stem = t === 1 ? "M0 -41 Q-2 -69 24 -80" :
        t === 11 ? "M0 -47 Q-6 -65 10 -60 C19 -58 13 -51 9 -55" :
        "M-1 -40 Q-6 -52 3 -61";
      path(c,stem,null,"#693e25",t === 11 ? 4 : 6);
      path(c,stem,null,"#a56932",2);
      if (t !== 11) leaf(c, t === 1 ? 9 : 0, t === 1 ? -67 : -48,
        t === 1 ? 0.75 : (t === 4 ? 0.25 : 0), t === 1 ? 1.15 : 1);
    }
  }

  function texture(c,t) {
    if (t === 2) {
      for (let y=-30; y<=40; y+=17) {
        for (let x=-40+(y%2 ? 9 : 0); x<50; x+=18) {
          if (Math.abs(x)<32 && Math.abs(y-6)<20) continue;
          oval(c,x,y,2.4,3.7,"#ffdf89",x/80,"#e84531",0.9);
        }
      }
    } else if (t === 3) {
      for (const [x,y] of [[-22,-21],[12,-24],[34,-5],[-34,5],[-19,29],[18,28],[0,4]]) {
        const g = c.createRadialGradient(x-7,y-9,1,x,y,25);
        g.addColorStop(0,"#daa5ff"); g.addColorStop(1,"#9351dc");
        oval(c,x,y,22,22,g,0,"#8747ca",1.7);
        if (y<0) oval(c,x-7,y-11,5,3,"#ffeaffaa",-0.45);
      }
    } else if (t === 4 || t === 7) {
      for (let i=0;i<66;i++) {
        const a = i*2.4, r = Math.sqrt(i)*5.85;
        if (r>28) oval(c,Math.cos(a)*r,Math.sin(a)*r,1,1,t===4?"#de731c88":"#699a3288");
      }
    } else if (t === 5) {
      path(c,"M-1 -45 Q-51 3 -15 49 M5 -45 Q54 5 18 49",null,"#ce431a48",3);
    } else if (t === 8) {
      for (let y=-45;y<=60;y+=17) {
        for (let x=-60+(y%2 ? 15 : 0);x<=60;x+=30) {
          path(c,`M${x-15} ${y} q15 10 15 17 q0 -8 15 -17`,null,"#ef961c9c",2.1);
          oval(c,x,y+6,1.6,2.8,"#e6871caa");
        }
      }
    } else if (t === 9) {
      for (let i=-47;i<50;i+=6) {
        path(c,`M${i/2} -45 Q${i*1.8} -6 ${i/2} 48`,null,"#72392355",1.5);
      }
      for (const [x,y] of [[0,-33],[-10,-25],[9,-23]]) oval(c,x,y,4.2,5.3,"#6a3a23",0,"#d69160",1);
    } else if (t === 10) {
      for (let i=-72;i<80;i+=16) {
        path(c,`M${i} -60 q-8 24 16 44 t16 28 t22 40 M${i} -60 q10 26 -5 42 t-20 37 t-7 32`,null,"#faffc8ae",1.65);
      }
    } else if (t === 11) {
      for (const f of [-1,-0.61,0,0.61,1]) {
        const p = new Path2D();
        for (let i=0;i<=100;i++) {
          const y = i-50;
          const w = Math.sqrt(Math.max(0,2500-y*y));
          p.lineTo(w*f*0.86+Math.sin(i*0.54)*1.2-w*0.09,y);
        }
        for (let i=100;i>=0;i--) {
          const y = i-50;
          const w = Math.sqrt(Math.max(0,2500-y*y));
          p.lineTo(w*f*0.86+Math.sin(i*0.54+1.6)*1.4+w*0.09,y);
        }
        paint(c,p,"#217644bd");
      }
    }
  }

  function face(c, mood, t) {
    c.save();
    const worried = mood === "worry", falling = mood === "fall";
    const dark = t === 9 || t === 11 ? "#301e1d" : ink;
    c.translate(0,5);
    if (t <= 3) c.scale(1.1,1.1);
    if (t === 9 || t === 11 || t === 3) {
      const g = c.createRadialGradient(0,3,1,0,3,39);
      g.addColorStop(0,t === 9 ? "#ffc187bb" : "#ffeab453"); g.addColorStop(1,"#fff0da00");
      oval(c,0,3,39,29,g);
    }
    for (const sign of [-1,1]) {
      const x = 17*sign;
      oval(c,x*1.53,7,7.6,4.6,t === 1 || t === 6 ? "#ffafb2" : "#ff8786e6",sign*0.1);
      if (mood === "blink") {
        path(c,`M${x-5} 0 q5 -5 10 0`,null,dark,3.2);
      } else {
        oval(c,x,-2,falling ? 6 : 4.4,falling ? 8 : 6,dark);
        oval(c,x-1.25,-4,1.55,1.9,"white");
        if (falling) oval(c,x+2,1,1.25,1.25,"white");
      }
      if (worried) path(c,`M${x} -12 l${sign*6} 3`,null,dark,2.6);
    }
    if (falling) oval(c,0,7,4.3,5.4,dark);
    else if (worried) {
      path(c,"M-6 10 Q0 2 6 10",null,dark,3.3);
      path(c,"M33 -27 C30 -20 23 -15 28 -10 C38 -4 42 -15 33 -27Z","#a9edff","#448db9",1.6);
    } else if ([2,4,8,11].includes(t)) {
      path(c,"M-7 4 Q0 6 7 4 C6 16 -6 16 -7 4Z",dark,dark,2.4);
      path(c,"M-4 10 Q0 6 4 10 Q0 14 -4 10","#ff9386");
    } else path(c,"M-6 4 C-5 12 5 12 6 4",null,dark,3.25);
    c.restore();
  }

  function fruit(c,t,mood) {
    c.lineCap = c.lineJoin = "round";
    const [light,mid,shade,outline] = colors[t];
    const g = c.createRadialGradient(-18,-25,2,0,0,52);
    g.addColorStop(0,light); g.addColorStop(0.69,mid); g.addColorStop(1,shade);
    const shapes = {
      2:"M0 -44 C33 -53 57 -28 45 4 Q30 49 0 49 Q-29 49 -45 4 C-57 -28 -33 -53 0 -44Z",
      6:"M0 -42 C38 -56 57 -19 45 14 C37 44 22 54 0 46 C-22 54 -37 44 -45 14 C-57 -19 -38 -56 0 -42Z",
      7:"M0 -50 C27 -50 28 -28 41 -12 C65 23 35 49 0 49 C-35 49 -65 23 -41 -12 C-28 -28 -27 -50 0 -50Z"
    };
    const body = shapes[t] ? path(c,shapes[t],g) : oval(c,0,0,48.5,48.5,g);
    c.save();
    c.clip(body);
    texture(c,t);
    path(c,"M-41 20 Q0 67 42 19 Q4 82 -41 20","#79271721");
    path(c,"M-36 -25 Q-25 -42 -8 -40",null,"#ffffff32",7);
    oval(c,-26,t===7 ? -18 : -27,10,5.5,"#ffffffa3",-0.68);
    oval(c,-36,t===7 ? -6 : -15,3.2,3.2,"#ffffff8c");
    c.restore();
    paint(c,body,null,outline,3);
    crown(c,t);
    face(c,mood,t);
  }

  const cache = new Map();
  function draw(c,t,x,y,r,rotation = 0,mood = "smile") {
    const key = t + mood;
    if (!cache.has(key)) {
      const sprite = document.createElement("canvas");
      sprite.width = 252; sprite.height = 308;
      const ctx = sprite.getContext("2d");
      ctx.translate(126,192); ctx.scale(2.25,2.25);
      fruit(ctx,t,mood);
      cache.set(key,sprite);
    }
    c.save();
    c.translate(x,y); c.rotate(rotation);
    const scale = r / 112.5;
    c.drawImage(cache.get(key),-126*scale,-192*scale,252*scale,308*scale);
    c.restore();
  }
  function slice(c) {
    c.save(); c.translate(54,47); c.rotate(-0.26);
    c.lineJoin = c.lineCap = "round";
    path(c,"M-48 -13 A48 48 0 0 0 48 -13Z","#66be62","#4f742b",4);
    path(c,"M-42 -12 A42 39 0 0 0 42 -12Z","#ffefbe");
    path(c,"M-38 -12 A38 34 0 0 0 38 -12Z","#ff6557","#a93d2a",1.5);
    for (const x of [-28,-18,0,18,28]) oval(c,x,-6,1.6,2.7,ink,-x/65);
    c.scale(0.65,0.65); c.translate(0,3);
    face(c,"smile",11);
    leaf(c,21,-14,-0.32,0.9); leaf(c,22,-15,-1.45,0.7);
    c.restore();
  }
  return { draw, colors, slice, path, oval, leaf };
})();
