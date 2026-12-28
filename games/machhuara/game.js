(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_machhuara_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, level:1 };
try { var s = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s.best||0; save.level = s.level||1; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var Z_MIN = 4.6, Z_MAX = 7.0, FISH_Y = -0.05, HOOK_X = -0.55;
var tmpV = new T.Vector3();

var S = {
  phase:'menu', score:0, lives:3, level:1, caught:0, need:4,
  hookZ:5.2, hookDir:1, hookSpeed:0.75, t:0, spawnT:0, toastT:0,
  fish:[], rings:[]
};

var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.background = new T.Color(0xa8d4ee);
scene.fog = new T.Fog(0xcfe6f5, 30, 80);

var camera = new T.PerspectiveCamera(50, 1, 0.1, 300);
camera.position.set(0, 3.0, -1.5);
camera.lookAt(0, 0.8, 5.5);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

(function sky(){
  var c = document.createElement('canvas'); c.width = 8; c.height = 256;
  var g = c.getContext('2d');
  var gr = g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,'#1f5f9e'); gr.addColorStop(0.45,'#4f8fc0'); gr.addColorStop(0.8,'#8dbfdb'); gr.addColorStop(1,'#a9cfe4');
  g.fillStyle = gr; g.fillRect(0,0,8,256);
  var dome = new T.Mesh(new T.SphereGeometry(190, 24, 16),
    new T.MeshBasicMaterial({ map:new T.CanvasTexture(c), side:T.BackSide, fog:false }));
  scene.add(dome);
})();

