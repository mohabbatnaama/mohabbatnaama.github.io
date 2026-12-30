/* मोहब्बत बैटल 3D — मोहब्बत नामा स्टूडियो
   एक छोटा 3D बैटल-रॉयल: 8 खिलाड़ी (तुम + 7 बॉट), सिकुड़ता ज़ोन, 4 हथियार, मॉड मेन्यू।
   सब कुछ फ़ोन में ही चलता है — कोई इंटरनेट, लॉगिन, विज्ञापन या पैसा नहीं। */
(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var el = function(id){ return document.getElementById(id); };
var SAVE = 'mn_battle_v1';
window.__ERRS = [];
window.addEventListener('error', function(e){ try{ window.__ERRS.push(String(e.message)); }catch(_){} });

// ---------------- हथियार ----------------
var WEAPONS = [
  { name:'पिस्तौल', dmg:22, rate:0.30, mag:12, reload:1.05, spread:0.014, pellets:1, range:60, unlock:0, color:0xffe6a8 },
  { name:'राइफ़ल',  dmg:14, rate:0.105, mag:30, reload:1.65, spread:0.021, pellets:1, range:85, unlock:2, color:0xfff2c8 },
  { name:'शॉटगन', dmg:10, rate:0.80, mag:6,  reload:1.95, spread:0.075, pellets:8, range:26, unlock:4, color:0xffb070 },
  { name:'स्नाइपर', dmg:88, rate:1.10, mag:5,  reload:2.10, spread:0.0016,pellets:1, range:130,unlock:6, color:0x9ee7ff }
];

var save = { coins:0, best:0 };
try { var s0 = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.coins = s0.coins|0; save.best = s0.best|0; } catch(e){}
function persist(){ try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch(e){} }

var MODS = { god:false, ammo:false, weapons:false, speed:false };

// ---------------- स्थिति ----------------
var S = {
  phase:'menu', hp:100, maxhp:100, kills:0, coins:0, weapon:0, ammo:WEAPONS[0].mag,
  reloading:0, cool:0, yaw:0, pitch:-0.10,
  pos:new T.Vector3(0,0,16), t:0, zoneR:34, zoneT:150,
  firing:false, hitmark:0, dmgFlash:0, botsAlive:7
};

// ---------------- रेंडरर / सीन ----------------
var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
if ('outputColorSpace' in renderer && T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;

var scene = new T.Scene();
scene.background = new T.Color(0x9ec9e8);
scene.fog = new T.Fog(0x9ec9e8, 46, 120);

var camera = new T.PerspectiveCamera(62, 1, 0.1, 320);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// रोशनी
scene.add(new T.HemisphereLight(0xdff0ff, 0x6b5a3f, 0.95));
var sun = new T.DirectionalLight(0xfff2d8, 1.15);
sun.position.set(24, 40, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left = -38; sun.shadow.camera.right = 38;
sun.shadow.camera.top = 38; sun.shadow.camera.bottom = -38;
sun.shadow.camera.far = 130;
scene.add(sun);
scene.add(new T.AmbientLight(0xffffff, 0.18));

// ---------------- अखाड़ा ----------------
var ARENA = 32;
var OBST = [];      // {x,z,hw,hd,h}

function groundTexture(){
  var c = document.createElement('canvas'); c.width = c.height = 256;
  var g = c.getContext('2d');
  g.fillStyle = '#5f7a46'; g.fillRect(0,0,256,256);
  for (var i=0;i<260;i++){
    g.fillStyle = Math.random()<0.5 ? 'rgba(78,104,56,.55)' : 'rgba(122,142,86,.45)';
    var w = 6+Math.random()*26;
    g.fillRect(Math.random()*256, Math.random()*256, w, w*0.6);
  }
  g.strokeStyle = 'rgba(60,80,45,.35)'; g.lineWidth = 2;
  for (var k=0;k<=4;k++){ var p=k*64;
    g.beginPath(); g.moveTo(p,0); g.lineTo(p,256); g.stroke();
    g.beginPath(); g.moveTo(0,p); g.lineTo(256,p); g.stroke();
  }
  var t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(9,9);
  return t;
}

var floor = new T.Mesh(
  new T.BoxGeometry(ARENA*2, 0.8, ARENA*2),
  new T.MeshStandardMaterial({ map:groundTexture(), roughness:1, metalness:0 })
);
floor.position.y = -0.4; floor.receiveShadow = true;
scene.add(floor);

var MAT = {
  concrete: new T.MeshStandardMaterial({ color:0xa8a49a, roughness:0.92 }),
  brick:    new T.MeshStandardMaterial({ color:0x9c6b52, roughness:0.9 }),
  wood:     new T.MeshStandardMaterial({ color:0x8a6236, roughness:0.88 }),
  metal:    new T.MeshStandardMaterial({ color:0x6f7d8a, roughness:0.6, metalness:0.35 }),
  leaf:     new T.MeshStandardMaterial({ color:0x3f7a3a, roughness:0.95 }),
  trunk:    new T.MeshStandardMaterial({ color:0x5b4227, roughness:0.95 })
};

function addBox(x,z,w,h,d,mat){
  var m = new T.Mesh(new T.BoxGeometry(w,h,d), mat);
  m.position.set(x, h/2, z);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
  OBST.push({ x:x, z:z, hw:w/2, hd:d/2, h:h });
  return m;
}
function addTree(x,z,s){
  s = s || 1;
  var g = new T.Group();
  var tr = new T.Mesh(new T.CylinderGeometry(0.22*s,0.32*s,1.9*s,8), MAT.trunk);
  tr.position.y = 0.95*s; tr.castShadow = true; g.add(tr);
  var c1 = new T.Mesh(new T.ConeGeometry(1.5*s,2.4*s,9), MAT.leaf);
  c1.position.y = 2.5*s; c1.castShadow = true; g.add(c1);
  var c2 = new T.Mesh(new T.ConeGeometry(1.1*s,1.9*s,9), MAT.leaf);
  c2.position.y = 3.5*s; c2.castShadow = true; g.add(c2);
  g.position.set(x,0,z); scene.add(g);
  OBST.push({ x:x, z:z, hw:0.45*s, hd:0.45*s, h:3*s, camR:1.35*s });
}
function addBarrel(x,z){
  var m = new T.Mesh(new T.CylinderGeometry(0.55,0.55,1.3,12), MAT.metal);
  m.position.set(x,0.65,z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  OBST.push({ x:x, z:z, hw:0.55, hd:0.55, h:1.3 });
}

// दीवारें (बाहर)
[[0,-ARENA],[0,ARENA],[-ARENA,0],[ARENA,0]].forEach(function(p,i){
  var m = new T.Mesh(
    i<2 ? new T.BoxGeometry(ARENA*2+2, 3, 1) : new T.BoxGeometry(1, 3, ARENA*2+2),
    new T.MeshStandardMaterial({ color:0x7d7468, roughness:0.95 })
  );
  m.position.set(p[0], 1.5, p[1]);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
});

// अखाड़े का सामान
addBox(-11,-8, 8, 3.2, 6, MAT.brick);      // घर
addBox(11,-9, 6, 3.6, 7, MAT.concrete);    // बड़ा ब्लॉक
addBox(0, 0, 5, 2.4, 5, MAT.wood);         // बीच का क्रेट
addBox(-16, 9, 5, 2.8, 5, MAT.concrete);
addBox(15, 8, 4, 2.2, 4, MAT.brick);
addBox(-4,-17, 7, 2.0, 3, MAT.wood);
addBox(6, 16, 5, 2.6, 4, MAT.concrete);
addBox(-19,-2, 3, 1.6, 7, MAT.wood);
addBox(20,-1, 3, 1.8, 6, MAT.metal);
addBox(-6, 7, 2.4, 1.5, 2.4, MAT.wood);
addBox(8, -2, 2.4, 1.5, 2.4, MAT.wood);
addBox(-1, -9, 3.4, 1.4, 3.4, MAT.metal);
var MAT2 = {
  blue: new T.MeshStandardMaterial({ color:0x2f6f9e, roughness:0.7, metalness:0.2 }),
  red:  new T.MeshStandardMaterial({ color:0xa8443c, roughness:0.7, metalness:0.2 }),
  sand: new T.MeshStandardMaterial({ color:0xc2a878, roughness:0.85 })
};
addBox(-6, -20, 6, 2.6, 3.2, MAT2.blue);
addBox(17, 4, 3.2, 2.6, 6, MAT2.red);
addBox(-20, 16, 4.2, 2.4, 3.4, MAT2.sand);
addBox(3, -4, 2.2, 1.2, 2.2, MAT.wood);
// छत वाली झोपड़ी
(function(){
  var hut = addBox(-24, 6, 5.5, 2.6, 5, MAT.brick);
  var roof = new T.Mesh(new T.ConeGeometry(4.6, 2.0, 4), new T.MeshStandardMaterial({ color:0x7a4b2e, roughness:0.9 }));
  roof.position.set(-24, 3.6, 6); roof.rotation.y = Math.PI/4; roof.castShadow = true; scene.add(roof);
})();
addBarrel(4, 6); addBarrel(-14, -13); addBarrel(18, 14); addBarrel(-3, 12);
addTree(-24, 16, 1.2); addTree(24, 20, 1.1); addTree(22, -18, 1.3);
addTree(-23, -20, 1.1); addTree(2, 23, 1.0); addTree(-9, 20, 0.95);

// ---------------- ज़ोन ----------------
var zoneWall = new T.Mesh(
  new T.CylinderGeometry(1,1,16,56,1,true),
  new T.MeshBasicMaterial({ color:0x59d2ff, transparent:true, opacity:0.13, side:T.DoubleSide, depthWrite:false })
);
zoneWall.position.y = 8; scene.add(zoneWall);
var zoneRing = new T.Mesh(
  new T.RingGeometry(0.97, 1.03, 64),
  new T.MeshBasicMaterial({ color:0x8ce8ff, transparent:true, opacity:0.5, side:T.DoubleSide, depthWrite:false })
);
zoneRing.rotation.x = -Math.PI/2; zoneRing.position.y = 0.06; scene.add(zoneRing);
function updateZoneMesh(){
  zoneWall.scale.set(S.zoneR, 1, S.zoneR);
  zoneRing.scale.set(S.zoneR, S.zoneR, 1);
}

// ---------------- खिलाड़ी ----------------
var playerG = new T.Group();
var skinMat = new T.MeshStandardMaterial({ color:0xd9a066, roughness:0.75 });
var shirtMat = new T.MeshStandardMaterial({ color:0x2f6fbf, roughness:0.7 });
var pantsMat = new T.MeshStandardMaterial({ color:0x2b3340, roughness:0.8 });
var gunMat = new T.MeshStandardMaterial({ color:0x24262c, roughness:0.45, metalness:0.55 });

var pBody = new T.Mesh(new T.CylinderGeometry(0.34,0.4,1.0,12), shirtMat);
pBody.position.y = 1.05; pBody.castShadow = true; playerG.add(pBody);
var pLegs = new T.Mesh(new T.CylinderGeometry(0.3,0.26,0.62,10), pantsMat);
pLegs.position.y = 0.35; pLegs.castShadow = true; playerG.add(pLegs);
var pHead = new T.Mesh(new T.SphereGeometry(0.29,16,12), skinMat);
pHead.position.y = 1.72; pHead.castShadow = true; playerG.add(pHead);
var pGun = new T.Mesh(new T.BoxGeometry(0.12,0.14,0.9), gunMat);
pGun.position.set(0.34, 1.16, -0.5); pGun.castShadow = true; playerG.add(pGun);
var pArmR = new T.Mesh(new T.CylinderGeometry(0.1,0.1,0.62,8), shirtMat);
pArmR.position.set(0.36, 1.2, -0.18); pArmR.rotation.x = -1.15; pArmR.castShadow = true; playerG.add(pArmR);
var pArmL = new T.Mesh(new T.CylinderGeometry(0.1,0.1,0.62,8), shirtMat);
pArmL.position.set(-0.36, 1.18, -0.1); pArmL.rotation.x = -0.7; pArmL.castShadow = true; playerG.add(pArmL);
var pBag = new T.Mesh(new T.BoxGeometry(0.5,0.55,0.26), new T.MeshStandardMaterial({ color:0x37414f, roughness:0.85 }));
pBag.position.set(0, 1.12, 0.34); pBag.castShadow = true; playerG.add(pBag);
var muzzle = new T.PointLight(0xffd9a0, 0, 9);
muzzle.position.set(0.34, 1.2, -1.0); playerG.add(muzzle);
playerG.scale.setScalar(0.92);
scene.add(playerG);

// ---------------- बॉट ----------------
var BOTS = [];
var BOT_COLORS = [0xc0392b, 0xd35400, 0x8e44ad, 0xb03a2e, 0x2e86c1, 0x148f77, 0xca6f1e];
var botGeo = {
  body: new T.CylinderGeometry(0.34,0.4,1.0,10),
  legs: new T.CylinderGeometry(0.3,0.26,0.62,8),
  head: new T.SphereGeometry(0.29,12,9),
  gun:  new T.BoxGeometry(0.12,0.14,0.86),
  bar:  new T.PlaneGeometry(1,0.12)
};

function makeBot(i){
  var g = new T.Group();
  var mat = new T.MeshStandardMaterial({ color:BOT_COLORS[i%7], roughness:0.7 });
  var b = new T.Mesh(botGeo.body, mat); b.position.y = 1.05; b.castShadow = true; g.add(b);
  var l = new T.Mesh(botGeo.legs, pantsMat); l.position.y = 0.35; l.castShadow = true; g.add(l);
  var h = new T.Mesh(botGeo.head, skinMat); h.position.y = 1.72; h.castShadow = true; g.add(h);
  var gn = new T.Mesh(botGeo.gun, gunMat); gn.position.set(0.34,1.16,-0.5); g.add(gn);

  var barMat = new T.MeshBasicMaterial({ color:0x49e08a, transparent:true, opacity:0.95, depthWrite:false });
  var bar = new T.Mesh(botGeo.bar, barMat);
  bar.position.y = 2.28; g.add(bar);

  scene.add(g);
  return {
    group:g, mat:mat, bar:bar, barMat:barMat,
    pos:new T.Vector3(), yaw:0, hp:100, dead:false, deadT:0,
    cd:1+Math.random()*1.6, strafe: Math.random()<0.5?-1:1, strafeT:0,
    wander:new T.Vector3(), alert:0, lastSeen:new T.Vector3(),
    speed:2.6+Math.random()*1.1
  };
}

function pickWander(b){
  b.wander.set((Math.random()-0.5)*(ARENA*1.6), 0, (Math.random()-0.5)*(ARENA*1.6));
}

function spawnBots(){
  BOTS.forEach(function(b){ scene.remove(b.group); });
  BOTS = [];
  var spots = [];
  for (var i=0;i<7;i++){
    var b = makeBot(i);
    var tries = 0, x, z;
    do {
      x = (Math.random()-0.5)*(ARENA*1.7);
      z = (Math.random()-0.5)*(ARENA*1.7);
      tries++;
    } while (tries < 60 && (Math.hypot(x-S.pos.x, z-S.pos.z) < 14 || blockedAt(x,z,1.2) ||
             spots.some(function(p){ return Math.hypot(p.x-x,p.z-z) < 5; })));
    b.pos.set(x,0,z);
    b.group.position.copy(b.pos);
    pickWander(b);
    spots.push({x:x,z:z});
    BOTS.push(b);
  }
  S.botsAlive = BOTS.length;
}

// ---------------- कोलिज़न ----------------
function blockedAt(x,z,r){
  for (var i=0;i<OBST.length;i++){
    var o = OBST[i];
    if (Math.abs(x-o.x) < o.hw + r && Math.abs(z-o.z) < o.hd + r) return true;
  }
  return false;
}
function collide(p, r){
  for (var i=0;i<OBST.length;i++){
    var o = OBST[i];
    var dx = p.x - o.x, dz = p.z - o.z;
    var ox = o.hw + r - Math.abs(dx);
    var oz = o.hd + r - Math.abs(dz);
    if (ox > 0 && oz > 0){
      if (ox < oz) p.x += (dx > 0 ? ox : -ox);
      else p.z += (dz > 0 ? oz : -oz);
    }
  }
  var lim = ARENA - 1.2;
  p.x = Math.max(-lim, Math.min(lim, p.x));
  p.z = Math.max(-lim, Math.min(lim, p.z));
}
function blocked3(x,z,y,r){
  for (var i=0;i<OBST.length;i++){
    var o = OBST[i];
    if (o.h <= y) continue;
    var cr = o.camR || 0;
    if (Math.abs(x-o.x) < (o.hw+cr) + r && Math.abs(z-o.z) < (o.hd+cr) + r) return true;
  }
  return false;
}
function los(x1,z1,x2,z2){
  var d = Math.hypot(x2-x1, z2-z1);
  var n = Math.max(2, Math.ceil(d/1.1));
  for (var i=1;i<n;i++){
    var t = i/n;
    if (blockedAt(x1+(x2-x1)*t, z1+(z2-z1)*t, 0.05)) return false;
  }
  return true;
}

// ---------------- गोलियाँ / ट्रेसर ----------------
var tracers = [];
function addTracer(ax,ay,az,bx,by,bz,color,life){
  var geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array([ax,ay,az,bx,by,bz]), 3));
  var mat = new T.LineBasicMaterial({ color:color, transparent:true, opacity:0.95 });
  var line = new T.Line(geo, mat);
  scene.add(line);
  tracers.push({ line:line, mat:mat, life:life||0.07, max:life||0.07 });
}
var projectiles = [];   // बॉट की गोलियाँ
var projGeo = new T.SphereGeometry(0.13, 8, 6);
var projMat = new T.MeshBasicMaterial({ color:0xff6a4a });

// ---------------- असर / सिक्के ----------------
var pickups = [];
var coinGeo = new T.OctahedronGeometry(0.28, 0);
var coinMat = new T.MeshStandardMaterial({ color:0xffcf4a, emissive:0x6b4a00, metalness:0.7, roughness:0.3 });

function dropCoin(x,z){
  var m = new T.Mesh(coinGeo, coinMat);
  m.position.set(x, 0.7, z);
  scene.add(m);
  pickups.push({ mesh:m, x:x, z:z, t:Math.random()*6, kind:'coin' });
}
var medMat = new T.MeshStandardMaterial({ color:0xffffff, emissive:0x1f6b3a, roughness:0.5 });
function dropMed(x,z){
  var g = new T.Group();
  var b = new T.Mesh(new T.BoxGeometry(0.5,0.5,0.5), medMat); g.add(b);
  var c1 = new T.Mesh(new T.BoxGeometry(0.34,0.12,0.52), new T.MeshBasicMaterial({ color:0x37c46b })); g.add(c1);
  var c2 = new T.Mesh(new T.BoxGeometry(0.12,0.34,0.52), new T.MeshBasicMaterial({ color:0x37c46b })); g.add(c2);
  g.position.set(x, 0.7, z);
  scene.add(g);
  pickups.push({ mesh:g, x:x, z:z, t:Math.random()*6, kind:'med' });
}

// ---------------- आवाज़ ----------------
var AC = null;
function audio(){
  if (AC) return AC;
  try { AC = new (window.AudioContext||window.webkitAudioContext)(); } catch(e){ AC = null; }
  return AC;
}
function beep(freq, dur, type, vol, slide){
  var ac = audio(); if (!ac) return;
  try {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square'; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40,slide), ac.currentTime + dur);
    g.gain.value = vol || 0.05;
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur);
  } catch(e){}
}

// ---------------- HUD ----------------
var hudCache = {};
function setText(id, txt){
  if (hudCache[id] === txt) return;
  hudCache[id] = txt;
  var n = el(id); if (n) n.textContent = txt;
}
function unlocked(i){ return MODS.weapons || S.kills >= WEAPONS[i].unlock; }

function updateHud(){
  var hp = Math.max(0, Math.round(S.hp));
  var fill = el('hpfill');
  if (fill){
    fill.style.width = Math.max(0, S.hp/S.maxhp*100) + '%';
    fill.parentNode.classList.toggle('low', S.hp <= 30);
  }
  setText('hptext', String(hp));
  setText('kills', String(S.kills));
  setText('coins', String(save.coins));
  setText('alive', S.botsAlive + 1 + ' खिलाड़ी बचे');
  var w = WEAPONS[S.weapon];
  setText('ammo', MODS.ammo ? '∞' : (S.reloading > 0 ? 'भर रहे…' : S.ammo + ' / ' + w.mag));
  var m = Math.floor(Math.max(0,S.zoneT)/60), s = Math.floor(Math.max(0,S.zoneT)%60);
  var zn = el('zone');
  if (zn){
    var zt = 'ज़ोन ' + m + ':' + (s<10?'0':'') + s + ' · ' + Math.round(S.zoneR) + 'm';
    if (zn.textContent !== zt) zn.textContent = zt;
    zn.classList.toggle('warn', S.zoneR < 14);
  }
  var chips = document.querySelectorAll('.wchip');
  for (var i=0;i<chips.length;i++){
    chips[i].classList.toggle('on', i === S.weapon);
    chips[i].classList.toggle('lock', !unlocked(i));
  }
  var on = MODS.god||MODS.ammo||MODS.weapons||MODS.speed;
  el('modon').classList.toggle('hide', !on);
}

function toast(txt, ms){
  var t = el('toast'); if (!t) return;
  t.textContent = txt; t.classList.add('on');
  clearTimeout(t._h);
  t._h = setTimeout(function(){ t.classList.remove('on'); }, ms || 1300);
}

function drawMini(){
  var c = el('mini'); if (!c) return;
  var g = c.getContext('2d');
  var W = c.width, R = W/2, sc = (W/2-6)/ARENA;
  g.clearRect(0,0,W,W);
  g.save();
  g.beginPath(); g.arc(R,R,R-3,0,Math.PI*2); g.clip();
  g.fillStyle = 'rgba(30,60,45,.55)'; g.fillRect(0,0,W,W);
  // ज़ोन
  g.beginPath(); g.arc(R,R,Math.max(2,S.zoneR*sc),0,Math.PI*2);
  g.strokeStyle = 'rgba(120,220,255,.85)'; g.lineWidth = 2; g.stroke();
  // रुकावटें
  g.fillStyle = 'rgba(210,200,180,.55)';
  for (var i=0;i<OBST.length;i++){
    var o = OBST[i];
    g.fillRect(R + o.x*sc - o.hw*sc, R + o.z*sc - o.hd*sc, o.hw*2*sc, o.hd*2*sc);
  }
  // बॉट
  for (var b=0;b<BOTS.length;b++){
    var bt = BOTS[b]; if (bt.dead) continue;
    g.beginPath(); g.arc(R + bt.pos.x*sc, R + bt.pos.z*sc, 2.6, 0, Math.PI*2);
    g.fillStyle = '#ff6a5a'; g.fill();
  }
  // खिलाड़ी
  g.save();
  g.translate(R + S.pos.x*sc, R + S.pos.z*sc);
  g.rotate(-S.yaw);
  g.beginPath(); g.moveTo(0,-5); g.lineTo(3.6,4); g.lineTo(-3.6,4); g.closePath();
  g.fillStyle = '#ffe9b0'; g.fill();
  g.restore();
  g.restore();
}

// ---------------- निशाना / फ़ायर ----------------
function forward(){
  return { x:-Math.sin(S.yaw), z:-Math.cos(S.yaw) };
}

function startReload(){
  var w = WEAPONS[S.weapon];
  if (MODS.ammo || S.reloading > 0 || S.ammo >= w.mag) return;
  S.reloading = w.reload;
  beep(320, 0.06, 'sine', 0.05, 180);
}

function playerShoot(){
  var w = WEAPONS[S.weapon];
  if (S.cool > 0 || S.reloading > 0 || S.phase !== 'play') return;
  if (!MODS.ammo && S.ammo <= 0){ startReload(); return; }

  S.cool = w.rate;
  if (!MODS.ammo) S.ammo--;
  if (!MODS.ammo && S.ammo <= 0) startReload();

  var ox = S.pos.x, oz = S.pos.z, oy = 1.35;
  var hitAny = false;

  for (var p=0;p<w.pellets;p++){
    var spread = (Math.random()-0.5) * w.spread * 2;
    var a = S.yaw + spread;
    var dx = -Math.sin(a), dz = -Math.cos(a);

    var bestT = w.range, best = null;
    for (var i=0;i<BOTS.length;i++){
      var b = BOTS[i]; if (b.dead) continue;
      var ex = b.pos.x - ox, ez = b.pos.z - oz;
      var t = ex*dx + ez*dz;
      if (t <= 0.4 || t > bestT) continue;
      var lat = Math.abs(ex*dz - ez*dx);
      if (lat > 0.72) continue;
      if (!los(ox, oz, b.pos.x, b.pos.z)) continue;
      bestT = t; best = b;
    }
    // दीवार आड़े आई?
    var wallT = bestT;
    for (var st=0.6; st<bestT; st+=0.6){
      if (blockedAt(ox+dx*st, oz+dz*st, 0.05)){ wallT = st; break; }
    }

    var hx = ox + dx*wallT, hz = oz + dz*wallT;
    addTracer(ox + dx*0.7, oy, oz + dz*0.7, hx, oy, hz, w.color, 0.06);

    if (best && wallT >= bestT - 0.05){
      damageBot(best, w.dmg * (w.pellets > 1 ? 1 : 1));
      hitAny = true;
    }
  }

  if (hitAny){ S.hitmark = 0.12; }
  muzzle.intensity = 2.6;
  beep(w.pellets > 1 ? 150 : 220, 0.07, 'square', 0.05, 90);
  pGun.position.z = -0.42;
}

function damageBot(b, dmg){
  if (b.dead) return;
  b.hp -= dmg;
  b.mat.emissive = new T.Color(0x552222);
  setTimeout(function(){ if (b.mat) b.mat.emissive = new T.Color(0x000000); }, 90);
  if (b.hp <= 0){
    b.dead = true; b.deadT = 0;
    S.kills++; S.botsAlive = Math.max(0, S.botsAlive - 1);
    save.coins += 5;
    save.best = Math.max(save.best, S.kills);
    persist();
    dropCoin(b.pos.x, b.pos.z);
    if (Math.random() < 0.35) dropMed(b.pos.x + 0.9, b.pos.z + 0.4);
    beep(660, 0.09, 'sine', 0.06, 880);
    toast('+' + 5 + ' सिक्के', 700);
    if (S.botsAlive === 0) win();
  }
  updateHud();
}

function damagePlayer(n){
  if (S.phase !== 'play') return;
  if (MODS.god) return;
  S.hp -= n;
  S.dmgFlash = 0.35;
  el('dmgflash').style.opacity = '0.85';
  setTimeout(function(){ el('dmgflash').style.opacity = '0'; }, 160);
  if (S.hp <= 0){ S.hp = 0; gameOver(); }
  updateHud();
}

// ---------------- बॉट दिमाग़ ----------------
function updateBots(dt){
  for (var i=0;i<BOTS.length;i++){
    var b = BOTS[i];
    if (b.dead){
      b.deadT += dt;
      b.group.rotation.z = Math.min(Math.PI/2, b.deadT*3.2);
      b.group.position.y = -Math.min(0.6, b.deadT*0.5);
      if (b.deadT > 1.6 && b.group.parent) scene.remove(b.group);
      continue;
    }
    var dx = S.pos.x - b.pos.x, dz = S.pos.z - b.pos.z;
    var d = Math.hypot(dx,dz) || 1;
    var see = d < 30 && los(b.pos.x, b.pos.z, S.pos.x, S.pos.z);

    if (see){ b.alert = 2.2; b.lastSeen.set(S.pos.x, 0, S.pos.z); }
    else b.alert = Math.max(0, b.alert - dt);

    var tx, tz;
    if (b.alert > 0){ tx = b.lastSeen.x; tz = b.lastSeen.z; }
    else {
      tx = b.wander.x; tz = b.wander.z;
      if (Math.hypot(tx-b.pos.x, tz-b.pos.z) < 2.5) pickWander(b);
    }

    var ax = tx - b.pos.x, az = tz - b.pos.z;
    var al = Math.hypot(ax,az) || 1;
    var dir = 1;
    if (see && d < 7) dir = -0.7;
    else if (see && d < 13) dir = 0;
    var mx = ax/al*dir, mz = az/al*dir;

    if (see){
      b.strafeT -= dt;
      if (b.strafeT <= 0){ b.strafe = Math.random()<0.5?-1:1; b.strafeT = 1+Math.random()*1.5; }
      mx += (-az/al) * b.strafe * 0.75;
      mz += ( ax/al) * b.strafe * 0.75;
    }

    var ml = Math.hypot(mx,mz) || 1;
    var np = { x: b.pos.x + (mx/ml)*b.speed*dt, z: b.pos.z + (mz/ml)*b.speed*dt };
    var before = Math.hypot(np.x-b.pos.x, np.z-b.pos.z);
    collide(np, 0.55);
    b.pos.x = np.x; b.pos.z = np.z;
    if (before < b.speed*dt*0.25) pickWander(b);   // अटक गया तो नया रास्ता

    b.yaw = Math.atan2(-dx, -dz);
    b.group.position.copy(b.pos);
    b.group.rotation.y = b.yaw;

    // सिर के ऊपर जान
    var pct = Math.max(0, b.hp/100);
    b.bar.scale.x = Math.max(0.05, pct);
    b.barMat.color.setHex(pct > 0.6 ? 0x49e08a : (pct > 0.3 ? 0xffd24a : 0xff5d5d));
    b.bar.quaternion.copy(camera.quaternion);

    // फ़ायर
    b.cd -= dt;
    if (see && d < 24 && b.cd <= 0){
      b.cd = 2.1 + Math.random()*1.5;
      var spread = (Math.random()-0.5) * (0.11 + d*0.008);
      var ang = Math.atan2(dz, dx) + spread;
      var proj = new T.Mesh(projGeo, projMat);
      proj.position.set(b.pos.x + Math.cos(ang)*0.7, 1.2, b.pos.z + Math.sin(ang)*0.7);
      scene.add(proj);
      projectiles.push({ mesh:proj, vx:Math.cos(ang)*25, vz:Math.sin(ang)*25, dmg:4+Math.random()*3, life:2.4 });
      beep(140, 0.05, 'square', 0.028, 70);
    }
  }
}

function updateProjectiles(dt){
  for (var i=projectiles.length-1;i>=0;i--){
    var p = projectiles[i];
    p.mesh.position.x += p.vx*dt;
    p.mesh.position.z += p.vz*dt;
    p.life -= dt;
    var hit = false;
    if (Math.hypot(p.mesh.position.x - S.pos.x, p.mesh.position.z - S.pos.z) < 0.85) hit = true;
    if (blockedAt(p.mesh.position.x, p.mesh.position.z, 0.1)) hit = true;
    if (hit || p.life <= 0){
      scene.remove(p.mesh);
      projectiles.splice(i,1);
      if (hit && p.life > 0) damagePlayer(p.dmg);
    }
  }
}

function updateTracers(dt){
  for (var i=tracers.length-1;i>=0;i--){
    var t = tracers[i];
    t.life -= dt;
    t.mat.opacity = Math.max(0, t.life / t.max);
    if (t.life <= 0){ scene.remove(t.line); t.line.geometry.dispose(); t.mat.dispose(); tracers.splice(i,1); }
  }
}

function updatePickups(dt){
  for (var i=pickups.length-1;i>=0;i--){
    var p = pickups[i];
    p.t += dt;
    p.mesh.rotation.y += dt*2.4;
    p.mesh.position.y = 0.7 + Math.sin(p.t*3)*0.12;
    if (Math.hypot(p.mesh.position.x - S.pos.x, p.mesh.position.z - S.pos.z) < 1.2){
      scene.remove(p.mesh);
      pickups.splice(i,1);
      if (p.kind === 'med'){
        S.hp = Math.min(S.maxhp, S.hp + 30);
        beep(760, 0.1, 'sine', 0.06, 980);
        toast('+30 जान', 900);
      } else {
        save.coins += 5;
        persist();
        beep(880, 0.07, 'sine', 0.05, 1200);
      }
      updateHud();
    }
  }
}

// ---------------- चलना / कैमरा ----------------
var input = { mx:0, mz:0 };
var keys = {};

function updatePlayer(dt){
  var speed = 5.4 * (MODS.speed ? 1.9 : 1);
  var fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);
  var rx = -fz, rz = fx;
  var mx = input.mx, mz = input.mz;
  // कीबोर्ड
  var kx = 0, kz = 0;
  if (keys['w'] || keys['arrowup']) kz += 1;
  if (keys['s'] || keys['arrowdown']) kz -= 1;
  if (keys['a'] || keys['arrowleft']) kx -= 1;
  if (keys['d'] || keys['arrowright']) kx += 1;
  if (kx || kz){
    var kl = Math.hypot(kx,kz);
    mx += kx/kl; mz += kz/kl;
  }
  var mag = Math.hypot(mx,mz);
  if (mag > 1){ mx /= mag; mz /= mag; mag = 1; }

  if (mag > 0.06){
    var vx = (fx*(-mz) + rx*mx) * speed * dt;
    var vz = (fz*(-mz) + rz*mx) * speed * dt;
    var np = { x:S.pos.x + vx, z:S.pos.z + vz };
    collide(np, 0.45);
    S.pos.x = np.x; S.pos.z = np.z;
    // चलने की हलचल
    var bob = Math.sin(S.t*11) * 0.05;
    pBody.position.y = 1.05 + bob;
    pLegs.position.y = 0.35 + bob*0.5;
  }

  playerG.position.set(S.pos.x, 0, S.pos.z);
  playerG.rotation.y = S.yaw;

  // ज़ोन से बाहर?
  var dist = Math.hypot(S.pos.x, S.pos.z);
  if (dist > S.zoneR){
    S.hp -= 3.5*dt;
    if (S.hp <= 0 && !MODS.god){ S.hp = 0; gameOver(); }
  }
}

