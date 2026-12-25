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

var SKY_TOP = 0x1b2a3a, SKY_LOW = 0x6b5a44, FOG = 0x2a3240;

var scene = new T.Scene();
scene.background = new T.Color(SKY_LOW);
scene.fog = new T.Fog(FOG, 30, 88);

var camera = new T.PerspectiveCamera(58, 1, 0.1, 240);
camera.position.set(0, 3.9, 10.4);
camera.lookAt(0, 1.15, -6.5);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w,h,false); camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---------- sky dome ----------
(function sky(){
  var c = document.createElement('canvas'); c.width = 8; c.height = 256;
  var g = c.getContext('2d');
  var grad = g.createLinearGradient(0,0,0,256);
  grad.addColorStop(0, '#12202e');
  grad.addColorStop(0.45, '#2b3a48');
  grad.addColorStop(0.72, '#7a6248');
  grad.addColorStop(1, '#c79a5c');
  g.fillStyle = grad; g.fillRect(0,0,8,256);
  var tex = new T.CanvasTexture(c);
  var dome = new T.Mesh(new T.SphereGeometry(160, 24, 16), new T.MeshBasicMaterial({ map:tex, side:T.BackSide, fog:false }));
  scene.add(dome);
})();

// ---------- lights ----------
scene.add(new T.HemisphereLight(0xcfe0ff, 0x3a3020, 0.75));
var sun = new T.DirectionalLight(0xffd7a0, 1.35);
sun.position.set(-12, 20, 14); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-18; sun.shadow.camera.right=18; sun.shadow.camera.top=24; sun.shadow.camera.bottom=-24;
sun.shadow.camera.far = 80;
scene.add(sun);
var fill = new T.PointLight(0xff9a5a, 0.5, 60); fill.position.set(8, 8, -14); scene.add(fill);

// ---------- ground ----------
function groundTex(){
  var c = document.createElement('canvas'); c.width=c.height=256;
  var g = c.getContext('2d');
  g.fillStyle='#2f3a22'; g.fillRect(0,0,256,256);
  for (var i=0;i<420;i++){
    g.fillStyle = ['#39482a','#2a3320','#43522f','#4c5a35'][i%4];
    g.fillRect(Math.random()*256, Math.random()*256, 3+Math.random()*7, 2+Math.random()*5);
  }
  var t = new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(8,40); return t;
}
var ground = new T.Mesh(new T.PlaneGeometry(80, 260), new T.MeshStandardMaterial({ map:groundTex(), roughness:1 }));
ground.rotation.x = -Math.PI/2; ground.position.z = -90; ground.receiveShadow = true; scene.add(ground);

// रास्ता — मिट्टी की पट्टियाँ
LANES.forEach(function(x,i){
  var m = new T.Mesh(new T.PlaneGeometry(2.05, 260), new T.MeshStandardMaterial({ color: i===1?0x6a5334:0x5d4a2e, roughness:1 }));
  m.rotation.x = -Math.PI/2; m.position.set(x, 0.012, -90); m.receiveShadow = true; scene.add(m);
});
// रास्ते के किनारे की मिट्टी
[-3.5, 3.5].forEach(function(x){
  var m = new T.Mesh(new T.PlaneGeometry(0.5, 260), new T.MeshStandardMaterial({ color:0x4a3a22, roughness:1 }));
  m.rotation.x = -Math.PI/2; m.position.set(x, 0.014, -90); scene.add(m);
});

// ---------- जंगल ----------
var trunkMat = new T.MeshStandardMaterial({ color:0x4a3520, roughness:1 });
var leafMats = [0x1f3d22, 0x27502a, 0x2f5c30, 0x1a3320].map(function(c){
  return new T.MeshStandardMaterial({ color:c, roughness:1, flatShading:true });
});
var bushMat = new T.MeshStandardMaterial({ color:0x24401f, roughness:1, flatShading:true });
var grassMat = new T.MeshStandardMaterial({ color:0x3d5a28, roughness:1, side:T.DoubleSide });

var trunkGeo = new T.CylinderGeometry(0.22, 0.34, 3.4, 7);
var leafGeo = new T.SphereGeometry(1.5, 10, 8);
var coneLeafGeo = new T.ConeGeometry(1.7, 3.0, 9);
var bushGeo = new T.SphereGeometry(0.75, 8, 6);
var grassGeo = new T.ConeGeometry(0.16, 0.75, 4);

