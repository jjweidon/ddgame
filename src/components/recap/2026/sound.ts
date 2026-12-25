// 음원 파일 없이 Web Audio로 합성하는 효과음과 배경음
const MUTE_KEY = 'recap2026:muted';
const CHORDS = [
  [110, 164.81, 220],
  [98, 146.83, 196],
  [87.31, 130.81, 174.61],
  [98, 146.83, 220]
];

class RecapSound {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private ambient: { gain: GainNode; timer: number } | null = null;
  private wantsAmbient = false;
  private mutedState = false;

  constructor() {
    try {
      this.mutedState = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      // 저장소를 못 쓰면 기본값(소리 켬)을 쓴다
    }
  }

  get muted() {
    return this.mutedState;
  }

  /** 자동재생 제한 때문에 반드시 사용자 조작 안에서 부른다 */
  unlock() {
    if (!this.context) {
      if (typeof AudioContext === 'undefined') return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.mutedState ? 0 : 0.8;
      this.master.connect(this.context.destination);
      const buffer = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      this.noise = buffer;
    }
    void this.context.resume().catch(() => {});
    if (this.wantsAmbient) this.startAmbient();
  }

  setMuted(muted: boolean) {
    this.mutedState = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // 저장 실패는 이번 방문에만 영향이 있어 무시한다
    }
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.context.currentTime, 0.02);
    }
  }

  private burst(duration: number, type: BiquadFilterType, from: number, to: number, volume: number) {
    const { context, master, noise } = this;
    if (!context || !master || !noise) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(now, Math.random() * 0.5, duration);
  }

  private tone(frequency: number, delay: number, duration: number, volume: number, type: OscillatorType = 'sine') {
    const { context, master } = this;
    if (!context || !master) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  chip() {
    this.burst(0.05, 'bandpass', 3200, 1800, 0.35);
    this.tone(130, 0, 0.11, 0.4);
  }

  tick() {
    this.burst(0.02, 'highpass', 4000, 3000, 0.08);
  }

  card() {
    this.burst(0.28, 'bandpass', 700, 4200, 0.22);
  }

  ice() {
    this.burst(0.09, 'highpass', 5200, 2600, 0.2);
  }

  overtake() {
    [392, 523.25, 783.99].forEach((frequency, i) => this.tone(frequency, i * 0.1, 0.35, 0.24, 'triangle'));
  }

  fanfare() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((frequency, i) =>
      this.tone(frequency, i * 0.09, 0.7, 0.2, 'triangle')
    );
  }

  startAmbient() {
    this.wantsAmbient = true;
    const { context, master } = this;
    if (!context || !master || this.ambient) return;
    const gain = context.createGain();
    gain.gain.value = 1;
    gain.connect(master);
    let step = 0;
    const play = () => {
      const now = context.currentTime;
      for (const frequency of CHORDS[step % CHORDS.length]) {
        const oscillator = context.createOscillator();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        const envelope = context.createGain();
        envelope.gain.setValueAtTime(0, now);
        envelope.gain.linearRampToValueAtTime(0.035, now + 1.2);
        envelope.gain.linearRampToValueAtTime(0, now + 4.6);
        oscillator.connect(envelope).connect(gain);
        oscillator.start(now);
        oscillator.stop(now + 4.7);
      }
      step += 1;
    };
    play();
    this.ambient = { gain, timer: window.setInterval(play, 4000) };
  }

  stopAmbient() {
    this.wantsAmbient = false;
    if (!this.ambient || !this.context) return;
    window.clearInterval(this.ambient.timer);
    this.ambient.gain.gain.setTargetAtTime(0, this.context.currentTime, 0.08);
    this.ambient = null;
  }
}

let instance: RecapSound | null = null;
export const getSound = () => (instance ??= new RecapSound());

export const vibrate = (pattern: number | number[]) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern);
};
