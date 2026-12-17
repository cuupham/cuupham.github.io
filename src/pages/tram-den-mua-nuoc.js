import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { createGame, PULSE_COST, STAGES, UPGRADES } from '../features/games/tram-den-mua-nuoc/game.js';
import { createRenderer } from '../features/games/tram-den-mua-nuoc/render.js';
import { createGameAudio } from '../features/games/tram-den-mua-nuoc/audio.js';
import { createCloudSave } from '../features/games/tram-den-mua-nuoc/cloud.js';
import { createStorage, isCampaign } from '../features/games/tram-den-mua-nuoc/storage.js';

initThemeToggle();
const get = id => document.getElementById('td-' + id);
const section = document.querySelector('.td-game');
const canvas = get('canvas');
const panel = get('overlay');
const actions = get('panel-actions');
const status = get('status');
const audio = createGameAudio();
const storage = createStorage();
const cloud = createCloudSave();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const renderer = createRenderer(canvas, { reducedMotion: reducedMotion.matches });
const slots = ['standard', 'assist'];
const modeLabel = { standard: 'Chuẩn', assist: 'Hỗ trợ' };
const gateLabel = { entry: 'Đầu khu', mid: 'Giữa khu', boss: 'Trước trùm' };
const defaultKeys = {
  left: 'KeyA', right: 'KeyD', down: 'KeyS', jump: 'Space',
  attack: 'KeyJ', dodge: 'KeyK', hook: 'KeyL', pulse: 'KeyU',
};
const alternativeKeys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'jump' };
const inputLabel = { left: 'Trái', right: 'Phải', down: 'Xuống bệ', jump: 'Nhảy', attack: 'Đánh', dodge: 'Né', hook: 'Móc', pulse: 'Quét điện' };
const inputButtons = Array.from(get('controls').querySelectorAll('[data-input]'));
const activeKeys = new Map();
const pointers = new Map();
const justPressed = new Set();
const movement = new Set(['left', 'right', 'down']);
const syncs = new Map();
const syncDelays = new Map();
const conflicts = new Map();
const board = typeof BroadcastChannel === 'function' ? new BroadcastChannel('tobi-tram-den') : null;
const fmtNumber = new Intl.NumberFormat('vi-VN');
let preferences = { music: .7, sfx: .8, muted: false, reduced: reducedMotion.matches, keys: {...defaultKeys} };
let profile = cloud.user?.id ?? 'guest';
let campaigns = {};
let game = null;
let session = null;
let screen = 'home';
let returnScreen = 'home';
let menuBusy = false;
let keyCapture = null;
let commitChain = Promise.resolve();
let cue = '';
let cueUntil = 0;
let frameTime;
let accumulated = 0;

const label = code => code === 'Space' ? 'Space' : code.replace(/^Key/, '').replace(/^Digit/, '');
const active = () => game && screen === 'play';
const hasInput = name => Array.from(activeKeys.values()).includes(name) || Array.from(pointers.values()).includes(name);

function unlock() {
  Promise.resolve(audio.unlock()).catch(() => {});
}
function say(text) {
  status.textContent = text;
}
function announceCue(text, length = 2200) {
  cue = text;
  cueUntil = performance.now() + length;
}
function clearInput() {
  activeKeys.clear();
  pointers.clear();
  justPressed.clear();
  for (const button of inputButtons) button.removeAttribute('data-held');
}
function press(name) {
  if (!movement.has(name) && active()) justPressed.add(name);
}

function button(text, action, className = '') {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = text;
  node.className = className;
  node.addEventListener('click', action);
  return node;
}
function display(next, { kicker = '', title, description = '', controls = [] } = {}, focus = true) {
  clearInput();
  keyCapture = null;
  screen = next;
  get('player').dataset.screen = next;
  get('player').removeAttribute('data-art');
  get('hud').hidden = next !== 'play';
  get('controls').hidden = next !== 'play';
  get('cue').hidden = true;
  get('pause').disabled = next !== 'play';
  panel.hidden = next === 'play';
  if (next === 'play') {
    canvas.focus({ preventScroll: true });
    audio.setPaused(false);
    return;
  }
  get('panel-kicker').textContent = kicker;
  get('panel-kicker').hidden = !kicker;
  get('panel-title').textContent = title;
  get('panel-description').textContent = description;
  get('panel-description').hidden = !description;
  actions.replaceChildren(...controls);
  audio.setPaused(!['home', 'choose', 'won', 'lost', 'upgrade'].includes(next));
  if (focus) get('panel-title').focus({ preventScroll: true });
}
function describe(record) {
  const { stageNo, cleared, gate } = record?.snapshot ?? {};
  if (!stageNo) return 'Chưa có bản lưu';
  return cleared ? 'Đã thắp cả ba trạm' : STAGES[stageNo - 1].name + ' · ' + gateLabel[gate];
}
function hasPractice(stageNo) {
  return slots.some(mode => {
    const snapshot = campaigns[mode]?.snapshot;
    return snapshot && (snapshot.stageNo > stageNo || snapshot.stageNo === stageNo && snapshot.gate === 'boss');
  });
}

