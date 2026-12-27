(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_tokri_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, level:1 };
try { var s = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s.best||0; save.level = s.level||1; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var G = 9.8;
var S = {
  phase:'menu', score:0, lives:3, level:1, baskets:0, need:4, shots:0, hits:0,
  hz:4.6, hx:0, amp:0, hspeed:0, t:0, toastT:0, resetT:0,
  ball:{ x:0, y:1.62, z:0.30, vx:0, vy:0, vz:0, fly:false, t:0, rim:false, scored:false },
  drag:{ on:false, x0:0, y0:0, x1:0, y1:0 }
};

/* ---------- renderer ---------- */
var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.background = new T.Color(0x9fd0f0);
scene.fog = new T.Fog(0xd6e9f8, 26, 78);

var camera = new T.PerspectiveCamera(56, 1, 0.1, 300);
camera.position.set(-2.0, 4.4, -5.4);
camera.lookAt(0, 2.35, 2.4);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

/* ---------- आसमान ---------- */
(function sky(){
  var c = document.createElement('canvas'); c.width = 8; c.height = 256;
  var g = c.getContext('2d');
  var gr = g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,'#2a6ea8'); gr.addColorStop(0.5,'#7cb3d6'); gr.addColorStop(1,'#dcecf6');
  g.fillStyle = gr; g.fillRect(0,0,8,256);
  var dome = new T.Mesh(new T.SphereGeometry(180, 24, 16),
    new T.MeshBasicMaterial({ map:new T.CanvasTexture(c), side:T.BackSide, fog:false }));
  scene.add(dome);
})();

