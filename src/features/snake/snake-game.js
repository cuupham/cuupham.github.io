import { SnakeRound, POINTS_PER_FOOD, ROUND_RESULT } from './snake-round.js?v=b7856236beb4';
import { SnakeSounds } from './sound.js';
import { bestKey } from '../shared/game-common.js';

const BEST_KEY = bestKey('snake');
const CELL_PX = 24;
const BOARD_PX = SnakeRound.size * CELL_PX; // 480px logic
const COUNTDOWN_STEPS = 3;
const COUNT_STEP_MS = 1_000;
const COUNTDOWN_MS = COUNTDOWN_STEPS * COUNT_STEP_MS;
const DYING_MS = 800;
const PARTICLE_MS = 650;
const FLOATER_MS = 900;
// Màu highlight dùng chung cho mồi đào và đầu rắn.
const HIGHLIGHT_PINK = '#ffb3cd';
// Màu hồng đậm dùng cho miệng cười và chữ điểm bay "+1".
const ACCENT_PINK = '#d6336c';
// Rung khi kết thúc lượt / khi ăn mồi.
const DYING_SHAKE_MS = 350;
const DYING_SHAKE_AMP = 5;
const EAT_MOOD_MS = 700;
const EAT_SHAKE_MS = 120;
const EAT_SHAKE_AMP = 2;
// Hạt bay khi ăn mồi.
const PARTICLE_COUNT = 14;
const PARTICLE_SPEED_MIN = 40;
const PARTICLE_SPEED_RANGE = 90;
const PARTICLE_RISE = 30;
const PARTICLE_GRAVITY = 160;
// Khung hình: chặn delta khi tab lag, tối đa 5 bước logic mỗi frame.
const MAX_FRAME_DT_MS = 100;
const MAX_STEPS_PER_FRAME = 5;
// Bật vệt tốc độ khi rắn đủ nhanh (tick <= 105ms).
const SPEED_LINES_TICK_MS = 105;
// Seed cố định để hoa/sao trang trí không nhảy vị trí mỗi lần vẽ.
const DECOR_SEED = 20261130;

