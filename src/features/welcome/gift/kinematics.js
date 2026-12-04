export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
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
