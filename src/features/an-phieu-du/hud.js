import { describeTask } from './ui-helpers.js';

const SIGNAL_LABELS = { red: '■ Dừng', yellow: '▲ Chuẩn bị', green: '● Đi tiếp' };
const WATER_LABELS = { red: '▲ Nước xiết · Lên bệ', yellow: '◇ Nước đang rút', green: '● Nước êm' };

export function renderRouteList(routeEl, { levels, progress }) {
  const finished = ['ending', 'finished'].includes(progress?.screen);
  routeEl.replaceChildren(...levels.map((level, index) => {
    const node = document.createElement('li');
    const title = document.createElement('strong');
    const state = document.createElement('span');
    title.textContent = level.name;
    const active = !finished && index === (progress?.chapter ?? 0);
    if (active) node.setAttribute('aria-current', 'step');
    state.textContent = finished || index < (progress?.chapter ?? 0) ? 'Đã qua' : active ? 'Đang đi' : 'Chưa đến';
    node.append(title, state);
    return node;
  }));
}

export function renderGearOptions(gearEl, { gearConfig, unlockedIds, selected }) {
  gearEl.replaceChildren(...unlockedIds.map(id => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'apd-loadout';
    input.value = id;
    input.checked = id === selected;
    const icon = document.createElement('span');
    icon.className = 'apd-gear-icon';
    icon.dataset.gear = id;
    icon.setAttribute('aria-hidden', 'true');
    const copy = document.createElement('span');
    const caption = document.createElement('strong');
    caption.textContent = gearConfig[id].name;
    const description = document.createElement('small');
    description.textContent = gearConfig[id].description;
    input.setAttribute('aria-description', gearConfig[id].description);
    copy.append(caption, description);
    label.append(input, icon, copy);
    return label;
  }));
}

export function updateTask(get, { hero, enemies, key, goal, showPad }) {
  const task = get('task');
  const keycap = get('task-key');
  const text = get('task-text');
  const meter = get('threat-meter');
  const { phase, label, progress } = describeTask(hero, enemies, goal);

  if (task.dataset.threat !== phase) task.dataset.threat = phase;
  if (text.textContent !== label) text.textContent = label;
  keycap.toggleAttribute('hidden', showPad || Boolean(phase));
  if (keycap.textContent !== key) keycap.textContent = key;
  meter.toggleAttribute('hidden', progress === null);
  if (progress !== null) {
    // Keep the visible countdown tied to the simulation clock.
    meter.style.transform = 'scaleX(' + progress + ')';
  }
}

export function refreshHud(get, { state, mode, showPad, compactCombat }) {
  const { hero, signal, objective, linked, enemies, rescued, lastDamage, time } = state;
  const healthMeter = get('hp');
  const energyMeter = get('energy');
  if (healthMeter.value !== hero.hp) healthMeter.value = hero.hp;
  if (energyMeter.value !== hero.energy) energyMeter.value = hero.energy;
  if (get('hp-value').textContent !== String(hero.hp)) get('hp-value').textContent = hero.hp;
  if (get('energy-value').textContent !== String(hero.energy)) get('energy-value').textContent = hero.energy;
  const boss = compactCombat.matches ? enemies.find(enemy => enemy.hp > 0 && enemy.profile.boss) : null;
  const bossLabel = get('boss');
  bossLabel.toggleAttribute('hidden', !boss);
  if (boss && bossLabel.textContent !== boss.profile.name) bossLabel.textContent = boss.profile.name;
  const badge = get('signal');
  const useSignal = objective.action === 'signal' || objective.action === 'special';
  const water = !useSignal && objective.hazards?.some(hazard => hazard.type === 'water');
  const anchorCount = objective.sequence?.length ?? objective.anchors.length;
  badge.toggleAttribute('hidden', !useSignal && !water);
  if (!badge.hidden) {
    if (badge.dataset.signal !== signal) badge.dataset.signal = signal;
    const label = (water ? WATER_LABELS[signal] : SIGNAL_LABELS[signal])
      + (objective.action === 'special' ? ' · Neo ' + linked.length + '/' + anchorCount : '');
    if (badge.textContent !== label) badge.textContent = label;
  }
  const damage = get('damage');
  damage.toggleAttribute('hidden', !lastDamage || time - lastDamage.time > 1);
  if (!damage.hidden) {
    const label = '−' + lastDamage.amount + ' · ' + lastDamage.source;
    if (damage.textContent !== label) damage.textContent = label;
  }
  const alive = enemies.filter(enemy => enemy.hp > 0).length;
  const rescueHint = objective.action === 'rescue' && linked.length && objective.rescue[rescued];
  let help = objective.hint;
  if (alive) help = 'Còn ' + alive + ' máy · ' + help;
  else if (rescueHint) help = rescueHint + (showPad ? ' · Bấm Tương tác (' : ' · Nhấn E (') + rescued + '/2)';
  else if (objective.action === 'special' && linked.length === anchorCount) {
    help = mode === 'standard'
      ? 'Đến cọc bờ, chờ đèn xanh rồi bấm ' + (showPad ? 'Chiêu' : 'U') + '. Nếu đang giữ, nhả ra rồi bấm lại.'
      : 'Đến cọc bờ và giữ ' + (showPad ? 'Chiêu' : 'U') + ' đến khi đèn xanh.';
  }
  const needHook = objective.action === 'hook' || (objective.action === 'rescue' && !linked.length)
    || (objective.action === 'special' && linked.length < anchorCount);
  const key = alive ? 'J' : needHook ? 'L' : objective.action === 'special' ? 'U' : 'E';
  const goal = alive ? 'Còn ' + alive + ' máy' : rescueHint || (needHook && objective.action !== 'hook' ? 'Móc vào điểm neo' : objective.label);
  updateTask(get, { hero, enemies, key, goal, showPad });
  if (get('hint').textContent !== help) get('hint').textContent = help;
}
