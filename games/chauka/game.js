(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_chauka_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, level:1 };
try { var s0 = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s0.best||0; save.level = s0.level||1; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var BALL_Z0 = 18.0, BALL_Y0 = 1.92, BOUNCE_Z = 8.0, HIT_Z = 1.1, PASS_Z = -1.35, BALL_R = 0.115;

var S = { phase:'menu', runs:0, wkts:3, level:1, need:12, balls:0, ball:null,
          nextT:0, swingT:0, toastT:0, t:0, shake:0, frozen:false };

/* ---------- textures ---------- */
function cvs(w,h){ var c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function grassTex(){
  var c=cvs(128,128), g=c.getContext('2d');
  g.fillStyle='#2b6d33'; g.fillRect(0,0,128,128);
  for (var i=0;i<2600;i++){
    g.fillStyle = Math.random()<0.5 ? 'rgba(30,92,44,.6)' : 'rgba(84,152,74,.32)';
    g.fillRect(Math.random()*128, Math.random()*128, 1.6, 1.6);
  }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(14,14); return t;
}
function pitchTex(){
  var c=cvs(64,256), g=c.getContext('2d');
  g.fillStyle='#b0925f'; g.fillRect(0,0,64,256);
  for (var i=0;i<1400;i++){
    g.fillStyle = Math.random()<0.5 ? 'rgba(142,120,82,.55)' : 'rgba(198,176,132,.45)';
    g.fillRect(Math.random()*64, Math.random()*256, 2, 2);
  }
  g.fillStyle='rgba(150,124,84,.35)'; g.fillRect(22,0,20,256);
  return new T.CanvasTexture(c);
}
function crowdTex(){
  var c=cvs(96,64), g=c.getContext('2d');
  g.fillStyle='#1b2b45'; g.fillRect(0,0,96,64);
  var cols=['#f2f2f2','#ffd166','#ef476f','#06d6a0','#118ab2','#f78c6b','#c0c7d1'];
  for (var i=0;i<420;i++){
    g.fillStyle=cols[Math.floor(Math.random()*cols.length)];
    g.globalAlpha=0.55+Math.random()*0.45;
    g.fillRect(Math.random()*96, Math.random()*64, 2.2, 2.2);
  }
  g.globalAlpha=1;
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(2,1); return t;
}
function skyTex(){
  var c=cvs(8,256), g=c.getContext('2d');
  var gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0.00,'#1a5591');
  gr.addColorStop(0.30,'#3f86c4');
  gr.addColorStop(0.55,'#6fb0dd');
  gr.addColorStop(0.78,'#a9d3ee');
  gr.addColorStop(1.00,'#dcecf7');
  g.fillStyle=gr; g.fillRect(0,0,8,256);
  return new T.CanvasTexture(c);
}
function boardTex(){
  var c=cvs(512,256), g=c.getContext('2d');
  g.fillStyle='#0d2036'; g.fillRect(0,0,512,256);
  g.strokeStyle='#2f6ea8'; g.lineWidth=8; g.strokeRect(6,6,500,244);
  g.textAlign='center';
  g.fillStyle='#ffe9b0'; g.font='bold 52px system-ui,sans-serif';
  g.fillText('मोहब्बत नामा', 256, 92);
  g.fillStyle='#8fd0ff'; g.font='bold 38px system-ui,sans-serif';
  g.fillText('स्टेडियम', 256, 150);
  g.fillStyle='#c3d6e8'; g.font='bold 30px system-ui,sans-serif';
  g.fillText('चौका 3D', 256, 208);
  return new T.CanvasTexture(c);
}

/* ---------- renderer ---------- */
var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.fog = new T.Fog(0xc4dff0, 55, 165);

var sky = new T.Mesh(new T.SphereGeometry(210, 24, 16),
  new T.MeshBasicMaterial({ map:skyTex(), side:T.BackSide, depthWrite:false, fog:false }));
scene.add(sky);

var camera = new T.PerspectiveCamera(50, 1, 0.1, 400);
camera.position.set(0, 3.3, -7.2);
camera.lookAt(0, 1.5, 7.0);

scene.add(new T.HemisphereLight(0xdff0ff, 0x2f5a2f, 0.70));
var sun = new T.DirectionalLight(0xfff2d8, 0.88);
sun.position.set(-12, 22, -6); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-14; sun.shadow.camera.right=14;
sun.shadow.camera.top=18; sun.shadow.camera.bottom=-8;
sun.shadow.camera.near=1; sun.shadow.camera.far=60;
scene.add(sun);
var fill = new T.DirectionalLight(0xbcd8ff, 0.26); fill.position.set(10, 8, 16); scene.add(fill);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

/* ---------- ground, pitch ---------- */
var ground = new T.Mesh(new T.CircleGeometry(75, 56),
  new T.MeshStandardMaterial({ map:grassTex(), roughness:1 }));
ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);

