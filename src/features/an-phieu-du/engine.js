import { attackBounds, ENEMIES } from './enemies.js';

export const GROUND = 440;
export const VIEW_WIDTH = 960;

const DODGE_DURATION = .22;
const DODGE_DIRECTION_GRACE = .05;

export const SETS = {
  sword: { reach: 98, damage: 22, recovery: .29 },
  shield: { reach: 75, damage: 18, recovery: .35 },
  katana: { reach: 118, damage: 26, recovery: .39 },
  wind: { reach: 205, damage: 16, recovery: .48 },
};
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const near = (a, b, x, y) => Math.abs(a.x - b.x) <= x && Math.abs(a.y - b.y) <= y;

function resolveHeroPose({ hero, ropeProgress, dodge, attackAge, stateTime, ropeReleasedAt, landedAt }) {
  if (hero.rope) return ropeProgress < .22 ? 'cast' : ropeProgress < .68 ? 'swing' : 'tuck';
  if (dodge > 0) return dodge > .18 ? 'duck' : dodge > .06 ? 'slide' : 'brake';
  if (hero.action === 'attack' && attackAge < .14) return attackAge < .065 ? 'strike' : 'recover';
  if (!hero.grounded) {
    if (stateTime - ropeReleasedAt < .065) return 'vault';
    return hero.vy < -310 ? 'launch' : hero.vy < 95 ? 'rise' : 'fall';
  }
  if (stateTime - landedAt < .085) return 'land';
  return hero.action === 'attack' ? 'guard' : null;
}

const OBJECTIVE_COMPLETION_HANDLERS = {
  hook: ({ state, hero }) => Boolean(state.linked.length && !hero.rope),
  rescue: ({ objective, state, hero, atTarget, down, effect, target }) => {
    if (!state.linked.length || hero.rope || !atTarget || !down('interact')) return false;
    state.rescued += 1;
    effect('signal', target.x, target.y - 30);
    return state.rescued === objective.rescue.length;
  },
  interact: ({ atTarget, input }) => Boolean(atTarget && input.interact),
  signal: ({ atTarget, input, state }) => Boolean(atTarget && input.interact && state.signal === 'green'),
  special: ({ readySpecial, atTarget, assist, input, down, state, effect, target }) => {
    if (!readySpecial || !atTarget || !(assist ? input.special : down('special')) || state.signal !== 'green') {
      return false;
    }
    effect('special', target.x, target.y);
    return true;
  },
};

function checkObjectiveComplete(ctx) {
  return Boolean(OBJECTIVE_COMPLETION_HANDLERS[ctx.objective.action]?.(ctx));
}

