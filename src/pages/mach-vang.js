// Production integration of the supplied Mạch Vàng prototype.
import { kinds, maps, goals, duration, supplies } from '../features/gold-miner/mach-vang-rules.js?v=bf733e796ac2';
const $ = id => document.getElementById(id);
const mine = $('mine');
const field = $('field');
const ctx = field.getContext('2d');
const rigSprite = new Image();
const thighSprite = document.createElement('canvas');
rigSprite.addEventListener('load', () => {
  // Restore the fabric that was covered by the painted hand in the source pose.
  thighSprite.width=rigSprite.naturalWidth;thighSprite.height=rigSprite.naturalHeight;
  const thigh=thighSprite.getContext('2d');
  thigh.drawImage(rigSprite,0,0);
  thigh.beginPath();
  thigh.moveTo(448,148);thigh.lineTo(475,145);thigh.lineTo(486,159);
  thigh.lineTo(472,181);thigh.lineTo(453,180);thigh.lineTo(443,166);
  thigh.closePath();thigh.clip();
  thigh.drawImage(rigSprite,355,172,37,32,442,144,45,39);
  draw();
});
rigSprite.src = new URL('../../assets/images/games/mach-vang/miner.webp', import.meta.url).href;
const help = $('help');
const numberFormat = new Intl.NumberFormat('vi-VN');
const money = value => numberFormat.format(value) + ' đ';
let best = 0;
try { best = Number(localStorage.getItem('mach-vang-best')) || 0; } catch {}
let round = 0;
let score, remaining, cuts, inventory, angle, swing, length, payload, phase, motion;
let w = 0, h = 0, scale = 1;
let previousFrame = 0;
let soundEnabled = false;

let restoreFocus;
let sceneMessage;
const shop = $('shop');
let wallet=0;
let dynamite=0;
let dynamiteBought=false;
let burst=null;
let quickReturn=false;
const orders=new Set();
let roundKit=new Set();
let resumeAfterShop=false;
const shopRows=supplies.map(item=>{
  const row=document.createElement('li');
  row.className='shop-item';
  row.innerHTML=`<span class="shop-icon ${item.id}" aria-hidden="true"></span>
    <div><h3>${item.name}</h3><p>${item.effect}</p></div>
    <button type="button" class="button shop-buy" data-buy="${item.id}"><span>Mua</span><strong>${money(item.price)}</strong></button>`;
  $('shop-items').append(row);
  return row;
});
function canStockUp() {
  return phase==='won' && round<goals.length-1;
}
function renderShop(message) {
  const next=canStockUp();
  $('shop-balance').textContent=money(wallet);
  $('shop-subtitle').textContent=next ? 'Lượt '+(round+2)+' · Chỉ tiêu '+money(goals[round+1]) : 'Vật phẩm dùng cho lượt tiếp theo.';
  const finished=phase==='won' && !next;
  $('shop-status').textContent=message ?? (next ? 'Mua vật phẩm hoặc xuống mỏ ngay.' :
    finished ? 'Chuyến mỏ đã hoàn thành.' : 'Bạn có thể mua đồ sau khi đạt chỉ tiêu một lượt.');
  $('shop-next').hidden=!next;
  if (next) $('shop-next').textContent='Xuống mỏ · Lượt '+(round+2);
  shopRows.forEach((row,i)=>{
    const item=supplies[i];
    const button=row.querySelector('button');
    const bought=orders.has(item.id);
    row.dataset.bought=bought;
    button.setAttribute('aria-disabled',String(!next || bought || wallet<item.price));
    const label=bought ? 'Đã mua' : next && wallet<item.price ? 'Thiếu tiền' : 'Mua';
    button.firstElementChild.textContent=label;
    button.setAttribute('aria-label',label+' · '+item.name+' · '+money(item.price));
  });
}
function openShop() {
  if (shop.open) return;
  resumeAfterShop=phase==='playing';
  if (resumeAfterShop) pause();
  renderShop();
  shop.showModal();
  $('shop-title').focus();
}
function resetRun() {
  wallet=0;dynamite=0;dynamiteBought=false;orders.clear();roundKit.clear();
  prepare(0,true);
}
$('shop-open').addEventListener('click',openShop);
$('shop-close').addEventListener('click',()=>shop.close());
shop.addEventListener('close',()=>{
  if (resumeAfterShop && phase==='paused') resume();
  resumeAfterShop=false;
});
$('shop-items').addEventListener('click',event=>{
  const button=event.target.closest('[data-buy]');
  if (!button || !canStockUp()) return;
  const item=supplies.find(entry=>entry.id===button.dataset.buy);
  if (!item || orders.has(item.id) || wallet<item.price) return;
  wallet-=item.price;
  orders.add(item.id);
  if (item.id==='dynamite') {
    dynamite++;
    dynamiteBought=true;
  }
  beep(680);
  const note=item.id==='dynamite' ? 'Còn '+dynamite+' trong túi. Dùng khi đang kéo đá.' :
    item.effect+' ở lượt '+(round+2)+'.';
  renderShop('Đã mua '+item.name.toLowerCase()+'. '+note);
});
$('shop-next').addEventListener('click',()=>{
  if (!canStockUp()) return;
  roundKit=new Set(orders);orders.clear();
  shop.close();
  prepare(round+1,true);
  $('drop').focus({preventScroll:true});
});