var pitch = new T.Mesh(new T.PlaneGeometry(2.9, 22),
  new T.MeshStandardMaterial({ map:pitchTex(), roughness:1 }));
pitch.rotation.x = -Math.PI/2; pitch.position.set(0, 0.012, 8.6); pitch.receiveShadow = true; scene.add(pitch);

var creaseMat = new T.MeshStandardMaterial({ color:0xf6f6f0, roughness:0.9 });
[-1.0, 17.4].forEach(function(z){
  var l = new T.Mesh(new T.BoxGeometry(2.9, 0.03, 0.09), creaseMat);
  l.position.set(0, 0.03, z); scene.add(l);
});
var line = new T.Mesh(new T.BoxGeometry(0.09, 0.03, 2.2), creaseMat);
line.position.set(-1.35, 0.03, 0.0); scene.add(line);
var line2 = line.clone(); line2.position.x = 1.35; scene.add(line2);

var hitLine = new T.Mesh(new T.BoxGeometry(2.9, 0.02, 0.07),
  new T.MeshBasicMaterial({ color:0xffe9b0, transparent:true, opacity:0.75 }));
hitLine.position.set(0, 0.035, HIT_Z); scene.add(hitLine);

var rope = new T.Mesh(new T.TorusGeometry(27, 0.22, 8, 72),
  new T.MeshStandardMaterial({ color:0xf4f4ee, roughness:0.8 }));
rope.rotation.x = Math.PI/2; rope.position.y = 0.16; scene.add(rope);

/* ---------- stands ---------- */
(function stands(){
  var cm = new T.MeshStandardMaterial({ map:crowdTex(), roughness:1 });
  var base = new T.MeshStandardMaterial({ color:0x3a4a63, roughness:1 });
  var seg = 40;
  for (var tier=0; tier<3; tier++){
    var r = 29.5 + tier*2.5, y = 1.0 + tier*1.25;
    for (var i=0;i<seg;i++){
      var a = i/seg*Math.PI*2;
      var bw = 5.0 + tier*0.85;
      var b = new T.Mesh(new T.BoxGeometry(bw, 1.25, 1.9), tier===1 ? cm : (tier===2 ? base : new T.MeshStandardMaterial({ color:0x4a5a74, roughness:1 })));
      b.position.set(Math.sin(a)*r, y, Math.cos(a)*r);
      b.rotation.y = a;
      scene.add(b);
    }
  }
  for (var t2=0;t2<3;t2++){
    var rr = 28.2 + t2*2.5;
    var ring = new T.Mesh(new T.CylinderGeometry(rr, rr, 0.12, 56, 1, true), base);
    ring.position.y = 0.42 + t2*1.25; scene.add(ring);
  }
})();

(function lights(){
  var poleM = new T.MeshStandardMaterial({ color:0x9aa7b4, roughness:0.7, metalness:0.3 });
  var lampM = new T.MeshStandardMaterial({ color:0xffffff, emissive:0xfff6d8, emissiveIntensity:0.9 });
  [[37,37],[-37,37],[37,-37],[-37,-37]].forEach(function(p){
    var g = new T.Group();
    var pole = new T.Mesh(new T.CylinderGeometry(0.32, 0.5, 22, 8), poleM);
    pole.position.y = 11; g.add(pole);
    var head = new T.Mesh(new T.BoxGeometry(3.6, 1.8, 0.45), lampM);
    head.position.y = 22.4; g.add(head);
    g.position.set(p[0], 0, p[1]);
    scene.add(g);
  });
})();

