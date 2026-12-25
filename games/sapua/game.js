(function(){
'use strict';
var N=15, HALF=(N-1)/2, CELL=1;
var SAVE='mn_sapua3d_v1';
var save={best:0};
try{ var s=JSON.parse(localStorage.getItem(SAVE)||'{}'); save.best=s.best||0; }catch(e){}
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }
var el=function(id){ return document.getElementById(id); };
var scene, camera, renderer, clock;
var snake=[], dir={x:1,z:0}, nextDir={x:1,z:0};
var stepT=0, stepInterval=0.42, score=0, level=1, alive=false, food=null, foodLight=null;
var obstacles=[], segMeshes=[], camAngle=0;

function cellPos(cx,cz){ return { x:(cx-HALF)*CELL, z:(cz-HALF)*CELL }; }

function initScene(){
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x0d0b14);
  scene.fog=new THREE.Fog(0x0d0b14, 26, 48);
  camera=new THREE.PerspectiveCamera(52, 1, 0.1, 120);
  camera.position.set(0, 13.5, 13.5);
  camera.lookAt(0,0,0);
  renderer=new THREE.WebGLRenderer({canvas: el('cv'), antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.domElement.style.width='100%';
  renderer.domElement.style.height='100%';
  renderer.domElement.style.display='block';

  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x1a1420, 0.8));
  var dirL=new THREE.DirectionalLight(0xffffff, 1.15);
  dirL.position.set(9, 18, 8);
  dirL.castShadow=true;
  dirL.shadow.mapSize.width=1024; dirL.shadow.mapSize.height=1024;
  dirL.shadow.camera.left=-12; dirL.shadow.camera.right=12;
  dirL.shadow.camera.top=12; dirL.shadow.camera.bottom=-12;
  dirL.shadow.camera.near=1; dirL.shadow.camera.far=50;
  scene.add(dirL);
  var rim=new THREE.DirectionalLight(0x2b6cff, 0.35);
  rim.position.set(-10, 8, -12); scene.add(rim);

  buildBoard();
  clock=new THREE.Clock();
  window.addEventListener('resize', resize);
  resize();
  animate();
}

function buildBoard(){
  var c=document.createElement('canvas'); c.width=c.height=1024;
  var g=c.getContext('2d');
  g.fillStyle='#1d1631'; g.fillRect(0,0,1024,1024);
  var t=1024/N;
  for(var i=0;i<N;i++)for(var j=0;j<N;j++){
    g.fillStyle=((i+j)%2===0)? '#251b3f':'#211738';
    g.fillRect(i*t+2, j*t+2, t-4, t-4);
  }
  var tex=new THREE.CanvasTexture(c); tex.anisotropy=4;
  var plane=new THREE.Mesh(new THREE.PlaneGeometry(N*CELL, N*CELL),
    new THREE.MeshStandardMaterial({map:tex, roughness:0.85, metalness:0.15}));
  plane.rotation.x=-Math.PI/2; plane.receiveShadow=true; scene.add(plane);
  var rimMat=new THREE.MeshStandardMaterial({color:0x2a2040, roughness:0.5, metalness:0.4});
  var rimGeo=new THREE.BoxGeometry(N*CELL+0.5, 0.45, 0.5);
  var a=new THREE.Mesh(rimGeo, rimMat); a.position.set(0,-0.2,(N*CELL)/2+0.25); a.castShadow=true; a.receiveShadow=true; scene.add(a);
  var b=a.clone(); b.position.z=-(N*CELL)/2-0.25; scene.add(b);
  var rimGeo2=new THREE.BoxGeometry(0.5,0.45,N*CELL+0.5);
  var c2=new THREE.Mesh(rimGeo2, rimMat); c2.position.set((N*CELL)/2+0.25,-0.2,0); c2.castShadow=true; scene.add(c2);
  var d=c2.clone(); d.position.x=-(N*CELL)/2-0.25; scene.add(d);
}

function makeFood(){
  if(food){ scene.remove(food); food.geometry.dispose(); food.material.dispose(); }
  var free=[];
  for(var i=0;i<N;i++)for(var j=0;j<N;j++){
    var taken=false;
    for(var k=0;k<snake.length;k++) if(snake[k].x===i&&snake[k].z===j) taken=true;
    for(var o=0;o<obstacles.length;o++) if(obstacles[o].x===i&&obstacles[o].z===j) taken=true;
    if(!taken) free.push({x:i,z:j});
  }
  if(!free.length) return;
  var pick=free[Math.floor(Math.random()*free.length)];
  var pos=cellPos(pick.x,pick.z);
  food=new THREE.Mesh(new THREE.IcosahedronGeometry(0.34,1),
    new THREE.MeshStandardMaterial({color:0xffc857, emissive:0xff9d2e, emissiveIntensity:0.9, roughness:0.3, metalness:0.2}));
  food.position.set(pos.x, 0.42, pos.z);
  food.castShadow=true; food.userData.cell=pick;
  scene.add(food);
  if(!foodLight){ foodLight=new THREE.PointLight(0xffb347, 1.1, 6, 2); scene.add(foodLight); }
  foodLight.position.copy(food.position);
}

