export function amberLight(ctx, x, y, radius, opacity) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, 'rgba(255,214,138,' + opacity + ')');
  glow.addColorStop(.44, 'rgba(255,174,87,' + opacity * .37 + ')');
  glow.addColorStop(1, 'rgba(255,174,87,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function stepLight(ctx, elapsed, landing, [x, y], { ease, lerp }) {
  const age = (elapsed - landing) / .67;
  if (age < 0 || age >= 1) return;
  const spread = ease(age);
  const alpha = (1 - age) ** 1.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, .39);
  amberLight(ctx, 0, 0, lerp(13, 46, spread), .5 * alpha);
  ctx.strokeStyle = 'rgba(255,224,158,' + .66 * alpha + ')';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, lerp(7, 39, spread), lerp(5, 30, spread), 0, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 10; i++) {
    const dx = ((i * 31) % 73) - 36;
    const lift = 8 + (i % 5) * 6;
    ctx.fillStyle = 'rgba(255,235,179,' + alpha * (.46 + (i % 3) * .15) + ')';
    ctx.beginPath();
    ctx.arc(x + dx * spread, y - lift * spread, 1 + (i % 3) * .3, 0, 2 * Math.PI);
    ctx.fill();
  }
}

export function renderEntranceLight(ctx, elapsed, pose, {
  doorway, leadSteps, leadEnd, closeStart, closeAt, dissolveAt, finish,
  ease, lerp, leadProgress,
}) {
  const entrance = ease(elapsed / .52);
  const walk = leadProgress(elapsed);
  const close = ease((elapsed - closeStart) / (closeAt - closeStart));
  const dissolve = ease((elapsed - dissolveAt) / (finish - dissolveAt));
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  amberLight(doorway[0], doorway[1] + 49, 244,
    entrance * (.12 + .13 * walk) + .23 * dissolve);
  for (const step of leadSteps) {
    stepLight(ctx, elapsed, leadEnd - leadSteps.at(-1).end + step.end, step.point, { ease, lerp });
  }

  // The close-up halo is behind the painted head and eyes.
  if (pose && close > 0) {
    const [x, y] = pose.face;
    amberLight(x + 37, y - 13, 112, .39 * close);
  }

  for (let i = 0; i < 22; i++) {
    const time = (elapsed * (.33 + (i % 4) * .055) + i * .383) % 1;
    const x = doorway[0] + ((i * 89) % 277 - 138) + Math.sin(time * 6.28 + i) * 13;
    const y = 735 - time * (253 + (i % 5) * 32);
    const flicker = Math.sin(Math.PI * time) ** 2;
    const opacity = entrance * flicker * (.24 + .37 * walk);
    ctx.fillStyle = 'rgba(255,226,161,' + opacity + ')';
    ctx.beginPath();
    ctx.arc(x, y, .9 + (i % 5) * .37, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