/* ---------- रोशनी ---------- */
scene.add(new T.HemisphereLight(0xe8f4ff, 0x7a6a48, 1.0));
scene.add(new T.AmbientLight(0xffffff, 0.18));
var sun = new T.DirectionalLight(0xfff4dc, 1.0);
sun.position.set(-9, 16, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
sun.shadow.camera.far = 60;
scene.add(sun);

/* ---------- कोर्ट ---------- */
function courtTex(){
  var c = document.createElement('canvas'); c.width = c.height = 512;
  var g = c.getContext('2d');
  g.fillStyle = '#a4662f'; g.fillRect(0,0,512,512);
  // लकड़ी के तख़्ते
  for (var i=0;i<16;i++){
    g.fillStyle = i%2 ? '#9c5f2b' : '#ac6c33';
    g.fillRect(0, i*32, 512, 32);
    g.strokeStyle = 'rgba(90,50,20,.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, i*32); g.lineTo(512, i*32); g.stroke();
  }
  // लाइनें
  g.strokeStyle = 'rgba(244,239,228,.9)'; g.lineWidth = 6;
  g.strokeRect(20,20,472,472);
  g.beginPath(); g.arc(256,256,58,0,Math.PI*2); g.stroke();
  g.beginPath(); g.moveTo(20,150); g.lineTo(492,150); g.stroke();
  g.beginPath(); g.arc(256,150,86,0,Math.PI); g.stroke();
  g.fillStyle = 'rgba(40,90,160,.35)'; g.fillRect(176,20,160,130);
  g.strokeStyle = 'rgba(244,239,228,.9)'; g.strokeRect(176,20,160,130);
  return new T.CanvasTexture(c);
}
var floor = new T.Mesh(new T.PlaneGeometry(22, 26),
  new T.MeshStandardMaterial({ map:courtTex(), roughness:0.85 }));
floor.rotation.x = -Math.PI/2; floor.position.set(0, 0, 5); floor.receiveShadow = true;
scene.add(floor);

// बाहर की घास
var grass = new T.Mesh(new T.PlaneGeometry(140, 140),
  new T.MeshStandardMaterial({ color:0x5f8f46, roughness:1 }));
grass.rotation.x = -Math.PI/2; grass.position.y = -0.03; grass.receiveShadow = true;
scene.add(grass);

/* ---------- दर्शक, बाड़, पेड़ ---------- */
(function stands(){
  var seats = [[-7.6,-1],[7.6,1]];
  var cols = [0xd9534f,0x4a90d9,0xf0b23a,0x5cb85c,0x9b59b6,0xe8e8e8,0x2c3e50];
  var k = 0;
  for (var s=0;s<seats.length;s++){
    var bx = seats[s][0];
    for (var row=0; row<4; row++){
      for (var i=0;i<16;i++){
        var h = 0.5 + Math.random()*0.35;
        var m = new T.Mesh(new T.BoxGeometry(0.34, h, 0.34),
          new T.MeshStandardMaterial({ color: cols[(k++)%cols.length], roughness:0.9 }));
        m.position.set(bx + seats[s][1]*row*0.55, 0.25 + row*0.42 + h/2, -1 + i*0.62);
        m.castShadow = true;
        scene.add(m);
      }
    }
  }
  // बाड़
  for (var side=-1; side<=1; side+=2){
    var fence = new T.Mesh(new T.BoxGeometry(0.12, 1.1, 22),
      new T.MeshStandardMaterial({ color:0x2b4b6b, roughness:0.8 }));
    fence.position.set(side*10.5, 0.55, 5); fence.castShadow = true; scene.add(fence);
  }
  // पेड़
  for (var t2=0;t2<10;t2++){
    var g2 = new T.Group();
    var trunk = new T.Mesh(new T.CylinderGeometry(0.14,0.18,1.6,7),
      new T.MeshStandardMaterial({ color:0x7a5230, roughness:1 }));
    trunk.position.y = 0.8;
    var leaf = new T.Mesh(new T.ConeGeometry(1.0, 2.2, 8),
      new T.MeshStandardMaterial({ color:0x3f7a35, roughness:1 }));
    leaf.position.y = 2.3;
    g2.add(trunk, leaf);
    var ang = (t2/10)*Math.PI*2;
    g2.position.set(Math.sin(ang)*15 + (Math.random()-0.5)*3, 0, Math.cos(ang)*15 + 6);
    g2.traverse(function(o){ if(o.isMesh) o.castShadow = true; });
    scene.add(g2);
  }
})();

/* ---------- टोकरी के पीछे दर्शक ---------- */
(function backStand(){
  var cols = [0xd9534f,0x4a90d9,0xf0b23a,0x5cb85c,0x9b59b6,0xe8e8e8];
  var k = 3;
  for (var row=0; row<5; row++){
    var step = new T.Mesh(new T.BoxGeometry(20, 0.5, 1.1),
      new T.MeshStandardMaterial({ color: row%2 ? 0x3d4c5c : 0x33404d, roughness:0.9 }));
    step.position.set(0, 0.25 + row*0.5, 12.4 + row*1.1);
    step.receiveShadow = true; scene.add(step);
    for (var i=0;i<26;i++){
      var h = 0.45 + Math.random()*0.3;
      var m = new T.Mesh(new T.BoxGeometry(0.36, h, 0.34),
        new T.MeshStandardMaterial({ color: cols[(k++)%cols.length], roughness:0.9 }));
      m.position.set(-9.5 + i*0.76, 0.5 + row*0.5 + h/2, 12.4 + row*1.1);
      scene.add(m);
    }
  }
})();

(function backWall(){
  var wall = new T.Mesh(new T.BoxGeometry(26, 3.4, 0.5),
    new T.MeshStandardMaterial({ color:0x33414f, roughness:0.95 }));
  wall.position.set(0, 1.7, 18.6); scene.add(wall);
  var trim = new T.Mesh(new T.BoxGeometry(26, 0.18, 0.7),
    new T.MeshStandardMaterial({ color:0xf0b23a, roughness:0.7 }));
  trim.position.set(0, 3.45, 18.5); scene.add(trim);
})();

/* ---------- खिलाड़ी ---------- */
var player = new T.Group();
(function(){
  var skin = new T.MeshStandardMaterial({ color:0x9a6a3f, roughness:0.85 });
  var jersey = new T.MeshStandardMaterial({ color:0x2f6fd0, roughness:0.7 });
  var shorts = new T.MeshStandardMaterial({ color:0x1b3f7a, roughness:0.8 });
  var shoe = new T.MeshStandardMaterial({ color:0x14171c, roughness:0.9 });

  function box(w,h,d,mat,y,z,x){ var m = new T.Mesh(new T.BoxGeometry(w,h,d), mat); m.position.set(x||0,y,z||0); m.castShadow = true; player.add(m); return m; }

  box(0.16,0.72,0.18, skin, 0.36, 0, -0.13);
  box(0.16,0.72,0.18, skin, 0.36, 0, 0.13);
  box(0.2,0.12,0.3, shoe, 0.06, 0.04, -0.13);
  box(0.2,0.12,0.3, shoe, 0.06, 0.04, 0.13);
  box(0.52,0.34,0.34, shorts, 0.85, 0);
  box(0.54,0.62,0.34, jersey, 1.30, 0);
  box(0.56,0.06,0.36, shorts, 1.62, 0);

  var head = new T.Mesh(new T.SphereGeometry(0.165, 18, 14), skin);
  head.position.set(0, 1.80, 0); head.castShadow = true; player.add(head);
  var hair = new T.Mesh(new T.SphereGeometry(0.172, 18, 12, 0, Math.PI*2, 0, Math.PI*0.55),
    new T.MeshStandardMaterial({ color:0x18140f, roughness:1 }));
  hair.position.set(0, 1.80, 0); player.add(hair);
  // आँखें
  var eyeMat = new T.MeshStandardMaterial({ color:0x14100c });
  [-0.06,0.06].forEach(function(x){
    var e = new T.Mesh(new T.SphereGeometry(0.022, 8, 8), eyeMat);
    e.position.set(x, 1.83, 0.155); player.add(e);
  });

  // बाज़ू (कंधे से घूमते हैं)
  function arm(sideX){
    var g = new T.Group();
    g.position.set(sideX*0.34, 1.55, 0);
    var upper = new T.Mesh(new T.BoxGeometry(0.13,0.42,0.13), skin);
    upper.position.y = -0.21; upper.castShadow = true;
    var fore = new T.Mesh(new T.BoxGeometry(0.12,0.36,0.12), skin);
    fore.position.y = -0.58; fore.castShadow = true;
    var hand = new T.Mesh(new T.SphereGeometry(0.075, 10, 8), skin);
    hand.position.y = -0.80;
    g.add(upper, fore, hand);
    player.add(g);
    return g;
  }
  var armL = arm(-1), armR = arm(1);
  armL.rotation.x = -0.35; armR.rotation.x = -0.35;
  window.__arms = [armL, armR];
})();
player.position.set(0, 0, 0);
scene.add(player);

/* ---------- गेंद ---------- */
var ball = new T.Group();
(function(){
  var mat = new T.MeshStandardMaterial({ color:0xe0762a, roughness:0.75 });
  var b = new T.Mesh(new T.SphereGeometry(0.16, 20, 16), mat);
  b.castShadow = true; ball.add(b);
  var seam = new T.MeshStandardMaterial({ color:0x2a1a10, roughness:1 });
  var r1 = new T.Mesh(new T.TorusGeometry(0.161, 0.009, 6, 24), seam); ball.add(r1);
  var r2 = r1.clone(); r2.rotation.y = Math.PI/2; ball.add(r2);
  var r3 = r1.clone(); r3.rotation.x = Math.PI/2; ball.add(r3);
})();
scene.add(ball);

/* ---------- टोकरी ---------- */
var hoop = new T.Group();
var rimY = 3.05, rimR = 0.30;
(function(){
  var white = new T.MeshStandardMaterial({ color:0xf2f4f6, roughness:0.6 });
  var board = new T.Mesh(new T.BoxGeometry(1.8, 1.15, 0.07), white);
  board.position.set(0, 3.45, 0.62); board.castShadow = true; hoop.add(board);
  var sq = new T.Mesh(new T.BoxGeometry(0.62, 0.46, 0.02),
    new T.MeshStandardMaterial({ color:0xc0392b, roughness:0.7 }));
  sq.position.set(0, 3.28, 0.665); hoop.add(sq);
  var pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 3.9, 10),
    new T.MeshStandardMaterial({ color:0x37414d, roughness:0.6, metalness:0.3 }));
  pole.position.set(0, 1.95, 1.20); pole.castShadow = true; hoop.add(pole);
  var base = new T.Mesh(new T.BoxGeometry(0.9, 0.16, 0.9),
    new T.MeshStandardMaterial({ color:0x2b3440, roughness:0.8 }));
  base.position.set(0, 0.08, 1.20); base.castShadow = true; hoop.add(base);
  var arm2 = new T.Mesh(new T.BoxGeometry(0.12, 0.12, 0.62),
    new T.MeshStandardMaterial({ color:0x37414d, roughness:0.6 }));
  arm2.position.set(0, 3.45, 0.92); hoop.add(arm2);

  var rim = new T.Mesh(new T.TorusGeometry(rimR, 0.035, 8, 28),
    new T.MeshStandardMaterial({ color:0xe2552a, roughness:0.5, metalness:0.4 }));
  rim.rotation.x = Math.PI/2; rim.position.set(0, rimY, 0.30); rim.castShadow = true; hoop.add(rim);

  // जाल
  var pts = [];
  var N = 12;
  for (var i=0;i<N;i++){
    var a1 = (i/N)*Math.PI*2, a2 = ((i+1)/N)*Math.PI*2;
    pts.push(new T.Vector3(Math.cos(a1)*rimR, rimY, 0.30 + Math.sin(a1)*rimR));
    pts.push(new T.Vector3(Math.cos(a1)*rimR*0.62, rimY-0.34, 0.30 + Math.sin(a1)*rimR*0.62));
    pts.push(new T.Vector3(Math.cos(a1)*rimR, rimY, 0.30 + Math.sin(a1)*rimR));
    pts.push(new T.Vector3(Math.cos(a2)*rimR, rimY, 0.30 + Math.sin(a2)*rimR));
    pts.push(new T.Vector3(Math.cos(a1)*rimR*0.62, rimY-0.34, 0.30 + Math.sin(a1)*rimR*0.62));
    pts.push(new T.Vector3(Math.cos(a2)*rimR*0.62, rimY-0.34, 0.30 + Math.sin(a2)*rimR*0.62));
  }
  var net = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),
    new T.LineBasicMaterial({ color:0xf0f0f0, transparent:true, opacity:0.85 }));
  hoop.add(net);
})();
scene.add(hoop);

