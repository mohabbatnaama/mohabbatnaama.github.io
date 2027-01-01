(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_bhoolbhulaiya_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, level:1 };
try { var s0 = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s0.best||0; save.level = s0.level||1; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var CS = 2.2, WALL_H = 1.55, WALL_T = 0.20, WALK = 0.30, ENEMY_STEP = 0.46;
var DIRS = [ {dx:0,dz:-1}, {dx:1,dz:0}, {dx:0,dz:1}, {dx:-1,dz:0} ];
var OPP = [2,3,0,1];

var S = { phase:'menu', score:0, level:1, lives:3, coins:0, need:3,
          n:9, maze:null, t:0, frozen:false, toastT:0, hitT:0,
          player:{ci:0,cj:0,dir:2,x:0,z:0,moving:false,from:null,to:null,mt:0,turnT:0,anim:0},
          enemy:{ci:0,cj:0,dir:0,x:0,z:0,moving:false,from:null,to:null,mt:0,anim:0},
          coinsArr:[], gate:null };

function cvs(w,h){ var c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function skyTex(){
  var c=cvs(8,256), g=c.getContext('2d');
  var gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0.00,'#2c6ba8'); gr.addColorStop(0.34,'#5b9fd2');
  gr.addColorStop(0.66,'#9ccbe8'); gr.addColorStop(0.88,'#cfe7f3'); gr.addColorStop(1.00,'#eaf4f8');
  g.fillStyle=gr; g.fillRect(0,0,8,256);
  return new T.CanvasTexture(c);
}
function grassTex(){
  var c=cvs(128,128), g=c.getContext('2d');
  g.fillStyle='#356f33'; g.fillRect(0,0,128,128);
  for (var i=0;i<2200;i++){
    g.fillStyle = Math.random()<0.5 ? 'rgba(30,74,30,.5)' : 'rgba(96,158,80,.28)';
    g.fillRect(Math.random()*128, Math.random()*128, 2, 3);
  }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(20,20); return t;
}
function hedgeTex(){
  var c=cvs(128,128), g=c.getContext('2d');
  g.fillStyle='#1f5c2a'; g.fillRect(0,0,128,128);
  for (var i=0;i<2600;i++){
    var r=Math.random();
    g.fillStyle = r<0.34 ? 'rgba(18,64,24,.75)' : (r<0.7 ? 'rgba(46,116,52,.8)' : 'rgba(96,166,84,.55)');
    var s = 2 + Math.random()*3;
    g.fillRect(Math.random()*128, Math.random()*128, s, s);
  }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(2,1); return t;
}

var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.fog = new T.Fog(0xbcd8ee, 55, 190);

var sky = new T.Mesh(new T.SphereGeometry(200, 24, 16),
  new T.MeshBasicMaterial({ map:skyTex(), side:T.BackSide, depthWrite:false, fog:false }));
scene.add(sky);

var camera = new T.PerspectiveCamera(46, 1, 0.1, 400);
camera.position.set(0, 3.2, -6);
camera.lookAt(0, 1.0, 2);

scene.add(new T.HemisphereLight(0xeaf6ff, 0x3d5a44, 0.78));
var sun = new T.DirectionalLight(0xfff3d8, 0.95);
sun.position.set(-12, 22, -8); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-16; sun.shadow.camera.right=16;
sun.shadow.camera.top=16; sun.shadow.camera.bottom=-16;
sun.shadow.camera.near=1; sun.shadow.camera.far=70;
scene.add(sun);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

var ground = new T.Mesh(new T.PlaneGeometry(220, 220), new T.MeshStandardMaterial({ map:grassTex(), roughness:1 }));
ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);

