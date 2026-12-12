// Original vector art for Tobirift: the winch and its operator share one
// surface coordinate space. Nothing on this layer participates in collisions.
const ink = '#29202b';
const skin = '#f3b37f';
const brass = '#df9b54';

function stroke(ctx, points, fill, edge = ink, width = 1.7) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (edge) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function oval(ctx, x, y, rx, ry, fill, edge = null, width = 1.5) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) { ctx.lineWidth = width; ctx.strokeStyle = edge; ctx.stroke(); }
}

function curve(ctx, path, fill, edge = ink, width = 1.6) {
  ctx.beginPath();
  for (const [method, ...args] of path) ctx[method](...args);
  if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function miner(ctx) {
  ctx.save();
  // Boots, trouser legs and a rolled work shirt.
  stroke(ctx, [[53, 4], [77, 3], [81, 22], [71, 23], [66, 13], [60, 24], [50, 23]], '#36536a');
  stroke(ctx, [[50, 20], [60, 21], [60, 27], [45, 27], [44, 24]], '#37262a');
  stroke(ctx, [[71, 20], [80, 21], [85, 25], [84, 28], [72, 28]], '#37262a');
  stroke(ctx, [[47, 26], [58, 26]], null, '#9d6a4e', 1);
  stroke(ctx, [[73, 27], [83, 27]], null, '#9d6a4e', 1);
  curve(ctx, [['moveTo',51,-13],['quadraticCurveTo',53,-22,67,-22],['quadraticCurveTo',80,-19,81,-8],['lineTo',78,8],['quadraticCurveTo',64,11,49,6]], '#c95e42');
  stroke(ctx, [[52,-14],[58,-13],[58,-4],[69,-4],[72,-15],[77,-14],[76,7],[51,8]], '#263d58');
  stroke(ctx, [[58,-1],[67,-1],[66,4],[59,4]], '#456880', null);
  oval(ctx, 56, -7, 1.6, 1.6, '#e8b45e');
  oval(ctx, 72, -7, 1.6, 1.6, '#e8b45e');
  stroke(ctx, [[51,10],[62,10]],null,'#62859a',1);
  stroke(ctx, [[72,11],[77,11]],null,'#62859a',1);
  // Far arm braces the casing to make the machine/character read as one rig.
  stroke(ctx, [[47,-16],[51,-9],[44,-3],[36,-8],[31,-11],[36,-15],[42,-11]], skin);
  stroke(ctx, [[50,-19],[55,-17],[51,-9],[43,-12]], '#e37b4c');
  // Face turned towards the shaft, with ear, beard and a clear brim silhouette.
  curve(ctx, [['moveTo',49,-37],['quadraticCurveTo',53,-47,65,-46],['quadraticCurveTo',78,-43,77,-32],['lineTo',79,-27],['quadraticCurveTo',75,-19,62,-19],['quadraticCurveTo',51,-20,50,-28],['lineTo',45,-31],['lineTo',49,-34]], skin);
  oval(ctx, 73, -30, 3.7, 4, '#dc886c', ink, 1);
  curve(ctx, [['moveTo',50,-29],['quadraticCurveTo',55,-22,60,-26],['quadraticCurveTo',64,-21,69,-26],['lineTo',72,-21],['quadraticCurveTo',66,-15,57,-18],['quadraticCurveTo',49,-20,49,-25]], '#6b3d33');
  stroke(ctx, [[51,-35],[56,-36]], null, '#703c34', 1.35);
  oval(ctx, 54, -32.5, 1.25, 1.55, ink);
  stroke(ctx, [[53,-25],[57,-24]], null, '#f9d0a0', 1.2);
  curve(ctx, [['moveTo',48,-38],['quadraticCurveTo',46,-48,57,-54],['quadraticCurveTo',72,-60,79,-48],['lineTo',82,-39]], '#efa53b');
  curve(ctx, [['moveTo',51,-43],['quadraticCurveTo',55,-54,67,-53],['quadraticCurveTo',63,-50,62,-42]], '#ffcf68', null);
  curve(ctx, [['moveTo',41,-40],['quadraticCurveTo',55,-43,64,-42],['lineTo',83,-41],['quadraticCurveTo',87,-40,84,-36],['quadraticCurveTo',63,-36,44,-35],['quadraticCurveTo',40,-36,41,-40]], '#ffd176');
  oval(ctx, 53, -42, 5.4, 4.2, '#72513f', ink);
  oval(ctx, 51, -43, 3.2, 2.7, '#ffe5a3');
  ctx.restore();
}

export function drawRigBack(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  oval(ctx, 18, 27, 70, 5, '#24222c69');
  const base = ctx.createLinearGradient(0, 17, 0, 29);
  base.addColorStop(0, '#b8764a');
  base.addColorStop(1, '#543135');
  stroke(ctx, [[-53, 19], [40, 19], [48, 26], [-54, 26]], base);
  stroke(ctx, [[-47, 22], [-25, 22], [-18, 24], [2, 24]], null, '#8e5a45', 1);
  stroke(ctx, [[-41,18],[-28,-23],[-16,-20],[-28,19]], '#975f41');
  stroke(ctx, [[25,19],[17,-24],[30,-25],[42,18]], '#8d563e');
  stroke(ctx, [[-38,15],[-27,-18]],null,'#d09562',2);
  stroke(ctx, [[30,-20],[38,15]],null,'#d09562',2);
  const housing = ctx.createLinearGradient(0, -24, 0, 17);
  housing.addColorStop(0, '#784738');
  housing.addColorStop(.48, '#543b42');
  housing.addColorStop(1, '#3d2b32');
  stroke(ctx, [[-32,-22],[-23,-30],[19,-30],[32,-21],[32,13],[24,18],[-30,18]], housing);
  stroke(ctx, [[-26,-20],[-22,-25],[20,-25],[27,-19]],null,'#d29461',2);
  stroke(ctx, [[-27,13],[24,13]],null,'#a16f58',1);
  for (const [px, py] of [[-25,-17],[23,-17],[-24,10],[23,10],[-43,22],[39,22]]) {
    oval(ctx, px, py, 1.9, 1.8, brass, '#643d37', .8);
  }
  oval(ctx, 0, 0, 20, 19, '#1f2631', '#d49251', 2.3);
  ctx.restore();
}

export function drawOperator(ctx, x, y, hook, reduced) {
  ctx.save();
  ctx.translate(x, y);
  miner(ctx);
  const working = hook && (hook.mode === 'out' || hook.mode === 'in');
  const angle = !working || reduced ? -.62 : (hook.mode === 'in' ? -1 : 1) * hook.length / 8;
  const endX = 30 + Math.cos(angle) * 10, endY = 7 + Math.sin(angle) * 10;
  oval(ctx, 30, 7, 6, 6, '#c78c58', ink, 1.7);
  stroke(ctx, [[30,7],[endX,endY]],null,ink,4);
  stroke(ctx, [[30,7],[endX,endY]],null,'#c9a28b',1.7);
  // Forearm tracks the hand crank without moving the player-visible pivot.
  stroke(ctx, [[73,-13],[76,-6],[67,1],[endX+4,endY+2],[endX,endY-2],[59,-6]], skin);
  stroke(ctx, [[74,-15],[78,-9],[73,-4],[65,-8]], '#dc754a');
  oval(ctx, endX+1, endY, 3.5, 2.8, '#f4be8c', ink, 1.1);
  // The rope drum and plate sit in front of the timber, centered on physics pivot.
  ctx.save();
  ctx.rotate(angle);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    stroke(ctx, [[-3,-16],[3,-16],[2.2,-10],[-2.2,-10]], '#c07348', ink, .6);
  }
  oval(ctx, 0, 0, 12.5, 12.5, '#da9752', ink);
  oval(ctx, 0, 0, 9.4, 9.4, '#394b55', '#f7c782', 1.7);
  stroke(ctx, [[-7,-1],[-2,-7],[6,-6]],null,'#a7c1c9',1.4);
  ctx.restore();
  oval(ctx, 0, 0, 4.1, 4.1, '#572e30', '#f4bc71', 1.4);
  ctx.restore();
}

export function drawCableAndClaw(ctx, x, y, point, angle, gripping) {
  ctx.save();
  stroke(ctx, [[x,y],[point.x,point.y]], null, '#281e26', 4.4);
  stroke(ctx, [[x,y],[point.x,point.y]], null, '#e8c795', 2);
  ctx.translate(point.x, point.y);
  ctx.rotate(-angle);
  const s = gripping ? .72 : 1;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side*s, 1);
    curve(ctx, [['moveTo',0,-1],['quadraticCurveTo',10,0,11,8],['quadraticCurveTo',11,15,4,16],['lineTo',2,13],['quadraticCurveTo',8,11,7,7],['quadraticCurveTo',6,4,0,4]], '#bacacf', '#233444', 1.25);
    stroke(ctx, [[4,2],[8,5],[9,9]],null,'#f3f7dc',1.05);
    ctx.restore();
  }
  oval(ctx, 0, .4, 5.5, 4.7, '#ca7947', '#3d2c32', 1.35);
  oval(ctx, 0, .4, 2, 2, '#ffe09a', '#654335', .9);
  ctx.restore();
}