function makeSegment(i){
  var isHead=(i===0);
  var geo=isHead? new THREE.BoxGeometry(1.0,0.7,1.0) : new THREE.BoxGeometry(0.96,0.58,0.96);
  var mat=new THREE.MeshStandardMaterial({
    color: isHead? 0x8ef0a8 : 0x37b96a,
    emissive: isHead? 0x1f7a45 : 0x0d3d22,
    emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.25
  });
  var m=new THREE.Mesh(geo, mat); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m;
}

function addEyes(head){
  var eyeMat=new THREE.MeshStandardMaterial({color:0x0d0b14, roughness:0.4});
  var e1=new THREE.Mesh(new THREE.SphereGeometry(0.12,12,12), eyeMat);
  var e2=e1.clone();
  e1.position.set(0.24,0.14,0.36); e2.position.set(-0.24,0.14,0.36);
  head.add(e1); head.add(e2);
}

function resetGame(){
  for(var i=0;i<segMeshes.length;i++){ scene.remove(segMeshes[i]); segMeshes[i].geometry.dispose(); segMeshes[i].material.dispose(); }
  for(var o=0;o<obstacles.length;o++){ scene.remove(obstacles[o].mesh); }
  segMeshes=[]; obstacles=[]; snake=[];
  var cx=Math.floor(N/2), cz=Math.floor(N/2);
  snake.push({x:cx,z:cz},{x:cx-1,z:cz},{x:cx-2,z:cz});
  for(var k=0;k<snake.length;k++){
    var p=cellPos(snake[k].x,snake[k].z);
    var m=makeSegment(k);
    m.position.set(p.x, 0.35, p.z);
    m.userData.target={x:p.x,z:p.z};
    if(k===0) addEyes(m);
    segMeshes.push(m);
  }
  dir={x:1,z:0}; nextDir={x:1,z:0};
  score=0; level=1; stepInterval=0.42; stepT=0; alive=true;
  makeFood(); updateHud();
}

function addObstacles(){
  var count=Math.min(10, 2+level);
  for(var i=0;i<count;i++){
    var tries=0, cx, cz, ok=false;
    while(!ok && tries<40){
      cx=Math.floor(Math.random()*N); cz=Math.floor(Math.random()*N); tries++; ok=true;
      for(var k=0;k<snake.length;k++) if(Math.abs(snake[k].x-cx)<2&&Math.abs(snake[k].z-cz)<2) ok=false;
      if(food && Math.abs(food.userData.cell.x-cx)<2 && Math.abs(food.userData.cell.z-cz)<2) ok=false;
      for(var o=0;o<obstacles.length;o++) if(obstacles[o].x===cx&&obstacles[o].z===cz) ok=false;
    }
    if(!ok) continue;
    var pos=cellPos(cx,cz);
    var h=0.5+Math.random()*0.5;
    var mesh=new THREE.Mesh(new THREE.BoxGeometry(0.9,h,0.9),
      new THREE.MeshStandardMaterial({color:0x8b3bd6, emissive:0x3d1170, emissiveIntensity:0.4, roughness:0.5, metalness:0.3}));
    mesh.position.set(pos.x, h/2, pos.z);
    mesh.castShadow=true; mesh.receiveShadow=true;
    scene.add(mesh);
    obstacles.push({x:cx,z:cz,mesh:mesh});
  }
}

function blocked(cx,cz){
  for(var o=0;o<obstacles.length;o++) if(obstacles[o].x===cx&&obstacles[o].z===cz) return true;
  return false;
}

