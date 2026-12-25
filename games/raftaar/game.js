(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_raftaar_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, coins:0 };
try { var s = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s.best||0; save.coins = s.coins||0; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

// सड़क: 4 लेन, कुल चौड़ाई 12
var LANES = [-4.5, -1.5, 1.5, 4.5];
var ROAD_HALF = 6.2;
var S = { phase:'menu', lane:1, x:-1.5, y:0, lives:3, coins:0, dist:0, speed:26, level:1,
          t:0, inv:0, boost:0, boostCd:0 };

// ---------- renderer ----------
var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.background = new T.Color(0x2b3a55);
scene.fog = new T.Fog(0x364a68, 40, 120);

var camera = new T.PerspectiveCamera(55, 1, 0.1, 300);
camera.position.set(0, 13, 15);
camera.lookAt(0, 0, -12);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w,h,false); camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---------- sky ----------
(function sky(){
  var c = document.createElement('canvas'); c.width=8; c.height=256;
  var g = c.getContext('2d');
  var grad = g.createLinearGradient(0,0,0,256);
  grad.addColorStop(0,'#12233c');
  grad.addColorStop(0.5,'#2f527f');
  grad.addColorStop(0.78,'#7fa8c9');
  grad.addColorStop(1,'#e8c79a');
  g.fillStyle = grad; g.fillRect(0,0,8,256);
  var dome = new T.Mesh(new T.SphereGeometry(180, 24, 16),
    new T.MeshBasicMaterial({ map:new T.CanvasTexture(c), side:T.BackSide, fog:false }));
  scene.add(dome);
})();

// ---------- lights ----------
scene.add(new T.HemisphereLight(0xdceaff, 0x40402a, 0.85));
var sun = new T.DirectionalLight(0xfff0d0, 1.25);
sun.position.set(16, 26, 12); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-26; sun.shadow.camera.right=26; sun.shadow.camera.top=34; sun.shadow.camera.bottom=-34;
sun.shadow.camera.far = 100;
scene.add(sun);

// ---------- ज़मीन और सड़क ----------
function grassTex(){
  var c = document.createElement('canvas'); c.width=c.height=256; var g=c.getContext('2d');
  g.fillStyle='#3f5a2c'; g.fillRect(0,0,256,256);
  for (var i=0;i<300;i++){ g.fillStyle=['#476433','#38512a','#527038'][i%3]; g.fillRect(Math.random()*256, Math.random()*256, 5, 3); }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(10,60); return t;
}
var ground = new T.Mesh(new T.PlaneGeometry(160, 400), new T.MeshStandardMaterial({ map:grassTex(), roughness:1 }));
ground.rotation.x = -Math.PI/2; ground.position.z = -150; ground.receiveShadow = true; scene.add(ground);

function asphaltTex(){
  var c = document.createElement('canvas'); c.width=c.height=256; var g=c.getContext('2d');
  g.fillStyle='#3a3f47'; g.fillRect(0,0,256,256);
  for (var i=0;i<600;i++){ g.fillStyle=['#414751','#343941','#474d57'][i%3]; g.fillRect(Math.random()*256, Math.random()*256, 4, 3); }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(3,40); return t;
}
var road = new T.Mesh(new T.PlaneGeometry(ROAD_HALF*2, 400), new T.MeshStandardMaterial({ map:asphaltTex(), roughness:1 }));
road.rotation.x = -Math.PI/2; road.position.set(0, 0.02, -150); road.receiveShadow = true; scene.add(road);

// किनारे की सफ़ेद पट्टियाँ
[-1,1].forEach(function(sd){
  var m = new T.Mesh(new T.PlaneGeometry(0.28, 400), new T.MeshStandardMaterial({ color:0xe8e8e0, roughness:0.9 }));
  m.rotation.x = -Math.PI/2; m.position.set(sd*(ROAD_HALF-0.35), 0.03, -150); scene.add(m);
});
// बीच की टूटी लाइनें (चलती हुई)
var dashes = [];
var dashGeo = new T.PlaneGeometry(0.22, 3.2);
var dashMat = new T.MeshStandardMaterial({ color:0xf2e6c0, roughness:0.9 });
[-3, 0, 3].forEach(function(x){
  for (var i=0;i<26;i++){
    var d = new T.Mesh(dashGeo, dashMat);
    d.rotation.x = -Math.PI/2;
    d.position.set(x, 0.035, -i*7);
    scene.add(d); dashes.push(d);
  }
});