/* distant hills + trees outside the maze */
(function hills(){
  var m = new T.MeshStandardMaterial({ color:0x3f5f7c, roughness:1 });
  for (var i=0;i<9;i++){
    var h = 9 + Math.random()*10;
    var c = new T.Mesh(new T.ConeGeometry(9+Math.random()*6, h, 5), m);
    c.position.set(-110 + i*28 + Math.random()*12, h/2 - 1.5, 95 + Math.random()*40);
    scene.add(c);
  }
})();
var clouds = [];
(function makeClouds(){
  var cm = new T.MeshStandardMaterial({ color:0xffffff, roughness:1, transparent:true, opacity:0.92 });
  for (var i=0;i<12;i++){
    var g = new T.Group();
    var n = 2 + Math.floor(Math.random()*3);
    for (var j=0;j<n;j++){
      var s = new T.Mesh(new T.SphereGeometry(1.2 + Math.random()*1.0, 10, 8), cm);
      s.position.set((Math.random()-0.5)*2.8, (Math.random()-0.5)*0.5, (Math.random()-0.5)*1.7);
      s.scale.y = 0.6; g.add(s);
    }
    g.position.set((Math.random()-0.5)*70, 13 + Math.random()*9, 20 + Math.random()*60);
    g.userData.v = 0.5 + Math.random()*0.6;
    scene.add(g); clouds.push(g);
  }
})();
var trunkM = new T.MeshStandardMaterial({ color:0x6b4a2a, roughness:1 });
var leafM = new T.MeshStandardMaterial({ color:0x2c7a37, roughness:1 });
function tree(x,z,s){
  var g = new T.Group();
  var tr = new T.Mesh(new T.CylinderGeometry(0.14*s, 0.20*s, 1.6*s, 8), trunkM);
  tr.position.y = 0.8*s; tr.castShadow = true; g.add(tr);
  for (var i=0;i<3;i++){
    var lf = new T.Mesh(new T.ConeGeometry((1.0 - i*0.24)*s, (1.2 - i*0.14)*s, 8), leafM);
    lf.position.y = (1.6 + i*0.55)*s; lf.castShadow = true; g.add(lf);
  }
  g.position.set(x,0,z); scene.add(g); return g;
}

/* ---------- maze ---------- */
var mazeGroup = new T.Group(); scene.add(mazeGroup);
var hedgeM = new T.MeshStandardMaterial({ map:hedgeTex(), roughness:1 });
var hedgeTopM = new T.MeshStandardMaterial({ color:0x2f7a36, roughness:1 });

function cellX(i){ return (i - (S.n-1)/2) * CS; }
function cellZ(j){ return (j - (S.n-1)/2) * CS; }

