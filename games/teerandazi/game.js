(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_teerandazi_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, level:1 };
try { var s0 = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s0.best||0; save.level = s0.level||1; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var BOARD_Y = 1.55, BOARD_R = 0.80, FLIGHT = 0.34;

var S = { phase:'menu', score:0, prog:0, lives:3, level:1, need:30,
          aimX:0, aimY:BOARD_Y, swayT:0, ampX:1.22, ampY:0.52, swaySp:1.5,
          wind:0, tz:7.2, shots:0, hits:0, toastT:0, shake:0, t:0, frozen:false,
          arrow:null, flying:0, landX:0, landY:0, marks:[] };

function cvs(w,h){ var c=document.createElement('canvas'); c.width=w; c.height=h; return c; }

function skyTex(){
  var c=cvs(8,256), g=c.getContext('2d');
  var gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0.00,'#2c6ba8');
  gr.addColorStop(0.32,'#5b9fd2');
  gr.addColorStop(0.62,'#94c7e6');
  gr.addColorStop(0.86,'#cbe5f2');
  gr.addColorStop(1.00,'#e9f3f8');
  g.fillStyle=gr; g.fillRect(0,0,8,256);
  return new T.CanvasTexture(c);
}
function grassTex(){
  var c=cvs(128,128), g=c.getContext('2d');
  g.fillStyle='#2f6f33'; g.fillRect(0,0,128,128);
  for (var i=0;i<2400;i++){
    g.fillStyle = Math.random()<0.5 ? 'rgba(28,74,30,.55)' : 'rgba(86,152,74,.30)';
    g.fillRect(Math.random()*128, Math.random()*128, 2, 3);
  }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(26,26); return t;
}
function dirtTex(){
  var c=cvs(64,64), g=c.getContext('2d');
  g.fillStyle='#8a6b45'; g.fillRect(0,0,64,64);
  for (var i=0;i<800;i++){
    g.fillStyle = Math.random()<0.5 ? 'rgba(120,92,60,.6)' : 'rgba(164,132,92,.45)';
    g.fillRect(Math.random()*64, Math.random()*64, 2.5, 2.5);
  }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(2,10); return t;
}
function boardTex(){
  var n=256, c=cvs(n,n), g=c.getContext('2d');
  var rings=[[1.00,'#f4f1e6'],[0.81,'#1d2a44'],[0.62,'#f4f1e6'],[0.44,'#d23b2f'],[0.22,'#ffd23f']];
  g.clearRect(0,0,n,n);
  for (var i=0;i<rings.length;i++){
    g.beginPath(); g.arc(n/2,n/2,rings[i][0]*n/2,0,Math.PI*2); g.fillStyle=rings[i][1]; g.fill();
  }
  g.strokeStyle='rgba(0,0,0,.18)'; g.lineWidth=2;
  for (var j=0;j<rings.length;j++){ g.beginPath(); g.arc(n/2,n/2,rings[j][0]*n/2,0,Math.PI*2); g.stroke(); }
  return new T.CanvasTexture(c);
}

var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.fog = new T.Fog(0xc6dff0, 90, 320);

var sky = new T.Mesh(new T.SphereGeometry(240, 24, 16),
  new T.MeshBasicMaterial({ map:skyTex(), side:T.BackSide, depthWrite:false, fog:false }));
scene.add(sky);

var camera = new T.PerspectiveCamera(38, 1, 0.1, 500);
camera.position.set(-0.80, 2.25, -4.35);
camera.lookAt(-0.02, 1.42, 8);

scene.add(new T.HemisphereLight(0xe9f5ff, 0x40613f, 0.75));
var sun = new T.DirectionalLight(0xfff3d8, 0.95);
sun.position.set(-9, 18, -5); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-14; sun.shadow.camera.right=14;
sun.shadow.camera.top=16; sun.shadow.camera.bottom=-8;
sun.shadow.camera.near=1; sun.shadow.camera.far=60;
scene.add(sun);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