// Random giả có seed cố định để hoa/sao trang trí không nhảy vị trí mỗi lần vẽ.
function mulberry32(seed) {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cloneSnake(snake) {
  return snake.map(cell => ({ x: cell.x, y: cell.y }));
}

export class SnakeGame {
  #state = 'idle'; // idle | countdown | playing | dying | over
  #round = new SnakeRound();
  #prevSnake = null;
  #accumulatorMs = 0;
  #lastTime = 0;
  #pausedAt = null;
  #pausedTotalMs = 0;
  #particles = [];
  #floaters = [];
  #moodUntil = 0;
  #shakeUntil = 0;
  #shakeAmp = 0;
  #endAt = 0;
  #endMessage = '';
  #countdownEnd = 0;
  #lastCount = COUNTDOWN_STEPS + 1;
  #themeKey = '';
  #decor = null;
  #sounds = new SnakeSounds();
  #reducedMotion = false;
  #best = 0;

  constructor(root, inputs) {
    this.root = root;
    this.board = root.querySelector('#board');
    this.context = this.board.getContext('2d');
    this.overlay = root.querySelector('#game-overlay');
    this.status = root.querySelector('#game-status');
    this.startButton = root.querySelector('#start');
    this.pauseButton = root.querySelector('#snake-pause');
    this.score = root.querySelector('#score');
    this.bestScore = root.querySelector('#best-score');
    this.soundToggle = root.querySelector('#sound-toggle');
    this.directionPad = root.querySelector('.direction-pad');
    this.directionButtons = [...this.directionPad.querySelectorAll('[data-direction]')];
    this.opening = root.querySelector('#snake-opening');
    this.openingLabel = root.querySelector('#snake-opening-label');
    this.#reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.#decor = this.#makeDecor();
    this.#best = this.#readBest();
    if (this.bestScore) this.bestScore.value = this.#best;

    // Canvas nội bộ nhân DPR cho nét trên màn hình điện thoại, CSS vẫn co giãn.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.board.width = BOARD_PX * dpr;
    this.board.height = BOARD_PX * dpr;
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.#readColors();

    this.startButton.addEventListener('click', () => {
      this.#sounds.unlock();
      this.#sounds.click();
      if (this.#pausedAt !== null) this.#resume();
      else this.#start();
    });
    this.pauseButton?.addEventListener('click', () => this.#pause());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.#pause();
      else if (this.#pausedAt !== null && this.root.contains(document.activeElement)) {
        this.startButton.focus({ preventScroll: true });
      }
    });
    if (this.soundToggle) {
      this.#syncSoundToggle();
      this.soundToggle.addEventListener('click', () => {
        this.#sounds.unlock();
        this.#sounds.setEnabled(!this.#sounds.enabled);
        this.#syncSoundToggle();
        if (this.#sounds.enabled) this.#sounds.click();
      });
    }
    inputs.forEach(input => input.connect((direction, repeat) => this.#turn(direction, repeat)));

    this.#lastTime = performance.now();
    const loop = now => {
      if (this.#pausedAt === null) this.#frame(now - this.#pausedTotalMs);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  #readBest() {
    try {
      const best = Number(localStorage.getItem(BEST_KEY));
      return Number.isFinite(best) ? best : 0;
    } catch {
      return this.#best;
    }
  }

  // --- Vòng chơi ----------------------------------------------------------

  #start() {
    if (this.#state === 'playing' || this.#state === 'countdown') return;
    this.#round = new SnakeRound({ countdown: true });
    this.#prevSnake = cloneSnake(this.#round.snake);
    this.#particles = [];
    this.#floaters = [];
    this.#moodUntil = 0;
    this.#accumulatorMs = 0;
    this.#state = 'countdown';
    this.overlay.dataset.gameState = 'interstitial';
    this.#countdownEnd = performance.now() - this.#pausedTotalMs + COUNTDOWN_MS;
    this.#lastCount = COUNTDOWN_STEPS + 1;
    this.status.textContent = String(COUNTDOWN_STEPS);
    this.status.classList.add('is-countdown');
    this.startButton.hidden = true;
    this.overlay.hidden = false;
    this.directionPad.disabled = false;
    if (this.pauseButton) this.pauseButton.disabled = false;
    this.#syncOpening();
    this.root.focus({ preventScroll: true });
  }

  #pause() {
    if (this.#pausedAt !== null || (this.#state !== 'playing' && this.#state !== 'countdown')) return;
    this.#pausedAt = performance.now();
    if (document.hidden && this.#ownsDisabledControl(document.activeElement)) {
      this.root.focus({ preventScroll: true });
    }
    this.overlay.dataset.gameState = 'interstitial';
    this.status.classList.remove('is-countdown');
    this.status.textContent = 'Đã tạm dừng';
    this.startButton.textContent = 'Tiếp tục';
    this.startButton.hidden = false;
    this.overlay.hidden = false;
    if (!document.hidden) this.startButton.focus({ preventScroll: true });
    this.directionPad.disabled = true;
    if (this.pauseButton) this.pauseButton.disabled = true;
    this.#syncOpening();
  }

  #resume() {
    if (document.hidden) return;
    const now = performance.now();
    // Game time stops while the round is paused.
    this.#pausedTotalMs += now - this.#pausedAt;
    this.#lastTime = now - this.#pausedTotalMs;
    this.#pausedAt = null;
    const countingDown = this.#state === 'countdown';
    this.overlay.dataset.gameState = countingDown ? 'interstitial' : 'playing';
    this.status.classList.toggle('is-countdown', countingDown);
    this.status.textContent = countingDown ? String(Math.min(this.#lastCount, COUNTDOWN_STEPS)) : '';
    this.overlay.hidden = !countingDown;
    this.startButton.hidden = countingDown;
    this.root.focus({ preventScroll: true });
    this.directionPad.disabled = false;
    if (this.pauseButton) this.pauseButton.disabled = false;
    this.#syncOpening();
  }

  #syncOpening() {
    const direction = this.#pausedAt === null ? this.#round.openingDirection : null;
    const selected = this.directionButtons.find(button => button.dataset.direction === direction);
    this.opening.hidden = !selected;
    if (selected) this.openingLabel.textContent = selected.getAttribute('aria-label');
    this.directionButtons.forEach(button => {
      if (selected) button.setAttribute('aria-pressed', String(selected === button));
      else button.removeAttribute('aria-pressed');
    });
  }

  #turn(direction, repeat = false) {
    if (this.#pausedAt !== null || (this.#state !== 'playing' && this.#state !== 'countdown')) return false;
    this.#sounds.unlock();
    if (this.#state === 'countdown') {
      if (repeat) return true; // A held older key must not overwrite a newer planned turn.
      const before = this.#round.openingDirection;
      this.#round.planOpening(direction);
      if (this.#round.openingDirection !== before) this.#syncOpening();
    } else {
      this.#round.turn(direction);
    }
    // Even a rejected reversal should not scroll the focused play surface.
    return true;
  }

  #ownsDisabledControl(active) {
    return active === this.pauseButton || this.directionPad.contains(active);
  }

  #finishRound(result, now) {
    this.#state = 'dying';
    // Keep focus in the game only if its focused control is about to become
    // unavailable. This also lets the player leave during the loss animation.
    if (this.#ownsDisabledControl(document.activeElement)) this.root.focus({ preventScroll: true });
    this.directionPad.disabled = true;
    if (this.pauseButton) this.pauseButton.disabled = true;
    this.#endAt = now + DYING_MS;
    this.#endMessage = result === ROUND_RESULT.WON ? 'Bạn thắng!' : 'Hết lượt';
    this.#shakeUntil = now + DYING_SHAKE_MS;
    this.#shakeAmp = DYING_SHAKE_AMP;
    if (result === ROUND_RESULT.WON) {
      this.#moodUntil = now + DYING_MS;
      this.#sounds.win();
    } else {
      this.#sounds.lose();
    }
    const storedBest = this.#readBest();
    if (this.#round.points > storedBest) {
      try {
        localStorage.setItem(BEST_KEY, String(this.#round.points));
      } catch (error) {
        // Bỏ qua: kỷ lục chỉ giữ trong phiên.
      }
    }
    this.#best = Math.max(this.#best, storedBest, this.#round.points);
    if (this.bestScore) this.bestScore.value = this.#best;
  }

  #showEnd() {
    this.#state = 'over';
    this.overlay.dataset.gameState = 'result';
    this.overlay.hidden = false;
    this.status.classList.remove('is-countdown');
    this.status.textContent = this.#endMessage;
    this.startButton.hidden = false;
    this.startButton.textContent = 'Chơi lại';
    if (document.activeElement === this.root) this.startButton.focus({ preventScroll: true });
  }

  #eatEffects(now) {
    const [head] = this.#round.snake;
    const cx = (head.x + 0.5) * CELL_PX;
    const cy = (head.y + 0.5) * CELL_PX;
    this.#moodUntil = now + EAT_MOOD_MS;
    this.#shakeUntil = now + EAT_SHAKE_MS;
    this.#shakeAmp = EAT_SHAKE_AMP;
    this.#sounds.eat();
    this.#floaters.push({ x: cx, y: cy - CELL_PX * 0.5, born: now });
    if (this.#reducedMotion) return;
    const colors = ['#ff5d8f', '#ffc93c', '#ffffff', '#7fe3c8', '#ff9ec7'];
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + Math.random() * 0.5;
      const speed = PARTICLE_SPEED_MIN + Math.random() * PARTICLE_SPEED_RANGE;
      this.#particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - PARTICLE_RISE,
        size: 2 + Math.random() * 3.5,
        color: colors[i % colors.length],
        star: i % 3 === 0,
        born: now,
      });
    }
  }

  #frame(now) {
    const dt = Math.min(now - this.#lastTime, MAX_FRAME_DT_MS);
    this.#lastTime = now;

    if (this.#state === 'countdown') {
      const remaining = this.#countdownEnd - now;
      const count = Math.ceil(remaining / COUNT_STEP_MS);
      if (count >= 1 && count < this.#lastCount) {
        this.#lastCount = count;
        this.status.textContent = String(count);
        this.#sounds.tick();
      }
      if (remaining <= 0) {
        this.#state = 'playing';
        this.#round.finishCountdown();
        this.#syncOpening();
        this.status.classList.remove('is-countdown');
        this.status.textContent = '';
        this.overlay.hidden = true;
        this.startButton.hidden = false;
        this.#prevSnake = cloneSnake(this.#round.snake);
        this.#accumulatorMs = 0;
      }
    }

    if (this.#state === 'playing') {
      this.#accumulatorMs += dt;
      const tickMs = this.#round.tickMs;
      let guard = 0;
      while (this.#accumulatorMs >= tickMs && guard < MAX_STEPS_PER_FRAME) {
        this.#accumulatorMs -= tickMs;
        guard += 1;
        this.#prevSnake = cloneSnake(this.#round.snake);
        const pointsBefore = this.#round.points;
        const result = this.#round.step();
        if (this.#round.points > pointsBefore) this.#eatEffects(now);
        if (result === ROUND_RESULT.WON || result === ROUND_RESULT.LOST) {
          this.#finishRound(result, now);
          this.#accumulatorMs = 0;
          break;
        }
      }
    }

    if (this.#state === 'dying' && now >= this.#endAt) this.#showEnd();

    // Cập nhật hạt bay (bỏ qua khi giảm chuyển động: đã không sinh hạt).
    if (this.#particles.length) {
      const seconds = dt / 1000;
      this.#particles = this.#particles.filter(p => now - p.born < PARTICLE_MS);
      this.#particles.forEach(p => {
        p.x += p.vx * seconds;
        p.y += p.vy * seconds;
        p.vy += PARTICLE_GRAVITY * seconds;
      });
    }
    if (this.#floaters.length) {
      this.#floaters = this.#floaters.filter(f => now - f.born < FLOATER_MS);
    }

    this.#render(now);
  }

  // --- Vẽ -----------------------------------------------------------------

  #makeDecor() {
    const random = mulberry32(DECOR_SEED);
    const flowers = Array.from({ length: 6 }, () => ({
      x: 20 + random() * (BOARD_PX - 40),
      y: 20 + random() * (BOARD_PX - 40),
      r: 4 + random() * 3,
      phase: random() * Math.PI * 2,
    }));
    const stars = Array.from({ length: 12 }, () => ({
      x: 14 + random() * (BOARD_PX - 28),
      y: 14 + random() * (BOARD_PX - 28),
      r: 2.5 + random() * 2.5,
      phase: random() * Math.PI * 2,
    }));
    const clouds = [
      { y: 26, speed: 6, size: 1, offset: random() * BOARD_PX },
      { y: BOARD_PX - 30, speed: 4, size: 0.8, offset: random() * BOARD_PX },
      { y: 64, speed: 8, size: 0.6, offset: random() * BOARD_PX },
    ];
    return { flowers, stars, clouds };
  }

  #readColors() {
    const theme = getComputedStyle(this.board);
    const key = document.documentElement.dataset.theme
      || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    if (key === this.#themeKey && this.colors) return;
    this.#themeKey = key;
    const get = name => theme.getPropertyValue(name).trim();
    this.colors = {
      bg1: get('--snake-bg-1'),
      bg2: get('--snake-bg-2'),
      body: get('--snake-body'),
      tail: get('--snake-tail'),
      belly: get('--snake-belly'),
      head: get('--snake-head'),
      eye: get('--snake-eye'),
      food: get('--snake-food'),
      food2: get('--snake-food-2'),
      decor: get('--snake-decor'),
      cloud: get('--snake-cloud'),
    };
  }

  #syncSoundToggle() {
    if (!this.soundToggle) return;
    const enabled = this.#sounds.enabled;
    this.soundToggle.setAttribute('aria-pressed', String(enabled));
    this.soundToggle.setAttribute('aria-label', enabled ? 'Tắt âm thanh' : 'Bật âm thanh');
    this.soundToggle.textContent = `♪ Âm thanh: ${enabled ? 'Bật' : 'Tắt'}`;
  }

  #render(now) {
    this.#readColors();
    const context = this.context;
    const { bg1, bg2 } = this.colors;
    this.score.value = this.#round.points;
    context.save();
    if (!this.#reducedMotion && now < this.#shakeUntil) {
      const amp = this.#shakeAmp;
      context.translate((Math.random() * 2 - 1) * amp, (Math.random() * 2 - 1) * amp);
    }

    // Nền gradient pastel + ô caro rất nhạt (không lưới thô).
    const gradient = context.createLinearGradient(0, 0, BOARD_PX, BOARD_PX);
    gradient.addColorStop(0, bg1);
    gradient.addColorStop(1, bg2);
    context.fillStyle = gradient;
    context.fillRect(-8, -8, BOARD_PX + 16, BOARD_PX + 16);
    context.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (let y = 0; y < SnakeRound.size; y += 1) {
      for (let x = 0; x < SnakeRound.size; x += 1) {
        if ((x + y) % 2 === 0) context.fillRect(x * CELL_PX, y * CELL_PX, CELL_PX, CELL_PX);
      }
    }

    this.#drawDecor(now);
    if (this.#round.food) this.#drawFood(now);
    this.#drawSnake(now);
    this.#drawParticles(now);
    this.#drawFloaters(now);
    if (this.#state === 'playing' && this.#round.tickMs <= SPEED_LINES_TICK_MS) this.#drawSpeedLines();
    context.restore();
  }

  #drawDecor(now) {
    const context = this.context;
    const { flowers, stars, clouds } = this.#decor;

    // Mây trôi nhẹ ở viền (đứng yên khi giảm chuyển động).
    context.fillStyle = this.colors.cloud;
    clouds.forEach(cloud => {
      const drift = this.#reducedMotion ? 0 : (now / 1000) * cloud.speed;
      const x = ((cloud.offset + drift) % (BOARD_PX + 140)) - 70;
      const y = cloud.y;
      const s = cloud.size;
      context.beginPath();
      context.ellipse(x, y, 34 * s, 12 * s, 0, 0, Math.PI * 2);
      context.ellipse(x + 22 * s, y + 4 * s, 22 * s, 9 * s, 0, 0, Math.PI * 2);
      context.ellipse(x - 24 * s, y + 5 * s, 20 * s, 8 * s, 0, 0, Math.PI * 2);
      context.fill();
    });

    // Hoa nhỏ trang trí.
    flowers.forEach(flower => {
      const sway = this.#reducedMotion ? 0 : Math.sin(now / 900 + flower.phase) * 1.5;
      context.save();
      context.translate(flower.x + sway, flower.y);
      context.fillStyle = this.colors.decor;
      context.globalAlpha = 0.5;
      for (let i = 0; i < 5; i += 1) {
        const angle = (i / 5) * Math.PI * 2;
        context.beginPath();
        context.ellipse(
          Math.cos(angle) * flower.r, Math.sin(angle) * flower.r,
          flower.r * 0.55, flower.r * 0.55, 0, 0, Math.PI * 2,
        );
        context.fill();
      }
      context.globalAlpha = 0.7;
      context.fillStyle = this.colors.food2;
      context.beginPath();
      context.arc(0, 0, flower.r * 0.45, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });

    // Sao nhỏ nhấp nháy.
    stars.forEach(star => {
      const twinkle = this.#reducedMotion
        ? 0.4
        : 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(now / 500 + star.phase));
      context.save();
      context.globalAlpha = twinkle;
      context.fillStyle = '#ffffff';
      this.#starPath(star.x, star.y, star.r, star.r * 0.35);
      context.fill();
      context.restore();
    });
  }

  #starPath(x, y, outer, inner, points = 4) {
    const context = this.context;
    context.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
  }

  // Registry vẽ mồi theo loại: loại mồi = điểm % số loại. Thêm loại mới chỉ
  // cần thêm một hàm vẽ vào danh sách này, không sửa phép chia dư hay
  // chuỗi if/else.
  #drawFood(now) {
    const context = this.context;
    const { food } = this.#round;
    const bob = this.#reducedMotion ? 0 : Math.sin(now / 280) * 2.5;
    const cx = (food.x + 0.5) * CELL_PX;
    const cy = (food.y + 0.5) * CELL_PX + bob;
    const foodDrawers = [this.#drawFoodPeach, this.#drawFoodHeart, this.#drawFoodStar];
    const drawFoodType = foodDrawers[this.#round.points % foodDrawers.length];

    context.save();
    context.shadowBlur = 16;
    drawFoodType.call(this, cx, cy);
    context.restore();

    // Lấp lánh quanh mồi.
    if (!this.#reducedMotion) {
      context.save();
      context.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i += 1) {
        const angle = now / 700 + (i * Math.PI * 2) / 3;
        const sx = cx + Math.cos(angle) * 15;
        const sy = cy + Math.sin(angle) * 15;
        context.globalAlpha = 0.35 + 0.35 * Math.sin(now / 240 + i * 2);
        this.#starPath(sx, sy, 3, 1.1);
        context.fill();
      }
      context.restore();
    }
  }

  #drawFoodPeach(cx, cy) {
    const context = this.context;
    context.shadowColor = this.colors.food;
    const grad = context.createRadialGradient(cx - 3, cy - 4, 1, cx, cy, 11);
    grad.addColorStop(0, HIGHLIGHT_PINK);
    grad.addColorStop(1, this.colors.food);
    context.fillStyle = grad;
    context.beginPath();
    context.arc(cx, cy, 9.5, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = '#7fae6e';
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(cx, cy - 9);
    context.quadraticCurveTo(cx + 1, cy - 13, cx + 4, cy - 14);
    context.stroke();
    context.fillStyle = '#8fce7a';
    context.beginPath();
    context.ellipse(cx + 5, cy - 10, 4.5, 2.2, -0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 255, 255, 0.75)';
    context.beginPath();
    context.ellipse(cx - 3.5, cy - 4, 2.6, 1.6, -0.6, 0, Math.PI * 2);
    context.fill();
  }

  #drawFoodHeart(cx, cy) {
    const context = this.context;
    context.shadowColor = this.colors.food;
    context.fillStyle = this.colors.food;
    context.beginPath();
    context.moveTo(cx, cy + 8);
    context.bezierCurveTo(cx - 12, cy - 1, cx - 8, cy - 10, cx, cy - 4);
    context.bezierCurveTo(cx + 8, cy - 10, cx + 12, cy - 1, cx, cy + 8);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = 'rgba(255, 255, 255, 0.75)';
    context.beginPath();
    context.ellipse(cx - 4, cy - 4, 2.4, 1.5, -0.6, 0, Math.PI * 2);
    context.fill();
  }

  #drawFoodStar(cx, cy) {
    const context = this.context;
    context.shadowColor = this.colors.food2;
    context.fillStyle = this.colors.food2;
    this.#starPath(cx, cy, 11, 4.5, 5);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = 'rgba(255, 255, 255, 0.85)';
    this.#starPath(cx - 2, cy - 2, 3.5, 1.4, 5);
    context.fill();
  }

  // Nội suy vị trí từng đốt giữa 2 tick để rắn trườn mượt thay vì nhảy ô.
  #snakePoints(t) {
    const curr = this.#round.snake;
    const prev = this.#prevSnake || curr;
    return curr.map((cell, index) => {
      const source = index === 0 ? prev[0] : prev[index - 1] ?? prev[prev.length - 1];
      return {
        x: (source.x + (cell.x - source.x) * t + 0.5) * CELL_PX,
        y: (source.y + (cell.y - source.y) * t + 0.5) * CELL_PX,
      };
    });
  }

  #drawSnake(now) {
    const context = this.context;
    const points = this.#snakePoints(
      this.#state === 'playing' ? Math.min(this.#accumulatorMs / this.#round.tickMs, 1) : 1,
    );
    if (points.length === 0) return;
    const [head] = points;
    const tail = points[points.length - 1];

    // Thân: đường cong bo tròn, gradient từ đầu tới đuôi + sọc bụng nhạt.
    const bodyGrad = context.createLinearGradient(head.x, head.y, tail.x, tail.y);
    bodyGrad.addColorStop(0, this.colors.body);
    bodyGrad.addColorStop(1, this.colors.tail);
    const trace = () => {
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) context.lineTo(points[i].x, points[i].y);
    };
    context.lineJoin = 'round';
    context.lineCap = 'round';
    trace();
    context.strokeStyle = bodyGrad;
    context.lineWidth = CELL_PX * 0.72;
    context.stroke();
    trace();
    context.strokeStyle = this.colors.belly;
    context.globalAlpha = 0.55;
    context.lineWidth = CELL_PX * 0.3;
    context.stroke();
    context.globalAlpha = 1;

    // Vảy: chấm nhạt trên từng đốt.
    context.fillStyle = 'rgba(255, 255, 255, 0.28)';
    points.slice(1).forEach(point => {
      context.beginPath();
      context.arc(point.x, point.y, 2.2, 0, Math.PI * 2);
      context.fill();
    });

    this.#drawHead(now, head);
  }

  #drawHead(now, head) {
    const context = this.context;
    const direction = this.#round.direction;
    // Biểu cảm tính một lần ở đây; mắt và miệng cùng đọc hai cờ này.
    const expression = this.#state === 'dying' || this.#state === 'over' ? 'dizzy' : now < this.#moodUntil ? 'happy' : 'normal';
    const happy = expression === 'happy';
    const dizzy = expression === 'dizzy';
    const r = CELL_PX * 0.62;

    // Đầu hơi nghiêng về hướng đi.
    const hx = head.x + direction.x * 2;
    const hy = head.y + direction.y * 2;
    const grad = context.createRadialGradient(hx - 3, hy - 4, 1, hx, hy, r + 2);
    grad.addColorStop(0, HIGHLIGHT_PINK);
    grad.addColorStop(1, this.colors.head);
    context.fillStyle = grad;
    context.beginPath();
    context.arc(hx, hy, r, 0, Math.PI * 2);
    context.fill();

    // Má hồng.
    const px = -direction.y;
    const py = direction.x;
    context.fillStyle = 'rgba(255, 93, 143, 0.45)';
    [[1, 1], [-1, 1]].forEach(([side, down]) => {
      context.beginPath();
      context.ellipse(
        hx + px * side * 8 + direction.x * down * 3,
        hy + py * side * 8 + direction.y * down * 3,
        3.4, 2.2, 0, 0, Math.PI * 2,
      );
      context.fill();
    });

    // Mắt to kiểu anime: lòng trắng + con ngươi + highlight.
    const eyeOffset = 7;
    const eyeForward = 5;
    [[1], [-1]].forEach(([side]) => {
      const ex = hx + px * side * eyeOffset + direction.x * eyeForward;
      const ey = hy + py * side * eyeOffset + direction.y * eyeForward;
      if (happy) {
        // Mắt nhắm cười: vòng cung ∩.
        context.strokeStyle = this.colors.eye;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(ex, ey + 1.5, 4, Math.PI, Math.PI * 2);
        context.stroke();
        return;
      }
      if (dizzy) {
        // Mắt choáng: chữ X.
        context.strokeStyle = this.colors.eye;
        context.lineWidth = 1.8;
        context.beginPath();
        context.moveTo(ex - 3.5, ey - 3.5);
        context.lineTo(ex + 3.5, ey + 3.5);
        context.moveTo(ex + 3.5, ey - 3.5);
        context.lineTo(ex - 3.5, ey + 3.5);
        context.stroke();
        return;
      }
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.ellipse(ex, ey, 4.6, 6, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = this.colors.eye;
      context.beginPath();
      context.arc(ex + direction.x * 1.6, ey + direction.y * 1.6 + 0.5, 2.6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(ex - 1.2 + direction.x, ey - 2 + direction.y, 1.2, 0, Math.PI * 2);
      context.fill();
    });

    // Miệng đổi theo cảm xúc.
    const mx = hx + direction.x * 9;
    const my = hy + direction.y * 9;
    if (happy) {
      context.fillStyle = ACCENT_PINK;
      context.beginPath();
      context.arc(mx, my - 1, 3.6, 0, Math.PI);
      context.closePath();
      context.fill();
    } else if (dizzy) {
      context.strokeStyle = this.colors.eye;
      context.lineWidth = 1.6;
      context.beginPath();
      context.moveTo(mx - 4, my);
      context.quadraticCurveTo(mx - 2, my - 2.5, mx, my);
      context.quadraticCurveTo(mx + 2, my + 2.5, mx + 4, my);
      context.stroke();
    } else {
      context.strokeStyle = this.colors.eye;
      context.lineWidth = 1.6;
      context.beginPath();
      context.arc(mx, my - 2.5, 3.2, Math.PI * 0.15, Math.PI * 0.85);
      context.stroke();
    }
  }

  #drawParticles(now) {
    const context = this.context;
    this.#particles.forEach(particle => {
      const age = (now - particle.born) / PARTICLE_MS;
      context.save();
      context.globalAlpha = Math.max(0, 1 - age);
      context.fillStyle = particle.color;
      if (particle.star) {
        this.#starPath(particle.x, particle.y, particle.size * 2, particle.size * 0.8);
        context.fill();
      } else {
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    });
  }

  #drawFloaters(now) {
    const context = this.context;
    this.#floaters.forEach(floater => {
      const age = (now - floater.born) / FLOATER_MS;
      context.save();
      context.globalAlpha = Math.max(0, 1 - age);
      context.fillStyle = ACCENT_PINK;
      context.font = '800 17px system-ui, sans-serif';
      context.textAlign = 'center';
      context.fillText(`+${POINTS_PER_FOOD}`, floater.x, floater.y - age * 26);
      context.restore();
    });
  }

  #drawSpeedLines() {
    const context = this.context;
    const direction = this.#round.direction;
    const [head] = this.#snakePoints(1);
    if (!head) return;
    const px = -direction.y;
    const py = direction.x;
    context.save();
    context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    context.lineWidth = 2;
    context.lineCap = 'round';
    [-8, 0, 8].forEach((side, index) => {
      const bx = head.x - direction.x * (26 + index * 6) + px * side;
      const by = head.y - direction.y * (26 + index * 6) + py * side;
      context.beginPath();
      context.moveTo(bx, by);
      context.lineTo(bx - direction.x * 14, by - direction.y * 14);
      context.stroke();
    });
    context.restore();
  }
}