(function trees(){
  var trunkM = new T.MeshStandardMaterial({ color:0x6b4a2a, roughness:1 });
  var leafM = new T.MeshStandardMaterial({ color:0x2c6b32, roughness:1 });
  for (var i=0;i<34;i++){
    var a = i/34*Math.PI*2 + Math.random()*0.1;
    var r = 36 + Math.random()*8;
    var h = 4 + Math.random()*4;
    var g = new T.Group();
    var tr = new T.Mesh(new T.CylinderGeometry(0.3, 0.42, h*0.45, 6), trunkM);
    tr.position.y = h*0.22; g.add(tr);
    var lf = new T.Mesh(new T.ConeGeometry(1.5, h*0.85, 7), leafM);
    lf.position.y = h*0.62; g.add(lf);
    g.position.set(Math.sin(a)*r, 0, Math.cos(a)*r);
    scene.add(g);
  }
})();

(function board(){
  var b = new T.Mesh(new T.BoxGeometry(8, 4, 0.35),
    new T.MeshStandardMaterial({ map:boardTex(), roughness:0.6 }));
  b.position.set(0, 7.2, 34); b.rotation.y = Math.PI; scene.add(b);
  var legM = new T.MeshStandardMaterial({ color:0x3b4655, roughness:0.9 });
  [-3.2, 3.2].forEach(function(x){
    var leg = new T.Mesh(new T.BoxGeometry(0.4, 5.4, 0.4), legM);
    leg.position.set(x, 2.7, 34); scene.add(leg);
  });
})();

/* ---------- stumps ---------- */
var stumpGroup = new T.Group();
(function stumps(){
  var m = new T.MeshStandardMaterial({ color:0xf3ead2, roughness:0.8 });
  for (var i=-1;i<=1;i++){
    var s = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.75, 8), m);
    s.position.set(i*0.15, 0.375, 0); s.castShadow = true; stumpGroup.add(s);
  }
  var b1 = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.16, 6), m);
  b1.rotation.z = Math.PI/2; b1.position.set(0, 0.77, 0); stumpGroup.add(b1);
  stumpGroup.position.set(0, 0, -1.15);
  scene.add(stumpGroup);
})();

/* ---------- batsman ---------- */
var batsman = new T.Group();
var batG = null, armR = null;
(function buildBatsman(){
  var skin = new T.MeshStandardMaterial({ color:0xb9835a, roughness:0.85 });
  var jersey = new T.MeshStandardMaterial({ color:0x1c4fa1, roughness:0.85 });
  var pad = new T.MeshStandardMaterial({ color:0xf4f2e6, roughness:0.9 });
  var dark = new T.MeshStandardMaterial({ color:0x14243c, roughness:0.8 });
  var wood = new T.MeshStandardMaterial({ color:0xd9b878, roughness:0.7 });
  var grip = new T.MeshStandardMaterial({ color:0x2a2a2a, roughness:0.9 });
  function box(w,h,d,m,x,y,z){ var b=new T.Mesh(new T.BoxGeometry(w,h,d),m); b.position.set(x,y,z); b.castShadow=true; return b; }

  batsman.add(box(0.17,0.78,0.20, pad, -0.12, 0.40, 0));
  batsman.add(box(0.17,0.78,0.20, pad,  0.12, 0.40, 0));
  batsman.add(box(0.19,0.13,0.26, pad, -0.12, 0.06, 0.03));
  batsman.add(box(0.19,0.13,0.26, pad,  0.12, 0.06, 0.03));
  batsman.add(box(0.52,0.62,0.30, jersey, 0, 1.08, 0));
  batsman.add(box(0.54,0.08,0.32, pad, 0, 0.78, 0));
  batsman.add(box(0.13,0.30,0.15, jersey, -0.30, 1.18, 0.02));
  batsman.add(box(0.11,0.26,0.12, skin, -0.30, 0.92, 0.03));
  batsman.add(box(0.13,0.11,0.13, skin, 0, 1.44, 0.01));
  var head = new T.Mesh(new T.SphereGeometry(0.15, 14, 12), skin);
  head.position.set(0, 1.56, 0.01); head.castShadow = true; batsman.add(head);
  var helmet = new T.Mesh(new T.SphereGeometry(0.168, 14, 12), dark);
  helmet.position.set(0, 1.63, -0.02); helmet.scale.set(1, 0.88, 1.0); helmet.castShadow = true; batsman.add(helmet);
  batsman.add(box(0.30,0.045,0.17, dark, 0, 1.58, 0.16));
  batsman.add(box(0.24,0.11,0.035, new T.MeshStandardMaterial({ color:0x9aa7b4, roughness:0.5, metalness:0.5 }), 0, 1.50, 0.16));

  armR = new T.Group();
  armR.add(box(0.13,0.30,0.15, jersey, 0, -0.15, 0));
  armR.add(box(0.11,0.26,0.12, skin, 0, -0.43, 0.01));
  armR.position.set(0.30, 1.33, 0.03);
  armR.rotation.z = 0.25;
  batsman.add(armR);

  batG = new T.Group();
  var handle = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.36, 8), grip);
  handle.position.y = 0.18; batG.add(handle);
  var blade = new T.Mesh(new T.BoxGeometry(0.165, 0.72, 0.055), wood);
  blade.position.y = -0.34; blade.castShadow = true; batG.add(blade);
  var edge = new T.Mesh(new T.BoxGeometry(0.17, 0.72, 0.014), new T.MeshStandardMaterial({ color:0xb8934f, roughness:0.8 }));
  edge.position.set(0, -0.34, 0.034); batG.add(edge);
  batG.position.set(0.42, 1.04, 0.16);
  batG.rotation.z = -0.34;
  batG.rotation.x = 0.12;
  batsman.add(batG);

  batsman.position.set(0.50, 0, 0.25);
  batsman.rotation.y = -0.12;
  scene.add(batsman);
})();