function updateCamera(dt){
  if (S.phase === 'menu'){
    var a = S.t*0.18;
    camera.position.set(Math.cos(a)*30, 17, Math.sin(a)*30);
    camera.lookAt(0, 2, 0);
    return;
  }
  var fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);
  var dist = 7.6, height = 4.25 + S.pitch*4;
  // कैमरे और खिलाड़ी के बीच कोई दीवार/पेड़ आ रहा हो तो कैमरा पास लाओ
  var d = dist;
  for (var i=1;i<=12;i++){
    var t = i/12;
    var cx = S.pos.x - fx*dist*t, cz = S.pos.z - fz*dist*t;
    var cy = 1.45 + (height-1.45)*t;
    if (blocked3(cx, cz, cy, 0.4)){ d = Math.max(2.2, dist*t*0.86); break; }
  }
  if (S.camD == null) S.camD = d;
  S.camD += (d - S.camD) * Math.min(1, dt * (d < S.camD ? 20 : 4.5));
  d = S.camD;
  playerG.visible = d > 3.1;
  var tx = S.pos.x - fx*d, tz = S.pos.z - fz*d;
  camera.position.x += (tx - camera.position.x) * Math.min(1, dt*9);
  camera.position.z += (tz - camera.position.z) * Math.min(1, dt*9);
  camera.position.y += (height - camera.position.y) * Math.min(1, dt*7);
  camera.lookAt(S.pos.x + fx*12, 1.5 + S.pitch*3, S.pos.z + fz*12);
}