/* ---------- ground ---------- */
var ground = new T.Mesh(new T.PlaneGeometry(260, 260), new T.MeshStandardMaterial({ map:grassTex(), roughness:1 }));
ground.rotation.x = -Math.PI/2; ground.position.set(0,0,40); ground.receiveShadow = true; scene.add(ground);

var path = new T.Mesh(new T.PlaneGeometry(1.9, 34), new T.MeshStandardMaterial({ map:dirtTex(), roughness:1 }));
path.rotation.x = -Math.PI/2; path.position.set(0, 0.012, 12); path.receiveShadow = true; scene.add(path);

/* ---------- distant hills ---------- */
(function hills(){
  var m = new T.MeshStandardMaterial({ color:0x3d5c78, roughness:1 });
  for (var i=0;i<9;i++){
    var h = 8 + Math.random()*11;
    var c = new T.Mesh(new T.ConeGeometry(8+Math.random()*7, h, 5), m);
    c.position.set(-120 + i*30 + Math.random()*14, h/2 - 1.2, 105 + Math.random()*45);
    scene.add(c);
  }
})();

/* ---------- clouds ---------- */
var clouds = [];
(function makeClouds(){
  var cm = new T.MeshStandardMaterial({ color:0xffffff, roughness:1, transparent:true, opacity:0.93 });
  for (var i=0;i<14;i++){
    var g = new T.Group();
    var n = 2 + Math.floor(Math.random()*3);
    for (var j=0;j<n;j++){
      var s = new T.Mesh(new T.SphereGeometry(1.2 + Math.random()*1.0, 10, 8), cm);
      s.position.set((Math.random()-0.5)*2.8, (Math.random()-0.5)*0.5, (Math.random()-0.5)*1.7);
      s.scale.y = 0.6; g.add(s);
    }
    var side = Math.random() < 0.5 ? -1 : 1;
    g.position.set(side*(7 + Math.random()*22), 9 + Math.random()*13, 18 + Math.random()*55);
    g.userData.v = 0.4 + Math.random()*0.6;
    scene.add(g); clouds.push(g);
  }
})();

/* ---------- trees, fence, rocks ---------- */
var trunkM = new T.MeshStandardMaterial({ color:0x6b4a2a, roughness:1 });
var leafM  = new T.MeshStandardMaterial({ color:0x2c7a37, roughness:1 });
var leafM2 = new T.MeshStandardMaterial({ color:0x38913f, roughness:1 });
function tree(x, z, s){
  var g = new T.Group();
  var tr = new T.Mesh(new T.CylinderGeometry(0.13*s, 0.19*s, 1.5*s, 8), trunkM);
  tr.position.y = 0.75*s; tr.castShadow = true; g.add(tr);
  for (var i=0;i<3;i++){
    var lf = new T.Mesh(new T.ConeGeometry((0.95 - i*0.22)*s, (1.15 - i*0.12)*s, 8), i%2 ? leafM2 : leafM);
    lf.position.y = (1.5 + i*0.52)*s; lf.castShadow = true; g.add(lf);
  }
  g.position.set(x, 0, z); scene.add(g); return g;
}
for (var ti=0; ti<9; ti++){
  var side = ti%2 ? 1 : -1;
  tree(side*(3.6 + Math.random()*7), 2 + Math.random()*24, 0.85 + Math.random()*0.5);
}
for (var bi=0; bi<6; bi++){ tree(-9 + bi*3.6, 30 + Math.random()*6, 1.0 + Math.random()*0.4); }

(function fence(){
  var postM = new T.MeshStandardMaterial({ color:0x9a7247, roughness:1 });
  for (var i=0;i<14;i++){
    var x = -9.5 + i*1.5;
    var p = new T.Mesh(new T.BoxGeometry(0.10, 0.85, 0.10), postM);
    p.position.set(x, 0.42, 21); p.castShadow = true; scene.add(p);
  }
  for (var k=0;k<2;k++){
    var rail = new T.Mesh(new T.BoxGeometry(20, 0.07, 0.07), postM);
    rail.position.set(0, 0.30 + k*0.32, 21); rail.castShadow = true; scene.add(rail);
  }
})();

