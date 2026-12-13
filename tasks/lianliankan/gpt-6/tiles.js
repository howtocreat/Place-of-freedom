// Each tile is a 64-unit drawing. SVG symbols let all copies share the same paths.
(function () {
  "use strict";
  const path = (d, fill, stroke = "none", w = 2.6) =>
    '<path d="' + d + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + w + '"/>';
  const line = (d, stroke, w) => path(d, "none", stroke, w);
  const oval = (x, y, rx, ry, fill, stroke = "none", w = 2.6) =>
    '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + w + '"/>';
  const dot = (x, y, r, fill, stroke) => oval(x,y,r,r,fill,stroke);
  const mirror = s => s + '<g transform="translate(64 0) scale(-1 1)">' + s + '</g>';
  const white = "#fffef8", dark = "#3b3037", green = "#256044", mint = "#64c349";
  const shine = d => line(d, "#fff", 3.6);
  const leaf = path("M30 16Q32 2 51 6Q45 20 30 16Z",mint,green);
  const stem = line("M32 19Q31 8 26 6","#71412d",4);
  const fruit = [
    ["Strawberry","草莓",
      path("M31 16C13 10 5 24 11 37Q19 54 31 59C40 61 60 34 54 23Q49 11 31 16Z","#f94351","#942637") +
      path("M12 34Q25 57 47 42Q32 67 18 46Z","#d82545") +
      path("M29 14Q19 8 12 14l9 6-5 6q10 0 15-6 4 7 14 8l-3-8 10-3q-5-7-15-4l3-7q-10 0-11 8Z",mint,green) +
      line("M18 32l1 2m11-5v2m13 3-1 2M26 40l1 2m8 5v2","#ffeb9a",3.6) + shine("M14 27l1-3")],
    ["Pear","青梨",stem + leaf +
      path("M23 18Q26 12 34 14C44 15 40 24 49 32C65 50 45 62 30 58C10 60 3 43 17 30Q21 26 23 18Z","#9dd839","#3f7427") +
      path("M12 41Q18 54 34 51T49 33Q63 54 33 57 12 59 12 41","#71bb31") +
      shine("M19 41q0-3 4-7m5-10 1-3") + dot(40,45,1.6,"#56932e")+dot(44,41,1.4,"#56932e")],
    ["Grapes","葡萄",line("M31 21Q38 6 24 4","#77502a",4) +
      path("M33 17Q37 1 56 10Q49 23 33 17Z",mint,green) +
      [[32,50],[23,39],[41,38],[16,26],[31,23],[48,26],[32,34]].map(([x,y],i) =>
        dot(x,y,9.8,i%2?"#864ad6":"#a464e8","#542684") + dot(x-3,y-3,2.6,"#e5c4ff")).join("")],
    ["Banana","香蕉",
      path("M6 40Q34 44 39 16l-2-7 7-3 5 9q16 18-3 34Q20 66 6 45Z","#ffca28","#955517") +
      path("M7 41Q41 48 43 16Q52 50 14 50Z","#ffeb62") +
      line("M12 48Q49 52 46 20","#c38518",2.4)+line("M8 42l2 5M39 9l4-2","#70452a",4)+
      shine("M20 45q9-1 14-5")],
    ["Orange","橙子", oval(32,36,24,23,"#ff9920","#a64c1a") +
      path("M10 38Q23 59 47 44L54 34Q54 54 34 57 16 58 10 38Z","#f6791b") +
      stem + leaf + shine("M16 32q1-6 7-8") +
      dot(42,44,1.8,"#cc5615")+dot(47,39,1.6,"#cc5615")+dot(37,48,1.3,"#cc5615")],
    ["Blueberries","蓝莓",
      path("M36 24Q33 3 13 7Q16 25 36 24M34 25Q54 22 53 6Q34 7 34 25",mint,green) +
      dot(23,35,17,"#4c93f7","#273d82") + shine("M12 33q0-4 4-7") +
      dot(41,40,17.5,"#416ce5","#273d82") +
      path("M41 31l4 5 6-1-4 5 2 6-7-3-5 4v-6l-5-4 7-1","#203c8d") + shine("M30 37q1-4 5-6")],
    ["Watermelon","西瓜",
      path("M6 34 45 7l14 41Q25 74 6 34Z","#55bf5a","#1c6b44") +
      path("M11 31 45 8l12 34Q29 61 11 31Z","#faffbd") +
      path("M14 29 45 8l10 30Q32 56 14 29Z","#ff535c","#b52e3f",2) +
      line("M25 32l2-1m8 7 1-3m10-2-1-2m-8-6 1-2","#62293b",3.5)+shine("M20 29l7-5")],
    ["Donut","甜甜圈",
      dot(32,34,25,"#e89547","#904725")+oval(32,30,25,22,"#ff88bc","#a63667") +
      path("M7 32q0 9 7 7l4 5q6 7 11 1l7 4q4 2 8-5l7-3 5-6Q45 56 25 51 9 47 7 32Z","#d94482") +
      oval(32,31,9,8,"#fff9e5","#a63667") + path("M24 33q8-8 16 0-2-13-14-6Z","#b46332") +
      line("M16 29l4 2m21 6 4 3m-21 2 3 2","#ffee57",3.5)+line("M41 17l-2 3m-7 20-1 3m14-15 4-2","#0dadd4",3.5)+shine("M17 20l5-3m8-3h2")],
    ["Pineapple","菠萝",
      path("M24 26 13 9q9 0 14 6l5-13 6 13q3-7 14-8L40 26",mint,green) +
      path("M13 42q0-22 19-22 19 0 19 22 0 18-19 18T13 42Z","#ffcf36","#955517") +
      line("M22 27l26 21M15 36l25 20M34 23l15 13M17 47l25-21m-17 30 25-20M15 36l15-13","#e6931b",2.8)+
      shine("M19 36q0-4 5-7")],
    ["Cherries","樱桃",
      line("M18 39Q36 23 38 8L45 43","#425f2a",3.8) +
      path("M38 10Q16-1 10 17 27 22 38 10Z",mint,green) +
      dot(19,40,14,"#ed2045","#8f1738")+dot(44,45,14,"#cb1648","#8f1738")+
      shine("M11 38q0-3 4-5m21 10q0-3 4-5")],
    ["Ice pop","冰棒",
      '<g transform="rotate(22 32 32)">' +
      path("M27 44v12q5 9 10 0V44","#f7bd77","#92572d")+
      path("M14 38V23a18 18 0 0 1 36 0v15q0 9-9 9H23q-9 0-9-9Z","#45c8ee","#236498") +
      path("M16 27h32v11q0 7-7 7H23q-7 0-7-7Z","#5175dd")+
      path("M16 24h32v9H16Z","#aaf4fe")+shine("M21 22q0-6 6-9")+"</g>"],
    ["Kiwi","猕猴桃",
      '<g transform="rotate(-31 32 32)">' + oval(32,33,23,27,"#ae6936","#633d27")+
      oval(32,30,22,24,"#a8dc48","#794c29")+ oval(32,30,9,13,"#fff8b2") +
      Array.from({length: 10}, (_,i) => '<g transform="rotate('+i*36+' 32 30)">'+dot(32,15,1.9,dark)+'</g>').join("")+"</g>"]
  ];

  const eye = mirror(dot(22,34,3.8,dark) + dot(21,33,1.2,white));
  const blush = mirror(oval(16,41,4,2.3,"#ff9292"));
  const smile = line("M27 42q5 7 10 0",dark,2.3);
  const snout = oval(32,43,11,8,"#fff1cf")+oval(32,40,4,2.8,dark)+line("M32 42v3m-4 0q4 3 4-1 0 4 4 1",dark,2);
  const head = (color, edge = dark) => oval(32,35,26,22,color,edge);
  const ears = (color, inside, edge = dark) => mirror(dot(14,18,10,color,edge)+dot(14,18,5.5,inside));
  const beak = path("M24 39 32 36l8 3-8 7Z","#ff922e","#a35723",2);
  const animals = [
    ["Fox","狐狸",mirror(path("M8 33 5 7l21 11","#ee6c28","#953b23")+path("M11 24 9 13l12 8","#62322a"))+
      path("M4 35Q13 13 32 14q18-1 28 21L32 58Z","#fa7c2e","#953b23") +
      path("M7 35q18-4 25 12 7-16 25-12L32 56Z","#fff0d7")+eye+oval(32,48,5,3.7,dark)],
    ["Frog","青蛙",head("#76d74b","#286432") +
      mirror(dot(18,19,12,"#76d74b","#286432")+dot(18,19,8,white)+dot(18,20,5,dark)+dot(17,18,1.6,white)) +
      blush+line("M21 40q11 12 22 0",dark)+mirror(dot(29,33,1.5,dark))],
    ["Bear","小熊",ears("#ae6e42","#f4b17f","#673821")+head("#bf8149","#673821")+eye+snout],
    ["Chick","小鸡",line("M31 16Q18 1 31 7l4 6 6-6","#e9a425",4)+head("#ffdc45","#b97914")+eye+blush+beak],
    ["Panda","熊猫",ears(dark,"#584757")+head(white)+mirror(oval(19,34,9,10,dark)+dot(21,32,2.3,white))+
      oval(32,41,3.8,2.7,dark)+line("M29 46q3 3 6 0",dark,2)],
    ["Penguin","企鹅",oval(32,33,25,27,"#3173bd","#183e76")+
      path("M12 39Q12 15 32 25Q51 14 52 39Q50 56 32 57 13 56 12 39",white)+eye+beak],
    ["Cat","小猫",path("M7 29 9 6l16 11q7-3 15 0L55 6l2 23q9 26-25 28Q0 56 7 29Z","#efac51","#804323") +
      mirror(path("M12 22v-9l8 6","#ff8575")+line("M4 39l10 1M3 46l11-2",dark,2.2))+
      line("M26 18v6m6-8v9m6-7v6","#b9642b",3)+eye+snout],
    ["Pig","小猪",ears("#f38dab","#d6577c","#a93e5f")+head("#ffa1bb","#ac4260")+eye +
      oval(32,44,11,7,"#f5678b","#a23b55",2)+mirror(oval(28,44,1.9,3,"#84354b"))],
    ["Rabbit","兔子",mirror(oval(20,18,8,16,white,dark)+oval(20,19,4,12,"#ff9eab"))+
      oval(32,39,24,19,white,dark)+eye+blush+dot(32,41,2.8,"#e47189")+smile],
    ["Koala","考拉",ears("#8898ad","#eebfce")+mirror(dot(10,26,9,"#96acc2",dark))+
      oval(32,36,21,21,"#abbccc",dark)+eye+oval(32,40,5.7,8,dark)+shine("M30 36v1")],
    ["Monkey","猴子",mirror(dot(10,34,9,"#df9d5d","#653723"))+oval(32,32,23,26,"#8b5032","#653723")+
      path("M12 31Q11 13 32 23Q54 13 52 31L48 42Q53 55 32 56 11 55 16 42Z","#ffd795")+eye+line("M25 45q7 8 14 0",dark)],
    ["Owl","猫头鹰",path("M6 7 22 16q9-4 20 0L58 7l-2 31q-2 19-24 21Q10 57 8 38Z","#a473d9","#5f337c")+
      mirror(dot(20,31,12,"#fff8d7","#603971")+dot(21,31,6,dark)+dot(20,29,2,white))+beak+line("M27 50l5 3 5-3","#eedfff")]
  ];
  const themes = { fruit, animals };
  let defs = "";
  for (const [id, entries] of Object.entries(themes)) {
    entries.forEach((item, i) => {
      defs += '<symbol id="' + id + (i + 1) + '" viewBox="0 0 64 64"><g stroke-linecap="round" stroke-linejoin="round">' + item[2] + '</g></symbol>';
    });
  }
  document.getElementById("art").innerHTML = defs;
  window.tileName = (theme, type, zh) => themes[theme][type - 1][zh ? 1 : 0];
})();
