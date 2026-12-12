import { paintTurnPose, turnRegistration } from './portal-turn.js?v=afbf775e2816';

export function createPortalScene(welcome) {
  const scene = welcome.querySelector('.portal-scene');
  const canvas = scene.querySelector('canvas');
  let ctx = canvas.getContext('2d');
  const hand = scene.querySelector('.hand-target');
  const status = welcome.querySelector('#portal-status');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-width: 980px) and (orientation: portrait)');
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
    pivot: [258, 0],
    inviteSmile: [420, 124],
    walkSmile: [484, 118],
    walkHair: [243, 0],
    turnBody: [274, 0],
    rearThigh: [304, 742],
    rearCalf: [171, 1001],
    rearShoe: [147, 1343],
    leadThigh: [466, 741],
    leadCalf: [584, 997],
    leadShoe: [691, 1357],
  };
  const art = {};
  let loading;
  const clamp = value => Math.max(0, Math.min(1, value));
  const lerp = (a, b, w) => a + (b - a) * w;
  const ease = x => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const point = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const origin = [836, 822];
  const gate = [1025, 746];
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
  const pivotFloor = [510, 1511];
  const walkFloor = [515, 1510];
  const walkHip = [520, 772];
  const turnStart = .43;
  const begin = 1.24;
  const firstStep = .72;
  const slowStep = 1.16;
  const walkTime = firstStep + slowStep;
  const thresholdAt = begin + walkTime;
  const closeStart = thresholdAt - .43;
  const closeAt = thresholdAt + 1.37;
  const dissolveAt = closeAt + .26;
  const finish = dissolveAt + .52;
  const walkHead = [[219,-17],[652,278]];
  const faceCenter = [545,155];
  const standingScale = .345;
  const legs = {
    far: { parts: ['rearThigh','rearCalf','rearShoe'], hip: [438,768], knee: [355,1031], ankle: [216,1374], sole: [227,1491], planted: [476,1510], lane: -8, landing: .55 },
    near: { parts: ['leadThigh','leadCalf','leadShoe'], hip: [568,766], knee: [642,1034], ankle: [738,1390], sole: [787,1505], planted: [605,1495], lane: 7, landing: .99 },
  };
  const idleHip = [508,752];
  const idleNeck = [494,251];
  const idleHairRoot = [552,81];
  const walkHairRoot = [442,83];
  const idleLegs = [
    {parts:['idleLeftThigh','idleLeftCalf','idleLeftShoe'],hip:[425,760],knee:[402,1005],
      ankle:[376,1349],sole:[406,1514]},
    {parts:['idleRightThigh','idleRightCalf','idleRightShoe'],hip:[580,766],knee:[552,1012],
      ankle:[575,1349],sole:[618,1514]},
  ];
  let layout;
  let ready = false;
  let frame = 0;
  let state = 'stopped';
  let complete;
  let waitingSince = 0;
  let crossingSince = 0;
  let lastElapsed = 0;
  let turnLayers;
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

  function worldFoot(progress, lane) {
    const p = point(origin, gate, progress);
    return [p[0] + lane * .5, p[1] + lane];
  }

  function stepClock(elapsed) {
    const walk = Math.max(0, elapsed - begin);
    if (walk <= firstStep) return walk / firstStep;
    const t = clamp((walk - firstStep) / slowStep);
    // Match the incoming velocity, then let the threshold step linger.
    return 1 + t + (slowStep / firstStep - 1) * t * (1 - t) ** 2;
  }

  function stride(elapsed, foot) {
    const index = foot === legs.far ? 0 : 1;
    const fraction = clamp(stepClock(elapsed) - index);
    const scale = layout.figureScale * .986;
    const start = [origin[0] + 13 + (foot.planted[0] - pivotFloor[0])*scale,
      origin[1] + (foot.planted[1] - pivotFloor[1])*scale];
    const lift = Math.sin(Math.PI * fraction);
    return {
      contact: point(start, worldFoot(foot.landing, foot.lane), ease(fraction)),
      height: fraction === 1 ? 0 : 16 * lift ** 1.6,
      tilt: .24 * Math.sin(2 * Math.PI * fraction) * lift,
    };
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

  function standingLeg(foot, hipAt, tilt) {
    // At rest her legs are close to full extension. Follow the original
    // knee line with a small weight shift, rather than choosing a deep bend.
    const kneeAt = [
      foot.knee[0] + .42 * (hipAt[0] - foot.hip[0]),
      foot.knee[1] + .38 * (hipAt[1] - foot.hip[1]),
    ];
    paintLeg(foot,hipAt,kneeAt,rotate(foot.ankle,foot.sole,tilt),foot.sole,tilt);
  }

  function leg(foot, hipAt, soleAt, tilt) {
    const ankleOffset = rotate(foot.ankle, foot.sole, tilt);
    const ankleAt = [soleAt[0] + ankleOffset[0] - foot.sole[0], soleAt[1] + ankleOffset[1] - foot.sole[1]];
    const upper = distance(foot.hip, foot.knee);
    const lower = distance(foot.knee, foot.ankle);
    const length = distance(hipAt, ankleAt);
    const dx = (ankleAt[0] - hipAt[0]) / length;
    const dy = (ankleAt[1] - hipAt[1]) / length;
    const along = Math.min(length, upper, (upper ** 2 - lower ** 2 + length ** 2) / (2 * length));
    const outward = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
    const knee = [hipAt[0] + dx * along + dy * outward, hipAt[1] + dy * along - dx * outward];
    paintLeg(foot,hipAt,knee,ankleAt,soleAt,tilt);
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

  function standingContacts(points, pivot, at, scale, angle = 0) {
    for (const [x,y,tip] of points) {
      const [px,py] = rotate([x,y],pivot,angle);
      shoeContact(at[0]+(px-pivot[0])*scale,at[1]+(py-pivot[1])*scale,scale,0,tip);
    }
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

  function invite(wait, elapsed) {
    const reach = ease((wait - .14) / .72);
    const beat = wait * 1.49;
    const respond = ease(elapsed / .10) * (1 - ease((elapsed - .10) / .20));
    const pose = ease((elapsed - .12) / (turnStart - .12));
    const hipTurn = ease((elapsed - .24) / (turnStart - .24));
    const life = 1 - pose;
    const weight = Math.sin(beat);
    const breath = Math.sin(beat*1.28+.3);
    const footAt = [origin[0] + 6 * pose, origin[1]];
    const scale = layout.figureScale * (1 - .025 * pose);
    const hips = [idleHip[0] + life*(15*weight + 4*Math.sin(beat*.62)) + 22*hipTurn,
      idleHip[1] + 4 + life*4*(.5+.5*breath) + 8*hipTurn];
    const lean = life*(-.024*weight + .008*breath) + .065*pose;
    const torsoPoint = source => {
      const [x,y] = rotate(source,idleHip,lean);
      return [x+hips[0]-idleHip[0],y+hips[1]-idleHip[1]];
    };
    const neck = torsoPoint(idleNeck);
    const headTurn = lean + life*.033*Math.sin(beat*.87-.3) + .045*respond;
    const hair = rotate(idleHairRoot,idleNeck,headTurn);
    const hairAt = [hair[0]+neck[0]-idleNeck[0],hair[1]+neck[1]-idleNeck[1]];
    const tail = headTurn + life*(.045*Math.sin(beat-.8)+.02*Math.sin(beat*1.66));
    const armAt = torsoPoint(shoulder);
    const armTurn = lean + life*(.084*(1-reach) + .024*Math.sin(beat-.45)) - .57*pose + .07*respond;

    ctx.save();
    shadow(footAt[0] - 32, footAt[1] + 19, 100, 24, .49, -.19);
    standingContacts([[354,1490,false],[406,1514,true],[562,1488,false],[618,1514,true]],frontFoot,footAt,scale);
    ctx.translate(...footAt);
    ctx.scale(scale,scale);
    ctx.translate(-frontFoot[0],-frontFoot[1]);
    for (const [index,foot] of idleLegs.entries()) {
      const heel = life*.064*ease(Math.max(0,(index===0 ? weight : -weight)-.38)/.62);
      standingLeg(foot,torsoPoint(foot.hip),heel);
    }
    drawLayer('inviteHair',idleHairRoot,hairAt,tail);
    drawLayer('inviteBody',idleHip,hips,lean);
    const [handX,handY] = inviteArm(armAt,armTurn,respond,pose);
    drawLayer('inviteHead',idleNeck,neck,headTurn);
    const warmth = smile(wait % 7.8,.87,1.52)*life;
    if (warmth > 0) {
      ctx.globalAlpha *= warmth;
      drawLayer('inviteSmile',idleNeck,neck,headTurn);
    }
    ctx.restore();

    return [
      footAt[0]+(handX-frontFoot[0])*scale,
      footAt[1]+(handY-frontFoot[1])*scale,
    ];
  }

  function pivotPose() {
    const footing = [origin[0] + 13, origin[1]];
    const scale = layout.figureScale * .986;
    const angle = 0;
    shadow(footing[0] - 27, footing[1] + 16, 87, 22, .44, -.2);
    standingContacts([[397,1491,false],[476,1510,true],[527,1481,false],[605,1495,true]],pivotFloor,footing,scale,angle);
    ctx.save();
    ctx.translate(...footing);
    ctx.scale(scale,scale);
    drawLayer('pivot', pivotFloor, [0,0], angle);
    ctx.restore();
  }

  function captureTurn(idle) {
    const left = origin[0] - 160;
    const top = origin[1] - 570;
    const width = 340;
    const height = 620;
    const density = 1.5;
    function layer() {
      const image = document.createElement('canvas');
      image.width = width * density;
      image.height = height * density;
      return image.getContext('2d');
    }

    const view = ctx;
    const poses = [() => invite(idle + turnStart,turnStart), pivotPose,
      () => walker(begin,walkingPose(begin))].map(draw => {
      const pose = layer();
      pose.setTransform(density,0,0,density,-left*density,-top*density);
      ctx = pose;
      try {
        draw();
      } finally {
        ctx = view;
      }
      return pose.canvas;
    });
    return {poses, marks:turnRegistration(layout.figureScale), work:layer(), mix:layer(),
      left, top, width, height, density};
  }

  function turning(elapsed, idle) {
    turnLayers ??= captureTurn(idle);
    const {poses,marks,work,mix,left,top,width,height,density} = turnLayers;
    // The turn travels down Lisa's body. The heel landmarks settle before
    // begin, which is also the pose from which the walking rig lifts a foot.
    function weightsAt(y, time = elapsed) {
      const depth = ease((y-220)/650);
      const pivot = ease((time-.43-.35*depth)/.21);
      const walk = ease((time-.76-.26*depth)/.19);
      return [1-pivot,pivot*(1-walk),pivot*walk];
    }
    const target = marks.map(points => {
      const [x,y] = points[0];
      // Let the foot that bears the weight finish the pivot first. A slight
      // delay at the other shoe leaves it free to start the first stride.
      const ankle = ease((y-660)/175);
      const delay = lerp(.03,-.02,ease((x-220)/50))*ankle;
      const weights = weightsAt(y,elapsed-delay);
      return points.reduce(([x,y],[px,py],i)=>[x+px*weights[i],y+py*weights[i]],[0,0]);
    });
    const samples = Array.from({length:17},(_,i)=>weightsAt(i*height*density/16));

    mix.clearRect(0,0,width*density,height*density);
    mix.globalCompositeOperation = 'lighter';
    for (const [index, pose] of poses.entries()) {
      if (samples.every(weights=>weights[index] === 0)) continue;
      work.clearRect(0,0,width*density,height*density);
      paintTurnPose(work,pose,marks,target,index);
      const mask = work.createLinearGradient(0,0,0,height*density);
      for (const [i,weights] of samples.entries()) {
        mask.addColorStop(i/16,`rgba(0,0,0,${weights[index]})`);
      }
      work.globalCompositeOperation = 'destination-in';
      work.fillStyle = mask;
      work.fillRect(0,0,width*density,height*density);
      work.globalCompositeOperation = 'source-over';
      mix.drawImage(work.canvas,0,0);
    }
    ctx.drawImage(mix.canvas,left,top,width,height);
  }

  function walkingPose(elapsed) {
    const clock = stepClock(elapsed) / 2;
    const amount = travelAt(clock);
    const base = worldFoot(amount,0);
    const start = 1 - ease(clock / .24);
    base[0] += 13 * start;
    const scale = layout.figureScale * (1 - .014 * start - .13 * amount);
    const gait = clock * Math.PI * 4;
    const movement = ease(clock / .065) * (1 - ease((clock - .93) / .07));
    const settle = ease((elapsed - thresholdAt) / .24) * (1 - ease((elapsed - thresholdAt - .24) / .42));
    const hip = [walkHip[0] + Math.sin(gait) * 10 * movement,
      walkHip[1] - 17 + Math.cos(gait) * 12 * movement + settle * 5];
    const lean = -.027 + Math.sin(gait / 2) * .051 * movement + settle * .012;
    return {amount,base,scale,hip,lean};
  }

  function bodyPoint(pose, source) {
    const [x,y] = rotate(source,walkHip,pose.lean);
    return [
      pose.base[0] + (x + pose.hip[0] - walkHip[0] - walkFloor[0]) * pose.scale,
      pose.base[1] + (y + pose.hip[1] - walkHip[1] - walkFloor[1]) * pose.scale,
    ];
  }

  function headBounds(pose) {
    const [[left,top],[right,bottom]] = walkHead;
    const corners = [[left,top],[right,top],[left,bottom],[right,bottom]].map(source=>bodyPoint(pose,source));
    const xs = corners.map(([x])=>x);
    const ys = corners.map(([,y])=>y);
    return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
  }

  function walker(elapsed, pose) {
    const {amount,base,scale,hip,lean} = pose;
    const far = stride(elapsed, legs.far);
    const near = stride(elapsed, legs.near);
    ctx.save();
    shadow(base[0] - 24, base[1] + 14, 89 * (1 - .34 * amount), 20, .41, -.2);
    for (const [foot,snap] of [[legs.far,far],[legs.near,near]]) {
      const [x,y] = snap.contact;
      shoeContact(x - (foot === legs.far ? 49 : 58) * scale, y, scale, snap.height);
      shoeContact(x + 34 * scale, y, scale, snap.height,true);
    }
    ctx.translate(...base);
    ctx.scale(scale,scale);
    ctx.translate(-walkFloor[0],-walkFloor[1]);
    for (const [foot, snap] of [[legs.far,far],[legs.near,near]]) {
      const [x,y] = snap.contact;
      const rel = rotate(foot.hip,walkHip,lean);
      const hipAt = [hip[0] + rel[0] - walkHip[0], hip[1] + rel[1] - walkHip[1]];
      const soleAt = [walkFloor[0] + (x - base[0]) / scale, walkFloor[1] + (y - base[1] - snap.height) / scale];
      leg(foot,hipAt,soleAt,snap.tilt);
    }
    const [hairX,hairY] = rotate(walkHairRoot,walkHip,lean);
    const tailBeat = Math.sin(stepClock(elapsed)*Math.PI-.45);
    const tailSettle = Math.sin((elapsed-thresholdAt)*8) * (1 - ease((elapsed-thresholdAt)/.7));
    const tail = elapsed <= thresholdAt ? .047*tailBeat : .024*tailSettle;
    drawLayer('walkHair',walkHairRoot,[hairX+hip[0]-walkHip[0],hairY+hip[1]-walkHip[1]],lean+tail);
    drawLayer('turnBody',walkHip,hip,lean);
    const warmth = smile(elapsed, closeStart - .19, finish);
    if (warmth > 0) {
      ctx.globalAlpha = warmth;
      drawLayer('walkSmile',walkHip,hip,lean);
    }
    ctx.restore();
  }

  function travelAt(t) {
    return t < .12 ? t * ease(t / .12) : t;
  }

  function mobileCamera(elapsed, pose) {
    if (elapsed < begin) return projectCamera(layout.view, layout.scale);

    const head = headBounds(pose);
    const feet = [stride(elapsed, legs.far), stride(elapsed, legs.near)];
    const shoeSide = 125 * pose.scale;
    const left = Math.min(head.left, ...feet.map(({contact}) => contact[0] - shoeSide));
    const right = Math.max(head.right, bodyPoint(pose,[710,790])[0],
      ...feet.map(({contact}) => contact[0] + shoeSide));
    const bottom = Math.max(...feet.map(({contact,height}) => contact[1] - height)) + 42 * pose.scale;
    const push = ease((elapsed - begin) / (closeAt - begin));
    const scale = Math.min(layout.scale * (1 + .34 * push),
      layout.width * .92 / (right - left), layout.height * .9 / (bottom - head.top));
    const follow = ease(stepClock(elapsed) / 2);
    const position = [lerp(layout.view[0], pose.base[0], follow),
      lerp(layout.view[1], (head.top + bottom) / 2, follow)];

    return projectCamera(keepInFrame(position, scale, {left, right, top: head.top, bottom}, .035), scale);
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

  function cameraAt(elapsed, pose) {
    if (portrait.matches || shortTouch.matches) return mobileCamera(elapsed, pose);

    const t = stepClock(elapsed) / 2;
    const approach = ease(t);
    const follow = ease((t - .43) / .57);
    const [x,y] = pose.base;
    const target = point([doorway[0],doorway[1]+28],[x+13,y-805*pose.scale],follow);
    const position = point(layout.view,target,approach);
    position[1] += 10 * Math.sin(Math.PI * t) ** 2;
    const walkScale = layout.scale * (1 + .31 * approach + .37 * follow);
    const close = ease((elapsed - closeStart) / (closeAt - closeStart));
    const bounds = elapsed >= begin ? headBounds(pose) : null;

    let scale = walkScale;
    if (close > 0) {
      // Keep space for the shoulders and the arch as the crossing light
      // carries through to the library. Limit the push on every aspect ratio.
      const portraitScale = Math.min(
        walkScale * 1.78,
        layout.width * .59 / (bounds.right - bounds.left),
        layout.height * .32 / (bounds.bottom - bounds.top),
      );
      const face = bodyPoint(pose,faceCenter);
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

  function stepLight(elapsed, landing, foot) {
    const age = (elapsed - landing) / .67;
    if (age < 0 || age >= 1) return;
    const [x,y] = stride(landing + .001,foot).contact;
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
    const walk = stepClock(elapsed)/2;
    const close = ease((elapsed-closeStart)/(closeAt-closeStart));
    const dissolve = ease((elapsed-dissolveAt)/(finish-dissolveAt));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    amberLight(doorway[0],doorway[1]+49,244,
      entrance*(.12 + .13*walk) + .23*dissolve);
    stepLight(elapsed,begin+firstStep,legs.far);
    stepLight(elapsed,thresholdAt,legs.near);

    // The close-up halo is behind the painted head and eyes.
    if (close > 0) {
      const [x,y] = bodyPoint(pose,faceCenter);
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
    const pose = walkingPose(elapsed);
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

    let foot;
    if (elapsed < turnStart) foot = invite(idle + elapsed,elapsed);
    else if (elapsed < begin) turning(elapsed,idle);
    else walker(elapsed,pose);
    if (foot && elapsed > 0 && state === 'crossing') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      amberLight(...foot,16,.35 * ease(elapsed / .08) * (1 - ease((elapsed - .08) / .26)));
      ctx.restore();
    }
    if (foot && state === 'waiting') {
      hand.style.setProperty('--hand-x', (cam.x + foot[0] * cam.scale) + 'px');
      hand.style.setProperty('--hand-y', (cam.y + foot[1] * cam.scale) + 'px');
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
    layout = { width,height,scale,figureScale,view:[origin[0],viewY],dpr };
    turnLayers = undefined;
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    if (state !== 'stopped') render(lastElapsed, motion.matches ? 1.25 : 1);
  }


  function animate(now) {
    frame = 0;
    if (state === 'crossing') {
      lastElapsed = (now - crossingSince) / 1000;
      if (lastElapsed >= finish) {
        welcome.style.setProperty('--cross', '1');
        complete?.();
        return;
      }
      welcome.style.setProperty('--cross', ease((lastElapsed - dissolveAt) / (finish - dissolveAt)));
      render(lastElapsed, (crossingSince - waitingSince) / 1000);
    } else if (state === 'waiting') {
      render(0, (now - waitingSince) / 1000);
    }
    if (state !== 'stopped' && !motion.matches) frame = requestAnimationFrame(animate);
  }

  function startRendering() {
    resize();
    if (!motion.matches && !frame) frame = requestAnimationFrame(animate);
  }

  function play() {
    stop();
    state = 'waiting';
    waitingSince = performance.now();
    if (!ctx) return;
    if (ready) return startRendering();
    loading ??= Promise.all(Object.keys(info).map(name => {
      const image = new Image();
      art[name] = image;
      image.src = `/assets/images/welcome/portal/${name}.webp`;
      return image.decode();
    })).then(() => {
      ready = true;
      scene.classList.add('has-art');
      hand.hidden = false;
      new ResizeObserver(resize).observe(scene);
      if (state === 'waiting') startRendering();
    }).catch(() => {
      // The static poster and the entrance button are usable without canvas art.
    });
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
    lastElapsed = 0;
    turnLayers = undefined;
    welcome.classList.remove('crossing');
    welcome.style.removeProperty('--cross');
    status.textContent = '';
    complete?.();
    complete = undefined;
  }

  motion.addEventListener('change', () => {
    if (state === 'crossing' && motion.matches) complete?.();
    else if (state === 'waiting' && ready) {
      cancelAnimationFrame(frame);
      frame = 0;
      startRendering();
    }
  });

  return { play, prepare: () => ready && !motion.matches, open, stop };
}