// ---------------- खेल प्रवाह ----------------
function startGame(){
  S.phase = 'play';
  S.hp = S.maxhp = 100; S.kills = 0; S.weapon = 0; S.ammo = WEAPONS[0].mag;
  S.reloading = 0; S.cool = 0; S.t = 0; S.zoneR = 34; S.zoneT = 150;
  S.pos.set(0,0,16); S.yaw = 0; S.pitch = -0.1;
  input.mx = 0; input.mz = 0;
  projectiles.forEach(function(p){ scene.remove(p.mesh); }); projectiles = [];
  pickups.forEach(function(p){ scene.remove(p.mesh); }); pickups = [];
  spawnBots();
  updateZoneMesh();
  camera.position.set(S.pos.x, 4, S.pos.z + 6);
  showScreen(null);
  updateHud();
  toast('दुश्मन ढूँढो', 1100);
  var ac = audio(); if (ac && ac.state === 'suspended') ac.resume();
}

function gameOver(){
  if (S.phase !== 'play') return;
  S.phase = 'over';
  save.best = Math.max(save.best, S.kills);
  persist();
  el('ov-title').textContent = 'तुम गिर गए';
  el('ov-text').innerHTML = 'किल: <b>' + S.kills + '</b> · सिक्के: <b>' + save.coins + '</b><br>सबसे ज़्यादा किल: ' + save.best;
  showScreen('over');
  updateHud();
}