var scenery = [];   // {group, z}
function makeTree(x, z){
  var g = new T.Group();
  var h = 2.6 + Math.random()*1.8;
  var tr = new T.Mesh(trunkGeo, trunkMat); tr.scale.y = h/3.4; tr.position.y = h/2; tr.castShadow = true; g.add(tr);
  var mat = leafMats[Math.floor(Math.random()*leafMats.length)];
  if (Math.random() < 0.45){
    for (var i=0;i<3;i++){
      var cone = new T.Mesh(coneLeafGeo, mat);
      cone.position.y = h + 0.6 + i*1.05; cone.scale.setScalar(1 - i*0.2); cone.castShadow = true; g.add(cone);
    }
  } else {
    for (var k=0;k<3;k++){
      var ball = new T.Mesh(leafGeo, mat);
      ball.position.set((Math.random()-0.5)*1.1, h + 0.4 + Math.random()*0.9, (Math.random()-0.5)*1.1);
      ball.scale.setScalar(0.7 + Math.random()*0.5); ball.castShadow = true; g.add(ball);
    }
  }
  g.position.set(x, 0, z);
  g.rotation.y = Math.random()*Math.PI;
  scene.add(g);
  scenery.push({ g:g, kind:'tree' });
}
function makeBush(x, z){
  var g = new T.Group();
  for (var i=0;i<3;i++){
    var b = new T.Mesh(bushGeo, bushMat);
    b.position.set((Math.random()-0.5)*0.9, 0.45 + Math.random()*0.25, (Math.random()-0.5)*0.9);
    b.scale.setScalar(0.7 + Math.random()*0.6); b.castShadow = true; g.add(b);
  }
  g.position.set(x, 0, z); scene.add(g);
  scenery.push({ g:g, kind:'bush' });
}
function makeGrass(x, z){
  var g = new T.Group();
  for (var i=0;i<4;i++){
    var b = new T.Mesh(grassGeo, grassMat);
    b.position.set((Math.random()-0.5)*0.6, 0.36, (Math.random()-0.5)*0.6);
    b.rotation.z = (Math.random()-0.5)*0.5; g.add(b);
  }
  g.position.set(x, 0, z); scene.add(g);
  scenery.push({ g:g, kind:'grass' });
}

// दूर की पहाड़ियाँ (स्थिर)
(function hills(){
  var mat = new T.MeshStandardMaterial({ color:0x26313d, roughness:1, flatShading:true });
  for (var i=0;i<9;i++){
    var h = 16 + Math.random()*22;
    var m = new T.Mesh(new T.ConeGeometry(h*0.8, h, 5), mat);
    m.position.set(-70 + i*18 + Math.random()*8, h/2 - 2, -120 - Math.random()*30);
    scene.add(m);
  }
})();

function fillForest(){
  for (var z=-8; z>-120; z-=3.2){
    [-1,1].forEach(function(side){
      var x = side * (4.6 + Math.random()*9);
      var r = Math.random();
      if (r < 0.55) makeTree(x, z - Math.random()*2);
      else if (r < 0.8) makeBush(x*0.9, z);
      else makeGrass(x*0.75, z);
    });
  }
}
fillForest();

// ---------- शेर ----------
var lion = new T.Group();
var furMat = new T.MeshStandardMaterial({ color:0xc98a2e, roughness:0.8 });
var furDark = new T.MeshStandardMaterial({ color:0xa8711f, roughness:0.85 });
var maneMat = new T.MeshStandardMaterial({ color:0x3a2410, roughness:0.95 });
var noseMat = new T.MeshStandardMaterial({ color:0x2a1a12, roughness:0.6 });
var eyeMat = new T.MeshStandardMaterial({ color:0x140d06, roughness:0.4 });

