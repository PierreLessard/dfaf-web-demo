import { base } from './patches.js?v=9c138ed872';

const limit = (value, min, max) => Math.max(min, Math.min(value, max));
const oversample = 2;
const rate = sampleRate * oversample;
const fastAttack = 1 - Math.exp(-1 / (.00024 * rate));
const slowAttack = 1 - Math.exp(-1 / (.024 * rate));
const slew = 1 - Math.exp(-1 / (.004 * rate));

function blep(phase, increment) {
  if (phase < increment) {
    const t = phase / increment;
    return 2 * t - t * t - 1;
  }
  if (phase > 1 - increment) {
    const t = (phase - 1) / increment;
    return t * t + 2 * t + 1;
  }
  return 0;
}

function wave(phase, increment, square) {
  if (!square) return 1 - 4 * Math.abs(phase - .5);
  return (phase < .5 ? 1 : -1) + blep(phase, increment) - blep((phase + .5) % 1, increment);
}

const smoothed = ['freq1','freq2','eg1','eg2','fm','mix1','mix2','noise','cutoff',
  'resonance','filterEnv','noiseMod','volume'];

class DfafVoice extends AudioWorkletProcessor {
  constructor() {
    super();
    this.settings = base;
    this.smooth = {...base};
    this.routes = {};
    this.signals = {audio:0, amp:0, filter:0, pitchEnv:0, osc1:0, osc2:0, trig:0, vel:1, pitch:0};
    this.phase1 = 0;
    this.phase2 = 0;
    this.poles = new Float64Array(4);
    this.envelopes = [0,0,0];
    this.targets = [0,0,0];
    this.step = 0;
    this.clock = 0;
    this.armed = false;
    this.runGate = false;
    this.active = false;
    this.needsStep = false;
    this.pulse = 0;
    this.clockHigh = false;
    this.triggerHigh = false;
    this.pitchSlide = 0;
    this.dc = 0;
    this.port.onmessage = ({data}) => {
      switch (data.type) {
        case 'settings':
          this.settings = data.state;
          this.routes = data.routes;
          break;
        case 'select':
          this.step = data.step;
          break;
        case 'run':
          this.armed = true;
          this.needsStep = false;
          this.clock = 0;
          break;
        case 'stop':
          this.armed = false;
          break;
        case 'trigger':
          this.trigger();
          break;
      }
    };
  }

  cv(input, fallback = 0) {
    return this.signals[this.routes[input]] ?? fallback;
  }

  updateStepSignals() {
    this.signals.pitch = (this.settings.pitch[this.step] - .5) * 2;
    this.signals.vel = this.settings.velocity[this.step];
  }

  trigger() {
    this.updateStepSignals();
    const velocity = limit(this.cv('velIn', this.settings.velocity[this.step]), 0, 1);
    this.targets.fill(velocity);
  }

  tick(advance) {
    if (advance) this.step = (this.step + 1) % 8;
    this.updateStepSignals();
    this.port.postMessage({step: this.step});
    this.pulse = Math.round(rate * .001);
    this.signals.trig = 1;
    if (!this.routes.trigIn) this.trigger();
  }

  envelope(index, attack, seconds) {
    let level = this.envelopes[index];
    const target = this.targets[index];
    if (level < target * .98) {
      level += (target - level) * attack;
    } else {
      this.targets[index] = 0;
      level *= Math.exp(-1 / (rate * seconds));
    }
    this.envelopes[index] = level;
    return level;
  }

