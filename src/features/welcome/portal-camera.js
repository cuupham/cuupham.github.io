export function headBounds(pose) {
  const xs = pose.headArea.map(([x]) => x);
  const ys = pose.headArea.map(([, y]) => y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

export function createCameraRig({
  layout, origin, doorway, portrait, shortTouch,
  turnTo, thresholdAt, closeStart, closeAt,
  ease, lerp, point, leadProgress,
}) {
  function keepInFrame([x, y], scale, bounds, padding = .045) {
    const halfWidth = layout.width / (2 * scale);
    const halfHeight = layout.height / (2 * scale);
    const pad = Math.min(layout.width, layout.height) * padding / scale;
    return [
      Math.max(bounds.right - halfWidth + pad, Math.min(bounds.left + halfWidth - pad, x)),
      Math.max(bounds.bottom - halfHeight + pad, Math.min(bounds.top + halfHeight - pad, y)),
    ];
  }

  function projectCamera([x, y], scale) {
    const halfWidth = layout.width / (2 * scale);
    const halfHeight = layout.height / (2 * scale);
    const centerX = Math.max(halfWidth, Math.min(1672 - halfWidth, x));
    const centerY = Math.max(halfHeight, Math.min(941 - halfHeight, y));
    return { x: layout.width / 2 - centerX * scale, y: layout.height / 2 - centerY * scale, scale };
  }

  function mobileCamera(elapsed, pose) {
    const head = headBounds(pose);
    const left = Math.min(head.left, pose.base[0] - 230 * pose.scale,
      ...pose.feet.map(({ contact }) => contact[0] - 105 * pose.scale));
    const right = Math.max(head.right, pose.base[0] + 210 * pose.scale,
      ...pose.feet.map(({ contact }) => contact[0] + 105 * pose.scale));
    const bottom = Math.max(...pose.feet.map(({ contact, lift }) => contact[1] - lift)) + 34 * pose.scale;
    const follow = ease(leadProgress(elapsed));
    const push = ease((elapsed - turnTo) / (closeAt - turnTo));
    const scale = Math.min(layout.scale * (1 + .44 * push), layout.width * .93 / (right - left),
      layout.height * .9 / (bottom - head.top));
    const position = [
      lerp(layout.view[0] + (pose.base[0] - origin[0]) * .57, pose.base[0] + 15, follow),
      lerp(layout.view[1], (head.top + bottom) / 2, follow),
    ];
    const walk = projectCamera(keepInFrame(position, scale, { left, right, top: head.top, bottom }, .03), scale);
    // Short landscape viewports can also change scale at the handover.
    if (elapsed < turnTo + .25) {
      const start = projectCamera(layout.view, layout.scale);
      const blend = ease((elapsed - turnTo) / .25);
      return {
        x: lerp(start.x, walk.x, blend),
        y: lerp(start.y, walk.y, blend),
        scale: lerp(start.scale, walk.scale, blend),
      };
    }
    if (elapsed <= thresholdAt) return walk;

    // Keep the last footfall visible, then move towards the smile. Blending
    // screen transforms keeps the head inside both framing limits throughout.
    const close = ease((elapsed - thresholdAt) / (closeAt - thresholdAt));
    const zoom = Math.max(scale, Math.min(
      scale * 2.08,
      layout.width * .88 / (head.right - head.left),
      layout.height * .36 / (head.bottom - head.top),
    ));
    const center = [lerp(head.left, head.right, .62), pose.face[1] + layout.height * .12 / zoom];
    const smileCam = projectCamera(keepInFrame(center, zoom, head), zoom);
    return {
      x: lerp(walk.x, smileCam.x, close),
      y: lerp(walk.y, smileCam.y, close),
      scale: lerp(walk.scale, smileCam.scale, close),
    };
  }

  function cameraAt(elapsed, currentPose) {
    if (!currentPose) return projectCamera(layout.view, layout.scale);
    // Frame the last landing, letting Lisa nod inside the shot without
    // making the lens zoom back out in response to the moving hairline.
    const pose = elapsed > thresholdAt ? layout.landing : currentPose;
    if (portrait.matches || shortTouch.matches) return mobileCamera(elapsed, pose);

    const t = leadProgress(elapsed);
    const approach = ease(t);
    const follow = ease((t - .43) / .57);
    const [x, y] = pose.base;
    const target = point([doorway[0], doorway[1] + 28], [x + 13, y - 805 * pose.scale], follow);
    const position = point(layout.view, target, approach);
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
      const before = [(face[0] - position[0]) * walkScale, (face[1] - position[1]) * walkScale];
      const after = [(face[0] - headX) * .75 * portraitScale, -layout.height * .04];
      const screenFace = point(before, after, close);
      scale = walkScale * (portraitScale / walkScale) ** close;
      position[0] = face[0] - screenFace[0] / scale;
      position[1] = face[1] - screenFace[1] / scale;
    }
    return projectCamera(bounds ? keepInFrame(position, scale, bounds) : position, scale);
  }

  function depthCamera(cam, response) {
    const { width, height } = layout;
    const scale = lerp(layout.scale, cam.scale, response);
    const target = [(width / 2 - cam.x) / cam.scale, (height / 2 - cam.y) / cam.scale];
    const [x, y] = point(layout.view, target, response);
    const halfWidth = width / (2 * scale);
    const halfHeight = height / (2 * scale);
    const centerX = Math.max(halfWidth, Math.min(1672 - halfWidth, x));
    const centerY = Math.max(halfHeight, Math.min(941 - halfHeight, y));
    return { x: width / 2 - centerX * scale, y: height / 2 - centerY * scale, scale };
  }

  return { keepInFrame, projectCamera, cameraAt, depthCamera };
}
