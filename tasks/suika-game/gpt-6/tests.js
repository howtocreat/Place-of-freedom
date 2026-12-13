// Run in Node with "node tests.js", or open tests.html without a server.
((R,P,W) => {
  "use strict";
  const cases = [];
  const test = (zh,en,run)=>cases.push({zh,en,run});
  const { circle, advance } = P;
  const { WIDTH,HEIGHT,LINE,STEP,GRACE,RADII } = R;
  const fixed = ()=>0.44;
  function check(ok,msg="Assertion failed") { if (!ok) throw new Error(msg); }
  function near(actual,expected,eps=1e-6) {
    check(Math.abs(actual-expected)<=eps,actual+" ≠ "+expected);
  }
  function finite(b) {
    for (const k of ["x","y","vx","vy","angle","spin"]) check(Number.isFinite(b[k]),k);
  }
  function inside(b) {
    finite(b);
    check(b.x>=b.r && b.x<=WIDTH-b.r && b.y<=HEIGHT-b.r,"Wall penetration");
  }
  function world(...bodies) {
    const s=W.create(fixed);
    s.bodies=bodies;
    return s;
  }
  function run(s,n) { for(let i=0;i<n;i++) W.step(s); }
  function pair(tier) {
    const r=RADII[tier];
    return world(circle(tier,220-r,300),circle(tier,220+r,300));
  }
  function tower() {
    let y=HEIGHT;
    return world(...[11,9,10].map(t=>{
      const b=circle(t,220,y-RADII[t]); y-=2*b.r;
      b.landed=true;
      return b;
    }));
  }
  test("重力加速，落地回弹后静止","Gravity, rebound and rest",()=>{
    const b=circle(4,125,50), s=world(b);
    run(s,12); check(b.y>50 && b.vy>100);
    let rebounded=false;
    for(let i=0;i<490;i++) {
      W.step(s); inside(b); if(b.vy<0) rebounded=true;
    }
    check(b.landed && rebounded); near(b.y,HEIGHT-b.r); near(b.vy,0);
  });
  test("高速撞击两侧和底板，圆心不越界","High-speed impact on both walls and floor",()=>{
    for (const sign of [-1,1]) {
      const b=circle(1,sign<0?17:423,580,sign*9000,9000);
      for(let i=0;i<160;i++){ advance([b]); inside(b); }
    }
  });
  test("重叠及完全同心的两球分离，数值有限","Overlapping and coincident circles separate",()=>{
    for(const dx of [0,14]){
      const a=circle(2,200,200),b=circle(5,200+dx,200);
      advance([a,b]); finite(a); finite(b);
      near(Math.hypot(a.x-b.x,a.y-b.y),a.r+b.r);
    }
  });
  test("等质量正碰，动量守恒且回弹衰减","Head-on impulse conserves momentum and loses energy",()=>{
    const a=circle(3,180,210,160),b=circle(3,236,210,-160);
    advance([a,b]); near(a.vx+b.vx,0); check(a.vx<0 && b.vx>0 && b.vx<160);
  });
  test("底板摩擦使水果滚动，表面速度匹配","Floor friction generates rolling spin",()=>{
    const b=circle(3,125,572,180);
    for(let i=0;i<42;i++) advance([b]);
    check(b.spin>0 && b.angle>0.1 && b.vx<180);
    near(b.vx,b.spin*b.r,0.1);
  });
  test("异级接触只碰撞，不合成","Unequal tiers never merge",()=>{
    const s=world(circle(1,110,200),circle(2,148,200)); W.step(s);
    check(s.bodies.length===2 && s.score===0 && !s.events.length);
  });
  test("逐级验证 1 至 10 级配对、得分及西瓜计数","All ten upgrades, scores and melon counts",()=>{
    const base=[0,3,6,10,15,21,30,45,70,110,200];
    for(let t=1;t<=10;t++) {
      const s=pair(t); W.step(s);
      check(s.bodies.length===1 && s.bodies[0].tier===t+1);
      near(s.score,base[t]); near(s.melons,Number(t===10));
      near(s.bodies[0].x,220); near(s.bodies[0].y,300+1340*STEP*STEP);
    }
  });
  test("新果继承移动，冲量推开邻果","New fruit inherits motion and nudges neighbors",()=>{
    const s=pair(3);
    s.bodies.forEach(b=>b.vx=95);
    const other=circle(1,220,238);
    s.bodies.push(other); W.step(s);
    near(s.bodies.find(b=>b.tier===4).vx,95*0.998);
    check(other.vy<0);
  });
  test("三枚同级同帧接触，只合一对","Three simultaneous contacts consume only one pair",()=>{
    const s=world(circle(1,200,200),circle(1,232,200),circle(1,216,227)); W.step(s);
    near(s.score,3); near(s.events.length,1);
    check(s.bodies.map(b=>b.tier).sort().join()==="1,2");
  });
  test("两组独立合成可同帧发生，新果下一步再连锁","Disjoint pairs resolve together, newborns wait one tick",()=>{
    const s=world(circle(1,184,205),circle(1,216,205),circle(1,184,239),circle(1,216,239));
    W.step(s); check(s.bodies.length===2 && s.bodies.every(b=>b.tier===2));
    near(s.score,9); W.step(s);
    near(s.bodies.length,1); near(s.bodies[0].tier,3); near(s.combo,3); near(s.score,27);
  });
  test("双瓜烟花消融，不生成第 12 级实体","Twin watermelons burst without a tier 12 body",()=>{
    const s=pair(11); W.step(s);
    near(s.bodies.length,0); near(s.score,2000); near(s.melons,0);
    check(s.events.some(e=>e.kind==="merge" && e.tier===12));
  });
  test("连击倍数封顶 5 倍，超出 1.3 秒重置","Combo caps at ×5 and resets after 1.3 seconds",()=>{
    const s=world();
    for(let i=1;i<=8;i++){s.time+=1; near(R.award(s,2).points,3*Math.min(i,5));}
    s.time+=1.31; near(R.award(s,2).points,3); near(s.combo,1);
  });
  test("一万次取样和极值，投放只含 1 至 5 级","10,000 draws and endpoints stay within tiers 1–5",()=>{
    const seen=new Set();
    for(let i=0;i<10000;i++) seen.add(R.draw(()=>i/10000));
    check([...seen].join()==="1,2,3,4,5"); near(R.draw(()=>1),5);
  });
  test("预览晋位、瞄准夹紧和 450 毫秒冷却","Queue advance, clamped aim and 450 ms cooldown",()=>{
    const s=world(); s.next=5; W.aim(s,-99); near(s.aim,28);
    check(W.drop(s)); near(s.current,5); near(s.aim,40);
    check(!W.drop(s)); run(s,53); check(!W.drop(s));
    W.step(s); check(W.drop(s)); near(s.bodies.length,2);
  });
  test("投放点被堵时拒绝重叠，移动后可投","Blocked spawn can be moved to a clear lane",()=>{
    const s=world(circle(6,220,72)); check(!W.drop(s)); W.aim(s,340); check(W.drop(s));
  });
  test("新投的水果经过红线不计时","Fresh fruit crosses the line without starting the timer",()=>{
    const s=world(); W.drop(s);
    let crossed=false;
    for(let i=0;i<60;i++) {
      W.step(s); near(s.warning,0);
      if (s.bodies[0].y-s.bodies[0].r>LINE) crossed=true;
    }
    check(crossed && !s.over);
  });
  test("稳定果堆连续越线，第 336 步才结束","A supported pile gets exactly 336 steps of grace",()=>{
    const s=tower(); run(s,335);
    check(!s.over); near(s.warning,GRACE-STEP);
    W.step(s); check(s.over && !W.drop(s));
    const time=s.time; W.step(s); near(s.time,time);
  });
  test("落回线内立刻清零，再越线重新计时","Rolling below the line restores full grace",()=>{
    const s=tower(); run(s,246); check(s.warning>2);
    const top=s.bodies.pop(); W.step(s); near(s.warning,0);
    s.bodies.push(top); W.step(s); near(s.warning,STEP); check(!s.over);
  });
  test("回弹果越线计时，回落到刚好触线即清零","Rebound counts until the top edge returns to the line",()=>{
    const b=circle(1,100,LINE+15,0,-90); b.landed=true;
    const s=world(b); W.step(s); near(s.warning,STEP);
    b.y=LINE+b.r; R.checkLine(s,STEP); near(s.warning,0);
  });
  test("合成消除最后的越线水果可挽救本局","A last-tick burst can save the round",()=>{
    const s=pair(11);
    s.bodies.forEach(b=>{b.landed=true;b.y=158;});
    s.warning=GRACE-STEP; W.step(s); near(s.warning,0); check(!s.over);
  });
  test("开局果堆静置 10 秒不漂移，无免费得分","The opening pile stays still for ten seconds",()=>{
    const s=W.start(fixed), coords=()=>s.bodies.map(b=>[b.x,b.y,b.angle]).flat();
    const initial=coords(); run(s,1200);
    check(s.bodies.length===9 && s.score===0);
    coords().forEach((v,i)=>near(v,initial[i]));
  });
  test("固定种子堆叠至满筐，全程检查边界、数量与有限数值","Seeded full round validates bounds, count and finite state every tick",()=>{
    let seed=17;
    const rng=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296;
    const s=W.start(rng);
    let expected=s.bodies.length, drops=0;
    for(let i=0;!s.over && i<18000;i++) {
      if(i%61===0){ W.aim(s,WIDTH*rng()); if(W.drop(s)){ expected++; drops++; } }
      W.step(s);
      for(const e of s.events) if(e.kind==="merge") expected-=e.tier===12 ? 2 : 1;
      near(s.bodies.length,expected); s.bodies.forEach(inside);
    }
    check(s.over && drops>50 && s.score>0 && s.bodies.length>20);
    return drops+" drops · "+s.score+" pts · "+s.bodies.length+" fruits";
  });

  function suite() {
    return cases.map(({zh,en,run})=>{
      try { return {zh,en,pass:true,detail:run()}; }
      catch(e) { return {zh,en,pass:false,detail:e.message}; }
    });
  }
  if (typeof document==="undefined") {
    const rows=suite(), passed=rows.filter(r=>r.pass).length;
    for (const r of rows) console.log(r.pass?"PASS":"FAIL",r.en,r.detail||"");
    console.log(passed+"/"+rows.length);
    if(passed!==rows.length) process.exitCode=1;
    return;
  }
  const $=id=>document.getElementById(id);
  let zh=new URLSearchParams(location.search).get("lang")==="zh-CN", rows;
  function show() {
    document.documentElement.lang=zh?"zh-CN":"en";
    $("play").textContent=zh?"← 果园小站":"← Orchard Drop";
    $("play").href="index.html?lang="+document.documentElement.lang;
    $("title").textContent=zh?"物理与规则自测":"Physics & rules";
    $("language").textContent=zh?"English":"简体中文";
    $("rerun").textContent=zh?"重新测试":"Run again";
    $("results").replaceChildren();
    const passed=rows.filter(r=>r.pass).length;
    $("summary").textContent=passed+" / "+rows.length+(zh?" 通过":" passed");
    $("summary").className=passed===rows.length?"":"fail";
    rows.forEach(r=>{
      const li=document.createElement("li"), result=document.createElement("b");
      result.textContent=r.pass?"PASS":"FAIL"; if (!r.pass) li.className="fail";
      li.append(result,(zh?r.zh:r.en)+(r.detail?" · "+r.detail:"")); $("results").append(li);
    });
  }
  $("language").onclick=()=>{zh=!zh; show();};
  $("rerun").onclick=()=>{rows=suite(); show();};
  $("rerun").click();
})(...(typeof module !== "undefined" ?
  [require("./rules.js"),require("./physics.js"),require("./world.js")] :
  [OrchardRules,OrchardPhysics,Orchard]));
