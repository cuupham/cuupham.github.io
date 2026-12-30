import { LEVELS, GEAR, ENDING } from '../features/games/an-phieu-du/levels.js';
import { createGame } from '../features/games/an-phieu-du/engine.js?v=29a2eded1714';
import { createRenderer } from '../features/games/an-phieu-du/render.js?v=488618671d77';
import { createCutaway } from '../features/games/an-phieu-du/cutaways.js';
import { createAudio } from '../features/games/an-phieu-du/audio.js';
import { SLOT_KEY, startRun, decodeSave, mergeSave, getStory, advanceStory, finishObjective, stageStatus, resumeMode } from '../features/games/an-phieu-du/progress.js?v=5f3fd1970461';
import { assetUrl } from '../features/shared/assets.js';

const get = id => document.getElementById('apd-' + id);
const canvas = get('canvas');
const horizon = get('horizon');
const frame = get('player');
const scene = get('scene');
const { prepare, draw } = createRenderer(canvas, horizon);
const audio = createAudio();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const showCutaway = createCutaway(get('cutaway'), reduced);
const compactCombat = matchMedia('(max-width: 740px), (pointer: coarse) and (orientation: landscape) and (max-height: 500px)');
const artRoot = assetUrl('assets/images/games/an-phieu-du/');
const weddingArt = artRoot + 'wedding.webp';
const bindings = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', ArrowUp: 'jump', KeyS: 'drop', ArrowDown: 'drop',
  KeyL: 'hook', KeyJ: 'attack', KeyK: 'dodge', KeyU: 'special', KeyE: 'interact',
};
const labels = { assist: 'Hỗ trợ', standard: 'Chuẩn' };
const signalLabels = { red: '■ Dừng', yellow: '▲ Chuẩn bị', green: '● Đi tiếp' };
const held = new Map();
const pointers = new Map();
const queued = new Map();
const controls = [...get('controls').querySelectorAll('[data-key]')];
const coarsePointer = matchMedia('(pointer: coarse)');
const anyCoarsePointer = matchMedia('(any-pointer: coarse)');
const finePointer = matchMedia('(any-pointer: fine)');
function preferTouch() {
  return coarsePointer.matches || (navigator.maxTouchPoints > 0 && !finePointer.matches);
}
const guideIcons = get('guide-icons');
guideIcons.replaceChildren(...controls.map(control => {
  const item = document.createElement('li');
  item.append(control.querySelector('svg').cloneNode(true), control.getAttribute('aria-label'));
  return item;
}));
let recentInput;
let showPad = preferTouch();
function syncPad() {
  frame.toggleAttribute('data-touch-capable', navigator.maxTouchPoints > 0 || anyCoarsePointer.matches);
  showPad = (recentInput ?? (preferTouch() ? 'touch' : 'keyboard')) === 'touch' || pointers.size > 0;
  const pad = get('controls');
  pad.hidden = view !== 'play' || !showPad;
  pad.inert = pad.hidden;
  get('guide-intro').hidden = showPad;
  get('guide-keys').hidden = showPad;
  get('guide-touch').hidden = !showPad;
  guideIcons.hidden = !showPad;
  canvas.setAttribute('aria-describedby', showPad ? 'apd-guide-touch' : 'apd-guide-intro');
}
for (const query of [coarsePointer, anyCoarsePointer, finePointer]) {
  query.addEventListener('change', syncPad);
}
frame.closest('main').addEventListener('pointerdown', event => {
  if (!event.isTrusted) return;
  const isTouch = event.pointerType === 'touch' || event.pointerType === 'pen';
  if (!isTouch && event.pointerType !== 'mouse') return;
  recentInput = isTouch ? 'touch' : 'keyboard';
  syncPad();
}, { capture: true });
let storeOkay = true;
let saves = {};
let lastPlayed;
let lastWritten = null;
let saveConflict = false;
let view = 'menu';
let mode = 'assist';
let run = null;
let replaying = false;
let game = null;
let muted = false;
let animationFrame = null;
let previousTime;
let accumulator = 0;
const artwork = new Map();
let requestedArt;
let visibleArt = scene.querySelector('.apd-art');
let dialogue = null;
const portraitPositions = new Map([
  ['Bà Năm', [2, 0]], ['Hạ', [0, 1]], ['Duy', [1, 1]], ['Kha', [2, 1]],
]);
const coverPortraits = new Map([
  ['An', 'an'], ['Linh', 'linh'], ['Lời nhắn của Linh', 'linh'], ['Tin của Linh', 'linh'],
]);
const portraitFrame = get('portrait');
let portraitReady = false;
get('portrait-sheet').decode().then(() => {
  portraitReady = true;
  if (scene.hasAttribute('data-portrait')) portraitFrame.hidden = false;
}, () => {});