scene.add(new T.HemisphereLight(0xeaf6ff, 0x2a5a4a, 1.0));
scene.add(new T.AmbientLight(0xffffff, 0.22));
var sun = new T.DirectionalLight(0xfff3d6, 1.1);
sun.position.set(-7, 13, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left = -10; sun.shadow.camera.right = 10;
sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
sun.shadow.camera.far = 60;
scene.add(sun);

function waterTex(){
  var c = document.createElement('canvas'); c.width = c.height = 512;
  var g = c.getContext('2d');
  var gr = g.createLinearGradient(0,0,0,512);
  gr.addColorStop(0,'#2b86b8'); gr.addColorStop(1,'#175a86');
  g.fillStyle = gr; g.fillRect(0,0,512,512);
  for (var i=0;i<160;i++){
    g.strokeStyle = 'rgba(255,255,255,'+(0.03+Math.random()*0.06)+')';
    g.lineWidth = 1 + Math.random()*2;
    var y = Math.random()*512, w = 20 + Math.random()*70;
    g.beginPath(); g.moveTo(Math.random()*512, y); g.quadraticCurveTo(Math.random()*512, y-6, Math.random()*512+w, y); g.stroke();
  }
  return new T.CanvasTexture(c);
}
var water = new T.Mesh(new T.PlaneGeometry(70, 70),
  new T.MeshStandardMaterial({ map:waterTex(), transparent:true, opacity:0.58, roughness:0.25, metalness:0.2 }));
water.rotation.x = -Math.PI/2; water.position.set(0, 0, 12);
scene.add(water);

var bed = new T.Mesh(new T.PlaneGeometry(70, 70),
  new T.MeshStandardMaterial({ color:0x1b4a58, roughness:1 }));
bed.rotation.x = -Math.PI/2; bed.position.set(0, -2.2, 12);
scene.add(bed);

(function shore(){
  var bank = new T.Mesh(new T.BoxGeometry(70, 1.2, 7),
    new T.MeshStandardMaterial({ color:0x5f8f46, roughness:1 }));
  bank.position.set(0, 0.30, 21.5); bank.receiveShadow = true; scene.add(bank);
  var edge = new T.Mesh(new T.BoxGeometry(70, 0.30, 0.6),
    new T.MeshStandardMaterial({ color:0x7c8a4c, roughness:1 }));
  edge.position.set(0, 0.08, 18.1); edge.receiveShadow = true; scene.add(edge);
  var reedM = new T.MeshStandardMaterial({ color:0x4d7a33, roughness:1 });
  for (var r=0;r<40;r++){
    var h = 0.35 + Math.random()*0.75;
    var reed = new T.Mesh(new T.ConeGeometry(0.07, h, 5), reedM);
    reed.position.set(-26 + r*1.32 + Math.random()*0.8, 0.16 + h/2, 18.0 + Math.random()*0.9);
    reed.rotation.z = (Math.random()-0.5)*0.25;
    scene.add(reed);
  }
  for (var t=0;t<13;t++){
    var g = new T.Group();
    var trunk = new T.Mesh(new T.CylinderGeometry(0.15,0.2,1.7,7),
      new T.MeshStandardMaterial({ color:0x7a5230, roughness:1 }));
    trunk.position.y = 0.85;
    var leaf = new T.Mesh(new T.ConeGeometry(1.0, 2.4, 8),
      new T.MeshStandardMaterial({ color:0x3f7a35, roughness:1 }));
    leaf.position.y = 2.4;
    g.add(trunk, leaf);
    g.position.set(-26 + t*4.4 + Math.random()*2, 0.85, 21.8 + Math.random()*3.5);
    scene.add(g);
  }
})();

(function pier(){
  var wood = new T.MeshStandardMaterial({ color:0x8a5a2f, roughness:0.9 });
  var dark = new T.MeshStandardMaterial({ color:0x5d3a1c, roughness:0.95 });
  for (var i=0;i<5;i++){
    var plank = new T.Mesh(new T.BoxGeometry(1.25, 0.14, 0.42), i%2 ? wood : dark);
    plank.position.set(0.62, 0.30, 1.5 + i*0.46);
    plank.castShadow = true; plank.receiveShadow = true; scene.add(plank);
  }
  [[0.05,1.4],[1.19,1.4],[0.05,3.2],[1.19,3.2]].forEach(function(q){
    var post = new T.Mesh(new T.CylinderGeometry(0.07,0.09,2.2,8), dark);
    post.position.set(q[0], -0.7, q[1]); post.castShadow = true; scene.add(post);
  });
})();

var man = new T.Group();
var rod = null, rodTip = null;
(function(){
  var skin = new T.MeshStandardMaterial({ color:0x9a6a3f, roughness:0.85 });
  var shirt = new T.MeshStandardMaterial({ color:0xc0392b, roughness:0.8 });
  var pant = new T.MeshStandardMaterial({ color:0x2c3e50, roughness:0.85 });
  var hatM = new T.MeshStandardMaterial({ color:0xe0c070, roughness:0.9 });

  function box(w,h,d,mat,x,y,z){ var m = new T.Mesh(new T.BoxGeometry(w,h,d), mat); m.position.set(x||0,y||0,z||0); m.castShadow = true; man.add(m); return m; }

  box(0.16,0.68,0.18, pant, -0.12, 0.34, 0);
  box(0.16,0.68,0.18, pant, 0.12, 0.34, 0);
  box(0.20,0.12,0.30, hatM, -0.12, 0.02, 0.04);
  box(0.20,0.12,0.30, hatM, 0.12, 0.02, 0.04);
  box(0.52,0.62,0.34, shirt, 0, 0.98, 0);
  box(0.54,0.08,0.36, pant, 0, 0.70, 0);

  var head = new T.Mesh(new T.SphereGeometry(0.16, 16, 12), skin);
  head.position.set(0, 1.46, 0); head.castShadow = true; man.add(head);
  var hat = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 0.05, 16), hatM);
  hat.position.set(0, 1.58, 0); man.add(hat);
  var hat2 = new T.Mesh(new T.CylinderGeometry(0.16, 0.19, 0.15, 14), hatM);
  hat2.position.set(0, 1.65, 0); man.add(hat2);

  var armL = new T.Mesh(new T.BoxGeometry(0.13,0.46,0.13), skin);
  armL.position.set(-0.30, 1.02, 0.18); armL.rotation.x = -0.85; man.add(armL);
  var armR = new T.Mesh(new T.BoxGeometry(0.13,0.46,0.13), skin);
  armR.position.set(0.30, 1.02, 0.18); armR.rotation.x = -0.85; man.add(armR);

  rod = new T.Mesh(new T.CylinderGeometry(0.022, 0.036, 2.4, 6),
    new T.MeshStandardMaterial({ color:0x3b2a18, roughness:0.8 }));
  rod.position.set(0.05, 1.42, 0.72);
  rod.rotation.x = 0.62;
  man.add(rod);
  rodTip = new T.Object3D();
  rodTip.position.set(0, 1.2, 0);
  rod.add(rodTip);
})();
scene.add(man);
man.scale.setScalar(0.84);
man.position.set(0.66, 0.37, 2.60);