function showHome(focus = true) {
  game = null;
  session = null;
  get('stage-name').textContent = 'Chuyến đi của An';
  audio.setScene('menu');
  const available = slots.filter(mode => campaigns[mode]?.snapshot && !campaigns[mode].snapshot.cleared);
  const controls = [];
  if (available.length) {
    controls.push(button('Tiếp tục · ' + modeLabel[available[0]], () => begin(available[0], campaigns[available[0]].snapshot), 'td-primary'));
    if (available.length > 1) controls.push(button('Tiếp tục · ' + modeLabel[available[1]], () => begin(available[1], campaigns[available[1]].snapshot)));
  }
  controls.push(button(available.length || hasPractice(1) ? 'Chơi mới' : 'Bắt đầu', chooseMode, available.length ? '' : 'td-primary'));
  if (hasPractice(1)) controls.push(button('Luyện trùm', choosePractice));
  controls.push(button('Cài đặt', () => showSettings('home')));
  if (cloud.enabled) controls.push(button('Lưu đám mây', () => showCloud('home')));
  display('home', {
    kicker: 'PHIÊU LƯU HÀNH ĐỘNG', title: 'Đưa ánh đèn trở lại',
    description: available.length ? describe(campaigns[available[0]]) : 'An mang theo một sợi dây móc và lời hẹn với đoàn ghe lúc nước lên.',
    controls,
  }, focus);
}

function chooseMode() {
  unlock();
  display('choose', {
    title: 'Chọn cách chơi',
    description: 'Hỗ trợ cho thêm thời gian đọc đòn, giảm sát thương nhận và tăng tầm móc. Hai chế độ có mốc lưu riêng.',
    controls: [
      ...slots.map((mode, index) => button(modeLabel[mode], () => {
        if (!campaigns[mode]) { begin(mode, null); return; }
        display('replace-local', {
          title: 'Bắt đầu chuyến mới?',
          description: 'Mốc ' + modeLabel[mode] + ' hiện tại sẽ được thay bằng đầu Bến phao.',
          controls: [button('Bắt đầu lại', () => begin(mode, null), 'td-danger'), button('Quay lại', chooseMode)],
        });
      }, index === 0 ? 'td-primary' : '')),
      button('Quay lại', showHome),
    ],
  });
  get('player').dataset.art = 'intro';
}

function choosePractice() {
  const controls = STAGES.map((stage, index) => {
    const stageNo = index + 1;
    const eligible = slots.find(mode => {
      const snapshot = campaigns[mode]?.snapshot;
      return snapshot && (snapshot.stageNo > stageNo || snapshot.stageNo === stageNo && snapshot.gate === 'boss');
    });
    const node = button(stage.boss.name + (eligible ? '' : ' · Chưa mở'), () => {
      const snapshot = {...campaigns[eligible].snapshot, stageNo, gate: 'boss', cleared: false, activeMs: 0, deaths: 0, bestCombo: 0};
      begin(eligible, snapshot, true);
    });
    node.disabled = !eligible;
    return node;
  });
  display('practice', {
    title: 'Luyện trùm',
    description: 'Mỗi phòng mở khi An đã đến điểm lưu trước trùm. Kết quả luyện nằm riêng khỏi chiến dịch.',
    controls: [...controls, button('Quay lại', showHome)],
  });
}

