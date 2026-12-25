// 음원 파일 없이 Web Audio로 합성하는 효과음과 배경음
const MUTE_KEY = 'recap2026:muted';

// 배경음: 전통 캐롤 'Deck the Halls'(저작권 만료)를 오르골 음색으로 연주한다
const BEAT = 60 / 126;
const BAR = BEAT * 4;
/** [미디 음높이, 박자] */
type Note = [number, number];
interface Bar {
  melody: Note[];
  /** 반 마디마다 바뀌는 화음 */
  chords: [number[], number[]];
}
const C = [48, 64, 67];
const F = [53, 65, 69];
const G = [43, 62, 67];
const D = [50, 66, 69];

const VERSE: Bar[] = [
  { melody: [[79, 1.5], [77, 0.5], [76, 1], [74, 1]], chords: [C, C] },
  { melody: [[72, 1], [74, 1], [76, 1], [72, 1]], chords: [C, C] },
  { melody: [[74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5]], chords: [G, C] },
  { melody: [[72, 1], [71, 1], [72, 2]], chords: [G, C] }
];
const BRIDGE: Bar[] = [
  { melody: [[74, 1.5], [76, 0.5], [77, 1], [74, 1]], chords: [G, G] },
  { melody: [[76, 1.5], [77, 0.5], [79, 1], [74, 1]], chords: [C, G] },
  { melody: [[76, 0.5], [78, 0.5], [79, 1], [81, 0.5], [83, 0.5], [84, 1]], chords: [C, G] },
  { melody: [[83, 1], [81, 1], [79, 2]], chords: [D, G] }
];
const ENDING: Bar[] = [
  VERSE[0],
  VERSE[1],
  { melody: [[81, 0.5], [81, 0.5], [81, 0.5], [81, 0.5], [79, 1.5], [77, 0.5]], chords: [F, C] },
  { melody: [[76, 1], [74, 1], [72, 2]], chords: [G, C] }
];
const CAROL = [...VERSE, ...VERSE, ...BRIDGE, ...ENDING];

const frequencyOf = (note: number) => 440 * 2 ** ((note - 69) / 12);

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

  /** 1위가 아닌 순위가 바뀔 때. 역전보다 짧고 가볍게 */
  shift() {
    [523.25, 659.25].forEach((frequency, i) => this.tone(frequency, i * 0.07, 0.22, 0.16, 'triangle'));
  }

  overtake() {
    [392, 523.25, 783.99].forEach((frequency, i) => this.tone(frequency, i * 0.1, 0.35, 0.24, 'triangle'));
  }

  fanfare() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((frequency, i) =>
      this.tone(frequency, i * 0.09, 0.7, 0.2, 'triangle')
    );
  }

  /** 1위 공개: 짧은 '짜' 뒤에 길게 울리는 '잔' */
  tada() {
    const { context, master, noise } = this;
    if (!context || !master || !noise) return;
    const now = context.currentTime + 0.03;
    this.brass([55, 67, 71, 74, 79], now, 0.13, 0.075);
    this.brass([48, 60, 67, 72, 76, 84], now + 0.19, 1.7, 0.085);

    const cymbal = context.createBufferSource();
    cymbal.buffer = noise;
    cymbal.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5500;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.16, now + 0.19);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
    cymbal.connect(filter).connect(gain).connect(master);
    cymbal.start(now + 0.19);
    cymbal.stop(now + 1.72);
  }

  /** 음을 살짝 어긋나게 겹치고 밝기를 여닫아 관악기처럼 낸다 */
  private brass(notes: number[], at: number, duration: number, volume: number) {
    const context = this.context!;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, at);
    filter.frequency.exponentialRampToValueAtTime(4200, at + 0.05);
    filter.frequency.exponentialRampToValueAtTime(1100, at + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.025);
    gain.gain.setValueAtTime(volume, at + duration * 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    filter.connect(gain).connect(this.master!);
    for (const note of notes) {
      for (const detune of [-6, 6]) {
        const oscillator = context.createOscillator();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = frequencyOf(note);
        oscillator.detune.value = detune;
        oscillator.connect(filter);
        oscillator.start(at);
        oscillator.stop(at + duration + 0.02);
      }
    }
  }

  /** 오르골처럼 또렷하게 울리고 사라지는 음 */
  private pluck(output: AudioNode, note: number, at: number, duration: number, volume: number) {
    const context = this.context!;
    for (const [ratio, level, length] of [[1, 1, duration], [2, 0.35, duration * 0.6], [4, 0.12, duration * 0.3]]) {
      const oscillator = context.createOscillator();
      oscillator.frequency.value = frequencyOf(note) * ratio;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(volume * level, at + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      oscillator.connect(gain).connect(output);
      oscillator.start(at);
      oscillator.stop(at + length + 0.02);
    }
  }

  private sleighBell(output: AudioNode, at: number, volume: number) {
    const context = this.context!;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7000;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
    source.connect(filter).connect(gain).connect(output);
    source.start(at, Math.random() * 0.5, 0.1);
  }

  private playBar(output: AudioNode, bar: Bar, start: number) {
    let beat = 0;
    for (const [note, length] of bar.melody) {
      this.pluck(output, note, start + beat * BEAT, 0.5 + length * 0.45, 0.085);
      beat += length;
    }
    bar.chords.forEach(([bass, ...upper], half) => {
      const at = start + half * 2 * BEAT;
      this.pluck(output, bass, at, 0.7, 0.07);
      for (const note of upper) this.pluck(output, note, at + BEAT, 0.45, 0.026);
    });
    for (let eighth = 0; eighth < 8; eighth += 1) {
      this.sleighBell(output, start + (eighth * BEAT) / 2, eighth % 2 === 0 ? 0.03 : 0.013);
    }
  }

  startAmbient() {
    this.wantsAmbient = true;
    const { context, master } = this;
    if (!context || !master || this.ambient) return;
    const gain = context.createGain();
    gain.connect(master);
    let bar = 0;
    let nextAt = context.currentTime + 0.35;
    // 타이머가 밀려도 박자가 흔들리지 않게 한 마디 앞서 예약한다
    const schedule = () => {
      if (nextAt < context.currentTime) nextAt = context.currentTime + 0.1;
      while (nextAt < context.currentTime + BAR) {
        this.playBar(gain, CAROL[bar % CAROL.length], nextAt);
        nextAt += BAR;
        bar += 1;
      }
    };
    schedule();
    this.ambient = { gain, timer: window.setInterval(schedule, 400) };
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