var hook = new T.Group();
(function(){
  var red = new T.MeshStandardMaterial({ color:0xff3b2f, roughness:0.35, emissive:0x661208 });
  var white = new T.MeshStandardMaterial({ color:0xfff6e0, roughness:0.4 });
  var ball = new T.Mesh(new T.SphereGeometry(0.17, 16, 12), red);
  hook.add(ball);
  var band = new T.Mesh(new T.SphereGeometry(0.172, 16, 8, 0, Math.PI*2, 0, Math.PI*0.4), white);
  band.position.y = 0.03; hook.add(band);
  var stem = new T.Mesh(new T.CylinderGeometry(0.02,0.02,0.28,6), white);
  stem.position.y = -0.22; hook.add(stem);
})();
scene.add(hook);

var lineGeo = new T.BufferGeometry().setFromPoints([new T.Vector3(0,2.6,1.5), new T.Vector3(0,0.1,5.2)]);
var line = new T.Line(lineGeo, new T.LineBasicMaterial({ color:0xf8fbfd, transparent:true, opacity:0.9 }));
scene.add(line);

var guideGeo = new T.BufferGeometry().setFromPoints([new T.Vector3(HOOK_X,0.03,Z_MIN), new T.Vector3(HOOK_X,0.03,Z_MAX)]);
var guide = new T.Line(guideGeo, new T.LineBasicMaterial({ color:0xffffff, transparent:true, opacity:0.28 }));
scene.add(guide);

var FISH_COLORS = [0xf1c40f, 0xe67e22, 0x9b59b6, 0x1abc9c, 0xe74c3c, 0x3498db, 0xf39c12];
function makeFish(size){
  var g = new T.Group();
  var col = FISH_COLORS[Math.floor(Math.random()*FISH_COLORS.length)];
  var mat = new T.MeshStandardMaterial({ color:col, roughness:0.5 });
  var body = new T.Mesh(new T.SphereGeometry(0.24, 16, 12), mat);
  body.scale.set(1.95, 0.95, 0.55); g.add(body);
  var tail = new T.Mesh(new T.ConeGeometry(0.22, 0.30, 4), mat);
  tail.rotation.z = Math.PI/2; tail.position.x = -0.56; tail.scale.set(1, 1, 0.3); g.add(tail);
  var fin = new T.Mesh(new T.ConeGeometry(0.12, 0.24, 4), mat);
  fin.position.set(0, 0.20, 0); fin.scale.set(1, 1, 0.28); g.add(fin);
  var eyeW = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), new T.MeshStandardMaterial({ color:0xffffff }));
  eyeW.position.set(0.36, 0.06, 0.10); g.add(eyeW);
  var eye = new T.Mesh(new T.SphereGeometry(0.04, 8, 8), new T.MeshStandardMaterial({ color:0x14100c }));
  eye.position.set(0.40, 0.06, 0.11); g.add(eye);
  g.scale.setScalar(size);
  return { g:g, tail:tail };
}
function makeJunk(){
  var g = new T.Group();
  var bottle = new T.Mesh(new T.CylinderGeometry(0.13, 0.15, 0.5, 10),
    new T.MeshStandardMaterial({ color:0x66b877, roughness:0.35, transparent:true, opacity:0.92 }));
  bottle.rotation.z = Math.PI/2; g.add(bottle);
  var cap = new T.Mesh(new T.CylinderGeometry(0.075,0.075,0.1,8),
    new T.MeshStandardMaterial({ color:0x2f6f4a }));
  cap.rotation.z = Math.PI/2; cap.position.x = 0.3; g.add(cap);
  return { g:g, tail:null };
}