var rockM = new T.MeshStandardMaterial({ color:0x8d8577, roughness:1 });
for (var ri=0; ri<7; ri++){
  var rk = new T.Mesh(new T.DodecahedronGeometry(0.16 + Math.random()*0.16), rockM);
  rk.position.set((Math.random()-0.5)*12, 0.08, 1 + Math.random()*22);
  rk.castShadow = true; rk.receiveShadow = true; scene.add(rk);
}

/* ---------- archer (back view, yellow kurta + bow) ---------- */
var archer = new T.Group();
var armL, armR, bowGroup, bowString;
(function buildArcher(){
  var skin  = new T.MeshStandardMaterial({ color:0xb9835a, roughness:0.85 });
  var kurta = new T.MeshStandardMaterial({ color:0xe8b62a, roughness:0.85 });
  var pant  = new T.MeshStandardMaterial({ color:0x243b57, roughness:0.9 });
  var hair  = new T.MeshStandardMaterial({ color:0x241a12, roughness:0.95 });
  var wood  = new T.MeshStandardMaterial({ color:0x8a5a2f, roughness:0.9 });
  var shoe  = new T.MeshStandardMaterial({ color:0x2a2a2a, roughness:0.9 });
  function bx(w,h,d,m,x,y,z){ var b=new T.Mesh(new T.BoxGeometry(w,h,d),m); b.position.set(x,y,z); b.castShadow=true; return b; }

  archer.add(bx(0.17,0.46,0.18, pant, -0.13, 0.23, 0));
  archer.add(bx(0.17,0.46,0.18, pant,  0.13, 0.23, 0));
  archer.add(bx(0.20,0.10,0.26, shoe, -0.13, 0.05, 0.04));
  archer.add(bx(0.20,0.10,0.26, shoe,  0.13, 0.05, 0.04));

  archer.add(bx(0.50,0.60,0.30, kurta, 0, 0.76, 0));
  archer.add(bx(0.52,0.12,0.32, new T.MeshStandardMaterial({ color:0xc9971a, roughness:0.9 }), 0, 0.50, 0));

  armL = new T.Group();
  armL.add(bx(0.13,0.40,0.14, kurta, 0, -0.18, 0));
  armL.add(bx(0.12,0.16,0.13, skin, 0, -0.44, 0));
  armL.position.set(-0.31, 0.99, 0); armL.rotation.x = -1.15; archer.add(armL);

  armR = new T.Group();
  armR.add(bx(0.13,0.40,0.14, kurta, 0, -0.18, 0));
  armR.add(bx(0.12,0.16,0.13, skin, 0, -0.44, 0));
  armR.position.set(0.31, 0.99, 0); armR.rotation.x = -1.05; archer.add(armR);

  var head = new T.Mesh(new T.SphereGeometry(0.165, 14, 12), skin);
  head.position.set(0, 1.20, 0.01); head.castShadow = true; archer.add(head);
  var cap = new T.Mesh(new T.SphereGeometry(0.172, 14, 10, 0, Math.PI*2, 0, Math.PI*0.42), hair);
  cap.position.set(0, 1.22, 0.0); archer.add(cap);

  /* bow held out in front */
  bowGroup = new T.Group();
  var limb = new T.Mesh(new T.TorusGeometry(0.30, 0.024, 8, 26, Math.PI*1.05), wood);
  limb.rotation.z = Math.PI/2 + 0.5; limb.castShadow = true;
  bowGroup.add(limb);
  var grip = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.20, 8), new T.MeshStandardMaterial({ color:0x3a2a1a, roughness:0.9 }));
  bowGroup.add(grip);
  var sg = new T.BufferGeometry().setFromPoints([ new T.Vector3(0, 0.32, 0), new T.Vector3(0, -0.32, 0) ]);
  bowString = new T.Line(sg, new T.LineBasicMaterial({ color:0xf0ead8 }));
  bowGroup.add(bowString);
  bowGroup.position.set(0.04, 1.00, 0.32);
  archer.add(bowGroup);

  archer.position.set(-0.06, 0, -0.55);
  scene.add(archer);
})();

