(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_sheru_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, coins:0 };
try { var s = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s.best||0; save.coins = s.coins||0; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var LANES = [-2.3, 0, 2.3];
var S = { phase:'menu', lane:1, x:0, y:0, vy:0, jumping:false, lives:3, coins:0,
          dist:0, speed:11, level:1, t:0, roarCd:0, inv:0 };

// ---------- renderer ----------
var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.background = new T.Color(0x1b1410);
scene.fog = new T.Fog(0x1b1410, 26, 70);

var camera = new T.PerspectiveCamera(58, 1, 0.1, 200);
camera.position.set(0, 6.4, 11.6);
camera.lookAt(0, 0.7, -6.5);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w,h,false); camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

scene.add(new T.HemisphereLight(0xffd9a0, 0x2a1c12, 0.9));
var sun = new T.DirectionalLight(0xfff0d0, 1.2);
sun.position.set(-8, 18, 10); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-16; sun.shadow.camera.right=16; sun.shadow.camera.top=20; sun.shadow.camera.bottom=-20;
sun.shadow.camera.far = 60;
scene.add(sun);
var warm = new T.PointLight(0xff8a3c, 0.6, 40); warm.position.set(6,6,-10); scene.add(warm);

// ---------- ground ----------
function groundTex(){
  var c = document.createElement('canvas'); c.width=c.height=256;
  var g = c.getContext('2d');
  g.fillStyle='#3a2a1c'; g.fillRect(0,0,256,256);
  g.fillStyle='#4a3722';
  for (var i=0;i<90;i++){ g.fillRect(Math.random()*256, Math.random()*256, 6, 3); }
  g.strokeStyle='rgba(255,200,140,.10)'; g.lineWidth=2;
  for (var k=0;k<=4;k++){ var p=k*64; g.beginPath(); g.moveTo(0,p); g.lineTo(256,p); g.stroke(); }
  var t = new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(4,24); return t;
}
var ground = new T.Mesh(new T.PlaneGeometry(60, 200), new T.MeshStandardMaterial({ map:groundTex(), roughness:1 }));
ground.rotation.x = -Math.PI/2; ground.position.z = -70; ground.receiveShadow = true; scene.add(ground);

LANES.forEach(function(x,i){
  var m = new T.Mesh(new T.PlaneGeometry(2.0, 200), new T.MeshStandardMaterial({ color: i===1?0x5a4228:0x4a3520, roughness:1 }));
  m.rotation.x = -Math.PI/2; m.position.set(x, 0.01, -70); scene.add(m);
});

// ---------- lion ----------
var lion = new T.Group();
var furMat = new T.MeshStandardMaterial({ color:0xd99a3a, roughness:0.85 });
var maneMat = new T.MeshStandardMaterial({ color:0x8a4a1a, roughness:0.9 });
var body = new T.Mesh(new T.BoxGeometry(1.1, 0.85, 2.0), furMat);
body.position.y = 0.95; body.castShadow = true; lion.add(body);
var head = new T.Mesh(new T.SphereGeometry(0.52, 18, 14), furMat);
head.position.set(0, 1.35, -1.05); head.castShadow = true; lion.add(head);
var mane = new T.Mesh(new T.SphereGeometry(0.74, 18, 14), maneMat);
mane.position.set(0, 1.32, -0.86); mane.scale.set(1,1,0.6); mane.castShadow = true; lion.add(mane);
var muzzle = new T.Mesh(new T.BoxGeometry(0.34,0.26,0.3), new T.MeshStandardMaterial({color:0xe8c08a, roughness:0.8}));
muzzle.position.set(0, 1.24, -1.48); lion.add(muzzle);
[-0.18,0.18].forEach(function(dx){
  var ear = new T.Mesh(new T.ConeGeometry(0.13,0.22,8), maneMat);
  ear.position.set(dx, 1.78, -0.95); lion.add(ear);
  var eye = new T.Mesh(new T.SphereGeometry(0.07,8,6), new T.MeshStandardMaterial({color:0x1a1208}));
  eye.position.set(dx*0.9, 1.45, -1.44); lion.add(eye);
});
var legs = [];
[[-0.42,-0.72],[0.42,-0.72],[-0.42,0.72],[0.42,0.72]].forEach(function(p){
  var l = new T.Mesh(new T.BoxGeometry(0.24,0.62,0.24), furMat);
  l.position.set(p[0], 0.31, p[1]); l.castShadow = true; lion.add(l); legs.push(l);
});
var tail = new T.Mesh(new T.CylinderGeometry(0.07,0.05,0.9,8), furMat);
tail.position.set(0, 1.15, 1.05); tail.rotation.x = 0.9; lion.add(tail);
scene.add(lion);