function persist(snapshot, op = 'save', current = session) {
  if (!current || current.practice) return;
  const { profile: owner, mode } = current;
  commitChain = commitChain.catch(() => {}).then(async () => {
    try {
      const record = await storage.commit(owner, mode, snapshot, { op });
      if (owner === profile) {
        campaigns[mode] = record;
        if (storage.persistent) audio.event({type: 'checkpoint'});
        say(storage.persistent ? 'Đã lưu mốc · ' + describe(record) : 'Đang giữ mốc trong phiên này. Thiết bị chưa lưu được.');
      }
      board?.postMessage({ owner, mode });
      if (owner !== 'guest') void syncSlot(owner, mode);
    } catch (error) {
      if (owner !== profile) return;
      say(error.code === 'local_conflict' ? 'Một tab khác đã thay đổi bản lưu. Về menu để tải lại bản đã lưu.' : 'Chưa lưu được mốc trên thiết bị.');
    }
  });
}
function begin(mode, snapshot, practice = false) {
  if (menuBusy) return;
  unlock();
  cue = '';
  session = { mode, profile, practice, explainedEnemies: new Set() };
  game = createGame({ snapshot, mode, practice, onEvent: gameEvent });
  if (!snapshot && !practice) persist(game.getSnapshot(), 'restart');
  get('stage-name').textContent = game.state.stage.name + ' · ' + (practice ? 'Luyện trùm' : modeLabel[mode]);
  audio.setScene('stage' + game.state.stageNo);
  accumulated = 0;
  display('play');
  section.scrollIntoView({block: 'start', behavior: 'instant'});
}
function returnHome() {
  void commitChain.catch(() => {}).then(async () => {
    campaigns = await storage.campaigns(profile);
    showHome();
  });
}
function retry() {
  if (!game) return;
  unlock();
  cue = '';
  game.retry();
  audio.setScene('stage' + game.state.stageNo);
  accumulated = 0;
  display('play');
}
function pause(message = 'Tiếp tục khi bạn sẵn sàng.') {
  if (!active()) return;
  display('pause', {
    title: 'Tạm dừng', description: message,
    controls: [
      button('Tiếp tục', resume, 'td-primary'),
      button('Cài đặt', () => showSettings('pause')),
      button('Về đầu chuyến', returnHome),
    ],
  });
}
function resume() {
  if (!game) { showHome(); return; }
  unlock();
  accumulated = 0;
  display('play');
}
function resultText(snapshot) {
  const total = Math.floor(snapshot.activeMs / 1000);
  return Math.floor(total / 60) + ' phút ' + (total % 60) + ' giây · '
    + fmtNumber.format(snapshot.deaths) + ' lần ngã · Chuỗi dài nhất ' + fmtNumber.format(snapshot.bestCombo);
}
const endings = [
  ['Đèn cuối đã sáng', 'An nhìn ánh đèn chạy dọc các cọc chỉ luồng. Mặt nước thôi nuốt mất đường về.'],
  ['Ghe đầu tiên qua cống', 'Từ dưới chân đê, một tiếng còi đáp lại. Đoàn ghe lần lượt men theo ánh đèn.'],
  ['Hẹn mùa nước sau', 'An cuộn lại dây móc trên bến và nghe mưa thưa dần.'],
];
function showEnding(snapshot, frame = 0) {
  const [title, description] = endings[frame];
  display('won', {
    kicker: frame === endings.length - 1 ? resultText(snapshot) : 'BA TRẠM ĐÃ SÁNG',
    title, description,
    controls: frame < endings.length - 1
      ? [button('Tiếp tục', () => showEnding(snapshot, frame + 1), 'td-primary'), button('Xem kết quả', () => showEnding(snapshot, endings.length - 1))]
      : [button('Luyện trùm', choosePractice, 'td-primary'), button('Về đầu chuyến', returnHome)],
  });
  get('player').dataset.art = ['tower', 'ending', 'ending'][frame];
}

