import { SnakeRound, ROUND_RESULT } from './snake-round.js?v=b7856236beb4';
import { SnakeSounds } from './sound.js';
import { bestKey } from '../shared/game-common.js';
import {
  CELL_PX, BOARD_PX, PARTICLE_MS, FLOATER_MS, ACCENT_PINK,
  createDecor, readSnakeColors, renderSnakeFrame,
} from './snake-renderer.js';

const BEST_KEY = bestKey('snake');
const COUNTDOWN_STEPS = 3;
const COUNT_STEP_MS = 1_000;
const COUNTDOWN_MS = COUNTDOWN_STEPS * COUNT_STEP_MS;
const DYING_MS = 800;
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
    return createDecor();
  }

  #readColors() {
    const key = document.documentElement.dataset.theme
      || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    if (key === this.#themeKey && this.colors) return;
    this.#themeKey = key;
    this.colors = readSnakeColors(this.board);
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
    this.score.value = this.#round.points;
    renderSnakeFrame({
      context: this.context,
      colors: this.colors,
      decor: this.#decor,
      round: this.#round,
      prevSnake: this.#prevSnake,
      state: this.#state,
      accumulatorMs: this.#accumulatorMs,
      moodUntil: this.#moodUntil,
      shakeUntil: this.#shakeUntil,
      shakeAmp: this.#shakeAmp,
      particles: this.#particles,
      floaters: this.#floaters,
      reducedMotion: this.#reducedMotion,
      now,
    });
  }
}
