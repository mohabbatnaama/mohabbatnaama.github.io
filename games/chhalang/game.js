(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_chhalang_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, level:1 };
try { var s0 = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s0.best||0; save.level = s0.level||1; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var GRAV = 20, JUMP_V = 7.2, PLAT_D = 5.0, SEA_Y = -9;

var S = { phase:'menu', score:0, meters:0, lives:3, level:1, need:120, coins:0,
          v:6.5, y:0, vy:0, air:false, fall:false, runT:0, toastT:0, shake:0, t:0, frozen:false,
          plats:[], coinsArr:[] };

function cvs(w,h){ var c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function skyTex(){
  var c=cvs(8,256), g=c.getContext('2d');
  var gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0.00,'#2f6fb0');
  gr.addColorStop(0.30,'#5a9ed6');
  gr.addColorStop(0.58,'#8fc4e8');
  gr.addColorStop(0.80,'#c4e2f4');
  gr.addColorStop(1.00,'#e6f2fb');
  g.fillStyle=gr; g.fillRect(0,0,8,256);
  return new T.CanvasTexture(c);
}
function stoneTex(){
  var c=cvs(64,64), g=c.getContext('2d');
  g.fillStyle='#8d8577'; g.fillRect(0,0,64,64);
  for (var i=0;i<900;i++){
    g.fillStyle = Math.random()<0.5 ? 'rgba(120,112,100,.5)' : 'rgba(160,152,138,.45)';
    g.fillRect(Math.random()*64, Math.random()*64, 2.5, 2.5);
  }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(2,2); return t;
}
function grassTopTex(){
  var c=cvs(64,64), g=c.getContext('2d');
  g.fillStyle='#2c6a2e'; g.fillRect(0,0,64,64);
  for (var i=0;i<700;i++){
    g.fillStyle = Math.random()<0.5 ? 'rgba(30,80,32,.65)' : 'rgba(74,142,66,.32)';
    g.fillRect(Math.random()*64, Math.random()*64, 2, 2);
  }
  return new T.CanvasTexture(c);
}

var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.fog = new T.Fog(0xc2dcee, 70, 300);

var sky = new T.Mesh(new T.SphereGeometry(260, 24, 16),
  new T.MeshBasicMaterial({ map:skyTex(), side:T.BackSide, depthWrite:false, fog:false }));
scene.add(sky);

var camera = new T.PerspectiveCamera(50, 1, 0.1, 500);
camera.position.set(0, 3.9, -6.0);
camera.lookAt(0, 0.75, 7.2);

scene.add(new T.HemisphereLight(0xe8f4ff, 0x3d5a44, 0.72));
var sun = new T.DirectionalLight(0xfff4dc, 0.92);
sun.position.set(-10, 20, -4); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-10; sun.shadow.camera.right=10;
sun.shadow.camera.top=14; sun.shadow.camera.bottom=-6;
sun.shadow.camera.near=1; sun.shadow.camera.far=50;
scene.add(sun);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

/* sea */
var sea = new T.Mesh(new T.PlaneGeometry(420, 420),
  new T.MeshStandardMaterial({ color:0x2a6f9e, roughness:0.35, metalness:0.2 }));
sea.rotation.x = -Math.PI/2; sea.position.set(0, SEA_Y, 40); scene.add(sea);

/* mountains */
(function mountains(){
  var m = new T.MeshStandardMaterial({ color:0x44607a, roughness:1 });
  for (var i=0;i<8;i++){
    var h = 9 + Math.random()*10;
    var c = new T.Mesh(new T.ConeGeometry(7+Math.random()*6, h, 5), m);
    c.position.set(-110 + i*30 + Math.random()*12, SEA_Y + h/2 - 1.0, 165 + Math.random()*40);
    scene.add(c);
  }
})();

/* clouds */
var clouds = [];
(function makeClouds(){
  var cm = new T.MeshStandardMaterial({ color:0xffffff, roughness:1, transparent:true, opacity:0.92 });
  for (var i=0;i<10;i++){
    var g = new T.Group();
    var n = 2 + Math.floor(Math.random()*3);
    for (var j=0;j<n;j++){
      var s = new T.Mesh(new T.SphereGeometry(1.1 + Math.random()*0.9, 10, 8), cm);
      s.position.set((Math.random()-0.5)*2.6, (Math.random()-0.5)*0.5, (Math.random()-0.5)*1.6);
      s.scale.y = 0.62;
      g.add(s);
    }
    var side = Math.random() < 0.5 ? -1 : 1;
    g.position.set(side*(7 + Math.random()*16), 9 + Math.random()*8, 25 + Math.random()*45);
    g.userData.v = 0.5 + Math.random()*0.7;
    scene.add(g); clouds.push(g);
  }
})();

/* platforms */
var stoneM = new T.MeshStandardMaterial({ map:stoneTex(), roughness:1 });
var grassM = new T.MeshStandardMaterial({ map:grassTopTex(), roughness:1 });
var trunkM = new T.MeshStandardMaterial({ color:0x6b4a2a, roughness:1 });
var leafM  = new T.MeshStandardMaterial({ color:0x2f7a36, roughness:1 });

function makePlatform(w, d){
  var dep = d || PLAT_D;
  var g = new T.Group();
  var body = new T.Mesh(new T.BoxGeometry(w, 1.1, dep), stoneM);
  body.position.y = -0.55; body.castShadow = true; body.receiveShadow = true; g.add(body);
  var top = new T.Mesh(new T.BoxGeometry(w*0.98, 0.10, dep*0.98), grassM);
  top.position.y = 0.02; top.receiveShadow = true; g.add(top);
  g.userData.d = dep;
  if (d && d >= 10){ while (g.children.length > 2) g.remove(g.children[g.children.length-1]); }
  var r = Math.random();
  var side = Math.random() < 0.5 ? -1 : 1;
  var dx = side*(w/2 - 0.42);
  var dz = (Math.random() < 0.5 ? -1 : 1)*(dep/2 - 0.7);
  if (r < 0.34){
    var tr = new T.Mesh(new T.CylinderGeometry(0.11, 0.15, 1.0, 7), trunkM);
    tr.position.set(dx, 0.5, dz); g.add(tr);
    var lf = new T.Mesh(new T.ConeGeometry(0.62, 1.3, 7), leafM);
    lf.position.set(dx, 1.55, dz); g.add(lf);
  } else if (r < 0.56){
    var rk = new T.Mesh(new T.DodecahedronGeometry(0.26), stoneM);
    rk.position.set(dx, 0.16, dz); g.add(rk);
  }
  g.userData.w = w;
  scene.add(g);
  return g;
}
var coinM = new T.MeshStandardMaterial({ color:0xffcf3d, roughness:0.35, metalness:0.5, emissive:0x6b4a00, emissiveIntensity:0.4 });
var coinGeo = new T.CylinderGeometry(0.20, 0.20, 0.06, 14);
function makeCoin(z){
  var c = new T.Mesh(coinGeo, coinM);
  c.rotation.x = Math.PI/2;
  c.position.set(0, 0.95, z);
  scene.add(c); return c;
}

function speed(){ return 6.5 + 0.85*(S.level-1); }
function platWidth(){
  var w = 2.7 - 0.12*(S.level-1);
  return Math.max(1.5, w);
}
function resetWorld(){
  S.plats.forEach(function(p){ scene.remove(p); });
  S.coinsArr.forEach(function(c){ scene.remove(c); });
  S.plats = []; S.coinsArr = [];
  var p0 = makePlatform(3.8, 12); p0.position.set(0, 0, 3.0); p0.userData.bare = true; S.plats.push(p0);
  var p1 = makePlatform(3.4, 6); p1.position.set(0, 0, 3.0 + 6 + 2.6 + 3); S.plats.push(p1);
  for (var i=0;i<4;i++) extend();
}
function extend(){
  var last = S.plats[S.plats.length-1];
  var gap = S.v * (0.40 + Math.random()*0.14);
  var w = platWidth();
  var p = makePlatform(w);
  p.position.set(0, 0, last.position.z + (last.userData.d||PLAT_D)/2 + gap + PLAT_D/2);
  S.plats.push(p);
  if (Math.random() < 0.65){
    var c = makeCoin(p.position.z);
    S.coinsArr.push(c);
  }
}
function under(){
  for (var i=0;i<S.plats.length;i++){
    var p = S.plats[i];
    if (Math.abs(p.position.z) < (p.userData.d||PLAT_D)/2 - 0.10) return p;
  }
  return null;
}
function showToast(txt){
  var t = el('toast'); if(!t) return;
  t.textContent = txt; t.classList.add('on'); S.toastT = 0.95;
}
function hud(){
  el('score').textContent = Math.floor(S.score);
  el('lvl').textContent = 'लेवल ' + S.level + ' · ' + Math.floor(S.meters) + '/' + S.need + ' मीटर';
  el('best').textContent = 'सबसे अच्छा ' + Math.floor(save.best);
  var d = el('lives').children;
  for (var i=0;i<d.length;i++) d[i].className = i < S.lives ? 'on' : '';
}
function jump(){
  if (S.phase !== 'play') return;
  if (S.air || S.fall) return;
  S.air = true; S.vy = JUMP_V;
}
function loseLife(){
  S.lives--; S.shake = 0.3; hud();
  if (S.lives <= 0){ gameOver(); return; }
  showToast('गिर गए!');
  S.y = 0; S.vy = 0; S.air = false; S.fall = false;
  resetWorld();
}
function gameOver(){
  S.phase = 'over';
  if (S.score > save.best) save.best = S.score;
  persist(); hud();
  el('ov-text').textContent = 'कुल ' + Math.floor(S.score) + ' अंक, लेवल ' + S.level + ', ' + S.coins + ' सिक्के। सबसे अच्छा: ' + Math.floor(save.best) + '।';
  el('over').classList.remove('hide');
}
function levelUp(){
  S.level++; S.need = 120 + 60*(S.level-1); S.meters = 0;
  if (S.lives < 3) S.lives++;
  if (S.level > save.level) save.level = S.level;
  S.v = speed();
  persist(); hud(); showToast('लेवल ' + S.level + '!');
}
function start(){
  S.phase = 'play'; S.score = 0; S.meters = 0; S.lives = 3; S.level = 1; S.need = 120; S.coins = 0;
  S.v = speed(); S.y = 0; S.vy = 0; S.air = false; S.fall = false; S.runT = 0; S.shake = 0;
  resetWorld();
  el('menu').classList.add('hide'); el('over').classList.add('hide');
  hud();
}

/* ---------- character ---------- */
var boy = new T.Group(), legL, legR, armL, armR;
(function buildBoy(){
  var skin = new T.MeshStandardMaterial({ color:0xb9835a, roughness:0.85 });
  var shirt = new T.MeshStandardMaterial({ color:0xe2622f, roughness:0.85 });
  var pant = new T.MeshStandardMaterial({ color:0x23395d, roughness:0.9 });
  var capM = new T.MeshStandardMaterial({ color:0x2f8f6f, roughness:0.85 });
  var bagM = new T.MeshStandardMaterial({ color:0x8a5a2f, roughness:0.9 });
  function bx(w,h,d,m,x,y,z){ var b=new T.Mesh(new T.BoxGeometry(w,h,d),m); b.position.set(x,y,z); b.castShadow=true; return b; }

  legL = new T.Group();
  legL.add(bx(0.15,0.42,0.16, pant, 0, -0.21, 0));
  legL.add(bx(0.17,0.10,0.24, new T.MeshStandardMaterial({ color:0x2a2a2a, roughness:0.9 }), 0, -0.44, 0.03));
  legL.position.set(-0.11, 0.46, 0); boy.add(legL);
  legR = new T.Group();
  legR.add(bx(0.15,0.42,0.16, pant, 0, -0.21, 0));
  legR.add(bx(0.17,0.10,0.24, new T.MeshStandardMaterial({ color:0x2a2a2a, roughness:0.9 }), 0, -0.44, 0.03));
  legR.position.set(0.11, 0.46, 0); boy.add(legR);

  boy.add(bx(0.42,0.48,0.26, shirt, 0, 0.72, 0));
  boy.add(bx(0.30,0.26,0.14, bagM, 0, 0.78, -0.19));
  armL = new T.Group();
  armL.add(bx(0.11,0.34,0.12, shirt, 0, -0.15, 0));
  armL.add(bx(0.10,0.14,0.11, skin, 0, -0.37, 0));
  armL.position.set(-0.26, 0.92, 0); boy.add(armL);
  armR = new T.Group();
  armR.add(bx(0.11,0.34,0.12, shirt, 0, -0.15, 0));
  armR.add(bx(0.10,0.14,0.11, skin, 0, -0.37, 0));
  armR.position.set(0.26, 0.92, 0); boy.add(armR);

  var head = new T.Mesh(new T.SphereGeometry(0.155, 14, 12), skin);
  head.position.set(0, 1.12, 0.01); head.castShadow = true; boy.add(head);
  var cap = new T.Mesh(new T.SphereGeometry(0.168, 14, 10, 0, Math.PI*2, 0, Math.PI/2), capM);
  cap.position.set(0, 1.15, 0.01); boy.add(cap);
  boy.add(bx(0.30,0.035,0.17, capM, 0, 1.15, 0.14));
  boy.position.set(0, 0, 0);
  scene.add(boy);
})();

function step(dt){
  S.t += dt;
  if (S.toastT > 0){ S.toastT -= dt; if (S.toastT <= 0) el('toast').classList.remove('on'); }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt*1.2);

  // clouds drift
  for (var ci=0; ci<clouds.length; ci++){
    var cl = clouds[ci];
    cl.position.z -= cl.userData.v*dt;
    if (cl.position.z < 8) cl.position.z = 62 + Math.random()*18;
  }

  if (S.phase !== 'play'){
    boy.rotation.z = 0;
    return;
  }

  S.v = speed();
  var dz = S.v*dt;
  S.meters += dz; S.score += dz;

  // move platforms
  for (var i=0;i<S.plats.length;i++){
    S.plats[i].position.z -= dz;
  }
  for (var j=0;j<S.coinsArr.length;j++){
    var c = S.coinsArr[j];
    c.position.z -= dz;
    c.rotation.z += dt*3;
  }
  // recycle
  while (S.plats.length && S.plats[0].position.z < -16){
    scene.remove(S.plats.shift());
  }
  while (S.coinsArr.length && S.coinsArr[0].position.z < -16){
    scene.remove(S.coinsArr.shift());
  }
  if (S.plats.length && S.plats[S.plats.length-1].position.z < 42) extend();

  // vertical
  if (S.fall){
    S.y -= 11*dt;
    if (S.y < -7){ loseLife(); }
  } else if (S.air){
    S.vy -= GRAV*dt; S.y += S.vy*dt;
    if (S.y <= 0 && S.vy < 0){
      if (under()){ S.y = 0; S.vy = 0; S.air = false; }
      else { S.fall = true; S.y = 0; }
    }
  } else {
    if (!under()) S.fall = true;
  }

  // coins
  for (var k=0;k<S.coinsArr.length;k++){
    var cc = S.coinsArr[k];
    if (Math.abs(cc.position.z) < 0.55 && S.y > -0.2 && S.y < 1.7){
      scene.remove(cc); S.coinsArr.splice(k,1); k--;
      S.coins++; S.score += 5;
      showToast('+5 सिक्का');
      hud();
    }
  }

  if (S.meters >= S.need) levelUp();

  // character pose
  boy.position.y = S.y;
  if (S.fall){ boy.rotation.z = Math.min(1.2, boy.rotation.z + dt*3); }
  else {
    boy.rotation.z = 0;
    if (S.air){
      legL.rotation.x = -0.7; legR.rotation.x = 0.5;
      armL.rotation.x = -2.0; armR.rotation.x = -2.0;
    } else {
      S.runT += dt*13;
      var sw = Math.sin(S.runT);
      legL.rotation.x = sw*0.85; legR.rotation.x = -sw*0.85;
      armL.rotation.x = -sw*0.7; armR.rotation.x = sw*0.7;
      boy.position.y = Math.abs(Math.sin(S.runT))*0.045;
    }
  }
  camera.position.x = (Math.random()-0.5)*S.shake*0.3;
  hud();
}

