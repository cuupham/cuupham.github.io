// Âm thanh nhẹ bằng WebAudio, không file ngoài. AudioContext chỉ được tạo /
// resume sau khi người chơi tương tác (đúng chính sách autoplay).
const SOUND_KEY = 'tobirift-snake-sound';
// Mức gain gần như im lặng — exponentialRamp không nhận 0 nên dùng 0.0001.
const SILENT_GAIN = 0.0001;
const ATTACK_SECONDS = 0.01;
const TAIL_SECONDS = 0.02;

export class SnakeSounds {
  #context = null;
  #enabled = true;

  constructor() {
    try {
      this.#enabled = localStorage.getItem(SOUND_KEY) !== 'off';
    } catch (error) {
      // localStorage không dùng được thì giữ mặc định bật.
    }
  }

  get enabled() {
    return this.#enabled;
  }

  setEnabled(enabled) {
    this.#enabled = enabled;
    try {
      localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off');
    } catch (error) {
      // Bỏ qua: trạng thái chỉ giữ trong phiên.
    }
  }

  // Gọi trong handler của một thao tác người chơi để mở khóa âm thanh.
  unlock() {
    this.#ensure();
  }

  click() {
    this.#tone(620, 0.07, 'triangle', 0.06);
  }

  tick() {
    this.#tone(880, 0.05, 'sine', 0.05);
  }

  eat() {
    this.#tone(523.25, 0.09, 'sine', 0.1);
    this.#tone(783.99, 0.12, 'sine', 0.1, 0.07);
  }

  lose() {
    this.#tone(392, 0.16, 'sawtooth', 0.05);
    this.#tone(311.13, 0.22, 'sawtooth', 0.05, 0.14);
    this.#tone(233.08, 0.32, 'sawtooth', 0.05, 0.3);
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      this.#tone(frequency, 0.14, 'triangle', 0.08, index * 0.09);
    });
  }

  #ensure() {
    if (this.#context) {
      if (this.#context.state === 'suspended') void this.#context.resume();
      return this.#context;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      this.#context = AudioContext ? new AudioContext() : null;
    } catch (error) {
      this.#context = null;
    }
    return this.#context;
  }

  #tone(frequency, duration, type, volume, delay = 0) {
    if (!this.#enabled) return;
    const context = this.#ensure();
    if (!context) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(SILENT_GAIN, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + ATTACK_SECONDS);
    gain.gain.exponentialRampToValueAtTime(SILENT_GAIN, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + TAIL_SECONDS);
  }
}