function gameEvent(event) {
  if (event.type !== 'checkpoint') audio.event(event);
  renderer.event(event);
  if (!game || !session) return;
  const { stage, stageNo } = game.state;
  switch (event.type) {
    case 'checkpoint':
      persist(event.snapshot);
      get('stage-name').textContent = stage.name + ' · ' + modeLabel[session.mode];
      if (event.snapshot.gate === 'entry') audio.setScene('stage' + stageNo);
      announceCue('Điểm tiếp tục · ' + gateLabel[event.snapshot.gate]);
      break;
    case 'boss-start':
      audio.setScene('boss' + stageNo);
      announceCue('Né vùng kẻ sọc, rồi phản công khi trùm hở.');
      break;
    case 'boss-down':
      announceCue('Đường đã mở. Tiến tới trạm đèn.', 4500);
      break;
    case 'phase':
      announceCue('Trùm đổi pha. Chuẩn bị né đòn mới.');
      break;
    case 'gate': {
      const types = event.enemyTypes ?? [];
      if (types.includes('xe') && !session.explainedEnemies.has('xe')) {
        session.explainedEnemies.add('xe');
        announceCue('Xe Gạt có vỏ. Quét điện (' + label(preferences.keys.pulse) + ') để phá vỏ.', 4300);
      } else if (types.includes('vit') && !session.explainedEnemies.has('vit')) {
        session.explainedEnemies.add('vit');
        announceCue('Vịt Đồng giữ khoảng cách. Né về phía nó rồi đánh.', 4300);
      }
      break;
    }
    case 'hook-miss':
      announceCue(event.reason === 'energy' ? 'Móc cần ' + game.state.hookCost + ' khí. Đánh trúng để hồi khí.' : 'Chưa có neo trong tầm. Tiến gần vòng neo hoặc nhảy lên.');
      break;
    case 'pulse-miss':
      announceCue('Quét điện cần ' + PULSE_COST + ' khí. Đánh trúng để hồi khí.');
      break;
    case 'gate-clear':
      announceCue('Lối đi đã thông');
      break;
    case 'oil':
      announceCue('Đã hồi máu');
      break;
    case 'battery':
      announceCue('Đã nạp khí');
      break;
    case 'loss':
      audio.setScene('lost');
      display('lost', {
        kicker: stage.name, title: 'An cần lấy lại sức',
        description: 'Thử lại từ ' + gateLabel[game.state.checkpoint].toLocaleLowerCase('vi') + '.',
        controls: [button('Thử lại', retry, 'td-primary'), button('Về đầu chuyến', returnHome)],
      });
      break;
    case 'upgrade':
      audio.setScene('won');
      display('upgrade', {
        kicker: stage.name, title: 'Đèn đã sáng',
        description: 'Chọn một cải tiến cho chặng tiếp theo.',
        controls: (event.upgrades ?? UPGRADES[stageNo - 1]).map(choice =>
          button(choice.name + ' · ' + choice.text, () => {
            if (game.nextStage(choice.id)) display('play');
          })),
      });
      get('player').dataset.art = stageNo === 1 ? 'intro' : 'sluice';
      break;
    case 'victory':
      audio.setScene('won');
      if (session.practice) {
        display('won', {
          kicker: 'LUYỆN TRÙM', title: 'Đã vượt bài luyện',
          description: resultText(event.snapshot),
          controls: [button('Luyện lại', retry, 'td-primary'), button('Về đầu chuyến', returnHome)],
        });
      } else {
        persist(event.snapshot);
        showEnding(event.snapshot);
      }
      break;
  }
}

function rangeRow(text, id, value, update) {
  const row = document.createElement('label');
  row.className = 'td-setting';
  row.append(text);
  const input = document.createElement('input');
  input.id = id;
  input.type = 'range';
  input.min = '0';
  input.max = '100';
  input.value = String(Math.round(value * 100));
  input.addEventListener('input', () => update(Number(input.value) / 100));
  row.append(input);
  return row;
}
function applyPreferences() {
  audio.settings({ music: preferences.muted ? 0 : preferences.music, sfx: preferences.muted ? 0 : preferences.sfx });
  renderer.setReducedMotion(preferences.reduced);
  const mute = get('mute');
  mute.textContent = preferences.muted ? 'Đã tắt âm' : 'Âm thanh';
  mute.setAttribute('aria-pressed', String(preferences.muted));
  mute.setAttribute('aria-label', preferences.muted ? 'Bật âm thanh' : 'Tắt âm thanh');
  mute.title = mute.getAttribute('aria-label');
  const keyboardLabels = document.querySelectorAll('.td-keylist kbd');
  [preferences.keys.left, preferences.keys.right, preferences.keys.jump, preferences.keys.attack,
    preferences.keys.dodge, preferences.keys.hook, preferences.keys.pulse].forEach((code, index) => {
    keyboardLabels[index].textContent = label(code);
  });
}
function changePreferences(patch) {
  preferences = {...preferences, ...patch};
  applyPreferences();
  void storage.setPreferences(preferences).catch(() => {});
}
function showSettings(back) {
  returnScreen = back;
  const reduce = document.createElement('label');
  reduce.className = 'td-setting';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = preferences.reduced;
  checkbox.addEventListener('change', () => changePreferences({ reduced: checkbox.checked }));
  reduce.append('Giảm hiệu ứng', checkbox);
  display('settings', {
    title: 'Cài đặt',
    controls: [
      rangeRow('Nhạc nền', 'td-music-volume', preferences.music, music => changePreferences({ music })),
      rangeRow('Hiệu ứng âm', 'td-sfx-volume', preferences.sfx, sfx => changePreferences({ sfx })),
      reduce,
      button('Đổi phím', showBindings),
      button('Quay lại', back === 'pause' ? () => { screen = 'play'; pause(); } : showHome),
    ],
  });
}
function showBindings() {
  display('settings', {
    title: 'Phím điều khiển',
    description: 'Chọn một thao tác rồi bấm phím muốn dùng.',
    controls: [
      ...Object.entries(preferences.keys).map(([name, code]) => button(inputLabel[name] + ' · ' + label(code), event => {
        if (keyCapture) keyCapture.node.textContent = inputLabel[keyCapture.name] + ' · ' + label(preferences.keys[keyCapture.name]);
        keyCapture = {name, node: event.currentTarget};
        keyCapture.node.textContent = inputLabel[name] + ' · Bấm phím';
      })),
      button('Dùng phím mặc định', () => { changePreferences({ keys: {...defaultKeys} }); showBindings(); }),
      button('Quay lại', () => showSettings(returnScreen)),
    ],
  });
}