/* ---------- target board ---------- */
var boardGroup = new T.Group();
var boardFace;
(function buildBoard(){
  var standM = new T.MeshStandardMaterial({ color:0x8a5a2f, roughness:0.95 });
  var face = new T.Mesh(new T.CircleGeometry(BOARD_R, 40),
    new T.MeshStandardMaterial({ map:boardTex(), roughness:0.9, side:T.DoubleSide }));
  face.castShadow = true; face.position.z = -0.12; boardGroup.add(face);
  boardFace = face;
  var rim = new T.Mesh(new T.TorusGeometry(BOARD_R, 0.035, 8, 36), standM);
  rim.position.z = -0.12;
  boardGroup.add(rim);
  var back = new T.Mesh(new T.CylinderGeometry(BOARD_R, BOARD_R, 0.10, 30), standM);
  back.rotation.x = Math.PI/2; back.position.z = -0.01; back.castShadow = true; boardGroup.add(back);
  for (var i=-1;i<=1;i+=2){
    var leg = new T.Mesh(new T.BoxGeometry(0.08, 1.1, 0.08), standM);
    leg.position.set(i*0.34, -0.85, -0.12); leg.rotation.z = i*0.12; leg.castShadow = true; boardGroup.add(leg);
  }
  var cross = new T.Mesh(new T.BoxGeometry(0.9, 0.07, 0.07), standM);
  cross.position.set(0, -1.05, -0.12); boardGroup.add(cross);
  boardGroup.position.set(0, BOARD_Y, S.tz);
  scene.add(boardGroup);
})();

/* ---------- aim reticle ---------- */
var reticle = new T.Group();
(function buildReticle(){
  var rm = new T.MeshBasicMaterial({ color:0xffe14a, transparent:true, opacity:0.95 });
  var ring = new T.Mesh(new T.TorusGeometry(0.155, 0.016, 6, 22), rm);
  reticle.add(ring);
  var d1 = new T.Mesh(new T.BoxGeometry(0.16, 0.012, 0.012), rm); d1.position.x = 0.20; reticle.add(d1);
  var d2 = d1.clone(); d2.position.x = -0.20; reticle.add(d2);
  var d3 = new T.Mesh(new T.BoxGeometry(0.012, 0.16, 0.012), rm); d3.position.y = 0.20; reticle.add(d3);
  var d4 = d3.clone(); d4.position.y = -0.20; reticle.add(d4);
  scene.add(reticle);
})();

/* ---------- arrow ---------- */
var arrowMesh = (function(){
  var g = new T.Group();
  var shaft = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.78, 6),
    new T.MeshStandardMaterial({ color:0xd9c39a, roughness:0.9 }));
  shaft.rotation.x = Math.PI/2; shaft.castShadow = true; g.add(shaft);
  var tip = new T.Mesh(new T.ConeGeometry(0.032, 0.11, 7),
    new T.MeshStandardMaterial({ color:0x9aa3ad, metalness:0.6, roughness:0.4 }));
  tip.rotation.x = Math.PI/2; tip.position.z = 0.42; g.add(tip);
  var fl = new T.Mesh(new T.BoxGeometry(0.09, 0.002, 0.13),
    new T.MeshStandardMaterial({ color:0xe8e2d0, roughness:0.9 }));
  fl.position.z = -0.32; g.add(fl);
  g.visible = false; scene.add(g); return g;
})();