export function createGame(level, { checkpoint = 0, mode = 'assist', gear = 'sword' } = {}) {
  const objective = level.steps[checkpoint];
  if (!objective) throw new RangeError('Unknown checkpoint');
  const assist = mode === 'assist';
  const hero = {
    x: objective.spawn?.x ?? 90, y: objective.spawn?.y ?? GROUND,
    vx: 0, vy: 0, face: 1, hp: 100, maxHp: 100, energy: 50,
    grounded: true, gear: SETS[gear] ? gear : 'sword', action: 'idle',
    rope: null, immunity: 0, runDistance: 0, pose: null, swing: null,
  };
  const enemies = (objective.enemies ?? []).map((enemy, id) => {
    const profile = ENEMIES[enemy.type];
    const maxHp = enemy.hp;
    return {
      ...enemy, id, y: enemy.y ?? GROUND, hp: maxHp, maxHp, profile,
      face: -1, action: 'idle', timer: .38 + id * .23, duration: 0,
      warning: 0, moveIndex: 0, attack: null, stride: 0, hurtTime: 0, defeatTime: 0,
    };
  });
  const state = {
    level, objective, hero, enemies, checkpoint, mode, phase: 'playing',
    camera: 0, time: 0, signal: 'red', anchor: null, linked: [], hookIndex: 0,
    effects: [], lastDamage: null, message: objective.hint ?? '', rescued: 0,
  };
  const anchors = objective.anchors ?? [];
  const wanted = objective.action === 'special' ? (objective.sequence ?? anchors.map(a => a.id)) : [];
  const platforms = objective.platforms ?? [];
  let cooldown = 0;
  let dodge = 0;
  let dodgeDirectionLocked = false;
  let attackStarted = -Infinity;
  let movingStrike = null;
  let landedAt = -Infinity;
  let ropeReleasedAt = -Infinity;
  let ropeTime = 0;
  let ropeDistance = 0;
  let ropeProgress = 0;
  let jumpBuffer = 0;
  let coyote = .1;
  let flourish = 0;
  let last = {};
  let stageClock = 0;

  function effect(kind, x = hero.x, y = hero.y - 24) {
    state.effects.push({ kind, x, y, ttl: .34 });
  }
  function damage(enemy, amount) {
    const armored = enemy.profile.boss && (enemy.action === 'windup' || enemy.action === 'strike');
    const exposed = enemy.profile.boss && enemy.action === 'recover';
    const applied = Math.ceil(amount * (armored ? .48 : exposed ? 1.25 : 1));
    const feedback = armored ? 'hit-armor' : exposed ? 'hit-core' : 'hit';
    const impactDirection = Math.sign(enemy.x - hero.x) || hero.face;
    enemy.hp = Math.max(0, enemy.hp - applied);
    enemy.hurtTime = .16;
    enemy.impactDirection = impactDirection;
    enemy.impactStrength = armored ? .28 : exposed ? 1 : .7;
    if (!enemy.hp) {
      enemy.warning = 0;
      enemy.attack = null;
      enemy.action = 'defeat';
      enemy.defeatTime = .42;
    }
    hero.energy = Math.min(100, hero.energy + 10);
    effect(feedback, enemy.x, enemy.y - 32);
    state.effects.at(-1).face = impactDirection;
  }
  function hurt(sourceX, amount, source) {
    if (hero.immunity > 0 || dodge > 0) return;
    if (hero.gear === 'shield' && hero.action === 'attack' && (sourceX - hero.x) * hero.face >= 0) {
      effect('guard');
      return;
    }
    const damage = Math.min(hero.hp, assist ? Math.ceil(amount * .53) : amount);
    if (!damage) return;
    hero.hp -= damage;
    state.lastDamage = { source, amount: damage, time: state.time };
    hero.immunity = .65;
    effect('hurt');
  }
  function useAnchor(anchor) {
    hero.rope = anchor;
    hero.action = 'hook';
    hero.grounded = false;
    hero.face = anchor.x < hero.x ? -1 : 1;
    ropeTime = .44;
    ropeDistance = Math.hypot(anchor.x - hero.x, anchor.y + 43 - hero.y);
    ropeProgress = 0;
    effect('hook', anchor.x, anchor.y);
    if (anchor.id === objective.anchor) state.linked = [anchor.id];
    if (anchor.id === wanted[state.linked.length]) state.linked.push(anchor.id);
    state.hookIndex = state.linked.length;
  }
  function move(dt, dir, down) {
    if (hero.rope) {
      const anchor = hero.rope;
      const dx = anchor.x - hero.x;
      const dy = anchor.y + 43 - hero.y;
      const distance = Math.hypot(dx, dy);
      const travel = dt * 1000;
      const fraction = travel / Math.max(travel, distance);
      hero.x += dx * fraction;
      hero.y += dy * fraction;
      ropeTime -= dt;
      // Releasing below a one-way platform can send An back down through it.
      if (distance <= travel || ropeTime <= 0) {
        hero.rope = null;
        hero.action = 'jump';
        hero.vy = -120;
        ropeReleasedAt = state.time;
        flourish = .7;
      } else {
        ropeProgress = 1 - (distance - travel) / ropeDistance;
      }
      return;
    }

    const wasGrounded = hero.grounded;
    const onIce = hero.grounded && (objective.hazards ?? []).some(h => h.type === 'ice'
      && hero.x >= h.x && hero.x <= h.x + h.w && hero.y >= h.y && hero.y <= h.y + h.h);
    if (dir && dodge <= 0) hero.face = dir;
    const velocity = dodge > 0 ? hero.face * 480 : dir * 258;
    hero.vx = onIce ? hero.vx + (velocity - hero.vx) * Math.min(1, dt * 4) : velocity;
    if (down('jump')) jumpBuffer = .13;
    coyote = hero.grounded ? .10 : Math.max(0, coyote - dt);
    const drop = down('drop') && hero.grounded && hero.y < GROUND;
    let previous = hero.y;
    if (drop) {
      hero.y += 3;
      previous = hero.y;
      hero.grounded = false;
      hero.vy = 85;
      coyote = 0;
    } else if (jumpBuffer > 0 && coyote > 0) {
      hero.vy = -560;
      hero.grounded = false;
      coyote = 0;
      jumpBuffer = 0;
      effect('jump');
    }
    const previousX = hero.x;
    hero.x = clamp(hero.x + hero.vx * dt, 18, objective.width - 18);
    hero.vy += 1320 * dt;
    hero.y += hero.vy * dt;
    let floor = GROUND;
    if (hero.vy >= 0) {
      for (const { x, y, w } of platforms) {
        if (hero.x >= x - 5 && hero.x <= x + w + 5 && previous <= y + 1 && hero.y >= y) floor = Math.min(floor, y);
      }
    }
    hero.grounded = hero.vy >= 0 && hero.y >= floor;
    if (hero.grounded) {
      if (!wasGrounded && hero.vy > 100) {
        landedAt = state.time;
        effect('land', hero.x, floor);
      }
      hero.y = floor;
      hero.vy = 0;
    }
    hero.action = dodge > 0 ? 'dodge' : cooldown > .09 ? 'attack' : !hero.grounded ? 'jump' : dir && previousX !== hero.x ? 'run' : 'idle';
    hero.runDistance = hero.grounded && dodge <= 0 && dir && hero.x !== previousX
      ? hero.runDistance + Math.abs(hero.x - previousX)
      : 0;
  }
  function updateEnemies(dt) {
    for (const enemy of enemies) {
      enemy.hurtTime = Math.max(0, enemy.hurtTime - dt);
      if (enemy.hp <= 0) {
        enemy.defeatTime = Math.max(0, enemy.defeatTime - dt);
        continue;
      }
      const { profile } = enemy;
      enemy.timer = Math.max(0, enemy.timer - dt);
      if (enemy.action === 'windup' && enemy.timer <= 0) {
        enemy.action = 'strike';
        enemy.timer = enemy.duration = .15;
        effect('enemy-' + enemy.attack.style, enemy.x, enemy.y);
      }
      if (enemy.action === 'strike') {
        const { left, right, top, bottom, spec, start } = enemy.attack;
        const progress = 1 - enemy.timer / enemy.duration;
        if (spec.travel) enemy.x = clamp(start + enemy.face * spec.travel * progress, 18, objective.width - 18);
        if (!enemy.attack.attempted && hero.x >= left && hero.x <= right && hero.y >= top && hero.y <= bottom + 1) {
          enemy.attack.attempted = true;
          hurt(start, spec.damage, spec.name);
        }
        if (enemy.timer <= 0) {
          enemy.action = 'recover';
          enemy.timer = enemy.duration = spec.recovery;
          enemy.warning = 0;
          enemy.attack = null;
        }
        continue;
      }
      if (enemy.action === 'windup' || (enemy.action === 'recover' && enemy.timer > 0)) continue;

      const dx = hero.x - enemy.x;
      enemy.face = dx < 0 ? -1 : 1;
      const spec = profile.moves[enemy.moveIndex % profile.moves.length];
      const distance = Math.abs(dx);
      const otherWindup = enemies.some(other => other !== enemy && other.hp > 0
        && (other.action === 'windup' || other.action === 'strike'));
      if (distance <= spec.range * .84 && Math.abs(hero.y - enemy.y) < 90 && enemy.timer <= 0 && !otherWindup) {
        enemy.action = 'windup';
        enemy.warning = spec.range;
        enemy.timer = enemy.duration = spec.windup * (assist ? 1.22 : 1);
        enemy.attack = { ...attackBounds(enemy, spec, hero.x, objective.width), start: enemy.x, spec };
        enemy.moveIndex++;
        effect('enemy-ready', enemy.x, enemy.y);
      } else if (distance > spec.range * .65 && distance < 445) {
        const previousX = enemy.x;
        enemy.x = clamp(enemy.x + enemy.face * profile.speed * dt, 18, objective.width - 18);
        enemy.stride += Math.abs(enemy.x - previousX);
        enemy.action = 'run';
      } else {
        enemy.action = 'idle';
      }
    }
  }
  function chooseAnchor() {
    const inReach = anchors.filter(anchor => Math.hypot(hero.x - anchor.x, hero.y - anchor.y) <= 260);
    const nextId = objective.anchor ?? wanted[state.linked.length];
    return inReach.find(a => a.id === nextId) ?? inReach.sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x))[0] ?? null;
  }
  function step(dt, input = {}, pressed) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(dt, .05);
    const down = key => pressed ? pressed.has(key) : input[key] && !last[key];
    state.time += dt;
    stageClock += dt;
    cooldown = Math.max(0, cooldown - dt);
    dodge = Math.max(0, dodge - dt);
    hero.immunity = Math.max(0, hero.immunity - dt);
    jumpBuffer = Math.max(0, jumpBuffer - dt);
    flourish = Math.max(0, flourish - dt);
    state.effects = state.effects.filter(p => (p.ttl -= dt) > 0);
    const cycle = stageClock % 4;
    state.signal = cycle < 1 ? 'red' : cycle < 1.7 ? 'yellow' : 'green';

    state.anchor = chooseAnchor();
    if (!hero.rope && down('hook') && state.anchor) useAnchor(state.anchor);
    const dir = Number(Boolean(input.right)) - Number(Boolean(input.left));
    if (!hero.rope && down('dodge') && dodge <= 0 && hero.immunity <= .3) {
      dodge = DODGE_DURATION;
      dodgeDirectionLocked = false;
      hero.immunity = .35;
      effect('dodge', hero.x, hero.y);
    }
    // Direction and dodge can land on adjacent frames, especially with two touches.
    if (dir && !dodgeDirectionLocked && dodge > DODGE_DURATION - DODGE_DIRECTION_GRACE) {
      hero.face = dir;
      dodgeDirectionLocked = true;
    }
    move(dt, dir, down);
    const blade = hero.gear === 'sword' || hero.gear === 'katana';
    const groundedBlade = blade && hero.grounded && !hero.rope && dodge <= 0;
    if (!groundedBlade) hero.swing = null;
    if (input.attack && cooldown <= 0 && !hero.rope) {
      const weapon = SETS[hero.gear] ?? SETS.sword;
      cooldown = weapon.recovery;
      hero.action = 'attack';
      if (groundedBlade) {
        const connected = hero.swing?.gear === hero.gear && state.time - attackStarted <= weapon.recovery + .14;
        hero.swing = { gear: hero.gear, index: connected ? (hero.swing.index + 1) % 3 : 0 };
      }
      attackStarted = state.time;
      movingStrike = null;
      if (blade && hero.grounded && dodge > 0) movingStrike = 'low';
      else if (blade && !hero.grounded && dodge <= 0) movingStrike = 'air';
      const damageAmount = weapon.damage + (flourish > 0 ? 9 : 0);
      for (const enemy of enemies) {
        const ahead = (enemy.x - hero.x) * hero.face;
        if (enemy.hp && near(hero, enemy, weapon.reach, 85) && ahead >= -23) damage(enemy, damageAmount);
      }
      flourish = 0;
      effect('attack', hero.x, hero.y - 35);
      Object.assign(state.effects.at(-1), { face: hero.face, gear: hero.gear, swing: hero.swing?.index ?? 0, movingStrike });
    }
    // Resolve the visual pose from the same tick that applied movement or damage.
    // Pose changes never extend a cooldown or delay an input.
    const attackAge = state.time - attackStarted;
    const showAirStrike = movingStrike === 'air' && !hero.grounded && dodge <= 0;
    const showLowStrike = movingStrike === 'low' && hero.grounded && dodge > 0;
    hero.movingStrike = blade && !hero.rope && attackAge < .18 && (showAirStrike || showLowStrike)
      ? { form: movingStrike, phase: attackAge < .065 ? 'strike' : 'recover' }
      : null;
    hero.pose = resolveHeroPose({
      hero, ropeProgress, dodge, attackAge, stateTime: state.time, ropeReleasedAt, landedAt,
    });

    const readySpecial = objective.action === 'special' && state.linked.length === wanted.length;
    if (down('special') && hero.energy >= 30 && !readySpecial) {
      hero.energy -= 30;
      for (const enemy of enemies) if (enemy.hp && near(hero, enemy, 175, 115)) damage(enemy, 29);
      effect('special');
    }
    const hazards = objective.hazards ?? [];
    for (const hazard of hazards) {
      if (hero.x < hazard.x || hero.x > hazard.x + hazard.w) continue;
      if (hazard.type === 'wind' && state.signal === 'red' && !hero.rope
        && hero.y >= hazard.y && hero.y - 44 <= hazard.y + hazard.h) {
        hero.x = clamp(hero.x - dt * (assist ? 28 : 52), 18, objective.width - 18);
      }
      if (hazard.type === 'water' && hero.y > GROUND - 20 && state.signal === 'red') hurt(hero.x - 30, 10, 'Nước xiết');
    }
    updateEnemies(dt);
    const clear = enemies.every(enemy => enemy.hp <= 0);
    const target = objective.target;
    const atTarget = near(hero, target, 82, 95);
    if (!hero.hp) state.phase = 'lost';
    else if (clear && checkObjectiveComplete({ objective, state, hero, atTarget, readySpecial, assist, input, down, effect, target })) {
      state.phase = 'won';
    }
    state.camera += (clamp(hero.x - 380, 0, Math.max(0, objective.width - VIEW_WIDTH)) - state.camera) * Math.min(1, dt * 8);
    state.anchor = chooseAnchor();
    last = { ...input };
  }

  return { state, step };
}