function retrySync(owner, mode, delay) {
  const syncKey = owner + ':' + mode;
  if (syncDelays.has(syncKey)) return;
  syncDelays.set(syncKey, setTimeout(() => {
    syncDelays.delete(syncKey);
    void syncSlot(owner, mode);
  }, delay));
}
async function syncSlot(owner, mode) {
  if (cloud.user?.id !== owner || !navigator.onLine) return;
  const syncKey = owner + ':' + mode;
  if (syncs.has(syncKey) || conflicts.has(syncKey)) return;
  let sendAgain = false;
  const pending = Promise.resolve().then(async () => {
    try {
      const queued = await storage.prepare(owner, mode);
      if (!queued || cloud.user?.id !== owner) return;
      const {requestId, expectedRevision, op, snapshot} = queued;
      const remote = await cloud.save(mode, {requestId, expectedRevision, op, snapshot});
      sendAgain = await storage.acknowledge(owner, mode, requestId, remote);
      if (profile === owner && !sendAgain) say('Đã đồng bộ · ' + describe(remote));
    } catch (error) {
      if (profile !== owner) return;
      if (error.code === 'revision_conflict' || error.code === 'pending_expired') {
        const slotsResponse = await cloud.list().catch(() => null);
        const remote = error.current ?? slotsResponse?.campaigns?.find(item => item.mode === mode);
        if (remote && isCampaign(remote.snapshot)) conflicts.set(syncKey, remote);
        else if (slotsResponse && error.code === 'pending_expired') conflicts.set(syncKey, null);
        say('Mở Lưu đám mây để kiểm tra bản lưu chờ đồng bộ.');
        if (screen === 'cloud') showCloud(returnScreen);
      } else if (error.status === 401) {
        say('Phiên lưu đám mây đã hết hạn. Mốc vẫn được giữ trên thiết bị.');
      } else {
        say('Mốc đã lưu trên thiết bị. Đang chờ đồng bộ.');
        if (!error.status || error.status === 429 || error.status >= 500) {
          retrySync(owner, mode, Math.max(20, error.retryAfter ?? 0) * 1000);
        }
      }
    }
  });
  syncs.set(syncKey, pending);
  try { await pending; } finally { syncs.delete(syncKey); }
  if (sendAgain) void syncSlot(owner, mode);
}

