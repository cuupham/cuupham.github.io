import { clamp, ease, lerp, point } from './portal-idle-rig.js';

export function createTurnController({
  art,
  origin,
  layout,
  turnFrom,
  turnTo,
  idleRig,
  createLeadRig,
  leadPose,
  paintPivotFace,
  paintPivotPose,
  pivotPoint,
  pivotRegistration,
}) {
  const width = 350;
  const height = 590;
  const left = origin[0] - 176;
  const top = origin[1] - 553;
  const density = layout.dpr * layout.scale > 1.2 ? 1.5 : 1;
  const makeLayer = () => {
    const image = document.createElement('canvas');
    image.width = width * density;
    image.height = height * density;
    return image.getContext('2d', { willReadFrequently: true });
  };
  const capture = draw => {
    const layer = makeLayer();
    layer.setTransform(density, 0, 0, density, -left * density, -top * density);
    layer.imageSmoothingQuality = 'medium';
    const palm = draw(layer);
    return { image: layer.canvas, palm };
  };
  // Only the first pose depends on the exact moment the viewer takes
  // Lisa's hand. At turnTo her idle sway has settled and the walk hasn't begun.
  const paintings = ['leadPivotEarly', 'leadPivot', 'leadPivotShoulder', 'leadPivotLate'];
  const frames = [null];
  const layer = makeLayer();
  const composite = makeLayer();
  const marks = pivotRegistration(layout.figureScale).map(pair => pair.map(([x, y]) => [x * density, y * density]));

  function prepareNext() {
    const name = paintings[frames.length - 1];
    if (name) {
      frames.push(capture(targetCtx => {
        const scale = layout.figureScale;
        idleRig.shadow(targetCtx, origin[0] - 15, origin[1] + 14, 91, 19, .43, -.19);
        idleRig.shoeContact(targetCtx, origin[0] + (446 - 505) * scale, origin[1], scale, 0, true);
        idleRig.shoeContact(targetCtx, origin[0] + (656 - 505) * scale, origin[1] - 8 * scale, scale, 0, true);
        targetCtx.drawImage(art[name], origin[0] - 505 * scale, origin[1] - 1504 * scale, 1024 * scale, 1536 * scale);
      }));
    } else if (frames.length === paintings.length + 1) {
      frames.push(capture(targetCtx => {
        const contact = (x, y, scale, lift, tip) => idleRig.shoeContact(targetCtx, x, y, scale, lift, tip);
        const dropShadow = (x, y, rx, ry, opacity, angle) => idleRig.shadow(targetCtx, x, y, rx, ry, opacity, angle);
        return createLeadRig(targetCtx, art, contact, dropShadow)
          .draw(leadPose(turnTo, layout.figureScale, turnTo), turnTo);
      }));
    }
  }

  function finishPreparation(idle) {
    while (frames.length < paintings.length + 2) prepareNext();
    const time = idle + turnFrom;
    frames[0] = capture(targetCtx =>
      idleRig.drawLisa(targetCtx, turnFrom, time, idleRig.invitationPose(turnFrom, time, layout.figureScale)));
  }

  function draw(ctx, elapsed, idle) {
    if (!frames[0]) finishPreparation(idle);
    const rasterWidth = width * density;
    const rasterHeight = height * density;
    const progress = clamp((elapsed - turnFrom) / (turnTo - turnFrom));
    const amountAt = y => {
      // The eyes, nose and mouth share a single turn phase. The waist and
      // feet follow later, so a moving seam never runs across the face.
      const delay = .28 * clamp((y / density - 142) / 395);
      // Ease into and out of the turn without rushing the middle poses.
      const t = clamp((progress - delay) / (1 - delay));
      const ramp = .2;
      const edge = Math.min(t, 1 - t);
      const dist = edge < ramp ? edge * edge / (2 * ramp) : edge - ramp / 2;
      const phase = dist / (1 - ramp);
      return (frames.length - 1) * (t < .5 ? phase : 1 - phase);
    };
    const target = marks.map(points => pivotPoint(points, amountAt(points[2][1])));
    const headAngle = amountAt(0);
    const stops = Array.from({ length: 81 }, (_, i) => {
      const row = i / 80;
      const amount = amountAt(row * rasterHeight);
      const body = ease((row * height - 135) / 23);
      // The entire face shares the same timing. Cross over briefly after
      // the eye and mouth coordinates of the two paintings have aligned.
      // The fingertips and hair have different silhouettes in each view.
      // Keep the overlap brief while their joint positions move continuously.
      const handBand = ease((row * height - 160) / 28) * (1 - ease((row * height - 270) / 42));
      const halfWidth = lerp(.115, .045, handBand);
      const edges = frames.slice(1).map((_, index) => lerp(
        ease((headAngle - index - .45) / .10), ease((amount - index - .5 + halfWidth) / (2 * halfWidth)), body));
      const weights = frames.map((_, index) => (edges[index - 1] ?? 1) - (edges[index] ?? 0));
      return { row, weights };
    });
    composite.clearRect(0, 0, rasterWidth, rasterHeight);
    composite.globalCompositeOperation = 'lighter';
    for (const [index, { image }] of frames.entries()) {
      const visible = ({ weights }) => weights[index] > 0;
      const firstRow = stops.findIndex(visible);
      if (firstRow < 0) continue;
      const lastRow = stops.findLastIndex(visible);
      const rowHeight = rasterHeight / (stops.length - 1);
      // Composite only the strip whose blend weights are non-zero.
      // Keep a guard pixel on each side of the interpolated gradient.
      const y = Math.max(0, Math.floor((firstRow - 1) * rowHeight) - 1);
      const bottom = Math.min(rasterHeight, Math.ceil((lastRow + 1) * rowHeight) + 1);
      const h = bottom - y;
      layer.clearRect(0, y, rasterWidth, h);
      paintPivotPose(layer, image, marks, target, index, {
        left: 0, right: rasterWidth,
        top: (firstRow - 1) * rowHeight, bottom: (lastRow + 1) * rowHeight,
      });
      const mask = layer.createLinearGradient(0, 0, 0, rasterHeight);
      for (const { row, weights } of stops) mask.addColorStop(row, `rgba(0,0,0,${weights[index]})`);
      layer.globalCompositeOperation = 'destination-in';
      layer.fillStyle = mask;
      layer.fillRect(0, y, rasterWidth, h);
      layer.globalCompositeOperation = 'source-over';
      composite.drawImage(layer.canvas, 0, y, rasterWidth, h, 0, y, rasterWidth, h);
    }
    const facePose = Math.round(headAngle);
    if (Math.abs(headAngle - facePose) > .45) {
      composite.globalCompositeOperation = 'source-over';
      paintPivotFace(composite, frames[facePose].image, marks, target, facePose);
    }
    ctx.drawImage(composite.canvas, left, top, width, height);
    return point(frames[0].palm, frames.at(-1).palm, ease(progress));
  }

  return { prepareNext, draw };
}