// ---------- objects ----------
var obstacles = [], coinObjs = [], hunters = [];
var rockGeo = new T.DodecahedronGeometry(0.62, 0);
var rockMat = new T.MeshStandardMaterial({ color:0x6b6660, roughness:1, flatShading:true });
var logGeo = new T.CylinderGeometry(0.3,0.3,2.0,10);
var logMat = new T.MeshStandardMaterial({ color:0x6a4426, roughness:1 });
var coinGeo = new T.TorusGeometry(0.28, 0.1, 8, 16);
var coinMat = new T.MeshStandardMaterial({ color:0xffcf5a, emissive:0x6a4a00, metalness:0.7, roughness:0.35 });
var hunterMat = new T.MeshStandardMaterial({ color:0x8a2c2c, roughness:0.8 });

function spawnObstacle(z, lane){
  if (lane === undefined) lane = Math.floor(Math.random()*3);
  var isLog = Math.random() < 0.35;
  var g = new T.Group();
  if (isLog){
    var m = new T.Mesh(logGeo, logMat); m.rotation.z = Math.PI/2; m.position.y = 0.42; m.castShadow = true; g.add(m);
    g.userData.h = 0.85;
  } else {
    var r = new T.Mesh(rockGeo, rockMat); r.position.y = 0.55; r.castShadow = true; r.scale.setScalar(0.8+Math.random()*0.5); g.add(r);
    g.userData.h = 1.15;
  }
  g.position.set(LANES[lane], 0, z);
  g.userData.lane = lane;
  scene.add(g); obstacles.push(g);
}
function spawnCoin(z, lane){
  if (lane === undefined) lane = Math.floor(Math.random()*3);
  var m = new T.Mesh(coinGeo, coinMat);
  m.position.set(LANES[lane], 1.05, z);
  m.userData.lane = lane;
  scene.add(m); coinObjs.push(m);
}
function spawnHunter(z, lane){
  if (lane === undefined) lane = Math.floor(Math.random()*3);
  var g = new T.Group();
  var b = new T.Mesh(new T.CylinderGeometry(0.32,0.4,1.1,10), hunterMat); b.position.y = 0.9; b.castShadow = true; g.add(b);
  var h = new T.Mesh(new T.SphereGeometry(0.26,12,10), new T.MeshStandardMaterial({color:0xc9a06a, roughness:0.8})); h.position.y = 1.6; h.castShadow = true; g.add(h);
  var hat = new T.Mesh(new T.CylinderGeometry(0.42,0.42,0.1,10), new T.MeshStandardMaterial({color:0x3a2a1a})); hat.position.y = 1.82; g.add(hat);
  g.position.set(LANES[lane], 0, z);
  g.userData.lane = lane; g.userData.fled = 0;
  scene.add(g); hunters.push(g);
}

