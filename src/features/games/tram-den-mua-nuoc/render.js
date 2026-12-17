const WIDTH = 960;
const HEIGHT = 540;
const ART = '/assets/images/games/tram-den-mua-nuoc/';
const BACKGROUNDS = ['ben-phao', 'cong-hai-tang', 'tram-den-cuoi'];
const HERO_POSES = ['an-run-1', 'an-run-2', 'an-jump', 'an-attack', 'an-dodge', 'an-hook', 'an-hurt', 'an-celebrate'];
const ACTORS = {
  an: { art: 'an', height: 108, color: '#e9af58', shape: '#273f5a' },
  phao: { art: 'phao-kep', height: 68, color: '#d68a52', shape: '#3e4a42' },
  vit: { art: 'vit-dong', height: 82, color: '#e3b66c', shape: '#484c57' },
  xe: { art: 'xe-gat', height: 94, color: '#dea367', shape: '#4b5354' },
  toi: { art: 'toi-kenh', height: 177, color: '#e1a24e', shape: '#383c5a' },
  cong: { art: 'cua-cong-noi', height: 190, color: '#f1b978', shape: '#355961' },
  den: { art: 'den-lech-dong', height: 205, color: '#ffc676', shape: '#49516c' },
};
const THEMES = [
  { sky: '#2d3755', mist: '#8c768b', horizon: '#172b43', sea: '#142d42', gleam: '#84abba',
    edge: '#b88b64', top: '#75543f', wood: '#503a3b', deep: '#202037', light: '#f9bf73' },
  { sky: '#233c4c', mist: '#66887b', horizon: '#142d38', sea: '#102d37', gleam: '#73b9ad',
    edge: '#9d9b76', top: '#485d58', wood: '#324949', deep: '#1d2d39', light: '#ffc08c' },
  { sky: '#222b49', mist: '#7a748d', horizon: '#192742', sea: '#131d36', gleam: '#869ac9',
    edge: '#9a8790', top: '#4e4d66', wood: '#33384d', deep: '#1c2339', light: '#ffd686' },
];

function loadImage(name) {
  const image = new Image();
  image.decoding = 'async';
  const pending = new Promise(resolve => {
    const finish = () => resolve(image);
    image.addEventListener('load', finish, { once: true });
    image.addEventListener('error', finish, { once: true });
  });
  image.src = ART + name + '.webp';
  return { image, pending };
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, x, y, tx, ty, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function polygon(ctx, points, color) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function box(ctx, x, y, w, h, radius, fill) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, radius);
  else ctx.rect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fill();
}

function seeded(n) {
  return ((Math.imul(n, 1597334677) >>> 2) % 1021) / 1021;
}

function stageNumber(state) {
  const id = state.stage?.id;
  if (typeof id === 'number') return Math.min(2, Math.max(0, id - 1));
  if (id === 'cong-hai-tang') return 1;
  if (id === 'tram-cuoi' || id === 'tram-den-cuoi') return 2;
  return Math.min(2, Math.max(0, (state.stageNo ?? 1) - 1));
}

