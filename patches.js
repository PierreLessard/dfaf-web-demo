// Starting patches for every instrument. DFAF patches carry full panel state;
// collection patches override their instrument's control defaults.

export const base = {
  tempo: 124, freq1: .29, freq2: .48, wave1: 0, wave2: 0,
  eg1: .81, eg2: .54, pitchDecay: .33, sync: 0, fm: .08, pitchMode: 1,
  mix1: .92, mix2: .3, noise: .16, cutoff: .53, resonance: .29,
  filterMode: 0, noiseMod: .42, filterEnv: .76, filterDecay: .35, attack: 0, ampDecay: .39, volume: .76,
  pitch: [.46, .56, .44, .58, .46, .51, .47, .65],
  velocity: [1, .21, .62, .56, .97, .24, .76, .38]
};

export const dfafPatches = [
  {
    name: 'Warehouse Pulse', description: 'Deep kicks with a pitch-driven filter.',
    cables: { filterIn: 'pitch' },
    values: base
  },
  {
    name: 'Metal Works', description: 'Ringing hits and hard-edged FM.',
    cables: { filterIn: 'osc2' },
    values: {
      ...base, tempo: 138, freq1: .52, freq2: .64, wave2: 1, fm: .58,
      mix1: .4, mix2: .78, noiseMod: .27, cutoff: .65, resonance: .48, ampDecay: .28,
      pitch: [.5, .60, .45, .53, .58, .49, .63, .51], velocity: [.92, .56, .66, 0, .79, .5, .7, .35]
    }
  },
  {
    name: 'Dust Hats', description: 'Short bursts of high-pass noise.',
    values: {
      ...base, tempo: 116, mix1: 0, mix2: 0, noise: 1, filterMode: 1, cutoff: .64,
      noiseMod: .1, filterEnv: .39, filterDecay: .24, ampDecay: .25, volume: .88, pitchMode: 0,
      velocity: [.62, .31, .91, .38, .58, .22, 1, .39]
    }
  },
  {
    name: 'Low Orbit', description: 'Rounded toms with a falling pitch.',
    values: {
      ...base, tempo: 105, freq1: .33, freq2: .37, mix2: .47, noise: .05, noiseMod: 0, eg1: .69,
      eg2: .6, cutoff: .39, resonance: .39, ampDecay: .48,
      pitch: [.50, .55, .58, .51, .49, .52, .59, .54], velocity: [1, .29, .72, .48, .89, .28, .71, .51]
    }
  },
  {
    name: 'Sub Kick', description: 'Low kicks with short decay and rests.',
    values: {
      ...base, tempo: 112, freq1: .18, freq2: .21, eg1: .88, pitchDecay: .19,
      mix1: .95, mix2: .16, noise: .1, cutoff: .36, filterEnv: .48, ampDecay: .27,
      pitch: [.46, .46, .48, .46, .46, .53, .46, .43], velocity: [1, 0, .72, 0, .96, .32, .58, 0]
    }
  },
  {
    name: 'Backbeat', description: 'Noise-heavy hits with softer ghost notes.',
    values: {
      ...base, tempo: 124, freq1: .33, freq2: .53, mix1: .36, mix2: .2,
      noise: .86, cutoff: .54, resonance: .25, filterDecay: .27, ampDecay: .32,
      velocity: [.44, 0, .94, 0, .31, .52, 1, .18]
    }
  },
  {
    name: 'Sync Steps', description: 'Hard-synced tones with uneven accents.',
    cables: { fmIn: 'vel' },
    values: {
      ...base, tempo: 126, sync: 1, freq1: .35, freq2: .68, fm: .22,
      eg1: .43, eg2: .74, cutoff: .54, ampDecay: .32,
      pitch: [.36, .48, .36, .59, .67, .36, .54, .44], velocity: [1, 0, .57, .74, 0, .86, .36, .65]
    }
  },
  {
    name: 'Brush Taps', description: 'Soft attacks and filtered noise.',
    cables: { filterIn: 'vel' },
    values: {
      ...base, tempo: 94, freq1: .27, freq2: .39, mix1: .25, mix2: .12,
      noise: .68, attack: .31, cutoff: .39, resonance: .34, filterEnv: .6, ampDecay: .47,
      velocity: [.79, .21, .42, .18, .71, .3, .53, .29]
    }
  }
];

// DFAF patch bay as [id, label, isOutput], in the hardware's row order.
export const dfafSockets = [
  ['trigIn', 'Trigger'], ['vca', 'VCA CV'], ['audio', 'VCA', true],
  ['velIn', 'Velocity'], ['ampD', 'VCA Decay'], ['amp', 'VCA EG', true],
  ['ext', 'Ext Audio'], ['filterD', 'VCF Decay'], ['filter', 'VCF EG', true],
  ['noiseIn', 'Noise Level'], ['pitchD', 'VCO Decay'], ['pitchEnv', 'VCO EG', true],
  ['filterIn', 'VCF Mod'], ['osc1In', 'VCO 1 CV'], ['osc1', 'VCO 1', true],
  ['fmIn', '1→2 FM Amt'], ['osc2In', 'VCO 2 CV'], ['osc2', 'VCO 2', true],
  ['tempoIn', 'Tempo'], ['runIn', 'Run / Stop'], ['clockIn', 'Adv / Clock'],
  ['trig', 'Trigger', true], ['vel', 'Velocity', true], ['pitch', 'Pitch', true]
];