function win(){
  if (S.phase !== 'play') return;
  S.phase = 'win';
  save.coins += 25;
  save.best = Math.max(save.best, S.kills);
  persist();
  el('ov-title').textContent = 'जीत गए!';
  el('ov-text').innerHTML = 'आख़िरी खिलाड़ी तुम हो · किल: <b>' + S.kills + '</b><br>इनाम: <b>+25 सिक्के</b> · कुल: ' + save.coins;
  showScreen('over');
  beep(700, 0.14, 'sine', 0.07, 1100);
  updateHud();
}

function showScreen(id){
  ['menu','over'].forEach(function(k){ el(k).classList.add('hide'); });
  if (id) el(id).classList.remove('hide');
  el('modpanel').classList.add('hide');
  el('hud').style.opacity = id ? '0' : '1';
}

function toMenu(){
  S.phase = 'menu';
  el('m-best').textContent = save.best;
  el('m-coins').textContent = save.coins;
  showScreen('menu');
}

// ---------------- मॉड मेन्यू ----------------
function setMod(key, val){
  MODS[key] = val;
  document.querySelectorAll('#modpanel .mp-row[data-mod]').forEach(function(row){
    if (row.getAttribute('data-mod') === key) row.classList.toggle('on', !!val);
  });
  if (key === 'weapons' && val) toast('सारे हथियार खुले', 1100);
  if (key === 'god' && val) toast('जान न ख़त्म', 1100);
  if (key === 'ammo' && val) { S.reloading = 0; S.ammo = WEAPONS[S.weapon].mag; toast('गोली न ख़त्म', 1100); }
  if (key === 'speed' && val) toast('दौड़ तेज़', 1100);
  updateHud();
}
function giveCoins(n){
  save.coins += n;
  persist();
  toast('+' + n + ' सिक्के', 1000);
  updateHud();
}