function genMaze(n){
  var cells = [];
  for (var j=0;j<n;j++){ cells.push([]); for (var i=0;i<n;i++) cells[j].push({N:true,E:true,S:true,W:true,seen:false}); }
  var stack = [{i:0,j:0}]; cells[0][0].seen = true;
  var keys = ['N','E','S','W'];
  while (stack.length){
    var cur = stack[stack.length-1];
    var opts = [];
    for (var d=0; d<4; d++){
      var ni = cur.i + DIRS[d].dx, nj = cur.j + DIRS[d].dz;
      if (ni>=0 && nj>=0 && ni<n && nj<n && !cells[nj][ni].seen) opts.push(d);
    }
    if (!opts.length){ stack.pop(); continue; }
    var d2 = opts[Math.floor(Math.random()*opts.length)];
    var ni2 = cur.i + DIRS[d2].dx, nj2 = cur.j + DIRS[d2].dz;
    cells[cur.j][cur.i][keys[d2]] = false;
    cells[nj2][ni2][keys[OPP[d2]]] = false;
    cells[nj2][ni2].seen = true;
    stack.push({i:ni2, j:nj2});
  }
  /* a few extra openings so it is not a single dead-end chain */
  var extra = Math.floor(n*n*0.10);
  for (var k=0;k<extra;k++){
    var i3 = 1 + Math.floor(Math.random()*(n-2)), j3 = 1 + Math.floor(Math.random()*(n-2));
    var d3 = Math.floor(Math.random()*4);
    var ni3 = i3 + DIRS[d3].dx, nj3 = j3 + DIRS[d3].dz;
    cells[j3][i3][keys[d3]] = false;
    cells[nj3][ni3][keys[OPP[d3]]] = false;
  }
  return cells;
}
function buildMaze(){
  while (mazeGroup.children.length) mazeGroup.remove(mazeGroup.children[0]);
  var n = S.n;
  for (var j=0;j<n;j++){
    for (var i=0;i<n;i++){
      var c = S.maze[j][i];
      var x = cellX(i), z = cellZ(j);
      function wall(px, pz, w, d){
        var b = new T.Mesh(new T.BoxGeometry(w, WALL_H, d), hedgeM);
        b.position.set(px, WALL_H/2, pz); b.castShadow = true; b.receiveShadow = true; mazeGroup.add(b);
        var top = new T.Mesh(new T.BoxGeometry(w+0.04, 0.10, d+0.04), hedgeTopM);
        top.position.set(px, WALL_H + 0.04, pz); mazeGroup.add(top);
      }
      if (c.N) wall(x, z - CS/2, CS + WALL_T, WALL_T);
      if (c.W) wall(x - CS/2, z, WALL_T, CS + WALL_T);
      if (j === n-1 && c.S) wall(x, z + CS/2, CS + WALL_T, WALL_T);
      if (i === n-1 && c.E) wall(x + CS/2, z, WALL_T, CS + WALL_T);
    }
  }
  /* gate at exit cell */
  var gx = cellX(n-1), gz = cellZ(n-1);
  var gate = new T.Group();
  var post = new T.MeshStandardMaterial({ color:0x2b6b8c, roughness:0.6, metalness:0.2 });
  for (var p=-1;p<=1;p+=2){
    var po = new T.Mesh(new T.BoxGeometry(0.14, 2.0, 0.14), post);
    po.position.set(p*0.55, 1.0, 0); po.castShadow = true; gate.add(po);
  }
  var bar = new T.Mesh(new T.BoxGeometry(1.3, 0.16, 0.16), post);
  bar.position.set(0, 2.0, 0); gate.add(bar);
  var glow = new T.Mesh(new T.PlaneGeometry(1.0, 1.9),
    new T.MeshBasicMaterial({ color:0x64f0c8, transparent:true, opacity:0.42, side:T.DoubleSide }));
  glow.position.set(0, 1.0, 0); gate.add(glow);
  gate.position.set(gx, 0, gz); gate.rotation.y = Math.PI/2;
  mazeGroup.add(gate); S.gate = gate;

  /* coins */
  S.coinsArr.forEach(function(m){ mazeGroup.remove(m); }); S.coinsArr = [];
  var coinM = new T.MeshStandardMaterial({ color:0xffcf3d, roughness:0.35, metalness:0.5, emissive:0x6b4a00, emissiveIntensity:0.5 });
  var used = {};
  used[(n-1)+','+(n-1)] = 1; used['0,0'] = 1;
  var placed = 0, guard = 0;
  while (placed < 3 && guard < 400){
    guard++;
    var ci = Math.floor(Math.random()*n), cj = Math.floor(Math.random()*n);
    if (used[ci+','+cj]) continue;
    used[ci+','+cj] = 1;
    var m = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.07, 14), coinM);
    m.rotation.x = Math.PI/2;
    m.position.set(cellX(ci), 0.95, cellZ(cj));
    mazeGroup.add(m); S.coinsArr.push(m); placed++;
  }
}