function placeHoop(){
  hoop.position.set(S.hx, 0, S.hz);
  camera.position.set(-2.0, 4.4, -5.4 - Math.max(0, (S.hz - 4.6)*0.45));
  camera.lookAt(S.hx*0.30, 2.30, S.hz*0.50);
}
placeHoop();

/* ---------- HUD ---------- */
function updateHud(){
  var dots = el('lives').children;
  for (var i=0;i<dots.length;i++) dots[i].className = i < S.lives ? 'on' : '';
  el('score').textContent = S.score;
  el('best').textContent = 'सबसे अच्छा ' + save.best;
  el('lvl').textContent = 'लेवल ' + S.level + ' · ' + S.baskets + '/' + S.need + ' टोकरी';
}
function toast(txt){
  var t = el('toast'); t.textContent = txt; t.classList.add('on'); S.toastT = 0.9;
}
function show(id){ ['menu','over'].forEach(function(k){ el(k).classList.toggle('hide', k !== id); }); }

/* ---------- गेंद फेंकना ---------- */
function heldBall(){
  var b = S.ball;
  b.x = 0; b.y = 1.74; b.z = 0.60; b.vx = b.vy = b.vz = 0;
  b.fly = false; b.t = 0; b.rim = false; b.scored = false;
}
function launch(vx, vy, vz){
  var b = S.ball;
  b.vx = vx; b.vy = vy; b.vz = vz; b.fly = true; b.t = 0; b.rim = false; b.scored = false;
  S.shots++;
  if (window.__arms){ window.__arms[0].rotation.x = -2.5; window.__arms[1].rotation.x = -2.5; }
}
// किसी भी दूरी के लिए सही रफ़्तार (परीक्षण और मदद के लिए)
function idealVel(t){
  t = t || 1.0;
  var b = S.ball;
  var dx = S.hx - b.x, dy = rimY - b.y, dz = S.hz + 0.30 - b.z;
  return { vx: dx/t, vz: dz/t, vy: (dy + 0.5*G*t*t)/t };
}
function swipeToVel(){
  var d = S.drag;
  var w = window.innerWidth, h = window.innerHeight;
  var up = Math.max(0, d.y0 - d.y1);
  var side = d.x1 - d.x0;
  var p = Math.min(1.25, up / (h*0.42));
  var speed = 5.2 + p*6.6;
  var vy = speed*0.72, vh = speed*0.70;
  var vx = Math.max(-3.2, Math.min(3.2, (side/(w*0.42))*vh*0.62));
  return { vx:vx, vy:vy, vz:vh };
}
function powerBar(){
  var iv = idealVel(1.0);
  var vNeed = Math.sqrt(iv.vx*iv.vx + iv.vy*iv.vy + iv.vz*iv.vz);
  var pNeed = Math.max(0, Math.min(1, (vNeed - 5.2)/6.6));
  var box = el('pw'), bar = box.querySelector('b');
  var H = 150;
  var lo = Math.max(0, pNeed - 0.07), hi = Math.min(1, pNeed + 0.07);
  bar.style.bottom = (lo*H) + 'px'; bar.style.height = ((hi-lo)*H) + 'px';
}

