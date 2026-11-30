import { SnakeRound } from './snake-round.js';
import { SnakeSounds } from './sound.js';

const BEST_KEY = 'tobirift-snake-best';
const CELL = 24;
const BOARD = SnakeRound.size * CELL; // 480px logic
const COUNTDOWN_MS = 900;
const COUNT_STEP_MS = COUNTDOWN_MS / 3;
const DYING_MS = 800;
const PARTICLE_MS = 650;
const FLOATER_MS = 900;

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
  #timer = null;
  #state = 'idle'; // idle | countdown | playing | dying | over
  #round = new SnakeRound();
  #prevSnake = null;
  #acc = 0;
  #lastTime = 0;
  #particles = [];
  #floaters = [];
  #moodUntil = 0;
  #shakeUntil = 0;
  #shakeAmp = 0;
  #endAt = 0;
  #endMessage = '';
  #countdownEnd = 0;
  #lastCount = 4;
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
    this.score = root.querySelector('#score');
    this.bestScore = root.querySelector('#best-score');
    this.soundToggle = root.querySelector('#sound-toggle');
    this.directionPad = root.querySelector('.direction-pad');
    this.#reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.#decor = this.#makeDecor();
    try {
      this.#best = Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch (error) {
      this.#best = 0;
    }
    if (this.bestScore) this.bestScore.value = this.#best;

    // Canvas nội bộ nhân DPR cho nét trên màn hình điện thoại, CSS vẫn co giãn.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.board.width = BOARD * dpr;
    this.board.height = BOARD * dpr;
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.#readColors();

    this.startButton.addEventListener('click', () => {
      this.#sounds.unlock();
      this.#sounds.click();
      this.#start();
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
    inputs.forEach(input => input.connect(direction => this.#turn(direction)));

    this.#lastTime = performance.now();
    const loop = now => {
      this.#frame(now);
      this.#timer = requestAnimationFrame(loop);
    };
    this.#timer = requestAnimationFrame(loop);
  }

  // --- Vòng chơi ----------------------------------------------------------

  #start() {
    if (this.#state === 'playing' || this.#state === 'countdown') return;
    this.#round = new SnakeRound();
    this.#prevSnake = cloneSnake(this.#round.snake);
    this.#particles = [];
    this.#floaters = [];
    this.#moodUntil = 0;
    this.#acc = 0;
    this.#state = 'countdown';
    this.#countdownEnd = performance.now() + COUNTDOWN_MS;
    this.#lastCount = 4;
    this.status.textContent = '3';
    this.status.classList.add('is-countdown');
    this.startButton.hidden = true;
    this.overlay.hidden = false;
    this.directionPad.disabled = false;
    this.root.focus();
  }

  #turn(direction) {
    if (this.#state !== 'playing' && this.#state !== 'countdown') return false;
    this.#sounds.unlock();
    this.#round.turn(direction);
    return true;
  }

  #finishRound(result, now) {
    this.#state = 'dying';
    this.#endAt = now + DYING_MS;
    this.#endMessage = result === 'won' ? 'Bạn thắng!' : 'Hết lượt';
    this.#shakeUntil = now + 350;
    this.#shakeAmp = 5;
    if (result === 'won') {
      this.#moodUntil = now + DYING_MS;
      this.#sounds.win();
    } else {
      this.#sounds.lose();
    }
    if (this.#round.points > this.#best) {
      this.#best = this.#round.points;
      try {
        localStorage.setItem(BEST_KEY, String(this.#best));
      } catch (error) {
        // Bỏ qua: kỷ lục chỉ giữ trong phiên.
      }
      if (this.bestScore) this.bestScore.value = this.#best;
    }
  }

  #showEnd() {
    this.#state = 'over';
    this.directionPad.disabled = true;
    this.overlay.hidden = false;
    this.status.classList.remove('is-countdown');
    this.status.textContent = this.#endMessage;
    this.startButton.hidden = false;
    this.startButton.textContent = 'Chơi lại';
    this.startButton.focus();
  }

  #eatEffects(now) {
    const [head] = this.#round.snake;
    const cx = (head.x + 0.5) * CELL;
    const cy = (head.y + 0.5) * CELL;
    this.#moodUntil = now + 700;
    this.#shakeUntil = now + 120;
    this.#shakeAmp = 2;
    this.#sounds.eat();
    this.#floaters.push({ x: cx, y: cy - CELL * 0.5, born: now });
    if (this.#reducedMotion) return;
    const colors = ['#ff5d8f', '#ffc93c', '#ffffff', '#7fe3c8', '#ff9ec7'];
    for (let i = 0; i < 14; i += 1) {
      const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 40 + Math.random() * 90;
      this.#particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        size: 2 + Math.random() * 3.5,
        color: colors[i % colors.length],
        star: i % 3 === 0,
        born: now,
      });
    }
  }

  #frame(now) {
    const dt = Math.min(now - this.#lastTime, 100);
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
        this.status.classList.remove('is-countdown');
        this.status.textContent = '';
        this.overlay.hidden = true;
        this.startButton.hidden = false;
        this.#prevSnake = cloneSnake(this.#round.snake);
        this.#acc = 0;
      }
    }

    if (this.#state === 'playing') {
      this.#acc += dt;
      const tickMs = this.#round.tickMs;
      let guard = 0;
      while (this.#acc >= tickMs && guard < 5) {
        this.#acc -= tickMs;
        guard += 1;
        this.#prevSnake = cloneSnake(this.#round.snake);
        const pointsBefore = this.#round.points;
        const result = this.#round.step();
        if (this.#round.points > pointsBefore) this.#eatEffects(now);
        if (result === 'won' || result === 'lost') {
          this.#finishRound(result, now);
          this.#acc = 0;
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
        p.vy += 160 * seconds;
      });
    }
    if (this.#floaters.length) {
      this.#floaters = this.#floaters.filter(f => now - f.born < FLOATER_MS);
    }

    this.#render(now);
  }

  // --- Vẽ -----------------------------------------------------------------

  #makeDecor() {
    const random = mulberry32(20261130);
    const flowers = Array.from({ length: 6 }, () => ({
      x: 20 + random() * (BOARD - 40),
      y: 20 + random() * (BOARD - 40),
      r: 4 + random() * 3,
      phase: random() * Math.PI * 2,
    }));
    const stars = Array.from({ length: 12 }, () => ({
      x: 14 + random() * (BOARD - 28),
      y: 14 + random() * (BOARD - 28),
      r: 2.5 + random() * 2.5,
      phase: random() * Math.PI * 2,
    }));
    const clouds = [
      { y: 26, speed: 6, size: 1, offset: random() * BOARD },
      { y: BOARD - 30, speed: 4, size: 0.8, offset: random() * BOARD },
      { y: 64, speed: 8, size: 0.6, offset: random() * BOARD },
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
    const gradient = context.createLinearGradient(0, 0, BOARD, BOARD);
    gradient.addColorStop(0, bg1);
    gradient.addColorStop(1, bg2);
    context.fillStyle = gradient;
    context.fillRect(-8, -8, BOARD + 16, BOARD + 16);
    context.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (let y = 0; y < SnakeRound.size; y += 1) {
      for (let x = 0; x < SnakeRound.size; x += 1) {
        if ((x + y) % 2 === 0) context.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }

    this.#drawDecor(now);
    if (this.#round.food) this.#drawFood(now);
    this.#drawSnake(now);
    this.#drawParticles(now);
    this.#drawFloaters(now);
    if (this.#state === 'playing' && this.#round.tickMs <= 105) this.#drawSpeedLines();
    context.restore();
  }

  #drawDecor(now) {
    const context = this.context;
    const { flowers, stars, clouds } = this.#decor;

    // Mây trôi nhẹ ở viền (đứng yên khi giảm chuyển động).
    context.fillStyle = this.colors.cloud;
    clouds.forEach(cloud => {
      const drift = this.#reducedMotion ? 0 : (now / 1000) * cloud.speed;
      const x = ((cloud.offset + drift) % (BOARD + 140)) - 70;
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

  #drawFood(now) {
    const context = this.context;
    const { food } = this.#round;
    const bob = this.#reducedMotion ? 0 : Math.sin(now / 280) * 2.5;
    const cx = (food.x + 0.5) * CELL;
    const cy = (food.y + 0.5) * CELL + bob;
    const type = this.#round.points % 3; // 0: đào, 1: tim, 2: sao

    context.save();
    context.shadowBlur = 16;
    if (type === 0) {
      context.shadowColor = this.colors.food;
      const grad = context.createRadialGradient(cx - 3, cy - 4, 1, cx, cy, 11);
      grad.addColorStop(0, '#ffb3cd');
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
    } else if (type === 1) {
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
    } else {
      context.shadowColor = this.colors.food2;
      context.fillStyle = this.colors.food2;
      this.#starPath(cx, cy, 11, 4.5, 5);
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = 'rgba(255, 255, 255, 0.85)';
      this.#starPath(cx - 2, cy - 2, 3.5, 1.4, 5);
      context.fill();
    }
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

  // Nội suy vị trí từng đốt giữa 2 tick để rắn trườn mượt thay vì nhảy ô.
  #snakePoints(t) {
    const curr = this.#round.snake;
    const prev = this.#prevSnake || curr;
    return curr.map((cell, index) => {
      const source = index === 0 ? prev[0] : prev[index - 1] ?? prev[prev.length - 1];
      return {
        x: (source.x + (cell.x - source.x) * t + 0.5) * CELL,
        y: (source.y + (cell.y - source.y) * t + 0.5) * CELL,
      };
    });
  }

  #drawSnake(now) {
    const context = this.context;
    const points = this.#snakePoints(
      this.#state === 'playing' ? Math.min(this.#acc / this.#round.tickMs, 1) : 1,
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
    context.lineWidth = CELL * 0.72;
    context.stroke();
    trace();
    context.strokeStyle = this.colors.belly;
    context.globalAlpha = 0.55;
    context.lineWidth = CELL * 0.3;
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
    const happy = now < this.#moodUntil;
    const dizzy = this.#state === 'dying' || this.#state === 'over';
    const r = CELL * 0.62;

    // Đầu hơi nghiêng về hướng đi.
    const hx = head.x + direction.x * 2;
    const hy = head.y + direction.y * 2;
    const grad = context.createRadialGradient(hx - 3, hy - 4, 1, hx, hy, r + 2);
    grad.addColorStop(0, '#ffb3cd');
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
      context.fillStyle = '#d6336c';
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
      context.fillStyle = '#d6336c';
      context.font = '800 17px system-ui, sans-serif';
      context.textAlign = 'center';
      context.fillText('+1', floater.x, floater.y - age * 26);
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