/* ---------- bowler ---------- */
var bowler = new T.Group(), bowlArm = null;
(function buildBowler(){
  var skin = new T.MeshStandardMaterial({ color:0xb9835a, roughness:0.85 });
  var shirt = new T.MeshStandardMaterial({ color:0xe8e8e0, roughness:0.85 });
  var trouser = new T.MeshStandardMaterial({ color:0x1f2c44, roughness:0.9 });
  function box(w,h,d,m,x,y,z){ var b=new T.Mesh(new T.BoxGeometry(w,h,d),m); b.position.set(x,y,z); return b; }
  bowler.add(box(0.15,0.74,0.17, trouser, -0.11, 0.37, 0));
  bowler.add(box(0.15,0.74,0.17, trouser,  0.11, 0.37, 0));
  bowler.add(box(0.46,0.58,0.26, shirt, 0, 1.04, 0));
  var head = new T.Mesh(new T.SphereGeometry(0.14, 12, 10), skin);
  head.position.set(0, 1.48, 0); bowler.add(head);
  bowlArm = new T.Group();
  bowlArm.add(box(0.11,0.40,0.12, skin, 0, -0.20, 0));
  bowlArm.position.set(0.26, 1.26, 0);
  bowler.add(bowlArm);
  bowler.add(box(0.11,0.40,0.12, skin, -0.26, 1.06, 0));
  bowler.position.set(0.30, 0, 18.8);
  bowler.rotation.y = Math.PI;
  scene.add(bowler);
})();

/* far stumps */
(function farStumps(){
  var g2 = stumpGroup.clone();
  g2.position.set(0, 0, 17.4);
  scene.add(g2);
})();

/* fielders */
function makeFielder(x, z, shirtCol){
  var g = new T.Group();
  var skin = new T.MeshStandardMaterial({ color:0xb9835a, roughness:0.85 });
  var shirt = new T.MeshStandardMaterial({ color:shirtCol, roughness:0.85 });
  var trouser = new T.MeshStandardMaterial({ color:0x1f2c44, roughness:0.9 });
  function bx(w,h,d,m,px,py,pz){ var b=new T.Mesh(new T.BoxGeometry(w,h,d),m); b.position.set(px,py,pz); return b; }
  g.add(bx(0.15,0.72,0.17, trouser, -0.11, 0.36, 0));
  g.add(bx(0.15,0.72,0.17, trouser,  0.11, 0.36, 0));
  g.add(bx(0.44,0.56,0.25, shirt, 0, 1.02, 0));
  g.add(bx(0.11,0.40,0.12, skin, -0.26, 1.05, 0));
  g.add(bx(0.11,0.40,0.12, skin,  0.26, 1.05, 0));
  var hd = new T.Mesh(new T.SphereGeometry(0.135, 12, 10), skin);
  hd.position.set(0, 1.45, 0); g.add(hd);
  g.position.set(x, 0, z);
  g.lookAt(0, 0, 0);
  scene.add(g);
  return g;
}
makeFielder(-9, 11, 0xe8e8e0);
makeFielder(8.5, 14, 0xe8e8e0);
makeFielder(-5, 21, 0xe8e8e0);
makeFielder(11, 4, 0xe8e8e0);

