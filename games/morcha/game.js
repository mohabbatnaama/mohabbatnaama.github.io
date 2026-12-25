(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_morcha3d_v1';

var WEAPONS = [
  { name:'पिस्तौल',   dmg:14, rate:0.30, speed:26, spread:0.02, color:0xffe0a0 },
  { name:'राइफ़ल',    dmg:18, rate:0.17, speed:32, spread:0.015, color:0xfff0c0 },
  { name:'मशीनगन',    dmg:12, rate:0.085, speed:34, spread:0.06, color:0xffc46b },
  { name:'लंबी बंदूक', dmg:34, rate:0.42, speed:44, spread:0.004, color:0x9ee7ff },
  { name:'आग बरसाओ',  dmg:20, rate:0.12, speed:36, spread:0.09, color:0xff9a5a }
];

var save = { unlocked:1, best:0 };
try { var s = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.unlocked = Math.max(1, s.unlocked||1); save.best = s.best||0; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var ARENA = 14;          // आधा फैलाव
var el = function(id){ return document.getElementById(id); };

// ---------- renderer / scene ----------
var renderer = new T.WebGLRenderer({ canvas: cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.background = new T.Color(0x120d18);
scene.fog = new T.Fog(0x120d18, 30, 62);

var camera = new T.PerspectiveCamera(52, 1, 0.1, 200);
var camTarget = new T.Vector3();

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// lights
var hemi = new T.HemisphereLight(0xffd9a0, 0x2a1b33, 0.85);
scene.add(hemi);
var sun = new T.DirectionalLight(0xfff0d0, 1.15);
sun.position.set(12, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
sun.shadow.camera.far = 70;
scene.add(sun);
var rim = new T.PointLight(0xff7a4a, 0.7, 45);
rim.position.set(-10, 8, -8);
scene.add(rim);

// ---------- arena ----------
function floorTexture(){
  var c = document.createElement('canvas'); c.width = c.height = 256;
  var g = c.getContext('2d');
  g.fillStyle = '#241a30'; g.fillRect(0,0,256,256);
  g.strokeStyle = '#3a2a4c'; g.lineWidth = 3;
  for (var i=0;i<=4;i++){ var p = i*64;
    g.beginPath(); g.moveTo(p,0); g.lineTo(p,256); g.stroke();
    g.beginPath(); g.moveTo(0,p); g.lineTo(256,p); g.stroke();
  }
  g.fillStyle = 'rgba(255,217,160,.045)';
  for (var k=0;k<40;k++) g.fillRect(Math.random()*256, Math.random()*256, 6, 6);
  var t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(7,7);
  return t;
}
var floor = new T.Mesh(
  new T.BoxGeometry(ARENA*2, 0.6, ARENA*2),
  new T.MeshStandardMaterial({ map: floorTexture(), roughness:0.95, metalness:0.05 })
);
floor.position.y = -0.3; floor.receiveShadow = true;
scene.add(floor);

// बाहर की दीवारें
var wallMat = new T.MeshStandardMaterial({ color:0x3a2a4c, roughness:0.8 });
[[0,-ARENA],[0,ARENA],[-ARENA,0],[ARENA,0]].forEach(function(p,i){
  var w = (i<2) ? new T.BoxGeometry(ARENA*2+2, 2.4, 0.8) : new T.BoxGeometry(0.8, 2.4, ARENA*2+2);
  var m = new T.Mesh(w, wallMat);
  m.position.set(p[0], 1.2, p[1]);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
});

// रुकावटें (क्रेट)
var crateMat = new T.MeshStandardMaterial({ color:0x6b4a2e, roughness:0.85 });
var crates = [];
function addCrate(x,z,w,h,d){
  var m = new T.Mesh(new T.BoxGeometry(w,h,d), crateMat);
  m.position.set(x, h/2, z);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
  crates.push({ x:x, z:z, hw:w/2, hd:d/2 });
}
addCrate(-7,-5, 3,1.6,3); addCrate(7,-5, 3,1.6,3);
addCrate(-6, 7, 4,1.6,2); addCrate(6, 7, 4,1.6,2);
addCrate(0, 0, 2.4,1.4,2.4);
addCrate(-11, 2, 2,2.2,2); addCrate(11, 2, 2,2.2,2);

function blocked(x,z,r){
  for (var i=0;i<crates.length;i++){
    var c = crates[i];
    if (Math.abs(x-c.x) < c.hw + r && Math.abs(z-c.z) < c.hd + r) return c;
  }
  return null;
}

// ---------- player ----------
var playerGroup = new T.Group();
var bodyMat = new T.MeshStandardMaterial({ color:0x2f8f5b, roughness:0.55, metalness:0.15 });
var skinMat = new T.MeshStandardMaterial({ color:0xd9a066, roughness:0.7 });
var gunMat  = new T.MeshStandardMaterial({ color:0x2a2230, roughness:0.4, metalness:0.6 });

var body = new T.Mesh(new T.CylinderGeometry(0.42,0.5,1.1,14), bodyMat);
body.position.y = 0.85; body.castShadow = true; playerGroup.add(body);
var head = new T.Mesh(new T.SphereGeometry(0.34,16,12), skinMat);
head.position.y = 1.62; head.castShadow = true; playerGroup.add(head);
var gun = new T.Mesh(new T.BoxGeometry(0.16,0.16,0.9), gunMat);
gun.position.set(0.3, 1.15, -0.55); gun.castShadow = true; playerGroup.add(gun);
var muzzle = new T.PointLight(0xffd9a0, 0, 8);
muzzle.position.set(0.3, 1.15, -1.1); playerGroup.add(muzzle);
scene.add(playerGroup);

// ---------- bullets ----------
var bulletGeo = new T.SphereGeometry(0.12, 8, 6);
var bullets = [];   // {mesh, vx,vz, dmg, life, mine}
var bpool = [];
function getBulletMesh(color){
  var m;
  if (bpool.length){ m = bpool.pop(); m.material.color.setHex(color); }
  else {
    m = new T.Mesh(bulletGeo, new T.MeshBasicMaterial({ color:color }));
  }
  m.visible = true; scene.add(m); return m;
}
function freeBullet(b){ scene.remove(b.mesh); bpool.push(b.mesh); }

// ---------- enemies ----------
var enemies = [];
var enemyGeo = {
  body: new T.CylinderGeometry(0.42,0.5,1.1,12),
  head: new T.SphereGeometry(0.33,14,10)
};
function makeEnemy(type, lv){
  var g = new T.Group();
  var col = type==='boss' ? 0x8e3cd6 : (type==='sniper' ? 0xd9772f : 0xc0392b);
  var mat = new T.MeshStandardMaterial({ color:col, roughness:0.6, metalness:0.1 });
  var scale = type==='boss' ? 1.9 : 1;
  var b = new T.Mesh(enemyGeo.body, mat); b.position.y = 0.85*scale; b.scale.setScalar(scale); b.castShadow = true; g.add(b);
  var h = new T.Mesh(enemyGeo.head, mat.clone()); h.position.y = 1.62*scale; h.scale.setScalar(scale); h.castShadow = true; g.add(h);
  if (type==='boss'){ // सींग
    var hornMat = new T.MeshStandardMaterial({ color:0xffd9a0, roughness:0.4 });
    [-1,1].forEach(function(s){
      var horn = new T.Mesh(new T.ConeGeometry(0.12,0.5,8), hornMat);
      horn.position.set(0.28*s, 2.1, 0); g.add(horn);
    });
  }
  var e = {
    type:type, lv:lv, group:g, mat:mat, hp:0, maxhp:0, spd:0, r:0.55*scale, cd:1+Math.random(), hit:0,
    baseColor:col
  };
  if (type==='gunda'){ e.hp = 30+9*lv; e.spd = 3.0+0.18*lv; }
  else if (type==='sniper'){ e.hp = 26+7*lv; e.spd = 2.2+0.08*lv; }
  else { e.hp = 260+110*lv; e.spd = 1.9+0.06*lv; }
  e.maxhp = e.hp;
  return e;
}

// ---------- state ----------
var S = {
  phase:'menu', level:1, wave:0, waves:3, score:0, hp:100, maxhp:100,
  px:0, pz:6, aimx:0, aimz:-1, firing:false,
  waveActive:false, toSpawn:0, spawnTimer:0, boss:false, inv:0, t:0,
  move:{ x:0, z:0 }, autoFire:false
};
function weapon(){ return WEAPONS[Math.min(WEAPONS.length-1, Math.floor((S.level-1)/2))]; }

function clearField(){
  bullets.forEach(freeBullet); bullets = [];
  enemies.forEach(function(e){ scene.remove(e.group); }); enemies = [];
}

function startLevel(lv){
  clearField();
  S.level = lv; S.wave = 0; S.score = 0; S.hp = S.maxhp = 100;
  S.px = 0; S.pz = 6; S.inv = 0; S.waveActive = false;
  nextWave();
}
function nextWave(){
  S.wave++;
  if (S.wave > S.waves){ levelClear(); return; }
  var lv = S.level;
  S.boss = (S.wave === S.waves && lv % 2 === 0);
  S.toSpawn = S.boss ? 1 : (3 + lv + (S.wave-1)*2);
  S.spawnTimer = 0; S.waveActive = true;
  updateHud();
}
function spawnEnemy(){
  var lv = S.level;
  var type = S.boss ? 'boss' : (Math.random() < 0.35 + lv*0.03 ? 'sniper' : 'gunda');
  var e = makeEnemy(type, lv);
  var ang = Math.random()*Math.PI*2, rad = ARENA-2.2;
  var x = Math.cos(ang)*rad, z = Math.sin(ang)*rad;
  if (blocked(x,z,0.6)){ x *= 0.7; z *= 0.7; }
  e.group.position.set(x, 0, z);
  scene.add(e.group);
  enemies.push(e);
}

// ---------- shooting ----------
var lastShot = 0;
function shoot(dt){
  var w = weapon();
  lastShot -= dt;
  if (lastShot > 0) return;
  lastShot = w.rate;
  var spread = (Math.random()-0.5) * w.spread * 2;
  var dx = S.aimx, dz = S.aimz;
  var ca = Math.cos(spread), sa = Math.sin(spread);
  var rx = dx*ca - dz*sa, rz = dx*sa + dz*ca;
  var mesh = getBulletMesh(w.color);
  mesh.position.set(S.px + rx*0.9, 1.15, S.pz + rz*0.9);
  bullets.push({ mesh:mesh, vx:rx*w.speed, vz:rz*w.speed, dmg:w.dmg, life:1.6, mine:true });
  muzzle.intensity = 2.2;
  gun.rotation.x = -0.12;
}

function enemyShoot(e){
  var p = e.group.position;
  var dx = S.px - p.x, dz = S.pz - p.z;
  var d = Math.hypot(dx,dz) || 1;
  var shots = e.type==='boss' ? 3 : 1;
  for (var i=0;i<shots;i++){
    var a = Math.atan2(dz,dx) + (i-(shots-1)/2) * 0.22;
    var mesh = getBulletMesh(0xff5a4a);
    mesh.position.set(p.x, 1.1, p.z);
    bullets.push({ mesh:mesh, vx:Math.cos(a)*15, vz:Math.sin(a)*15, dmg: e.type==='boss'?14:9, life:2.2, mine:false });
  }
}

function damage(n){
  if (S.inv > 0) return;
  S.hp -= n; S.inv = 0.35;
  if (S.hp <= 0){ S.hp = 0; gameOver(); }
  updateHud();
}

// ---------- hud / screens ----------
function updateHud(){
  var bar = document.querySelector('#hud-hp i');
  if (bar){ bar.style.width = Math.max(0, S.hp/S.maxhp*100) + '%';
    document.querySelector('#hud-hp span').textContent = Math.max(0,Math.round(S.hp)); }
  el('hud-level').textContent = 'लेवल ' + S.level;
  el('hud-wave').textContent = 'लहर ' + Math.min(S.wave, S.waves) + '/' + S.waves;
  el('hud-score').textContent = S.score;
  el('hud-weapon').textContent = weapon().name;
}
function show(id){ ['menu','over','clear'].forEach(function(k){ el(k).classList.add('hide'); }); if(id) el(id).classList.remove('hide'); }

function levelClear(){
  S.waveActive = false;
  save.best = Math.max(save.best, S.score);
  save.unlocked = Math.max(save.unlocked, S.level+1);
  persist();
  el('cl-text').innerHTML = 'स्कोर ' + S.score + ' · सबसे अच्छा ' + save.best + '<br>अगला हथियार: ' + WEAPONS[Math.min(WEAPONS.length-1, Math.floor(S.level/2))].name;
  S.phase = 'clear'; show('clear');
}
function gameOver(){
  S.phase = 'over';
  save.best = Math.max(save.best, S.score);
  persist();
  el('ov-text').innerHTML = 'स्कोर ' + S.score + ' · लेवल ' + S.level + '<br>सबसे अच्छा ' + save.best;
  show('over');
}

// ---------- input ----------
function stick(node, onMove, onEnd){
  var knob = node.querySelector('.knob');
  var id = null, cx = 0, cy = 0, R = 46;
  function pos(t){ var r = node.getBoundingClientRect(); return { x: t.clientX - (r.left+r.width/2), y: t.clientY - (r.top+r.height/2) }; }
  function move(t){
    var p = pos(t); var d = Math.hypot(p.x,p.y);
    var k = d > R ? R/d : 1;
    var dx = p.x*k, dy = p.y*k;
    knob.style.transform = 'translate('+dx+'px,'+dy+'px)';
    onMove(dx/R, dy/R);
  }
  node.addEventListener('pointerdown', function(ev){
    id = ev.pointerId; node.setPointerCapture(id); move(ev); ev.preventDefault();
  });
  node.addEventListener('pointermove', function(ev){ if (ev.pointerId===id) move(ev); });
  function end(ev){
    if (ev.pointerId!==id) return;
    id = null; knob.style.transform=''; onEnd();
  }
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
  node.addEventListener('pointerleave', function(ev){ if (ev.pointerId===id) end(ev); });
}

stick(el('stickL'), function(x,y){ S.move.x = x; S.move.z = y; }, function(){ S.move.x = 0; S.move.z = 0; });
stick(el('stickR'), function(x,y){
  var d = Math.hypot(x,y);
  if (d > 0.22){ S.aimx = x/d; S.aimz = y/d; S.autoFire = true; }
  else S.autoFire = false;
}, function(){ S.autoFire = false; });

// कीबोर्ड (डेस्कटॉप जाँच के लिए)
var keys = {};
window.addEventListener('keydown', function(e){ keys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', function(e){ keys[e.key.toLowerCase()] = false; });

// ---------- buttons ----------
el('btn-play').onclick = function(){ S.phase='play'; show(null); startLevel(1); };
el('btn-retry').onclick = function(){ S.phase='play'; show(null); startLevel(S.level); };
el('btn-next').onclick = function(){ S.phase='play'; show(null); startLevel(S.level+1); };

// ---------- loop ----------
var last = 0;
function frame(now){
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (now - last)/1000 || 0.016); last = now;
  S.t += dt;
  if (S.phase === 'play') step(dt);
  render(dt);
}

function step(dt){
  var sp = 5.6;
  var mx = S.move.x, mz = S.move.z;
  if (keys['a']||keys['arrowleft']) mx = -1;
  if (keys['d']||keys['arrowright']) mx = 1;
  if (keys['w']||keys['arrowup']) mz = -1;
  if (keys['s']||keys['arrowdown']) mz = 1;
  if (keys[' ']) { S.autoFire = true; S.aimx = 0; S.aimz = -1; }

  var nx = S.px + mx*sp*dt, nz = S.pz + mz*sp*dt;
  var lim = ARENA - 0.9;
  nx = Math.max(-lim, Math.min(lim, nx));
  nz = Math.max(-lim, Math.min(lim, nz));
  var hit = blocked(nx, nz, 0.5);
  if (!hit){ S.px = nx; S.pz = nz; }
  else {
    if (!blocked(nx, S.pz, 0.5)) S.px = nx;
    if (!blocked(S.px, nz, 0.5)) S.pz = nz;
  }
  if (S.inv > 0) S.inv -= dt;

  // player mesh
  playerGroup.position.set(S.px, 0, S.pz);
  var face = Math.atan2(S.aimx, S.aimz);
  playerGroup.rotation.y = face;
  muzzle.intensity *= 0.82;

  // firing
  if (S.autoFire) shoot(dt);

  // waves
  if (S.waveActive && S.toSpawn > 0){
    S.spawnTimer -= dt;
    if (S.spawnTimer <= 0){ spawnEnemy(); S.toSpawn--; S.spawnTimer = Math.max(0.35, 1.0 - S.level*0.05); }
  }

  // enemies
  for (var i=enemies.length-1;i>=0;i--){
    var e = enemies[i], p = e.group.position;
    var dx = S.px - p.x, dz = S.pz - p.z, d = Math.hypot(dx,dz) || 1;
    var want = e.type==='sniper' ? 9 : (e.type==='boss' ? 7 : 0);
    var dir = d > want ? 1 : (d < want-1.5 ? -1 : 0);
    var stepx = (dx/d) * e.spd * dir * dt, stepz = (dz/d) * e.spd * dir * dt;
    if (!blocked(p.x+stepx, p.z+stepz, e.r*0.8)){ p.x += stepx; p.z += stepz; }
    else { p.x += stepz*0.6; p.z -= stepx*0.6; }
    e.group.lookAt(S.px, p.y, S.pz);
    if (e.hit > 0){ e.hit -= dt; if (e.hit <= 0) e.mat.color.setHex(e.baseColor); }

    e.cd -= dt;
    if (e.cd <= 0 && (e.type==='sniper'||e.type==='boss') && d < 26){ enemyShoot(e); e.cd = e.type==='boss' ? 1.5 : 2.2; }
    if (d < e.r + 0.75 && S.inv <= 0) damage(e.type==='boss' ? 16 : 9);
  }

  // bullets
  for (var b=bullets.length-1;b>=0;b--){
    var bl = bullets[b];
    bl.mesh.position.x += bl.vx*dt;
    bl.mesh.position.z += bl.vz*dt;
    bl.life -= dt;
    var px = bl.mesh.position.x, pz = bl.mesh.position.z;
    var dead = bl.life <= 0 || Math.abs(px) > ARENA || Math.abs(pz) > ARENA || blocked(px,pz,0.05);

    if (!dead && bl.mine){
      for (var j=enemies.length-1;j>=0;j--){
        var en = enemies[j], ep = en.group.position;
        if (Math.hypot(px-ep.x, pz-ep.z) < en.r + 0.18){
          en.hp -= bl.dmg; en.hit = 0.09; en.mat.color.setHex(0xffffff);
          dead = true;
          if (en.hp <= 0){
            S.score += en.type==='boss' ? 150 : 15;
            scene.remove(en.group); enemies.splice(j,1);
            updateHud();
          }
          break;
        }
      }
    } else if (!dead && !bl.mine){
      if (Math.hypot(px-S.px, pz-S.pz) < 0.75){ damage(bl.dmg); dead = true; }
    }
    if (dead){ freeBullet(bl); bullets.splice(b,1); }
  }

  // wave clear?
  if (S.waveActive && S.toSpawn === 0 && enemies.length === 0){
    S.waveActive = false;
    if (S.wave >= S.waves) levelClear(); else nextWave();
  }
}

function render(dt){
  // camera follows player
  var tx = S.px*0.85, tz = S.pz*0.85;
  camera.position.x += (tx - camera.position.x) * Math.min(1, dt*4);
  camera.position.z += (tz + 13 - camera.position.z) * Math.min(1, dt*4);
  camera.position.y = 13.5;
  camTarget.set(tx*0.9, 0.6, tz*0.9 - 2.5);
  camera.lookAt(camTarget);
  renderer.render(scene, camera);
}

// ---------- debug hook (जाँच के लिए) ----------
window.__mo = {
  get state(){ return { phase:S.phase, level:S.level, wave:S.wave, score:S.score, hp:S.hp, alive:S.hp>0,
    enemies:enemies.length, bullets:bullets.length, toSpawn:S.toSpawn, weapon:weapon().name,
    px:+S.px.toFixed(2), pz:+S.pz.toFixed(2) }; },
  start: function(lv){ S.phase='play'; show(null); startLevel(lv||1); },
  move: function(x,z){ S.move.x=x; S.move.z=z; },
  aim: function(x,z){ S.aimx=x; S.aimz=z; S.autoFire=true; },
  stop: function(){ S.move.x=S.move.z=0; S.autoFire=false; },
  hurt: function(n){ damage(n); },
  spawnAt: function(x,z,type){ var e=makeEnemy(type||'gunda', S.level); e.group.position.set(x,0,z); scene.add(e.group); enemies.push(e); return enemies.length; },
  enemiesPos: function(){ return enemies.map(function(e){ return {x:+e.group.position.x.toFixed(2), z:+e.group.position.z.toFixed(2), hp:e.hp, type:e.type}; }); }
};

resize();
el('m-best').textContent = save.best;
el('m-lvl').textContent = save.unlocked;
show('menu');
requestAnimationFrame(frame);
})();
