(function(){
'use strict';
var cv=document.getElementById('board'), ctx=cv.getContext('2d');
var W=600,H=600, COIN_R=13, STR_R=16, BASE_Y=524;
var POCKETS=[[40,40],[560,40],[40,560],[560,560]];
var SAVE='mn_carrom_v1';

var LEVELS=[
 {n:1, target:3, shots:8,  pocket:34, blacks:4,  queen:false, name:'शुरुआत'},
 {n:2, target:4, shots:9,  pocket:32, blacks:5,  queen:false, name:'अभ्यास'},
 {n:3, target:4, shots:9,  pocket:30, blacks:6,  queen:false, name:'नीला स्ट्राइकर', unlock:'striker2'},
 {n:4, target:5, shots:10, pocket:30, blacks:6,  queen:true,  name:'रानी की चुनौती'},
 {n:5, target:5, shots:9,  pocket:28, blacks:7,  queen:false, name:'तेज़ निशाना'},
 {n:6, target:6, shots:10, pocket:28, blacks:7,  queen:true,  name:'छोटी जेब', unlock:'board2'},
 {n:7, target:6, shots:9,  pocket:26, blacks:8,  queen:false, name:'कसरत'},
 {n:8, target:7, shots:10, pocket:26, blacks:8,  queen:true,  name:'धैर्य'},
 {n:9, target:7, shots:9,  pocket:24, blacks:9,  queen:false, name:'सुनहरा स्ट्राइकर', unlock:'striker3'},
 {n:10,target:8, shots:10, pocket:24, blacks:9,  queen:true,  name:'उस्ताद'},
 {n:11,target:8, shots:9,  pocket:22, blacks:10, queen:true,  name:'माहिर'},
 {n:12,target:9, shots:9,  pocket:20, blacks:10, queen:true,  name:'मास्टर', unlock:'board3'}
];
var STRIKERS=['#b0243a','#2f6ea8','#c8912a'];
var THEMES=[
 {bg:'#e3bd8a', frame:'#8a5a33', line:'#f0d9b8'},
 {bg:'#c9a06a', frame:'#5f3c22', line:'#e8cfae'},
 {bg:'#9fb08f', frame:'#3f5540', line:'#d9e4cf'}
];

function load(){ try{ var s=JSON.parse(localStorage.getItem(SAVE)||'{}'); return {unlocked:Math.max(1,s.unlocked||1), done:s.done||{}}; }catch(e){ return {unlocked:1, done:{}}; } }
var save=load();
function persist(){ try{ localStorage.setItem(SAVE, JSON.stringify(save)); }catch(e){} }

var el=function(id){ return document.getElementById(id); };
var state={ idx:0, coins:[], striker:{x:300,y:BASE_Y,vx:0,vy:0,r:STR_R,out:false}, shots:0, pocketed:0, queenIn:false,
            moving:false, aiming:false, drag:null, shotEvents:null, msg:'' };

function strikerColor(){ return STRIKERS[Math.min(2, Math.floor((save.unlocked-1)/4))]; }
function theme(){ return THEMES[Math.min(2, Math.floor((save.unlocked-1)/4))]; }

function hexPositions(count){
  var out=[[300,320]], r=COIN_R*2+1, ring=1;
  while(out.length<count && ring<7){
    for(var q=-ring;q<=ring;q++){
      for(var s=-ring;s<=ring;s++){
        if(Math.max(Math.abs(q),Math.abs(s),Math.abs(q+s))!==ring) continue;
        out.push([300+(q+s/2)*r, 320+s*r*0.87]);
      }
    }
    ring++;
  }
  return out.slice(0,count);
}

function buildLevel(idx){
  var L=LEVELS[idx], whites=L.target+1, blacks=L.blacks;
  var total=whites+blacks+(L.queen?1:0);
  var pos=hexPositions(total), coins=[], i=0, w=0, b=0;
  if(L.queen){ coins.push({x:pos[0][0],y:pos[0][1],vx:0,vy:0,r:COIN_R,type:'queen',alive:true}); i=1; }
  for(;i<total;i++){
    var t = (w<whites && (b>=blacks || w<=b)) ? 'white' : 'black';
    if(t==='white'){ w++; } else { b++; }
    coins.push({x:pos[i][0],y:pos[i][1],vx:0,vy:0,r:COIN_R,type:t,alive:true});
  }
  state.idx=idx; state.coins=coins; state.shots=L.shots; state.pocketed=0; state.queenIn=false;
  state.striker={x:300,y:BASE_Y,vx:0,vy:0,r:STR_R,out:false};
  state.moving=false; state.aiming=false; state.drag=null; state.msg='';
  updateHud(); draw();
}

function updateHud(){
  var L=LEVELS[state.idx];
  el('hud-level').textContent='लेवल '+L.n;
  el('hud-target').textContent=state.pocketed+'/'+L.target+(state.queenIn?' · रानी':'');
  el('hud-shots').textContent=state.shots+' शॉट';
  el('hint').textContent=state.msg || 'स्ट्राइकर खींचो, छोड़ो और मारो';
}

function bodies(){ var arr=[]; for(var i=0;i<state.coins.length;i++){ if(state.coins[i].alive) arr.push(state.coins[i]); } arr.push(state.striker); return arr; }

function step(h){
  var bs=bodies(), i, j, b;
  for(i=0;i<bs.length;i++){ b=bs[i]; b.x+=b.vx*h; b.y+=b.vy*h; }
  var f=Math.pow(0.928, h*60);
  for(i=0;i<bs.length;i++){ b=bs[i]; b.vx*=f; b.vy*=f; if(Math.abs(b.vx)+Math.abs(b.vy)<14){ b.vx=0; b.vy=0; } }
  for(i=0;i<bs.length;i++){
    b=bs[i];
    if(b.x<b.r){ b.x=b.r; b.vx=Math.abs(b.vx)*0.7; }
    if(b.x>W-b.r){ b.x=W-b.r; b.vx=-Math.abs(b.vx)*0.7; }
    if(b.y<b.r){ b.y=b.r; b.vy=Math.abs(b.vy)*0.7; }
    if(b.y>H-b.r){ b.y=H-b.r; b.vy=-Math.abs(b.vy)*0.7; }
  }
  for(i=0;i<bs.length;i++){ for(j=i+1;j<bs.length;j++){
    var a=bs[i], c=bs[j], dx=c.x-a.x, dy=c.y-a.y, d=Math.sqrt(dx*dx+dy*dy), min=a.r+c.r;
    if(d>0.0001 && d<min){
      var nx=dx/d, ny=dy/d, ov=(min-d)/2;
      a.x-=nx*ov; a.y-=ny*ov; c.x+=nx*ov; c.y+=ny*ov;
      var rvx=c.vx-a.vx, rvy=c.vy-a.vy, vn=rvx*nx+rvy*ny;
      if(vn<0){ var imp=-(1.92)*vn/2; a.vx-=imp*nx; a.vy-=imp*ny; c.vx+=imp*nx; c.vy+=imp*ny; }
    }
  }}
  var pr=LEVELS[state.idx].pocket;
  for(i=0;i<bs.length;i++){
    b=bs[i];
    for(j=0;j<POCKETS.length;j++){
      var p=POCKETS[j], ddx=b.x-p[0], ddy=b.y-p[1];
      if(Math.sqrt(ddx*ddx+ddy*ddy) < pr*0.78){
        b.vx=0; b.vy=0;
        if(b===state.striker){ state.striker.out=true; b.x=-100; b.y=-100; }
        else { b.alive=false; if(b.type==='white') state.shotEvents.white++; else if(b.type==='black') state.shotEvents.black++; else state.shotEvents.queen=true; }
        break;
      }
    }
  }
}

function moving(){ var bs=bodies(); for(var i=0;i<bs.length;i++){ if(bs[i].vx!==0||bs[i].vy!==0) return true; } return false; }

var lastTs=0;
function loop(ts){
  if(!state.moving) return;
  if(!lastTs) lastTs=ts;
  var dt=Math.min(0.05,(ts-lastTs)/1000); lastTs=ts;
  for(var i=0;i<5;i++) step(dt/5);
  draw();
  if(moving()){ requestAnimationFrame(loop); }
  else { state.moving=false; lastTs=0; endShot(); }
}

function endShot(){
  var L=LEVELS[state.idx], ev=state.shotEvents||{white:0,black:0,queen:false};
  state.pocketed+=ev.white;
  var msg=[];
  if(ev.white) msg.push(ev.white+' गोटी जेब में');
  if(ev.black) { state.shots-=ev.black; msg.push(ev.black+' काली — एक शॉट कटा'); }
  if(ev.queen){
    if(ev.white>0){ state.pocketed+=1; state.queenIn=true; msg.push('रानी ढक गई'); }
    else { state.coins.push({x:300,y:286,vx:0,vy:0,r:COIN_R,type:'queen',alive:true}); msg.push('रानी बिना ढकी — वापस'); }
  }
  if(state.striker.out){ state.shots-=1; msg.push('स्ट्राइकर जेब में — एक शॉट कटा'); }
  state.striker={x:300,y:BASE_Y,vx:0,vy:0,r:STR_R,out:false};
  state.shotEvents=null; state.msg=msg.join(' · ');
  updateHud(); draw();
  if(state.pocketed>=L.target){ win(); return; }
  if(state.shots<=0){ lose(); return; }
  state.aiming=false; state.drag=null;
}

function win(){
  var L=LEVELS[state.idx];
  save.done[L.n]=true;
  var extra='';
  if(L.n+1>save.unlocked){ save.unlocked=Math.min(LEVELS.length, L.n+1); }
  if(L.unlock){ extra = L.unlock==='board2'?'नया बोर्ड खुला!':(L.unlock==='board3'?'नया बोर्ड खुला!':'नया स्ट्राइकर खुला!'); }
  persist(); renderLevels();
  el('result-title').textContent='लेवल पूरा!';
  el('result-text').textContent=(extra?extra+' ':'')+'अगला लेवल '+(L.n+1>LEVELS.length?'सब पूरे!':'खुल गया।');
  el('next').style.display = (L.n<LEVELS.length)?'block':'none';
  el('result').classList.remove('hidden');
}

function lose(){
  el('result-title').textContent='शॉट खत्म';
  el('result-text').textContent='लक्ष्य '+LEVELS[state.idx].target+' में से '+state.pocketed+' ही हुए। फिर कोशिश करो।';
  el('next').style.display='none';
  el('result').classList.remove('hidden');
}

function draw(){
  var th=theme();
  ctx.fillStyle=th.bg; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle=th.frame; ctx.lineWidth=12; ctx.strokeRect(6,6,W-12,H-12);
  ctx.strokeStyle=th.line; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(300,300,74,0,Math.PI*2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(120,BASE_Y); ctx.lineTo(480,BASE_Y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(120,BASE_Y-26); ctx.lineTo(480,BASE_Y-26); ctx.stroke();
  for(var i=0;i<POCKETS.length;i++){
    var p=POCKETS[i];
    ctx.beginPath(); ctx.fillStyle='#2a1a14'; ctx.arc(p[0],p[1],LEVELS[state.idx].pocket,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.strokeStyle='#7a5334'; ctx.lineWidth=3; ctx.arc(p[0],p[1],LEVELS[state.idx].pocket,0,Math.PI*2); ctx.stroke();
  }
  for(var k=0;k<state.coins.length;k++){
    var c=state.coins[k]; if(!c.alive) continue;
    var fill = c.type==='white'?'#fdf7ef':(c.type==='black'?'#3a2b25':'#c0263c');
    ctx.beginPath(); ctx.fillStyle=fill; ctx.arc(c.x,c.y,c.r,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.strokeStyle=c.type==='white'?'#d8c8b8':'#1e1512'; ctx.lineWidth=2; ctx.stroke();
    if(c.type==='queen'){ ctx.beginPath(); ctx.fillStyle='#f6d9a0'; ctx.arc(c.x,c.y,c.r*0.42,0,Math.PI*2); ctx.fill(); }
  }
  var s=state.striker;
  if(!s.out){
    ctx.beginPath(); ctx.fillStyle=strikerColor(); ctx.arc(s.x,s.y,STR_R,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.strokeStyle='#fff'; ctx.lineWidth=2.5; ctx.stroke();
  }
  if(state.aiming && state.drag){
    ctx.beginPath(); ctx.strokeStyle='rgba(255,255,255,.75)'; ctx.lineWidth=4;
    ctx.moveTo(s.x,s.y); ctx.lineTo(state.drag.x,state.drag.y); ctx.stroke();
    var dx=s.x-state.drag.x, dy=s.y-state.drag.y, d=Math.sqrt(dx*dx+dy*dy)||1;
    ctx.beginPath(); ctx.strokeStyle='rgba(176,36,58,.9)'; ctx.lineWidth=5;
    ctx.moveTo(s.x,s.y); ctx.lineTo(s.x+dx/d*90, s.y+dy/d*90); ctx.stroke();
  }
}

function pt(e){
  var r=cv.getBoundingClientRect();
  return { x:(e.clientX-r.left)/r.width*W, y:(e.clientY-r.top)/r.height*H };
}
cv.addEventListener('pointerdown',function(e){
  if(state.moving) return;
  var p=pt(e), s=state.striker, d=Math.sqrt((p.x-s.x)*(p.x-s.x)+(p.y-s.y)*(p.y-s.y));
  if(d<44){ state.aiming=true; state.drag=p; }
  else if(p.y>BASE_Y-60){ s.x=Math.max(120,Math.min(480,p.x)); draw(); }
});
cv.addEventListener('pointermove',function(e){
  if(!state.aiming) return;
  state.drag=pt(e); draw();
});
cv.addEventListener('pointerup',function(e){
  if(!state.aiming) return;
  var p=pt(e), s=state.striker;
  state.aiming=false; state.drag=null;
  var dx=s.x-p.x, dy=s.y-p.y, d=Math.sqrt(dx*dx+dy*dy);
  if(d<16){ draw(); return; }
  var power=Math.min(d,190)/190, speed=560+power*820;
  s.vx=dx/d*speed; s.vy=dy/d*speed;
  state.shots--; state.moving=true; state.shotEvents={white:0,black:0,queen:false}; state.msg='';
  updateHud(); requestAnimationFrame(loop);
});

function renderLevels(){
  var box=el('levels'); box.innerHTML='';
  LEVELS.forEach(function(L,i){
    var b=document.createElement('button');
    var unlocked = L.n<=save.unlocked;
    b.className='lv'+(save.done[L.n]?' done':'')+(unlocked?'':' locked');
    b.innerHTML='<b>'+L.n+'</b><span>'+L.name+'</span>'+(save.done[L.n]?'<span class="tick">पूरा ✓</span>':'');
    b.onclick=function(){ if(!unlocked) return; startLevel(i); };
    box.appendChild(b);
  });
  el('progress-note').textContent='खुले लेवल: '+save.unlocked+' / '+LEVELS.length;
}

function startLevel(i){
  el('menu').classList.add('hidden');
  el('game').classList.remove('hidden');
  el('result').classList.add('hidden');
  buildLevel(i);
}

el('quit').onclick=function(){ el('game').classList.add('hidden'); el('menu').classList.remove('hidden'); renderLevels(); };
el('retry').onclick=function(){ el('result').classList.add('hidden'); buildLevel(state.idx); };
el('next').onclick=function(){ el('result').classList.add('hidden'); startLevel(Math.min(LEVELS.length-1,state.idx+1)); };

renderLevels(); buildLevel(0);
window.__cr={s:state, step:step, bodies:bodies};
})();
