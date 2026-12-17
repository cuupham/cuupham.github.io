import { ENEMY_TYPES, HERO_MOVES, STAGES, UPGRADES } from './stages.js';

export { STAGES, UPGRADES };
export const VIEW = {width: 960, height: 540};
export const PULSE_COST = 35;
const CHECKPOINTS = ['entry', 'mid', 'boss'];
const never = -1e6;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

const tutorialSteps = [
  {key:'move', text:'Đi sang phải đến cọc đầu.'},
  {key:'jump', text:'Nhảy lên sàn gỗ. Bạn có thể rơi xuống từ mép sàn.'},
  {key:'hook', text:'Khi thấy vòng neo sáng, bấm Móc để đổi vị trí.'},
  {key:'attack', text:'Đứng gần phao và bấm Đánh. Bấm tiếp để nối đòn.'},
  {key:'dodge', text:'Né khi ngàm phao mở. Quét điện khi cần giãn khoảng cách.'},
];

function makeHero(x, y, energy, mode) {
  return {
    id:'an', type:'an', x, y, vx:0, vy:0, w:38, h:73, face:1, hp:100, maxHp:100,
    energy, maxEnergy:100, mode, action:'idle', actionTime:0, grounded:true, stun:0,
    invulnerable:0, dodgeCooldown:0, rope:null, combo:0, swingIndex:0,
    lastHit:never, lastGround:0, jumpUntil:never, dropUntil:never, attackUntil:never,
    hookUntil:never, pulseUntil:never,
    dodgeUntil:never, attack:null,
  };
}

function makeEnemy(type, x, y, id, hp) {
  const profile = ENEMY_TYPES[type];
  const maxHp = hp ?? profile.hp;
  return {
    id, type, x, y, vx:0, vy:0, w:profile?.w ?? 108, h:profile?.h ?? 122, face:-1,
    hp:maxHp, maxHp, armor:profile?.armor ?? 0, maxArmor:profile?.armor ?? 0,
    action:'idle', actionTime:0, stun:0, grounded:true, phase:1, boss:!profile,
    nextAttack:0.65, serial:0, warning:null, attack:null,
  };
}

function intersects(actor, rect) {
  return actor.x + actor.w / 2 > rect.x && actor.x - actor.w / 2 < rect.x + rect.w
    && actor.y > rect.y && actor.y - actor.h < rect.y + rect.h;
}

function attackBox(actor, reach, height, pad = 31, lift = 0) {
  return {
    x: actor.face === 1 ? actor.x - pad : actor.x + pad - reach,
    y: actor.y - lift - height, w:reach, h:height,
  };
}

function warningFor(enemy, hero, ground) {
  if (!enemy.boss) {
    const {reach, damage, delay, active, recover} = ENEMY_TYPES[enemy.type];
    return {
      box:attackBox(enemy, reach, enemy.type === 'vit' ? 62 : 54),
      damage, delay, active, recover, kind:enemy.type === 'vit' ? 'bolt' : 'sweep',
    };
  }
  const phase = enemy.phase;
  const alternate = enemy.serial % 2 === 1;
  if (enemy.type === 'toi' && !alternate) {
    return {
      box:attackBox(enemy, 183, 93, 52), damage:19, delay:0.62,
      active:0.22, recover:0.94, kind:'sweep',
    };
  }
  if (enemy.type === 'cong' && !alternate) {
    return {
      box:attackBox(enemy, phase >= 2 ? 302 : 232, 73, 59), damage:20,
      delay:0.68, active:0.35, recover:1.2, kind:'water',
    };
  }
  if (enemy.type === 'den' && alternate) {
    return {
      box:attackBox(enemy, 338, phase === 3 ? 111 : 84, 49, phase > 1 ? 32 : 1),
      damage:19, delay:0.78, active:0.32, recover:1.55, kind:'beam',
    };
  }
  const width = enemy.type === 'den' ? [0, 149, 176, 205][phase] : 152;
  return {
    box:{x:hero.x - width / 2, y:ground - 78, w:width, h:78},
    damage:enemy.type === 'den' ? 16 : 17,
    delay:enemy.type === 'den' && phase === 3 ? 0.90 : 0.7, active:0.3,
    recover:enemy.type === 'den' ? 1.55 : 1.05, kind:enemy.type === 'cong' ? 'water' : 'impact',
  };
}

