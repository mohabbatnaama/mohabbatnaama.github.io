(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_chidiya_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, pipes:0 };
try { var s = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s.best||0; save.pipes = s.pipes||0; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var S = { phase:'menu', y:0, vy:0, lives:3, score:0, pipes:0, speed:6.5, level:1, t:0, inv:0, gap:4.6, dist:0 };

// ---------- renderer ----------
var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.background = new T.Color(0x9ec9e8);
scene.fog = new T.Fog(0xbcd9ee, 40, 120);

var camera = new T.PerspectiveCamera(52, 1, 0.1, 400);
camera.position.set(0, 0.2, 22);
camera.lookAt(0, 0, 0);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w,h,false); camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---------- आसमान ----------
(function sky(){
  var c = document.createElement('canvas'); c.width=8; c.height=256;
  var g = c.getContext('2d');
  var grad = g.createLinearGradient(0,0,0,256);
  grad.addColorStop(0,'#2f6ea8');
  grad.addColorStop(0.45,'#6fa8cf');
  grad.addColorStop(0.75,'#bcd9ee');
  grad.addColorStop(1,'#f0d9b0');
  g.fillStyle = grad; g.fillRect(0,0,8,256);
  var dome = new T.Mesh(new T.SphereGeometry(200, 24, 16),
    new T.MeshBasicMaterial({ map:new T.CanvasTexture(c), side:T.BackSide, fog:false }));
  scene.add(dome);
})();

// ---------- रोशनी ----------
scene.add(new T.HemisphereLight(0xdff0ff, 0x5a6a3a, 0.9));
var sun = new T.DirectionalLight(0xfff2d0, 1.3);
sun.position.set(-14, 18, 12); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-24; sun.shadow.camera.right=24; sun.shadow.camera.top=18; sun.shadow.camera.bottom=-18;
sun.shadow.camera.far = 80;
scene.add(sun);

// ---------- ज़मीन, पहाड़, बादल ----------
function groundTex(){
  var c = document.createElement('canvas'); c.width=c.height=256; var g=c.getContext('2d');
  g.fillStyle='#4d7a3a'; g.fillRect(0,0,256,256);
  for (var i=0;i<260;i++){ g.fillStyle=['#568540','#436a33','#5f8f46'][i%3]; g.fillRect(Math.random()*256, Math.random()*256, 6, 4); }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(6,2); return t;
}
var ground = new T.Mesh(new T.BoxGeometry(120, 1.2, 24), new T.MeshStandardMaterial({ map:groundTex(), roughness:1 }));
ground.position.set(0, -8.6, 0); ground.receiveShadow = true; scene.add(ground);

// दूर के पहाड़ (दो परतें)
function mountains(z, color, height, count, spread){
  var mat = new T.MeshStandardMaterial({ color:color, roughness:1, flatShading:true });
  for (var i=0;i<count;i++){
    var h = height*(0.6+Math.random()*0.8);
    var m = new T.Mesh(new T.ConeGeometry(h*0.9, h, 5), mat);
    m.position.set(-spread/2 + i*(spread/count) + Math.random()*8, -8.4 + h/2, z - Math.random()*14);
    scene.add(m);
  }
}
mountains(-78, 0x7fa2c2, 9, 14, 220);
mountains(-52, 0x5f86a2, 6.5, 12, 200);

// बादल
var clouds = [];
function makeCloud(x, y, z, sc){
  var g = new T.Group();
  var mat = new T.MeshStandardMaterial({ color:0xffffff, roughness:1, transparent:true, opacity:0.95 });
  for (var i=0;i<4;i++){
    var b = new T.Mesh(new T.SphereGeometry(1.1, 10, 8), mat);
    b.position.set((i-1.5)*1.2 + Math.random()*0.5, Math.random()*0.5, Math.random()*0.6);
    b.scale.setScalar(0.8 + Math.random()*0.5);
    g.add(b);
  }
  g.position.set(x, y, z); g.scale.setScalar(sc);
  scene.add(g); clouds.push(g);
}
for (var ci=0; ci<10; ci++) makeCloud(-45 + Math.random()*90, 3 + Math.random()*12, -42 - Math.random()*45, 0.8 + Math.random()*0.9);

// नीचे पेड़ (स्क्रॉल होंगे)
var trees = [];
function makeTree(x){
  var g = new T.Group();
  var tr = new T.Mesh(new T.CylinderGeometry(0.16,0.24,1.5,7), new T.MeshStandardMaterial({color:0x5a3d22, roughness:1}));
  tr.position.y = 0.75; tr.castShadow = true; g.add(tr);
  var mat = new T.MeshStandardMaterial({ color:[0x2f6b34,0x275c2c,0x3a7a3e][Math.floor(Math.random()*3)], roughness:1, flatShading:true });
  for (var i=0;i<3;i++){
    var b = new T.Mesh(new T.SphereGeometry(0.8, 9, 7), mat);
    b.position.set((Math.random()-0.5)*0.9, 1.7 + Math.random()*0.8, (Math.random()-0.5)*0.9);
    b.scale.setScalar(0.75+Math.random()*0.5); b.castShadow = true; g.add(b);
  }
  g.position.set(x, -8, -3 - Math.random()*6);
  scene.add(g); trees.push(g);
}
for (var ti=0; ti<16; ti++) makeTree(-45 + ti*6 + Math.random()*3);