const subTempo = bpm => Math.log(bpm / 20) / Math.log(150);
const slow = { cutoff: .5, decay: .82, resonance: .25 };
const bright = { cutoff: .72, decay: .48, resonance: .45 };

// Parameter overrides and optional sequencer data are loaded together.
export const collectionPatches = {
  mother: [
    { name: 'First exploration' },
    { name: 'Slow motion', values: { ...slow, tempo: .12 } },
    { name: 'Bright machinery', values: { ...bright, tempo: .65, wave: 1, pulse: .35, filterMod: .5 } },
    {
      name: 'Square bass',
      values: {
        tempo: .38, frequency: .27, wave: 1, pulse: .38, cutoff: .36,
        resonance: .43, filterSource: 1, filterMod: .37, decay: .31, glide: .14
      },
      sequence: { notes: [0, 0, 12, 0, 7, 0, 3, 5] }
    },
    {
      name: 'PWM keys',
      values: {
        tempo: .35, wave: 1, pulse: .53, oscDest: 1, oscMod: .31,
        lfo: .18, cutoff: .61, attack: .18, decay: .5, sustain: 1
      },
      sequence: { notes: [0, 4, 7, 11, 12, 7, 4, 2] }
    },
    {
      name: 'Noise ticks',
      values: { tempo: .57, mix: .82, filterType: 1, cutoff: .57, resonance: .16, filterMod: 0, attack: .01, decay: .18 }
    },
    {
      name: 'Glide lead',
      values: {
        tempo: .25, frequency: .66, glide: .34, cutoff: .55,
        resonance: .56, filterSource: 1, filterMod: .19, decay: .61, sustain: 1
      },
      sequence: { notes: [0, 7, 12, 10, 5, 3, 7, 0] }
    }
  ],
  sub: [
    { name: 'Harmonic steps' },
    { name: 'Slow motion', values: { ...slow, tempo: subTempo(80) } },
    { name: 'Bright machinery', values: { ...bright, tempo: subTempo(260), wave0: 2, wave1: 1, filterMod: .75 } },
    {
      name: 'Clockwork',
      values: {
        tempo: subTempo(184), freq1: 5 / 48, rhythm0: 14 / 15,
        rhythm1: 13 / 15, rhythm2: 11 / 15, assign0_2: 1, seq0_1: .33, seq1_3: .7, cutoff: .59
      }
    },
    {
      name: 'Low fifths',
      values: {
        tempo: subTempo(103), cutoff: .41, resonance: .27,
        freq1: 7 / 48, div0_0: 13 / 15, div0_1: 11 / 15, div1_1: 10 / 15, level0: .25,
        level1: .28, sublevel0_0: .73, sublevel1_0: .61, filterMod: .47, decay: .65
      }
    },
    {
      name: 'Just chords',
      values: {
        tempo: subTempo(126), quantize: 3, freq1: 4 / 48, rhythm1: 12 / 15,
        seq0_1: .58, seq0_2: .78, seq1_1: .65, seq1_2: .7, cutoff: .54, decay: .61
      }
    },
    {
      name: 'Pulse lattice',
      values: {
        tempo: subTempo(219), wave0: 2, wave1: 2, sublevel0_0: .18,
        sublevel1_0: .18, div0_0: 12 / 15, div1_1: 13 / 15, rhythm1: 13 / 15,
        cutoff: .63, filterMod: .69, decay: .36
      }
    }
  ],
  lab: [
    { name: 'Glass steps' },
    { name: 'Slow motion', values: { ...slow, tempo: .12 } },
    { name: 'Folded metal', values: { ...bright, tempo: .65, fold: .65, fm: .3, ring: .15, modLevel: .2, blend: .35, order: 0 } },
    {
      name: 'Sparse bells',
      values: { tempo: .25, fm: .19, ring: .27, modFrequency: .86, fold: .1, blend: .72, resonance: .38, decay: .47 },
      sequence: { bits: [[1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 0, 0, 1, 0, 0, 0]] }
    },
    {
      name: 'Folded bass',
      values: {
        tempo: .38, frequency: .37, modFrequency: .75, fold: .56,
        bias: .61, foldEnv: .68, blend: .24, cutoff: .52, order: 2, decay: .47
      },
      sequence: { bits: [[1, 0, 1, 0, 1, 1, 0, 1], [1, 0, 0, 0, 1, 0, 0, 0]] }
    },
    {
      name: 'Dust circuit',
      values: {
        tempo: .48, noise: .64, noiseTone: .74, oscLevel: .21,
        modLevel: .08, fold: .26, cutoff: .59, resonance: .59, filterType: .77, blend: .8, decay: .35
      },
      sequence: { bits: [[1, 1, 0, 1, 0, 1, 1, 0], [1, 0, 0, 1, 0, 0, 1, 0]] }
    },
    {
      name: 'Shifting tones',
      values: {
        tempo: .32, pitchEnv: .56, modFrequency: .81,
        oscLevel: .57, modLevel: .31, fm: .10, fold: .31, blend: .49, corrupt0: .39,
        corrupt1: .27, range0: .32, range1: .36, decay: .59
      }
    }
  ]
};