function cover(ctx, image, cameraX) {
  const scale = Math.max((WIDTH + 92) / image.naturalWidth, HEIGHT / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  const travel = Math.min(w - WIDTH, Math.max(0, cameraX * .034));
  ctx.drawImage(image, -travel, (HEIGHT - h) * .44, w, h);
}

function drawFallbackSky(ctx, theme, camera) {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, theme.sky);
  sky.addColorStop(.73, theme.mist);
  sky.addColorStop(1, theme.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ellipse(ctx, 690 - (camera * .03 % 100), 113, 48, 48, '#efc9aa88');
  for (let layer = 0; layer < 3; layer++) {
    const off = camera * (.05 + .035 * layer);
    const height = 275 + layer * 24;
    const start = Math.floor(off / 124);
    ctx.beginPath();
    ctx.moveTo(-124, HEIGHT);
    for (let j = 0; j < 11; j++) {
      const x = (start + j - 1) * 124 - off;
      ctx.lineTo(x, height - seeded(start + j + layer * 37) * 76);
      ctx.lineTo(x + 76, height + 22);
    }
    ctx.lineTo(WIDTH + 124, HEIGHT);
    ctx.fillStyle = ['#243b5290', '#23354beb', theme.horizon][layer];
    ctx.fill();
  }
  for (let i = 0; i < 22; i++) {
    const x = i * 51 - ((camera * .19) % 51);
    const r = seeded(i + Math.floor(camera * .19 / 51));
    const y = 287 + r * 44;
    ctx.fillStyle = '#141e311f';
    ctx.fillRect(x, y + 14, 34, 44);
    polygon(ctx, [[x-4, y+15], [x+17, y-1], [x+40, y+15]], '#263647a0');
    if (r > .35) ctx.fillRect(x + 14, y + 28, 8, 8);
  }
}

function atmosphere(ctx, theme, state, image, motion) {
  const camera = state.cameraX || 0;
  if (image?.naturalWidth) cover(ctx, image, camera);
  else drawFallbackSky(ctx, theme, camera);

  const t = motion ? state.time || 0 : 0;
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, '#151e3905');
  gradient.addColorStop(.5, '#101c3815');
  gradient.addColorStop(1, '#14263caa');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const waterTop = Math.min(490, (state.stage?.ground ?? 426) + 26);
  const water = ctx.createLinearGradient(0, waterTop, 0, HEIGHT);
  water.addColorStop(0, theme.sea + '55');
  water.addColorStop(1, theme.sea);
  ctx.fillStyle = water;
  ctx.fillRect(0, waterTop, WIDTH, HEIGHT - waterTop);
  for (let i = 0; i < 39; i++) {
    const x = (i * 91 + Math.sin(i + t * .6) * 12 - (camera * .32 % 91)) % WIDTH;
    const y = waterTop + seeded(i * 21 + 4) * 102;
    const span = 8 + seeded(i * 23) * 53;
    line(ctx, x, y, x + span, y, theme.gleam + (i % 3 ? '36' : '65'));
  }
  if (state.lit) {
    const x = Math.min(WIDTH, state.stage.lamp-camera);
    const glow = ctx.createRadialGradient(x, waterTop, 1, x, waterTop, 235);
    glow.addColorStop(0, theme.light+'69');
    glow.addColorStop(1, theme.light+'00');
    ctx.fillStyle = glow;
    ctx.fillRect(Math.max(0,x-240),waterTop-105,480,210);
  }
}

function terrain(ctx, p, theme, camera, ground = false) {
  const left = p.x - camera;
  const depth = Math.max(ground ? 40 : 16, p.h || 22);
  const start = Math.max(left, -100);
  const end = Math.min(left + p.w, WIDTH + 100);
  if (start >= end) return;
  const y = p.y;
  const stick = ground ? 55 : 31;
  const top = ctx.createLinearGradient(0, y, 0, y + depth);
  top.addColorStop(0, theme.top);
  top.addColorStop(.24, theme.wood);
  top.addColorStop(1, theme.deep);
  ctx.fillStyle = top;
  ctx.fillRect(start, y, end - start, depth);
  ctx.fillStyle = theme.edge;
  ctx.fillRect(start, y, end - start, ground ? 5 : 4);
  ctx.fillStyle = '#f4cb8a51';
  ctx.fillRect(start, y + 1, end - start, 1);
  line(ctx, start, y + depth - 2, end, y + depth - 2, '#0c192fb8', 3);

  const first = Math.max(0, Math.floor((start - left) / stick));
  for (let i = first, x = left + first * stick; x < end; x += stick, i++) {
    const length = Math.min(stick - 4, end - x);
    const crack = seeded(i + 6) * 8;
    line(ctx, x, y + 6, x + (i % 2 ? 7 : -3), y + depth - 3, '#171d2aaa', 1.6);
    line(ctx, x+5, y + 10 + crack, x + length, y + 9 + crack, '#e9c29135');
    line(ctx, x+10, y + 16 + crack * .6, x + length * .77, y + 15 + crack * .6, '#f6c18a15');
    ellipse(ctx, x + 6, y + 7, 2, 2, '#211d2baf');
    if (ground && i % 4 === 0) {
      polygon(ctx, [[x+9,y+depth-3], [x+22,y+depth-3], [x+19,HEIGHT+4], [x+10,HEIGHT+4]], theme.deep);
    }
  }
}

