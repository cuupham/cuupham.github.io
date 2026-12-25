import {paintPivotFace, paintPivotPose, pivotPoint, pivotRegistration} from './portal-pivot.js?v=3d1a1491cb2c';
import {createLeadRig, leadPose, leadProgress, leadEnd, leadSteps} from './portal-lead.js?v=e6a75beff5bb';

export function createPortalScene(welcome) {
  const scene = welcome.querySelector('.portal-scene');
  const canvas = scene.querySelector('canvas');
  let ctx = canvas.getContext('2d');
  const hand = scene.querySelector('.hand-target');
  const status = welcome.querySelector('#portal-status');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 6/5)');
  const shortTouch = matchMedia('(max-width: 980px) and (max-height: 500px) and (pointer: coarse)');
  const info = {
    gardenBase: [0, 0],
    gateStone: [0, 0],
    libraryDepth: [620, 72],
    lantern: [1044, 182],
    inviteArm: [207, 257],
    inviteHair: [514, 20],
    inviteHead: [333, 0],
    inviteBody: [329, 230],
    idleLeftThigh: [329, 756],
    idleLeftCalf: [336, 972],
    idleLeftShoe: [335, 1328],
    idleRightThigh: [490, 761],
    idleRightCalf: [522, 980],
    idleRightShoe: [546, 1332],
    inviteSmile: [420, 124],
    leadLisa: [0, 0],
    leadFarLeg: [250, 747],
    leadPivotEarly: [0, 0],
    leadPivot: [0, 0],
    leadPivotShoulder: [0, 0],
    leadPivotLate: [0, 0],
    leadSmile: [486, 112],
  };
  const art = {};
  const idleArt = Object.keys(info).filter(name => !name.startsWith('lead'));
  const crossingArt = Object.keys(info).filter(name => name.startsWith('lead'));
  let loading;
  let loadingCrossing;
  let crossingReady = false;
  const clamp = value => Math.max(0, Math.min(1, value));
  const lerp = (a, b, w) => a + (b - a) * w;
  const ease = x => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const point = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const origin = [836, 822];
  const doorway = [1055, 464];
  const lampHook = [1084,190];
  const portalWindow = new Path2D();
  for (const [index,[x,y]] of Object.entries([[882, 787], [880, 752], [872, 736], [867, 705], [867, 416], [878, 401], [867, 383], [867, 365], [881, 330], [902, 300], [925, 273], [952, 247], [979, 223], [1008, 202], [1034, 186], [1056, 177], [1083, 188], [1113, 204], [1144, 226], [1170, 251], [1195, 279], [1214, 312], [1227, 346], [1235, 371], [1227, 384], [1244, 410], [1244, 694], [1236, 721], [1228, 746], [1226, 787]])) {
    const edgeX = doorway[0] + (x - doorway[0]) * 1.045;
    const edgeY = doorway[1] + (y - doorway[1]) * 1.032;
    if (index === '0') portalWindow.moveTo(edgeX,edgeY);
    else portalWindow.lineTo(edgeX,edgeY);
  }
  portalWindow.closePath();
  const palm = [264, 484];
  const shoulder = [377, 301];
  const elbow = [350, 395];
  const wrist = [308, 465];
  const armClips = {
    upper: [[200,247],[435,247],[435,471],[200,308]],
    forearm: [[200,282],[441,449],[441,556],[200,420]],
    hand: [[200,393],[440,548],[440,570],[200,570]],
  };
  const frontFoot = [508, 1515];
  const waist = [516,552];
  const idleHip = [508,752];
  const idleNeck = [494,251];
  const idleHairRoot = [552,81];
  const standingScale = .345;
  const turnFrom = .29;
  const turnTo = 1.10;
  const thresholdAt = leadEnd;
  const closeStart = thresholdAt - .55;
  const closeAt = thresholdAt + 1.10;
  const dissolveAt = closeAt + .23;
  const finish = dissolveAt + .52;
  const feet = [
    {parts:['idleLeftThigh','idleLeftCalf','idleLeftShoe'],hip:[425,760],knee:[402,1005],
      ankle:[376,1349],sole:[406,1514]},
    {parts:['idleRightThigh','idleRightCalf','idleRightShoe'],hip:[580,766],knee:[552,1012],
      ankle:[575,1349],sole:[618,1514]},
  ];
  const farShoulder = [630,430];
  const farElbow = [655,605];
  const farWrist = [699,753];
  const farArm = new Path2D();
  // Follow the arm on the far side of the top and cargo shorts. The edge
  // is covered by the torso so the shoulder can rotate behind it.
  farArm.moveTo(639,419);
  for (const [x,y] of [[666,415],[742,817],[737,850],[672,850],[683,790],
    [683,742],[675,700],[657,656],[638,617],[620,578],[604,537],[601,504],[609,468]]) {
    farArm.lineTo(x,y);
  }
  farArm.closePath();
  const bodyMask = new Path2D(farArm);
  bodyMask.rect(320,220,425,635);
  const farUpper = new Path2D();
  farUpper.rect(580,410,180,215);
  const farForearm = new Path2D();
  farForearm.rect(580,595,180,180);
  const farHand = new Path2D();
  farHand.rect(600,737,160,117);
  let layout;
  let ready = false;
  let frame = 0;
  let state = 'stopped';
  let complete;
  let waitingSince = 0;
  let crossingSince = 0;
  let lastElapsed = 0;
  let turn;
  const motes = Array.from({ length: 21 }, (_, i) => [
    695 + ((i * 211) % 827), 243 + ((i * 179) % 530), .9 + (i % 4) * .36,
  ]);

  function rotate([x, y], [cx, cy], a) {
    const dx = x - cx;
    const dy = y - cy;
    return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
  }

  function drawLayer(name, pivot, at, angle = 0) {
    const [x, y] = info[name];
    ctx.save();
    ctx.translate(...at);
    ctx.rotate(angle);
    ctx.drawImage(art[name], x - pivot[0], y - pivot[1]);
    ctx.restore();
  }

  function smile(t, start, open) {
    return ease((t - start) / .17) * (1 - ease((t - open) / .24));
  }

  const bearing = (a,b) => Math.atan2(b[1]-a[1], b[0]-a[0]);
  const distance = (a,b) => Math.hypot(b[0]-a[0], b[1]-a[1]);

  function bone(name, from, to, at, end) {
    const [x, y] = info[name];
    ctx.save();
    ctx.translate(...at);
    ctx.rotate(bearing(at, end));
    ctx.scale(distance(at, end) / distance(from, to), 1);
    ctx.rotate(-bearing(from, to));
    ctx.drawImage(art[name], x - from[0], y - from[1]);
    ctx.restore();
  }

  function paintLeg(foot, hipAt, kneeAt, ankleAt, soleAt, tilt) {
    bone(foot.parts[1], foot.ankle, foot.knee, ankleAt, kneeAt);
    bone(foot.parts[0], foot.hip, foot.knee, hipAt, kneeAt);
    drawLayer(foot.parts[2], foot.sole, soleAt, tilt);
  }

  function prepareKnees() {
    for (const {parts,knee} of feet) {
      const [name] = parts;
      const thigh = art[name];
      const layer = document.createElement('canvas');
      layer.width = thigh.width;
      layer.height = thigh.height;
      const surface = layer.getContext('2d');
      surface.drawImage(thigh,0,0);
      const jointY = knee[1]-info[name][1];
      const overlap = surface.createLinearGradient(0,jointY+3,0,jointY+40);
      overlap.addColorStop(0,'#000');
      overlap.addColorStop(1,'transparent');
      surface.globalCompositeOperation = 'destination-in';
      surface.fillStyle = overlap;
      surface.fillRect(0,0,layer.width,layer.height);
      art[name] = layer;
    }
  }

  function stepLeg(foot, hipAt, soleAt, tilt, lift) {
    const ankleOffset = rotate(foot.ankle,foot.sole,tilt);
    const ankleAt = [soleAt[0]+ankleOffset[0]-foot.sole[0],soleAt[1]+ankleOffset[1]-foot.sole[1]];
    // Both painted sections use the same knee point. Place it along the
    // original knee line and bend it in the direction of the step as it lifts.
    const kneeAt = [foot.knee[0] + .54*(hipAt[0]-foot.hip[0]) + .46*(ankleAt[0]-foot.ankle[0]) + 32*lift,
      foot.knee[1] + .57*(hipAt[1]-foot.hip[1]) + .43*(ankleAt[1]-foot.ankle[1]) - 23*lift];
    paintLeg(foot,hipAt,kneeAt,ankleAt,soleAt,tilt);
  }

  function shadow(x, y, rx, ry, opacity, angle = 0) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(rx,ry);
    const fade = ctx.createRadialGradient(0,0,0,0,0,1);
    fade.addColorStop(0,'rgba(18, 11, 28,' + opacity + ')');
    fade.addColorStop(.43,'rgba(18, 11, 28,' + opacity * .74 + ')');
    fade.addColorStop(1,'rgba(18, 11, 28,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  function shoeContact(x, y, scale, lift = 0, tip = false) {
    const weight = 1 - .82 * clamp(lift / 16);
    shadow(x - 3, y + 2, (tip ? 54 : 33) * scale, (tip ? 17 : 13) * scale, .83 * weight, -.12);
  }

  function armPart(from, to, angle, outline) {
    ctx.save();
    ctx.translate(...to);
    ctx.rotate(angle);
    ctx.translate(-from[0],-from[1]);
    ctx.beginPath();
    for (const [x,y] of outline) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(art.inviteArm,...info.inviteArm);
    ctx.restore();
  }

  function inviteArm(at, angle, respond, lower) {
    if (!respond && !lower) {
      drawLayer('inviteArm',shoulder,at,angle);
      const hand = rotate(palm,shoulder,angle);
      return [hand[0]+at[0]-shoulder[0], hand[1]+at[1]-shoulder[1]];
    }

    // Rotate the three painted sections around their joints. The clips
    // overlap at the joints so the hand and forearm stay attached.
    const [ex,ey] = rotate(elbow,shoulder,angle);
    const elbowAt = [ex+at[0]-shoulder[0],ey+at[1]-shoulder[1]];
    const forearmAngle = angle + .18*lower - .09*respond;
    const [wx,wy] = rotate(wrist,elbow,forearmAngle);
    const wristAt = [wx+elbowAt[0]-elbow[0],wy+elbowAt[1]-elbow[1]];
    const wristAngle = forearmAngle + .16*lower + .14*respond;
    armPart(wrist,wristAt,wristAngle,armClips.hand);
    armPart(elbow,elbowAt,forearmAngle,armClips.forearm);
    armPart(shoulder,at,angle,armClips.upper);
    const hand = rotate(palm,wrist,wristAngle);
    return [hand[0]+wristAt[0]-wrist[0],hand[1]+wristAt[1]-wrist[1]];
  }

  function jointPoint(source, pivot, at, angle) {
    const [x,y] = rotate(source,pivot,angle);
    return [x+at[0]-pivot[0],y+at[1]-pivot[1]];
  }

  function projectedJoint(source, pivot, at, roll, yaw) {
    const x = source[0]-pivot[0];
    return jointPoint([pivot[0]+x*Math.cos(yaw),source[1]-.07*x*Math.sin(yaw)],pivot,at,roll);
  }

  function invitationPose(elapsed, wait) {
    const beat = wait*1.49;
    const prepare = ease(elapsed/.57);
    // Only the head and ponytail move while Lisa waits. Blend into the
    // original invitation pose before the first registered turn frame.
    const invitation = ease(elapsed/turnFrom);
    const idle = motion.matches ? 0 : (1-invitation)*ease(wait/.85);
    const idlePhase = 2*Math.PI*wait/4.2;
    const hairSway = idle*(.040*Math.sin(idlePhase-.65)+.012*Math.sin(2*idlePhase-.9));
    const hipTurn = ease((elapsed-.24)/.55);
    const shoulderTurn = ease((elapsed-.10)/.56);
    const chestYaw = .61*shoulderTurn;
    const hipYaw = .43*hipTurn;
    const hip = [idleHip[0]+invitation*(1-hipTurn)*15*Math.sin(beat)+15*hipTurn,idleHip[1]+7];
    const hipAngle = invitation*(1-hipTurn)*(-.024*Math.sin(beat))+.024*hipTurn;
    const waistAt = projectedJoint(waist,idleHip,hip,hipAngle,hipYaw);
    const lean = hipAngle+.058*shoulderTurn;
    const neck = projectedJoint(idleNeck,waist,waistAt,lean,chestYaw);
    const headAngle = .16*lean+invitation*(1-prepare)*.031*Math.sin(beat*.87-.3)
      +idle*.033*Math.sin(idlePhase);
    return {base:origin,scale:layout.figureScale,hip,hipAngle,hipYaw,chestYaw,waistAt,
      lean,neck,headAngle,prepare,invitation,hairSway};
  }

  function farArmPart(part, pivot, at, angle) {
    ctx.save();
    ctx.translate(...at);
    ctx.rotate(angle);
    ctx.translate(-pivot[0],-pivot[1]);
    ctx.clip(farArm);
    ctx.clip(part);
    ctx.drawImage(art.inviteBody,...info.inviteBody);
    ctx.restore();
  }

  function drawFarArm(pose, elapsed) {
    const shoulderAt = projectedJoint(farShoulder,waist,pose.waistAt,pose.lean,pose.chestYaw);
    const rest = ease((elapsed-.18)/.65);
    const upperAngle = pose.lean-.035*rest;
    const elbowAt = jointPoint(farElbow,farShoulder,shoulderAt,upperAngle);
    const lowerAngle = upperAngle+.06*rest;
    const wristAt = jointPoint(farWrist,farElbow,elbowAt,lowerAngle);
    farArmPart(farHand,farWrist,wristAt,lowerAngle+.04*rest);
    farArmPart(farForearm,farElbow,elbowAt,lowerAngle);
    farArmPart(farUpper,farShoulder,shoulderAt,upperAngle);
  }

  function torsoSection(pivot, at, angle, yaw, top, bottom) {
    ctx.save();
    ctx.translate(...at);
    ctx.rotate(angle);
    ctx.transform(Math.cos(yaw),-.07*Math.sin(yaw),0,1,0,0);
    ctx.translate(-pivot[0],-pivot[1]);
    ctx.clip(bodyMask,'evenodd');
    ctx.beginPath();
    ctx.rect(320,top,425,bottom-top);
    ctx.clip();
    ctx.drawImage(art.inviteBody,...info.inviteBody);
    ctx.restore();
  }

  function lisa(elapsed, wait, pose) {
    const {base,scale,hip,hipAngle,hipYaw,chestYaw,waistAt,lean,neck,headAngle,prepare,invitation,hairSway} = pose;
    const reach = ease((wait - .14) / .72);
    const beat = wait*1.49;
    const respond = ease(elapsed/.1)*(1-ease((elapsed-.1)/.20));
    const lower = ease((elapsed-.12)/.55);
    const armAt = projectedJoint(shoulder,waist,waistAt,lean,chestYaw);
    const armTurn = lean+invitation*(1-prepare)*(.084*(1-reach)+.024*Math.sin(beat-.45))
      -.33*lower+.07*respond;
    const hairAt = jointPoint(idleHairRoot,idleNeck,neck,headAngle);
    const tail = headAngle+hairSway
      +invitation*(1-prepare)*(.045*Math.sin(beat-.8)+.02*Math.sin(beat*1.66))-.08*prepare;
    ctx.save();
    shadow(base[0]-22,base[1]+15,94,20,.43,-.19);
    for (const {sole} of feet) shoeContact(base[0]+(sole[0]-frontFoot[0])*scale,base[1],scale,0,true);
    ctx.translate(...base);
    ctx.scale(scale,scale);
    ctx.translate(-frontFoot[0],-frontFoot[1]);
    drawLayer('inviteHair',idleHairRoot,hairAt,tail);
    drawFarArm(pose,elapsed);
    for (const [index,foot] of feet.entries()) {
      const hipAt = projectedJoint(foot.hip,idleHip,hip,hipAngle,hipYaw);
      const heel = invitation*(1-prepare)*.064*ease(Math.max(0,(index===0?1:-1)*Math.sin(beat)-.38)/.62);
      stepLeg(foot,hipAt,foot.sole,heel,0);
    }
    torsoSection(idleHip,hip,hipAngle,hipYaw,540,850);
    torsoSection(waist,waistAt,lean,chestYaw,225,558);
    const [handX,handY] = inviteArm(armAt,armTurn,respond,lower);
    drawLayer('inviteHead',idleNeck,neck,headAngle);
    const warmth = invitation*smile(wait%7.8,.87,1.52)*(1-prepare);
    if (warmth > 0) {
      ctx.globalAlpha = warmth;
      drawLayer('inviteSmile',idleNeck,neck,headAngle);
    }
    ctx.restore();
    return [base[0]+(handX-frontFoot[0])*scale,base[1]+(handY-frontFoot[1])*scale];
  }

  const lead = ctx && createLeadRig(ctx,art,shoeContact,shadow);

  function drawLead(pose, elapsed) {
    return lead.draw(pose,elapsed);
  }

  function prepareTurn() {
    const width = 350;
    const height = 590;
    const left = origin[0]-176;
    const top = origin[1]-553;
    const density = layout.dpr*layout.scale > 1.2 ? 1.5 : 1;
    const makeLayer = () => {
      const image = document.createElement('canvas');
      image.width = width*density;
      image.height = height*density;
      return image.getContext('2d', {willReadFrequently:true});
    };
    const view = ctx;
    const capture = draw => {
      const layer = makeLayer();
      ctx = layer;
      try {
        layer.setTransform(density,0,0,density,-left*density,-top*density);
        layer.imageSmoothingQuality = 'medium';
        const palm = draw();
        return {image:layer.canvas,palm};
      } finally {
        ctx = view;
      }
    };
    // Only the first pose depends on the exact moment the viewer takes
    // Lisa's hand. At turnTo her idle sway has settled and the walk hasn't begun.
    const paintings = ['leadPivotEarly','leadPivot','leadPivotShoulder','leadPivotLate'];
    const frames = [null];
    function prepareNext() {
      const name = paintings[frames.length-1];
      if (name) {
        frames.push(capture(()=>{
          const scale = layout.figureScale;
          shadow(origin[0]-15,origin[1]+14,91,19,.43,-.19);
          shoeContact(origin[0]+(446-505)*scale,origin[1],scale,0,true);
          shoeContact(origin[0]+(656-505)*scale,origin[1]-8*scale,scale,0,true);
          ctx.drawImage(art[name],origin[0]-505*scale,origin[1]-1504*scale,1024*scale,1536*scale);
        }));
      } else if (frames.length === paintings.length+1) {
        frames.push(capture(()=>createLeadRig(ctx,art,shoeContact,shadow)
          .draw(leadPose(turnTo,layout.figureScale,turnTo),turnTo)));
      }
    }
    function finishPreparation(idle) {
      while (frames.length < paintings.length+2) prepareNext();
      const time = idle+turnFrom;
      frames[0] = capture(()=>lisa(turnFrom,time,invitationPose(turnFrom,time)));
    }
    const marks = pivotRegistration(layout.figureScale).map(pair=>pair.map(([x,y])=>[x*density,y*density]));
    return {width,height,left,top,density,frames,marks,prepareNext,finishPreparation,
      layer:makeLayer(),composite:makeLayer()};
  }

  function drawTurn(elapsed, idle) {
    turn ??= prepareTurn();
    const {width,height,left,top,density,frames,marks,layer,composite} = turn;
    if (!frames[0]) turn.finishPreparation(idle);
    const rasterWidth = width*density;
    const rasterHeight = height*density;
    const progress = clamp((elapsed-turnFrom)/(turnTo-turnFrom));
    const amountAt = y => {
      // The eyes, nose and mouth share a single turn phase. The waist and
      // feet follow later, so a moving seam never runs across the face.
      const delay = .28*clamp((y/density-142)/395);
      // Ease into and out of the turn without rushing the middle poses.
      const t = clamp((progress-delay)/(1-delay));
      const ramp = .2;
      const edge = Math.min(t,1-t);
      const distance = edge < ramp ? edge*edge/(2*ramp) : edge-ramp/2;
      const phase = distance/(1-ramp);
      return (frames.length-1)*(t < .5 ? phase : 1-phase);
    };
    const target = marks.map(points=>pivotPoint(points,amountAt(points[2][1])));
    const headAngle = amountAt(0);
    const stops = Array.from({length:81},(_,i)=>{
      const row=i/80;
      const amount=amountAt(row*rasterHeight);
      const body=ease((row*height-135)/23);
      // The entire face shares the same timing. Cross over briefly after
      // the eye and mouth coordinates of the two paintings have aligned.
      // The fingertips and hair have different silhouettes in each view.
      // Keep the overlap brief while their joint positions move continuously.
      const handBand = ease((row*height-160)/28)*(1-ease((row*height-270)/42));
      const halfWidth = lerp(.115,.045,handBand);
      const edges = frames.slice(1).map((_,index)=>lerp(
        ease((headAngle-index-.45)/.10),ease((amount-index-.5+halfWidth)/(2*halfWidth)),body));
      const weights=frames.map((_,index)=>(edges[index-1]??1)-(edges[index]??0));
      return {row,weights};
    });
    composite.clearRect(0,0,rasterWidth,rasterHeight);
    composite.globalCompositeOperation = 'lighter';
    for (const [index,{image}] of frames.entries()) {
      const visible = ({weights})=>weights[index]>0;
      const firstRow = stops.findIndex(visible);
      if (firstRow<0) continue;
      const lastRow = stops.findLastIndex(visible);
      const rowHeight = rasterHeight/(stops.length-1);
      // Composite only the strip whose blend weights are non-zero.
      // Keep a guard pixel on each side of the interpolated gradient.
      const y = Math.max(0,Math.floor((firstRow-1)*rowHeight)-1);
      const bottom = Math.min(rasterHeight,Math.ceil((lastRow+1)*rowHeight)+1);
      const h = bottom-y;
      layer.clearRect(0,y,rasterWidth,h);
      paintPivotPose(layer,image,marks,target,index,{left:0,right:rasterWidth,
        top:(firstRow-1)*rowHeight,bottom:(lastRow+1)*rowHeight});
      const mask=layer.createLinearGradient(0,0,0,rasterHeight);
      for (const {row,weights} of stops) mask.addColorStop(row,`rgba(0,0,0,${weights[index]})`);
      layer.globalCompositeOperation = 'destination-in';
      layer.fillStyle = mask;
      layer.fillRect(0,y,rasterWidth,h);
      layer.globalCompositeOperation = 'source-over';
      composite.drawImage(layer.canvas,0,y,rasterWidth,h,0,y,rasterWidth,h);
    }
    const facePose=Math.round(headAngle);
    if (Math.abs(headAngle-facePose)>.45) {
      composite.globalCompositeOperation = 'source-over';
      paintPivotFace(composite,frames[facePose].image,marks,target,facePose);
    }
    ctx.drawImage(composite.canvas,left,top,width,height);
    return point(frames[0].palm,frames.at(-1).palm,ease(progress));
  }

  function headBounds(pose) {
    const xs = pose.headArea.map(([x])=>x);
    const ys = pose.headArea.map(([,y])=>y);
    return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
  }

  function mobileCamera(elapsed, pose) {
    const head = headBounds(pose);
    const left = Math.min(head.left,pose.base[0]-230*pose.scale,
      ...pose.feet.map(({contact})=>contact[0]-105*pose.scale));
    const right = Math.max(head.right,pose.base[0]+210*pose.scale,
      ...pose.feet.map(({contact})=>contact[0]+105*pose.scale));
    const bottom = Math.max(...pose.feet.map(({contact,lift})=>contact[1]-lift))+34*pose.scale;
    const follow = ease(leadProgress(elapsed));
    const push = ease((elapsed-turnTo)/(closeAt-turnTo));
    const scale = Math.min(layout.scale*(1+.44*push),layout.width*.93/(right-left),
      layout.height*.9/(bottom-head.top));
    const position = [lerp(layout.view[0]+(pose.base[0]-origin[0])*.57,pose.base[0]+15,follow),
      lerp(layout.view[1],(head.top+bottom)/2,follow)];
    const walk = projectCamera(keepInFrame(position,scale,{left,right,top:head.top,bottom},.03),scale);
    // Short landscape viewports can also change scale at the handover.
    if (elapsed < turnTo+.25) {
      const start = projectCamera(layout.view,layout.scale);
      const blend = ease((elapsed-turnTo)/.25);
      return {x:lerp(start.x,walk.x,blend), y:lerp(start.y,walk.y,blend), scale:lerp(start.scale,walk.scale,blend)};
    }
    if (elapsed <= thresholdAt) return walk;

    // Keep the last footfall visible, then move towards the smile. Blending
    // screen transforms keeps the head inside both framing limits throughout.
    const close = ease((elapsed-thresholdAt)/(closeAt-thresholdAt));
    const zoom = Math.max(scale,Math.min(
      scale*2.08,
      layout.width*.88/(head.right-head.left),
      layout.height*.36/(head.bottom-head.top),
    ));
    const center = [lerp(head.left,head.right,.62),pose.face[1]+layout.height*.12/zoom];
    const smile = projectCamera(keepInFrame(center,zoom,head),zoom);
    return {
      x: lerp(walk.x,smile.x,close),
      y: lerp(walk.y,smile.y,close),
      scale: lerp(walk.scale,smile.scale,close),
    };
  }

  function keepInFrame([x,y], scale, bounds, padding = .045) {
    const halfWidth = layout.width / (2 * scale);
    const halfHeight = layout.height / (2 * scale);
    const pad = Math.min(layout.width,layout.height) * padding / scale;
    return [Math.max(bounds.right - halfWidth + pad, Math.min(bounds.left + halfWidth - pad, x)),
      Math.max(bounds.bottom - halfHeight + pad, Math.min(bounds.top + halfHeight - pad, y))];
  }

  function projectCamera([x,y], scale) {
    const halfWidth = layout.width / (2 * scale);
    const halfHeight = layout.height / (2 * scale);
    const centerX = Math.max(halfWidth, Math.min(1672 - halfWidth, x));
    const centerY = Math.max(halfHeight, Math.min(941 - halfHeight, y));
    return { x: layout.width / 2 - centerX * scale, y: layout.height / 2 - centerY * scale, scale };
  }

  function cameraAt(elapsed, currentPose) {
    if (!currentPose) return projectCamera(layout.view,layout.scale);
    // Frame the last landing, letting Lisa nod inside the shot without
    // making the lens zoom back out in response to the moving hairline.
    const pose = elapsed > thresholdAt ? layout.landing : currentPose;
    if (portrait.matches || shortTouch.matches) return mobileCamera(elapsed,pose);

    const t = leadProgress(elapsed);
    const approach = ease(t);
    const follow = ease((t - .43) / .57);
    const [x,y] = pose.base;
    const target = point([doorway[0],doorway[1]+28],[x+13,y-805*pose.scale],follow);
    const position = point(layout.view,target,approach);
    position[1] += 10 * Math.sin(Math.PI * t) ** 2;
    const walkScale = layout.scale * (1 + .31 * approach + .37 * follow);
    const close = ease((elapsed - closeStart) / (closeAt - closeStart));
    const bounds = headBounds(pose);

    let scale = walkScale;
    if (close > 0) {
      // Keep space for the shoulders and the arch as the crossing light
      // carries through to the library. Limit the push on every aspect ratio.
      const portraitScale = Math.min(
        walkScale * 1.78,
        layout.width * .59 / (bounds.right - bounds.left),
        layout.height * .32 / (bounds.bottom - bounds.top),
      );
      const face = pose.face;
      const headX = (bounds.left + bounds.right) / 2;
      // Interpolate the smile's screen position separately from focal
      // length, so it doesn't arc up the frame as the camera approaches.
      const before = [(face[0]-position[0])*walkScale,(face[1]-position[1])*walkScale];
      const after = [(face[0]-headX)*.75*portraitScale,-layout.height*.04];
      const screenFace = point(before,after,close);
      scale = walkScale * (portraitScale / walkScale) ** close;
      position[0] = face[0] - screenFace[0] / scale;
      position[1] = face[1] - screenFace[1] / scale;
    }
    return projectCamera(bounds ? keepInFrame(position, scale, bounds) : position, scale);
  }

  function amberLight(x,y,radius,opacity) {
    const glow = ctx.createRadialGradient(x,y,0,x,y,radius);
    glow.addColorStop(0,'rgba(255,214,138,' + opacity + ')');
    glow.addColorStop(.44,'rgba(255,174,87,' + opacity * .37 + ')');
    glow.addColorStop(1,'rgba(255,174,87,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }

  function stepLight(elapsed, landing, [x,y]) {
    const age = (elapsed - landing) / .67;
    if (age < 0 || age >= 1) return;
    const spread = ease(age);
    const alpha = (1 - age) ** 1.6;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1,.39);
    amberLight(0,0,lerp(13,46,spread),.5*alpha);
    ctx.strokeStyle = 'rgba(255,224,158,' + .66 * alpha + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0,0,lerp(7,39,spread),lerp(5,30,spread),0,0,2*Math.PI);
    ctx.stroke();
    ctx.restore();

    for (let i=0;i<10;i++) {
      const dx = ((i*31)%73)-36;
      const lift = 8 + (i%5)*6;
      ctx.fillStyle = 'rgba(255,235,179,' + alpha * (.46 + (i%3)*.15) + ')';
      ctx.beginPath();
      ctx.arc(x+dx*spread,y-lift*spread,1+(i%3)*.3,0,2*Math.PI);
      ctx.fill();
    }
  }

  function entranceLight(elapsed, pose) {
    const entrance = ease(elapsed/.52);
    const walk = leadProgress(elapsed);
    const close = ease((elapsed-closeStart)/(closeAt-closeStart));
    const dissolve = ease((elapsed-dissolveAt)/(finish-dissolveAt));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    amberLight(doorway[0],doorway[1]+49,244,
      entrance*(.12 + .13*walk) + .23*dissolve);
    for (const step of leadSteps) stepLight(elapsed,leadEnd-leadSteps.at(-1).end+step.end,step.point);

    // The close-up halo is behind the painted head and eyes.
    if (pose && close > 0) {
      const [x,y] = pose.face;
      amberLight(x+37,y-13,112,.39*close);
    }

    for (let i=0;i<22;i++) {
      const time = (elapsed * (.33 + (i%4)*.055) + i*.383) % 1;
      const x = doorway[0] + ((i*89)%277 - 138) + Math.sin(time*6.28+i)*13;
      const y = 735 - time * (253 + (i%5)*32);
      const flicker = Math.sin(Math.PI*time)**2;
      const opacity = entrance * flicker * (.24 + .37*walk);
      ctx.fillStyle = 'rgba(255,226,161,' + opacity + ')';
      ctx.beginPath();
      ctx.arc(x,y,.9+(i%5)*.37,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }

  function depthCamera(cam, response) {
    const {width,height} = layout;
    const scale = lerp(layout.scale,cam.scale,response);
    const target = [(width/2-cam.x)/cam.scale,(height/2-cam.y)/cam.scale];
    const [x,y] = point(layout.view,target,response);
    const halfWidth = width/(2*scale);
    const halfHeight = height/(2*scale);
    const centerX = Math.max(halfWidth,Math.min(1672-halfWidth,x));
    const centerY = Math.max(halfHeight,Math.min(941-halfHeight,y));
    return {x:width/2-centerX*scale,y:height/2-centerY*scale,scale};
  }

  function useCamera(camera) {
    ctx.translate(camera.x,camera.y);
    ctx.scale(camera.scale,camera.scale);
  }

  function depthLayer(name,camera) {
    ctx.save();
    useCamera(camera);
    ctx.drawImage(art[name],...info[name]);
    ctx.restore();
  }

  function depthScene(cam, elapsed, idle) {
    const hall = depthCamera(cam,.73);
    const lantern = depthCamera(cam,.89);
    depthLayer('gardenBase',depthCamera(cam,.55));

    ctx.save();
    useCamera(cam);
    ctx.clip(portalWindow);
    ctx.setTransform(layout.dpr,0,0,layout.dpr,0,0);
    depthLayer('libraryDepth',hall);
    // Hang the lantern from the hall's ceiling, then project its closer
    // body separately. The attachment stays fixed while the lamp swings.
    ctx.translate(hall.x+lampHook[0]*hall.scale,hall.y+lampHook[1]*hall.scale);
    ctx.scale(lantern.scale,lantern.scale);
    const swing = .013 * Math.sin((idle+elapsed)*1.7) * ease((idle+elapsed)/.8);
    ctx.rotate(swing);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    amberLight(0,101,98,.13 + .055*ease(elapsed/thresholdAt));
    ctx.restore();
    ctx.drawImage(art.lantern,info.lantern[0]-lampHook[0],info.lantern[1]-lampHook[1]);
    ctx.restore();

    // The gate and its contact paving share Lisa's plane. The stone surface
    // stays still under each planted foot as the space behind it drifts.
    depthLayer('gateStone',cam);
  }

  function render(elapsed, idle) {
    if (!layout || !ready) return;
    const pose = elapsed >= turnTo ? leadPose(elapsed,layout.figureScale,idle+elapsed) : null;
    const cam = cameraAt(elapsed,pose);
    ctx.setTransform(layout.dpr,0,0,layout.dpr,0,0);
    ctx.fillStyle = '#18152d';
    ctx.fillRect(0,0,layout.width,layout.height);
    depthScene(cam,elapsed,idle);
    useCamera(cam);
    for (const [i,mote] of motes.entries()) {
      const [x,y,r] = mote;
      const t = idle + elapsed;
      const strength = .11 + .38 * (.5 + .5 * Math.sin(i * 2 + t * (1 + i % 4 / 3)));
      ctx.fillStyle = 'rgba(255,217,132,' + strength + ')';
      ctx.beginPath();
      ctx.arc(x + Math.sin(t * .43 + i) * 12, y + Math.cos(t * .45 + i) * 8, r, 0, 2 * Math.PI);
      ctx.fill();
    }
    if (elapsed > 0) entranceLight(elapsed,pose);

    const palmAt = pose ? drawLead(pose,elapsed)
      : elapsed >= turnFrom ? drawTurn(elapsed,idle)
      : lisa(elapsed,idle+elapsed,invitationPose(elapsed,idle+elapsed));
    if (elapsed > 0 && state === 'crossing') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      amberLight(...palmAt,16,.35 * ease(elapsed / .08) * (1 - ease((elapsed - .08) / .26)));
      ctx.restore();
    }
    if (state === 'waiting') {
      hand.style.setProperty('--hand-x', (cam.x + palmAt[0] * cam.scale) + 'px');
      hand.style.setProperty('--hand-y', (cam.y + palmAt[1] * cam.scale) + 'px');
    }
  }

  function resize() {
    const { width, height } = scene.getBoundingClientRect();
    if (!width || !height) return;
    const scale = Math.max(width / 1672,height / 868);
    // The figure's standing axis is the camera's center on every viewport.
    // Very wide windows crop more sky and foreground, so keep both her head
    // and planted heels inside the shorter visible world.
    const halfHeight = height / (2 * scale);
    // On narrow screens, the foreground continues behind the controls.
    const viewY = portrait.matches ? 941 - halfHeight : Math.max(507, origin[1] - halfHeight + 24);
    const figureScale = Math.min(standingScale, (2 * halfHeight - 58) / frontFoot[1]);
    // Bound the backing buffer when the full-height portrait scene is painted
    // every frame on a high-density screen.
    const maxDpr = portrait.matches ? Math.max(1, Math.sqrt(740_000 / (width * height))) : 2;
    const dpr = Math.min(devicePixelRatio, 2, maxDpr);
    layout = { width,height,scale,figureScale,view:[origin[0],viewY],dpr,
      landing:leadPose(thresholdAt,figureScale,thresholdAt) };
    turn = undefined;
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    if (state !== 'stopped') {
      const idle = ((state === 'crossing' ? crossingSince : performance.now())-waitingSince)/1000;
      render(lastElapsed,motion.matches ? 1.25 : idle);
    }
  }


  function animate(now) {
    frame = 0;
    if (state === 'crossing') {
      lastElapsed = (now - crossingSince) / 1000;
      if (motion.matches || lastElapsed >= finish) {
        welcome.style.setProperty('--cross', '1');
        complete?.();
        return;
      }
      welcome.style.setProperty('--cross', ease((lastElapsed - dissolveAt) / (finish - dissolveAt)));
      render(lastElapsed, (crossingSince - waitingSince) / 1000);
    } else if (state === 'waiting') {
      render(0, (now - waitingSince) / 1000);
    }
    // Spread work across idle frames and the initial reach for early clicks.
    if (crossingReady && layout && lastElapsed < turnFrom && !motion.matches) {
      turn ??= prepareTurn();
      turn.prepareNext();
    }
    if (lastElapsed >= turnTo) turn = undefined;
    if (state !== 'stopped' && !motion.matches) frame = requestAnimationFrame(animate);
  }

  function startRendering() {
    resize();
    if (!motion.matches && !frame) frame = requestAnimationFrame(animate);
  }

  async function loadImage(name) {
    if (art[name]) return;
    const image = new Image();
    image.src = `https://tobirift-assets.m-y-m-t.workers.dev/assets/images/welcome/portal/${name}.webp`;
    await image.decode();
    art[name] = image;
  }

  function loadCrossing() {
    if (motion.matches || !ctx) return;
    loadingCrossing ??= Promise.all(crossingArt.map(loadImage)).then(() => {
      crossingReady = true;
    }).catch(() => {
      // Keep the invitation interactive and retry missing art on the next visit.
      loadingCrossing = undefined;
    });
  }

  function play() {
    stop();
    state = 'waiting';
    waitingSince = performance.now();
    if (!ctx) return;
    if (ready) startRendering();
    loading ??= Promise.all(idleArt.map(loadImage)).then(() => {
      prepareKnees();
      ready = true;
      scene.classList.add('has-art');
      hand.hidden = false;
      new ResizeObserver(resize).observe(scene);
      if (state === 'waiting') startRendering();
    }).catch(() => {
      // The static poster and the entrance button are usable without canvas art.
      loading = undefined;
    });
    loadCrossing();
  }

  function open() {

    state = 'crossing';
    crossingSince = performance.now();
    welcome.classList.add('crossing');
    status.textContent = 'Đang cùng Lisa bước qua cổng';
    if (!frame) frame = requestAnimationFrame(animate);
    return new Promise(resolve => { complete = resolve; });
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    state = 'stopped';
    turn = undefined;
    lastElapsed = 0;
    welcome.classList.remove('crossing');
    welcome.style.removeProperty('--cross');
    status.textContent = '';
    complete?.();
    complete = undefined;
  }

  motion.addEventListener('change', () => {
    if (state === 'waiting') loadCrossing();
    if (state === 'crossing' && motion.matches) complete?.();
    else if (state === 'waiting' && ready) {
      cancelAnimationFrame(frame);
      frame = 0;
      startRendering();
    }
  });

  return { play, prepare: () => ready && crossingReady && !motion.matches, open, stop };
}