function spawnFish(x, z, size, kind){
  var o = kind === 'junk' ? makeJunk() : makeFish(size);
  o.x = x; o.z = z; o.kind = kind === 'junk' ? 'junk' : 'fish';
  o.size = size;
  o.pts = size >= 0.95 ? 4 : size >= 0.7 ? 2 : 1;
  o.speed = -(1.0 + S.level*0.20) * (1.2 - size*0.15);
  o.g.position.set(x, FISH_Y, z);
  o.g.rotation.y = Math.PI;
  scene.add(o.g);
  S.fish.push(o);
  return o;
}

function splash(x, z){
  var ring = new T.Mesh(new T.RingGeometry(0.18, 0.30, 20),
    new T.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0.8, side:T.DoubleSide }));
  ring.rotation.x = -Math.PI/2; ring.position.set(x, 0.04, z);
  scene.add(ring);
  S.rings.push({ m:ring, t:0 });
}

function updateHud(){
  var dots = el('lives').children;
  for (var i=0;i<dots.length;i++) dots[i].className = i < S.lives ? 'on' : '';
  el('score').textContent = S.score;
  el('best').textContent = 'सबसे अच्छा ' + save.best;
  el('lvl').textContent = 'लेवल ' + S.level + ' · ' + S.caught + '/' + S.need + ' मछली';
}
function toast(txt){
  var t = el('toast'); t.textContent = txt; t.classList.add('on'); S.toastT = 0.85;
}
function show(id){ ['menu','over'].forEach(function(k){ el(k).classList.toggle('hide', k !== id); }); }

function startGame(){
  S.phase = 'play'; S.score = 0; S.lives = 3; S.level = 1; S.caught = 0; S.need = 4;
  S.hookZ = 5.2; S.hookDir = 1; S.hookSpeed = 0.8; S.t = 0; S.spawnT = 0.5;
  S.fish.slice().forEach(function(f){ scene.remove(f.g); });
  S.fish = [];
  S.rings.slice().forEach(function(r){ scene.remove(r.m); }); S.rings = [];
  show(''); updateHud(); toast('लेवल 1');
}
function gameOver(){
  S.phase = 'over';
  el('ov-title').textContent = 'खेल खत्म';
  el('ov-text').textContent = 'अंक ' + S.score + ' · लेवल ' + S.level + ' · ' + S.caught + '/' + S.need + ' मछली। सबसे अच्छा ' + save.best + '।';
  show('over'); updateHud();
}
function levelUp(){
  S.level++;
  if (S.level > save.level){ save.level = S.level; persist(); }
  S.caught = 0; S.need = 4 + (S.level-1); S.lives = 3;
  S.hookSpeed = Math.min(1.9, 0.8 + S.level*0.12);
  toast('लेवल ' + S.level);
  updateHud();
}

function strike(){
  if (S.phase !== 'play') return;
  var best = null, bestD = 99;
  for (var i=0;i<S.fish.length;i++){
    var f = S.fish[i];
    if (Math.abs(f.x - HOOK_X) > 0.75) continue;
    var dz = Math.abs(f.z - S.hookZ);
    if (dz < 0.55 && dz < bestD){ bestD = dz; best = f; }
  }
  if (!best) return;
  var idx = S.fish.indexOf(best);
  S.fish.splice(idx,1);
  scene.remove(best.g);
  if (best.kind === 'junk'){
    S.lives--; toast('कचरा!');
    updateHud();
    if (S.lives <= 0) gameOver();
    return;
  }
  S.score += best.pts; S.caught++;
  if (S.score > save.best){ save.best = S.score; persist(); }
  splash(best.x, best.z);
  toast('+' + best.pts);
  updateHud();
  if (S.caught >= S.need) levelUp();
}