/* ---------- ball ---------- */
var ballMesh = new T.Mesh(new T.SphereGeometry(BALL_R, 14, 12),
  new T.MeshStandardMaterial({ color:0xc0392b, roughness:0.5 }));
var seam = new T.Mesh(new T.TorusGeometry(BALL_R*0.99, 0.012, 6, 20),
  new T.MeshStandardMaterial({ color:0xf6f2e6, roughness:0.6 }));
seam.rotation.y = Math.PI/2; ballMesh.add(seam);
ballMesh.castShadow = true; ballMesh.visible = false; scene.add(ballMesh);

/* ---------- game logic ---------- */
function speed(){
  var v = 11.0 + 1.35*(S.level-1);
  if (S.level >= 3){
    var r = Math.random();
    if (r < 0.22) v *= 0.78;
    else if (r > 0.78) v *= 1.16;
  }
  return v;
}
function ballY(z){
  if (z >= BOUNCE_Z){
    var t = (BALL_Z0 - z)/(BALL_Z0 - BOUNCE_Z);
    if (t < 0) t = 0; if (t > 1) t = 1;
    return BALL_Y0 - (BALL_Y0 - BALL_R)*t*t;
  }
  var u = (BOUNCE_Z - z)/BOUNCE_Z;
  if (u < 0) u = 0;
  return BALL_R + 0.62*u*u;
}
function showToast(txt){
  var t = el('toast'); if(!t) return;
  t.textContent = txt; t.classList.add('on'); S.toastT = 0.95;
}
function hud(){
  el('score').textContent = S.runs;
  el('lvl').textContent = 'लेवल ' + S.level + ' · ' + Math.min(S.runs, S.need) + '/' + S.need + ' रन';
  el('best').textContent = 'सबसे अच्छा ' + save.best;
  var d = el('lives').children;
  for (var i=0;i<d.length;i++) d[i].className = i < S.wkts ? 'on' : '';
}
function releaseBall(sp){
  var v = sp || speed();
  S.ball = { x:0.06, y:BALL_Y0, z:BALL_Z0, v:v, hit:false, flyT:0, vx:0, vy:0, vz:0 };
  ballMesh.visible = true;
  ballMesh.position.set(S.ball.x, S.ball.y, S.ball.z);
  if (bowlArm) bowlArm.rotation.x = -1.5;
}
function nextBall(delay){
  S.ball = null; ballMesh.visible = false; S.nextT = delay;
  if (bowlArm) bowlArm.rotation.x = 0;
}
function out(){
  S.wkts--; showToast('आउट!'); S.shake = 0.28; hud();
  if (S.wkts <= 0){ gameOver(); return; }
  nextBall(0.95);
}
function gameOver(){
  S.phase = 'over';
  if (S.runs > save.best) save.best = S.runs;
  persist(); hud();
  el('ov-title').textContent = 'खेल खत्म';
  el('ov-text').textContent = 'कुल ' + S.runs + ' रन, लेवल ' + S.level + ' तक पहुँचे। सबसे अच्छा रन: ' + save.best + '।';
  el('over').classList.remove('hide');
}
function levelUp(){
  S.level++; S.need = 12 + 6*(S.level-1);
  if (S.wkts < 3) S.wkts++;
  if (S.level > save.level) save.level = S.level;
  persist(); hud(); showToast('लेवल ' + S.level + '!');
}
function hitBall(pts, msg){
  var b = S.ball; if (!b) return;
  b.hit = true; b.flyT = 0;
  b.vx = (Math.random()-0.5)*(2 + pts*0.5);
  b.vz = 6 + pts*1.5;
  b.vy = 3.4 + pts*0.95;
  S.runs += pts; S.balls++;
  showToast(msg + (pts>0 ? ' +' + pts : ''));
  if (pts >= 6) S.shake = 0.22;
  if (S.runs >= S.need) levelUp();
  hud();
}
function swing(){
  if (S.phase !== 'play') return;
  if (S.swingT <= 0) S.swingT = 0.30;
  var b = S.ball; if (!b || b.hit) return;
  var dz = Math.abs(b.z - HIT_Z);
  if (dz < 0.30) hitBall(6, 'छक्का!');
  else if (dz < 0.62) hitBall(4, 'चौका!');
  else if (dz < 0.98) hitBall(1, 'एक रन');
  else if (dz < 1.75) { b.hit = true; b.flyT = 0; b.vx=0; b.vz=-1.5; b.vy=1.2; showToast('चूक'); }
  else { S.shake = 0.2; out(); }
}
function start(){
  S.phase = 'play'; S.runs = 0; S.wkts = 3; S.level = 1; S.need = 12; S.balls = 0;
  S.ball = null; S.nextT = 0.7; S.swingT = 0; S.shake = 0; ballMesh.visible = false;
  el('menu').classList.add('hide'); el('over').classList.add('hide');
  hud();
}
function step(dt){
  S.t += dt;
  if (S.toastT > 0){ S.toastT -= dt; if (S.toastT <= 0) el('toast').classList.remove('on'); }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt*1.2);

  if (S.swingT > 0) S.swingT -= dt;
  var sw = S.swingT > 0 ? Math.sin((1 - S.swingT/0.30)*Math.PI) : 0;
  if (batG) batG.rotation.x = -2.3*sw;
  if (armR) armR.rotation.x = -1.5*sw;
  if (bowlArm && S.ball && !S.ball.hit) bowlArm.rotation.x = Math.max(-1.5, bowlArm.rotation.x + dt*2.2);

  if (S.phase !== 'play') return;

  if (!S.ball){
    if (S.nextT > 0){ S.nextT -= dt; if (S.nextT <= 0) releaseBall(); }
    return;
  }
  var b = S.ball;
  if (b.hit){
    b.flyT += dt;
    b.x += b.vx*dt; b.z += b.vz*dt; b.y += b.vy*dt; b.vy -= 15*dt;
    if (b.y < BALL_R){ b.y = BALL_R; b.vy *= -0.4; }
    ballMesh.position.set(b.x, b.y, b.z);
    if (b.flyT > 1.1) nextBall(0.85);
  } else {
    b.z -= b.v*dt; b.y = ballY(b.z);
    ballMesh.position.set(b.x, b.y, b.z);
    if (b.z < PASS_Z) out();
  }
  camera.position.x = (Math.random()-0.5)*S.shake*0.25;
}