/* ---------- चरण ---------- */
function resolveMiss(){
  var b = S.ball;
  b.fly = false;
  S.lives--;
  toast('चूक गए');
  updateHud();
  if (S.lives <= 0){ gameOver(); return; }
  S.resetT = 0.55;
}
function basket(){
  var b = S.ball;
  b.scored = true;
  var pts = b.rim ? 2 : 3;
  S.score += pts; S.baskets++; S.hits++;
  if (S.score > save.best){ save.best = S.score; persist(); }
  toast(b.rim ? '+2 टोकरी' : '+3 स्विश!');
  updateHud();
  if (S.baskets >= S.need) S.resetT = 0.9;
  else S.resetT = 0.7;
}
function levelUp(){
  S.level++;
  if (S.level > save.level){ save.level = S.level; persist(); }
  S.baskets = 0; S.lives = 3;
  S.need = 4 + Math.floor((S.level-1)/2);
  S.hz = Math.min(8.6, 4.6 + (S.level-1)*0.55);
  S.amp = S.level < 2 ? 0 : Math.min(2.0, 0.5 + (S.level-2)*0.45);
  S.hspeed = S.level < 2 ? 0 : Math.min(1.5, 0.45 + (S.level-2)*0.22);
  S.hx = 0;
  placeHoop(); updateHud();
  toast('लेवल ' + S.level);
  S.resetT = 0.9;
}
function gameOver(){
  S.phase = 'over';
  el('ov-title').textContent = 'खेल खत्म';
  el('ov-text').textContent = 'अंक ' + S.score + ' · लेवल ' + S.level + ' · ' + S.baskets + '/' + S.need + ' टोकरी। सबसे अच्छा ' + save.best + '।';
  show('over');
  updateHud();
}
function startGame(){
  S.phase = 'play'; S.score = 0; S.lives = 3; S.level = 1; S.baskets = 0; S.need = 4;
  S.shots = 0; S.hits = 0; S.hz = 4.6; S.hx = 0; S.amp = 0; S.hspeed = 0; S.resetT = 0;
  placeHoop(); heldBall(); show(''); updateHud();
  if (window.__arms){ window.__arms[0].rotation.x = -0.35; window.__arms[1].rotation.x = -0.35; }
  toast('लेवल 1');
}