// ---------- शहर का माहौल ----------
var buildings = [], trees = [], lamps = [];
var bColors = [0x6b7a8c, 0x8a7a68, 0x5f6b7a, 0x7d6a58, 0x6a7583];
function makeBuilding(x, z){
  var h = 6 + Math.random()*16;
  var w = 5 + Math.random()*5;
  var d = 5 + Math.random()*5;
  var g = new T.Group();
  var m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color:bColors[Math.floor(Math.random()*bColors.length)], roughness:0.9 }));
  m.position.y = h/2; m.castShadow = true; m.receiveShadow = true; g.add(m);
  // खिड़कियाँ
  var winMat = new T.MeshStandardMaterial({ color:0xffe9a8, emissive:0x6a5200, roughness:0.5 });
  var rows = Math.floor(h/3.2);
  var roadSide = x < 0 ? 1 : -1;
  for (var r=0;r<rows;r++){
    for (var c=0;c<3;c++){
      var win = new T.Mesh(new T.PlaneGeometry(0.9,1.2), winMat);
      win.position.set(roadSide*(w/2 + 0.02), 2.2 + r*3.2, -d*0.3 + c*d*0.3);
      win.rotation.y = roadSide * Math.PI/2;
      g.add(win);
    }
  }
  g.position.set(x, 0, z);
  scene.add(g);
  buildings.push({ g:g, side: x<0 ? -1 : 1 });
}
function makeTree(x, z){
  var g = new T.Group();
  var tr = new T.Mesh(new T.CylinderGeometry(0.28,0.4,2.6,7), new T.MeshStandardMaterial({color:0x4a3520, roughness:1}));
  tr.position.y = 1.3; tr.castShadow = true; g.add(tr);
  var mat = new T.MeshStandardMaterial({ color:[0x27502a,0x1f3d22,0x2f5c30][Math.floor(Math.random()*3)], roughness:1, flatShading:true });
  for (var i=0;i<3;i++){
    var ball = new T.Mesh(new T.SphereGeometry(1.5,10,8), mat);
    ball.position.set((Math.random()-0.5)*1.3, 3 + Math.random()*1.6, (Math.random()-0.5)*1.3);
    ball.scale.setScalar(0.75+Math.random()*0.4); ball.castShadow = true; g.add(ball);
  }
  g.position.set(x, 0, z); scene.add(g);
  trees.push(g);
}
function makeLamp(x, z){
  var g = new T.Group();
  var pole = new T.Mesh(new T.CylinderGeometry(0.12,0.16,7,6), new T.MeshStandardMaterial({color:0x5a6470, roughness:0.7, metalness:0.5}));
  pole.position.y = 3.5; pole.castShadow = true; g.add(pole);
  var arm = new T.Mesh(new T.BoxGeometry(1.4,0.14,0.14), new T.MeshStandardMaterial({color:0x5a6470}));
  arm.position.set(x<0?0.7:-0.7, 6.9, 0); g.add(arm);
  var head = new T.Mesh(new T.SphereGeometry(0.3,10,8), new T.MeshStandardMaterial({color:0xfff2c0, emissive:0x776000}));
  head.position.set(x<0?1.35:-1.35, 6.8, 0); g.add(head);
  g.position.set(x, 0, z); scene.add(g);
  lamps.push(g);
}

function fillCity(){
  for (var z=-10; z>-260; z-=13){
    makeBuilding(-(ROAD_HALF + 4 + Math.random()*6), z - Math.random()*4);
    makeBuilding((ROAD_HALF + 4 + Math.random()*6), z - Math.random()*4);
  }
  for (var z2=-6; z2>-260; z2-=9){
    if (Math.random() < 0.6) makeTree(-(ROAD_HALF + 1.6), z2);
    if (Math.random() < 0.6) makeTree((ROAD_HALF + 1.6), z2);
  }
  for (var z3=-20; z3>-260; z3-=26){
    makeLamp(-(ROAD_HALF + 0.8), z3);
    makeLamp((ROAD_HALF + 0.8), z3 + 13);
  }
}
fillCity();