// ---------- helpers ----------
function updateHud(){
  var hearts = '';
  for (var i=0;i<S.lives;i++) hearts += '❤';
  el('lives').textContent = hearts || '—';
  el('dist').textContent = Math.floor(S.dist) + ' मी';
  el('coins').textContent = '🪙 ' + S.coins;
  el('lvl').textContent = 'लेवल ' + S.level;
  var rb = el('btn-roar');
  if (rb) rb.textContent = S.roarCd > 0 ? Math.ceil(S.roarCd) + 'से' : 'दहाड़';
}
function show(id){ ['menu','over'].forEach(function(k){ el(k).classList.add('hide'); }); if (id) el(id).classList.remove('hide'); }

function reset(){
  obstacles.forEach(function(o){ scene.remove(o); }); obstacles = [];
  coinObjs.forEach(function(c){ scene.remove(c); }); coinObjs = [];
  hunters.forEach(function(h){ scene.remove(h); }); hunters = [];
  S.lane=1; S.x=0; S.y=0; S.vy=0; S.jumping=false; S.lives=3; S.coins=0;
  S.dist=0; S.speed=11; S.level=1; S.roarCd=0; S.inv=0; S.t=0;
  updateHud();
}
function startGame(){ S.phase='play'; show(null); reset(); }

function gameOver(){
  S.phase='over';
  save.best = Math.max(save.best, Math.floor(S.dist));
  save.coins = Math.max(save.coins, S.coins);
  persist();
  el('ov-text').innerHTML = 'दूरी ' + Math.floor(S.dist) + ' मी · सिक्के ' + S.coins + '<br>सबसे दूर ' + save.best + ' मी';
  show('over');
}

// ---------- input ----------
function moveLane(d){
  if (S.phase!=='play') return;
  S.lane = Math.max(0, Math.min(2, S.lane + d));
}
function jump(){
  if (S.phase!=='play' || S.jumping) return;
  S.jumping = true; S.vy = 7.4;
}
function roar(){
  if (S.phase!=='play' || S.roarCd > 0) return;
  S.roarCd = 7;
  hunters.forEach(function(h){
    if (h.position.z > -24 && h.position.z < 2 && !h.userData.fled){ h.userData.fled = 1; S.coins += 3; }
  });
  updateHud();
}
el('btn-left').addEventListener('pointerdown', function(e){ e.preventDefault(); moveLane(-1); });
el('btn-right').addEventListener('pointerdown', function(e){ e.preventDefault(); moveLane(1); });
el('btn-jump').addEventListener('pointerdown', function(e){ e.preventDefault(); jump(); });
el('btn-roar').addEventListener('pointerdown', function(e){ e.preventDefault(); roar(); });
el('btn-play').onclick = startGame;
el('btn-retry').onclick = startGame;
window.addEventListener('keydown', function(e){
  if (e.key==='ArrowLeft'||e.key==='a') moveLane(-1);
  if (e.key==='ArrowRight'||e.key==='d') moveLane(1);
  if (e.key==='ArrowUp'||e.key===' '||e.key==='w') jump();
  if (e.key==='r') roar();
});
var sx=0, sy=0, st=0;
cv.addEventListener('touchstart', function(e){ var t=e.changedTouches[0]; sx=t.clientX; sy=t.clientY; st=Date.now(); }, {passive:true});
cv.addEventListener('touchend', function(e){
  var t=e.changedTouches[0]; var dx=t.clientX-sx, dy=t.clientY-sy;
  if (Date.now()-st > 700) return;
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 30) moveLane(dx>0?1:-1);
  else if (dy < -30) jump();
}, {passive:true});