/* ---------- characters ---------- */
function makeBoy(kurtaColor, capColor){
  var g = new T.Group();
  var skin = new T.MeshStandardMaterial({ color:0xb9835a, roughness:0.85 });
  var shirt = new T.MeshStandardMaterial({ color:kurtaColor, roughness:0.85 });
  var pant = new T.MeshStandardMaterial({ color:0x23395d, roughness:0.9 });
  var capM = new T.MeshStandardMaterial({ color:capColor, roughness:0.85 });
  var bagM = new T.MeshStandardMaterial({ color:0x8a5a2f, roughness:0.9 });
  var shoeM = new T.MeshStandardMaterial({ color:0x2a2a2a, roughness:0.9 });
  function bx(w,h,d,m,x,y,z){ var b=new T.Mesh(new T.BoxGeometry(w,h,d),m); b.position.set(x,y,z); b.castShadow=true; return b; }
  var legL = new T.Group(), legR = new T.Group();
  legL.add(bx(0.15,0.42,0.16, pant, 0, -0.21, 0));
  legL.add(bx(0.17,0.10,0.24, shoeM, 0, -0.44, 0.03));
  legL.position.set(-0.11, 0.46, 0); g.add(legL);
  legR.add(bx(0.15,0.42,0.16, pant, 0, -0.21, 0));
  legR.add(bx(0.17,0.10,0.24, shoeM, 0, -0.44, 0.03));
  legR.position.set(0.11, 0.46, 0); g.add(legR);
  g.add(bx(0.42,0.48,0.26, shirt, 0, 0.72, 0));
  g.add(bx(0.30,0.26,0.14, bagM, 0, 0.78, -0.19));
  var armL = new T.Group(), armR = new T.Group();
  armL.add(bx(0.11,0.34,0.12, shirt, 0, -0.15, 0));
  armL.add(bx(0.10,0.14,0.11, skin, 0, -0.37, 0));
  armL.position.set(-0.26, 0.92, 0); g.add(armL);
  armR.add(bx(0.11,0.34,0.12, shirt, 0, -0.15, 0));
  armR.add(bx(0.10,0.14,0.11, skin, 0, -0.37, 0));
  armR.position.set(0.26, 0.92, 0); g.add(armR);
  var head = new T.Mesh(new T.SphereGeometry(0.155, 14, 12), skin);
  head.position.set(0, 1.12, 0.01); head.castShadow = true; g.add(head);
  var cap = new T.Mesh(new T.SphereGeometry(0.166, 14, 10, 0, Math.PI*2, 0, Math.PI/2), capM);
  cap.position.set(0, 1.15, 0.01); g.add(cap);
  g.add(bx(0.30,0.035,0.17, capM, 0, 1.15, 0.14));
  g.userData.legs = [legL, legR]; g.userData.arms = [armL, armR];
  scene.add(g); return g;
}
var boy = makeBoy(0xe2622f, 0x2f8f6f);
var guard = makeBoy(0x8a2f4f, 0x241a12);

/* ---------- helpers ---------- */
function atCell(o){ return { i:o.ci, j:o.cj }; }
function hasWall(ci, cj, dir){
  if (ci < 0 || cj < 0 || ci >= S.n || cj >= S.n) return true;
  var c = S.maze[cj][ci];
  return dir===0 ? c.N : dir===1 ? c.E : dir===2 ? c.S : c.W;
}
function showToast(txt){
  var t = el('toast'); if(!t) return;
  t.textContent = txt; t.classList.add('on'); S.toastT = 1.0;
}
function hud(){
  el('score').textContent = Math.floor(S.score);
  el('lvl').textContent = 'लेवल ' + S.level + ' · ' + S.coins + '/3 सिक्के';
  el('best').textContent = 'सबसे अच्छा ' + Math.floor(save.best);
  var d = el('lives').children;
  for (var i=0;i<d.length;i++) d[i].className = i < S.lives ? 'on' : '';
}
function placePlayerAtStart(){
  var p = S.player;
  p.ci = 0; p.cj = 0; p.dir = 2; p.moving = false; p.from = null; p.to = null; p.mt = 0; p.turnT = 0;
  p.x = cellX(0); p.z = cellZ(0);
}
function placeEnemy(){
  var e = S.enemy, n = S.n;
  var ci = n-1, cj = 0;
  e.ci = ci; e.cj = cj; e.dir = 2; e.moving = false; e.from = null; e.to = null; e.mt = 0;
  e.x = cellX(ci); e.z = cellZ(cj);
}
function startLevel(){
  S.maze = genMaze(S.n);
  buildMaze();
  S.coins = 0; S.need = 3;
  placePlayerAtStart(); placeEnemy();
  hud();
}
function start(){
  S.phase = 'play'; S.score = 0; S.lives = 3; S.level = 1; S.n = 9; S.hitT = 0;
  startLevel();
  el('menu').classList.add('hide'); el('over').classList.add('hide');
}
function levelUp(){
  S.level++; S.n = Math.min(15, 9 + 2*(S.level-1));
  if (S.lives < 3) S.lives++;
  S.score += 10;
  if (S.level > save.level) save.level = S.level;
  persist();
  showToast('लेवल ' + S.level + '!');
  startLevel();
}
function gameOver(){
  S.phase = 'over';
  if (S.score > save.best) save.best = S.score;
  persist(); hud();
  el('ov-text').textContent = 'कुल ' + Math.floor(S.score) + ' अंक, लेवल ' + S.level + ', ' + S.coins + '/3 सिक्के। सबसे अच्छा: ' + Math.floor(save.best) + '।';
  el('over').classList.remove('hide');
}
function caught(){
  S.lives--; S.hitT = 0.5; hud();
  if (S.lives <= 0){ gameOver(); return; }
  showToast('पहरेदार ने पकड़ा!');
  placePlayerAtStart(); placeEnemy();
}