// शरीर
var body = new T.Mesh(new T.BoxGeometry(0.8, 0.66, 2.0), furMat);
body.position.y = 1.05; body.castShadow = true; lion.add(body);
var belly = new T.Mesh(new T.BoxGeometry(0.7, 0.34, 1.7), furDark);
belly.position.set(0, 0.8, 0.02); lion.add(belly);
// कंधे
var shoulder = new T.Mesh(new T.SphereGeometry(0.46, 12, 10), furMat);
shoulder.position.set(0, 1.15, -0.85); shoulder.scale.set(1,0.9,0.9); shoulder.castShadow = true; lion.add(shoulder);
// सिर
var head = new T.Mesh(new T.SphereGeometry(0.42, 16, 12), furMat);
head.position.set(0, 1.42, -1.35); head.castShadow = true; lion.add(head);
// अयाल — सिर के चारों ओर गहरे बाल
for (var mi=0; mi<14; mi++){
  var a = (mi/14) * Math.PI*2;
  var tuft = new T.Mesh(new T.SphereGeometry(0.2, 8, 6), maneMat);
  tuft.position.set(Math.cos(a)*0.44, 1.42 + Math.sin(a)*0.42, -1.16);
  tuft.scale.set(1, 1, 0.75); tuft.castShadow = true; lion.add(tuft);
}
var maneBack = new T.Mesh(new T.SphereGeometry(0.5, 12, 10), maneMat);
maneBack.position.set(0, 1.42, -1.1); maneBack.scale.set(1.05, 1.05, 0.5); lion.add(maneBack);
// थूथन, नाक, आँखें, कान
var muzzle = new T.Mesh(new T.BoxGeometry(0.34,0.26,0.3), new T.MeshStandardMaterial({color:0xe8c08a, roughness:0.85}));
muzzle.position.set(0, 1.31, -1.72); lion.add(muzzle);
var nose = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), noseMat);
nose.position.set(0, 1.36, -1.87); lion.add(nose);
[-0.17,0.17].forEach(function(dx){
  var ear = new T.Mesh(new T.ConeGeometry(0.12,0.2,7), furDark);
  ear.position.set(dx, 1.78, -1.3); lion.add(ear);
  var eye = new T.Mesh(new T.SphereGeometry(0.065,8,6), eyeMat);
  eye.position.set(dx, 1.5, -1.7); lion.add(eye);
});
// चार टाँगें (दौड़ती हुई)
var legs = [];
[[-0.44,-0.74],[0.44,-0.74],[-0.44,0.74],[0.44,0.74]].forEach(function(p){
  var hip = new T.Group();
  hip.position.set(p[0], 0.98, p[1]);
  var upper = new T.Mesh(new T.BoxGeometry(0.22,0.62,0.24), furMat);
  upper.position.y = -0.31; upper.castShadow = true; hip.add(upper);
  var paw = new T.Mesh(new T.BoxGeometry(0.25,0.16,0.36), furDark);
  paw.position.set(0, -0.7, -0.05); paw.castShadow = true; hip.add(paw);
  lion.add(hip); legs.push(hip);
});
// पूँछ + गुच्छा
var tail = new T.Group();
tail.position.set(0, 1.25, 1.0);
var tailSeg = new T.Mesh(new T.CylinderGeometry(0.07,0.05,0.85,7), furMat);
tailSeg.position.y = 0.3; tailSeg.rotation.x = 0.5; tailSeg.castShadow = true; tail.add(tailSeg);
var tuftEnd = new T.Mesh(new T.SphereGeometry(0.14, 8, 6), maneMat);
tuftEnd.position.set(0, 0.72, 0.18); tail.add(tuftEnd);
lion.add(tail);
scene.add(lion);

// ---------- रुकावटें, सिक्के, शिकारी ----------
var obstacles = [], coinObjs = [], hunters = [];
var rockGeo = new T.DodecahedronGeometry(0.7, 0);
var rockMat = new T.MeshStandardMaterial({ color:0x7d7a72, roughness:1, flatShading:true });
var logGeo = new T.CylinderGeometry(0.34,0.34,2.1,12);
var logMat = new T.MeshStandardMaterial({ color:0x5a3a1e, roughness:1 });
var logEndMat = new T.MeshStandardMaterial({ color:0xb08a52, roughness:0.9 });
var coinGeo = new T.TorusGeometry(0.3, 0.11, 10, 18);
var coinMat = new T.MeshStandardMaterial({ color:0xffd24a, emissive:0x8a5a00, metalness:0.85, roughness:0.25 });
var hunterMat = new T.MeshStandardMaterial({ color:0x7a2a22, roughness:0.85 });

