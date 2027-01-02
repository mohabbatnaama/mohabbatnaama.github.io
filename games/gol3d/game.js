(function(){
'use strict';
var T = window.THREE;
var cv = document.getElementById('cv');
var SAVE = 'mn_gol3d_v1';
var el = function(id){ return document.getElementById(id); };

var save = { best:0, level:1 };
try { var s0 = JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best = s0.best||0; save.level = s0.level||1; } catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var GOAL_Z = 7.5, GOAL_W = 3.6, GOAL_H = 1.9, POST = 0.08, BALL_R = 0.14, FLIGHT = 0.5;

var S = { phase:'menu', score:0, goals:0, need:3, lives:3, level:1, shots:0,
          aimX:0, aimY:1.05, swayT:0, ampX:1.35, ampY:0.62, swaySp:1.25,
          ball:{x:0,y:BALL_R,z:-1.7, flying:false, t:0, x0:0, y0:0, z0:0, tx:0, ty:0},
          keeper:{x:0, dir:1, dive:0, diveDir:0, y:0},
          t:0, frozen:false, toastT:0, shake:0 };

function cvs(w,h){ var c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function skyTex(){
  var c=cvs(8,256), g=c.getContext('2d');
  var gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0.00,'#1f5c96'); gr.addColorStop(0.36,'#4f93c9');
  gr.addColorStop(0.68,'#8fc2e2'); gr.addColorStop(0.90,'#cfe6f2'); gr.addColorStop(1.00,'#eaf4f8');
  g.fillStyle=gr; g.fillRect(0,0,8,256);
  return new T.CanvasTexture(c);
}
function grassTex(){
  var c=cvs(128,128), g=c.getContext('2d');
  g.fillStyle='#2f7233'; g.fillRect(0,0,128,128);
  for (var i=0;i<2600;i++){
    g.fillStyle = Math.random()<0.5 ? 'rgba(26,72,28,.55)' : 'rgba(94,158,76,.30)';
    g.fillRect(Math.random()*128, Math.random()*128, 2, 3);
  }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(24,24); return t;
}
function crowdTex(){
  var W=512,H=128, c=cvs(W,H), g=c.getContext('2d');
  g.fillStyle='#1a2130'; g.fillRect(0,0,W,H);
  var shirts=['#2f4a63','#5a3140','#3f5140','#4a4030','#2b3a52','#5c4a3a','#3a3550','#6b5340','#243a3a','#513a2c'];
  var skins=['#a87a52','#8d6440','#c19468','#7d5a3c','#b08458'];
  for (var row=0; row<6; row++){
    var y = 10 + row*20;
    g.fillStyle='rgba(0,0,0,0.30)'; g.fillRect(0, y+7, W, 5);
    for (var x=-6; x<W+10; x+=17){
      var jx = x + (Math.random()*5-2.5), jy = y + (Math.random()*3-1.5);
      var sh = shirts[Math.floor(Math.random()*shirts.length)];
      g.fillStyle = sh;
      g.beginPath();
      g.moveTo(jx-7.5, jy+11); g.quadraticCurveTo(jx-7, jy+3.5, jx, jy+3.2);
      g.quadraticCurveTo(jx+7, jy+3.5, jx+7.5, jy+11); g.closePath(); g.fill();
      g.fillStyle = skins[Math.floor(Math.random()*skins.length)];
      g.beginPath(); g.arc(jx, jy, 3.6, 0, Math.PI*2); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.beginPath(); g.arc(jx, jy-1.4, 3.4, Math.PI, Math.PI*2); g.fill();
    }
  }
  var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(3,2); return t;
}

var renderer = new T.WebGLRenderer({ canvas:cv, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

var scene = new T.Scene();
scene.fog = new T.Fog(0xbfdcf0, 70, 260);

var sky = new T.Mesh(new T.SphereGeometry(240, 24, 16),
  new T.MeshBasicMaterial({ map:skyTex(), side:T.BackSide, depthWrite:false, fog:false }));
scene.add(sky);

var camera = new T.PerspectiveCamera(44, 1, 0.1, 500);
camera.position.set(0, 2.00, -6.0);
camera.lookAt(0, 1.05, GOAL_Z);

scene.add(new T.HemisphereLight(0xeaf6ff, 0x3f6140, 0.72));
var sun = new T.DirectionalLight(0xfff3d8, 0.95);
sun.position.set(-11, 20, -6); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-14; sun.shadow.camera.right=14;
sun.shadow.camera.top=14; sun.shadow.camera.bottom=-10;
sun.shadow.camera.near=1; sun.shadow.camera.far=60;
scene.add(sun);

function resize(){
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

/* pitch */
var ground = new T.Mesh(new T.PlaneGeometry(240, 240), new T.MeshStandardMaterial({ map:grassTex(), roughness:1 }));
ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);

/* mowing stripes */
(function stripes(){
  var m = new T.MeshStandardMaterial({ color:0x3a8340, roughness:1, transparent:true, opacity:0.55 });
  for (var i=-6;i<=6;i+=2){
    var s = new T.Mesh(new T.PlaneGeometry(3.0, 34), m);
    s.rotation.x = -Math.PI/2; s.position.set(i*3.0, 0.006, 6); s.receiveShadow = true; scene.add(s);
  }
})();

/* pitch lines */
var lineM = new T.MeshBasicMaterial({ color:0xf2f7f2 });
function line(w, d, x, z){
  var m = new T.Mesh(new T.PlaneGeometry(w, d), lineM);
  m.rotation.x = -Math.PI/2; m.position.set(x, 0.012, z); scene.add(m);
}
line(GOAL_W + 1.6, 0.09, 0, GOAL_Z - 0.05);
line(0.09, 5.4, -(GOAL_W/2 + 0.8), GOAL_Z - 2.75);
line(0.09, 5.4,  (GOAL_W/2 + 0.8), GOAL_Z - 2.75);
line(GOAL_W + 1.6, 0.09, 0, GOAL_Z - 5.4);
line(0.09, 1.5, 0, -3.0);
(function spot(){
  var d = new T.Mesh(new T.CircleGeometry(0.14, 16), lineM);
  d.rotation.x = -Math.PI/2; d.position.set(0, 0.013, -1.7); scene.add(d);
})();
(function arc(){
  var g = new T.RingGeometry(2.0, 2.07, 32, 1, Math.PI, Math.PI);
  var m = new T.Mesh(g, lineM);
  m.rotation.x = -Math.PI/2; m.rotation.z = Math.PI; m.position.set(0, 0.012, -1.7);
  scene.add(m);
})();

/* stands + crowd */
(function stands(){
  var cm = new T.MeshStandardMaterial({ map:crowdTex(), roughness:1, side:T.DoubleSide });
  var base = new T.Mesh(new T.BoxGeometry(46, 7.6, 3.0), new T.MeshStandardMaterial({ color:0x33445a, roughness:1 }));
  base.position.set(0, 3.8, GOAL_Z + 7.4); scene.add(base);
  var crowd = new T.Mesh(new T.PlaneGeometry(45, 7.1), cm);
  crowd.position.set(0, 3.62, GOAL_Z + 5.88); scene.add(crowd);
  for (var s=-1;s<=1;s+=2){
    var sb = new T.Mesh(new T.BoxGeometry(3.0, 3.4, 20), new T.MeshStandardMaterial({ color:0x33445a, roughness:1 }));
    sb.position.set(s*17, 1.7, GOAL_Z + 3); scene.add(sb);
    var sc = new T.Mesh(new T.PlaneGeometry(19, 3.1), cm);
    sc.position.set(s*15.45, 1.7, GOAL_Z + 3); sc.rotation.y = -s*Math.PI/2; scene.add(sc);
  }
  var bc = document.createElement('canvas'); bc.width = 512; bc.height = 48;
  var bx = bc.getContext('2d');
  bx.fillStyle = '#8e2438'; bx.fillRect(0,0,512,48);
  bx.fillStyle = '#ffd76a'; bx.font = 'bold 30px sans-serif';
  bx.textAlign = 'center'; bx.textBaseline = 'middle';
  bx.fillText('\u092e\u094b\u0939\u092c\u094d\u092c\u0924 \u0928\u093e\u092e\u093e', 256, 25);
  var bTex = new T.CanvasTexture(bc);
  var banner = new T.Mesh(new T.PlaneGeometry(9, 0.75),
    new T.MeshBasicMaterial({ map:bTex, side:T.DoubleSide }));
  banner.position.set(0, 0.38, GOAL_Z + 4.6);
  banner.rotation.y = Math.PI;
  scene.add(banner);
})();

/* floodlights */
(function lights(){
  var poleM = new T.MeshStandardMaterial({ color:0x9aa3ad, metalness:0.4, roughness:0.6 });
  for (var s=-1;s<=1;s+=2){
    var p = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 9, 8), poleM);
    p.position.set(s*11, 4.5, GOAL_Z + 1.0); scene.add(p);
    var head = new T.Mesh(new T.BoxGeometry(2.0, 1.0, 0.3), new T.MeshStandardMaterial({ color:0xf4f7e8, emissive:0x8a8f70, emissiveIntensity:0.6 }));
    head.position.set(s*11, 9.1, GOAL_Z + 1.0); scene.add(head);
  }
})();

/* clouds */
(function clouds(){
  var cm = new T.MeshStandardMaterial({ color:0xffffff, roughness:1, transparent:true, opacity:0.9 });
  var spots = [[-9, 12, 34], [7, 14, 42], [16, 11, 30], [-16, 13, 38]];
  for (var i=0;i<spots.length;i++){
    var g = new T.Group();
    for (var j=0;j<3;j++){
      var s2 = new T.Mesh(new T.SphereGeometry(1.6 + Math.random()*1.2, 10, 8), cm);
      s2.position.set((Math.random()-0.5)*4, (Math.random()-0.5)*0.7, (Math.random()-0.5)*2);
      s2.scale.y = 0.55; g.add(s2);
    }
    g.position.set(spots[i][0], spots[i][1], spots[i][2]);
    scene.add(g);
  }
})();

/* goal */
var goalGroup = new T.Group();
(function goal(){
  var white = new T.MeshStandardMaterial({ color:0xf6f8f6, roughness:0.6 });
  for (var s=-1;s<=1;s+=2){
    var post = new T.Mesh(new T.CylinderGeometry(POST, POST, GOAL_H, 10), white);
    post.position.set(s*GOAL_W/2, GOAL_H/2, 0); post.castShadow = true; goalGroup.add(post);
  }
  var bar = new T.Mesh(new T.CylinderGeometry(POST, POST, GOAL_W + POST*2, 10), white);
  bar.rotation.z = Math.PI/2; bar.position.set(0, GOAL_H, 0); bar.castShadow = true; goalGroup.add(bar);
  var nc = cvs(32,32), ng = nc.getContext('2d');
  ng.clearRect(0,0,32,32);
  ng.strokeStyle = 'rgba(255,255,255,0.92)'; ng.lineWidth = 1.6;
  ng.beginPath(); ng.moveTo(0,1); ng.lineTo(32,1); ng.moveTo(1,0); ng.lineTo(1,32); ng.stroke();
  var netTex = new T.CanvasTexture(nc);
  netTex.wrapS = netTex.wrapT = T.RepeatWrapping;
  function netMat(rx, ry){
    var t2 = netTex.clone(); t2.needsUpdate = true;
    t2.wrapS = t2.wrapT = T.RepeatWrapping; t2.repeat.set(rx, ry);
    return new T.MeshBasicMaterial({ map:t2, transparent:true, opacity:0.9, side:T.DoubleSide, depthWrite:false });
  }
  var DEPTH = 1.5;
  var back = new T.Mesh(new T.PlaneGeometry(GOAL_W, GOAL_H), netMat(14, 8));
  back.position.set(0, GOAL_H/2, DEPTH); goalGroup.add(back);
  for (var s2=-1;s2<=1;s2+=2){
    var side = new T.Mesh(new T.PlaneGeometry(DEPTH, GOAL_H), netMat(6, 8));
    side.position.set(s2*GOAL_W/2, GOAL_H/2, DEPTH/2); side.rotation.y = Math.PI/2; goalGroup.add(side);
  }
  var top = new T.Mesh(new T.PlaneGeometry(GOAL_W, DEPTH), netMat(14, 6));
  top.rotation.x = Math.PI/2; top.position.set(0, GOAL_H, DEPTH/2); goalGroup.add(top);
  goalGroup.position.set(0, 0, GOAL_Z);
  scene.add(goalGroup);
})();

/* ball */
var ball = new T.Mesh(new T.SphereGeometry(BALL_R, 16, 12),
  new T.MeshStandardMaterial({ color:0xf7f7f2, roughness:0.5 }));
ball.castShadow = true; scene.add(ball);

/* aim marker */
var aim = new T.Group();
(function buildAim(){
  var m = new T.MeshBasicMaterial({ color:0xffe14a, transparent:true, opacity:0.95 });
  var ring = new T.Mesh(new T.TorusGeometry(0.20, 0.022, 6, 20), m);
  aim.add(ring);
  var d1 = new T.Mesh(new T.BoxGeometry(0.18, 0.02, 0.02), m); d1.position.x = 0.30; aim.add(d1);
  var d2 = d1.clone(); d2.position.x = -0.30; aim.add(d2);
  var d3 = new T.Mesh(new T.BoxGeometry(0.02, 0.18, 0.02), m); d3.position.y = 0.30; aim.add(d3);
  var d4 = d3.clone(); d4.position.y = -0.30; aim.add(d4);
  aim.position.set(0, GOAL_H*0.52, GOAL_Z - 0.12);
  scene.add(aim);
})();

/* shooter (back view) */
var shooter = new T.Group();
(function buildShooter(){
  var skin = new T.MeshStandardMaterial({ color:0xb9835a, roughness:0.85 });
  var kit  = new T.MeshStandardMaterial({ color:0x2f6bd8, roughness:0.85 });
  var sock = new T.MeshStandardMaterial({ color:0xf2f2f2, roughness:0.9 });
  var boot = new T.MeshStandardMaterial({ color:0x1a1a1a, roughness:0.9 });
  var hair = new T.MeshStandardMaterial({ color:0x241a12, roughness:0.95 });
  function bx(w,h,d,m,x,y,z){ var b=new T.Mesh(new T.BoxGeometry(w,h,d),m); b.position.set(x,y,z); b.castShadow=true; return b; }
  shooter.add(bx(0.19,0.50,0.20, kit, -0.14, 0.25, 0));
  shooter.add(bx(0.19,0.50,0.20, kit,  0.14, 0.25, 0));
  shooter.add(bx(0.21,0.16,0.26, sock, -0.14, 0.08, 0));
  shooter.add(bx(0.21,0.16,0.26, sock,  0.14, 0.08, 0));
  shooter.add(bx(0.23,0.10,0.30, boot, -0.14, 0.03, 0.03));
  shooter.add(bx(0.23,0.10,0.30, boot,  0.14, 0.03, 0.03));
  shooter.add(bx(0.52,0.62,0.30, kit, 0, 0.80, 0));
  shooter.add(bx(0.52,0.10,0.31, new T.MeshStandardMaterial({ color:0xf2f2f2, roughness:0.9 }), 0, 0.52, 0));
  shooter.add(bx(0.12,0.40,0.14, kit, -0.32, 0.96, 0));
  shooter.add(bx(0.12,0.40,0.14, kit,  0.32, 0.96, 0));
  shooter.add(bx(0.11,0.16,0.12, skin, -0.32, 0.72, 0));
  shooter.add(bx(0.11,0.16,0.12, skin,  0.32, 0.72, 0));
  var head = new T.Mesh(new T.SphereGeometry(0.165, 14, 12), skin);
  head.position.set(0, 1.26, 0.01); head.castShadow = true; shooter.add(head);
  var cap = new T.Mesh(new T.SphereGeometry(0.176, 14, 10, 0, Math.PI*2, 0, Math.PI*0.45), hair);
  cap.position.set(0, 1.29, 0); shooter.add(cap);
  shooter.position.set(-2.70, 0, -1.20);
  shooter.rotation.y = 0.32;
  scene.add(shooter);
})();

/* keeper */
var keeper = new T.Group();
var keeperArms = [];
(function buildKeeper(){
  var skin = new T.MeshStandardMaterial({ color:0xc09068, roughness:0.85 });
  var kit  = new T.MeshStandardMaterial({ color:0xe0b22a, roughness:0.85 });
  var shortM = new T.MeshStandardMaterial({ color:0x1d2a44, roughness:0.9 });
  var glove = new T.MeshStandardMaterial({ color:0xd93b3b, roughness:0.85 });
  function bx(w,h,d,m,x,y,z){ var b=new T.Mesh(new T.BoxGeometry(w,h,d),m); b.position.set(x,y,z); b.castShadow=true; return b; }
  keeper.add(bx(0.19,0.52,0.20, shortM, -0.14, 0.26, 0));
  keeper.add(bx(0.19,0.52,0.20, shortM,  0.14, 0.26, 0));
  keeper.add(bx(0.52,0.60,0.30, kit, 0, 0.82, 0));
  var aL = new T.Group(); aL.add(bx(0.12,0.46,0.13, kit, 0, -0.2, 0)); aL.add(bx(0.14,0.16,0.15, glove, 0, -0.48, 0));
  aL.position.set(-0.32, 1.02, 0); keeper.add(aL); keeperArms.push(aL);
  var aR = new T.Group(); aR.add(bx(0.12,0.46,0.13, kit, 0, -0.2, 0)); aR.add(bx(0.14,0.16,0.15, glove, 0, -0.48, 0));
  aR.position.set(0.32, 1.02, 0); keeper.add(aR); keeperArms.push(aR);
  var head = new T.Mesh(new T.SphereGeometry(0.16, 14, 12), skin);
  head.position.set(0, 1.28, 0); head.castShadow = true; keeper.add(head);
  var hair = new T.Mesh(new T.SphereGeometry(0.168, 14, 10, 0, Math.PI*2, 0, Math.PI*0.45),
    new T.MeshStandardMaterial({ color:0x1a1410, roughness:0.95 }));
  hair.position.set(0, 1.30, 0); keeper.add(hair);
  keeper.position.set(0, 0, GOAL_Z - 0.55);
  scene.add(keeper);
})();

function showToast(txt){
  var t = el('toast'); if(!t) return;
  t.textContent = txt; t.classList.add('on'); S.toastT = 1.0;
}
function hud(){
  el('score').textContent = Math.floor(S.score);
  el('lvl').textContent = 'लेवल ' + S.level + ' · ' + S.goals + '/' + S.need + ' गोल';
  el('best').textContent = 'सबसे अच्छा ' + Math.floor(save.best);
  var d = el('lives').children;
  for (var i=0;i<d.length;i++) d[i].className = i < S.lives ? 'on' : '';
}
function swaySpeed(){ return 1.15 + 0.16*(S.level-1); }
function ampXv(){ return Math.min(2.35, 1.45 + 0.10*(S.level-1)); }
function ampYv(){ return Math.min(0.95, 0.62 + 0.04*(S.level-1)); }
function keeperSkill(){ return Math.min(0.72, 0.34 + 0.07*(S.level-1)); }

function resetBall(){
  S.ball.x = 0; S.ball.y = BALL_R; S.ball.z = -1.7;
  S.ball.flying = false; S.ball.t = 0;
  ball.position.set(S.ball.x, S.ball.y, S.ball.z);
  S.keeper.x = 0; S.keeper.dive = 0; S.keeper.diveDir = 0; S.keeper.y = 0;
}
function start(){
  S.phase = 'play'; S.score = 0; S.goals = 0; S.need = 3; S.lives = 3; S.level = 1;
  S.shots = 0; S.swayT = 0; S.shake = 0;
  resetBall(); hud();
  el('menu').classList.add('hide'); el('over').classList.add('hide');
}
function gameOver(){
  S.phase = 'over';
  if (S.score > save.best) save.best = S.score;
  persist(); hud();
  el('ov-text').textContent = 'कुल ' + Math.floor(S.score) + ' अंक, लेवल ' + S.level + ', ' + S.goals + '/' + S.need + ' गोल। सबसे अच्छा: ' + Math.floor(save.best) + '।';
  el('over').classList.remove('hide');
}
function levelUp(){
  S.level++; S.need = 2 + S.level; S.goals = 0;
  if (S.lives < 3) S.lives++;
  if (S.level > save.level) save.level = S.level;
  persist(); hud();
  showToast('लेवल ' + S.level + '!');
}
function shoot(){
  if (S.phase !== 'play' || S.ball.flying) return;
  S.shots++;
  S.ball.flying = true; S.ball.t = 0;
  S.ball.x0 = S.ball.x; S.ball.y0 = S.ball.y; S.ball.z0 = S.ball.z;
  S.ball.tx = S.aimX; S.ball.ty = S.aimY;
  /* keeper guesses */
  var skill = keeperSkill();
  var guessRight = Math.random() < skill;
  var dir = 0;
  if (guessRight){
    if (S.aimX < -0.7) dir = -1;
    else if (S.aimX > 0.7) dir = 1;
    else dir = Math.random() < 0.5 ? -1 : 1;
  } else {
    dir = Math.random() < 0.5 ? -1 : 1;
    if (Math.abs(S.aimX) > 0.7 && Math.random() < 0.4) dir = -Math.sign(S.aimX);
  }
  S.keeper.diveDir = dir;
}
function resolve(){
  S.ball.flying = false;
  var bx = S.ball.tx, by = S.ball.ty;
  var inGoal = Math.abs(bx) < GOAL_W/2 - BALL_R && by < GOAL_H - BALL_R && by > BALL_R*0.4;
  var kx = S.keeper.x + S.keeper.diveDir*1.35;
  var ky = S.keeper.dive > 0 ? 1.05 : 0.55;
  var saved = inGoal && Math.abs(bx - kx) < 0.62 && by < ky + 1.0;
  if (!inGoal){
    S.lives--; S.shake = 0.4;
    showToast('बाहर!'); hud();
    if (S.lives <= 0) gameOver(); else resetBall();
    return;
  }
  if (saved){
    S.lives--; S.shake = 0.35;
    showToast('गोलकीपर ने बचा लिया!'); hud();
    if (S.lives <= 0) gameOver(); else resetBall();
    return;
  }
  S.goals++; S.score += 10;
  showToast('गोल! +10');
  hud();
  if (S.goals >= S.need) levelUp();
  resetBall();
}

function step(dt){
  S.t += dt;
  if (S.toastT > 0){ S.toastT -= dt; if (S.toastT <= 0) el('toast').classList.remove('on'); }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt*1.2);

  if (S.ball.flying){
    S.ball.t += dt;
    var k = Math.min(1, S.ball.t/FLIGHT);
    S.ball.x = S.ball.x0 + (S.ball.tx - S.ball.x0)*k;
    S.ball.z = S.ball.z0 + (GOAL_Z - S.ball.z0)*k;
    S.ball.y = S.ball.y0 + (S.ball.ty - S.ball.y0)*k + Math.sin(k*Math.PI)*0.55;
    ball.position.set(S.ball.x, S.ball.y, S.ball.z);
    /* keeper dives */
    S.keeper.dive = Math.min(1, S.keeper.dive + dt*4.2);
    S.keeper.x = S.keeper.diveDir * 1.35 * S.keeper.dive;
    if (S.ball.t >= FLIGHT) resolve();
  } else if (S.phase === 'play'){
    S.swayT += dt*swaySpeed();
    S.aimX = Math.sin(S.swayT)*ampXv();
    S.aimY = GOAL_H*0.52 + Math.sin(S.swayT*0.73 + 0.6)*ampYv();
  }

  aim.position.set(S.aimX, Math.max(0.3, Math.min(GOAL_H - 0.15, S.aimY)), GOAL_Z - 0.12);

  /* keeper idle sway */
  if (!S.ball.flying){
    S.keeper.x = Math.sin(S.t*1.4)*0.55;
    S.keeper.dive = 0;
  }
  keeper.position.set(S.keeper.x, 0, GOAL_Z - 0.55);
  var armLift = S.ball.flying ? 1.9*S.keeper.dive : 0.5 + 0.2*Math.sin(S.t*2.2);
  keeperArms[0].rotation.z = armLift;
  keeperArms[1].rotation.z = -armLift;
  keeper.rotation.z = -S.keeper.diveDir*S.keeper.dive*0.35;

  shooter.position.y = Math.abs(Math.sin(S.t*1.6))*0.015;

  camera.position.x = (Math.random()-0.5)*S.shake*0.25;
  camera.position.y = 2.00 + (Math.random()-0.5)*S.shake*0.2;
  camera.lookAt(0, 1.05, GOAL_Z);
  hud();
}

function loop(ts){
  requestAnimationFrame(loop);
  var dt = loop.last ? Math.min(0.05, (ts - loop.last)/1000) : 0.016;
  loop.last = ts;
  if (!S.frozen) step(dt);
  renderer.render(scene, camera);
}

cv.addEventListener('pointerdown', function(e){ if (e) e.preventDefault(); shoot(); });
window.addEventListener('keydown', function(e){ if (e.code === 'Space' || e.code === 'Enter'){ e.preventDefault(); shoot(); } });
el('btn-play').addEventListener('click', function(e){ e.stopPropagation(); start(); });
el('btn-retry').addEventListener('click', function(e){ e.stopPropagation(); start(); });

resize();
el('m-best').textContent = Math.floor(save.best);
el('m-lvl').textContent = save.level;
resetBall();
hud();
requestAnimationFrame(loop);

window.__gl = {
  state: S,
  start: start,
  tick: function(dt, n){ for (var i=0;i<(n||1);i++) step(dt||0.016); },
  freeze: function(v){ S.frozen = !!v; },
  shoot: shoot,
  aimAt: function(x,y){ S.aimX = x; S.aimY = y; },
  keeperTo: function(x){ S.keeper.x = x; },
  project: function(x,y,z){ var v = new T.Vector3(x,y,z).project(camera); return { x:v.x, y:v.y }; },
  camera: camera, scene: scene, ball: ball, keeper: keeper
};
})();