function turn(d){
  if (S.phase !== 'play') return;
  var p = S.player;
  p.dir = (p.dir + d + 4) % 4;
  p.turnT = 0.18;
}

function stepPlayer(dt){
  var p = S.player;
  if (p.turnT > 0) p.turnT = Math.max(0, p.turnT - dt);
  if (p.moving){
    p.mt += dt;
    var k = Math.min(1, p.mt/WALK);
    p.x = p.from.x + (p.to.x - p.from.x)*k;
    p.z = p.from.z + (p.to.z - p.from.z)*k;
    if (k >= 1){
      p.ci = p.to.i; p.cj = p.to.j; p.moving = false;
      p.x = cellX(p.ci); p.z = cellZ(p.cj);
      arrive(p.ci, p.cj, true);
    }
  } else {
    if (!hasWall(p.ci, p.cj, p.dir)){
      var d = DIRS[p.dir];
      p.from = { x:p.x, z:p.z, i:p.ci, j:p.cj };
      p.to = { x:cellX(p.ci + d.dx), z:cellZ(p.cj + d.dz), i:p.ci + d.dx, j:p.cj + d.dz };
      p.mt = 0; p.moving = true;
    }
  }
}
function arrive(ci, cj, isPlayer){
  if (!isPlayer) return;
  for (var k=0;k<S.coinsArr.length;k++){
    var c = S.coinsArr[k];
    if (Math.abs(c.position.x - cellX(ci)) < 0.1 && Math.abs(c.position.z - cellZ(cj)) < 0.1){
      mazeGroup.remove(c); S.coinsArr.splice(k,1); k--;
      S.coins++; S.score += 5; showToast('+5 सिक्का'); hud();
    }
  }
  if (ci === S.n-1 && cj === S.n-1) levelUp();
}
function stepEnemy(dt){
  var e = S.enemy;
  if (e.moving){
    e.mt += dt;
    var k = Math.min(1, e.mt/ENEMY_STEP);
    e.x = e.from.x + (e.to.x - e.from.x)*k;
    e.z = e.from.z + (e.to.z - e.from.z)*k;
    if (k >= 1){
      e.ci = e.to.i; e.cj = e.to.j; e.moving = false;
      e.x = cellX(e.ci); e.z = cellZ(e.cj);
    }
    return;
  }
  var opts = [];
  for (var d=0; d<4; d++) if (!hasWall(e.ci, e.cj, d) && d !== OPP[e.dir]) opts.push(d);
  if (!opts.length) opts = [OPP[e.dir]];
  var pick = opts[Math.floor(Math.random()*opts.length)];
  e.dir = pick;
  var dd = DIRS[pick];
  e.from = { x:e.x, z:e.z, i:e.ci, j:e.cj };
  e.to = { x:cellX(e.ci + dd.dx), z:cellZ(e.cj + dd.dz), i:e.ci + dd.dx, j:e.cj + dd.dz };
  e.mt = 0; e.moving = true;
}