function loop(ts){
  requestAnimationFrame(loop);
  var dt = loop.last ? Math.min(0.05, (ts - loop.last)/1000) : 0.016;
  loop.last = ts;
  if (!S.frozen) step(dt);
  renderer.render(scene, camera);
}

function tap(e){ if (e) e.preventDefault(); jump(); }
cv.addEventListener('pointerdown', tap);
window.addEventListener('keydown', function(e){ if (e.code === 'Space' || e.code === 'Enter'){ e.preventDefault(); jump(); } });
el('btn-play').addEventListener('click', function(e){ e.stopPropagation(); start(); });
el('btn-retry').addEventListener('click', function(e){ e.stopPropagation(); start(); });

resize();
el('m-best').textContent = Math.floor(save.best);
el('m-lvl').textContent = save.level;
hud();
requestAnimationFrame(loop);

window.__ch = {
  state: S,
  start: start,
  tick: function(dt, n){ for (var i=0;i<(n||1);i++) step(dt||0.016); },
  freeze: function(v){ S.frozen = !!v; },
  jump: jump,
  under: under,
  plats: function(){ return S.plats; },
  project: function(x,y,z){ var v = new T.Vector3(x,y,z).project(camera); return { x:v.x, y:v.y }; },
  camera: camera,
  scene: scene
};
})();