(function skyline(){
  var mat = new T.MeshStandardMaterial({ color:0x2a3a4e, roughness:1 });
  for (var i=0;i<26;i++){
    var h = 10 + Math.random()*26, w = 6 + Math.random()*8;
    var m = new T.Mesh(new T.BoxGeometry(w, h, w), mat);
    m.position.set(-70 + i*6 + Math.random()*4, h/2, -230 - Math.random()*40);
    scene.add(m);
  }
})();

// ---------- खिलाड़ी की गाड़ी ----------
function makeCar(bodyColor, roofColor){
  var g = new T.Group();
  var bodyMat = new T.MeshStandardMaterial({ color:bodyColor, roughness:0.35, metalness:0.45 });
  var roofMat = new T.MeshStandardMaterial({ color:roofColor, roughness:0.25, metalness:0.3 });
  var glassMat = new T.MeshStandardMaterial({ color:0x9fd8ff, roughness:0.1, metalness:0.2, transparent:true, opacity:0.75 });
  var tyreMat = new T.MeshStandardMaterial({ color:0x14141a, roughness:0.95 });

  var body = new T.Mesh(new T.BoxGeometry(1.9, 0.6, 4.2), bodyMat);
  body.position.y = 0.72; body.castShadow = true; g.add(body);
  var nose = new T.Mesh(new T.BoxGeometry(1.7, 0.34, 1.0), bodyMat);
  nose.position.set(0, 0.5, -2.1); nose.castShadow = true; g.add(nose);
  var cabin = new T.Mesh(new T.BoxGeometry(1.55, 0.62, 1.9), roofMat);
  cabin.position.set(0, 1.22, 0.15); cabin.castShadow = true; g.add(cabin);
  var wind = new T.Mesh(new T.BoxGeometry(1.4, 0.44, 0.12), glassMat);
  wind.position.set(0, 1.24, -0.8); g.add(wind);
  var rear = new T.Mesh(new T.BoxGeometry(1.4, 0.4, 0.1), glassMat);
  rear.position.set(0, 1.24, 1.1); g.add(rear);
  // पहिये
  [[-0.95,-1.35],[0.95,-1.35],[-0.95,1.4],[0.95,1.4]].forEach(function(p){
    var w = new T.Mesh(new T.CylinderGeometry(0.42,0.42,0.3,12), tyreMat);
    w.rotation.z = Math.PI/2; w.position.set(p[0], 0.42, p[1]); w.castShadow = true; g.add(w);
  });
  // हेडलाइट / टेललाइट
  var hlMat = new T.MeshStandardMaterial({ color:0xfff6d0, emissive:0xfff0b0 });
  [-0.6,0.6].forEach(function(dx){
    var hl = new T.Mesh(new T.BoxGeometry(0.4,0.2,0.1), hlMat);
    hl.position.set(dx, 0.62, -2.55); g.add(hl);
  });
  var tlMat = new T.MeshStandardMaterial({ color:0xff4433, emissive:0x881100 });
  [-0.6,0.6].forEach(function(dx){
    var tl = new T.Mesh(new T.BoxGeometry(0.4,0.18,0.1), tlMat);
    tl.position.set(dx, 0.66, 2.12); g.add(tl);
  });
  return g;
}
var player = makeCar(0x2f7fd6, 0x4a90d9);
scene.add(player);

var streaks = [];
var streakMat = new T.MeshBasicMaterial({ color:0xbfe0ff, transparent:true, opacity:0.5 });
for (var si=0; si<14; si++){
  var m = new T.Mesh(new T.PlaneGeometry(0.06, 2.4), streakMat);
  m.rotation.x = -Math.PI/2;
  m.position.set((Math.random()-0.5)*9, 0.06, -Math.random()*30);
  m.visible = false;
  scene.add(m); streaks.push(m);
}

