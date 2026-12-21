// Web Audio API Engine for Korean Traditional Percussion (풍물 타악기)
// 1. Automatically loads real audio samples from ./sounds/ if present (0ms latency AudioBuffer)
// 2. Falls back to realistic synthesized percussion sounds if sample files are not provided

class PungmulAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.buffers = {}; // key -> AudioBuffer
    this.samplesLoaded = false;
    this.sampleKeys = {
      kkwaenggwari_gaeng: './sounds/kkwaenggwari_gaeng',
      kkwaenggwari_ji:    './sounds/kkwaenggwari_ji',
      janggu_gung:        './sounds/janggu_gung',
      janggu_tta:         './sounds/janggu_tta',
      jing:               './sounds/jing',
      buk:                './sounds/buk',
    };
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.samplesLoaded) {
      this.samplesLoaded = true;
      this.preloadSamples();
    }
  }

  async preloadSamples() {
    for (const [key, basePath] of Object.entries(this.sampleKeys)) {
      for (const ext of ['.mp3', '.wav', '.ogg']) {
        try {
          const res = await fetch(`${basePath}${ext}`);
          if (!res.ok) continue;
          const arrayBuf = await res.arrayBuffer();
          const audioBuf = await this.ctx.decodeAudioData(arrayBuf);
          this.buffers[key] = audioBuf;
          break;
        } catch (e) {
          // Ignore missing files and fall back to synth
        }
      }
    }
  }

  playBuffer(key, gainValue = 0.9) {
    const buf = this.buffers[key];
    if (!buf || !this.ctx) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = gainValue;
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(0);
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
  }

  // 꽹과리 - 갱 (열린 쇳소리) vs 지 (막은 쇳소리)
  playKkwaenggwari(lane = 'gaeng') {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const key = lane === 'ji' ? 'kkwaenggwari_ji' : 'kkwaenggwari_gaeng';
    if (this.playBuffer(key, 0.85)) return;

    const now = this.ctx.currentTime;
    const isMutedStroke = lane === 'ji';
    const duration = isMutedStroke ? 0.08 : 0.45;
    // Inharmonic brass gong partials
    const freqs = isMutedStroke ? [960, 1510, 2340, 3120] : [790, 1265, 1940, 2710, 3580];

    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(isMutedStroke ? 0.28 : 0.34, now);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    masterGain.connect(this.ctx.destination);

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.97, now + duration);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24 / (idx + 1), now);
      osc.connect(g);
      g.connect(masterGain);

      osc.start(now);
      osc.stop(now + duration);
    });
  }

  // 장구 - 궁 (궁편, 좌측)
  playJangguGung() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    if (this.playBuffer('janggu_gung', 0.95)) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.22);

    gain.gain.setValueAtTime(0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  // 장구 - 따 (채편, 우측)
  playJangguTta() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    if (this.playBuffer('janggu_tta', 0.95)) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.08);
    oscGain.gain.setValueAtTime(0.45, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    const bufferSize = this.ctx.sampleRate * 0.07;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2500, now);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.07);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now);
  }

  // 장구 - 덩 (궁 + 따 동시)
  playJangguDeong() {
    this.playJangguGung();
    this.playJangguTta();
  }

  // 징
  playJing() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    if (this.playBuffer('jing', 0.95)) return;

    const now = this.ctx.currentTime;
    const duration = 1.6;
    const freqs = [108, 162, 219, 324];

    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(0.48, now);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    masterGain.connect(this.ctx.destination);

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.985, now + duration);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.42 / (idx + 1), now);
      osc.connect(g);
      g.connect(masterGain);

      osc.start(now);
      osc.stop(now + duration);
    });
  }

  // 북
  playBuk() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    if (this.playBuffer('buk', 0.95)) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.36);

    gain.gain.setValueAtTime(0.78, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  playInstrument(instrument, lane = 'single') {
    if (instrument === 'kkwaenggwari') {
      this.playKkwaenggwari(lane);
    } else if (instrument === 'janggu') {
      if (lane === 'gung') this.playJangguGung();
      else if (lane === 'tta') this.playJangguTta();
      else this.playJangguDeong();
    } else if (instrument === 'jing') {
      this.playJing();
    } else if (instrument === 'buk') {
      this.playBuk();
    }
  }

  playMetronome(isAccent = false) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(isAccent ? 980 : 660, now);
    gain.gain.setValueAtTime(isAccent ? 0.25 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }
}

window.pungmulAudio = new PungmulAudio();