function anchor(ctx, item, camera, selected, ready, t) {
  const x = item.x - camera;
  const y = item.y;
  if (x < -55 || x > WIDTH + 55) return;
  const pulse = ready ? 2 + Math.sin(t * 7) * 1.8 : 0;
  const color = ready ? '#fff8c2' : selected ? '#efaf99' : '#dbaf72';
  line(ctx, x, y - 31, x, y - 11, '#191b31aa', 4);
  ellipse(ctx, x, y, 22 + pulse, 22 + pulse, ready ? '#ffc56d45' : '#233d50a3');
  box(ctx, x - 10, y - 17, 20, 27, 5, '#263547');
  ctx.beginPath();
  ctx.arc(x, y, 9, -.03, Math.PI * 1.75);
  ctx.strokeStyle = color;
  ctx.lineWidth = selected ? 3.5 : 3;
  ctx.stroke();
  if (ready) {
    line(ctx, x - 23, y, x - 17, y, '#ffdc8f', 2);
    line(ctx, x + 17, y, x + 23, y, '#ffdc8f', 2);
  } else if (selected) {
    line(ctx, x - 5, y + 5, x + 5, y - 5, color, 2);
  }
}

function pickup(ctx, item, camera, time) {
  const x = item.x - camera;
  const y = item.y - 16 + Math.sin(time * 4 + item.x) * 4;
  if (x < -40 || x > WIDTH + 40) return;
  const oil = ['oil', 'heal', 'health', 'dau'].includes(item.type);
  const lit = oil ? '#ffc77d' : '#90f4ed';
  ellipse(ctx, x, y, 19, 19, lit + '22');
  ellipse(ctx, x, item.y + 1, 13, 3, '#191c30aa');
  if (oil) {
    box(ctx, x-8, y-8, 16, 15, 4, '#3c2c38');
    box(ctx, x-6, y-5, 12, 10, 3, lit);
    box(ctx, x-4, y-12, 8, 5, 1, '#cf9873');
    line(ctx, x-2, y-3, x-2, y+3, '#fff0b8', 2);
  } else {
    box(ctx, x-9, y-10, 18, 18, 4, '#264455');
    box(ctx, x-6, y-7, 12, 12, 2, lit);
    polygon(ctx, [[x+2,y-6],[x-3,y],[x+1,y],[x-2,y+5],[x+5,y-1],[x+1,y-1]], '#295065');
  }
}

function shadow(ctx, obj, camera, ground) {
  const y = obj.grounded ? obj.y : Math.max(obj.y, ground);
  const scale = obj.grounded ? 1 : .7;
  const x = obj.x - camera;
  ellipse(ctx, x, y + 2, Math.max(13, obj.w * .62) * scale, 4 + obj.w * .035, obj.grounded ? '#121629aa' : '#12162953');
}

function fallbackActor(ctx, actor, style, height, t) {
  const w = Math.max(20, height * (actor.type === 'an' ? .36 : .54));
  const stride = Math.sin(t * 16) * Math.min(7, Math.abs(actor.vx || 0) * .035);
  line(ctx, -w*.14, -height*.34, -w*.2-stride, -3, '#211d33', height*.13);
  line(ctx, w*.14, -height*.34, w*.2+stride, -3, '#261e32', height*.13);
  polygon(ctx, [[-w*.39,-height*.77], [w*.22,-height*.72], [w*.39,-height*.29], [-w*.5,-height*.26]], style.shape);
  polygon(ctx, [[-w*.43,-height*.74], [w*.33,-height*.72], [w*.48,-height*.44], [-w*.48,-height*.4]], style.color);
  ellipse(ctx, 0, -height*.79, w*.37, height*.16, style.shape);
  ellipse(ctx, w*.05, -height*.81, w*.32, height*.12, style.color);
  line(ctx, w*.11, -height*.78, w*.32, -height*.78, '#fff0be', 2.5);
  if (actor.type === 'an') {
    line(ctx, w*.03, -height*.47, w*.7, -height*.36, style.shape, height*.095);
    line(ctx, w*.56, -height*.34, w*.86, -height*.51, '#ead095', 4);
  } else {
    box(ctx, -w*.15, -height*.59, w*.27, height*.18, 4, '#252a3b');
    ellipse(ctx, 0, -height*.5, w*.085, height*.047, '#ffca77');
  }
}

