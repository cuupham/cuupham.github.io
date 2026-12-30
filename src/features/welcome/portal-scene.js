import {paintPivotFace, paintPivotPose, pivotPoint, pivotRegistration} from './portal-pivot.js?v=3d1a1491cb2c';
import {createLeadRig, leadPose, leadProgress, leadEnd, leadSteps} from './portal-lead.js?v=e6a75beff5bb';
import {createCameraRig} from './portal-camera.js?v=a0d597022a99';
import {amberLight as drawAmberLight, renderEntranceLight} from './portal-lighting.js?v=0bcaab9fb0bc';
import {createIdleRig, ease, FRONT_FOOT, lerp, point, STANDING_SCALE} from './portal-idle-rig.js?v=40a1c95d13cb';
import {createTurnController} from './portal-turn.js?v=a185895837ae';
import {assetUrl} from '../shared/assets.js';

export function createPortalScene(welcome) {
  const scene = welcome.querySelector('.portal-scene');
  const canvas = scene.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const hand = scene.querySelector('.hand-target');
  const status = welcome.querySelector('#portal-status');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 6/5)');
  const shortTouch = matchMedia('(max-width: 980px) and (max-height: 500px) and (pointer: coarse)');
  const info = {
    gardenBase: [0, 0],
    gateStone: [0, 0],
    libraryDepth: [620, 72],
    lantern: [1044, 182],
    inviteArm: [207, 257],
    inviteHair: [514, 20],
    inviteHead: [333, 0],
    inviteBody: [329, 230],
    idleLeftThigh: [329, 756],
    idleLeftCalf: [336, 972],
    idleLeftShoe: [335, 1328],
    idleRightThigh: [490, 761],
    idleRightCalf: [522, 980],
    idleRightShoe: [546, 1332],
    inviteSmile: [420, 124],
    leadLisa: [0, 0],
    leadFarLeg: [250, 747],
    leadPivotEarly: [0, 0],
    leadPivot: [0, 0],
    leadPivotShoulder: [0, 0],
    leadPivotLate: [0, 0],
    leadSmile: [486, 112],
  };
  const art = {};
  const idleArt = Object.keys(info).filter(name => !name.startsWith('lead'));
  const crossingArt = Object.keys(info).filter(name => name.startsWith('lead'));
  let loading;
  let loadingCrossing;
  let crossingReady = false;
  const origin = [836, 822];
  const doorway = [1055, 464];
  const lampHook = [1084,190];
  const portalWindow = new Path2D();
  for (const [index,[x,y]] of Object.entries([[882, 787], [880, 752], [872, 736], [867, 705], [867, 416], [878, 401], [867, 383], [867, 365], [881, 330], [902, 300], [925, 273], [952, 247], [979, 223], [1008, 202], [1034, 186], [1056, 177], [1083, 188], [1113, 204], [1144, 226], [1170, 251], [1195, 279], [1214, 312], [1227, 346], [1235, 371], [1227, 384], [1244, 410], [1244, 694], [1236, 721], [1228, 746], [1226, 787]])) {
    const edgeX = doorway[0] + (x - doorway[0]) * 1.045;
    const edgeY = doorway[1] + (y - doorway[1]) * 1.032;
    if (index === '0') portalWindow.moveTo(edgeX,edgeY);
    else portalWindow.lineTo(edgeX,edgeY);
  }
  portalWindow.closePath();
  const turnFrom = .29;
  const turnTo = 1.10;
  const thresholdAt = leadEnd;
  const closeStart = thresholdAt - .55;
  const closeAt = thresholdAt + 1.10;
  const dissolveAt = closeAt + .23;
  const finish = dissolveAt + .52;
  const idleRig = createIdleRig({ art, info, origin, motion, turnFrom });
  let layout;
  let cameraRig;
  let ready = false;
  let frame = 0;
  let state = 'stopped';
  let complete;
  let waitingSince = 0;
  let crossingSince = 0;
  let lastElapsed = 0;
  let turn;
  const motes = Array.from({ length: 21 }, (_, i) => [
    695 + ((i * 211) % 827), 243 + ((i * 179) % 530), .9 + (i % 4) * .36,
  ]);

  const shoeContact = (x, y, scale, lift = 0, tip = false) => idleRig.shoeContact(ctx, x, y, scale, lift, tip);
  const shadow = (x, y, rx, ry, opacity, angle = 0) => idleRig.shadow(ctx, x, y, rx, ry, opacity, angle);
  const lead = ctx && createLeadRig(ctx, art, shoeContact, shadow);

  function drawLead(pose, elapsed) {
    return lead.draw(pose, elapsed);
  }

  function ensureTurn() {
    turn ??= createTurnController({
      art, origin, layout, turnFrom, turnTo, idleRig,
      createLeadRig, leadPose, paintPivotFace, paintPivotPose, pivotPoint, pivotRegistration,
    });
    return turn;
  }

  const amberLight = (x, y, radius, opacity) => drawAmberLight(ctx, x, y, radius, opacity);
  const entranceLight = (elapsed, pose) => renderEntranceLight(ctx, elapsed, pose, {
    doorway, leadSteps, leadEnd, closeStart, closeAt, dissolveAt, finish,
    ease, lerp, leadProgress,
  });
  const cameraAt = (elapsed, currentPose) => cameraRig.cameraAt(elapsed, currentPose);
  const depthCamera = (cam, response) => cameraRig.depthCamera(cam, response);

  function useCamera(camera) {
    ctx.translate(camera.x,camera.y);
    ctx.scale(camera.scale,camera.scale);
  }

  function depthLayer(name,camera) {
    ctx.save();
    useCamera(camera);
    ctx.drawImage(art[name],...info[name]);
    ctx.restore();
  }

  function depthScene(cam, elapsed, idle) {
    const hall = depthCamera(cam,.73);
    const lantern = depthCamera(cam,.89);
    depthLayer('gardenBase',depthCamera(cam,.55));

    ctx.save();
    useCamera(cam);
    ctx.clip(portalWindow);
    ctx.setTransform(layout.dpr,0,0,layout.dpr,0,0);
    depthLayer('libraryDepth',hall);
    // Hang the lantern from the hall's ceiling, then project its closer
    // body separately. The attachment stays fixed while the lamp swings.
    ctx.translate(hall.x+lampHook[0]*hall.scale,hall.y+lampHook[1]*hall.scale);
    ctx.scale(lantern.scale,lantern.scale);
    const swing = .013 * Math.sin((idle+elapsed)*1.7) * ease((idle+elapsed)/.8);
    ctx.rotate(swing);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    amberLight(0,101,98,.13 + .055*ease(elapsed/thresholdAt));
    ctx.restore();
    ctx.drawImage(art.lantern,info.lantern[0]-lampHook[0],info.lantern[1]-lampHook[1]);
    ctx.restore();

    // The gate and its contact paving share Lisa's plane. The stone surface
    // stays still under each planted foot as the space behind it drifts.
    depthLayer('gateStone',cam);
  }

  function render(elapsed, idle) {
    if (!layout || !ready) return;
    const pose = elapsed >= turnTo ? leadPose(elapsed,layout.figureScale,idle+elapsed) : null;
    const cam = cameraAt(elapsed,pose);
    ctx.setTransform(layout.dpr,0,0,layout.dpr,0,0);
    ctx.fillStyle = '#18152d';
    ctx.fillRect(0,0,layout.width,layout.height);
    depthScene(cam,elapsed,idle);
    useCamera(cam);
    for (const [i,mote] of motes.entries()) {
      const [x,y,r] = mote;
      const t = idle + elapsed;
      const strength = .11 + .38 * (.5 + .5 * Math.sin(i * 2 + t * (1 + i % 4 / 3)));
      ctx.fillStyle = 'rgba(255,217,132,' + strength + ')';
      ctx.beginPath();
      ctx.arc(x + Math.sin(t * .43 + i) * 12, y + Math.cos(t * .45 + i) * 8, r, 0, 2 * Math.PI);
      ctx.fill();
    }
    if (elapsed > 0) entranceLight(elapsed,pose);

    const palmAt = pose ? drawLead(pose,elapsed)
      : elapsed >= turnFrom ? ensureTurn().draw(ctx,elapsed,idle)
      : idleRig.drawLisa(ctx,elapsed,idle+elapsed,idleRig.invitationPose(elapsed,idle+elapsed,layout.figureScale));
    if (elapsed > 0 && state === 'crossing') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      amberLight(...palmAt,16,.35 * ease(elapsed / .08) * (1 - ease((elapsed - .08) / .26)));
      ctx.restore();
    }
    if (state === 'waiting') {
      hand.style.setProperty('--hand-x', (cam.x + palmAt[0] * cam.scale) + 'px');
      hand.style.setProperty('--hand-y', (cam.y + palmAt[1] * cam.scale) + 'px');
    }
  }

  function resize() {
    const { width, height } = scene.getBoundingClientRect();
    if (!width || !height) return;
    const scale = Math.max(width / 1672,height / 868);
    // The figure's standing axis is the camera's center on every viewport.
    // Very wide windows crop more sky and foreground, so keep both her head
    // and planted heels inside the shorter visible world.
    const halfHeight = height / (2 * scale);
    // On narrow screens, the foreground continues behind the controls.
    const viewY = portrait.matches ? 941 - halfHeight : Math.max(507, origin[1] - halfHeight + 24);
    const figureScale = Math.min(STANDING_SCALE, (2 * halfHeight - 58) / FRONT_FOOT[1]);
    // Bound the backing buffer when the full-height portrait scene is painted
    // every frame on a high-density screen.
    const maxDpr = portrait.matches ? Math.max(1, Math.sqrt(740_000 / (width * height))) : 2;
    const dpr = Math.min(devicePixelRatio, 2, maxDpr);
    layout = { width,height,scale,figureScale,view:[origin[0],viewY],dpr,
      landing:leadPose(thresholdAt,figureScale,thresholdAt) };
    cameraRig = createCameraRig({
      layout, origin, doorway, portrait, shortTouch,
      turnTo, thresholdAt, closeStart, closeAt,
      ease, lerp, point, leadProgress,
    });
    turn = undefined;
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    if (state !== 'stopped') {
      const idle = ((state === 'crossing' ? crossingSince : performance.now())-waitingSince)/1000;
      render(lastElapsed,motion.matches ? 1.25 : idle);
    }
  }


  function animate(now) {
    frame = 0;
    if (state === 'crossing') {
      lastElapsed = (now - crossingSince) / 1000;
      if (motion.matches || lastElapsed >= finish) {
        welcome.style.setProperty('--cross', '1');
        complete?.();
        return;
      }
      welcome.style.setProperty('--cross', ease((lastElapsed - dissolveAt) / (finish - dissolveAt)));
      render(lastElapsed, (crossingSince - waitingSince) / 1000);
    } else if (state === 'waiting') {
      render(0, (now - waitingSince) / 1000);
    }
    // Spread work across idle frames and the initial reach for early clicks.
    if (crossingReady && layout && lastElapsed < turnFrom && !motion.matches) {
      ensureTurn().prepareNext();
    }
    if (lastElapsed >= turnTo) turn = undefined;
    if (state !== 'stopped' && !motion.matches) frame = requestAnimationFrame(animate);
  }

  function startRendering() {
    resize();
    if (!motion.matches && !frame) frame = requestAnimationFrame(animate);
  }

  async function loadImage(name) {
    if (art[name]) return;
    const image = new Image();
    image.src = assetUrl(`assets/images/welcome/portal/${name}.webp`);
    await image.decode();
    art[name] = image;
  }

  function loadCrossing() {
    if (motion.matches || !ctx) return;
    loadingCrossing ??= Promise.all(crossingArt.map(loadImage)).then(() => {
      crossingReady = true;
    }).catch(() => {
      // Keep the invitation interactive and retry missing art on the next visit.
      loadingCrossing = undefined;
    });
  }

  function play() {
    stop();
    state = 'waiting';
    waitingSince = performance.now();
    if (!ctx) return;
    if (ready) startRendering();
    loading ??= Promise.all(idleArt.map(loadImage)).then(() => {
      idleRig.prepareKnees();
      ready = true;
      scene.classList.add('has-art');
      hand.hidden = false;
      new ResizeObserver(resize).observe(scene);
      if (state === 'waiting') startRendering();
    }).catch(() => {
      // The static poster and the entrance button are usable without canvas art.
      loading = undefined;
    });
    loadCrossing();
  }

  function open() {

    state = 'crossing';
    crossingSince = performance.now();
    welcome.classList.add('crossing');
    status.textContent = 'Đang cùng Lisa bước qua cổng';
    if (!frame) frame = requestAnimationFrame(animate);
    return new Promise(resolve => { complete = resolve; });
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    state = 'stopped';
    turn = undefined;
    lastElapsed = 0;
    welcome.classList.remove('crossing');
    welcome.style.removeProperty('--cross');
    status.textContent = '';
    complete?.();
    complete = undefined;
  }

  motion.addEventListener('change', () => {
    if (state === 'waiting') loadCrossing();
    if (state === 'crossing' && motion.matches) complete?.();
    else if (state === 'waiting' && ready) {
      cancelAnimationFrame(frame);
      frame = 0;
      startRendering();
    }
  });

  return { play, prepare: () => ready && crossingReady && !motion.matches, open, stop };
}
