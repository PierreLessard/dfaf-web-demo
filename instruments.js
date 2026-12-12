import { identities } from './identity.js?v=029519a622';

// Panel maps for the collection. Coordinates are measured against the front-panel
// patch sheets in the official manuals (see MANUALS.md): a 918px-wide PDF render,
// cropped to x = 72..846. Each control is {id, label, x, y, size, value, kind, type}.
const knob = (id, label, x, y, size = 60, value = .5, kind = 'knob') => ({ id, label, x, y, size, value, kind, type: 'knob' });
const toggle = (id, label, x, y, options, value = 0) => ({ id, label, x, y, size: 22, options, value, type: 'switch' });
const key = (id, label, x, y, size = 21) => ({ id, label, x, y, size, type: 'button' });
const range = count => Array.from({ length: count }, (_, i) => i);

const mother = [
  knob('frequency', 'Frequency', 132, 174, 65, .45, 'coarse'),
  knob('pulse', 'Pulse width', 280, 174, 65, .5, 'coarse'),
  knob('mix', 'Mix', 354, 174, 61, .08),
  knob('cutoff', 'Cutoff', 443, 174, 65, .65),
  knob('resonance', 'Resonance', 533, 174, 65, .25),
  knob('volume', 'Volume', 650, 174, 65, .65),
  knob('glide', 'Glide', 132, 249, 61, .05),
  knob('oscMod', 'VCO modulation amount', 280, 249, 61, .08),
  knob('filterMod', 'VCF modulation amount', 575, 249, 61, .45),
  knob('tempo', 'Tempo / gate length', 181, 323, 65, .42, 'coarse'),
  knob('lfo', 'LFO rate', 280, 323, 65, .3, 'coarse'),
  knob('attack', 'Attack', 428, 323, 65, .01),
  knob('decay', 'Decay', 575, 323, 65, .35),
  knob('vcMix', 'VC mix', 650, 323, 65),
  toggle('wave', 'VCO wave', 206, 175, ['Saw', 'Pulse']),
  toggle('vca', 'VCA mode', 594, 175, ['EG', 'On']),
  toggle('oscSource', 'VCO modulation source', 206, 249, ['LFO', 'EG']),
  toggle('oscDest', 'VCO modulation destination', 354, 249, ['Frequency', 'Pulse width']),
  toggle('filterType', 'VCF mode', 428, 249, ['Low pass', 'High pass']),
  toggle('filterSource', 'VCF modulation source', 502, 249, ['LFO', 'EG'], 1),
  toggle('polarity', 'VCF modulation polarity', 650, 249, ['Positive', 'Negative']),
  toggle('lfoWave', 'LFO wave', 354, 323, ['Triangle', 'Square']),
  toggle('sustain', 'Sustain', 502, 323, ['Off', 'On']),
  key('hold', 'Hold / rest', 179, 374),
  key('reset', 'Reset / accent', 179, 405),
  key('shift', 'Shift', 216, 405),
  key('pattern', 'Pattern', 255, 374),
  key('run', 'Run / stop', 255, 405),
  key('octDown', 'Octave down', 302, 405, 28),
  key('octUp', 'Octave up', 344, 405, 28),
  ...range(8).map(i => key('note' + i, ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C octave'][i], 394 + i * 38.2, 405)),
  ...range(5).map(i => key('bank' + i, ['Steps 1–8', 'Steps 9–16', 'Steps 17–24', 'Steps 25–32', 'Set end'][i], [413, 451, 527, 566, 604][i], 374, 18))
];

const sub = [];
for (let lane = 0; lane < 2; lane++) {
  for (let i = 0; i < 4; i++) {
    sub.push(knob(`seq${lane}_${i}`, `Sequencer ${lane + 1} step ${i + 1}`, 102 + i * 48.5, 172 + lane * 65, 27, [.5, .58, .67, .54][i], 'trim'));
  }
}
for (let i = 0; i < 4; i++) {
  sub.push(knob('rhythm' + i, `Rhythm ${i + 1}`, 102 + i * 48.5, 300, 32, [0, .15, .3, .45][i], 'trim'));
  for (let lane = 0; lane < 2; lane++) {
    sub.push(key(`assign${lane}_${i}`, `Rhythm ${i + 1} to sequencer ${lane + 1}`, 102 + i * 48.5, 332 + lane * 23, 21));
  }
}
for (let osc = 0; osc < 2; osc++) {
  const x = 343 + osc * 143;
  sub.push(
    knob('freq' + osc, `VCO ${osc + 1} frequency`, x, 196, 65, .4 + osc * .07, 'coarse'),
    toggle('wave' + osc, `VCO ${osc + 1} wave`, 294 + osc * 240, 196, ['Saw', 'Pulse', 'Mixed']),
    knob('level' + osc, `VCO ${osc + 1} level`, x, 351, 54, .55)
  );
  for (let i = 0; i < 2; i++) {
    sub.push(
      knob(`div${osc}_${i}`, `VCO ${osc + 1} sub ${i + 1} frequency`, x - 36 + i * 72, 261, 46, .15 + i * .15, 'coarse'),
      knob(`sublevel${osc}_${i}`, `VCO ${osc + 1} sub ${i + 1} level`, x - 36 + i * 72, 410, 51, .45)
    );
  }
  for (let i = 0; i < 3; i++) {
    sub.push(key(`pitchAssign${osc}_${i}`, `Sequencer ${osc + 1} pitch to ${['oscillator', 'sub 1', 'sub 2'][i]}`, x - 34 + i * 34, 307, 23));
  }
}
sub.push(
  knob('tempo', 'Tempo', 126, 410, 68, .38, 'coarse'),
  knob('cutoff', 'Cutoff', 593, 172, 64, .65),
  knob('volume', 'Volume', 670, 172, 64, .6),
  knob('resonance', 'Resonance', 593, 252, 64, .2),
  knob('filterMod', 'VCF EG amount', 670, 252, 64, .5),
  knob('filterAttack', 'VCF attack', 593, 331, 64, .01, 'coarse'),
  knob('filterDecay', 'VCF decay', 670, 331, 64, .3, 'coarse'),
  knob('attack', 'VCA attack', 593, 410, 64, .01, 'coarse'),
  knob('decay', 'VCA decay', 670, 410, 64, .4, 'coarse'),
  key('range', 'Sequence octave range', 415, 220, 24),
  key('quantize', 'Quantize', 415, 350, 24),
  key('reset', 'Reset', 185, 389),
  key('eg', 'Envelope mode', 218, 389),
  key('advance', 'Next', 251, 389),
  key('run', 'Play', 194, 415, 27),
  key('trigger', 'Trigger', 242, 415, 27)
);

const lab = [
  knob('frequency', 'VCO frequency', 118, 173, 64, .4, 'coarse'),
  knob('modFrequency', 'Mod VCO frequency', 118, 270, 64, .3, 'coarse'),
  knob('fold', 'VCW fold', 363, 173, 65, .35),
  knob('bias', 'VCW bias', 530, 173, 65, .5),
  knob('blend', 'Blend', 600, 173, 65, .45),
  knob('volume', 'Volume', 670, 173, 65, .6),
  knob('cutoff', 'VCF cutoff', 363, 270, 65, .65),
  knob('resonance', 'Resonance', 530, 270, 65, .25),
  knob('filterType', 'Filter mode', 600, 270, 65, 0),
  knob('uMix', 'U mix 1 level', 670, 270, 65, .3),
  knob('tempo', 'Tempo', 171, 367, 65, .4, 'coarse'),
  knob('egMix', 'EG trigger mix', 600, 367, 65, .5),
  toggle('order', 'Signal order', 446, 222, ['VCW → VCF', 'Parallel', 'VCF → VCW'], 1),
  key('trigger', 'Trigger', 118, 341, 27),
  key('run', 'Run / stop', 118, 394, 27)
];
const labTrims = [
  ['pitchEnv', 'VCO EG1 amount', 179, 173, .2],
  ['seqAmt0', 'Sequencer 1 amount', 224, 173, .45],
  ['oscLevel', 'VCO level', 269, 161, .65],
  ['noise', 'Noise level', 304, 191, 0],
  ['fm', 'Mod → VCO FM amount', 200, 222, .1],
  ['ring', 'Ring modulation level', 269, 222, .1],
  ['noiseTone', 'Noise tone', 304, 252, .5],
  ['modEnv', 'Mod VCO EG1 amount', 179, 270, .1],
  ['seqAmt1', 'Sequencer 2 amount', 224, 270, .4],
  ['modLevel', 'Mod VCO level', 269, 282, .35],
  ['foldEnv', 'Wavefolder EG1 amount', 424, 173, .4],
  ['foldSeq', 'Wavefolder sequence amount', 469, 173, .3],
  ['filterMod', 'Filter EG1 amount', 424, 270, .4],
  ['filterSeq', 'Filter sequence amount', 469, 270, .4],
  ['corrupt0', 'Sequencer 1 corrupt', 351, 341, .1],
  ['corrupt1', 'Sequencer 2 corrupt', 351, 394, .15],
  ['range0', 'Sequencer 1 CV range', 529, 341, .45],
  ['range1', 'Sequencer 2 CV range', 529, 394, .4],
  ['filterDecay', 'EG1 decay', 670, 341, .25],
  ['decay', 'EG2 VCA decay', 670, 394, .35]
];
for (const [id, label, x, y, value] of labTrims) lab.push(knob(id, label, x, y, 25, value, 'trim'));
// Each sequencer has a row of four small keys; sequencer 2 has Advance in place of Buffer.
for (let lane = 0; lane < 2; lane++) {
  const ids = [lane ? 'advance' : 'buffer', 'length', 'rotate', 'flip'];
  const names = [lane ? 'advance' : 'buffer', 'length', 'bit shift', 'bit flip'];
  for (let i = 0; i < 4; i++) {
    lab.push(key(ids[i] + lane, `Sequencer ${lane + 1} ${names[i]}`, 222 + i * 30.5, 341 + lane * 53, 16));
  }
}
lab.push(key('reset', 'Reset', 222, 367, 16), key('chain', 'Chain sequences', 252, 367, 16));

// Each patch bay is a 4-column grid read row by row; '>' marks an output.
const jackGrid = rows => rows.flatMap((row, r) => row.split('|').map((label, c) => ({
  label: label.replace(/^>/, ''),
  output: label.startsWith('>'),
  x: 718 + c * 34.5,
  y: 171 + r * 34.5
})));

export const instruments = {
  mother: {
    name: identities.mother,
    signature: 'Semi-modular analog synthesizer',
    top: 128,
    controls: mother,
    manual: 'https://cdn.inmusicbrands.com/Moog/Mother32/Mother_32_Users_Manual.pdf',
    page: 68,
    jacks: jackGrid([
      'EXT. AUDIO|MIX CV|VCA CV|>VCA',
      '>NOISE|VCF CUTOFF|VCF RES.|>VCF',
      'VCO 1V/OCT|VCO LIN FM|>VCO SAW|>VCO PULSE',
      'VCO MOD|LFO RATE|>LFO TRI|>LFO SQ',
      'MIX 1|MIX 2|VC MIX CTRL|>VC MIX',
      'MULT|>MULT 1|>MULT 2|>ASSIGN',
      'GATE|>EG|>KB|>GATE',
      'TEMPO|RUN/STOP|RESET|HOLD'
    ])
  },
  sub: {
    name: identities.sub,
    signature: 'Semi-modular analog polyrhythmic synthesizer',
    top: 128,
    controls: sub,
    manual: 'https://cdn.inmusicbrands.com/Moog/Subharmonicon/Subharmonicon_Manual%20AMZ.pdf',
    page: 49,
    jacks: jackGrid([
      'VCO 1|VCO 1 SUB|VCO 1 PWM|>VCA',
      '>VCO 1|>VCO 1 SUB 1|>VCO 1 SUB 2|VCA',
      'VCO 2|VCO 2 SUB|VCO 2 PWM|>VCA EG',
      '>VCO 2|>VCO 2 SUB 1|>VCO 2 SUB 2|CUTOFF',
      'PLAY|RESET|TRIGGER|>VCF EG',
      'RHYTHM 1|RHYTHM 2|RHYTHM 3|RHYTHM 4',
      '>SEQ 1|>SEQ 1 CLK|>SEQ 2|>SEQ 2 CLK',
      'MIDI IN|CLOCK|>CLOCK|>TRIGGER'
    ])
  },
  lab: {
    name: identities.lab,
    signature: 'Parallel generative analog synthesizer',
    top: 112,
    controls: lab,
    manual: 'https://cdn.inmusicbrands.com/Moog/Labyrinth/LABYRINTH-MANUAL%201.pdf',
    page: 54,
    jacks: jackGrid([
      'VCO 1V/OCT|M VCO SYNC|M VCO 1V/OCT|>VCA',
      'BLEND|>M VCO|>NOISE|>MIXER',
      'VCW IN|FOLD|VCW VCA CV|>EG1',
      'VCF IN|CUTOFF|VCF VCA CV|>EG2',
      'U MIX 1 (RING)|U MIX 2|>U MIX 1+2|EG2 TRIG',
      'CLOCK 1|BIT FLIP 1|>SEQ1 CV|>SEQ1 TRIG',
      'CLOCK 2|BIT FLIP 2|>SEQ2 CV|>SEQ2 TRIG',
      'MIDI|TRIGGER|RESET|>CLOCK'
    ]).map(jack => ({ ...jack, y: jack.y - 16 }))
  }
};

// Starting values, calibrated against the reference patches in FIDELITY.md.
const startingValues = {
  mother: { frequency: .5, mix: 0, oscMod: 0, filterMod: .25, cutoff: .57, decay: .45, glide: 0 },
  sub: {
    freq0: 0, freq1: 7 / 48, div0_0: 14 / 15, div0_1: 12 / 15, div1_0: 14 / 15, div1_1: 11 / 15,
    rhythm0: 1, rhythm1: 14 / 15, rhythm2: 13 / 15, rhythm3: 12 / 15, tempo: Math.log(180 / 20) / Math.log(150),
    filterMod: .65, attack: .12, decay: .55, filterAttack: .1, filterDecay: .5, range: 2, quantize: 0, eg: 1,
    // Rhythm 1 drives sequencer 1, rhythm 2 drives sequencer 2, each into its oscillator.
    assign0_0: 1, assign1_1: 1, pitchAssign0_0: 1, pitchAssign1_0: 1
  },
  lab: {
    frequency: Math.log(220 / 20) / Math.log(250), modFrequency: Math.log(110 / .01) / Math.log(130000),
    pitchEnv: .5, modEnv: .5, foldEnv: .5, filterMod: .5, seqAmt0: 1, seqAmt1: 1, oscLevel: .45, modLevel: 0,
    noise: 0, ring: 0, fm: 0, fold: .18, bias: .5, foldSeq: 0, filterSeq: 0, blend: .65, cutoff: .8, uMix: .5,
    range0: .5, range1: .5, corrupt0: 0, corrupt1: 0, filterDecay: .45, decay: .6, egMix: .5
  }
};
for (const [model, values] of Object.entries(startingValues)) {
  for (const control of instruments[model].controls) {
    if (values[control.id] !== undefined) control.value = values[control.id];
  }
}

export const initialState = model => Object.fromEntries(instruments[model].controls.map(c => [c.id, c.value ?? 0]));

// Tempo knob to BPM: Undertone's control is exponential, the others linear.
export const tempoBpm = (model, value) => Math.round(model === 'sub' ? 20 * 150 ** value : 30 + value * 210);

// Accessible value text for a control at its current setting.
const bipolarControls = { lab: ['pitchEnv', 'modEnv', 'foldEnv', 'filterMod', 'bias'], sub: ['filterMod'], mother: [] };
export function formatValue(model, control, value) {
  if (control.options) return control.options[value];
  if (control.id === 'tempo') return `${tempoBpm(model, value)} BPM`;
  if (control.id.startsWith('rhythm') || control.id.startsWith('div')) return `÷ ${16 - Math.round(value * 15)}`;
  if (bipolarControls[model].includes(control.id)) return `${Math.round((value - .5) * 200)}%`;
  return `${Math.round(value * 100)}%`;
}

// Hardware dimensions in the manual coordinate space. Do not apply one scale to
// every control: keys, transport caps, trimmers and large dials differ physically.
export function hardwareSpec(model, c) {
  if (model === 'sub' && c.id.startsWith('div')) return { width: 49, height: 49, skin: c.kind };
  if (c.type === 'knob') {
    const size = c.size * (c.kind === 'trim' ? 1 : .9);
    return { width: size, height: size, skin: c.kind };
  }
  if (c.type === 'switch') return { width: 25, height: 25, skin: 'toggle' };
  if (model === 'mother') {
    const octave = c.id.startsWith('oct');
    return { width: octave ? 25 : 19, height: octave ? 28 : 18, skin: 'ivory' };
  }
  if (model === 'sub') {
    if (c.id === 'run' || c.id === 'trigger') return { width: 37, height: 21, skin: 'ivory' };
    if (c.id.startsWith('assign')) return { width: 28, height: 16, skin: 'ivory' };
    if (c.id === 'range' || c.id === 'quantize') return { width: 26, height: 16, skin: 'ivory' };
    return { width: 21, height: 20, skin: 'ivory' };
  }
  const transport = c.id === 'run' || c.id === 'trigger';
  const skin = c.id === 'run' ? 'red'
    : c.id === 'trigger' ? 'ivory-round'
    : c.id.startsWith('length') ? 'cyan'
    : c.id.startsWith('rotate') ? 'coral'
    : c.id.startsWith('flip') ? 'mint'
    : 'black-round';
  return { width: transport ? 24 : 9, height: transport ? 24 : 9, skin };
}

// Switch positions from top to bottom, as option indices.
export const switchOrder = {
  mother: {
    wave: [1, 0], vca: [1, 0], oscSource: [1, 0], oscDest: [1, 0], filterType: [1, 0],
    filterSource: [1, 0], polarity: [0, 1], lfoWave: [1, 0], sustain: [1, 0]
  },
  sub: { wave0: [1, 2, 0], wave1: [1, 2, 0] },
  lab: { order: [0, 1, 2] }
};