function stepBall(dt){
  var b = S.ball;
  if (!b.fly) return;
  var sub = 4, h = dt/sub;
  for (var i=0;i<sub;i++){
    var py = b.y, px = b.x, pz = b.z;
    b.vy -= G*h;
    b.x += b.vx*h; b.y += b.vy*h; b.z += b.vz*h;
    b.t += h;

    // बैकबोर्ड
    if (b.z > S.hz + 0.58 && b.z < S.hz + 0.72 && Math.abs(b.x - S.hx) < 0.95 && b.y > 2.85 && b.y < 4.05){
      b.z = S.hz + 0.57; b.vz = -Math.abs(b.vz)*0.45; b.rim = true;
    }
    // रिम
    var dr = Math.hypot(b.x - S.hx, b.z - (S.hz + 0.30));
    if (Math.abs(b.y - rimY) < 0.10 && dr > rimR && dr < rimR + 0.16){
      b.vy = Math.abs(b.vy)*0.35 + 1.2; b.vx *= 0.5; b.vz *= 0.5; b.rim = true;
    }
    // टोकरी
    if (!b.scored && b.vy < 0 && py > rimY && b.y <= rimY){
      var d2 = Math.hypot(b.x - S.hx, b.z - (S.hz + 0.30));
      if (d2 < rimR*0.95){ basket(); return; }
    }
    // ज़मीन
    if (b.y < 0.16){
      b.y = 0.16; b.vy = Math.abs(b.vy)*0.42; b.vx *= 0.75; b.vz *= 0.75;
      if (b.vy < 0.7) b.vy = 0;
    }
    if (b.t > 4.5){ resolveMiss(); return; }
    if (!b.scored && b.y <= 0.17 && Math.abs(b.vy) < 0.05 && b.t > 0.6){ resolveMiss(); return; }
  }
}

