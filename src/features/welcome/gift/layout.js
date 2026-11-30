import { clamp } from './kinematics.js';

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
export const openingDuration = 1680;
export const revealAt = openingDuration * 0.62;

export function ease(from, to, value) {
  const t = clamp((value - from) / (to - from), 0, 1);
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
    headTilt: Math.sin(phase - 0.4) * breath * 0.023,
    eyes: Math.max(blink(t, 490), blink(t, 2720)),
    gaze: 0,
    mouthOpen: -0.72 * ease(630, 1160, t) * (1 - ease(1510, 2240, t)) + breath * 0.14,
    smile: ease(1620, 2530, t) * (1 - ease(3030, idleCycle, t)),
    lid: 0,
    light: 0,
  };
}

export function openPose(from, time) {
  const progress = time / openingDuration;
  const cue = (start, end) => ease(start, end, progress);
  const pull = cue(0.11, 0.72);
  const settle = cue(0.72, 1);
  const lock = cue(0, 0.10);
  const next = {
    inhale: 0.48 * cue(0.02, 0.19) * (1 - cue(0.21, 0.46)) + 0.40 * settle,
    soft: 0.72 * cue(0.09, 0.32) * (1 - cue(0.34, 0.50)) + 0.38 * cue(0.65, 1),
    shift: -9 * pull + 4 * settle,
    rise: 9 * pull - 4 * settle,
    bend: 0.091 * cue(0.02, 0.32) - 0.062 * cue(0.42, 1),
    weight: 0.78 * cue(0.02, 0.29) - 0.51 * settle,
    tilt: -0.038 * pull + 0.015 * settle,
    headTilt: 0.06 * cue(0.04, 0.26) - 0.07 * settle,
    eyes: 0,
    gaze: cue(0, 0.10) * (1 - cue(0.50, 0.72)),
    mouthOpen: -0.70 * cue(0.05, 0.22) * (1 - cue(0.30, 0.51)) + 0.29 * cue(0.42, 0.56),
    smile: cue(0.37, 0.61),
    lid: pull,
    light: cue(0.36, 0.70) * (1 - cue(0.74, 1)),
  };
  return Object.fromEntries(Object.keys(next).map(key => [key, from[key] + (next[key] - from[key]) * lock]));
}
