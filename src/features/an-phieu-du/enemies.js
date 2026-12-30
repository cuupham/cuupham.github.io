// Range and height describe the same rectangle used by combat and its warning.
const move = (name, style, range, height, windup, recovery, damage, variant = {}) =>
  ({ name, style, range, height, windup, recovery, damage, ...variant });

export const ENEMIES = {
  winch: {
    name: 'Tời Kênh', art: 'machines-west', column: 0, size: 124, color: '#ffc67a', boss: true, speed: 58,
    moves: [
      move('Quét xích', 'chain', 112, 45, .80, .88, 14),
      move('Dội sàn', 'pulse', 83, 32, .88, .94, 16),
    ],
  },
  plow: {
    name: 'Xe Gạt Khóa', art: 'machines-west', column: 1, size: 126, color: '#fbb889', boss: true, speed: 53,
    moves: [
      move('Ủi mái', 'ram', 124, 55, .76, .90, 15, { travel: 45 }),
      move('Hất càng', 'cleave', 91, 74, .68, .70, 12),
    ],
  },
  cart: {
    name: 'Xe Khóa Bánh', art: 'machines-west', column: 2, size: 84, color: '#ffcc75', speed: 76,
    moves: [move('Táp bánh', 'ram', 69, 30, .58, .68, 8, { travel: 24 })],
  },
  mantis: {
    name: 'Máy Gác Tre', art: 'machines-west', column: 3, size: 121, color: '#b6f58c', boss: true, speed: 66,
    moves: [
      move('Chém móc', 'cleave', 109, 74, .70, .85, 13),
      move('Bẫy rễ', 'trap', 143, 36, .90, .91, 14),
    ],
  },
  beetle: {
    name: 'Bọ Gai Trúc', art: 'machines-east', column: 0, size: 83, color: '#b8ef94', speed: 78,
    moves: [move('Bật gai', 'pulse', 61, 34, .65, .67, 8)],
  },
  wolf: {
    name: 'Sói Băng', art: 'machines-east', column: 1, size: 102, color: '#aeeeff', speed: 74,
    moves: [move('Vồ thấp', 'ram', 96, 45, .64, .74, 11, { travel: 43 })],
  },
  hoist: {
    name: 'Tời Sừng Băng', art: 'machines-east', column: 2, size: 132, color: '#bbecff', boss: true, speed: 57,
    moves: [
      move('Dội băng', 'pulse', 94, 46, .84, .90, 16),
      move('Khoan sườn', 'ram', 128, 62, .73, .91, 16, { travel: 49 }),
    ],
  },
  beacon: {
    name: 'Đèn Lệch Dòng', art: 'machines-east', column: 3, size: 140, color: '#ffe38a', boss: true, speed: 52,
    moves: [
      move('Quét luồng', 'beam', 174, 72, .92, 1.06, 17),
      move('Rung chân đèn', 'pulse', 101, 43, .82, .94, 15),
    ],
  },
};

export function attackBounds(enemy, attack, heroX, width) {
  const { x, y, face } = enemy;
  let center = x + face * attack.range / 2;
  let radius = attack.range / 2;
  if (attack.style === 'pulse') {
    center = x;
    radius = attack.range;
  } else if (attack.style === 'trap') {
    center = x + face * Math.min(attack.range, Math.abs(heroX - x));
    radius = 42;
  }
  return {
    left: Math.max(18, center - radius),
    right: Math.min(width - 18, center + radius),
    top: y - attack.height,
    bottom: y,
  };
}
