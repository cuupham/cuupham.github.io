export const artSize = { width: 1536, height: 1024 };
export const figureBounds = { x: 780, y: 0, width: 695, height: artSize.height };
const artDirectory = new URL('../../../../assets/images/welcome/gift/', import.meta.url);
export const giftArt = {
  body: new URL('body.webp', artDirectory),
  arm: new URL('arm.webp', artDirectory),
  box: new URL('box.webp', artDirectory),
  supportHand: new URL('support-hand.webp', artDirectory),
  mouthClosed: new URL('mouth-closed.webp', artDirectory),
  lid: new URL('lid.webp', artDirectory),
};
export const posterArt = new URL('poster.webp', artDirectory);
export const giftBox = { x: 933, y: 483, width: 230, height: 166 };
export const lidFrame = { x: giftBox.x, y: giftBox.y, width: giftBox.width, height: 57 };
export const boxOrigin = { x: 936, y: 516 };
export const supportHandOrigin = { x: 920, y: 602 };
export const closedMouthOrigin = { x: 1097, y: 175 };
export const giftOpening = { x: 1048, y: 530 };
export const liftingArm = {
  shoulder: { x: 1258, y: 309 },
  elbow: { x: 1336, y: 545 },
  wrist: { x: 1157, y: 548 },
  grip: { x: 1098, y: 522 },
};
export const supportingArm = {
  shoulder: { x: 987, y: 297 },
  elbow: { x: 883, y: 537 },
  wrist: { x: 933, y: 623 },
};
const idleCycle = 4200;
export const openingDuration = 1370;
export const revealAt = 790;

export function ease(from, to, value) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function blink(time, center) {
  return ease(center - 115, center, time) * (1 - ease(center + 20, center + 145, time));
}

export function idlePose(time) {
  const t = time % idleCycle;
  const phase = Math.PI * 2 * t / idleCycle;
  const breath = (1 - Math.cos(phase)) / 2;
  return {
    inhale: breath,
    soft: (1 - Math.cos(phase - 0.24)) / 2,
    shift: Math.sin(phase) * 1.8,
    rise: breath * 3.2,
    bend: breath * 0.007,
    weight: Math.sin(phase) * 0.11,
    tilt: Math.sin(phase) * 0.013,
    head: Math.sin(phase - 0.4) * breath * 0.023,
    eyes: Math.max(blink(t, 490), blink(t, 2720)),
    gaze: 0,
    mouthOpen: -0.72 * ease(630, 1160, t) * (1 - ease(1510, 2240, t)) + breath * 0.14,
    smile: ease(1620, 2530, t) * (1 - ease(3030, idleCycle, t)),
    lid: 0,
    light: 0,
  };
}

export function openPose(from, time) {
  const pull = ease(150, 940, time);
  const settle = ease(940, openingDuration, time);
  const lock = ease(0, 125, time);
  const next = {
    inhale: 0.48 * ease(20, 255, time) * (1 - ease(285, 635, time)) + 0.40 * settle,
    soft: 0.72 * ease(125, 435, time) * (1 - ease(470, 687, time)) + 0.38 * ease(890, openingDuration, time),
    shift: -9 * pull + 4 * settle,
    rise: 9 * pull - 4 * settle,
    bend: 0.091 * ease(30, 430, time) - 0.062 * ease(570, openingDuration, time),
    weight: 0.78 * ease(20, 400, time) - 0.51 * settle,
    tilt: -0.038 * pull + 0.015 * settle,
    head: 0.06 * ease(60, 350, time) - 0.07 * settle,
    eyes: 0,
    gaze: ease(0, 140, time) * (1 - ease(680, 980, time)),
    mouthOpen: -0.70 * ease(65, 300, time) * (1 - ease(415, 695, time)) + 0.29 * ease(570, 770, time),
    smile: ease(515, 835, time),
    lid: pull,
    light: ease(450, 900, time) * (1 - ease(940, openingDuration, time)),
  };
  return Object.fromEntries(Object.keys(next).map(key => [key, from[key] + (next[key] - from[key]) * lock]));
}
