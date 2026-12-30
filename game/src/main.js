
// Micro-Heist 60 — Steal the Star. Dodge the Light. Beat the Clock.
// 60s stealth arcade: cat burglar, vision cones, lasers, safes, alarm.
const cv=document.getElementById('game'),ctx=cv.getContext('2d');
let W=1280,H=720,DPR=1;
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}
addEventListener('resize',resize);resize();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
// audio
let AC=null,muted=false;
function beep(f,d=.08,type='sine',g=.05){if(muted)return;try{AC=AC||new(window.AudioContext||webkitAudioContext)();const o=AC.createOscillator(),gn=AC.createGain();o.type=type;o.frequency.value=f;gn.gain.setValueAtTime(g,AC.currentTime);gn.gain.exponentialRampToValueAtTime(.001,AC.currentTime+d);o.connect(gn).connect(AC.destination);o.start();o.stop(AC.currentTime+d)}catch{}}
const SFX={coin:()=>{beep(1320,.07,'sine',.04);setTimeout(()=>beep(1760,.09),50)},safe:()=>[523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,.12,'triangle',.05),i*70)),alarm:()=>beep(220,.25,'sawtooth',.06),dash:()=>beep(600,.08,'square',.02),caught:()=>[400,300,200].forEach((f,i)=>setTimeout(()=>beep(f,.15,'sawtooth',.05),i*110)),win:()=>[659,784,1046,1318].forEach((f,i)=>setTimeout(()=>beep(f,.18,'triangle',.06),i*100))};
// input
const keys={};
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase()))e.preventDefault();handleKey(e.key.toLowerCase())});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
let touch=null;
cv.addEventListener('pointerdown',e=>{touch={x:e.clientX,y:e.clientY};if(state!=='play')startGame()});
cv.addEventListener('pointermove',e=>{if(touch)touch={x:e.clientX,y:e.clientY}});
cv.addEventListener('pointerup',()=>touch=null);
// game state
let state='title',posterMode=false,timeLeft=60,score=0,loot=0,alarm=0,seen=false,combo=1,comboT=0,room=1,shake=0,flash=0,msg='',msgT=0,particles=[],floaters=[],daily=false;
let cat,guards=[],lasers=[],gems=[],safes=[],shadows=[],walls=[],exitDoor,stars=[];
const ROOMS=[{name:'GEM GALLERY',hue:'#00e5ff'},{name:'LASER VAULT',hue:'#ff2e88'},{name:'THE STAR CHAMBER',hue:'#ffe600'}];
function makeRoom(r,seed){
 const R=rng(seed+r*999),mx=W*0.08,my=H*0.16,mw=W*0.84,mh=H*0.68;
 walls=[{x:mx,y:my,w:mw,h:14},{x:mx,y:my+mh,w:mw,h:14},{x:mx,y:my,w:14,h:mh},{x:mx+mw,y:my,w:14,h:mh}];
 for(let i=0;i<4+r;i++)walls.push({x:mx+mw*(0.18+R()*0.64),y:my+mh*(0.15+R()*0.7),w:90+R()*140,h:16});
 shadows=[];for(let i=0;i<5;i++)shadows.push({x:mx+R()*mw*0.85,y:my+R()*mh*0.8,w:120+R()*120,h:70+R()*60});
 gems=[];for(let i=0;i<10+r*3;i++)gems.push({x:mx+40+R()*(mw-80),y:my+40+R()*(mh-80),v:[50,100,100,250][i%4],got:false,ph:R()*6});
 safes=[];for(let i=0;i<2;i++)safes.push({x:mx+mw*(0.25+R()*0.55),y:my+mh*(0.2+R()*0.6),open:false,prog:0});
 guards=[];for(let i=0;i<1+r;i++)guards.push({x:mx+mw*(0.3+R()*0.4),y:my+mh*(0.25+R()*0.5),a:R()*6.28,sp:0.5+R()*0.5,range:190+r*25,ph:R()*6});
 lasers=[];for(let i=0;i<r;i++){const horiz=R()>.5;lasers.push(horiz?{x1:mx+30,y1:my+mh*(0.3+R()*0.4),x2:mx+mw-30,y2:0,on:true,ph:R()*6}:{x1:mx+mw*(0.3+R()*0.4),y1:my+30,x2:0,y2:my+mh-30,on:true,ph:R()*6});const L=lasers[lasers.length-1];if(horiz)L.y2=L.y1;else L.x2=L.x1}
 exitDoor={x:mx+mw-46,y:my+mh/2};
 cat={x:mx+50,y:my+mh/2,vx:0,vy:0,face:1,dashT:0,dashCD:0,sneak:false,hidden:false};
}
function startGame(d=false){daily=d;state='play';timeLeft=60;score=0;loot=0;alarm=0;seen=false;combo=1;room=1;particles=[];floaters=[];const seed=daily?+new Date().toISOString().slice(0,10).replaceAll('-',''):Math.random()*1e9;makeRoom(1,seed);msg='STEAL EVERYTHING. GET OUT.';msgT=2}
function endGame(escaped){state='end';if(escaped){score+=Math.round(timeLeft)*100+(seen?0:2000);SFX.win()}const best=store.get('mh60best',0);if(score>best)store.set('mh60best',score);const lb=store.get('mh60lb',[]);lb.push({s:score,l:loot,d:new Date().toISOString().slice(0,10)});lb.sort((a,b)=>b.s-a.s);store.set('mh60lb',lb.slice(0,10))}
function handleKey(k){if(k==='m')muted=!muted;if(state==='title'&&(k===' '||k==='enter'))startGame();if(state==='title'&&k==='d')startGame(true);if(state==='end'&&(k==='r'||k===' '))startGame(daily);if(k==='p'&&state==='play')state='pause';else if(k==='p'&&state==='pause')state='play'}
function burst(x,y,c,n=14){for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-.5)*260,vy:(Math.random()-.5)*260,l:.6,c})}
function floater(x,y,t,c='#ffe600'){floaters.push({x,y,t,c,l:1.1})}
function inShadow(p){return shadows.some(s=>p.x>s.x&&p.x<s.x+s.w&&p.y>s.y&&p.y<s.y+s.h)}
function segDist(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p.x-(a.x+dx*t),p.y-(a.y+dy*t))}
let last=performance.now();
function update(dt){
 if(state!=='play')return;
 timeLeft-=dt;if(timeLeft<=0){timeLeft=0;endGame(false);return}
 if(msgT>0)msgT-=dt;if(comboT>0){comboT-=dt;if(comboT<=0)combo=1}
 let dx=(keys['arrowright']||keys['d']?1:0)-(keys['arrowleft']||keys['a']?1:0);
 let dy=(keys['arrowdown']||keys['s']?1:0)-(keys['arrowup']||keys['w']?1:0);
 if(touch){dx=clamp((touch.x-cat.x)/60,-1,1);dy=clamp((touch.y-cat.y)/60,-1,1)}
 cat.sneak=!!keys['shift'];cat.hidden=cat.sneak&&inShadow(cat);
 const sp=cat.sneak?150:300;
 if((keys[' ']||keys['x'])&&cat.dashCD<=0&&(dx||dy)){cat.dashT=.18;cat.dashCD=1.1;SFX.dash();burst(cat.x,cat.y,'#00e5ff',8)}
 const wasDashCD=cat.dashCD;cat.dashCD-=dt;if(wasDashCD>0&&cat.dashCD<=0)floater(cat.x,cat.y-36,'DASH READY','#00e5ff');const mult=cat.dashT>0?3.2:1;cat.dashT-=dt;
 const len=Math.hypot(dx,dy)||1;cat.vx=dx/len*sp*mult*(dx||dy?1:0);cat.vy=dy/len*sp*mult*(dx||dy?1:0);
 if(dx)cat.face=Math.sign(dx);
 cat.x=clamp(cat.x+cat.vx*dt,W*0.09,W*0.91);cat.y=clamp(cat.y+cat.vy*dt,H*0.18,H*0.83);
 // guards
 let spotted=false;
 for(const g of guards){g.a+=Math.sin(performance.now()/1400+g.ph)*dt*g.sp*1.6;const d=dist(cat,g);let da=Math.atan2(cat.y-g.y,cat.x-g.x)-g.a;while(da>Math.PI)da-=6.283;while(da<-Math.PI)da+=6.283;
  if(d<g.range&&Math.abs(da)<0.42&&!cat.hidden){spotted=true;alarm+=dt*(cat.sneak?14:30)*(1.4-d/g.range)}}
 if(spotted){seen=true;if(Math.random()<dt*4)SFX.alarm()}
 else alarm=Math.max(0,alarm-dt*7);
 // lasers blink
 for(const L of lasers){L.on=Math.sin(performance.now()/700+L.ph)>-0.35;if(L.on&&cat.dashT<=0&&segDist(cat,{x:L.x1,y:L.y1},{x:L.x2,y:L.y2})<12){alarm+=dt*90;seen=true;flash=.15}}
 if(alarm>=100){alarm=100;SFX.caught();shake=14;endGame(false);msg='CAUGHT!';return}
 // loot
 for(const g of gems)if(!g.got&&dist(cat,g)<34){g.got=true;loot++;combo=Math.min(8,combo+ (comboT>0?1:0));comboT=3;const pts=g.v*combo*(timeLeft<=10?2:1);score+=pts;if(timeLeft<=10)floater(cat.x,cat.y-44,'FINAL 10s: LOOT x2','#ff2e88');floater(g.x,g.y-20,'+'+pts);burst(g.x,g.y,'#ffe600',10);SFX.coin()}
 for(const s of safes)if(!s.open){if(dist(cat,s)<52){s.prog+=dt;if(s.prog>1.2){s.open=true;loot+=3;score+=750*combo;floater(s.x,s.y-40,'SAFE CRACKED +'+750*combo,'#00e5ff');burst(s.x,s.y,'#00e5ff',26);SFX.safe()}}else s.prog=Math.max(0,s.prog-dt)}
 // exit / next room
 if(dist(cat,exitDoor)<42){if(room<3){room++;score+=500;msg=ROOMS[room-1].name;msgT=2;makeRoom(room,Math.random()*1e9);SFX.safe()}else endGame(true)}
 particles=particles.filter(p=>(p.l-=dt)>0);particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt});
 floaters=floaters.filter(f=>(f.l-=dt)>0);floaters.forEach(f=>f.y-=34*dt);
 shake=Math.max(0,shake-dt*30);flash=Math.max(0,flash-dt);
}
// drawing
function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function drawCat(x,y,s=1,face=1,poster=false){
 ctx.save();ctx.translate(x,y);ctx.scale(s*face,s);
 // tail
 ctx.strokeStyle='#1b2450';ctx.lineWidth=13;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-38,18);ctx.quadraticCurveTo(-78,4,-66,-38);ctx.stroke();
 ctx.strokeStyle='#ff2e88';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-66,-38);ctx.lineTo(-60,-30);ctx.stroke();
 // body navy
 let gr=ctx.createRadialGradient(-8,-18,8,0,0,62);gr.addColorStop(0,'#39477f');gr.addColorStop(.6,'#141c42');gr.addColorStop(1,'#070d2b');
 ctx.fillStyle=gr;ctx.beginPath();ctx.ellipse(0,8,46,32,0,0,6.29);ctx.fill();
 ctx.strokeStyle='#00e5ff';ctx.lineWidth=2.5;ctx.stroke();
 // patches
 ctx.fillStyle='#ff7ab8';ctx.beginPath();ctx.ellipse(-16,-10,15,9,-.5,0,6.29);ctx.fill();
 ctx.fillStyle='#ffb35c';ctx.beginPath();ctx.ellipse(20,2,11,7,.4,0,6.29);ctx.fill();
 // legs
 ctx.fillStyle='#10173a';[-26,22].forEach(lx=>{rr(lx-7,30,14,20,7);ctx.fill()});
 // head symmetric
 gr=ctx.createRadialGradient(28,-38,8,34,-30,52);gr.addColorStop(0,'#46548f');gr.addColorStop(1,'#0a1233');
 ctx.fillStyle=gr;ctx.beginPath();ctx.ellipse(34,-30,40,36,0,0,6.29);ctx.fill();ctx.strokeStyle='#ff2e88';ctx.lineWidth=2.5;ctx.stroke();
 // ears
 [[8,-58],[58,-58]].forEach(([ex,ey])=>{ctx.fillStyle='#141c42';ctx.beginPath();ctx.moveTo(ex-14,ey+16);ctx.lineTo(ex,ey-16);ctx.lineTo(ex+15,ey+14);ctx.closePath();ctx.fill();ctx.fillStyle='#ff7ab8';ctx.beginPath();ctx.moveTo(ex-6,ey+10);ctx.lineTo(ex,ey-6);ctx.lineTo(ex+7,ey+9);ctx.closePath();ctx.fill()});
 // burglar mask
 ctx.fillStyle='#050816';rr(2,-46,64,24,12);ctx.fill();
 // eyes equal
 [[22,-34],[46,-34]].forEach(([ex,ey])=>{ctx.fillStyle='#ffd23f';ctx.beginPath();ctx.ellipse(ex,ey,7.5,9,0,0,6.29);ctx.fill();ctx.fillStyle='#111';ctx.beginPath();ctx.ellipse(ex,ey,2.6,6,0,0,6.29);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(ex-2,ey-3,1.8,0,6.29);ctx.fill()});
 // nose mouth whiskers blush
 ctx.fillStyle='#ff7ab8';ctx.beginPath();ctx.moveTo(30,-16);ctx.lineTo(38,-16);ctx.lineTo(34,-11);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#bffcff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(29,-9,5,0,Math.PI);ctx.arc(39,-9,5,0,Math.PI);ctx.stroke();
 ctx.globalAlpha=.75;ctx.fillStyle='#ff7ab8';ctx.beginPath();ctx.ellipse(8,-12,7,4,0,0,6.29);ctx.ellipse(60,-12,7,4,0,0,6.29);ctx.fill();ctx.globalAlpha=1;
 // pink bow
 ctx.fillStyle='#ff2e88';ctx.beginPath();ctx.ellipse(22,4,13,8,-.6,0,6.29);ctx.ellipse(46,4,13,8,.6,0,6.29);ctx.fill();ctx.fillStyle='#ffd23f';ctx.beginPath();ctx.arc(34,4,5,0,6.29);ctx.fill();
 // loot bag
 ctx.fillStyle='#ffe9a8';ctx.beginPath();ctx.ellipse(-48,26,20,17,0,0,6.29);ctx.fill();ctx.fillStyle='#8a6d1f';ctx.font='bold 17px system-ui';ctx.textAlign='center';ctx.fillText('$',-48,32);
 ctx.restore();
}
function bg(){
 let gr=ctx.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#070d2b');gr.addColorStop(.6,'#0d1440');gr.addColorStop(1,'#050816');ctx.fillStyle=gr;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#fff';for(let i=0;i<70;i++){const x=(i*173)%W,y=(i*97)%(H*.5);ctx.globalAlpha=.25+((i*37)%60)/100;ctx.fillRect(x,y,2,2)}ctx.globalAlpha=1;
 // moon
 ctx.fillStyle='#fff3b0';ctx.beginPath();ctx.arc(W*.88,H*.13,34,0,6.29);ctx.fill();ctx.fillStyle='#0d1440';ctx.beginPath();ctx.arc(W*.88+16,H*.11,30,0,6.29);ctx.fill();
}
function drawRoom(){
 const mx=W*0.08,my=H*0.16,mw=W*0.84,mh=H*0.68;
 ctx.fillStyle='#111a45';rr(mx,my,mw,mh,18);ctx.fill();ctx.strokeStyle=ROOMS[room-1].hue;ctx.lineWidth=3;ctx.stroke();
 ctx.strokeStyle='rgba(0,229,255,.12)';ctx.lineWidth=1;for(let x=mx;x<mx+mw;x+=64){ctx.beginPath();ctx.moveTo(x,my);ctx.lineTo(x,my+mh);ctx.stroke()}for(let y=my;y<my+mh;y+=64){ctx.beginPath();ctx.moveTo(mx,y);ctx.lineTo(mx+mw,y);ctx.stroke()}
 for(const s of shadows){ctx.fillStyle='rgba(0,0,10,.55)';rr(s.x,s.y,s.w,s.h,14);ctx.fill();ctx.fillStyle='rgba(191,252,255,.5)';ctx.font='11px system-ui';ctx.fillText('SHADOW',s.x+8,s.y+16)}
 for(const w of walls){ctx.fillStyle='#26306b';rr(w.x,w.y,w.w,w.h,6);ctx.fill();ctx.strokeStyle='#00e5ff55';ctx.stroke()}
 // exit vent
 ctx.fillStyle='#00e676';rr(exitDoor.x-24,exitDoor.y-42,48,84,10);ctx.fill();ctx.fillStyle='#04240f';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText(room<3?'NEXT':'EXIT',exitDoor.x,exitDoor.y+4);
 // gems
 for(const g of gems)if(!g.got){const bob=Math.sin(performance.now()/300+g.ph)*4;ctx.save();ctx.translate(g.x,g.y+bob);ctx.rotate(.78);ctx.fillStyle=g.v>=250?'#ff2e88':g.v>=100?'#00e5ff':'#ffe600';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=16;ctx.fillRect(-10,-10,20,20);ctx.restore()}
 for(const s of safes){ctx.fillStyle=s.open?'#1c5c3a':'#39477f';rr(s.x-30,s.y-30,60,60,10);ctx.fill();ctx.strokeStyle='#ffe600';ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.arc(s.x,s.y,16,0,6.29);ctx.stroke();if(!s.open&&s.prog>0){ctx.fillStyle='#ffe600';ctx.fillRect(s.x-30,s.y+36,60*s.prog/1.2,6)}ctx.fillStyle='#fff';ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillText(s.open?'OPEN':'SAFE',s.x,s.y+4)}
 // lasers
 for(const L of lasers)if(L.on){ctx.strokeStyle='#ff1744';ctx.lineWidth=3;ctx.shadowColor='#ff1744';ctx.shadowBlur=14;ctx.beginPath();ctx.moveTo(L.x1,L.y1);ctx.lineTo(L.x2,L.y2);ctx.stroke();ctx.shadowBlur=0}
 // guards + cones
 for(const g of guards){ctx.fillStyle='rgba(255,230,0,.20)';ctx.beginPath();ctx.moveTo(g.x,g.y);ctx.arc(g.x,g.y,g.range,g.a-.42,g.a+.42);ctx.closePath();ctx.fill();
  ctx.fillStyle='#26306b';ctx.beginPath();ctx.arc(g.x,g.y,20,0,6.29);ctx.fill();ctx.strokeStyle='#ffe600';ctx.lineWidth=3;ctx.stroke();
  ctx.fillStyle='#ffe600';ctx.font='20px system-ui';ctx.textAlign='center';ctx.fillText('👮',g.x,g.y+7)}
 drawCat(cat.x,cat.y,cat.sneak?.82:.95,cat.face);
 if(cat.hidden){ctx.fillStyle='#00e676';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText('HIDDEN',cat.x,cat.y-72)}
 for(const p of particles){ctx.globalAlpha=p.l;ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,4,0,6.29);ctx.fill()}ctx.globalAlpha=1;
 for(const f of floaters){ctx.globalAlpha=f.l;ctx.fillStyle=f.c;ctx.font='bold 22px system-ui';ctx.textAlign='center';ctx.fillText(f.t,f.x,f.y)}ctx.globalAlpha=1;
}
function hud(){
 ctx.textAlign='left';ctx.fillStyle='#fff';ctx.font='900 34px system-ui';ctx.fillText('⏱ '+timeLeft.toFixed(1),24,48);
 ctx.font='bold 20px system-ui';ctx.fillText('SCORE '+score.toLocaleString()+'   💎 '+loot+'   ×'+combo,24,80);
 ctx.textAlign='right';ctx.fillStyle=ROOMS[room-1].hue;ctx.font='900 22px system-ui';ctx.fillText('ROOM '+room+'/3 · '+ROOMS[room-1].name,W-24,48);
 // alarm bar
 ctx.fillStyle='#26306b';rr(W-264,60,240,16,8);ctx.fill();ctx.fillStyle=alarm>70?'#ff1744':'#ffe600';rr(W-264,60,240*alarm/100,16,8);ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 12px system-ui';ctx.fillText('ALARM',W-24,92);
 if(msgT>0){ctx.textAlign='center';ctx.fillStyle='#ffe600';ctx.font='900 40px system-ui';ctx.fillText(msg,W/2,H*.12)}
 ctx.textAlign='center';ctx.fillStyle='rgba(255,255,255,.75)';ctx.font='15px system-ui';ctx.fillText('Arrows/WASD move · SHIFT sneak in shadow · SPACE dash through lasers · P pause · M mute',W/2,H-18);
 if(timeLeft<10){ctx.fillStyle='#ff1744';ctx.font='900 72px system-ui';ctx.fillText(Math.ceil(timeLeft),W/2,H*.32)}
}
function titleText(x,y,align='center'){
 ctx.textAlign=align;
 let gr=ctx.createLinearGradient(x-300,y-90,x+300,y);gr.addColorStop(0,'#00e5ff');gr.addColorStop(.55,'#ff2e88');gr.addColorStop(1,'#ffe600');
 ctx.fillStyle=gr;ctx.font='900 92px system-ui';ctx.shadowColor='#ff2e88';ctx.shadowBlur=28;ctx.fillText('MICRO-HEIST',x,y);ctx.fillText('60',x,y+92);ctx.shadowBlur=0;
 ctx.fillStyle='#fff';ctx.font='900 30px system-ui';ctx.fillText('STEAL THE STAR. DODGE THE LIGHT.',x,y+142);ctx.fillText('BEAT THE CLOCK.',x,y+180);
}
function drawTitle(poster=false){
 bg();
 // laser beams deco
 ctx.strokeStyle='#ff1744';ctx.lineWidth=3;ctx.shadowColor='#ff1744';ctx.shadowBlur=16;
 [[0,H*.25,W,H*.38],[0,H*.78,W,H*.62]].forEach(([a,b,c,d])=>{ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()});ctx.shadowBlur=0;
 drawCat(W*.24,H*.56,2.5,1,true);
 // giant gem
 ctx.save();ctx.translate(W*.24,H*.2);ctx.rotate(.78);ctx.fillStyle='#ff2e88';ctx.shadowColor='#ff2e88';ctx.shadowBlur=40;ctx.fillRect(-34,-34,68,68);ctx.restore();
 titleText(W*.66,H*.3);
 const chips=['⏱ 60 SECONDS','👮 GUARD CONES','🔴 LASER GRID','💎 LOOT COMBOS','👻 GHOST BONUS'];
 ctx.font='bold 19px system-ui';chips.forEach((c,i)=>{const x=W*.66-320+(i%3)*215,y=H*.78+Math.floor(i/3)*52;ctx.fillStyle='rgba(10,18,51,.9)';rr(x,y,200,38,19);ctx.fill();ctx.strokeStyle='#00e5ff';ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(c,x+100,y+25)});
 if(!poster){ctx.fillStyle='#ffe600';ctx.font='900 28px system-ui';ctx.textAlign='center';ctx.fillText('PRESS SPACE TO STEAL · D = DAILY VAULT',W/2,H*.94)}
}
function drawEnd(){
 bg();drawCat(W*.3,H*.55,2.1,1);
 ctx.textAlign='center';ctx.fillStyle='#ffe600';ctx.font='900 76px system-ui';ctx.fillText(alarm>=100?'CAUGHT!':timeLeft<=0?"TIME'S UP!":'CLEAN GETAWAY!',W*.64,H*.28);
 const grade=score>9000?'S':score>6500?'A':score>4500?'B':score>2500?'C':'D';
 ctx.fillStyle='#fff';ctx.font='900 44px system-ui';ctx.fillText('SCORE '+score.toLocaleString(),W*.64,H*.42);
 ctx.font='bold 26px system-ui';ctx.fillText('💎 Loot '+loot+'   ·   Grade '+grade+'   ·   '+(seen?'Spotted':'👻 GHOST — never seen!'),W*.64,H*.52);
 ctx.fillText('Best '+store.get('mh60best',0).toLocaleString(),W*.64,H*.62);
 ctx.fillStyle='#00e5ff';ctx.font='900 28px system-ui';ctx.fillText('PRESS R TO HEIST AGAIN',W*.64,H*.76);
}
function frame(now){
 const dt=Math.min(.033,(now-last)/1000);last=now;update(dt);
 ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
 if(posterMode){drawTitle(true);ctx.fillStyle='rgba(5,8,22,.88)';rr(24,24,430,54,14);ctx.fill();ctx.fillStyle='#fff';ctx.font='900 26px system-ui';ctx.textAlign='left';ctx.fillText('⏱ 23.4s   SCORE 5,470   💎14',44,60)}
 else if(state==='title')drawTitle();
 else if(state==='end')drawEnd();
 else{bg();drawRoom();hud();if(state==='pause'){ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff';ctx.font='900 60px system-ui';ctx.textAlign='center';ctx.fillText('PAUSED',W/2,H/2)}}
 ctx.restore();
 if(flash>0){ctx.fillStyle='rgba(255,23,68,.28)';ctx.fillRect(0,0,W,H)}
 requestAnimationFrame(frame);
}
// screenshot staging
const shot=new URLSearchParams(location.search).get('shot');
if(shot==='play'){posterMode=true;state='title';timeLeft=23.4;score=5470;loot=14;combo=6;alarm=38;room=2;makeRoom(2,42);cat.x=W*.34;cat.y=H*.56;msg='';drawTitle(true);
 // overlay live chips on poster
 ctx.fillStyle='rgba(5,8,22,.88)';rr(24,24,430,54,14);ctx.fill();ctx.fillStyle='#fff';ctx.font='900 26px system-ui';ctx.textAlign='left';ctx.fillText('⏱ 23.4s   SCORE 5,470   💎14',44,60);
}
else if(shot==='start'){state='title'}
else if(shot==='end'){state='end';score=8240;loot=21;seen=false;timeLeft=8;alarm=22}
else makeRoom(1,7);
requestAnimationFrame(frame);