function animatedActor(ctx, actor, camera, time, image, reduced, isHero) {
  const style = ACTORS[isHero ? 'an' : actor.type] || ACTORS.phao;
  const height = isHero && image?.naturalHeight ? style.height * image.naturalHeight / 392 : style.height;
  const action = actor.action || '';
  const moving = Math.abs(actor.vx || 0) > 20;
  const stride = Math.sin(time * (isHero ? 21 : 13));
  const idle = Math.sin(time * 4 + actor.x * .012);
  const dodge = action === 'dodge' || action === 'roll';
  const pulling = action === 'hook' || action === 'pull';
  const charging = action === 'windup' || action === 'tell';
  const hitting = actor.attack?.hit || ['attack', 'strike', 'pulse', 'active', 'sweep'].includes(action);
  const airborne = !actor.grounded;
  const bob = reduced ? 0 : moving && !airborne ? -Math.abs(stride) * 4.4 : idle * 1.4;
  const shear = reduced ? 0 : (dodge ? -.28 : pulling ? -.22 : moving ? -.09 : 0);
  const squash = dodge ? (image?.naturalHeight < 300 ? .97 : .69) : pulling ? .95 : charging ? .94 : action === 'land' ? .93 : 1;
  const bodyStretch = reduced ? 1 : squash + (moving && !airborne ? Math.abs(stride) * .018 : idle * .012);
  const x = actor.x - camera;
  const y = actor.y;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(actor.face === -1 ? -1 : 1, 1);
  ctx.transform(reduced ? 1 : 1 + (1 - bodyStretch) * .24, 0, shear, bodyStretch, 0, 0);
  if (!reduced && actor.stun > 0 && Math.sin(time * 36) > .45) ctx.globalAlpha = .79;
  if (hitting && !reduced) ctx.rotate(Math.sin(Math.min(1, (actor.actionTime || .12) * 3.5) * Math.PI) * .1);
  if (image?.naturalWidth) {
    const w = image.naturalWidth * height / image.naturalHeight;
    ctx.drawImage(image, -w / 2, -height, w, height);
  } else {
    fallbackActor(ctx, actor, style, height, time);
  }
  ctx.restore();
}

function hazard(ctx, item, camera, theme, time, ground) {
  const x = item.x - camera;
  const w = item.w || 100;
  if (x + w < 0 || x > WIDTH) return;
  const y = item.y ?? (ground - 37);
  const h = item.h ?? 37;
  const active = item.status === 'active';
  const warning = item.status === 'warning';
  const top = active || warning ? y : y+h-5;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, top, w, y+h-top);
  ctx.clip();
  ctx.fillStyle = active ? theme.gleam + '71' : warning ? '#ffab6461' : theme.sea + '77';
  ctx.fillRect(x, top, w, y+h-top);
  for (let i=0; i < w / 10; i++) {
    const off = i*10 + Math.sin(time * 8 + i) * 5;
    line(ctx, x+off, y+h, x+off+8, top, active ? '#aee9f2af' : '#f4ae6c72', 2);
  }
  ctx.restore();
}

function marker(ctx, actor, camera, boss, reduced, time) {
  const x = actor.x - camera;
  const height = (ACTORS[actor.type] || ACTORS.phao).height;
  const y = Math.max(28, actor.y - height - 14);
  if (boss && actor.action === 'recover') {
    polygon(ctx, [[x - 10, y - 4], [x + 10, y - 4], [x, y + 8]], '#122c36');
    polygon(ctx, [[x - 6, y - 1], [x + 6, y - 1], [x, y + 5]], '#8de2d7');
    return;
  }
  if (!['windup', 'tell', 'warning'].includes(actor.action)) return;
  const color = '#ffbb69';
  const flash = reduced ? 1 : .85 + Math.sin(time * 9) * .15;
  ctx.save();
  ctx.globalAlpha = flash;
  // The engine will send exact attack geometry when the tell owns a hit region.
  const range = actor.attackRange || 0;
  const facing = actor.face === -1 ? -1 : 1;
  const a = range ? x + range*facing : x;
  if (range) {
    polygon(ctx, [[x,actor.y], [a,actor.y], [a,actor.y-25]], '#ff96523b');
    line(ctx, x, actor.y, a, actor.y, '#ffc681a8', 2);
  }
  polygon(ctx, [[x-12,y+9],[x,y-11],[x+12,y+9]], '#382c41');
  polygon(ctx, [[x-9,y+7],[x,y-8],[x+9,y+7]], color);
  line(ctx, x, y-3, x, y+2, '#3c263b', 2);
  ellipse(ctx, x, y+4.5, 1.1, 1.1, '#3c263b');
  if (boss) circleStroke(ctx, x, y, 16, '#ffbe6a55', 1);
  ctx.restore();
}