function step(dt){
  S.t += dt;
  // टोकरी का हिलना
  if (S.amp > 0){
    S.hx = Math.sin(S.t*S.hspeed)*S.amp;
    hoop.position.x = S.hx;
  }
  if (S.toastT > 0){ S.toastT -= dt; if (S.toastT <= 0) el('toast').classList.remove('on'); }

  if (S.ball.fly) stepBall(dt);

  if (S.resetT > 0){
    S.resetT -= dt;
    if (S.resetT <= 0){
      if (S.baskets >= S.need) levelUp();
      else if (S.lives > 0){ heldBall(); }
      S.resetT = 0;
    }
  }

  // बाज़ू वापस नीचे
  if (window.__arms && !S.ball.fly){
    window.__arms[0].rotation.x += (-0.35 - window.__arms[0].rotation.x)*Math.min(1, dt*4);
    window.__arms[1].rotation.x += (-0.35 - window.__arms[1].rotation.x)*Math.min(1, dt*4);
  }
  // गेंद की जगह
  var b = S.ball;
  if (b.fly){ ball.position.set(b.x, b.y, b.z); ball.rotation.x -= dt*6; ball.rotation.z -= dt*3; }
  else { ball.position.set(b.x, b.y + Math.sin(S.t*3)*0.02, b.z); }
}

/* ---------- इनपुट ---------- */
function pos(e){
  var t = e.touches ? e.touches[0] : e;
  return { x: t.clientX, y: t.clientY };
}
cv.addEventListener('pointerdown', function(e){
  if (S.phase !== 'play' || S.ball.fly || S.resetT > 0) return;
  var p = pos(e); S.drag.on = true; S.drag.x0 = S.drag.x1 = p.x; S.drag.y0 = S.drag.y1 = p.y;
  powerBar(); el('pw').style.display = 'block';
  el('tap').style.display = 'none';
});
cv.addEventListener('pointermove', function(e){
  if (!S.drag.on) return;
  var p = pos(e); S.drag.x1 = p.x; S.drag.y1 = p.y;
  var up = Math.max(0, S.drag.y0 - S.drag.y1);
  var frac = Math.min(1, up / (window.innerHeight*0.42));
  el('pw').querySelector('i').style.height = (frac*150) + 'px';
});
function endDrag(){
  if (!S.drag.on) return;
  S.drag.on = false; el('pw').style.display = 'none';
  var up = S.drag.y0 - S.drag.y1;
  if (up < 40) return; // बहुत छोटा खिंचाव — गेंद नहीं उड़ती
  var v = swipeToVel();
  launch(v.vx, v.vy, v.vz);
}
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', endDrag);
cv.addEventListener('pointerleave', endDrag);

el('btn-play').addEventListener('click', startGame);
el('btn-retry').addEventListener('click', startGame);
window.addEventListener('keydown', function(e){
  if (e.code === 'Space' || e.code === 'Enter'){
    if (S.phase !== 'play') startGame();
    else if (!S.ball.fly && S.resetT <= 0){ var iv = idealVel(1.0); launch(iv.vx, iv.vy, iv.vz); }
  }
});

/* ---------- लूप ---------- */
var last = 0, FROZEN = false;
function frame(now){
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (now - last)/1000 || 0.016); last = now;
  if (S.phase === 'play' && !FROZEN) step(dt);
  else { S.t += dt; ball.position.set(S.ball.x, S.ball.y + Math.sin(S.t*3)*0.02, S.ball.z); }
  renderer.render(scene, camera);
}

/* ---------- परीक्षण हुक ---------- */
window.__tk = {
  get state(){ return { phase:S.phase, score:S.score, lives:S.lives, level:S.level, baskets:S.baskets,
    need:S.need, hx:+S.hx.toFixed(2), hz:+S.hz.toFixed(2), fly:S.ball.fly,
    ball:{ x:+S.ball.x.toFixed(2), y:+S.ball.y.toFixed(2), z:+S.ball.z.toFixed(2) }, shots:S.shots, hits:S.hits }; },
  start: startGame,
  launch: function(vx,vy,vz){ launch(vx,vy,vz); },
  aim: function(t){ var v = idealVel(t||1.0); launch(v.vx, v.vy, v.vz); return v; },
  setHoop: function(hx,hz){ S.hx = hx; S.hz = hz; S.amp = 0; placeHoop(); },
  tick: function(dt,n){ var k=n||1; for (var i=0;i<k;i++) step(dt||0.016); },
  freeze: function(v){ FROZEN = !!v; },
  swipe: function(up, side){ S.drag.on = true; S.drag.y0 = 400; S.drag.y1 = 400 - up; S.drag.x0 = 200; S.drag.x1 = 200 + (side||0);
    var v = swipeToVel(); launch(v.vx, v.vy, v.vz); S.drag.on = false; return v; }
};

resize();
el('m-best').textContent = save.best;
el('m-lvl').textContent = save.level;
heldBall(); updateHud(); show('menu');
requestAnimationFrame(frame);
})();