// ---------------- इनपुट ----------------
function bindStick(){
  var node = el('stick'), knob = node.querySelector('.knob');
  var id = null, R = 42;
  function move(ev){
    var r = node.getBoundingClientRect();
    var dx = ev.clientX - (r.left + r.width/2);
    var dy = ev.clientY - (r.top + r.height/2);
    var d = Math.hypot(dx,dy) || 1;
    var k = d > R ? R/d : 1;
    knob.style.transform = 'translate(' + (dx*k) + 'px,' + (dy*k) + 'px)';
    input.mx = (dx*k)/R;
    input.mz = -(dy*k)/R;
  }
  node.addEventListener('pointerdown', function(ev){
    id = ev.pointerId;
    try { node.setPointerCapture(id); } catch(e){}
    move(ev); ev.preventDefault();
  });
  node.addEventListener('pointermove', function(ev){ if (ev.pointerId === id) move(ev); });
  function end(ev){
    if (id !== null && ev.pointerId !== id) return;
    id = null; knob.style.transform = ''; input.mx = 0; input.mz = 0;
  }
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
}

function bindLook(){
  var id = null, lx = 0, ly = 0;
  cv.addEventListener('pointerdown', function(ev){
    id = ev.pointerId; lx = ev.clientX; ly = ev.clientY;
    try { cv.setPointerCapture(id); } catch(e){}
  });
  cv.addEventListener('pointermove', function(ev){
    if (ev.pointerId !== id) return;
    var dx = ev.clientX - lx, dy = ev.clientY - ly;
    lx = ev.clientX; ly = ev.clientY;
    S.yaw -= dx * 0.0042;
    S.pitch = Math.max(-0.28, Math.min(0.5, S.pitch - dy * 0.0016));
  });
  cv.addEventListener('pointerup', function(ev){ if (ev.pointerId === id) id = null; });
  cv.addEventListener('pointercancel', function(){ id = null; });
}