function step(dt){
  S.t += dt;
  S.hookZ += S.hookDir * S.hookSpeed * dt;
  if (S.hookZ > Z_MAX){ S.hookZ = Z_MAX; S.hookDir = -1; }
  if (S.hookZ < Z_MIN){ S.hookZ = Z_MIN; S.hookDir = 1; }
  hook.position.set(HOOK_X, 0.10 + Math.sin(S.t*4)*0.03, S.hookZ);

  var pts = lineGeo.attributes.position;
  if (rodTip){
    rodTip.getWorldPosition(tmpV);
    pts.setXYZ(0, tmpV.x, tmpV.y, tmpV.z);
  }
  pts.setXYZ(1, HOOK_X, 0.22, S.hookZ);
  pts.needsUpdate = true;

  for (var i=S.fish.length-1; i>=0; i--){
    var f = S.fish[i];
    f.x += f.speed*dt;
    f.g.position.x = f.x;
    f.g.position.y = FISH_Y + Math.sin(S.t*2 + f.z)*0.03;
    if (f.tail) f.tail.rotation.y = Math.sin(S.t*8 + f.x)*0.45;
    if (f.x < -4.2){ scene.remove(f.g); S.fish.splice(i,1); }
  }

  S.spawnT -= dt;
  if (S.spawnT <= 0){
    S.spawnT = Math.max(0.6, 1.4 - S.level*0.12);
    var r = Math.random();
    var kind = r < 0.18 ? 'junk' : 'fish';
    var size = kind === 'junk' ? 0.85 : (Math.random() < 0.18 ? 1.0 : Math.random() < 0.5 ? 0.75 : 0.55);
    var z = Z_MIN + 0.2 + Math.random()*(Z_MAX - Z_MIN - 0.4);
    spawnFish(3.2, z, size, kind);
  }

  for (var k=S.rings.length-1; k>=0; k--){
    var rr = S.rings[k];
    rr.t += dt;
    rr.m.scale.setScalar(1 + rr.t*3.4);
    rr.m.material.opacity = Math.max(0, 0.8 - rr.t*1.7);
    if (rr.t > 0.55){ scene.remove(rr.m); S.rings.splice(k,1); }
  }

  if (S.toastT > 0){ S.toastT -= dt; if (S.toastT <= 0) el('toast').classList.remove('on'); }
}

cv.addEventListener('pointerdown', function(e){ e.preventDefault(); strike(); });
window.addEventListener('keydown', function(e){
  if (e.code === 'Space' || e.code === 'Enter'){
    e.preventDefault();
    if (S.phase !== 'play') startGame(); else strike();
  }
});
el('btn-play').addEventListener('click', startGame);
el('btn-retry').addEventListener('click', startGame);

var last = 0, FROZEN = false;
function frame(now){
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (now - last)/1000 || 0.016); last = now;
  if (S.phase === 'play' && !FROZEN) step(dt);
  renderer.render(scene, camera);
}

window.__mh = {
  get state(){ return { phase:S.phase, score:S.score, lives:S.lives, level:S.level, caught:S.caught,
    need:S.need, hookZ:+S.hookZ.toFixed(2), fish:S.fish.length,
    list:S.fish.map(function(f){ return { x:+f.x.toFixed(2), z:+f.z.toFixed(2), kind:f.kind, pts:f.pts }; }) }; },
  start: startGame,
  tick: function(dt,n){ var k=n||1; for (var i=0;i<k;i++) step(dt||0.016); },
  freeze: function(v){ FROZEN = !!v; },
  spawn: function(x,z,size,kind){ return spawnFish(x,z,size||0.85,kind||'fish'); },
  setHook: function(z){ S.hookZ = z; },
  strike: strike,
  project: function(x,y,z){ var v = new T.Vector3(x,y,z).project(camera); return { x:+v.x.toFixed(2), y:+v.y.toFixed(2) }; },
  clear: function(){ S.fish.slice().forEach(function(f){ scene.remove(f.g); }); S.fish = []; }
};

resize();
el('m-best').textContent = save.best;
el('m-lvl').textContent = save.level;
updateHud(); show('menu');
requestAnimationFrame(frame);
})();