function step(dt){
  S.t += dt;
  if (S.toastT > 0){ S.toastT -= dt; if (S.toastT <= 0) el('toast').classList.remove('on'); }
  if (S.hitT > 0) S.hitT = Math.max(0, S.hitT - dt);

  for (var ci=0; ci<clouds.length; ci++){
    var cl = clouds[ci];
    cl.position.x += cl.userData.v*dt*0.4;
    if (cl.position.x > 40) cl.position.x = -40;
  }
  if (S.gate && S.gate.children[3]) S.gate.children[3].material.opacity = 0.30 + 0.18*Math.sin(S.t*3.2);

  if (S.phase === 'play'){
    stepPlayer(dt);
    if (S.guardOn !== false){
      stepEnemy(dt);
      var dx = S.enemy.x - S.player.x, dz = S.enemy.z - S.player.z;
      if (Math.sqrt(dx*dx + dz*dz) < 0.62 && S.hitT <= 0) caught();
    }
  }

  /* place characters */
  var p = S.player;
  boy.position.set(p.x, 0, p.z);
  var targetYaw = p.dir === 1 ? Math.PI/2 : p.dir === 2 ? 0 : p.dir === 3 ? -Math.PI/2 : Math.PI;
  boy.rotation.y += ((targetYaw - boy.rotation.y + Math.PI*3) % (Math.PI*2) - Math.PI) * Math.min(1, dt*10);
  var walking = p.moving;
  p.anim += dt*(walking ? 11 : 2);
  var sw = Math.sin(p.anim) * (walking ? 0.85 : 0.12);
  boy.userData.legs[0].rotation.x = sw; boy.userData.legs[1].rotation.x = -sw;
  boy.userData.arms[0].rotation.x = -sw*0.8; boy.userData.arms[1].rotation.x = sw*0.8;
  boy.position.y = walking ? Math.abs(Math.sin(p.anim))*0.05 : 0;

  var e = S.enemy;
  guard.position.set(e.x, 0, e.z);
  var ey = e.dir === 1 ? Math.PI/2 : e.dir === 2 ? 0 : e.dir === 3 ? -Math.PI/2 : Math.PI;
  guard.rotation.y += ((ey - guard.rotation.y + Math.PI*3) % (Math.PI*2) - Math.PI) * Math.min(1, dt*8);
  e.anim += dt*(e.moving ? 8 : 1);
  guard.userData.legs[0].rotation.x = Math.sin(e.anim)*0.7;
  guard.userData.legs[1].rotation.x = -Math.sin(e.anim)*0.7;

  /* camera follows behind the boy */
  var f = DIRS[p.dir];
  var camX = p.x - f.dx*3.4, camZ = p.z - f.dz*3.4;
  camera.position.x += (camX - camera.position.x) * Math.min(1, dt*7);
  camera.position.z += (camZ - camera.position.z) * Math.min(1, dt*7);
  camera.position.y = 4.20;
  camera.lookAt(p.x + f.dx*3.2, 0.35, p.z + f.dz*3.2);

  for (var k=0;k<S.coinsArr.length;k++) S.coinsArr[k].rotation.z += dt*2.4;
  hud();
}

function loop(ts){
  requestAnimationFrame(loop);
  var dt = loop.last ? Math.min(0.05, (ts - loop.last)/1000) : 0.016;
  loop.last = ts;
  if (!S.frozen) step(dt);
  renderer.render(scene, camera);
}

cv.addEventListener('pointerdown', function(e){
  if (e) e.preventDefault();
  if (S.phase !== 'play') return;
  var x = e.clientX, w = window.innerWidth;
  turn(x < w/2 ? -1 : 1);
});
window.addEventListener('keydown', function(e){
  if (e.code === 'ArrowLeft' || e.code === 'KeyA'){ e.preventDefault(); turn(-1); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD'){ e.preventDefault(); turn(1); }
});
el('btn-left').addEventListener('click', function(e){ e.stopPropagation(); turn(-1); });
el('btn-right').addEventListener('click', function(e){ e.stopPropagation(); turn(1); });
el('btn-play').addEventListener('click', function(e){ e.stopPropagation(); start(); });
el('btn-retry').addEventListener('click', function(e){ e.stopPropagation(); start(); });

resize();
el('m-best').textContent = Math.floor(save.best);
el('m-lvl').textContent = save.level;
placePlayerAtStart();
hud();
requestAnimationFrame(loop);

window.__bh = {
  state: S,
  start: start,
  tick: function(dt, n){ for (var i=0;i<(n||1);i++) step(dt||0.016); },
  freeze: function(v){ S.frozen = !!v; },
  turn: turn,
  hasWall: hasWall,
  setGuard: function(v){ S.guardOn = !!v; },
  cellX: cellX, cellZ: cellZ,
  project: function(x,y,z){ var v = new T.Vector3(x,y,z).project(camera); return { x:v.x, y:v.y }; },
  camera: camera, scene: scene,
  mazeGroup: mazeGroup
};
})();
