// Painted sprite masks, winch, articulated miner and forged hook from the
// supplied Mạch Vàng mock. This layer only consumes renderer state.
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

export function createMockRig(ctx, rigSprite, onReady) {
  let reduced = false, scale = 1, angle = 0, displayAngle = 0, length = 0;
  let motion = 'swing', payload = null, burst = null;
  const rig = { age: 0, reel: .8, load: 0, jaw: .35, brake: 0, brace: 0, cue: '', cueTime: 0 };
  function polygon(c, points, color) {
    trace(points);
    c.fillStyle = color;
    c.fill();
  }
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
    onReady();
  });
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
    const decorative = !reduced;
    if (decorative) rig.age+=dt;
    rig.cueTime=Math.max(0,rig.cueTime-dt);
    // Only motion of the actual line turns the drum.
    rig.reel+=(length-oldLength)/11;
    const target=motion==='out' ? -.38 : motion==='back' ? (['rock','stone','boulder'].includes(payload?.kind) ? 1 : payload ? .72 : .28) : 0;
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
    const blink=!startled && !reduced && rig.age%3.8>3.67;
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
    const lively=!reduced;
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
    ctx.translate(x,y);ctx.rotate(-displayAngle);ctx.scale(scale,scale);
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

  return {
    ready: () => Boolean(thighSprite.height && rigSprite.naturalWidth),
    update({ dt, hook, display, sceneScale, reduce, cue, blastAge, reset }) {
      reduced = reduce;
      scale = sceneScale;
      angle = hook.angle;
      displayAngle = display;
      const oldLength = reset ? hook.length : length;
      length = hook.length;
      payload = hook.held;
      motion = hook.mode === 'out' ? 'out' : hook.mode === 'in' ? 'back' : 'swing';
      burst = blastAge == null ? null : { age: blastAge };
      if (reset) Object.assign(rig, { age: 0, reel: .8, load: 0, jaw: .35, brake: 0, brace: 0, cue: '', cueTime: 0 });
      if (cue) cueRig(cue);
      updateRig(dt, oldLength);
    },
    drawLine(x0, y0, x, y) {
      const moving = motion !== 'swing';
      const tension = payload ? .9 : moving ? 1.6 : 2.3;
      const sway = reduced ? 0 : Math.sin(rig.age * (moving ? 21 : 9)) * tension * scale;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x) * .5 + sway, (y0 + y) * .5, x, y);
      ctx.strokeStyle = '#281712';
      ctx.lineWidth = 4.6 * scale;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = payload ? '#f6c181' : '#d9a473';
      ctx.lineWidth = 1.9 * scale;
      ctx.stroke();
    },
    drawMiningRig,
    drawHook,
  };
}