function bindButtons(){
  var fire = el('btn-fire');
  fire.addEventListener('pointerdown', function(ev){ ev.preventDefault(); S.firing = true; });
  ['pointerup','pointercancel','pointerleave'].forEach(function(e){
    fire.addEventListener(e, function(){ S.firing = false; });
  });
  el('btn-reload').addEventListener('click', function(){ startReload(); });
  document.querySelectorAll('.wchip').forEach(function(c){
    c.addEventListener('click', function(){
      var i = parseInt(c.getAttribute('data-w'), 10);
      if (!unlocked(i)){ toast('पहले ' + WEAPONS[i].unlock + ' किल करो', 1200); return; }
      S.weapon = i; S.ammo = WEAPONS[i].mag; S.reloading = 0;
      updateHud();
    });
  });
  el('btn-mod').addEventListener('click', function(){
    el('modpanel').classList.toggle('hide');
  });
  el('mp-close').addEventListener('click', function(){ el('modpanel').classList.add('hide'); });
  document.querySelectorAll('#modpanel .mp-row[data-mod]').forEach(function(row){
    row.addEventListener('click', function(){
      var k = row.getAttribute('data-mod');
      setMod(k, !MODS[k]);
    });
  });
  document.querySelectorAll('#modpanel .mp-row[data-act]').forEach(function(row){
    row.addEventListener('click', function(){ giveCoins(500); });
  });
  el('btn-play').addEventListener('click', startGame);
  el('btn-again').addEventListener('click', startGame);
  el('btn-home').addEventListener('click', toMenu);

  window.addEventListener('keydown', function(e){
    keys[e.key.toLowerCase()] = true;
    if (e.key === 'r' || e.key === 'R') startReload();
    if (e.key === 'm' || e.key === 'M') el('modpanel').classList.toggle('hide');
    if (e.key >= '1' && e.key <= '4'){
      var i = parseInt(e.key,10) - 1;
      if (unlocked(i)){ S.weapon = i; S.ammo = WEAPONS[i].mag; S.reloading = 0; updateHud(); }
    }
    if (e.key === ' '){ S.firing = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', function(e){
    keys[e.key.toLowerCase()] = false;
    if (e.key === ' ') S.firing = false;
  });
  window.addEventListener('mousedown', function(e){
    if (e.target === cv) S.firing = true;
  });
  window.addEventListener('mouseup', function(){ S.firing = false; });
}

// ---------------- लूप ----------------
var last = 0, hudAcc = 0, miniAcc = 0;

function step(dt){
  S.t += dt; S.frames = (S.frames||0) + 1;

  if (S.phase === 'play'){
    S.cool -= dt;
    if (S.reloading > 0){
      S.reloading -= dt;
      if (S.reloading <= 0){ S.reloading = 0; S.ammo = WEAPONS[S.weapon].mag; beep(520,0.05,'sine',0.05,700); }
    }
    if (S.firing) playerShoot();

    updatePlayer(dt);
    updateBots(dt);
    updateProjectiles(dt);
    updateTracers(dt);
    updatePickups(dt);

    if (S.zoneT > 0){
      S.zoneT -= dt;
      S.zoneR = Math.max(7, 34 - (150 - S.zoneT) * 0.18);
      updateZoneMesh();
    }

    pGun.position.z += (-0.5 - pGun.position.z) * Math.min(1, dt*14);
    muzzle.intensity *= Math.max(0, 1 - dt*16);
    if (S.hitmark > 0){ S.hitmark -= dt; el('hitmark').classList.add('on'); }
    else el('hitmark').classList.remove('on');

    hudAcc += dt; miniAcc += dt;
    if (hudAcc > 0.1){ hudAcc = 0; updateHud(); }
    if (miniAcc > 0.15){ miniAcc = 0; drawMini(); }
  } else if (S.phase === 'over' || S.phase === 'win'){
    updateTracers(dt);
  }

  updateCamera(dt);
}

function loop(now){
  requestAnimationFrame(loop);
  var dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (!window.__FREEZE) step(dt);
  renderer.render(scene, camera);
}

// ---------------- शुरुआत ----------------
function init(){
  resize();
  bindStick(); bindLook(); bindButtons();
  toMenu();
  updateZoneMesh();
  S.pos.set(0,0,16);
  playerG.position.copy(S.pos);
  requestAnimationFrame(loop);
}

// QA हुक (सिर्फ़ टेस्ट के लिए)
window.MNB = {
  S:S, MODS:MODS, save:save, start:startGame, setMod:setMod, giveCoins:giveCoins,
  damage:damagePlayer, bots:function(){ return BOTS; }, weapon:WEAPONS,
  menu:toMenu, fire:playerShoot, hitBot:damageBot, reload:startReload, input:input
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

if (location.search.indexOf('rects=1')>=0){setTimeout(function(){
  var ids=['hud','chips','topmid','mini','btn-mod','hpwrap','modon','weapons','stick','actions','btn-fire','btn-reload','ammo'];
  var r=[];
  ids.forEach(function(id){var e=document.getElementById(id); if(!e) return; var b=e.getBoundingClientRect(); r.push(id+':'+Math.round(b.left)+','+Math.round(b.top)+','+Math.round(b.right)+','+Math.round(b.bottom)+(getComputedStyle(e).display==='none'?'(hidden)':''));});
  var o=document.createElement('div'); o.id='qa-rects'; o.textContent=r.join(' | '); document.body.appendChild(o);
}, 1200);
}

// ---------------- ऑटो-खेल जाँच (?soak=1) ----------------
if (location.search.indexOf('soak=1') >= 0){
  setTimeout(function(){
    window.MNB.start();
    var secs = 45, dt = 1/60, n = Math.round(secs/dt), i;
    var shots0 = 0;
    for (i=0;i<n;i++){
      var S1 = window.MNB.S;
      if (S1.phase !== 'play') break;
      var bots = window.MNB.bots(), best = null, bd = 1e9;
      for (var k=0;k<bots.length;k++){
        var b = bots[k]; if (b.dead) continue;
        var d = Math.hypot(b.pos.x - S1.pos.x, b.pos.z - S1.pos.z);
        if (d < bd){ bd = d; best = b; }
      }
      if (best && bd < 40) S1.yaw = Math.atan2(-(best.pos.x - S1.pos.x), -(best.pos.z - S1.pos.z));
      var tt = i*dt;
      window.MNB.input.mx = Math.sin(tt*1.1) * 0.8;
      window.MNB.input.mz = Math.cos(tt*0.7) * 0.5;
      S1.firing = true;
      step(dt);
    }
    window.MNB.input.mx = 0; window.MNB.input.mz = 0;
    renderer.render(scene, camera);
    var S2 = window.MNB.S;
    var msg = 'SOAK sim=' + secs + 's | kills=' + S2.kills +
      ' | hp=' + Math.round(S2.hp) + ' | phase=' + S2.phase +
      ' | botsLeft=' + window.MNB.bots().filter(function(b){return !b.dead;}).length +
      ' | coins=' + window.MNB.save.coins +
      ' | frames=' + S2.frames +
      ' | errors=' + (window.__ERRS.length ? window.__ERRS.join(';') : 'none');
    var qa = document.getElementById('qa-out');
    qa.textContent = msg; qa.removeAttribute('hidden');
    document.title = 'SOAK:DONE';
  }, 300);
}

// ---------------- स्क्रीनशॉट मोड (?shot=menu|play|mod|over) ----------------
(function(){
  var m = location.search.match(/[?&]shot=([a-z]+)/);
  if (!m) return;
  var which = m[1];
  setTimeout(function(){
    if (which === 'menu'){ window.MNB.menu(); window.__FREEZE = true; return; }
    window.MNB.start();
    if (which === 'mod'){
      document.getElementById('btn-mod').click();
      window.__FREEZE = true;
    }
    if (which === 'over'){
      window.MNB.damage(200);
      window.__FREEZE = true;
    }
    if (which === 'action'){
      var S1 = window.MNB.S;
      window.MNB.setMod('god', true);
      var offs = [[0,-7],[3.2,-11],[-3.6,-15],[5.5,-19],[-6,-23],[1.5,-27],[8,-30]];
      var bs = window.MNB.bots();
      for (var bi=0;bi<bs.length;bi++){
        var o = offs[bi % offs.length];
        bs[bi].pos.set(S1.pos.x + o[0], 0, S1.pos.z + o[1]);
        bs[bi].group.position.copy(bs[bi].pos);
        bs[bi].alert = 2; bs[bi].lastSeen.set(S1.pos.x, 0, S1.pos.z);
      }
      S1.yaw = 0; S1.pitch = -0.05;
      for (var fi=0;fi<80;fi++){
        if (fi < 34) S1.firing = true; else S1.firing = false;
        step(1/60);
      }
      S1.firing = false; S1.hp = 78; S1.kills = Math.max(2, S1.kills);
      window.MNB.setMod('god', false);
      window.__FREEZE = true;
      updateHud();
      renderer.render(scene, camera);
    }
    if (which === 'play' || which === 'warm'){
      // थोड़ी देर चलने दो, फिर ज़रा-सा आगे बढ़ाओ
      var secs = which === 'warm' ? 12 : 0;
      for (var i=0;i<secs*60;i++){
        var S1 = window.MNB.S;
        var bots = window.MNB.bots(), best = null, bd = 1e9;
        for (var k=0;k<bots.length;k++){
          var b = bots[k]; if (b.dead) continue;
          var d = Math.hypot(b.pos.x - S1.pos.x, b.pos.z - S1.pos.z);
          if (d < bd){ bd = d; best = b; }
        }
        if (best && bd < 34) S1.yaw = Math.atan2(-(best.pos.x - S1.pos.x), -(best.pos.z - S1.pos.z));
        window.MNB.input.mx = Math.sin(i*0.02) * 0.5;
        window.MNB.input.mz = Math.cos(i*0.017) * 0.35;
        S1.firing = (i % 40) < 25;
        step(1/60);
      }
      window.MNB.input.mx = 0; window.MNB.input.mz = 0; window.MNB.S.firing = false;
      window.__FREEZE = true;
      renderer.render(scene, camera);
    }
  }, 500);
})();

// ---------------- स्वतः जाँच (?qa=1) ----------------
if (location.search.indexOf('qa=1') >= 0){
  var out = [];
  function log(k, v){ out.push(k + '=' + v); }
  function pev(node, type, x, y, id){
    var ev = new PointerEvent(type, { clientX:x, clientY:y, pointerId:id||7, bubbles:true, cancelable:true, isPrimary:true, pointerType:'touch' });
    node.dispatchEvent(ev);
  }
  setTimeout(function(){
    var S1 = window.MNB.S;
    log('phase0', S1.phase);
    window.MNB.start();
    log('phase1', S1.phase);
    log('bots', window.MNB.bots().length);
    log('hp', Math.round(S1.hp));

    // जॉयस्टिक (असली पॉइंटर इवेंट)
    var stick = document.getElementById('stick');
    var r = stick.getBoundingClientRect();
    pev(stick, 'pointerdown', r.left + r.width/2 + 30, r.top + r.height/2, 11);
    log('stickMx', Math.round(window.MNB.input.mx*100)/100);
    pev(stick, 'pointerup', r.left + r.width/2 + 30, r.top + r.height/2, 11);
    log('stickMxUp', Math.round(window.MNB.input.mx*100)/100);

    // फ़ायर बटन
    var fire = document.getElementById('btn-fire');
    var fr = fire.getBoundingClientRect();
    pev(fire, 'pointerdown', fr.left + 20, fr.top + 20, 12);
    log('firing', S1.firing);
    pev(fire, 'pointerup', fr.left + 20, fr.top + 20, 12);
    log('firingUp', S1.firing);

    // निशाना (कैनवास खींचना)
    var cvEl = document.getElementById('cv');
    var y0 = S1.yaw;
    pev(cvEl, 'pointerdown', 200, 300, 13);
    pev(cvEl, 'pointermove', 260, 300, 13);
    log('yawMoved', Math.abs(S1.yaw - y0) > 0.05);
    pev(cvEl, 'pointerup', 260, 300, 13);

    // मॉड: god
    window.MNB.setMod('god', true);
    window.MNB.damage(60);
    log('godHp', Math.round(S1.hp));
    window.MNB.setMod('god', false);
    window.MNB.damage(30);
    log('hurtHp', Math.round(S1.hp));
    S1.hp = 100;

    // मॉड: ammo
    window.MNB.setMod('ammo', true);
    var a0 = S1.ammo;
    for (var i=0;i<40;i++){ S1.cool = 0; window.MNB.fire(); }
    log('ammoBefore', a0);
    log('ammoAfter', S1.ammo);

    // मॉड: weapons
    window.MNB.setMod('weapons', true);
    log('weaponsUnlocked', document.querySelectorAll('.wchip.lock').length === 0);

    // मॉड: speed
    var p0 = S1.pos.z;
    window.MNB.setMod('speed', true);
    log('speedOn', window.MNB.MODS.speed);
    window.MNB.setMod('speed', false);

    // सिक्के
    var c0 = window.MNB.save.coins;
    window.MNB.giveCoins(500);
    log('coinsGain', window.MNB.save.coins - c0);

    // सब बॉट मारो -> जीत
    var bots = window.MNB.bots();
    for (var k=0;k<bots.length;k++){ bots[k].hp = 1; window.MNB.hitBot(bots[k], 5); }
    log('kills', S1.kills);
    log('phaseWin', S1.phase);
    log('overShown', !document.getElementById('over').classList.contains('hide'));
    var qa = document.getElementById('qa-out');
    qa.textContent = 'QA ' + out.join(' | ');
    document.title = 'QA:DONE';
  }, 900);
}

})();