function showToast(txt){
  var t = el('toast'); if(!t) return;
  t.textContent = txt; t.classList.add('on'); S.toastT = 1.0;
}
function hud(){
  el('score').textContent = Math.floor(S.score);
  el('lvl').textContent = 'लेवल ' + S.level + ' · ' + Math.floor(S.prog) + '/' + S.need + ' अंक';
  el('best').textContent = 'सबसे अच्छा ' + Math.floor(save.best);
  var d = el('lives').children;
  for (var i=0;i<d.length;i++) d[i].className = i < S.lives ? 'on' : '';
  var w = el('wind');
  if (!w) return;
  if (Math.abs(S.wind) < 0.05) w.textContent = 'हवा: शांत';
  else w.textContent = 'हवा: ' + (S.wind > 0 ? '→ ' : '← ') + (Math.abs(S.wind) > 0.35 ? 'तेज़' : 'हल्की');
}
function swaySp(){ return 1.45 + 0.17*(S.level-1); }
function ampX(){ return Math.min(1.8, 1.22 + 0.07*(S.level-1)); }
function ampY(){ return Math.min(0.85, 0.52 + 0.035*(S.level-1)); }
function newWind(){
  S.wind = S.level < 2 ? 0 : (Math.random()-0.5)*2*Math.min(0.55, 0.16*(S.level-1));
}
function scoreFor(d){
  if (d < 0.13) return 10;
  if (d < 0.31) return 7;
  if (d < 0.49) return 5;
  if (d < 0.64) return 3;
  if (d < BOARD_R) return 1;
  return 0;
}
function start(){
  S.phase = 'play'; S.score = 0; S.prog = 0; S.lives = 3; S.level = 1; S.need = 30;
  S.tz = 7.2; S.swayT = 0; S.shots = 0; S.hits = 0; S.shake = 0; S.flying = 0;
  S.arrow = null; arrowMesh.visible = false;
  S.marks.forEach(function(m){ scene.remove(m); }); S.marks = [];
  boardGroup.position.z = S.tz;
  newWind(); hud();
  el('menu').classList.add('hide'); el('over').classList.add('hide');
}
function gameOver(){
  S.phase = 'over';
  if (S.score > save.best) save.best = S.score;
  persist(); hud();
  el('ov-text').textContent = 'कुल ' + Math.floor(S.score) + ' अंक, लेवल ' + S.level + ', ' + S.hits + '/' + S.shots + ' निशाने लगे। सबसे अच्छा: ' + Math.floor(save.best) + '।';
  el('over').classList.remove('hide');
}
function levelUp(){
  S.level++; S.need = 30 + 20*(S.level-1); S.prog = 0;
  S.tz = Math.min(12, 7.2 + 0.6*(S.level-1));
  boardGroup.position.z = S.tz;
  if (S.lives < 3) S.lives++;
  if (S.level > save.level) save.level = S.level;
  newWind(); persist(); hud();
  showToast('लेवल ' + S.level + '!');
}
function shoot(){
  if (S.phase !== 'play' || S.flying > 0) return;
  S.shots++;
  S.landX = S.aimX + S.wind*FLIGHT*2.0;
  S.landY = S.aimY;
  S.flying = FLIGHT;
  arrowMesh.visible = true;
  S.arrow = { x0:0.02, y0:1.02, z0:0.40 };
  arrowMesh.position.set(S.arrow.x0, S.arrow.y0, S.arrow.z0);
  arrowMesh.rotation.set(0,0,0);
  var dx = S.landX - S.arrow.x0, dy = S.landY - S.arrow.y0, dz = S.tz - S.arrow.z0;
  arrowMesh.rotation.y = Math.atan2(dx, dz);
  arrowMesh.rotation.x = -Math.atan2(dy, Math.sqrt(dx*dx + dz*dz));
}
function land(){
  arrowMesh.visible = false;
  var d = Math.sqrt(S.landX*S.landX + (S.landY-BOARD_Y)*(S.landY-BOARD_Y));
  var pts = scoreFor(d);
  if (pts > 0){
    S.hits++; S.score += pts; S.prog += pts;
    showToast(pts === 10 ? 'बुल्सआई! +10' : (pts >= 5 ? '+' + pts + ' अंक' : '+' + pts));
    var mk = arrowMesh.clone(true);
    mk.visible = true;
    mk.position.set(S.landX, S.landY, S.tz - 0.18);
    mk.rotation.set(0,0,0);
    scene.add(mk); S.marks.push(mk);
    if (S.marks.length > 6){ scene.remove(S.marks.shift()); }
    hud();
    if (S.prog >= S.need) levelUp();
  } else {
    S.lives--; S.shake = 0.35;
    showToast(S.lives > 0 ? 'चूक गए!' : 'तीर खत्म');
    hud();
    if (S.lives <= 0){ gameOver(); }
  }
}