function spawnObstacle(z, lane){
  if (lane === undefined) lane = Math.floor(Math.random()*3);
  var isLog = Math.random() < 0.35;
  var g = new T.Group();
  if (isLog){
    var m = new T.Mesh(logGeo, logMat); m.rotation.z = Math.PI/2; m.position.y = 0.46; m.castShadow = true; g.add(m);
    [-1.02, 1.02].forEach(function(dx){
      var cap = new T.Mesh(new T.CylinderGeometry(0.34,0.34,0.06,12), logEndMat);
      cap.rotation.z = Math.PI/2; cap.position.set(dx, 0.46, 0); g.add(cap);
    });
    g.userData.h = 0.9;
  } else {
    var r = new T.Mesh(rockGeo, rockMat); r.position.y = 0.6; r.castShadow = true; r.scale.set(0.85+Math.random()*0.5, 0.7+Math.random()*0.4, 0.85+Math.random()*0.5); r.rotation.set(Math.random(), Math.random(), Math.random()); g.add(r);
    g.userData.h = 1.2;
  }
  g.position.set(LANES[lane], 0, z);
  g.userData.lane = lane;
  scene.add(g); obstacles.push(g);
}
function spawnCoin(z, lane){
  if (lane === undefined) lane = Math.floor(Math.random()*3);
  var g = new T.Group();
  var m = new T.Mesh(coinGeo, coinMat);
  m.castShadow = true; g.add(m);
  var glow = new T.PointLight(0xffd24a, 0.5, 4); g.add(glow);
  g.position.set(LANES[lane], 1.05, z);
  g.userData.lane = lane;
  scene.add(g); coinObjs.push(g);
}
function spawnHunter(z, lane){
  if (lane === undefined) lane = Math.floor(Math.random()*3);
  var g = new T.Group();
  var b = new T.Mesh(new T.CylinderGeometry(0.3,0.38,1.0,10), hunterMat); b.position.y = 0.85; b.castShadow = true; g.add(b);
  var legsH = new T.Mesh(new T.BoxGeometry(0.34,0.5,0.3), new T.MeshStandardMaterial({color:0x3a2a1a})); legsH.position.y = 0.28; g.add(legsH);
  var h = new T.Mesh(new T.SphereGeometry(0.24,12,10), new T.MeshStandardMaterial({color:0xc9a06a, roughness:0.85})); h.position.y = 1.52; h.castShadow = true; g.add(h);
  var hat = new T.Mesh(new T.CylinderGeometry(0.4,0.4,0.1,12), new T.MeshStandardMaterial({color:0x4a3a20})); hat.position.y = 1.72; g.add(hat);
  var barrel = new T.Mesh(new T.CylinderGeometry(0.05,0.05,1.1,6), new T.MeshStandardMaterial({color:0x2a2a2a}));
  barrel.position.set(0.34, 1.0, -0.3); barrel.rotation.x = -0.5; g.add(barrel);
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
var spawnZ = -58, last = 0, spawnTimer = 0;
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
  lion.rotation.z = (tx - S.x) * 0.22;
  // दौड़ती टाँगें
  var g = Math.sin(S.t*15);
  legs[0].rotation.x = g*0.9; legs[3].rotation.x = g*0.9;
  legs[1].rotation.x = -g*0.9; legs[2].rotation.x = -g*0.9;
  body.position.y = 1.05 + Math.abs(Math.sin(S.t*15))*0.05;
  tail.rotation.z = Math.sin(S.t*7)*0.3;
  tail.rotation.x = Math.sin(S.t*5)*0.12;

  var move = S.speed*dt;
  if (S.inv > 0) S.inv -= dt;

  // जंगल आगे बढ़ता रहे
  for (var si=scenery.length-1; si>=0; si--){
    var sc = scenery[si];
    sc.g.position.z += move;
    if (sc.g.position.z > 12){
      scene.remove(sc.g); scenery.splice(si,1);
      var side = Math.random() < 0.5 ? -1 : 1;
      var nx = side * (4.6 + Math.random()*9);
      var r = Math.random();
      if (r < 0.55) makeTree(nx, -118); else if (r < 0.8) makeBush(nx*0.9, -118); else makeGrass(nx*0.75, -118);
    }
  }

  spawnTimer -= dt;
  if (spawnTimer <= 0){
    spawnTimer = Math.max(0.42, 1.15 - S.level*0.06);
    var r2 = Math.random();
    if (r2 < 0.45) spawnObstacle(spawnZ);
    else if (r2 < 0.82) { spawnCoin(spawnZ); if (Math.random()<0.5) spawnCoin(spawnZ-2.2); }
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
    var c = coinObjs[i]; c.position.z += move; c.rotation.y += dt*3;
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
  camera.lookAt(S.x*0.35, 1.15, -6.5);
  renderer.render(scene, camera);
}

window.__sh3 = {
  get state(){ return { phase:S.phase, dist:+S.dist.toFixed(1), coins:S.coins, lives:S.lives, lane:S.lane,
    y:+S.y.toFixed(2), jumping:S.jumping, obstacles:obstacles.length, coinsOnTrack:coinObjs.length,
    hunters:hunters.length, level:S.level, speed:+S.speed.toFixed(1), scenery:scenery.length }; },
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