async function loadCloud() {
  const owner = cloud.user?.id;
  if (!owner) return;
  profile = owner;
  const response = await cloud.list();
  if (cloud.user?.id !== owner) return;
  const current = await storage.campaigns(owner);
  for (const remote of response.campaigns) {
    if (!slots.includes(remote.mode) || !isCampaign(remote.snapshot)) continue;
    const local = current[remote.mode];
    if (local?.dirty) {
      if (local.cloudRevision !== remote.revision) conflicts.set(owner + ':' + remote.mode, remote);
    } else {
      await storage.useRemote(owner, remote.mode, remote);
    }
  }
  campaigns = await storage.campaigns(owner);
  for (const mode of slots) void syncSlot(owner, mode);
}
function cloudError(error) {
  if (error.status === 401 || error.status === 400) return 'Mã hoặc phiên đăng nhập đã hết hạn. Hãy kiểm tra mã email.';
  if (error.status === 429) return 'Đang gửi quá nhanh. Vui lòng thử lại sau.';
  return 'Chưa kết nối được lưu đám mây. Mốc trên thiết bị vẫn dùng được.';
}
function quietForm(field, text, submit, back) {
  const form = document.createElement('form');
  const hint = document.createElement('p');
  hint.setAttribute('role', 'status');
  const send = button(text, () => {}, 'td-primary');
  send.type = 'submit';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    send.disabled = true;
    menuBusy = true;
    try { await submit(field.value.trim()); }
    catch (error) { hint.textContent = cloudError(error); }
    finally { send.disabled = false; menuBusy = false; }
  });
  form.append(field, send, hint, back);
  return form;
}
function showLogin(back, email = '', intent = 'sign-in') {
  const input = document.createElement('input');
  input.type = email ? 'text' : 'email';
  input.required = true;
  input.autocomplete = email ? 'one-time-code' : 'email';
  input.inputMode = email ? 'numeric' : 'email';
  input.placeholder = email ? 'Mã xác thực email' : 'Email của bạn';
  input.setAttribute('aria-label', input.placeholder);
  if (email) input.pattern = '[0-9]{6,8}';
  display('cloud-login', {
    title: email ? 'Nhập mã xác thực' : 'Lưu qua thiết bị khác',
    description: email ? 'Kiểm tra mã vừa gửi đến ' + email + '.' : 'Đăng nhập bằng mã email để đồng bộ tiến độ. Bạn vẫn có thể chơi bằng bản lưu trên thiết bị.',
    controls: [quietForm(input, email ? 'Xác thực' : 'Gửi mã', async value => {
      if (!email) { await cloud.requestCode(value); showLogin(back, value, intent); return; }
      await cloud.verifyCode(email, value);
      try { await loadCloud(); } catch (error) { campaigns = await storage.campaigns(profile); say(cloudError(error)); }
      if (intent === 'delete') confirmCloudDeletion(back);
      else showCloud(back);
    }, button('Quay lại', () => email ? showLogin(back, '', intent) : showCloud(back)))],
  });
  input.focus({ preventScroll: true });
}
function openBack(back) {
  if (back === 'pause' && game) { screen = 'play'; pause(); }
  else showHome();
}
async function useChoice(mode, remote, local, chooseLocal, back) {
  if (menuBusy) return;
  menuBusy = true;
  const owner = profile;
  try {
    if (chooseLocal) {
      const revision = remote?.revision ?? 0;
      await storage.commit(owner, mode, local.snapshot, {
        op: 'replace', cloudRevision: revision, recoverySnapshot: remote?.snapshot,
      });
    } else if (remote) {
      await storage.useRemote(owner, mode, remote);
    }
    conflicts.delete(owner + ':' + mode);
    campaigns = await storage.campaigns(owner);
    if (profile === owner) {
      showCloud(back);
      if (chooseLocal) void syncSlot(owner, mode);
    }
  } catch (error) { say(cloudError(error)); }
  finally { menuBusy = false; }
}
function showConflict(mode, remote, local, back) {
  display('cloud-conflict', {
    title: 'Chọn bản lưu · ' + modeLabel[mode],
    description: 'Thiết bị: ' + describe(local) + '. Đám mây: ' + describe(remote) + '.',
    controls: [
      ...(local ? [button('Dùng bản thiết bị', () => void useChoice(mode, remote, local, true, back), 'td-primary')] : []),
      ...(remote ? [button('Dùng bản đám mây', () => void useChoice(mode, remote, local, false, back))] : []),
      button('Để sau', () => showCloud(back)),
    ],
  });
}
function confirmCloudDeletion(back) {
  display('cloud-delete', {
    title: 'Xóa tài khoản lưu đám mây?',
    description: 'Hai bản lưu gắn với tài khoản và phiên đăng nhập sẽ bị xóa. Bản lưu khách trên thiết bị vẫn dùng được.',
    controls: [button('Xóa tài khoản', async () => {
      if (menuBusy) return;
      menuBusy = true;
      const owner = profile;
      try {
        await cloud.deleteAccount();
        await storage.clearProfile(owner);
        profile = 'guest';
        session = null;
        campaigns = await storage.campaigns(profile);
        showHome();
        say('Đã xóa tài khoản lưu đám mây.');
      } catch (error) {
        if (error.code === 'recent_otp_required') showLogin(back, '', 'delete');
        else say(cloudError(error));
      } finally { menuBusy = false; }
    }, 'td-danger'), button('Hủy', () => showCloud(back))],
  });
}
function showCloud(back) {
  returnScreen = back;
  const user = cloud.user;
  if (!user) {
    display('cloud', {
      title: 'Lưu đám mây',
      description: 'Đăng nhập để tiếp tục chuyến đi trên thiết bị khác.',
      controls: [button('Đăng nhập bằng email', () => showLogin(back), 'td-primary'), button('Quay lại', () => openBack(back))],
    });
    return;
  }
  const controls = slots.flatMap(mode => {
    const remote = conflicts.get(user.id + ':' + mode);
    if (conflicts.has(user.id + ':' + mode)) return [button('Xem bản lưu chờ · ' + modeLabel[mode], () => showConflict(mode, remote, campaigns[mode], back), 'td-primary')];
    return [button('Nhập bản lưu khách · ' + modeLabel[mode], async () => {
      const guest = (await storage.campaigns('guest'))[mode];
      if (!guest) { say('Chưa có bản lưu khách ở chế độ ' + modeLabel[mode] + '.'); return; }
      const remote = campaigns[mode] ? {...campaigns[mode], revision: campaigns[mode].cloudRevision} : null;
      showConflict(mode, remote, guest, back);
    }), button('Bản phục hồi · ' + modeLabel[mode], async () => {
      const recovery = await storage.recovery(user.id, mode);
      if (!recovery) { say('Chưa có bản phục hồi ở chế độ ' + modeLabel[mode] + '.'); return; }
      const remote = campaigns[mode] ? {...campaigns[mode], revision: campaigns[mode].cloudRevision} : null;
      showConflict(mode, remote, {snapshot: recovery}, back);
    })];
  });
  display('cloud', {
    title: 'Lưu đám mây',
    description: user.email + ' · ' + slots.map(mode => modeLabel[mode] + ': ' + describe(campaigns[mode])).join(' · '),
    controls: [
      ...controls, button('Đồng bộ', async () => {
        try { await loadCloud(); showCloud(back); }
        catch (error) { say(cloudError(error)); }
      }),
      button('Đăng xuất', async () => {
        if (menuBusy) return;
        menuBusy = true;
        try { await cloud.signOut(); } catch { /* Client session is already cleared. */ }
        profile = 'guest';
        session = null;
        campaigns = await storage.campaigns(profile);
        menuBusy = false;
        showHome();
      }),
      button('Xóa tài khoản', () => confirmCloudDeletion(back), 'td-danger'),
      button('Quay lại', () => openBack(back)),
    ],
  });
}