// ---------- यातायात, सिक्के ----------
var traffic = [], coinObjs = [];
var trafficColors = [0xc0392b, 0x2e8b57, 0xd4a017, 0x8e44ad, 0xdfe6e9, 0x2c3e50];
function spawnTraffic(z, lane, oncoming){
  var g = makeCar(trafficColors[Math.floor(Math.random()*trafficColors.length)], 0x3a3f47);
  g.position.set(LANES[lane], 0, z);
  g.userData.lane = lane;
  g.userData.speed = oncoming ? 16 + Math.random()*6 : 6 + Math.random()*8;
  g.userData.oncoming = !!oncoming;
  if (oncoming) g.rotation.y = Math.PI;
  scene.add(g); traffic.push(g);
}
var coinGeo = new T.TorusGeometry(0.42, 0.15, 10, 18);
var coinMat = new T.MeshStandardMaterial({ color:0xffd24a, emissive:0x8a5a00, metalness:0.85, roughness:0.25 });
function spawnCoin(z, lane){
  var g = new T.Group();
  var m = new T.Mesh(coinGeo, coinMat); m.rotation.x = Math.PI/2; m.castShadow = true; g.add(m);
  var glow = new T.PointLight(0xffd24a, 0.45, 5); g.add(glow);
  g.position.set(LANES[lane], 0.9, z);
  g.userData.lane = lane;
  scene.add(g); coinObjs.push(g);
}

// ---------- helpers ----------
function updateHud(){
  var hearts = ''; for (var i=0;i<S.lives;i++) hearts += '❤';
  el('lives').textContent = hearts || '—';
  el('dist').textContent = Math.floor(S.dist) + ' मी';
  el('coins').textContent = 'सिक्के ' + S.coins;
  el('lvl').textContent = 'लेवल ' + S.level + ' · ' + Math.round(S.speed*3.6) + ' किमी/घं';
  var bb = el('btn-boost');
  if (bb) bb.disabled = (S.boostCd > 0 && S.boost <= 0);
}
function show(id){ ['menu','over'].forEach(function(k){ el(k).classList.add('hide'); }); if (id) el(id).classList.remove('hide'); }

function reset(){
  traffic.forEach(function(o){ scene.remove(o); }); traffic = [];
  coinObjs.forEach(function(o){ scene.remove(o); }); coinObjs = [];
  S.lane=1; S.x=LANES[1]; S.lives=3; S.coins=0; S.dist=0; S.speed=26; S.level=1;
  S.inv=0; S.boost=0; S.boostCd=0; S.t=0;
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
  S.lane = Math.max(0, Math.min(3, S.lane + d));
}
function boost(){
  if (S.phase!=='play' || S.boostCd > 0) return;
  S.boost = 2.4; S.boostCd = 9;
}
el('btn-left').addEventListener('pointerdown', function(e){ e.preventDefault(); moveLane(-1); });
el('btn-right').addEventListener('pointerdown', function(e){ e.preventDefault(); moveLane(1); });
el('btn-boost').addEventListener('pointerdown', function(e){ e.preventDefault(); boost(); });
el('btn-play').onclick = startGame;
el('btn-retry').onclick = startGame;
window.addEventListener('keydown', function(e){
  if (e.key==='ArrowLeft'||e.key==='a') moveLane(-1);
  if (e.key==='ArrowRight'||e.key==='d') moveLane(1);
  if (e.key==='ArrowUp'||e.key==='w'||e.key===' ') boost();
});
var sx=0, st=0;
cv.addEventListener('touchstart', function(e){ sx=e.changedTouches[0].clientX; st=Date.now(); }, {passive:true});
cv.addEventListener('touchend', function(e){
  var dx = e.changedTouches[0].clientX - sx;
  if (Date.now()-st > 700) return;
  if (Math.abs(dx) > 30) moveLane(dx>0?1:-1);
}, {passive:true});