function polygon(c, points, color) {
  c.beginPath();
  points.forEach(([x,y], index) => index ? c.lineTo(x,y) : c.moveTo(x,y));
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function mineral(c, kind, x, y, radius) {
  const [base,bright,mid,dark,edge] = kinds[kind].colors;
  c.save();
  c.translate(x,y);
  c.scale(radius,radius);
  c.fillStyle='#100a0b88';
  c.beginPath();c.ellipse(0,.64,1.02,.25,0,0,Math.PI*2);c.fill();
  if (kind === 'gem') {
    polygon(c,[[-.96,-.16],[-.54,-.76],[.51,-.76],[.96,-.16],[0,.92]],edge);
    polygon(c,[[-.85,-.17],[-.48,-.68],[.47,-.68],[.85,-.17],[0,.79]],base);
    polygon(c,[[-.85,-.17],[-.48,-.68],[-.31,-.18]],bright);
    polygon(c,[[-.48,-.68],[.47,-.68],[.31,-.18],[-.31,-.18]],bright);
    polygon(c,[[.47,-.68],[.85,-.17],[.31,-.18]],mid);
    polygon(c,[[-.85,-.17],[-.31,-.18],[0,.79]],mid);
    polygon(c,[[.85,-.17],[.31,-.18],[0,.79]],dark);
  } else {
    const top = kind === 'gold' ? -.83 : -.68;
    polygon(c,[[-.99,.22],[-.63,-.55],[.05,top],[.68,-.56],[.99,.24],[.5,.75],[-.54,.72]],edge);
    polygon(c,[[-.90,.19],[-.57,-.48],[.05,top+.08],[.60,-.48],[.88,.21],[.45,.66],[-.51,.63]],base);
    polygon(c,[[-.90,.19],[-.57,-.48],[.05,top+.08],[-.11,-.18],[-.45,.22]],bright);
    polygon(c,[[.05,top+.08],[.60,-.48],[.30,-.16],[-.11,-.18]],mid);
    polygon(c,[[.60,-.48],[.88,.21],[.45,.66],[.23,.37],[.30,-.16]],dark);
    polygon(c,[[-.90,.19],[-.45,.22],[.23,.37],[.45,.66],[-.51,.63]],mid);
  }
  c.restore();
}
const reduceRigMotion = matchMedia('(prefers-reduced-motion: reduce)');
const rig = { age:0, reel:.8, load:0, jaw:0, brake:0, brace:0, cue:'', cueTime:0 };
const parts = {
  frame:[[0,60],[260,60],[283,118],[279,144],[287,160],[312,213],[313,270],[0,270]],
  head:[[330,0],[430,0],[430,63],[407,82],[392,85],[367,77],[350,64],[331,45]],
  trunk:[[368,81],[380,73],[407,68],[437,67],[458,89],[459,119],[446,151],[440,172],[422,178],[404,171],[381,178],[359,162],[374,136],[372,115],[353,105]],
  leftSleeve:[[341,100],[359,90],[374,102],[376,113],[362,124],[350,132],[322,132],[320,122],[329,107]],
  leftForearm:[[321,122],[350,121],[351,132],[340,150],[318,155],[308,148],[312,134]],
  leftGlove:[[309,139],[326,136],[344,143],[350,153],[347,166],[332,170],[312,167],[307,160]],
  rightSleeve:[[421,65],[448,65],[472,81],[489,94],[498,110],[487,118],[475,119],[454,113],[443,107],[431,100]],
  rightForearm:[[461,104],[486,100],[491,118],[481,143],[478,152],[457,150],[451,142],[455,122]],
  rightGlove:[[449,138],[475,137],[488,147],[486,160],[475,179],[451,185],[438,175],[438,158]],
  leftThigh:[[379,150],[406,150],[424,162],[414,177],[393,190],[389,206],[364,215],[343,201],[348,177],[360,160]],
  leftShin:[[344,185],[382,183],[396,204],[391,220],[378,224],[352,224],[341,216]],
  leftBoot:[[351,216],[380,215],[386,228],[386,246],[391,269],[326,270],[325,245],[341,232]],
  rightThigh:[[415,147],[448,147],[475,163],[490,178],[493,201],[480,216],[458,212],[449,194],[430,178],[415,170]],
  rightShin:[[453,183],[490,183],[505,211],[505,225],[475,233],[457,220]],
  rightBoot:[[468,217],[495,216],[503,230],[520,243],[528,253],[526,270],[466,270],[463,251],[467,235]]
};
function trace(points) {
  ctx.beginPath();
  points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
}
function stroke(points, color, width) {
  ctx.beginPath();
  points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function ellipse(x,y,rx,ry,color) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
}
function paintedPart(mask, origin, at, rotation=0, stretch=1) {
  ctx.save();
  ctx.translate(...at);ctx.rotate(rotation);ctx.scale(stretch,1);ctx.translate(-origin[0],-origin[1]);
  trace(mask);ctx.clip();ctx.drawImage(rigSprite,0,0);
  ctx.restore();
}
function bone(mask, sourceStart, sourceEnd, start, end, artwork=rigSprite) {
  const sx=sourceEnd[0]-sourceStart[0], sy=sourceEnd[1]-sourceStart[1];
  const dx=end[0]-start[0], dy=end[1]-start[1];
  ctx.save();
  ctx.translate(...start);ctx.rotate(Math.atan2(dy,dx));ctx.scale(Math.hypot(dx,dy)/Math.hypot(sx,sy),1);
  ctx.rotate(-Math.atan2(sy,sx));ctx.translate(-sourceStart[0],-sourceStart[1]);
  trace(mask);ctx.clip();ctx.drawImage(artwork,0,0);
  ctx.restore();
}
function joint(start,end,upper,lower,bend) {
  const dx=end[0]-start[0],dy=end[1]-start[1];
  const distance=Math.max(.001,Math.hypot(dx,dy));
  const along=Math.min(upper,(upper**2-lower**2+distance**2)/(2*distance));
  const across=Math.sqrt(Math.max(0,upper**2-along**2))*bend;
  return [start[0]+(dx*along-dy*across)/distance,start[1]+(dy*along+dx*across)/distance];
}
function updateRig(dt, oldLength) {
  const decorative = !reduceRigMotion.matches;
  if (phase==='playing' || (phase==='ready' && decorative)) rig.age+=dt;
  rig.cueTime=Math.max(0,rig.cueTime-dt);
  // Only motion of the actual line turns the drum.
  rig.reel+=(length-oldLength)/(11*scale);
  const target=motion==='out' ? -.38 : motion==='back' ? (payload?.kind==='rock' ? 1 : payload ? .72 : .28) : 0;
  rig.load+=(target-rig.load)*Math.min(1,dt*11);
  const braking=motion==='out' ? 1 : 0;
  const bracing=motion==='back' ? 1 : 0;
  rig.brake+=(braking-rig.brake)*Math.min(1,dt*14);
  rig.brace+=(bracing-rig.brace)*Math.min(1,dt*15);
  let clasp=.35;
  if (payload) clasp=1;
  else if (motion==='out' || ((rig.cue==='cut' && rig.cueTime>.23) || rig.cue==='blast')) clasp=0;
  else if (motion==='back') clasp=.64;
  rig.jaw+=(clasp-rig.jaw)*Math.min(1,dt*21);
}
function cueRig(kind) {
  rig.cue=kind;
  rig.cueTime=kind==='catch' ? .26 : kind==='success' ? .8 : .55;
}
const braceGrip=[391,153];
const brakePivot=[345,169];
function brakeGrip() {
  const tilt=-1.04+rig.brake*.37;
  return [brakePivot[0]+62*Math.cos(tilt),brakePivot[1]+62*Math.sin(tilt)];
}
function drawBrake(lever) {
  // The lever pivots on the support and pulls the short linkage back to the winch.
  const rocker=[brakePivot[0]-14-rig.brake*4,brakePivot[1]+14-rig.brake*7];
  const rail=[[280,243],[319,229],[343,168],[368,153],[403,153]];
  stroke(rail,'#2b201a',13);
  stroke(rail,'#426263',8);
  stroke([[283,239],[317,225],[340,169],[365,151],[402,150]],'#89a094',2.4);
  stroke([[374,153],[400,153]],'#243a39',12);
  stroke([[376,150],[399,150]],'#708e82',2.4);

  stroke([[260,178],[295,179],rocker,brakePivot],'#332721',7.5);
  stroke([[260,177],[295,178],rocker,brakePivot],'#bd8f53',3);
  stroke([brakePivot,lever],'#40251d',12);
  stroke([brakePivot,lever],'#b4794b',7);
  stroke([[brakePivot[0]-2,brakePivot[1]-2],[lever[0]-2,lever[1]-2]],'#efc78c',2.2);
  ellipse(...brakePivot,7,7,'#2a2521');
  ellipse(...brakePivot,3.8,3.8,'#d6ad72');
  ellipse(...lever,9,8,'#5d291f');
  ellipse(lever[0]-1,lever[1]-2,6,4.4,'#c16647');
}
function drawWinch(handle, lever) {
  paintedPart(parts.frame,[0,0],[0,0]);

  // Follow the winding on the painted drum while keeping its fixed frame and guides.
  ctx.save();
  trace([[111,105],[183,95],[193,101],[183,131],[181,162],[192,192],[118,181],[94,158],[94,131]]);
  ctx.clip();
  const ropeShade=ctx.createLinearGradient(0,100,0,192);
  ropeShade.addColorStop(0,'#f7c68155');ropeShade.addColorStop(.56,'#dea45d09');ropeShade.addColorStop(1,'#2a100c91');
  ctx.fillStyle=ropeShade;ctx.fillRect(90,94,108,108);
  const wind=(rig.reel*5%10+10)%10;
  for (let x=81+wind;x<206;x+=10) {
    ctx.beginPath();ctx.moveTo(x+14,98);ctx.bezierCurveTo(x+3,117,x-10,151,x+1,194);
    ctx.strokeStyle='#31191480';ctx.lineWidth=2.7;ctx.stroke();
    ctx.beginPath();ctx.moveTo(x+16,98);ctx.bezierCurveTo(x+5,117,x-8,151,x+3,194);
    ctx.strokeStyle='#ffe0a45c';ctx.lineWidth=1;ctx.stroke();
  }
  ctx.restore();

  for (let i=0;i<5;i++) {
    const spin=rig.reel+i*Math.PI*2/5;
    const x=208+Math.cos(spin)*15,y=138+Math.sin(spin)*55;
    ellipse(x,y,3.2,4.1,'#4b2a1b');ellipse(x-.5,y-.8,2,2.5,'#dda96e');
  }

  const axis=[269,137], shaft=[307,137];
  stroke([axis,shaft,handle],'#2a1c19',13);
  stroke([axis,shaft,handle],'#a27543',8);
  stroke([[axis[0],axis[1]-2],[shaft[0],shaft[1]-2],[handle[0],handle[1]-2]],'#e2bc84',2.4);
  ellipse(...shaft,5,6,'#644431');
  ellipse(...handle,7,7,'#3d261f');
  drawBrake(lever);
}
function drawFace(head, turn, look, effort, joy, surprise) {
  const startled=surprise>.25;
  const blink=!startled && !reduceRigMotion.matches && rig.age%3.8>3.67;
  ctx.save();
  ctx.translate(...head);ctx.rotate(turn);ctx.translate(-387,-78);
  trace(parts.head);ctx.clip();ctx.drawImage(rigSprite,0,0);
  if (blink || effort>.35 || joy>.15 || surprise>.1) {
    // Eyelid and eyebrows are layered over the painted face.
    ctx.beginPath();ctx.ellipse(375,52,6.8,3.3,-.42,0,Math.PI*2);ctx.fillStyle='#cd8a57';ctx.fill();
    if (blink) stroke([[371,53],[375,54],[379,52]],'#41261e',1.5);
    else if (!startled && effort>.35) stroke([[370,53],[375,51],[379,52]],'#3e251c',2.1);
    else {
      ellipse(375,52,4.3,surprise>.1?3.9:2.2,'#ffe2af');
      ellipse(374+look,52.4,1.8,2.1,'#2b1915');
    }
    const brow=startled ? 4 : effort>0 ? -1 : 1;
    stroke([[370,48-brow],[376,46-brow],[380,48-brow]],'#5b3425',2.2);
  }
  if (joy>.15) {
    ctx.beginPath();ctx.moveTo(358,66);ctx.quadraticCurveTo(370,69,379,61);ctx.quadraticCurveTo(375,76,364,71);ctx.closePath();
    ctx.fillStyle='#5b2922';ctx.fill();
    stroke([[361,66.5],[370,66.4],[376,63.7]],'#ffdfb5',1.7);
  } else if (surprise>.1) ellipse(367,67,3.6,4.3,'#5b2c23');
  else if (effort>.4) {
    stroke([[359,67],[367,68],[375,65]],'#48251d',3.4);
    stroke([[362,67],[370,67]],'#efd0a1',1.7);
  }
  ctx.restore();
}
function drawMiner(handle, lever) {
  const lively=!reduceRigMotion.matches;
  const breath=lively ? Math.sin(rig.age*3.1) : 0;
  const effort=Math.max(0,rig.load);
  const joy=rig.cue==='success' ? rig.cueTime/.8 : 0;
  const surprise=['miss','cut','blast'].includes(rig.cue) ? rig.cueTime/.55 : 0;
  const recoil=lively && burst && burst.age<.4 ?
    Math.min(1,burst.age/.064)*Math.min(1,(.4-burst.age)/.24) : 0;
  const bump=lively && rig.cue==='catch' ? Math.sin(rig.cueTime*12)*5 : 0;
  const pedal=motion==='swing' ? 0 : Math.cos(rig.reel);
  const hip=[412+rig.load*7+recoil*15,158+effort*7+breath*1.8-joy*9+recoil*11];
  const lean=rig.load*.13+(lively ? angle*.055 : 0)-joy*.08+recoil*.23;
  const point=(x,y)=>[hip[0]+(x-412)*Math.cos(lean)-(y-158)*Math.sin(lean),hip[1]+(x-412)*Math.sin(lean)+(y-158)*Math.cos(lean)];
  const head=point(387,78);
  const leftHip=point(391,157), rightHip=point(435,159);
  const leftFoot=[365-effort*6-pedal*1.7,224-joy*5];
  const rightFoot=[487+effort*8+pedal*2.4+recoil*13,225-joy*7];
  const leftKnee=joint(leftHip,leftFoot,34,35,-1);
  const rightKnee=joint(rightHip,rightFoot,40,40,1);

  paintedPart(parts.rightBoot,[487,225],rightFoot,effort*.1);
  bone(parts.rightShin,[471,190],[487,225],rightKnee,rightFoot);
  bone(parts.rightThigh,[435,159],[471,190],rightHip,rightKnee,thighSprite);
  paintedPart(parts.leftBoot,[365,224],leftFoot,-effort*.14);
  bone(parts.leftShin,[370,190],[365,224],leftKnee,leftFoot);
  bone(parts.leftThigh,[391,157],[370,190],leftHip,leftKnee);
  paintedPart(parts.trunk,[412,158],hip,lean);
  drawFace([head[0]+recoil*5,head[1]+bump-recoil*8],lean*.55-angle*.12-surprise*.12+recoil*.18,angle*.7,effort,joy,surprise);

  const leftShoulder=point(365,96);
  const leftElbow=joint(leftShoulder,handle,34,37,-1);
  bone(parts.leftSleeve,[365,96],[340,124],leftShoulder,leftElbow);
  bone(parts.leftForearm,[340,124],[327,152],leftElbow,handle);
  paintedPart(parts.leftGlove,[327,152],handle,lean+Math.sin(rig.reel)*.14);
  const shoulder=point(443,86);
  const grasp=[
    lever[0]+(braceGrip[0]-lever[0])*rig.brace+recoil*22,
    lever[1]+(braceGrip[1]-lever[1])*rig.brace-11*Math.sin(Math.PI*rig.brace)-recoil*27
  ];
  const elbow=joint(shoulder,grasp,42,42,-1);
  bone(parts.rightSleeve,[443,86],[475,113],shoulder,elbow);
  bone(parts.rightForearm,[475,113],[466,154],elbow,grasp);
  paintedPart(parts.rightGlove,[466,154],grasp,.45+rig.brace*.47);
}
function drawMiningRig(ropeX,ropeY) {
  if (!thighSprite.height || !rigSprite.naturalWidth) return;
  const spriteHeight=Math.min(92,ropeY+7*scale);
  const spriteScale=spriteHeight/rigSprite.naturalHeight;
  const spriteX=ropeX-rigSprite.naturalWidth*spriteScale*.204;
  const feetY=ropeY+9*scale;
  ctx.save();
  ctx.translate(spriteX,feetY-spriteHeight);ctx.scale(spriteScale,spriteScale);
  ellipse(264,263,248,8,'#180e0ac0');
  const handle=[313+Math.cos(rig.reel)*19,138+Math.sin(rig.reel)*22];
  const lever=brakeGrip();
  drawWinch(handle,lever);
  drawMiner(handle,lever);
  ctx.restore();
}
function drawHook(x,y) {
  ctx.save();
  ctx.translate(x,y);ctx.rotate(-angle);ctx.scale(scale,scale);
  const pressure=rig.jaw;
  const gap=payload ? Math.min(4,payload.radius*.12) : 0;
  const gleam=ctx.createLinearGradient(-10,-10,11,11);
  gleam.addColorStop(0,'#fff3c9');gleam.addColorStop(.34,'#cabad0');gleam.addColorStop(.69,'#8a7e81');gleam.addColorStop(1,'#f5dab4');
  // The two forged jaws pivot at the rivets in the bronze head.
  for (const side of [-1,1]) {
    ctx.save();
    ctx.scale(side,1);ctx.translate(4.4,3);
    ctx.rotate((pressure-.35)*.95);
    ctx.beginPath();ctx.moveTo(-2,-1);ctx.bezierCurveTo(3,-1,7+gap,3,7+gap,8);
    ctx.quadraticCurveTo(7+gap,14,-.8+gap*.5,15);
    ctx.quadraticCurveTo(4.5+gap,10,3+gap,7);
    ctx.quadraticCurveTo(1.6,4,-2,3);ctx.closePath();
    ctx.fillStyle=gleam;ctx.fill();ctx.strokeStyle='#352928';ctx.lineWidth=1.2;ctx.stroke();
    ctx.restore();
  }
  stroke([[0,-8],[0,-4]],'#2b211e',5);
  stroke([[0,-8],[0,-4]],'#ead4a0',2);
  polygon(ctx,[[-3,-6],[3,-6],[6,-1],[6,5],[3,7],[-3,7],[-6,5],[-6,-1]],'#4e2d23');
  polygon(ctx,[[-2.4,-4],[2.4,-4],[5,-.5],[5,4],[2.4,5.5],[-2.4,5.5],[-5,4],[-5,-.5]],'#c99259');
  polygon(ctx,[[-2.4,-4],[2.4,-4],[5,-.5],[-4,0]],'#f6d593');
  ellipse(0,2,2.05,2.05,'#6b483a');ellipse(-.5,1.5,1.1,1.1,'#ffe3a7');
  ctx.restore();
}
function guides(x,y) {
  ctx.save();
  ctx.strokeStyle='#f7bb6350';ctx.lineWidth=1;ctx.setLineDash([3,7]);
  ctx.beginPath();ctx.moveTo(x,y+31*scale);ctx.lineTo(x,h*.40);ctx.stroke();
  ctx.restore();
}
function draw() {
  if (!w || !h || !inventory) return;
  ctx.clearRect(0,0,w,h);
  const originX = w*.5, originY = h*.16;
  const x = originX + Math.sin(angle)*length, y = originY + Math.max(Math.cos(angle)*length,15*scale);
  if (phase === 'ready') guides(originX,originY);
  for (const item of inventory) mineral(ctx,item.kind,item.x*w,item.y*h,item.radius*scale);
  const reelMoving = motion !== 'swing';
  const tension = payload ? .9 : reelMoving ? 1.6 : 2.3;
  const sway = reduceRigMotion.matches ? 0 : Math.sin(rig.age * (reelMoving ? 21 : 9)) * tension * scale;
  ctx.beginPath();ctx.moveTo(originX,originY);
  ctx.quadraticCurveTo((originX+x)*.5+sway,(originY+y)*.5,x,y);
  ctx.strokeStyle='#281712';ctx.lineWidth=4.6*scale;ctx.lineCap='round';ctx.stroke();
  ctx.strokeStyle=payload ? '#f6c181' : '#d9a473';ctx.lineWidth=1.9*scale;ctx.stroke();
  if (payload) {
    const [carryX,carryY]=carriedPosition();
    mineral(ctx,payload.kind,carryX,carryY,payload.radius*scale);
  }
  drawMiningRig(originX,originY);
  drawHook(x,y);
  drawBurst();
}
function updateSize() {
  const oldScale = scale;
  w = field.clientWidth; h = field.clientHeight;
  const dpr = Math.min(2,window.devicePixelRatio || 1);
  field.width = Math.round(w*dpr); field.height = Math.round(h*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  scale = Math.max(.68,Math.min(1.15,w/660));
  if (length) length *= scale/oldScale;
  draw();
}
function notify(message) {
  sceneMessage = message;
  $('toast').textContent = message;
  $('live').textContent = message;
}
function render() {
  const active = phase === 'playing';
  const seconds = Math.ceil(remaining);
  const goal = goals[round];
  $('round').textContent = String(round+1).padStart(2,'0');
  $('best').textContent = money(best);
  $('score').textContent = money(score);
  $('clock').textContent = '00:' + String(seconds).padStart(2,'0');
  $('clock').dataset.low = seconds <= 10;
  $('phase').dataset.active = active;
  $('phase').lastElementChild.textContent = {ready:'Sẵn sàng',playing:'Đang chơi',paused:'Tạm dừng',won:'Đạt chỉ tiêu',lost:'Hết giờ'}[phase];
  $('goal-score').textContent = money(score);
  $('goal-target').textContent = '/ ' + money(goal);
  $('mobile-target').textContent = '/ ' + money(goal);
  $('progress').max = goal;
  $('progress').value = score;
  $('goal-note').textContent = score >= goal ? 'Đã đạt chỉ tiêu' : 'Còn thiếu ' + money(goal-score);
  $('drop-label').textContent = phase === 'ready' ? 'Bắt đầu' : 'Thả móc';
  $('blast').hidden=!dynamiteBought;
  $('blast').disabled=!canBlast();
  $('blast-count').textContent='×'+dynamite;
  $('dock').dataset.blast=dynamiteBought;
  $('cut').disabled = !(active && payload && cuts);
  $('cuts').textContent = '×' + cuts;
  $('pause').disabled = !active;
  mine.dataset.phase = phase;
  mine.dataset.active = active && motion === 'swing';
  $('drop').disabled = !(phase === 'ready' || active);
  $('drop').setAttribute('aria-disabled', String(active && motion !== 'swing'));
  $('toast').hidden = !sceneMessage || (phase !== 'ready' && !active);
}
function prepare(index, start) {
  stopWinchAudio();
  Object.assign(rig, {reel:.8,load:0,jaw:.35,brake:0,brace:0,cue:'',cueTime:0});
  round=index; score=0; remaining=duration+(roundKit.has('watch') ? 10 : 0); cuts=1+Number(roundKit.has('rope')); angle=0; swing=0; length=24*scale; payload=null;
  burst=null;quickReturn=false;
  inventory=maps[index%maps.length].map(([kind,x,y,radius])=>({kind,x,y,radius}));
  if (index===2) inventory=inventory.map(item=>({...item,x:1-item.x}));
  const activeSupplies=supplies.filter(item=>item.id!=='dynamite' && roundKit.has(item.id));
  $('loadout').replaceChildren(...activeSupplies.map(item=>{
    const li=document.createElement('li');
    li.textContent=item.name;
    return li;
  }));
  $('loadout').hidden=!activeSupplies.length;
  phase=start ? 'playing' : 'ready';
  motion='swing';
  $('screen').hidden=true;
  notify(start ? 'Canh móc rồi nhấn Thả móc.' : 'Canh móc về phía khoáng vật.');
  render();draw();
}
let mix;
let winchAudio;
const gravelBeats=[
  [.042,1640,.18], [.085,920,.145], [.149,1310,.11], [.228,680,.093],
  [.317,1150,.084], [.435,795,.065], [.565,1000,.05], [.71,640,.04]
];

function initAudio() {
  if (!mix) {
    const AudioEngine=window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return;
    const context=new AudioEngine();
    const master=context.createGain();
    master.gain.value=.56;
    master.connect(context.destination);
    const noise=context.createBuffer(1,Math.ceil(context.sampleRate*.96),context.sampleRate);
    const samples=noise.getChannelData(0);
    for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    mix={context,master,noise};
  }
  if (mix.context.state==='suspended') void mix.context.resume().catch(()=>{});
}
function tone({start,end,level,time,duration,attack=.004,type='sine'}) {
  const {context,master}=mix;
  const oscillator=context.createOscillator();
  const gain=context.createGain();
  oscillator.type=type;
  oscillator.frequency.setValueAtTime(start,time);
  oscillator.frequency.exponentialRampToValueAtTime(end,time+duration*.75);
  gain.gain.setValueAtTime(.0001,time);
  gain.gain.exponentialRampToValueAtTime(level,time+attack);
  gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
  oscillator.connect(gain).connect(master);
  oscillator.start(time);
  oscillator.stop(time+duration);
}
function grain({center,width,level,duration,time,attack=.003,type='bandpass'}) {
  const {context,master,noise}=mix;
  const source=context.createBufferSource();
  const filter=context.createBiquadFilter();
  const gain=context.createGain();
  source.buffer=noise;
  filter.type=type;
  filter.frequency.setValueAtTime(center,time);
  filter.Q.value=width;
  gain.gain.setValueAtTime(.0001,time);
  gain.gain.exponentialRampToValueAtTime(level,time+attack);
  gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
  source.connect(filter).connect(gain).connect(master);
  source.start(time,Math.random()*.4,duration);
}
function beep(frequency) {
  if (!soundEnabled || !mix) return;
  tone({start:frequency,end:frequency*.94,level:.06,time:mix.context.currentTime,duration:.15});
}
function playRockBlast() {
  if (!soundEnabled || !mix) return;
  const time=mix.context.currentTime;
  tone({start:134,end:43,level:.69,time,duration:.31,attack:.011,type:'triangle'});
  grain({center:445,width:.64,level:.94,time,duration:.30,attack:.014,type:'lowpass'});
  grain({center:2100,width:.77,level:.68,time,duration:.10});
}
function playFallingStone(previousAge,age) {
  if (!soundEnabled || !mix) return;
  const time=mix.context.currentTime;
  for (const [at,center,level] of gravelBeats) {
    if (at<=previousAge || at>age) continue;
    grain({center,width:1.1,level:level*1.55,time,duration:.096});
    tone({start:center*.38,end:center*.22,level:level*.34,time,duration:.064,type:'triangle'});
  }
}
function stopWinchAudio() {
  if (!winchAudio) return;
  const {context}=mix;
  const time=context.currentTime;
  const {source,gain}=winchAudio;
  gain.gain.cancelScheduledValues(time);
  gain.gain.setTargetAtTime(.0001,time,.017);
  source.stop(time+.085);
  winchAudio=null;
}
function turnWinchAudio(travel,dt,loaded) {
  if (!soundEnabled || !mix || dt<=0 || travel<=0) return;
  const {context,master,noise}=mix;
  const time=context.currentTime;
  if (!winchAudio) {
    const source=context.createBufferSource();
    const filter=context.createBiquadFilter();
    const gain=context.createGain();
    source.buffer=noise;
    source.loop=true;
    filter.type='bandpass';
    filter.Q.value=.74;
    gain.gain.value=.0001;
    source.connect(filter).connect(gain).connect(master);
    source.start(time);
    winchAudio={source,filter,gain,travel:16};
  }
  const speed=Math.min(1,travel/dt/570);
  winchAudio.filter.frequency.setTargetAtTime(175+speed*220,time,.042);
  winchAudio.source.playbackRate.setTargetAtTime(.54+speed*.72,time,.04);
  winchAudio.gain.gain.setTargetAtTime(.086+speed*.14,time,.034);
  winchAudio.travel+=travel;
  if (winchAudio.travel>=34) {
    winchAudio.travel%=34;
    const metal=loaded ? 610 : 770;
    grain({center:metal+520,width:1.45,level:.12+speed*.11,time,duration:.062});
    tone({start:metal,end:metal*.78,level:.065,time,duration:.049,type:'triangle'});
  }
}
function playWinchStop() {
  const wasTurning=Boolean(winchAudio);
  stopWinchAudio();
  if (!wasTurning || !soundEnabled || !mix) return;
  const time=mix.context.currentTime;
  grain({center:795,width:1.12,level:.21,time,duration:.09});
  tone({start:355,end:185,level:.095,time,duration:.087,type:'triangle'});
}
function drop() {
  if (phase==='ready') { phase='playing';notify('Canh móc rồi nhấn Thả móc.');render();return; }
  if (phase!=='playing' || motion!=='swing') return;
  motion='out';sceneMessage='';beep(290);render();
}
function cut() {
  if (phase!=='playing' || !payload || !cuts) return;
  cuts--;payload=null;cueRig('cut');beep(170);notify('Đã cắt dây. Móc đang thu về.');render();
}
function canBlast() {
  return phase==='playing' && motion==='back' && payload?.kind==='rock' && dynamite>0;
}
function carriedPosition() {
  const hold=(8+payload.radius*.43)*scale;
  const hang=angle+(reduceRigMotion.matches ? 0 : Math.sin(rig.age*12)*.082);
  return [w*.5+Math.sin(angle)*length+Math.sin(hang)*hold,
    h*.16+Math.max(Math.cos(angle)*length,15*scale)+Math.cos(hang)*hold];
}
function useDynamite() {
  if (!canBlast()) return;
  const [x,y]=carriedPosition();
  burst=makeBurst(x,y,payload.radius);
  payload=null;
  dynamite--;
  quickReturn=true;
  cueRig('blast');
  stopWinchAudio();
  playRockBlast();
  notify('Đá vỡ!');
  draw();
  render();
}
const rockOutline=[[-.99,.22],[-.63,-.55],[.05,-.68],[.68,-.56],[.99,.24],[.5,.75],[-.54,.72]];
const recoilDelay=.28;
const dustLife=1.24;
function makeBurst(x,y,radius) {
  // Each shard starts on a different facet of the carried rock.
  const shards=rockOutline.map((corner,i)=>{
    const next=rockOutline[(i+1)%rockOutline.length];
    const middle=[(corner[0]+next[0])*.5,(corner[1]+next[1])*.5];
    const speed=2.8+Math.random()*2.3;
    return {corner,next,middle,inner:[(i%2 ? .13 : -.17),(i%3-1)*.17],
      vx:middle[0]*speed,vy:middle[1]*speed-2.3,spin:(i%2 ? 1 : -1)*(2+Math.random()*5)};
  });
  const dust=Array.from({length:13},(_,i)=>({
    x:(Math.random()-.5)*1.55,y:(Math.random()-.52)*1.1,
    drift:(Math.random()-.5)*2.8,rise:.65+Math.random()*2.4,
    size:.42+Math.random()*.79,delay:(i%5)*.029
  }));
  return {x:x/w,y:y/h,radius,age:0,shards,dust};
}
function drawDust(puff,age,reduced) {
  const time=age-puff.delay;
  if (time<0) return;
  const life=Math.min(1,time/(dustLife-puff.delay));
  const x=puff.x+(reduced ? 0 : puff.drift*time);
  const y=puff.y-(reduced ? 0 : puff.rise*time);
  const size=puff.size+(reduced ? .32 : time*1.38);
  const shade=ctx.createRadialGradient(x-size*.18,y-size*.22,0,x,y,size);
  const opacity=(1-life)*Math.min(1,.25+time*13);
  shade.addColorStop(0,'rgba(213,179,151,'+opacity*.59+')');
  shade.addColorStop(.48,'rgba(151,118,102,'+opacity*.39+')');
  shade.addColorStop(1,'rgba(106,81,74,0)');
  ctx.fillStyle=shade;
  ctx.fillRect(x-size,y-size,size*2,size*2);
}
function drawShard(shard,age,index,reduced) {
  const {corner,next,inner,middle}=shard;
  ctx.save();
  const time=reduced ? .09 : age;
  ctx.translate(middle[0]+shard.vx*time,middle[1]+shard.vy*time+7.4*time*time);
  ctx.rotate(reduced ? 0 : shard.spin*time);
  ctx.translate(-middle[0],-middle[1]);
  ctx.globalAlpha=Math.max(0,1-Math.max(0,age-.36)*1.8);
  const ridge=[middle[0]*.55+inner[0]*.45,middle[1]*.55+inner[1]*.45];
  polygon(ctx,[corner,next,inner],index%2 ? '#907c7e' : '#ac9592');
  polygon(ctx,[corner,ridge,inner],index%2 ? '#c0aaa2' : '#d5b9aa');
  polygon(ctx,[ridge,next,inner],'#67535a');
  stroke([corner,next,inner,corner],'#35272c',.055);
  ctx.restore();
}
function drawBurst() {
  if (!burst) return;
  const {x,y,radius,age,shards,dust}=burst;
  const reduced=reduceRigMotion.matches;
  ctx.save();
  ctx.translate(x*w,y*h);
  ctx.scale(radius*scale,radius*scale);
  if (!reduced && age<.13) {
    const glow=ctx.createRadialGradient(0,0,.05,0,0,1.9);
    glow.addColorStop(0,'#fff0cc');
    glow.addColorStop(.27,'#f7bd75c9');
    glow.addColorStop(.7,'#e188501f');
    glow.addColorStop(1,'#e1885000');
    ctx.globalAlpha=(1-age/.13)*.82;
    ctx.fillStyle=glow;ctx.fillRect(-2,-2,4,4);
    ctx.globalAlpha=1;
  }
  for (const puff of dust) drawDust(puff,age,reduced);
  shards.forEach((shard,i)=>drawShard(shard,age,i,reduced));
  if (!reduced && age<.78) {
    ctx.globalAlpha=Math.max(0,1-age/.78);
    shards.forEach((shard,i)=>{
      ellipse(shard.vx*age*1.35,shard.vy*age*1.25+6.4*age*age,.075,.055,i%2 ? '#d5a68c' : '#a28a7d');
    });
  }
  ctx.restore();
}
function overlay(kind) {
  stopWinchAudio();
  phase=kind;
  const final = round===goals.length-1;
  $('screen-title').textContent = kind==='paused' ? 'Tạm dừng' : kind==='lost' ? 'Hết giờ' : final ? 'Hoàn thành chuyến mỏ!' : 'Đạt chỉ tiêu!';
  $('screen-note').textContent = kind==='paused' ? 'Đồng hồ đã dừng. Tiếp tục khi bạn sẵn sàng.' :
    kind==='lost' ? 'Bạn đã gom được '+money(score)+'. Còn thiếu '+money(goals[round]-score)+'.' :
    'Bạn đã gom được '+money(score)+' với '+ Math.ceil(remaining)+' giây còn lại.';
  $('screen-action').textContent = kind==='paused' ? 'Tiếp tục' : kind==='lost' ? 'Thử lại' : final ? 'Chơi từ đầu' : 'Vào cửa hàng';
  $('replay').hidden = kind!=='paused';
  $('screen').hidden=false;render();$('screen-action').focus({preventScroll:true});
}
function resume() {
  phase='playing';$('screen').hidden=true;render();
  (restoreFocus?.isConnected && !restoreFocus.disabled ? restoreFocus : $('drop')).focus({preventScroll:true});
}
function pause() {
  if (phase!=='playing') return;
  restoreFocus=document.activeElement;
  overlay('paused');
}
function intercept() {
  const x = w*.5 + Math.sin(angle)*length, y = h*.16 + Math.cos(angle)*length;
  const hit = inventory.find(item => Math.hypot(item.x*w-x,item.y*h-y) < item.radius*scale+6);
  if (hit) {
    payload=hit;cueRig('catch');inventory=inventory.filter(item=>item!==hit);motion='back';
    notify(canBlast() ? 'Đang kéo đá · Có thể dùng thuốc nổ.' :
      'Đang kéo ' + kinds[hit.kind].name.toLowerCase() + ' · +' + money(kinds[hit.kind].value));beep(410);render();
  } else if (x < 10 || x>w-10 || y>h-14) {
    motion='back';cueRig('miss');notify('Móc trượt. Thử canh lại nhịp.');
  }
}
function returnHook() {
  playWinchStop();
  motion='swing';length=24*scale;quickReturn=false;
  if (payload) {
    const item=kinds[payload.kind];payload=null;score+=item.value;cueRig('success');
    if (score>best) {
      best=score;
      try { localStorage.setItem('mach-vang-best',String(best)); } catch {}
    }
    notify(item.name+' đã lên mặt đất · +'+money(item.value));beep(590);
    if (score>=goals[round]) {
      wallet+=score;
      overlay('won');
    }
  }
  render();
}
function frame(now) {
  const dt=previousFrame ? Math.min((now-previousFrame)/1000,.1) : 0;
  previousFrame=now;
  if (phase==='playing') {
    const oldSeconds=Math.ceil(remaining);
    const oldLength=length;
    remaining=Math.max(0,remaining-dt);
    if (!remaining) overlay('lost');
    else {
      if (burst) {
        const wasRecoiling=burst.age<recoilDelay;
        const oldAge=burst.age;
        burst.age+=dt;
        playFallingStone(oldAge,burst.age);
        if (wasRecoiling && burst.age>=recoilDelay) notify('Móc đang thu nhanh về.');
        if (burst.age>=dustLife) burst=null;
      }
      if (motion==='swing') { swing+=dt*2.05;angle=Math.sin(swing)*1.13; }
      if (motion==='out') { length+=dt*380;intercept(); }
      else if (motion==='back' && !(quickReturn && burst && burst.age<recoilDelay)) {
        const spedUp=quickReturn && burst ? Math.min(1,(burst.age-recoilDelay)/.14) : 1;
        const speed=payload ? kinds[payload.kind].speed*(roundKit.has('oil') ? 1.35 : 1) :
          quickReturn ? 190+380*spedUp : 380;
        length=Math.max(24*scale,length-dt*speed);
        turnWinchAudio((oldLength-length)/scale,dt,Boolean(payload));
        if (length===24*scale) returnHook();
      }
      if (Math.ceil(remaining)!==oldSeconds) render();
      updateRig(dt,oldLength);
      draw();
    }
  } else if (phase==='ready' && !reduceRigMotion.matches) {
    updateRig(dt,length);
    draw();
  }
  requestAnimationFrame(frame);
}
$('drop').addEventListener('click',drop);
mine.addEventListener('click',event=>{if (event.target===field && phase==='playing') drop();});
$('cut').addEventListener('click',cut);
$('blast').addEventListener('click',useDynamite);
$('pause').addEventListener('click',pause);
$('replay').addEventListener('click',()=>{resetRun();$('drop').focus({preventScroll:true});});
$('screen-action').addEventListener('click',()=>{
  if (phase==='paused') {resume();return;}
  if (canStockUp()) {openShop();return;}
  if (phase==='won') resetRun();
  else prepare(round,true);
  $('drop').focus({preventScroll:true});
});
$('help-open').addEventListener('click',()=>{if (phase==='playing') pause();help.showModal();});
$('sound').addEventListener('click',()=>{
  soundEnabled=!soundEnabled;
  $('sound').setAttribute('aria-pressed',String(soundEnabled));
  $('sound-label').textContent=soundEnabled ? 'Bật' : 'Tắt';
  if (soundEnabled) {
    try { initAudio(); } catch {}
  } else stopWinchAudio();
  if (mix) mix.master.gain.setTargetAtTime(soundEnabled ? .56 : 0,mix.context.currentTime,.009);
  beep(520);
});
document.addEventListener('keydown',event=>{
  if (help.open || shop.open || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key===' ' && event.target.closest('button,a')) return;
  const key=event.key.toLowerCase();
  if ((key===' ' || key==='arrowdown') && (phase==='ready' || phase==='playing')) {event.preventDefault();drop();}
  if (key==='c') cut();
  if ((key==='d' || key==='arrowup') && canBlast()) {
    event.preventDefault();useDynamite();
  }
  if (key==='p' || key==='escape') {
    if (phase==='playing') {event.preventDefault();pause();}
    else if (phase==='paused') {event.preventDefault();resume();}
  }
});
document.addEventListener('visibilitychange',()=>{if (document.hidden && phase==='playing') pause();});
document.querySelectorAll('.sample').forEach(el=>mineral(el.getContext('2d'),el.dataset.kind,29,25,21));
prepare(0,false);
updateSize();
new ResizeObserver(updateSize).observe(mine);
requestAnimationFrame(frame);