function hazardState(hazard, ground, t) {
  const sample = (t + hazard.offset) % hazard.period;
  const status = sample < 0.72 ? 'warning' : sample < 1.32 ? 'active' : 'idle';
  return {...hazard, status, y:ground - 37, h:37};
}

export function createGame({snapshot, mode = 'standard', onEvent = () => {}, practice = false} = {}) {
  const campaign = {
    runId:snapshot?.runId ?? globalThis.crypto.randomUUID(), schemaVersion:1,
    contentVersion:1, stageNo:clamp(snapshot?.stageNo ?? 1, 1, 3),
    gate:snapshot?.gate ?? 'entry', upgrade1:snapshot?.upgrade1 ?? null,
    upgrade2:snapshot?.upgrade2 ?? null, cleared:Boolean(snapshot?.cleared),
    activeMs:snapshot?.activeMs ?? 0, deaths:snapshot?.deaths ?? 0,
    bestCombo:snapshot?.bestCombo ?? 0,
  };
  if (!CHECKPOINTS.includes(campaign.gate)) campaign.gate = 'entry';

  const assists = mode === 'assist';
  const state = {mode, practice, stage:null};
  const cues = [];
  const seen = new Set();
  let quietSince = 0;

  function emit(type, payload) {
    cues.push({type, ...payload});
  }

  function effect(type, x, y, extra = {}) {
    const duration = extra.duration ?? 0.34;
    const effectPayload = {x, y, face:state.hero.face, ...extra, duration};
    state.feedback.push({type, ...effectPayload, ttl:duration});
    if (state.feedback.length > 50) state.feedback.shift();
    emit(type, effectPayload);
  }

  function transition(actor, action) {
    if (actor.action !== action) {
      actor.action = action;
      actor.actionTime = 0;
    }
  }

  function snapshotFor(gate = campaign.gate) {
    return {
      ...campaign, gate, activeMs:Math.min(604800000, Math.round(state.activeMs)),
      deaths:Math.min(10000, state.deaths), bestCombo:Math.min(10000, state.bestCombo),
    };
  }

  function init() {
    const stage = STAGES[campaign.stageNo - 1];
    const checkpoint = practice ? 'boss' : campaign.gate;
    const x = stage.checkpoints[checkpoint];
    const energy = 50 + (campaign.upgrade2 === 'reserve_cell' ? 10 : 0);
    Object.assign(state, {
      stage, stageNo:campaign.stageNo, checkpoint, phase:'playing', lit:false, time:0,
      activeMs:campaign.activeMs, deaths:campaign.deaths, bestCombo:campaign.bestCombo,
      hero:makeHero(x, stage.ground, energy, mode), enemies:[], feedback:[],
      pickups:stage.pickups.map(item => ({...item, collected:item.x < x})),
      hazards:stage.hazards.map(hazard => hazardState(hazard, stage.ground, 0)),
      gate:null, remaining:0, hookTarget:null, hookCost:campaign.upgrade1 === 'light_spool' ? 15 : 20, boss:null,
      cameraX:clamp(x - 350, 0, stage.width - VIEW.width),
      clearedGates:new Set(stage.gates.filter(gate => gate.start < x).map(gate => gate.id)),
      tutorial:campaign.stageNo === 1 && checkpoint === 'entry' && !practice
        ? {step:0, text:tutorialSteps[0].text, done:false}
        : {step:tutorialSteps.length, text:'', done:true},
    });
    quietSince = 0;
    seen.clear();
    cues.length = 0;
    if (campaign.cleared && !practice) {
      state.phase = 'won';
      state.lit = true;
    }
  }

  function checkpoint(gate) {
    if (practice || CHECKPOINTS.indexOf(gate) <= CHECKPOINTS.indexOf(campaign.gate)) return;
    Object.assign(campaign, snapshotFor(gate));
    state.checkpoint = gate;
    state.hero.hp = 100;
    state.hero.energy = Math.max(state.hero.energy, 50 + (campaign.upgrade2 === 'reserve_cell' ? 10 : 0));
    effect('checkpoint', state.hero.x, state.hero.y - 18, {snapshot:snapshotFor()});
  }

  function updateTutorial() {
    const {tutorial, hero} = state;
    if (tutorial.done) return;
    const lesson = tutorialSteps[tutorial.step];
    if (!seen.has(lesson.key) && hero.x < [275, 390, 580, 730, 800][tutorial.step]) return;
    const step = tutorial.step + 1;
    const done = step === tutorialSteps.length;
    state.tutorial = {step, done, text:done ? '' : tutorialSteps[step].text};
    emit('tutorial', state.tutorial);
  }

  function bounds() {
    const {gate, stage} = state;
    return gate ? [gate.start - 135, gate.end - 17] : [24, stage.width - 24];
  }

  function chooseAnchor(hero, dir) {
    const [lo, hi] = bounds();
    const max = assists ? 285 : 250;
    let forward = null;
    let closest = null;
    let forwardDistance = Infinity;
    let closestDistance = Infinity;
    for (const anchor of state.stage.anchors) {
      if (anchor.x < lo || anchor.x > hi || anchor.y > hero.y - 56) continue;
      const dx = anchor.x - hero.x;
      const dy = anchor.y - hero.y + 38;
      const distance = dx * dx + dy * dy;
      if (distance > max * max) continue;
      if (distance < closestDistance || (distance === closestDistance && anchor.id < closest.id)) {
        closest = anchor;
        closestDistance = distance;
      }
      if (dx * dir < -30) continue;
      if (distance < forwardDistance || (distance === forwardDistance && anchor.id < forward.id)) {
        forward = anchor;
        forwardDistance = distance;
      }
    }
    return forward ?? closest;
  }

  function updateHero(dt, input) {
    const {hero, stage, time} = state;
    const dir = Number(Boolean(input.right)) - Number(Boolean(input.left));
    hero.actionTime += dt;
    hero.invulnerable = Math.max(0, hero.invulnerable - dt);
    hero.stun = Math.max(0, hero.stun - dt);
    hero.dodgeCooldown = Math.max(0, hero.dodgeCooldown - dt);
    if (time - hero.lastHit > 0.9) hero.combo = 0;
    if (hero.grounded) hero.lastGround = time;
    if (input.jump) hero.jumpUntil = time + 0.1;
    if (input.dodge) hero.dodgeUntil = time + 0.16;
    if (input.hook && !hero.rope) hero.hookUntil = time + 0.16;
    if (input.pulse && !hero.rope) hero.pulseUntil = time + 0.16;
    if (input.attack) {
      seen.add('attack');
      hero.attackUntil = time + 0.17;
    }
    if (dir) seen.add('move');

    const inMove = hero.attack;
    const finalRecovery = inMove && hero.actionTime >= inMove.startup + inMove.active + inMove.recover - 0.10;
    if (!hero.stun && dir && hero.action !== 'dodge' && !hero.rope && !hero.attack) hero.face = dir;
    if (!hero.stun && hero.dodgeUntil >= time && !hero.dodgeCooldown && !hero.rope && (!inMove || finalRecovery)) {
      hero.attack = null;
      hero.dodgeCooldown = 0.65;
      hero.dodgeUntil = never;
      hero.attackUntil = never;
      hero.face = dir || hero.face;
      transition(hero, 'dodge');
      effect('dodge', hero.x, hero.y - 21);
      seen.add('dodge');
    }
    const dodging = hero.action === 'dodge' && hero.actionTime < 0.24;
    state.hookTarget = chooseAnchor(hero, dir || hero.face);
    if (!hero.stun && !dodging && !hero.attack && !hero.rope && hero.hookUntil >= time) {
      hero.hookUntil = never;
      const anchor = state.hookTarget;
      const price = state.hookCost;
      if (anchor && hero.energy >= price) {
        hero.energy -= price;
        hero.pulseUntil = never;
        hero.rope = anchor;
        hero.grounded = false;
        hero.face = anchor.x >= hero.x ? 1 : -1;
        transition(hero, 'hook');
        effect('hook', hero.x, hero.y - 41, {targetX:anchor.x, targetY:anchor.y});
        seen.add('hook');
      } else {
        effect('hook-miss', hero.x, hero.y - 41, {reason:anchor ? 'energy' : 'range'});
      }
    }
    if (hero.rope) {
      const target = hero.rope;
      const destinationY = target.y + 63;
      const dx = target.x - hero.x;
      const dy = destinationY - hero.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const fraction = Math.min(1, 690 * dt / distance);
      hero.x += dx * fraction;
      hero.y += dy * fraction;
      if (hero.stun || distance < 8 || hero.actionTime >= 0.28 || (hero.actionTime >= 0.2 && input.jump)) {
        const jumpOff = hero.jumpUntil >= time && !hero.stun;
        hero.jumpUntil = never;
        hero.vy = jumpOff ? -250 : 24;
        hero.rope = null;
        transition(hero, jumpOff ? 'jump' : 'fall');
      }
      return;
    }

    if (!hero.stun && !dodging && !hero.attack && hero.jumpUntil >= time && time - hero.lastGround <= 0.1) {
      const drop = input.down && hero.y < stage.ground - 5;
      hero.jumpUntil = never;
      hero.lastGround = never;
      hero.vy = drop ? 110 : -485;
      hero.dropUntil = drop ? time + 0.25 : never;
      hero.grounded = false;
      transition(hero, drop ? 'fall' : 'jump');
      effect('jump', hero.x, hero.y - 8);
      seen.add('jump');
    }
    if (!hero.stun && !dodging && !hero.attack && hero.pulseUntil >= time) {
      hero.pulseUntil = never;
      if (hero.energy >= PULSE_COST) {
        hero.energy -= PULSE_COST;
        hero.attack = {damage:24, startup:0.18, active:0.13, recover:0.27, reach:170, pulse:true, hit:new Set()};
        transition(hero, 'pulse');
      } else {
        emit('pulse-miss', {reason:'energy'});
      }
    }
    if (!hero.stun && !dodging && !hero.attack && hero.attackUntil >= time) startSwing(hero);

    if (hero.attack) {
      const {attack, actionTime} = hero;
      if (actionTime >= attack.startup && !attack.fired) {
        attack.fired = true;
        effect(attack.pulse ? 'pulse' : 'swing', hero.x, hero.y - 39, {reach:attack.reach});
      }
      if (actionTime >= attack.startup && actionTime < attack.startup + attack.active) strike(hero);
      if (actionTime >= attack.startup + attack.active + attack.recover) {
        if (!attack.hit.size) hero.combo = 0;
        hero.lastSwingEnd = time;
        hero.attack = null;
        transition(hero, hero.grounded ? 'idle' : 'fall');
      }
    }

    const [lo, hi] = bounds();
    hero.vx = hero.stun ? hero.vx * Math.exp(-dt * 8)
      : dodging ? hero.face * 434 : dir * (hero.attack ? 75 : 210);
    hero.x = clamp(hero.x + hero.vx * dt, lo, hi);
    const previous = hero.y;
    hero.vy += 1320 * dt;
    hero.y += hero.vy * dt;
    let floor = stage.ground;
    if (hero.vy >= 0 && hero.dropUntil < time) {
      for (const platform of stage.platforms) {
        if (hero.x + 7 >= platform.x && hero.x - 7 <= platform.x + platform.w
          && previous <= platform.y + 0.5) floor = Math.min(floor, platform.y);
      }
    }
    const wasGrounded = hero.grounded;
    hero.grounded = hero.vy >= 0 && hero.y >= floor;
    if (hero.grounded) {
      hero.y = floor;
      hero.vy = 0;
      hero.lastGround = time;
      if (!wasGrounded && !hero.stun) {
        effect('land', hero.x, hero.y - 2);
        if (!hero.attack && !dodging) transition(hero, 'land');
      }
    }
    if (hero.stun || hero.attack || dodging) return;
    if (hero.grounded && hero.action === 'land' && hero.actionTime < 0.09 && !dir) return;
    transition(hero, hero.grounded ? (dir ? 'run' : 'idle') : (hero.vy < 0 ? 'jump' : 'fall'));
  }

  function startSwing(hero) {
    const previous = state.time - (hero.lastSwingEnd ?? never) <= 0.32;
    hero.swingIndex = previous ? (hero.swingIndex + 1) % HERO_MOVES.length : 0;
    const move = HERO_MOVES[hero.swingIndex];
    const bonus = campaign.upgrade1 === 'heavy_staff' && hero.swingIndex === 2 ? 4 : 0;
    hero.attack = {...move, damage:move.damage + bonus, hit:new Set()};
    hero.attackUntil = never;
    hero.action = 'attack';
    hero.actionTime = 0;
  }

  function strike(hero) {
    const {attack} = hero;
    const box = attackBox(hero, attack.reach, attack.pulse ? 98 : 81, 24);
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0 || enemy.action === 'phase' || attack.hit.has(enemy.id) || !intersects(enemy, box)) continue;
      if (attack.hit.size === 0) {
        hero.combo += 1;
        hero.lastHit = state.time;
        state.bestCombo = Math.max(hero.combo, state.bestCombo);
        if (!attack.pulse) hero.energy = Math.min(hero.maxEnergy, hero.energy + 7);
      }
      attack.hit.add(enemy.id);
      if (enemy.armor > 0) {
        enemy.armor = Math.max(0, enemy.armor - (attack.pulse ? 2 : 1));
        effect(enemy.armor ? 'armor' : 'break', enemy.x, enemy.y - 29);
        if (enemy.armor) continue;
      }
      const vulnerable = enemy.action === 'recover' || !enemy.boss;
      const damage = vulnerable ? attack.damage : Math.ceil(attack.damage * 0.55);
      enemy.hp = Math.max(0, enemy.hp - damage);
      effect(attack.pulse ? 'pulse-hit' : 'hit', enemy.x, enemy.y - enemy.h * 0.58, {damage, heavy:attack.pulse || hero.swingIndex === 2});
      if (enemy.hp <= 0) {
        transition(enemy, 'down');
        enemy.warning = null;
        enemy.attack = null;
        if (enemy.boss) emit('boss-down', {boss:state.stage.boss.name});
      } else if (!enemy.boss && enemy.action !== 'active') {
        enemy.stun = attack.pulse ? 0.38 : 0.16;
        if (enemy.action !== 'windup') {
          enemy.nextAttack = Math.max(enemy.nextAttack, state.time + 0.24);
          transition(enemy, 'hurt');
        }
      }
    }
  }

  function damageHero(amount, x) {
    const {hero,time} = state;
    if (hero.invulnerable > 0 || (hero.action === 'dodge' && hero.actionTime >= 0.04 && hero.actionTime <= 0.17)) return;
    hero.hp = Math.max(0, hero.hp - Math.round(amount * (assists ? 0.75 : 1)));
    hero.invulnerable = 0.5 + (campaign.upgrade2 === 'guard_sole' ? 0.08 : 0);
    hero.stun = 0.31;
    hero.vx = (hero.x < x ? -1 : 1) * 214;
    hero.lastHit = never;
    hero.combo = 0;
    hero.attack = null;
    hero.attackUntil = never;
    hero.hookUntil = never;
    hero.pulseUntil = never;
    hero.rope = null;
    transition(hero, hero.hp ? 'hurt' : 'down');
    effect('hurt', hero.x, hero.y - hero.h * 0.54);
    quietSince = time;
  }

  function changeBossPhase(enemy) {
    const ratio = enemy.hp / enemy.maxHp;
    const threshold = enemy.type === 'den' ? [0.7, 0.35][enemy.phase - 1]
      : enemy.phase === 1 ? (enemy.type === 'toi' ? 0.55 : 0.60) : null;
    if (threshold == null || ratio > threshold) return false;
    enemy.phase += 1;
    enemy.attack = null;
    enemy.warning = null;
    transition(enemy, 'phase');
    effect('phase', enemy.x, enemy.y - 84, {phase:enemy.phase, boss:state.stage.boss.name, duration:0.85});
    if (enemy.type === 'den' && enemy.phase === 2) {
      state.enemies.push(makeEnemy('phao', state.gate.start - 67, state.stage.ground, 'boss-support'));
    }
    return true;
  }

  function updateEnemy(enemy, dt) {
    const {hero,time} = state;
    enemy.actionTime += dt;
    enemy.stun = Math.max(0, enemy.stun - dt);
    if (enemy.hp <= 0) return;
    if (enemy.action === 'phase') {
      if (enemy.actionTime >= 0.85) {
        enemy.nextAttack = time + 0.42;
        transition(enemy, 'idle');
      }
      return;
    }
    if (enemy.boss && changeBossPhase(enemy)) return;
    if (enemy.action === 'windup') {
      if (enemy.actionTime >= enemy.attack.delay) {
        transition(enemy, 'active');
        effect('hazard', enemy.x, enemy.y, {kind:enemy.attack.kind, ...enemy.warning, duration:enemy.attack.active});
      }
      return;
    }
    if (enemy.action === 'active') {
      if (intersects(hero, enemy.warning)) damageHero(enemy.attack.damage, enemy.x);
      if (enemy.actionTime >= enemy.attack.active) {
        enemy.warning = null;
        transition(enemy, 'recover');
      }
      return;
    }
    if (enemy.action === 'recover') {
      if (enemy.actionTime >= enemy.attack.recover) {
        enemy.attack = null;
        enemy.nextAttack = time + (enemy.boss ? 0.36 : 0.54);
        transition(enemy, 'idle');
      }
      return;
    }
    if (enemy.stun > 0) return;
    const distance = Math.abs(hero.x - enemy.x);
    const profile = ENEMY_TYPES[enemy.type];
    const [lo, hi] = bounds();
    enemy.face = hero.x < enemy.x ? -1 : 1;
    let target = enemy.boss ? 132 : profile.reach - 31;
    if (enemy.boss && enemy.type === 'den') target = 173;
    if (distance > target) {
      enemy.vx = enemy.face * (profile?.speed ?? 76);
      enemy.x = clamp(enemy.x + enemy.vx * dt, lo + 15, hi - 15);
      transition(enemy, 'run');
    } else {
      enemy.vx = 0;
      transition(enemy, 'idle');
    }
    const occupied = state.enemies.filter(actor => actor.action === 'windup' || actor.action === 'active').length;
    if (time < enemy.nextAttack || distance > target + 22 || occupied >= (enemy.boss ? 2 : (state.boss?.hp > 0 ? 1 : 2))) return;
    if (hero.y < enemy.y - 46 && !enemy.boss) return;
    enemy.attack = warningFor(enemy, hero, state.stage.ground);
    if (assists) enemy.attack.delay *= 1.3;
    enemy.warning = enemy.attack.box;
    enemy.serial += 1;
    transition(enemy, 'windup');
    emit('warning', {x:enemy.x, y:enemy.y, actor:enemy.type, id:enemy.id, kind:enemy.attack.kind});
  }

  function updateEncounter() {
    const {stage,hero} = state;
    if (state.gate?.id === 'boss') {
      if (state.boss.hp > 0) return;
      state.enemies.filter(enemy => enemy.hp > 0).forEach(enemy => {
        enemy.hp = 0;
        enemy.warning = null;
        enemy.attack = null;
        transition(enemy, 'down');
      });
      state.gate = null;
      if (practice) finish();
      return;
    }
    if (state.gate) {
      if (state.enemies.some(enemy => enemy.hp > 0)) return;
      state.clearedGates.add(state.gate.id);
      emit('gate-clear', {id:state.gate.id});
      state.gate = null;
    }
    if (hero.x >= stage.checkpoints.mid) checkpoint('mid');
    if (hero.x >= stage.checkpoints.boss) checkpoint('boss');
    if (hero.x >= stage.boss.start && !state.boss) {
      state.gate = {id:'boss', start:stage.boss.start, end:stage.width - 32};
      state.boss = makeEnemy(stage.boss.type, stage.boss.x, stage.ground, 'boss', stage.boss.hp);
      state.boss.nextAttack = state.time + 0.88;
      state.enemies = [state.boss];
      emit('boss-start', {boss:stage.boss.name});
      return;
    }
    const gate = stage.gates.find(entry => hero.x >= entry.start && !state.clearedGates.has(entry.id));
    if (gate) {
      state.gate = gate;
      state.enemies = gate.enemies.map(([type, x], i) => {
        const enemy = makeEnemy(type, x, stage.ground, gate.id + '-' + i);
        enemy.nextAttack = state.time + (i * 0.31 + 0.62);
        return enemy;
      });
      emit('gate', {id:gate.id, enemyTypes:gate.enemies.map(([type]) => type)});
    }
    if (state.boss?.hp === 0 && hero.x >= stage.lamp - 25) finish();
  }

  function finish() {
    const final = campaign.stageNo === STAGES.length || practice;
    state.lit = true;
    if (final && !practice) campaign.cleared = true;
    effect('light', state.stage.lamp, state.stage.ground - 83);
    state.phase = final ? 'won' : 'upgrade';
    emit(final ? 'victory' : 'upgrade', {snapshot:snapshotFor(), practice, upgrades:UPGRADES[campaign.stageNo - 1]});
  }

  function updateScenery() {
    const {hero, stage} = state;
    state.hazards = stage.hazards.map((hazard, i) => {
      const current = hazardState(hazard, stage.ground, state.time);
      if (current.status === 'warning' && state.hazards[i]?.status !== 'warning'
        && Math.abs(hero.x - hazard.x) < 470) emit('warning', {...current, kind:'water'});
      if (current.status === 'active' && intersects(hero, current)) damageHero(hazard.damage, hazard.x + hazard.w / 2);
      return current;
    });
    for (const pickup of state.pickups) {
      if (pickup.collected || Math.abs(hero.x - pickup.x) > 35 || Math.abs(hero.y - pickup.y) > 28) continue;
      if ((pickup.type === 'oil' && hero.hp >= 100) || (pickup.type === 'battery' && hero.energy >= 100)) continue;
      pickup.collected = true;
      if (pickup.type === 'oil') hero.hp = Math.min(100, hero.hp + 30);
      else hero.energy = Math.min(100, hero.energy + 35);
      effect(pickup.type, pickup.x, pickup.y - 15);
    }
  }

  function step(dt, input = {}) {
    if (state.phase !== 'playing') return;
    state.time += dt;
    state.activeMs += dt * 1000;
    for (const effect of state.feedback) effect.ttl -= dt;
    state.feedback = state.feedback.filter(effect => effect.ttl > 0);
    updateHero(dt, input);
    updateScenery();
    for (const enemy of state.enemies) updateEnemy(enemy, dt);
    if (state.hero.hp <= 0) {
      state.deaths += 1;
      state.phase = 'lost';
      emit('loss', {snapshot:snapshotFor(), practice});
    } else {
      updateEncounter();
      updateTutorial();
    }
    state.remaining = state.enemies.filter(enemy => enemy.hp > 0).length;
    if (state.remaining) quietSince = state.time;
    else if (state.time - quietSince >= 4 && state.hero.energy < 35) {
      state.hero.energy = Math.min(35, state.hero.energy + 8 * dt);
    }
    const focus = clamp(state.hero.x - (state.hero.face > 0 ? 382 : 525), 0, state.stage.width - VIEW.width);
    state.cameraX += (focus - state.cameraX) * (1 - Math.exp(-dt * 7));
    for (const cue of cues.splice(0)) onEvent(cue);
  }

  function retry() {
    Object.assign(campaign, snapshotFor());
    init();
  }

  function nextStage(upgrade) {
    if (state.phase !== 'upgrade') return false;
    const choices = UPGRADES[campaign.stageNo - 1];
    if (!choices.some(choice => choice.id === upgrade)) return false;
    Object.assign(campaign, snapshotFor());
    if (campaign.stageNo === 1) campaign.upgrade1 = upgrade;
    else campaign.upgrade2 = upgrade;
    campaign.stageNo += 1;
    campaign.gate = 'entry';
    init();
    onEvent({type:'checkpoint', snapshot:snapshotFor(), x:state.hero.x, y:state.hero.y});
    return true;
  }

  init();
  return {state, step, retry, nextStage, getSnapshot:snapshotFor};
}