function load() {
  try {
    const { muted: soundOff, lastPlayed: recentMode, ...slots } = decodeSave(localStorage.getItem(SLOT_KEY));
    saves = slots;
    lastPlayed = recentMode;
    muted = soundOff;
    storeOkay = true;
  } catch { storeOkay = false; }
}
load();

function reportSave() {
  get('status').toggleAttribute('data-warning', saveConflict || !storeOkay);
  get('status').textContent = saveConflict
    ? 'Tiến độ vừa đổi ở tab khác. Về đầu để mở bản mới nhất.'
    : storeOkay ? '' : 'Chưa lưu được tiến độ. Bạn có thể chơi tiếp khi còn mở trang này.';
}
function save(progress = true) {
  if (progress && replaying) return;
  const slot = progress && run ? mode : null;
  if (slot) {
    saves[mode] = { ...run };
    lastPlayed = slot;
  }
  try {
    const data = mergeSave(localStorage.getItem(SLOT_KEY), slot, lastWritten, run, progress ? undefined : muted);
    if (data) {
      localStorage.setItem(SLOT_KEY, JSON.stringify(data));
      if (slot) {
        lastWritten = data[slot];
        saveConflict = false;
      }
      storeOkay = true;
    } else saveConflict = true;
  } catch { storeOkay = false; }
  reportSave();
}
function clearInput() {
  held.clear();
  pointers.clear();
  queued.clear();
  controls.forEach(button => button.removeAttribute('data-held'));
  syncPad();
}
function button(text, click, main = false) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = text;
  if (main) node.className = 'apd-primary';
  node.addEventListener('click', click);
  return node;
}
function loadArt(url) {
  if (visibleArt.getAttribute('src') === url) return Promise.resolve(visibleArt);

  if (!artwork.has(url)) {
    const image = new Image();
    image.className = 'apd-art';
    image.alt = '';
    image.src = url;
    artwork.set(url, image.decode().then(() => image, () => {
      artwork.delete(url);
      return null;
    }));
  }
  return artwork.get(url);
}
async function setArt(art) {
  const url = artRoot + art + '.webp';
  requestedArt = url;
  if (scene.dataset.art === art) return;

  const image = await loadArt(url);
  if (!image || requestedArt !== url || visibleArt === image) return;

  // Use the decoded node itself so the previous art stays in place until the swap.
  visibleArt.replaceWith(image);
  visibleArt = image;
  scene.dataset.art = art;
  artwork.delete(url);
}
function setView(next) {
  const entering = next !== view;
  if (next !== 'story') showCutaway();
  if (entering) setArtOnly(false);
  view = next;
  scene.dataset.view = next;
  delete scene.dataset.mainMenu;
  clearInput();
  const playing = next === 'play';
  get('overlay').hidden = playing;
  canvas.hidden = !playing && next !== 'pause' && next !== 'lost';
  horizon.hidden = canvas.hidden;
  get('hud').hidden = !playing;
  get('task').hidden = !playing;
  get('objective').hidden = next !== 'pause';
  get('pause').hidden = !playing;
  get('art-toggle').hidden = next !== 'story' && next !== 'finish';
  audio.pause(next === 'pause');
  previousTime = undefined;
  accumulator = 0;
  if (playing) {
    animationFrame ??= requestAnimationFrame(nextFrame);
    canvas.focus({ preventScroll: true });
  } else if (animationFrame !== null) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
  }
  if ((playing || (entering && next === 'story'))) {
    frame.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}
