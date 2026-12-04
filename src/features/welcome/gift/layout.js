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
export const giftOpening = { x: 1048, y: 530 };
export const openingDuration = 1680;

export function ease(from, to, value) {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}