  voice() {
    const p = this.settings;
    const s = this.smooth;
    const signals = this.signals;
    const gate = this.cv('runIn') > .5;
    const clockHigh = this.cv('clockIn') > .5;
    const triggerHigh = this.cv('trigIn') > .5;
    if (this.routes.runIn && gate !== this.runGate) {
      this.armed = gate;
      if (gate) this.clock = 0;
    }
    this.runGate = gate;
    if (this.active !== this.armed) {
      this.active = this.armed;
      this.port.postMessage({running: this.active});
    }
    if (this.routes.clockIn) {
      if (clockHigh && !this.clockHigh) this.tick(true);
    } else if (this.active) {
      if (this.clock <= 0) {
        this.tick(this.needsStep);
        this.needsStep = true;
        this.clock += 1;
      }
      const tempo = limit(p.tempo * 2 ** (this.cv('tempoIn') * 2), 10, 1440);
      this.clock -= tempo / (15 * rate);
    }
    if (this.routes.trigIn && ((triggerHigh && !this.triggerHigh)
        || (this.routes.trigIn === 'trig' && this.pulse === Math.round(rate * .001)))) this.trigger();
    this.clockHigh = clockHigh;
    this.triggerHigh = triggerHigh;
    signals.trig = this.pulse > 0 ? 1 : 0;
    if (this.pulse > 0) this.pulse--;

    this.updateStepSignals();
    this.pitchSlide += (signals.pitch - this.pitchSlide) * slew;
    const decay = (value, input, floor, range) => floor * range ** limit(value + this.cv(input) * .6, 0, 1)
      * (.85 + signals.vel * .27);
    signals.pitchEnv = this.envelope(0, fastAttack, decay(p.pitchDecay,'pitchD',.003,1100));
    signals.filter = this.envelope(1, fastAttack, decay(p.filterDecay,'filterD',.004,950));
    signals.amp = this.envelope(2, p.attack ? slowAttack : fastAttack, decay(p.ampDecay,'ampD',.004,2200));

    for (const key of smoothed) s[key] += (p[key] - s[key]) * slew;
    const pitch = this.pitchSlide * 5;
    const pitch1 = (s.freq1 - .5) * 10 + (p.pitchMode === 1 ? pitch : 0)
      + this.cv('osc1In') * 5 + (s.eg1 - .5) * 12 * signals.pitchEnv;
    const inc1 = limit(220 * 2 ** pitch1 / rate, 1 / rate, .18);
    this.phase1 += inc1;
    const restart = this.phase1 >= 1;
    if (restart) this.phase1 -= 1;
    signals.osc1 = wave(this.phase1, inc1, p.wave1);
    const fm = limit(s.fm + this.cv('fmIn') * .75, 0, 1);
    const pitch2 = (s.freq2 - .5) * 10 + (p.pitchMode ? pitch : 0) + this.cv('osc2In') * 5
      + (s.eg2 - .5) * 12 * signals.pitchEnv + fm * 5 * signals.osc1;
    const inc2 = limit(220 * 2 ** pitch2 / rate, 1 / rate, .18);
    this.phase2 = restart && p.sync ? 0 : (this.phase2 + inc2) % 1;
    signals.osc2 = wave(this.phase2, inc2, p.wave2);

    const whiteNoise = Math.random() * 2 - 1;
    const noise = this.cv('ext', whiteNoise);
    const mix = signals.osc1 * s.mix1 + signals.osc2 * s.mix2
      + noise * limit(s.noise + this.cv('noiseIn'), 0, 1.5) * .85;
    const cutoff = limit(23 * 2 ** (s.cutoff * 9.6 + (s.filterEnv - .5) * 12 * signals.filter
      + this.cv('filterIn', whiteNoise) * s.noiseMod * 5), 22, 16000);
    const coefficient = 1 - Math.exp(-2 * Math.PI * cutoff / rate);
    const poles = this.poles;
    const drive = Math.tanh(mix * 1.45 - s.resonance * 4.05 * poles[3]);
    poles[0] += coefficient * (drive - poles[0]);
    for (let i = 1; i < 4; i++) poles[i] += coefficient * (poles[i - 1] - poles[i]);
    const high = drive - 4 * poles[0] + 6 * poles[1] - 4 * poles[2] + poles[3];
    const filtered = p.filterMode ? high : poles[3];
    const amp = limit(signals.amp + this.cv('vca'), 0, 1.7);
    const sample = Math.tanh(filtered * amp * 1.7) * s.volume;
    this.dc += .001 * (sample - this.dc);
    signals.audio = sample - this.dc;
    return signals.audio;
  }

  process(_inputs, outputs) {
    const channel = outputs[0][0];
    for (let i = 0; i < channel.length; i++) {
      channel[i] = (this.voice() + this.voice()) / oversample;
    }
    return true;
  }
}

registerProcessor('dfaf-voice', DfafVoice);