function panel(next, title, copy, actions, passage = null) {
  setView(next);
  dialogue = passage;
  const speaker = passage?.lines[passage.index].speaker;
  const portrait = portraitPositions.get(speaker);
  const coverCharacter = coverPortraits.get(speaker);
  scene.toggleAttribute('data-portrait', Boolean(portrait || coverCharacter));
  if (coverCharacter) portraitFrame.dataset.titlePortrait = coverCharacter;
  else delete portraitFrame.dataset.titlePortrait;
  portraitFrame.hidden = !(coverCharacter || (portrait && portraitReady));
  if (portrait) {
    portraitFrame.style.setProperty('--portrait-x', (-100 * portrait[0]) + '%');
    portraitFrame.style.setProperty('--portrait-y', (-100 * portrait[1]) + '%');
  }
  get('overlay').scrollTop = 0;
  get('title').textContent = title;
  get('speaker').hidden = !speaker;
  get('speaker').textContent = speaker ?? '';
  get('copy').textContent = copy;
  get('story-tools').hidden = !passage;
  get('skip').hidden = !passage;
  if (passage) get('line-count').textContent = (passage.index + 1) + ' / ' + passage.lines.length;
  get('actions').replaceChildren(...actions);
  get('title').focus({ preventScroll: true });
}
function setArtOnly(active) {
  scene.toggleAttribute('data-art-only', active);
  get('overlay').inert = active;
  get('art-toggle').textContent = active ? 'Hiện giao diện' : 'Xem tranh';
  get('art-toggle').setAttribute('aria-pressed', String(active));
}
get('art-toggle').addEventListener('click', () => {
  const active = !scene.hasAttribute('data-art-only');
  setArtOnly(active);
  if (!active) get('title').focus({ preventScroll: true });
});
get('history-toggle').addEventListener('click', () => {
  if (!dialogue) return;
  const list = get('history-lines');
  list.replaceChildren(...dialogue.lines.slice(0, dialogue.index + 1).map(line => {
    const row = document.createElement('li');
    const name = document.createElement('strong');
    const copy = document.createElement('p');
    name.textContent = line.speaker;
    copy.textContent = line.text;
    row.append(name, copy);
    return row;
  }));
  get('history').showModal();
  list.scrollTop = list.scrollHeight;
});
get('history').addEventListener('close', () => {
  if (view === 'story') get('history-toggle').focus({ preventScroll: true });
});
get('history').addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    get('history').close();
  }
});
function showDialogue(lines, index, title, art, advance, skip) {
  const line = lines[index];
  const ready = setArt(line.art ?? art);
  const passage = { lines, index, skip };
  showCutaway();
  panel('story', title, line.text, [
    button(index === lines.length - 1 ? 'Tiếp tục' : 'Tiếp', advance, true),
  ], passage);
  if (line.cutaway) {
    ready.then(() => {
      if (view === 'story' && dialogue === passage) showCutaway(line.cutaway);
    });
  }
}
get('skip').addEventListener('click', () => {
  if (view === 'story') dialogue?.skip();
});
get('overlay').addEventListener('click', event => {
  if (view !== 'story' || event.target.closest('button, .apd-panel-footer')) return;
  if (!event.target.closest('.apd-card')) return;
  if (window.getSelection()?.isCollapsed === false) return;
  get('actions').firstElementChild.click();
});
function route() {
  const progress = run ?? Object.values(saves).sort((a, b) => b.chapter - a.chapter || b.step - a.step)[0];
  const finished = ['ending', 'finished'].includes(progress?.screen);
  get('route').replaceChildren(...LEVELS.map((level, index) => {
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
function home() {
  replaying = false;
  run = null;
  game = null;
  if (storeOkay || saveConflict) load();
  saveConflict = false;
  syncMute();
  reportSave();
  audio.scene('menu');
  setArt('title-screen');
  const actions = [];
  const recent = resumeMode(saves, lastPlayed);
  if (recent) actions.push(resumeButton('Tiếp tục', recent, () => begin(recent, true)));
  actions.push(button('Game mới', chooseMode, !actions.length));
  actions.push(button('Chọn màn', () => showStages(recent ?? lastPlayed ?? mode)));
  if (Object.values(saves).some(item => ['ending', 'finished'].includes(item.screen))) actions.push(button('Xem lại đoạn kết', ending));
  panel('menu', 'An Phiêu Du', 'Lần theo ba nút dây Linh để lại. Vượt năm vùng trước khi nước cắt lối ra Mũi Hải Âu.', actions);
  scene.dataset.mainMenu = '';
  route();
}
function resumeButton(label, difficulty, action) {
  const saved = saves[difficulty];
  const node = button(label, action, true);
  const detail = document.createElement('small');
  const chapter = LEVELS[saved.chapter];
  const position = saved.screen === 'ending'
    ? 'Đoạn kết' : (saved.step + 1) + '/' + chapter.steps.length;
  detail.textContent = labels[difficulty] + ' · ' + chapter.name + ' · ' + position;
  node.append(detail);
  return node;
}
const stagePicker = get('stage-picker');
const stageList = get('stage-list');
const stageModes = get('stage-modes');
const stageResume = get('stage-resume');
function showStages(difficulty) {
  const selected = stageModes.querySelector('[value="' + difficulty + '"]');
  selected.checked = true;
  renderStages(difficulty);
  stagePicker.showModal();
  selected.focus({ preventScroll: true });
}
function renderStages(difficulty) {
  const saved = saves[difficulty];
  stageResume.replaceChildren();
  if (saved && saved.screen !== 'finished') {
    stageResume.append(resumeButton('Vào lại tiến độ', difficulty, () => {
      stagePicker.close();
      begin(difficulty, true);
    }));
  }
  stageResume.hidden = !stageResume.firstElementChild;
  const stages = LEVELS.map((level, chapter) => {
    const group = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = level.name;
    const grid = document.createElement('div');
    for (const [step, objective] of level.steps.entries()) {
      const status = stageStatus(saved, chapter, step);
      const node = button(objective.label, () => {
        if (stageStatus(saves[difficulty], chapter, step) === 'locked') return;
        stagePicker.close();
        audio.unlock();
        mode = difficulty;
        replaying = true;
        const gear = saved && GEAR[saved.gear].unlock <= chapter ? saved.gear : 'sword';
        run = { chapter, step, screen: 'play', line: 0, gear };
        showRun();
      });
      node.dataset.stage = chapter + '-' + step;
      node.disabled = status === 'locked';
      if (status === 'available') node.setAttribute('aria-current', 'step');
      const badge = document.createElement('small');
      badge.textContent = { cleared: 'Đã qua', available: 'Đã mở', locked: 'Đã khóa' }[status];
      node.append(badge);
      grid.append(node);
    }
    group.append(title, grid);
    return group;
  });
  stageList.replaceChildren(...stages);
  stageList.scrollTop = 0;
}
stageModes.addEventListener('change', event => renderStages(event.target.value));

function chooseMode() {
  audio.unlock();
  const details = {
    assist: 'Dấu báo lâu hơn, chịu ít sát thương hơn.',
    standard: 'Nhịp chiến đấu và sát thương nguyên bản.',
  };
  const choices = Object.keys(labels).map(difficulty => {
    const choice = button(labels[difficulty], () => {
      if (!saves[difficulty]) begin(difficulty, false);
      else panel('menu', 'Bắt đầu lại chuyến này?', 'Chuyến mới sẽ thay tiến độ ở chế độ ' + labels[difficulty] + '.', [
        button('Giữ tiến độ cũ', chooseMode, true),
        button('Bắt đầu lại', () => begin(difficulty, false)),
      ]);
    }, difficulty === 'assist');
    choice.classList.add('apd-mode-option');
    const description = document.createElement('small');
    description.textContent = details[difficulty];
    choice.append(description);
    return choice;
  });
  panel('menu', 'Chọn độ khó', 'Mỗi chế độ lưu một tiến độ riêng.', [...choices, button('Về đầu', home)]);
}
function begin(difficulty, resume) {
  audio.unlock();
  mode = difficulty;
  lastWritten = saves[difficulty] ?? null;
  run = resume ? { ...lastWritten } : startRun();
  save();
  showRun();
  frame.scrollIntoView({ block: 'start' });
}
function showRun() {
  const level = LEVELS[run.chapter];
  route();
  if (run.screen !== 'ending' && run.screen !== 'finished') prepare(level)?.catch(() => {});
  if (run.screen === 'play') { playCheckpoint(); return; }
  if (run.screen === 'finished') { finishPanel(); return; }
  const endingScene = run.screen === 'ending';
  if (endingScene) loadArt(weddingArt);
  audio.scene(endingScene ? 'ending' : level.id);
  const sceneData = getStory(run);
  showDialogue(sceneData.lines, run.line, sceneData.title, sceneData.art,
    () => nextStory(false), () => nextStory(true));
}
function nextStory(skip) {
  const next = advanceStory(run, skip);
  if (replaying && next.screen !== 'outcome') {
    home();
    showStages(mode);
    return;
  }
  run = next;
  save();
  showRun();
}
async function playCheckpoint() {
  const checkpoint = run;
  const level = LEVELS[checkpoint.chapter];
  setArt(level.art);
  const pending = prepare(level, checkpoint.step);
  if (pending) {
    panel('loading', 'Đang tải chặng…', '', []);
    try {
      await pending;
    } catch {
      if (run !== checkpoint) return;
      panel('loading', 'Chưa tải được chặng', '', [
        button('Thử lại', playCheckpoint, true), button('Về đầu', home),
      ]);
      return;
    }
    if (run !== checkpoint) return;
  }
  audio.scene(level.id);
  const gear = Object.keys(GEAR).filter(id => GEAR[id].unlock <= run.chapter);
  const selected = gear.includes(run.gear) ? run.gear : 'sword';
  get('gear').replaceChildren(...gear.map(id => {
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
    caption.textContent = GEAR[id].name;
    const description = document.createElement('small');
    description.textContent = GEAR[id].description;
    input.setAttribute('aria-description', GEAR[id].description);
    copy.append(caption, description);
    label.append(input, icon, copy);
    return label;
  }));
  game = createGame(level, { mode, checkpoint: run.step, gear: selected });
  get('gear-note').textContent = GEAR[selected].description;
  get('mission-art').src = artRoot + level.art + '.webp';
  get('mission-region').textContent = level.name + ' · ' + (run.step + 1) + '/' + level.steps.length;
  get('detail').textContent = game.state.objective.label;
  get('hint').textContent = game.state.objective.hint;
  setView('play');
  refreshHUD();
}
function checkpointWon() {
  audio.play('win');
  if (!replaying && run.chapter === LEVELS.length - 1 && run.step === LEVELS[run.chapter].steps.length - 1) {
    loadArt(weddingArt);
  }
  run = finishObjective(run);
  save();
  showRun();
}
function finishPanel() {
  setArt('wedding');
  panel('finish', 'Hai người, một đường về', 'Đã hoàn thành năm vùng. An và Linh đã về Bến Lạch.', [
    button('Xem lại đoạn kết', ending, true),
    button('Về đầu', home),
  ]);
}
function ending() {
  audio.scene('ending');
  loadArt(weddingArt);
  let index = 0;
  function advance() {
    if (index === ENDING.length) {
      finishPanel();
      return;
    }
    showDialogue(ENDING, index, 'Về cùng một đường', LEVELS[0].art, advance, finishPanel);
    index += 1;
  }
  advance();
  frame.scrollIntoView({ block: 'start' });
}
function pause() {
  if (view === 'pause') { setView('play'); return; }
  if (view !== 'play') return;
  panel('pause', 'Tạm dừng', '', [
    button('Tiếp tục', () => setView('play'), true), button('Về đầu', home),
  ]);
}
function updateTask(hero, enemies, key, goal) {
  const task = get('task');
  const keycap = get('task-key');
  const text = get('task-text');
  const meter = get('threat-meter');
  // A live attack takes priority over a different machine in recovery.
  const threat = enemies.find(enemy => enemy.hp > 0 && enemy.action === 'strike' && enemy.attack)
    ?? enemies.find(enemy => enemy.hp > 0 && enemy.attack);
  const opening = !threat && enemies.some(enemy =>
    enemy.hp > 0 && enemy.profile.boss && enemy.action === 'recover' && Math.abs(hero.x - enemy.x) <= 180);
  const phase = threat ? threat.action : opening ? 'opening' : '';
  const label = threat ? '▲ ' + threat.attack.spec.name : opening ? '◇ Hở lõi · Phản công' : goal;

  if (task.dataset.threat !== phase) task.dataset.threat = phase;
  if (text.textContent !== label) text.textContent = label;
  keycap.toggleAttribute('hidden', showPad || Boolean(phase));
  if (keycap.textContent !== key) keycap.textContent = key;
  meter.toggleAttribute('hidden', phase !== 'windup');
  if (!meter.hidden) {
    // Keep the visible countdown tied to the simulation clock.
    const progress = 1 - threat.timer / threat.duration;
    meter.style.transform = 'scaleX(' + progress + ')';
  }
}

function refreshHUD() {
  const { hero, signal, objective, linked, enemies, rescued, lastDamage, time } = game.state;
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
    const waterLabels = { red: '▲ Nước xiết · Lên bệ', yellow: '◇ Nước đang rút', green: '● Nước êm' };
    const label = (water ? waterLabels[signal] : signalLabels[signal]) + (objective.action === 'special' ? ' · Neo ' + linked.length + '/' + anchorCount : '');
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
  updateTask(hero, enemies, key, goal);
  if (get('hint').textContent !== help) get('hint').textContent = help;
}
function nextFrame(now) {
  animationFrame = null;
  if (view !== 'play' || !game || document.hidden) return;
  animationFrame = requestAnimationFrame(nextFrame);
  if (get('settings').open) return;
  if (previousTime !== undefined) accumulator += Math.min(.075, (now - previousTime) / 1000);
  previousTime = now;
  while (accumulator >= 1 / 60 && game.state.phase === 'playing') {
    accumulator -= 1 / 60;
    const pressed = new Set(queued.values());
    const touching = [...pointers.values()].map(pointer => pointer.name);
    const input = Object.fromEntries([...held.values(), ...touching, ...pressed].map(name => [name, true]));
    queued.clear();
    game.step(1 / 60, input, pressed);
  }
  for (const effect of game.state.effects) {
    if (!effect.heard && effect.kind !== 'land') {
      effect.heard = true;
      audio.play(effect.kind);
    }
  }
  draw(game.state, reduced.matches, compactCombat.matches);
  refreshHUD();
  if (game.state.phase === 'won') checkpointWon();
  else if (game.state.phase === 'lost') {
    audio.play('lose');
    panel('lost', 'An cần lấy lại sức', 'Thử lại từ đầu mục tiêu hiện tại.', [
      button('Thử lại', playCheckpoint, true), button('Về đầu', home),
    ]);
  }
}
function setGear(value) {
  if (!game || !GEAR[value] || GEAR[value].unlock > run.chapter) return;
  if (game.state.hero.gear !== value) game.state.hero.swing = null;
  game.state.hero.gear = value;
  get('gear-note').textContent = GEAR[value].description;
  run = { ...run, gear: value };
  for (const option of get('gear').querySelectorAll('input')) option.checked = option.value === value;
  audio.play('select');
  save();
}
get('gear').addEventListener('change', event => {
  setGear(event.target.value);
});
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (get('history').open || stagePicker.open || get('settings').open) return;
  if (scene.hasAttribute('data-main-menu') && ['ArrowUp', 'ArrowDown'].includes(event.code)
    && (event.target === get('title') || get('actions').contains(event.target))) {
    event.preventDefault();
    const choices = [...get('actions').querySelectorAll('button:enabled')];
    const index = choices.indexOf(document.activeElement);
    const next = index < 0 ? (event.code === 'ArrowUp' ? choices.length - 1 : 0)
      : (index + (event.code === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
    choices[next]?.focus();
    return;
  }
  if (event.isTrusted && (bindings[event.code] || event.code === 'KeyQ' || event.code === 'Escape')) {
    recentInput = 'keyboard';
    syncPad();
  }
  if (event.code === 'Escape' && scene.hasAttribute('data-art-only')) {
    event.preventDefault();
    setArtOnly(false);
    get('title').focus({ preventScroll: true });
    return;
  }
  if (event.code === 'Escape' && ['play', 'pause'].includes(view)) {
    event.preventDefault();
    if (!event.repeat) pause();
    return;
  }
  if (view === 'story' && ['Enter', 'Space'].includes(event.code) && event.target === get('title')) {
    event.preventDefault();
    if (!event.repeat) get('actions').firstElementChild?.click();
    return;
  }
  if (view !== 'play' || event.target?.closest?.('button, select, summary, a')) return;
  if (event.code === 'KeyQ' && !event.repeat) {
    const choices = [...get('gear').querySelectorAll('input')];
    const current = choices.findIndex(option => option.checked);
    setGear(choices[(current + 1) % choices.length].value);
    return;
  }
  const name = bindings[event.code];
  if (!name) return;
  event.preventDefault();
  if (event.repeat) return;
  queued.set(event.code, name);
  held.set(event.code, name);
});
window.addEventListener('keyup', event => held.delete(event.code));
for (const node of controls) {
  const name = node.dataset.key;
  node.addEventListener('pointerdown', event => {
    if (view !== 'play' || event.button !== 0) return;
    event.preventDefault();
    node.setPointerCapture(event.pointerId);
    const pointer = { name };
    pointers.set(event.pointerId, pointer);
    queued.set(pointer, name);
    node.setAttribute('data-held', '');
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    node.addEventListener(type, event => {
      const pointer = pointers.get(event.pointerId);
      if (!pointer) return;
      pointers.delete(event.pointerId);
      syncPad();
      if (type !== 'pointerup') queued.delete(pointer);
      if (![...pointers.values()].some(active => active.name === name)) {
        node.removeAttribute('data-held');
      }
    });
  }
  node.addEventListener('click', event => {
    if (view === 'play' && event.detail === 0) queued.set(node, name);
  });
}
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInput();
    if (view === 'play' && !get('settings').open) pause();
    audio.pause(true);
  } else if (view !== 'pause' && !get('settings').open) audio.pause(false);
});
get('pause').addEventListener('click', pause);
const settings = get('settings');
get('settings-button').addEventListener('click', () => {
  if (view === 'play') {
    clearInput();
    previousTime = undefined;
    accumulator = 0;
    audio.pause(true);
  }
  settings.showModal();
});
settings.addEventListener('close', () => {
  if (view !== 'pause' && !document.hidden) audio.pause(false);
  if (view === 'play') canvas.focus({ preventScroll: true });
});
function syncMute() {
  audio.mute(muted);
  get('audio-enabled').checked = !muted;
}
get('audio-enabled').addEventListener('change', event => {
  audio.unlock();
  muted = !event.currentTarget.checked;
  syncMute();
  save(false);
});
window.addEventListener('storage', event => {
  if (event.key !== SLOT_KEY && event.key !== null) return;
  if (!run && view === 'menu' && !game) {
    load();
    home();
    if (stagePicker.open) renderStages(stageModes.querySelector(':checked').value);
  } else if (run && !replaying) {
    const disk = decodeSave(event.newValue);
    if (JSON.stringify(disk[mode] ?? null) !== JSON.stringify(lastWritten)) {
      saveConflict = true;
      reportSave();
    }
  }
});
home();
