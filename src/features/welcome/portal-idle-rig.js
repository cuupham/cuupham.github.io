export const clamp = value => Math.max(0, Math.min(1, value));
export const lerp = (a, b, w) => a + (b - a) * w;
export const ease = x => { const t = clamp(x); return t * t * (3 - 2 * t); };
export const point = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const bearing = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
export const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function rotate([x, y], [cx, cy], a) {
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
}

export function smile(t, start, open) {
  return ease((t - start) / .17) * (1 - ease((t - open) / .24));
}

export function jointPoint(source, pivot, at, angle) {
  const [x, y] = rotate(source, pivot, angle);
  return [x + at[0] - pivot[0], y + at[1] - pivot[1]];
}

export function projectedJoint(source, pivot, at, roll, yaw) {
  const x = source[0] - pivot[0];
  return jointPoint([pivot[0] + x * Math.cos(yaw), source[1] - .07 * x * Math.sin(yaw)], pivot, at, roll);
}

export const FRONT_FOOT = [508, 1515];
export const STANDING_SCALE = .345;

export function createIdleRig({ art, info, origin, motion, turnFrom }) {
  const palm = [264, 484];
  const shoulder = [377, 301];
  const elbow = [350, 395];
  const wrist = [308, 465];
  const armClips = {
    upper: [[200, 247], [435, 247], [435, 471], [200, 308]],
    forearm: [[200, 282], [441, 449], [441, 556], [200, 420]],
    hand: [[200, 393], [440, 548], [440, 570], [200, 570]],
  };
  const waist = [516, 552];
  const idleHip = [508, 752];
  const idleNeck = [494, 251];
  const idleHairRoot = [552, 81];
  const feet = [
    {
      parts: ['idleLeftThigh', 'idleLeftCalf', 'idleLeftShoe'],
      hip: [425, 760], knee: [402, 1005], ankle: [376, 1349], sole: [406, 1514],
    },
    {
      parts: ['idleRightThigh', 'idleRightCalf', 'idleRightShoe'],
      hip: [580, 766], knee: [552, 1012], ankle: [575, 1349], sole: [618, 1514],
    },
  ];
  const farShoulder = [630, 430];
  const farElbow = [655, 605];
  const farWrist = [699, 753];
  const farArm = new Path2D();
  // Follow the arm on the far side of the top and cargo shorts. The edge
  // is covered by the torso so the shoulder can rotate behind it.
  farArm.moveTo(639, 419);
  for (const [x, y] of [
    [666, 415], [742, 817], [737, 850], [672, 850], [683, 790],
    [683, 742], [675, 700], [657, 656], [638, 617], [620, 578],
    [604, 537], [601, 504], [609, 468],
  ]) {
    farArm.lineTo(x, y);
  }
  farArm.closePath();
  const bodyMask = new Path2D(farArm);
  bodyMask.rect(320, 220, 425, 635);
  const farUpper = new Path2D();
  farUpper.rect(580, 410, 180, 215);
  const farForearm = new Path2D();
  farForearm.rect(580, 595, 180, 180);
  const farHand = new Path2D();
  farHand.rect(600, 737, 160, 117);

  function drawLayer(ctx, name, pivot, at, angle = 0) {
    const [x, y] = info[name];
    ctx.save();
    ctx.translate(...at);
    ctx.rotate(angle);
    ctx.drawImage(art[name], x - pivot[0], y - pivot[1]);
    ctx.restore();
  }

  function bone(ctx, name, from, to, at, end) {
    const [x, y] = info[name];
    ctx.save();
    ctx.translate(...at);
    ctx.rotate(bearing(at, end));
    ctx.scale(distance(at, end) / distance(from, to), 1);
    ctx.rotate(-bearing(from, to));
    ctx.drawImage(art[name], x - from[0], y - from[1]);
    ctx.restore();
  }

  function paintLeg(ctx, foot, hipAt, kneeAt, ankleAt, soleAt, tilt) {
    bone(ctx, foot.parts[1], foot.ankle, foot.knee, ankleAt, kneeAt);
    bone(ctx, foot.parts[0], foot.hip, foot.knee, hipAt, kneeAt);
    drawLayer(ctx, foot.parts[2], foot.sole, soleAt, tilt);
  }

  function prepareKnees() {
    for (const { parts, knee } of feet) {
      const [name] = parts;
      const thigh = art[name];
      const layer = document.createElement('canvas');
      layer.width = thigh.width;
      layer.height = thigh.height;
      const surface = layer.getContext('2d');
      surface.drawImage(thigh, 0, 0);
      const jointY = knee[1] - info[name][1];
      const overlap = surface.createLinearGradient(0, jointY + 3, 0, jointY + 40);
      overlap.addColorStop(0, '#000');
      overlap.addColorStop(1, 'transparent');
      surface.globalCompositeOperation = 'destination-in';
      surface.fillStyle = overlap;
      surface.fillRect(0, 0, layer.width, layer.height);
      art[name] = layer;
    }
  }

  function stepLeg(ctx, foot, hipAt, soleAt, tilt, lift) {
    const ankleOffset = rotate(foot.ankle, foot.sole, tilt);
    const ankleAt = [soleAt[0] + ankleOffset[0] - foot.sole[0], soleAt[1] + ankleOffset[1] - foot.sole[1]];
    // Both painted sections use the same knee point. Place it along the
    // original knee line and bend it in the direction of the step as it lifts.
    const kneeAt = [
      foot.knee[0] + .54 * (hipAt[0] - foot.hip[0]) + .46 * (ankleAt[0] - foot.ankle[0]) + 32 * lift,
      foot.knee[1] + .57 * (hipAt[1] - foot.hip[1]) + .43 * (ankleAt[1] - foot.ankle[1]) - 23 * lift,
    ];
    paintLeg(ctx, foot, hipAt, kneeAt, ankleAt, soleAt, tilt);
  }

  function shadow(ctx, x, y, rx, ry, opacity, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(rx, ry);
    const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, 'rgba(18, 11, 28,' + opacity + ')');
    fade.addColorStop(.43, 'rgba(18, 11, 28,' + opacity * .74 + ')');
    fade.addColorStop(1, 'rgba(18, 11, 28,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function shoeContact(ctx, x, y, scale, lift = 0, tip = false) {
    const weight = 1 - .82 * clamp(lift / 16);
    shadow(ctx, x - 3, y + 2, (tip ? 54 : 33) * scale, (tip ? 17 : 13) * scale, .83 * weight, -.12);
  }

  function armPart(ctx, from, to, angle, outline) {
    ctx.save();
    ctx.translate(...to);
    ctx.rotate(angle);
    ctx.translate(-from[0], -from[1]);
    ctx.beginPath();
    for (const [x, y] of outline) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(art.inviteArm, ...info.inviteArm);
    ctx.restore();
  }

  function inviteArm(ctx, at, angle, respond, lower) {
    if (!respond && !lower) {
      drawLayer(ctx, 'inviteArm', shoulder, at, angle);
      const hand = rotate(palm, shoulder, angle);
      return [hand[0] + at[0] - shoulder[0], hand[1] + at[1] - shoulder[1]];
    }

    // Rotate the three painted sections around their joints. The clips
    // overlap at the joints so the hand and forearm stay attached.
    const [ex, ey] = rotate(elbow, shoulder, angle);
    const elbowAt = [ex + at[0] - shoulder[0], ey + at[1] - shoulder[1]];
    const forearmAngle = angle + .18 * lower - .09 * respond;
    const [wx, wy] = rotate(wrist, elbow, forearmAngle);
    const wristAt = [wx + elbowAt[0] - elbow[0], wy + elbowAt[1] - elbow[1]];
    const wristAngle = forearmAngle + .16 * lower + .14 * respond;
    armPart(ctx, wrist, wristAt, wristAngle, armClips.hand);
    armPart(ctx, elbow, elbowAt, forearmAngle, armClips.forearm);
    armPart(ctx, shoulder, at, angle, armClips.upper);
    const hand = rotate(palm, wrist, wristAngle);
    return [hand[0] + wristAt[0] - wrist[0], hand[1] + wristAt[1] - wrist[1]];
  }

  function invitationPose(elapsed, wait, figureScale) {
    const beat = wait * 1.49;
    const prepare = ease(elapsed / .57);
    // Only the head and ponytail move while Lisa waits. Blend into the
    // original invitation pose before the first registered turn frame.
    const invitation = ease(elapsed / turnFrom);
    const idle = motion.matches ? 0 : (1 - invitation) * ease(wait / .85);
    const idlePhase = 2 * Math.PI * wait / 4.2;
    const hairSway = idle * (.040 * Math.sin(idlePhase - .65) + .012 * Math.sin(2 * idlePhase - .9));
    const hipTurn = ease((elapsed - .24) / .55);
    const shoulderTurn = ease((elapsed - .10) / .56);
    const chestYaw = .61 * shoulderTurn;
    const hipYaw = .43 * hipTurn;
    const hip = [idleHip[0] + invitation * (1 - hipTurn) * 15 * Math.sin(beat) + 15 * hipTurn, idleHip[1] + 7];
    const hipAngle = invitation * (1 - hipTurn) * (-.024 * Math.sin(beat)) + .024 * hipTurn;
    const waistAt = projectedJoint(waist, idleHip, hip, hipAngle, hipYaw);
    const lean = hipAngle + .058 * shoulderTurn;
    const neck = projectedJoint(idleNeck, waist, waistAt, lean, chestYaw);
    const headAngle = .16 * lean + invitation * (1 - prepare) * .031 * Math.sin(beat * .87 - .3)
      + idle * .033 * Math.sin(idlePhase);
    return {
      base: origin, scale: figureScale, hip, hipAngle, hipYaw, chestYaw, waistAt,
      lean, neck, headAngle, prepare, invitation, hairSway,
    };
  }

  function farArmPart(ctx, part, pivot, at, angle) {
    ctx.save();
    ctx.translate(...at);
    ctx.rotate(angle);
    ctx.translate(-pivot[0], -pivot[1]);
    ctx.clip(farArm);
    ctx.clip(part);
    ctx.drawImage(art.inviteBody, ...info.inviteBody);
    ctx.restore();
  }

  function drawFarArm(ctx, pose, elapsed) {
    const shoulderAt = projectedJoint(farShoulder, waist, pose.waistAt, pose.lean, pose.chestYaw);
    const rest = ease((elapsed - .18) / .65);
    const upperAngle = pose.lean - .035 * rest;
    const elbowAt = jointPoint(farElbow, farShoulder, shoulderAt, upperAngle);
    const lowerAngle = upperAngle + .06 * rest;
    const wristAt = jointPoint(farWrist, farElbow, elbowAt, lowerAngle);
    farArmPart(ctx, farHand, farWrist, wristAt, lowerAngle + .04 * rest);
    farArmPart(ctx, farForearm, farElbow, elbowAt, lowerAngle);
    farArmPart(ctx, farUpper, farShoulder, shoulderAt, upperAngle);
  }

  function torsoSection(ctx, pivot, at, angle, yaw, top, bottom) {
    ctx.save();
    ctx.translate(...at);
    ctx.rotate(angle);
    ctx.transform(Math.cos(yaw), -.07 * Math.sin(yaw), 0, 1, 0, 0);
    ctx.translate(-pivot[0], -pivot[1]);
    ctx.clip(bodyMask, 'evenodd');
    ctx.beginPath();
    ctx.rect(320, top, 425, bottom - top);
    ctx.clip();
    ctx.drawImage(art.inviteBody, ...info.inviteBody);
    ctx.restore();
  }

  function drawLisa(ctx, elapsed, wait, pose) {
    const { base, scale, hip, hipAngle, hipYaw, chestYaw, waistAt, lean, neck, headAngle, prepare, invitation, hairSway } = pose;
    const reach = ease((wait - .14) / .72);
    const beat = wait * 1.49;
    const respond = ease(elapsed / .1) * (1 - ease((elapsed - .1) / .20));
    const lower = ease((elapsed - .12) / .55);
    const armAt = projectedJoint(shoulder, waist, waistAt, lean, chestYaw);
    const armTurn = lean + invitation * (1 - prepare) * (.084 * (1 - reach) + .024 * Math.sin(beat - .45))
      - .33 * lower + .07 * respond;
    const hairAt = jointPoint(idleHairRoot, idleNeck, neck, headAngle);
    const tail = headAngle + hairSway
      + invitation * (1 - prepare) * (.045 * Math.sin(beat - .8) + .02 * Math.sin(beat * 1.66)) - .08 * prepare;
    ctx.save();
    shadow(ctx, base[0] - 22, base[1] + 15, 94, 20, .43, -.19);
    for (const { sole } of feet) shoeContact(ctx, base[0] + (sole[0] - FRONT_FOOT[0]) * scale, base[1], scale, 0, true);
    ctx.translate(...base);
    ctx.scale(scale, scale);
    ctx.translate(-FRONT_FOOT[0], -FRONT_FOOT[1]);
    drawLayer(ctx, 'inviteHair', idleHairRoot, hairAt, tail);
    drawFarArm(ctx, pose, elapsed);
    for (const [index, foot] of feet.entries()) {
      const hipAt = projectedJoint(foot.hip, idleHip, hip, hipAngle, hipYaw);
      const heel = invitation * (1 - prepare) * .064 * ease(Math.max(0, (index === 0 ? 1 : -1) * Math.sin(beat) - .38) / .62);
      stepLeg(ctx, foot, hipAt, foot.sole, heel, 0);
    }
    torsoSection(ctx, idleHip, hip, hipAngle, hipYaw, 540, 850);
    torsoSection(ctx, waist, waistAt, lean, chestYaw, 225, 558);
    const [handX, handY] = inviteArm(ctx, armAt, armTurn, respond, lower);
    drawLayer(ctx, 'inviteHead', idleNeck, neck, headAngle);
    const warmth = invitation * smile(wait % 7.8, .87, 1.52) * (1 - prepare);
    if (warmth > 0) {
      ctx.globalAlpha = warmth;
      drawLayer(ctx, 'inviteSmile', idleNeck, neck, headAngle);
    }
    ctx.restore();
    return [base[0] + (handX - FRONT_FOOT[0]) * scale, base[1] + (handY - FRONT_FOOT[1]) * scale];
  }

  return {
    prepareKnees,
    shadow,
    shoeContact,
    invitationPose,
    drawLisa,
  };
}
