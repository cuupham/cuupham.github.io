const radians = degrees => degrees * Math.PI / 180;
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
// Nội suy tuyến tính a → b theo t. Hàm duy nhất dùng chung cho rig/skeleton.
export const mix = (a, b, t) => a + (b - a) * t;
export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);

export function rotation(origin, target, radians) {
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return ({ x, y }) => ({
    x: target.x + (x - origin.x) * cos - (y - origin.y) * sin,
    y: target.y + (x - origin.x) * sin + (y - origin.y) * cos,
  });
}

function spanAtAngle(upper, lower, radians) {
  return Math.sqrt(upper ** 2 + lower ** 2 - 2 * upper * lower * Math.cos(radians));
}

export class TwoLinkChain {
  constructor({ root, joint, end }, minAngle, maxAngle) {
    this.rest = { root, joint, end };
    this.upper = distance(root, joint);
    this.lower = distance(joint, end);
    const cross = (end.x - root.x) * (joint.y - root.y) - (end.y - root.y) * (joint.x - root.x);
    this.side = Math.sign(cross) || 1;
    this.minSpan = spanAtAngle(this.upper, this.lower, radians(minAngle));
    this.maxSpan = spanAtAngle(this.upper, this.lower, radians(maxAngle));
  }

  solve(root, target) {
    const span = clamp(distance(root, target), this.minSpan, this.maxSpan);
    const direction = angle(root, target);
    const offset = Math.acos(clamp((this.upper ** 2 + span ** 2 - this.lower ** 2) / (2 * this.upper * span), -1, 1));
    const jointAngle = direction + this.side * offset;
    const joint = { x: root.x + this.upper * Math.cos(jointAngle), y: root.y + this.upper * Math.sin(jointAngle) };
    const end = { x: root.x + span * Math.cos(direction), y: root.y + span * Math.sin(direction) };
    return {
      root, joint, end,
      upperAngle: jointAngle - angle(this.rest.root, this.rest.joint),
      lowerAngle: angle(end, joint) - angle(this.rest.end, this.rest.joint),
    };
  }
}