function updateHUD(now) {
  if (!game) return;
  const { hero, boss, checkpoint, tutorial, remaining } = game.state;
  const hp = Math.ceil(hero.hp);
  const energy = Math.floor(hero.energy);
  if (get('hp').value !== hp) {
    get('hp').value = hp;
    get('hp-number').value = String(hp);
  }
  if (get('energy').value !== energy) {
    get('energy').value = energy;
    get('energy-number').value = String(energy);
  }
  const goal = remaining ? 'Còn ' + remaining + ' mục tiêu' : gateLabel[checkpoint];
  if (get('checkpoint').textContent !== goal) get('checkpoint').textContent = goal;
  get('combo').hidden = hero.combo < 2;
  if (!get('combo').hidden) get('combo').textContent = 'Chuỗi ×' + hero.combo;
  get('boss').hidden = !boss || boss.hp <= 0;
  if (!get('boss').hidden) {
    const bossName = game.state.stage.boss.name + ' · Pha ' + boss.phase;
    if (get('boss-name').textContent !== bossName) get('boss-name').textContent = bossName;
    get('boss-meter').max = boss.maxHp;
    get('boss-meter').value = boss.hp;
    const posture = {windup: 'Sắp ra đòn', active: 'Đang ra đòn', recover: 'Sơ hở · Phản công', phase: 'Đổi pha'}[boss.action] ?? 'Chờ sơ hở';
    if (get('boss-posture').textContent !== posture) {
      get('boss-posture').textContent = posture;
      get('boss').dataset.posture = boss.action;
    }
  }
  let helpfulText = '';
  if (boss?.hp === 0 && !session.practice) helpfulText = 'Tiến sang phải để thắp đèn.';
  else if (tutorial && !tutorial.done) {
    const binding = ['right', 'jump', 'hook', 'attack', 'dodge'][tutorial.step];
    helpfulText = '[' + label(preferences.keys[binding]) + '] ' + tutorial.text;
  } else if (!remaining && game.state.hazards.some(hazard => hero.x >= hazard.x - 120 && hero.x <= hazard.x + hazard.w)) {
    helpfulText = 'Vệt sọc báo nước trào. Nhảy lên bệ hoặc chờ nước rút.';
  }
  const text = now < cueUntil ? cue : helpfulText;
  const node = get('cue');
  node.hidden = !text;
  if (node.textContent !== text) node.textContent = text;
}