// ---------- चिड़िया ----------
var bird = new T.Group();
var bodyMat = new T.MeshStandardMaterial({ color:0xf2c14e, roughness:0.7 });
var wingMat = new T.MeshStandardMaterial({ color:0xe0a52f, roughness:0.75 });
var beakMat = new T.MeshStandardMaterial({ color:0xe2662a, roughness:0.6 });
var eyeMat  = new T.MeshStandardMaterial({ color:0x1a1208, roughness:0.3 });
var body = new T.Mesh(new T.SphereGeometry(0.62, 18, 14), bodyMat);
body.scale.set(1.15, 0.95, 0.95); body.castShadow = true; bird.add(body);
var head = new T.Mesh(new T.SphereGeometry(0.4, 16, 12), bodyMat);
head.position.set(0.52, 0.3, 0); head.castShadow = true; bird.add(head);
var beak = new T.Mesh(new T.ConeGeometry(0.16, 0.42, 8), beakMat);
beak.rotation.z = -Math.PI/2; beak.position.set(0.92, 0.26, 0); bird.add(beak);
[-0.16, 0.16].forEach(function(dz){
  var eye = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), eyeMat);
  eye.position.set(0.74, 0.42, dz); bird.add(eye);
});
var wings = [];
[-0.34, 0.34].forEach(function(dz){
  var w = new T.Mesh(new T.BoxGeometry(0.7, 0.12, 0.62), wingMat);
  w.position.set(-0.05, 0.05, dz); w.castShadow = true;
  w.rotation.x = dz > 0 ? -0.3 : 0.3;
  bird.add(w); wings.push(w);
});
var tail = new T.Mesh(new T.ConeGeometry(0.28, 0.7, 6), wingMat);
tail.rotation.z = Math.PI/2; tail.position.set(-0.85, 0.1, 0); tail.scale.set(1, 1, 0.5); bird.add(tail);
bird.position.set(-3.2, 0, 0);
bird.scale.setScalar(1.25);
scene.add(bird);

// ---------- नलियाँ ----------
var pipes = [];
var pipeMat = new T.MeshStandardMaterial({ color:0x3fa34d, roughness:0.6, metalness:0.1 });
var pipeCapMat = new T.MeshStandardMaterial({ color:0x2f7d3a, roughness:0.6 });
function spawnPipe(x){
  var gapY = -1.6 + Math.random()*3.6;
  var gap = S.gap;
  var g = new T.Group();
  var topH = 9, botH = 9;
  var top = new T.Mesh(new T.CylinderGeometry(0.85, 0.85, topH, 14), pipeMat);
  top.position.y = gapY + gap/2 + topH/2; top.castShadow = true; g.add(top);
  var bot = new T.Mesh(new T.CylinderGeometry(0.85, 0.85, botH, 14), pipeMat);
  bot.position.y = gapY - gap/2 - botH/2; bot.castShadow = true; g.add(bot);
  var capT = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 0.5, 14), pipeCapMat);
  capT.position.y = gapY + gap/2 + 0.25; g.add(capT);
  var capB = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 0.5, 14), pipeCapMat);
  capB.position.y = gapY - gap/2 - 0.25; g.add(capB);
  g.position.set(x, 0, 0);
  g.userData = { gapY: gapY, gap: gap, passed: false };
  scene.add(g); pipes.push(g);
}

// ---------- helpers ----------
function updateHud(){
  var hearts = ''; for (var i=0;i<S.lives;i++) hearts += '❤';
  el('lives').textContent = hearts || '—';
  el('score').textContent = S.score;
  el('best').textContent = 'अच्छा ' + save.best;
  el('lvl').textContent = 'लेवल ' + S.level + ' · ' + S.pipes + ' नलियाँ';
}
function show(id){ ['menu','over'].forEach(function(k){ el(k).classList.add('hide'); }); if (id) el(id).classList.remove('hide'); }

function reset(){
  pipes.forEach(function(p){ scene.remove(p); }); pipes = [];
  S.y = 0.6; S.vy = 0; S.lives = 3; S.score = 0; S.pipes = 0; S.speed = 6.5; S.level = 1;
  S.inv = 0; S.gap = 4.6; S.t = 0; S.dist = 0;
  spawnTimer = 0.6;
  updateHud();
}
function startGame(){ S.phase='play'; show(null); reset(); }
function gameOver(){
  S.phase='over';
  save.best = Math.max(save.best, S.score);
  save.pipes = Math.max(save.pipes, S.pipes);
  persist();
  el('ov-text').innerHTML = 'अंक ' + S.score + ' · नलियाँ ' + S.pipes + '<br>सबसे अच्छा ' + save.best;
  show('over');
}

