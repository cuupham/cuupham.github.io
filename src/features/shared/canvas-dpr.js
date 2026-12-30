export function setupHiDpiCanvas(canvas, logicalWidth = canvas.width, logicalHeight = canvas.height, maxDpr = 2) {
  const dpr = Math.min(maxDpr, Math.max(1, globalThis.devicePixelRatio || 1));
  const pixelWidth = Math.round(logicalWidth * dpr);
  const pixelHeight = Math.round(logicalHeight * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, dpr, width: logicalWidth, height: logicalHeight };
}
