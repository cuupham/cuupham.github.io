import {createLeadRig, leadPose, leadProgress, leadStart, leadEnd, leadSteps} from './portal-lead.js?v=8387e32e4440';

export function createPortalScene(welcome) {
  const scene = welcome.querySelector('.portal-scene');
  const canvas = scene.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const hand = scene.querySelector('.hand-target');
  const status = welcome.querySelector('#portal-status');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-width: 980px) and (orientation: portrait)');
  const shortTouch = matchMedia('(max-width: 980px) and (max-height: 500px) and (pointer: coarse)');
  const info = {
    gardenBase: [0, 0],
    gateStone: [0, 0],
    libraryDepth: [620, 72],
    lantern: [1044, 182],
    leadLisa: [0, 0],
    leadSmile: [486, 112],
  };
  const art = {};
  let loading;
  const clamp = value => Math.max(0, Math.min(1, value));
  const lerp = (a, b, w) => a + (b - a) * w;
  const ease = x => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const point = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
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
  const standingScale = .345;
  const closeStart = leadEnd - .47;
  const closeAt = leadEnd + .98;
  const dissolveAt = closeAt + .25;
  const finish = dissolveAt + .52;
  let layout;
  let ready = false;
  let frame = 0;
  let state = 'stopped';
  let complete;
  let waitingSince = 0;
  let crossingSince = 0;
  let lastElapsed = 0;
  const motes = Array.from({ length: 21 }, (_, i) => [
    695 + ((i * 211) % 827), 243 + ((i * 179) % 530), .9 + (i % 4) * .36,
  ]);

  function shadow(x, y, rx, ry, opacity, angle = 0) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(rx,ry);
    const fade = ctx.createRadialGradient(0,0,0,0,0,1);
    fade.addColorStop(0,'rgba(18, 11, 28,' + opacity + ')');
    fade.addColorStop(.43,'rgba(18, 11, 28,' + opacity * .74 + ')');
    fade.addColorStop(1,'rgba(18, 11, 28,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  function shoeContact(x, y, scale, lift = 0, tip = false) {
    const weight = 1 - .82 * clamp(lift / 16);
    shadow(x - 3, y + 2, (tip ? 54 : 33) * scale, (tip ? 17 : 13) * scale, .83 * weight, -.12);
  }

  const lead = createLeadRig(ctx,art,shoeContact,shadow);

  function headBounds(pose) {
    const xs = pose.headArea.map(([x])=>x);
    const ys = pose.headArea.map(([,y])=>y);
    return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
  }

  function mobileCamera(elapsed, pose) {
    const head = headBounds(pose);
    const left = Math.min(head.left,pose.base[0]-230*pose.scale,
      ...pose.feet.map(({contact})=>contact[0]-105*pose.scale));
    const right = Math.max(head.right,pose.base[0]+210*pose.scale,
      ...pose.feet.map(({contact})=>contact[0]+105*pose.scale));
    const bottom = Math.max(...pose.feet.map(({contact,lift})=>contact[1]-lift))+34*pose.scale;
    const follow = ease(leadProgress(elapsed));
    const push = ease((elapsed-leadStart)/(closeAt-leadStart));
    const scale = Math.min(layout.scale*(1+.46*push),layout.width*.93/(right-left),
      layout.height*.9/(bottom-head.top));
    const position = [lerp(layout.view[0]+(pose.base[0]-origin[0])*.57,pose.base[0]+15,follow),
      lerp(layout.view[1],(head.top+bottom)/2,follow)];
    return projectCamera(keepInFrame(position,scale,{left,right,top:head.top,bottom},.03),scale);
  }

  function keepInFrame([x,y], scale, bounds, padding = .045) {
    const halfWidth = layout.width / (2 * scale);
    const halfHeight = layout.height / (2 * scale);
    const pad = Math.min(layout.width,layout.height) * padding / scale;
    return [Math.max(bounds.right - halfWidth + pad, Math.min(bounds.left + halfWidth - pad, x)),
      Math.max(bounds.bottom - halfHeight + pad, Math.min(bounds.top + halfHeight - pad, y))];
  }

  function projectCamera([x,y], scale) {
    const halfWidth = layout.width / (2 * scale);
    const halfHeight = layout.height / (2 * scale);
    const centerX = Math.max(halfWidth, Math.min(1672 - halfWidth, x));
    const centerY = Math.max(halfHeight, Math.min(941 - halfHeight, y));
    return { x: layout.width / 2 - centerX * scale, y: layout.height / 2 - centerY * scale, scale };
  }

  function cameraAt(elapsed, pose) {
    if (portrait.matches || shortTouch.matches) return mobileCamera(elapsed,pose);

    const t = leadProgress(elapsed);
    const approach = ease(t);
    const follow = ease((t - .43) / .57);
    const [x,y] = pose.base;
    const target = point([doorway[0],doorway[1]+28],[x+13,y-805*pose.scale],follow);
    const position = point(layout.view,target,approach);
    position[1] += 10 * Math.sin(Math.PI * t) ** 2;
    const walkScale = layout.scale * (1 + .31 * approach + .37 * follow);
    const close = ease((elapsed - closeStart) / (closeAt - closeStart));
    const bounds = elapsed >= leadStart ? headBounds(pose) : null;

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
      const before = [(face[0]-position[0])*walkScale,(face[1]-position[1])*walkScale];
      const after = [(face[0]-headX)*.75*portraitScale,-layout.height*.04];
      const screenFace = point(before,after,close);
      scale = walkScale * (portraitScale / walkScale) ** close;
      position[0] = face[0] - screenFace[0] / scale;
      position[1] = face[1] - screenFace[1] / scale;
    }
    return projectCamera(bounds ? keepInFrame(position,scale,bounds) : position,scale);
  }

  function amberLight(x,y,radius,opacity) {
    const glow = ctx.createRadialGradient(x,y,0,x,y,radius);
    glow.addColorStop(0,'rgba(255,214,138,' + opacity + ')');
    glow.addColorStop(.44,'rgba(255,174,87,' + opacity * .37 + ')');
    glow.addColorStop(1,'rgba(255,174,87,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }

  function stepLight(elapsed, landing, [x,y]) {
    const age = (elapsed - landing) / .67;
    if (age < 0 || age >= 1) return;
    const spread = ease(age);
    const alpha = (1 - age) ** 1.6;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1,.39);
    amberLight(0,0,lerp(13,46,spread),.5*alpha);
    ctx.strokeStyle = 'rgba(255,224,158,' + .66 * alpha + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0,0,lerp(7,39,spread),lerp(5,30,spread),0,0,2*Math.PI);
    ctx.stroke();
    ctx.restore();

    for (let i=0;i<10;i++) {
      const dx = ((i*31)%73)-36;
      const lift = 8 + (i%5)*6;
      ctx.fillStyle = 'rgba(255,235,179,' + alpha * (.46 + (i%3)*.15) + ')';
      ctx.beginPath();
      ctx.arc(x+dx*spread,y-lift*spread,1+(i%3)*.3,0,2*Math.PI);
      ctx.fill();
    }
  }

  function entranceLight(elapsed, pose) {
    const entrance = ease(elapsed/.52);
    const walk = leadProgress(elapsed);
    const close = ease((elapsed-closeStart)/(closeAt-closeStart));
    const dissolve = ease((elapsed-dissolveAt)/(finish-dissolveAt));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    amberLight(doorway[0],doorway[1]+49,244,
      entrance*(.12 + .13*walk) + .23*dissolve);
    for (const step of leadSteps) stepLight(elapsed,leadStart+step.end,step.point);

    // The close-up halo is behind the painted head and eyes.
    if (close > 0) {
      const [x,y] = pose.face;
      amberLight(x+37,y-13,112,.39*close);
    }

    for (let i=0;i<22;i++) {
      const time = (elapsed * (.33 + (i%4)*.055) + i*.383) % 1;
      const x = doorway[0] + ((i*89)%277 - 138) + Math.sin(time*6.28+i)*13;
      const y = 735 - time * (253 + (i%5)*32);
      const flicker = Math.sin(Math.PI*time)**2;
      const opacity = entrance * flicker * (.24 + .37*walk);
      ctx.fillStyle = 'rgba(255,226,161,' + opacity + ')';
      ctx.beginPath();
      ctx.arc(x,y,.9+(i%5)*.37,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }

  function depthCamera(cam, response) {
    const {width,height} = layout;
    const scale = lerp(layout.scale,cam.scale,response);
    const target = [(width/2-cam.x)/cam.scale,(height/2-cam.y)/cam.scale];
    const [x,y] = point(layout.view,target,response);
    const halfWidth = width/(2*scale);
    const halfHeight = height/(2*scale);
    const centerX = Math.max(halfWidth,Math.min(1672-halfWidth,x));
    const centerY = Math.max(halfHeight,Math.min(941-halfHeight,y));
    return {x:width/2-centerX*scale,y:height/2-centerY*scale,scale};
  }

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
    amberLight(0,101,98,.13 + .055*ease(elapsed/leadEnd));
    ctx.restore();
    ctx.drawImage(art.lantern,info.lantern[0]-lampHook[0],info.lantern[1]-lampHook[1]);
    ctx.restore();

    // The gate and its contact paving share Lisa's plane. The stone surface
    // stays still under each planted foot as the space behind it drifts.
    depthLayer('gateStone',cam);
  }

  function render(elapsed, idle) {
    if (!layout || !ready) return;
    const pose = leadPose(elapsed,layout.figureScale,idle+elapsed);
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

    const palmAt = lead.draw(pose,elapsed);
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
    const figureScale = Math.min(standingScale, (2 * halfHeight - 58) / 1536);
    // Bound the backing buffer when the full-height portrait scene is painted
    // every frame on a high-density screen.
    const maxDpr = portrait.matches ? Math.max(1, Math.sqrt(740_000 / (width * height))) : 2;
    const dpr = Math.min(devicePixelRatio, 2, maxDpr);
    layout = { width,height,scale,figureScale,view:[origin[0],viewY],dpr };
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    if (state !== 'stopped') render(lastElapsed, motion.matches ? 1.25 : 1);
  }


  function animate(now) {
    frame = 0;
    if (state === 'crossing') {
      lastElapsed = (now - crossingSince) / 1000;
      if (lastElapsed >= finish) {
        welcome.style.setProperty('--cross', '1');
        complete?.();
        return;
      }
      welcome.style.setProperty('--cross', ease((lastElapsed - dissolveAt) / (finish - dissolveAt)));
      render(lastElapsed, (crossingSince - waitingSince) / 1000);
    } else if (state === 'waiting') {
      render(0, (now - waitingSince) / 1000);
    }
    if (state !== 'stopped' && !motion.matches) frame = requestAnimationFrame(animate);
  }

  function startRendering() {
    resize();
    if (!motion.matches && !frame) frame = requestAnimationFrame(animate);
  }

  function play() {
    stop();
    state = 'waiting';
    waitingSince = performance.now();
    if (!ctx) return;
    if (ready) return startRendering();
    loading ??= Promise.all(Object.keys(info).map(name => {
      const image = new Image();
      art[name] = image;
      image.src = `/assets/images/welcome/portal/${name}.webp`;
      return image.decode();
    })).then(() => {
      ready = true;
      scene.classList.add('has-art');
      hand.hidden = false;
      new ResizeObserver(resize).observe(scene);
      if (state === 'waiting') startRendering();
    }).catch(() => {
      // The static poster and the entrance button are usable without canvas art.
    });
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
    lastElapsed = 0;
    welcome.classList.remove('crossing');
    welcome.style.removeProperty('--cross');
    status.textContent = '';
    complete?.();
    complete = undefined;
  }

  motion.addEventListener('change', () => {
    if (state === 'crossing' && motion.matches) complete?.();
    else if (state === 'waiting' && ready) {
      cancelAnimationFrame(frame);
      frame = 0;
      startRendering();
    }
  });

  return { play, prepare: () => ready && !motion.matches, open, stop };
}