function flap(){
  if (S.phase === 'menu') { startGame(); return; }
  if (S.phase !== 'play') return;
  S.vy = 7.4;
}

// ---------- input ----------
el('btn-play').onclick = function(e){ e.stopPropagation(); startGame(); };
el('btn-retry').onclick = function(e){ e.stopPropagation(); startGame(); };
window.addEventListener('keydown', function(e){ if (e.key===' '||e.key==='ArrowUp'||e.key==='w') { e.preventDefault(); flap(); } });
window.addEventListener('pointerdown', function(e){
  if (S.phase === 'play') flap();
});

// ---------- loop ----------
var spawnTimer = 0.6, last = 0, wingT = 0;
function step(dt){
  S.t += dt;
  if (S.inv > 0) S.inv -= dt;

  S.level = 1 + Math.floor(S.pipes/8);
  S.speed = 6.5 + Math.min(7, S.pipes*0.18);
  S.gap = Math.max(3.0, 4.6 - S.pipes*0.04);
  S.dist += S.speed*dt;

  // उड़ान
  S.vy -= 20*dt;
  S.y += S.vy*dt;
  if (S.y > 7.2) { S.y = 7.2; S.vy = Math.min(S.vy, 0); }
  if (S.y < -7.2) { S.y = -7.2; hitGround(); }
  bird.position.y = S.y;
  bird.rotation.z = Math.max(-0.6, Math.min(0.6, -S.vy*0.06));

  // पंख
  wingT += dt*(S.vy > 1 ? 26 : 12);
  wings[0].rotation.x = -0.3 - Math.sin(wingT)*0.7;
  wings[1].rotation.x =  0.3 + Math.sin(wingT)*0.7;

  var move = S.speed*dt;

  // बादल और पेड़ धीरे सरकें (गहराई का एहसास)
  clouds.forEach(function(c){
    c.position.x -= move*0.12;
    if (c.position.x < -60) { c.position.x = 60; c.position.y = 3 + Math.random()*12; }
  });
  trees.forEach(function(t){
    t.position.x -= move*0.55;
    if (t.position.x < -50) { t.position.x = 50; t.position.z = -3 - Math.random()*6; }
  });

  // नलियाँ
  spawnTimer -= dt;
  if (spawnTimer <= 0){
    spawnTimer = Math.max(1.5, 2.6 - S.pipes*0.04);
    spawnPipe(8.5);
  }
  for (var i=pipes.length-1;i>=0;i--){
    var p = pipes[i];
    p.position.x -= move;
    var d = p.userData;
    // निकल गया?
    if (!d.passed && p.position.x < -3.2){
      d.passed = true; S.pipes++; S.score++;
      updateHud();
    }
    // टक्कर
    if (S.inv <= 0 && Math.abs(p.position.x - bird.position.x) < 1.2){
      var dy = S.y - d.gapY;
      if (Math.abs(dy) > d.gap/2 - 0.35) { hitPipe(); }
    }
    if (p.position.x < -14){ scene.remove(p); pipes.splice(i,1); }
  }
  updateHud();
}

function hitPipe(){
  S.lives--; S.inv = 1.2; S.vy = 3.2;
  if (S.lives <= 0){ updateHud(); gameOver(); }
  else updateHud();
}
function hitGround(){
  S.lives--; S.inv = 1.2; S.y = -7.0; S.vy = 6.0;
  if (S.lives <= 0){ updateHud(); gameOver(); }
  else updateHud();
}

function frame(now){
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (now-last)/1000 || 0.016); last = now;
  if (S.phase === 'play') step(dt);
  else { S.t += dt; wings[0].rotation.x = -0.3 - Math.sin(S.t*6)*0.35; wings[1].rotation.x = 0.3 + Math.sin(S.t*6)*0.35; }
  // हल्का कैमरा हिले
  camera.position.y = 0.4 + (S.phase==='play' ? Math.max(-0.6, Math.min(0.6, S.y*0.06)) : 0);
  renderer.render(scene, camera);
}

window.__cd = {
  get state(){ return { phase:S.phase, y:+S.y.toFixed(2), vy:+S.vy.toFixed(2), lives:S.lives, score:S.score,
    pipes:S.pipes, level:S.level, speed:+S.speed.toFixed(2), gap:+S.gap.toFixed(2), onScreen:pipes.length }; },
  start: startGame, flap: flap,
  spawn: function(x){ spawnPipe(x); },
  hurt: function(){ hitPipe(); }
};

resize();
el('m-best').textContent = save.best;
el('m-pipes').textContent = save.pipes;
show('menu');
updateHud();
requestAnimationFrame(frame);
})();