// ---------- loop ----------
var spawnTimer = 0, coinTimer = 0, last = 0;
function step(dt){
  S.t += dt;
  if (S.inv > 0) S.inv -= dt;
  if (S.boost > 0) S.boost -= dt;
  if (S.boostCd > 0) S.boostCd -= dt;

  S.level = 1 + Math.floor(S.dist/500);
  S.speed = 26 + Math.min(30, S.dist/40) + (S.boost > 0 ? 22 : 0);
  S.dist += S.speed*dt*0.5;

  var tx = LANES[S.lane];
  S.x += (tx - S.x) * Math.min(1, dt*8);
  player.position.set(S.x, 0, 0);
  player.rotation.z = (tx - S.x) * 0.06;
  player.rotation.y = (tx - S.x) * 0.03;

  var move = S.speed*dt;

  // लाइनें और शहर आगे बढ़ते रहें
  dashes.forEach(function(d){ d.position.z += move; if (d.position.z > 14) d.position.z -= 26*7; });
  buildings.forEach(function(b){
    b.g.position.z += move;
    if (b.g.position.z > 24){
      b.g.position.z -= 260;
      b.g.position.x = b.side * (ROAD_HALF + 4 + Math.random()*6);
    }
  });
  trees.forEach(function(t){ t.position.z += move; if (t.position.z > 20) t.position.z -= 260; });
  lamps.forEach(function(l){ l.position.z += move; if (l.position.z > 22) l.position.z -= 260; });

  // यातायात
  spawnTimer -= dt;
  if (spawnTimer <= 0){
    spawnTimer = Math.max(0.45, 1.5 - S.level*0.1);
    var lane = Math.floor(Math.random()*4);
    spawnTraffic(-120, lane, Math.random() < 0.35);
    if (Math.random() < 0.4) spawnTraffic(-150, (lane+2)%4, false);
  }
  coinTimer -= dt;
  if (coinTimer <= 0){
    coinTimer = 1.6 + Math.random()*1.6;
    spawnCoin(-120, Math.floor(Math.random()*4));
  }

  for (var i=traffic.length-1;i>=0;i--){
    var c = traffic[i];
    c.position.z += (move - c.userData.speed*dt*(c.userData.oncoming?1:1)) + (c.userData.oncoming ? move*0.2 : 0);
    if (Math.abs(c.position.z) < 2.6 && c.userData.lane === S.lane && S.inv <= 0){
      S.lives--; S.inv = 1.3;
      if (S.lives <= 0){ updateHud(); gameOver(); return; }
    }
    if (c.position.z > 20){ scene.remove(c); traffic.splice(i,1); }
  }
  for (var j=coinObjs.length-1;j>=0;j--){
    var co = coinObjs[j]; co.position.z += move; co.rotation.z += dt*4;
    if (Math.abs(co.position.z) < 2.2 && co.userData.lane === S.lane){
      S.coins++; scene.remove(co); coinObjs.splice(j,1); continue;
    }
    if (co.position.z > 18){ scene.remove(co); coinObjs.splice(j,1); }
  }
  streaks.forEach(function(st2){
    st2.visible = S.boost > 0;
    if (S.boost > 0){
      st2.position.z += move*2.2;
      if (st2.position.z > 12){ st2.position.z = -34; st2.position.x = (Math.random()-0.5)*9; }
    }
  });
  updateHud();
}

function frame(now){
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (now-last)/1000 || 0.016); last = now;
  if (S.phase === 'play') step(dt);
  else S.t += dt;
  camera.position.x += (S.x*0.45 - camera.position.x) * Math.min(1, dt*3);
  camera.lookAt(S.x*0.3, 0, -14);
  renderer.render(scene, camera);
}

window.__rf = {
  get state(){ return { phase:S.phase, dist:+S.dist.toFixed(1), coins:S.coins, lives:S.lives, lane:S.lane,
    speed:+S.speed.toFixed(1), level:S.level, traffic:traffic.length, coinsOnRoad:coinObjs.length,
    boost:+S.boost.toFixed(2) }; },
  start: startGame, lane: moveLane, boost: boost,
  spawn: function(kind, lane, z){ if (kind==='coin') spawnCoin(z, lane); else spawnTraffic(z, lane, kind==='oncoming'); },
  hurt: function(){ S.lives--; updateHud(); if (S.lives<=0) gameOver(); }
};

resize();
el('m-best').textContent = save.best;
el('m-coins').textContent = save.coins;
show('menu');
updateHud();
requestAnimationFrame(frame);
})();