function step(dt){
  S.t += dt;
  if (S.toastT > 0){ S.toastT -= dt; if (S.toastT <= 0) el('toast').classList.remove('on'); }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt*1.1);

  for (var ci=0; ci<clouds.length; ci++){
    var cl = clouds[ci];
    cl.position.z -= cl.userData.v*dt;
    if (cl.position.z < 12) cl.position.z = 70 + Math.random()*20;
  }

  if (S.flying > 0){
    S.flying -= dt;
    var p = 1 - Math.max(0, S.flying)/FLIGHT;
    arrowMesh.position.set(
      S.arrow.x0 + (S.landX - S.arrow.x0)*p,
      S.arrow.y0 + (S.landY - S.arrow.y0)*p + Math.sin(p*Math.PI)*0.16,
      S.arrow.z0 + (S.tz - S.arrow.z0)*p
    );
    if (S.flying <= 0) land();
  }

  if (S.phase === 'play' && S.flying <= 0){
    S.swayT += dt*swaySp();
    S.aimX = Math.sin(S.swayT)*ampX();
    S.aimY = BOARD_Y + Math.sin(S.swayT*0.77 + 1.1)*ampY();
  }
  reticle.position.set(S.aimX, S.aimY, S.tz - 0.22);
  reticle.rotation.z = S.t*0.6;

  camera.position.x = -0.80 + (Math.random()-0.5)*S.shake*0.25;
  camera.position.y = 2.25 + (Math.random()-0.5)*S.shake*0.25;
  camera.lookAt(-0.02, 1.42, 8);
  hud();
}

function loop(ts){
  requestAnimationFrame(loop);
  var dt = loop.last ? Math.min(0.05, (ts - loop.last)/1000) : 0.016;
  loop.last = ts;
  if (!S.frozen) step(dt);
  renderer.render(scene, camera);
}

cv.addEventListener('pointerdown', function(e){ if (e) e.preventDefault(); shoot(); });
window.addEventListener('keydown', function(e){ if (e.code === 'Space' || e.code === 'Enter'){ e.preventDefault(); shoot(); } });
el('btn-play').addEventListener('click', function(e){ e.stopPropagation(); start(); });
el('btn-retry').addEventListener('click', function(e){ e.stopPropagation(); start(); });

resize();
el('m-best').textContent = Math.floor(save.best);
el('m-lvl').textContent = save.level;
hud();
requestAnimationFrame(loop);

window.__tr = {
  state: S,
  start: start,
  tick: function(dt, n){ for (var i=0;i<(n||1);i++) step(dt||0.016); },
  freeze: function(v){ S.frozen = !!v; },
  shoot: shoot,
  land: land,
  scoreFor: scoreFor,
  aimAt: function(x, y){ S.aimX = x; S.aimY = BOARD_Y + y; },
  project: function(x,y,z){ var v = new T.Vector3(x,y,z).project(camera); return { x:v.x, y:v.y }; },
  camera: camera,
  scene: scene,
  board: boardGroup,
  reticle: reticle
};
})();