window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  if (keyCapture) {
    if (event.code === 'Escape') {
      event.preventDefault();
      showBindings();
    } else if (event.code === 'Space' || /^(?:Key[A-Z]|Digit[0-9]|Arrow(?:Up|Down|Left|Right))$/.test(event.code)) {
      event.preventDefault();
      const {name} = keyCapture;
      const previous = preferences.keys[name];
      const duplicate = Object.keys(preferences.keys).find(action => preferences.keys[action] === event.code);
      const next = {...preferences.keys, [name]: event.code};
      if (duplicate && duplicate !== name) next[duplicate] = previous;
      changePreferences({ keys: next });
      showBindings();
    }
    return;
  }
  if (event.code === 'Escape' && game) {
    if (active()) {
      event.preventDefault();
      pause();
    } else if (screen === 'pause') {
      event.preventDefault();
      resume();
    }
    return;
  }
  if (!active() || (event.target instanceof HTMLElement && event.target.closest('input, button, select, a'))) return;
  const name = Object.keys(preferences.keys).find(action => preferences.keys[action] === event.code) ?? alternativeKeys[event.code];
  if (!name) return;
  event.preventDefault();
  if (event.repeat || activeKeys.has(event.code)) return;
  activeKeys.set(event.code, name);
  press(name);
});
window.addEventListener('keyup', event => activeKeys.delete(event.code));
for (const node of inputButtons) {
  node.addEventListener('pointerdown', event => {
    if (!active() || event.button !== 0) return;
    event.preventDefault();
    const name = node.dataset.input;
    pointers.set(event.pointerId, name);
    node.setPointerCapture(event.pointerId);
    node.setAttribute('data-held', '');
    press(name);
  });
  function release(event) {
    pointers.delete(event.pointerId);
    if (!hasInput(node.dataset.input)) node.removeAttribute('data-held');
  }
  node.addEventListener('pointerup', release);
  node.addEventListener('pointercancel', release);
  node.addEventListener('lostpointercapture', release);
  node.addEventListener('click', event => {
    if (event.detail === 0 && active()) press(node.dataset.input);
  });
}
window.addEventListener('blur', () => pause('Trò chơi dừng khi bạn rời cửa sổ.'));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInput();
    pause('Trò chơi dừng khi bạn rời tab.');
    audio.setPaused(true);
  } else if (['home', 'choose', 'won', 'lost', 'upgrade'].includes(screen)) audio.setPaused(false);
});
window.addEventListener('online', () => {
  if (cloud.user?.id === profile) for (const mode of slots) void syncSlot(profile, mode);
});
board?.addEventListener('message', async ({data}) => {
  if (data?.owner !== profile) return;
  if (!game) {
    campaigns = await storage.campaigns(profile);
    if (screen === 'home') showHome(false);
  } else {
    say('Có mốc mới ở tab khác. Về đầu chuyến để xem bản lưu.');
  }
});
get('pause').addEventListener('click', () => pause());
get('mute').addEventListener('click', () => {
  unlock();
  changePreferences({ muted: !preferences.muted });
  if (active()) canvas.focus({preventScroll: true});
});
if (!document.fullscreenEnabled) get('fullscreen').hidden = true;
get('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement === section) await document.exitFullscreen();
    else await section.requestFullscreen();
  } catch { say('Thiết bị chưa mở được chế độ toàn màn hình.'); }
  if (active()) canvas.focus({preventScroll: true});
});
document.addEventListener('fullscreenchange', () => {
  clearInput();
  if (active()) canvas.focus({preventScroll: true});
});

const STEP = 1 / 60;
function frame(now) {
  const elapsed = frameTime === undefined ? 0 : Math.min(.085, (now - frameTime) / 1000);
  frameTime = now;
  if (active()) {
    accumulated = Math.min(STEP * 5, accumulated + elapsed);
    while (accumulated + 1e-9 >= STEP && active()) {
      const input = {
        left: hasInput('left'), right: hasInput('right'), down: hasInput('down'),
        jump: justPressed.has('jump'), attack: justPressed.has('attack'), dodge: justPressed.has('dodge'),
        hook: justPressed.has('hook'), pulse: justPressed.has('pulse'),
      };
      justPressed.clear();
      game.step(STEP, input);
      accumulated = Math.max(0, accumulated - STEP);
    }
    if (active()) updateHUD(now);
  }
  if (game && !document.hidden) renderer.draw(game.state, accumulated / STEP);
  requestAnimationFrame(frame);
}

const savedPreferences = await storage.preferences();
if (savedPreferences) {
  for (const name of ['music', 'sfx']) {
    if (Number.isFinite(savedPreferences[name])) preferences[name] = Math.min(1, Math.max(0, savedPreferences[name]));
  }
  for (const name of ['muted', 'reduced']) if (typeof savedPreferences[name] === 'boolean') preferences[name] = savedPreferences[name];
  for (const name of Object.keys(defaultKeys)) {
    const code = savedPreferences.keys?.[name];
    if (typeof code === 'string' && /^(?:Space|Key[A-Z]|Digit[0-9]|Arrow(?:Up|Down|Left|Right))$/.test(code)) preferences.keys[name] = code;
  }
}
applyPreferences();
campaigns = await storage.campaigns(profile);
showHome(false);
if (cloud.user) void loadCloud().then(() => { if (screen === 'home') showHome(false); }).catch(error => say(cloudError(error)));
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && globalThis.isSecureContext) {
  void navigator.serviceWorker.register('/games/tram-den-mua-nuoc-sw.js', {
    scope: '/games/tram-den-mua-nuoc.html',
  }).catch(() => {});
}