// ---------- loop ----------
var spawnZ = -55, last = 0, spawnTimer = 0;
function step(dt){
  S.t += dt;
  if (S.roarCd > 0) S.roarCd = Math.max(0, S.roarCd - dt);

  S.speed = 11 + Math.min(16, S.dist/60);
  S.level = 1 + Math.floor(S.dist/350);
  S.dist += S.speed * dt * 0.35;

  var tx = LANES[S.lane];
  S.x += (tx - S.x) * Math.min(1, dt*12);

  if (S.jumping){
    S.vy -= 20*dt; S.y += S.vy*dt;
    if (S.y <= 0){ S.y = 0; S.vy = 0; S.jumping = false; }
  }
  lion.position.set(S.x, S.y, 0);
lion.scale.setScalar(0.92);
  lion.rotation.z = (tx - S.x) * 0.25;
  var g = Math.sin(S.t*14) * 0.35;
  legs[0].rotation.x = g; legs[3].rotation.x = g;
  legs[1].rotation.x = -g; legs[2].rotation.x = -g;
  tail.rotation.z = Math.sin(S.t*6)*0.25;

  var move = S.speed*dt;
  if (S.inv > 0) S.inv -= dt;

  spawnTimer -= dt;
  if (spawnTimer <= 0){
    spawnTimer = Math.max(0.42, 1.15 - S.level*0.06);
    var r = Math.random();
    if (r < 0.45) spawnObstacle(spawnZ);
    else if (r < 0.82) { spawnCoin(spawnZ); if (Math.random()<0.5) spawnCoin(spawnZ-2.2); }
    else spawnHunter(spawnZ);
  }

  var i, o;
  for (i=obstacles.length-1;i>=0;i--){
    o = obstacles[i]; o.position.z += move;
    if (Math.abs(o.position.z) < 1.0 && o.userData.lane === S.lane && S.y < o.userData.h && S.inv <= 0){
      S.lives--; S.inv = 1.1;
      if (S.lives <= 0){ updateHud(); gameOver(); return; }
    }
    if (o.position.z > 8){ scene.remove(o); obstacles.splice(i,1); }
  }
  for (i=coinObjs.length-1;i>=0;i--){
    var c = coinObjs[i]; c.position.z += move; c.rotation.y += dt*4;
    if (Math.abs(c.position.z) < 1.1 && c.userData.lane === S.lane && S.y < 1.6){
      S.coins++; scene.remove(c); coinObjs.splice(i,1); continue;
    }
    if (c.position.z > 8){ scene.remove(c); coinObjs.splice(i,1); }
  }
  for (i=hunters.length-1;i>=0;i--){
    var h = hunters[i];
    if (h.userData.fled){ h.position.z += move*1.6; h.position.x += dt*3; h.rotation.y += dt*6; }
    else {
      h.position.z += move;
      if (Math.abs(h.position.z) < 1.0 && h.userData.lane === S.lane && S.y < 1.1 && S.inv <= 0){
        S.lives--; S.inv = 1.1;
        if (S.lives <= 0){ updateHud(); gameOver(); return; }
      }
    }
    if (h.position.z > 10){ scene.remove(h); hunters.splice(i,1); }
  }
  updateHud();
}

function frame(now){
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (now-last)/1000 || 0.016); last = now;
  if (S.phase === 'play') step(dt);
  else { S.t += dt; lion.rotation.z *= 0.9; }
  camera.position.x += (S.x*0.55 - camera.position.x) * Math.min(1, dt*3);
  camera.lookAt(S.x*0.35, 0.7, -6.5);
  renderer.render(scene, camera);
}

window.__sh3 = {
  get state(){ return { phase:S.phase, dist:+S.dist.toFixed(1), coins:S.coins, lives:S.lives, lane:S.lane,
    y:+S.y.toFixed(2), jumping:S.jumping, obstacles:obstacles.length, coinsOnTrack:coinObjs.length,
    hunters:hunters.length, level:S.level, speed:+S.speed.toFixed(1) }; },
  start: startGame, lane: moveLane, jump: jump, roar: roar,
  spawn: function(kind, lane, z){
    if (kind==='obs') spawnObstacle(z, lane);
    else if (kind==='coin') spawnCoin(z, lane);
    else spawnHunter(z, lane);
  },
  hurt: function(){ S.lives--; updateHud(); if (S.lives<=0) gameOver(); }
};

resize();
el('m-best').textContent = save.best;
el('m-coins').textContent = save.coins;
show('menu');
updateHud();
requestAnimationFrame(frame);
})();