function loop(ts){
  requestAnimationFrame(loop);
  var dt = loop.last ? Math.min(0.05, (ts - loop.last)/1000) : 0.016;
  loop.last = ts;
  if (!S.frozen) step(dt);
  renderer.render(scene, camera);
}

/* ---------- input ---------- */
function tap(e){ if (e) e.preventDefault(); swing(); }
cv.addEventListener('pointerdown', tap);
window.addEventListener('keydown', function(e){ if (e.code === 'Space' || e.code === 'Enter'){ e.preventDefault(); swing(); } });
el('btn-play').addEventListener('click', function(e){ e.stopPropagation(); start(); });
el('btn-retry').addEventListener('click', function(e){ e.stopPropagation(); start(); });

/* ---------- boot ---------- */
resize();
el('m-best').textContent = save.best;
el('m-lvl').textContent = save.level;
hud();
requestAnimationFrame(loop);

window.__ck = {
  state: S,
  start: start,
  tick: function(dt, n){ for (var i=0;i<(n||1);i++) step(dt||0.016); },
  freeze: function(v){ S.frozen = !!v; },
  release: function(sp){ S.ball = null; releaseBall(sp); },
  swing: swing,
  ball: function(){ return S.ball; },
  project: function(x,y,z){ var v = new T.Vector3(x,y,z).project(camera); return { x:v.x, y:v.y }; },
  camera: camera,
  scene: scene
};
})();