function circleStroke(ctx, x,y,r,color,width=2) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function actorMeter(ctx, obj, camera, yOffset, width) {
  if (obj.hp >= obj.maxHp || obj.hp <= 0) return;
  const x = obj.x - camera - width / 2;
  const y = obj.y - yOffset - 7;
  box(ctx, x, y, width, 4, 2, '#141a2cb3');
  box(ctx, x, y, width * Math.max(.02, obj.hp / obj.maxHp), 4, 2, '#f9c17a');
}

function rope(ctx, state, camera, time) {
  const end = state.hero?.rope || state.hero?.hook || state.hero?.grapple;
  if (!end || !Number.isFinite(end.x) || !Number.isFinite(end.y)) return;
  const hero = state.hero;
  const look = hero.face === -1 ? -1 : 1;
  const x = hero.x - camera + look*54;
  const y = hero.y - 102;
  const tx = end.x - camera;
  const ty = end.y;
  line(ctx, x,y,tx,ty,'#1b233c',5);
  line(ctx, x,y,tx,ty,'#f9d0a2',2.2);
  ellipse(ctx, tx,ty, 5 + Math.sin(time*12)*1.5, 5, '#ffe39b');
}

function dockLamp(ctx, theme, x, y, lit, tall, time) {
  const height = tall ? 110 : 64;
  if (x < -150 || x > WIDTH + 150) return;
  const headY = y - height;
  if (lit) {
    const radius = tall ? 125 : 79;
    const glow = ctx.createRadialGradient(x, headY, 1, x, headY, radius);
    glow.addColorStop(0, theme.light + 'b0');
    glow.addColorStop(.24, theme.light + '52');
    glow.addColorStop(1, theme.light + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(x-radius, headY-radius, radius * 2, radius * 2);
  }
  polygon(ctx, [[x-9,y],[x-6,headY],[x+6,headY],[x+10,y]], theme.deep);
  line(ctx, x+3, y-4, x+3, headY, '#c59a743f', 2);
  box(ctx, x-10, headY-18, 20, 30, 4, theme.deep);
  polygon(ctx, [[x-16,headY-13],[x,headY-23],[x+16,headY-13]], theme.edge);
  box(ctx, x-6, headY-9, 12, 17, 2, lit ? '#ffeab1' : '#4f5667');
  line(ctx, x, headY-9, x, headY+7, theme.wood, 1.2);
  line(ctx, x-7, headY, x+7, headY, theme.wood, 2);
  if (lit) {
    const ring = (time % 2) / 2;
    circleStroke(ctx, x, headY-1, 15 + ring*17, theme.light + '44', 1);
  }
}

function lightPosts(ctx, state, theme, time, camera, ground) {
  const points = Object.entries(state.stage?.checkpoints || {});
  for (const [key, pos] of points) {
    if (!Number.isFinite(pos)) continue;
    const rank = ['entry','mid','boss'];
    const unlocked = rank.indexOf(state.checkpoint || 'entry') >= rank.indexOf(key);
    dockLamp(ctx, theme, pos-camera, ground, unlocked, false, time);
  }
  if (Number.isFinite(state.stage?.lamp)) dockLamp(ctx, theme, state.stage.lamp-camera, ground, state.lit, true, time);
}

function damageZone(ctx, rect, camera, color, time) {
  const x = rect.x - camera;
  const {y, w, h} = rect;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = color + '20';
  ctx.fillRect(x, y, w, h);
  for (let i = -h; i < w+h; i += 18) {
    const offset = (time*22) % 18;
    line(ctx, x+i+offset, y+h, x+i+h+offset, y, color + '50', 2);
  }
  ctx.restore();
  line(ctx, x,y+h,x+w,y+h,color+'bb', 2);
}

function activeZone(ctx, actor, camera, time) {
  const rect = actor.warning;
  const kind = actor.attack?.kind;
  const x = rect.x-camera;
  const {y,w,h} = rect;
  const water = kind === 'water' || kind === 'bolt';
  const beam = kind === 'beam';
  const tone = water ? '#a6f3f3' : beam ? '#fff0b3' : '#ffd29c';
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const fill = ctx.createLinearGradient(0, y, 0, y+h);
  fill.addColorStop(0, tone+'08');
  fill.addColorStop(.54, tone+'92');
  fill.addColorStop(1, tone+'32');
  ctx.fillStyle = fill;
  ctx.fillRect(x,y,w,h);
  if (water) {
    for (let i = 0; i < w; i += 15) {
      const crest = Math.sin(i*.2+time*17)*9;
      line(ctx,x+i,y+h,x+i+7,y+Math.max(3,18-crest),tone+'a2',3);
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(x,y+h*.6);
    ctx.quadraticCurveTo(x+w*.5,y+Math.max(1,h*.26),x+w,y+h*.46);
    ctx.strokeStyle = tone;
    ctx.lineWidth = beam ? Math.max(10,h*.23) : 4;
    ctx.stroke();
  }
  ctx.restore();
}

function gateBarrier(ctx, gate, camera, ground, time) {
  if (!gate) return;
  for (const worldX of [gate.start, gate.end]) {
    const x = worldX-camera;
    if (x < -45 || x > WIDTH+45) continue;
    const tall = 91;
    const top = ground-tall;
    ctx.fillStyle = '#efb68132';
    ctx.fillRect(x-8, top+13, 16, tall-13);
    line(ctx,x,top+9,x,ground,'#ffd79a9f',2);
    polygon(ctx,[[x,top-5],[x+8,top+7],[x,top+18],[x-8,top+7]],'#ffdda5');
    for (let n=0; n<4; n++) {
      const y = ground-((n*22+time*13)%81);
      line(ctx,x-5,y,x+5,y-4,'#ffd69a8c',1);
    }
  }
}

function drawFeedback(ctx, state, reduced) {
  const camera = state.cameraX || 0;
  for (const cue of state.feedback || []) {
    const {type, face = 1} = cue;
    const x = cue.x-camera;
    const y = cue.y;
    const done = Math.max(0, Math.min(1, 1 - cue.ttl/(cue.duration || .25)));
    ctx.save();
    ctx.globalAlpha = 1-done;
    if (type === 'swing' || type === 'pulse') {
      const isPulse = type === 'pulse';
      const length = isPulse ? 126 : 60;
      const tilt = isPulse ? .18 : .9;
      ctx.translate(x,y);
      ctx.scale(face === -1 ? -1 : 1,1);
      ctx.beginPath();
      ctx.ellipse(isPulse ? 20 : 5,0,length*(.7+.38*done),isPulse ? 27 : 42,tilt,-1.85,1.23);
      ctx.strokeStyle = isPulse ? '#c5fbf7' : '#ffe4ac';
      ctx.lineWidth = (isPulse ? 7 : 5) * (1-done) + 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(12,4,length*(.75+.4*done),isPulse ? 31 : 47,tilt,-1.8,1.16);
      ctx.strokeStyle = isPulse ? '#45d3cd84' : '#f6a9527c';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (['hit','armor','break','pulse-hit','hurt'].includes(type)) {
      const color = type === 'hurt' ? '#f39376' : type === 'pulse-hit' ? '#b5f6f5' : '#ffd68b';
      const radius = 9 + done * 24;
      if (!reduced) {
        for (let n=0; n<7; n++) {
          const a = n*2.399 + cue.x;
          const dx = Math.cos(a);
          const dy = Math.sin(a);
          line(ctx,x+dx*radius*.5,y+dy*radius*.45,x+dx*radius*1.2,y+dy*radius*.94,color,1+n%3);
        }
      }
      circleStroke(ctx,x,y,radius*.56,color,1.8);
    } else if (['oil','battery','light','phase','hook','checkpoint'].includes(type)) {
      const color = type === 'battery' || type === 'hook' ? '#9cf7ee' : '#ffda90';
      const radius = (type === 'light' ? 32 : 10) + done*(type === 'light' ? 83 : 30);
      circleStroke(ctx,x,y,radius,color,2.3);
      if (!reduced) for (let n=0; n<5; n++) {
        const a = n*2.4+done;
        ellipse(ctx,x+Math.cos(a)*radius*.64,y+Math.sin(a)*radius*.64,2,1.6,color);
      }
    } else if (!reduced && ['jump','land','dodge','hazard'].includes(type)) {
      const color = type === 'hazard' ? '#b7e1de' : '#d0c0b9';
      for (let n=0; n<6; n++) {
        const d = (5 + done*22)*(n-2.5)/2;
        ellipse(ctx,x+d,y-done*9-(n%2)*3,Math.max(1.5,5-3*done),2,color+'92');
      }
    }
    ctx.restore();
  }
}

function foreground(ctx, state, theme, time, reduced) {
  if (!reduced) {
    for (let i=0; i<49; i++) {
      const x = ((i * 131.4 - time * (65 + i%12) + 4040) % 1060 + 1060) % 1060 - 50;
      const y = (i * 93 + time * (210 + i%8)) % HEIGHT;
      const size = 5 + i%11;
      line(ctx,x,y,x-3,y+size,theme.gleam + (i%3 ? '37' : '62'));
    }
  }
  const vignette = ctx.createRadialGradient(480,260,262,480,260,545);
  vignette.addColorStop(0,'#131a2e00');
  vignette.addColorStop(1,'#12152767');
  ctx.fillStyle = vignette;
  ctx.fillRect(0,0,WIDTH,HEIGHT);

  const camera = state.cameraX || 0;
  // Cropped grasses frame the lower edge without covering actors or hazard lanes.
  for (let i = 0; i < 14; i++) {
    const worldX = i*213;
    const x = worldX-camera*1.23;
    if (x < -35 || x > WIDTH+35) continue;
    const h = 13+seeded(i+9)*22;
    const sway = reduced ? 0 : Math.sin(time*1.9+i)*3;
    polygon(ctx,[[x-13,HEIGHT],[x-22+sway,HEIGHT-h*.65],[x-7,HEIGHT-8]],theme.deep);
    polygon(ctx,[[x-4,HEIGHT],[x+1+sway,HEIGHT-h],[x+6,HEIGHT]],theme.deep);
    polygon(ctx,[[x+6,HEIGHT],[x+22+sway,HEIGHT-h*.75],[x+19,HEIGHT]],theme.horizon);
  }
}

export function createRenderer(canvas, {reducedMotion = false} = {}) {
  const ctx = canvas.getContext('2d');
  let size = canvas.getBoundingClientRect();
  if (typeof ResizeObserver === 'function') {
    const viewport = new ResizeObserver(([entry]) => { size = entry.contentRect; });
    viewport.observe(canvas);
  }
  const art = new Map([...BACKGROUNDS, ...Object.values(ACTORS).map(actor => actor.art), ...HERO_POSES, 'dau', 'pin']
    .map(name => [name, loadImage(name)]));
  const sprites = (type) => art.get(ACTORS[type]?.art)?.image;
  function heroSprite(actor, state, time) {
    const action = actor.action;
    let pose = null;
    if (state.lit && state.phase !== 'playing') pose = 'an-celebrate';
    else if (action === 'dodge') pose = 'an-dodge';
    else if (actor.rope || action === 'hook') pose = 'an-hook';
    else if (actor.stun > 0) pose = 'an-hurt';
    else if (actor.attack || action === 'pulse') pose = 'an-attack';
    else if (!actor.grounded) pose = 'an-jump';
    else if (Math.abs(actor.vx || 0) > 20) pose = Math.floor(time*9)%2 ? 'an-run-1' : 'an-run-2';
    const image = art.get(pose)?.image;
    return image?.naturalWidth ? image : sprites('an');
  }
  let ready = Promise.all([...art.values()].map(asset => asset.pending));
  // A delayed decorative image should never stop getting into the game.
  ready = Promise.race([ready, new Promise(resolve => setTimeout(resolve, 1800))]);

  return {
    ready,
    event() {
      // Effects live in state, keeping their lifetimes independent of refresh rate.
    },
    setReducedMotion(value) {
      reducedMotion = Boolean(value);
    },
    draw(state, alpha = 1) {
      if (!state?.stage || !state.hero || !ctx) return;
      const density = Math.min(1.6, globalThis.devicePixelRatio || 1);
      if (size.width > 0 && size.height > 0) {
        const w = Math.max(320, Math.round(size.width * density));
        const h = Math.max(180, Math.round(size.height * density));
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
      }
      const scale = Math.min(canvas.width / WIDTH, canvas.height / HEIGHT);
      const left = (canvas.width-WIDTH*scale)/2;
      const top = (canvas.height-HEIGHT*scale)/2;
      if (left > 1 || top > 1) {
        ctx.resetTransform();
        ctx.fillStyle = '#14252e';
        ctx.fillRect(0,0,canvas.width,canvas.height);
      }
      ctx.setTransform(scale, 0, 0, scale, left, top);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0,0,WIDTH,HEIGHT);
      ctx.clip();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const themeIndex = stageNumber(state);
      const theme = THEMES[themeIndex];
      const image = art.get(BACKGROUNDS[themeIndex]).image;
      const camera = state.cameraX || 0;
      const ground = state.stage.ground ?? 462;
      const motionTime = (state.time || 0) + Math.max(0, Math.min(1, alpha)) / 60;
      const time = reducedMotion ? 0 : motionTime;
      atmosphere(ctx, theme, state, image, !reducedMotion);
      lightPosts(ctx, state, theme, time, camera, ground);
      terrain(ctx, {x:0,y:ground,w:state.stage.width,h:33}, theme, camera, true);
      for (const p of state.stage.platforms || []) terrain(ctx,p,theme,camera);
      for (const p of state.hazards || []) hazard(ctx,p,camera,theme,time,ground);
      for (const item of state.stage.anchors || []) {
        const selected = state.hookTarget?.id === item.id;
        anchor(ctx, item, camera, selected, selected && state.hero.energy >= state.hookCost, time);
      }
      for (const item of state.pickups || []) if (!item.collected) {
        const image = art.get(item.type === 'oil' ? 'dau' : 'pin').image;
        const x = item.x-camera;
        if (x < -50 || x > WIDTH+50) continue;
        if (!image.naturalWidth) {
          pickup(ctx,item,camera,time);
          continue;
        }
        const y = item.y-6 + Math.sin(time*4+item.x)*2;
        const width = 36 * image.naturalWidth / image.naturalHeight;
        ellipse(ctx,x,item.y+1, 12, 3, '#191c30aa');
        ellipse(ctx,x,y-15,20,21,item.type==='oil' ? '#ffba6824' : '#9ce9e32b');
        ctx.drawImage(image,x-width/2,y-36,width,36);
      }

      gateBarrier(ctx,state.gate,camera,ground,time);
      const actors = [...(state.enemies || []), state.hero].sort((a,b) => a.y-b.y);
      for (const obj of actors) {
        if (obj.x < camera-190 || obj.x > camera+WIDTH+190 || obj.hp <= 0) continue;
        shadow(ctx,obj,camera,ground);
        if (obj.warning && obj.action === 'active') activeZone(ctx,obj,camera,time);
        else if (obj.warning) damageZone(ctx,obj.warning,camera,'#ffb76e',time);
      }
      rope(ctx,state,camera,time);
      for (const obj of actors) {
        if (obj.x < camera-190 || obj.x > camera+WIDTH+190 || (obj.hp <= 0 && obj !== state.hero)) continue;
        const hero = obj === state.hero;
        const image = hero ? heroSprite(obj,state,motionTime) : sprites(obj.type);
        animatedActor(ctx,obj,camera,time,image,reducedMotion,hero);
        if (!hero) {
          marker(ctx,obj,camera,obj.type === state.stage.boss?.type,reducedMotion,time);
          if (obj.type !== state.stage.boss?.type) actorMeter(ctx,obj,camera,ACTORS[obj.type]?.height || 72, 38);
        }
      }
      drawFeedback(ctx,state,reducedMotion);
      foreground(ctx,state,theme,time,reducedMotion);
      ctx.restore();
    }
  };
}