function step(){
  if(nextDir.x!==-dir.x || nextDir.z!==-dir.z) dir=nextDir;
  var head=snake[0], nx=head.x+dir.x, nz=head.z+dir.z;
  if(nx<0||nx>=N||nz<0||nz>=N){ gameOver('दीवार से टकरा गए'); return; }
  for(var i=1;i<snake.length;i++) if(snake[i].x===nx&&snake[i].z===nz){ gameOver('अपनी ही देह में'); return; }
  if(blocked(nx,nz)){ gameOver('दीवार से टकरा गए'); return; }
  var ate = food && food.userData.cell.x===nx && food.userData.cell.z===nz;
  snake.unshift({x:nx,z:nz});
  if(!ate){ snake.pop(); }
  else {
    score+=10;
    var newSeg=makeSegment(segMeshes.length);
    var tp=cellPos(snake[snake.length-1].x, snake[snake.length-1].z);
    newSeg.position.set(tp.x,0.3,tp.z);
    newSeg.userData.target={x:tp.x,z:tp.z};
    segMeshes.push(newSeg);
    if(score%50===0){ level++; stepInterval=Math.max(0.15, stepInterval*0.9); addObstacles(); }
    makeFood(); updateHud();
  }
  for(var k=0;k<segMeshes.length;k++){
    var cell=snake[k]; var p=cellPos(cell.x,cell.z);
    segMeshes[k].userData.target={x:p.x, z:p.z};
  }
}

function gameOver(reason){
  alive=false;
  if(score>save.best){ save.best=score; persist(); }
  el('over-title').textContent='खेल ख़त्म';
  el('over-text').textContent=(reason?reason+'। ':'')+'स्कोर '+score+' · लेवल '+level+' · सबसे अच्छा '+save.best;
  el('over').classList.remove('hidden');
  updateHud();
}

function updateHud(){
  el('hud-score').textContent='स्कोर '+score;
  el('hud-level').textContent='लेवल '+level;
  el('hud-best').textContent='सबसे अच्छा '+save.best;
}

function resize(){
  var st=el('cv'); var w=st.clientWidth||360, h=st.clientHeight||480;
  renderer.setSize(w,h,false);
  camera.aspect=w/h; camera.updateProjectionMatrix();
}

function animate(){
  requestAnimationFrame(animate);
  var dt=Math.min(0.05, clock.getDelta());
  if(alive){
    stepT+=dt;
    if(stepT>=stepInterval){ stepT=0; step(); }
  }
  for(var i=0;i<segMeshes.length;i++){
    var m=segMeshes[i], tg=m.userData.target;
    if(tg){
      m.position.x += (tg.x-m.position.x)*Math.min(1, dt*14);
      m.position.z += (tg.z-m.position.z)*Math.min(1, dt*14);
    }
    if(i===0) m.position.y=0.36+Math.sin(performance.now()/300)*0.02;
  }
  if(food){ food.rotation.y+=dt*2.2; food.position.y=0.42+Math.sin(performance.now()/420)*0.06;
    if(foodLight) foodLight.position.copy(food.position); }
  camAngle+=dt*0.08;
  camera.position.x=Math.sin(camAngle*0.35)*1.2;
  camera.position.y=13.5+Math.cos(camAngle*0.5)*0.5;
  camera.position.z=13.5+Math.cos(camAngle*0.35)*0.4;
  camera.lookAt(0,0.4,0.8);
  renderer.render(scene,camera);
}

function setDir(d){
  if(!alive) return;
  if(d==='up'&&dir.z!==1) nextDir={x:0,z:-1};
  if(d==='down'&&dir.z!==-1) nextDir={x:0,z:1};
  if(d==='left'&&dir.x!==1) nextDir={x:-1,z:0};
  if(d==='right'&&dir.x!==-1) nextDir={x:1,z:0};
}

var padBtns=document.querySelectorAll('.sp-pad button');
for(var i=0;i<padBtns.length;i++){
  (function(b){ b.addEventListener('click', function(){ setDir(b.getAttribute('data-dir')); }); })(padBtns[i]);
}
var touchStart=null, cvEl=el('cv');
cvEl.addEventListener('pointerdown', function(e){ touchStart={x:e.clientX,y:e.clientY}; });
cvEl.addEventListener('pointerup', function(e){
  if(!touchStart) return;
  var dx=e.clientX-touchStart.x, dy=e.clientY-touchStart.y;
  if(Math.abs(dx)>Math.abs(dy)) setDir(dx>0?'right':'left'); else setDir(dy>0?'down':'up');
  touchStart=null;
});

el('play').onclick=function(){
  el('menu').classList.add('hidden'); el('game').classList.remove('hidden'); el('over').classList.add('hidden');
  resetGame();
};
el('again').onclick=function(){ el('over').classList.add('hidden'); resetGame(); };

el('stats').innerHTML='<div><b>'+save.best+'</b>सबसे अच्छा स्कोर</div><div><b>3D</b>बोर्ड</div>';
window.__sp={ get score(){return score;}, get level(){return level;}, get alive(){return alive;}, setDir:setDir, snake:function(){return snake;} };
try{ document.body.classList.add('mn-dark'); }catch(e){}
initScene();
})();
