// Printed faceplate text and indicators, independent of transport and patch state.
// Coordinates share the manual reference space in instruments.js.
const range = count => Array.from({ length: count }, (_, i) => i);
const digit = id => Number(id.slice(-1));

const common = {
  frequency: 'FREQUENCY', pulse: 'PULSE WIDTH', mix: 'MIX', cutoff: 'CUTOFF', resonance: 'RESONANCE',
  volume: 'VOLUME', glide: 'GLIDE', oscMod: 'VCO MOD AMOUNT', filterMod: 'VCF MOD AMOUNT',
  tempo: 'TEMPO / GATE LENGTH', lfo: 'LFO RATE', attack: 'ATTACK', decay: 'DECAY', vcMix: 'VC MIX',
  wave: 'VCO WAVE', vca: 'VCA MODE', oscSource: 'VCO MOD SOURCE', oscDest: 'VCO MOD DEST',
  filterType: 'VCF MODE', filterSource: 'VCF MOD SOURCE', polarity: 'VCF MOD POLARITY', lfoWave: 'LFO WAVE',
  sustain: 'SUSTAIN', hold: 'HOLD / REST', reset: 'RESET', shift: 'SHIFT', pattern: 'PATTERN',
  run: 'RUN / STOP', octDown: 'KB', octUp: 'STEP', trigger: 'TRIGGER', advance: 'NEXT',
  range: 'SEQ OCT', quantize: 'QUANTIZE', eg: 'EG'
};

const motherCaptions = {
  reset: 'RESET / ACCENT', shift: '(SHIFT)', pattern: 'PATTERN (BANK)', run: 'RUN / STOP (REC)',
  octDown: '(KB)', octUp: '(STEP)'
};

const labCaptions = {
  tempo: 'TEMPO', frequency: 'VCO FREQUENCY', modFrequency: 'MOD VCO FREQUENCY', fold: 'VCW FOLD',
  bias: 'VCW BIAS', blend: 'BLEND', filterType: 'FILTER MODE', uMix: 'U MIX 1 LVL', egMix: 'EG TRIG MIX',
  order: 'ORDER', pitchEnv: 'EG1 AMT', seqAmt0: 'SEQ1 AMT', oscLevel: 'VCO LVL', noise: 'NOISE LVL',
  fm: 'MOD → VCO FM AMT', ring: 'RING MOD LVL', noiseTone: 'NOISE TONE', modEnv: 'EG1 AMT',
  seqAmt1: 'SEQ2 AMT', modLevel: 'MOD VCO LVL', foldEnv: 'EG1 / CV AMT', foldSeq: 'SEQ1 AMT',
  filterMod: 'EG1 / CV AMT', filterSeq: 'SEQ2 AMT', corrupt0: 'CORRUPT', corrupt1: 'CORRUPT',
  range0: 'SEQ1 CV RANGE', range1: 'SEQ2 CV RANGE', filterDecay: 'EG1 DECAY', decay: 'EG2 / VCA DECAY',
  buffer0: 'BUFFER', length0: 'LENGTH', length1: 'LENGTH', rotate0: 'BIT SHIFT', rotate1: 'BIT SHIFT',
  flip0: 'BIT FLIP', flip1: 'BIT FLIP', advance1: 'ADVANCE', chain: 'CHAIN SEQ'
};

const subCaptions = {
  tempo: 'TEMPO', filterMod: 'VCF EG AMT', filterAttack: 'VCF ATTACK', filterDecay: 'VCF DECAY',
  attack: 'VCA ATTACK', decay: 'VCA DECAY'
};
const subPatterns = [
  [/^seq/, id => `STEP ${digit(id) + 1}`],
  [/^rhythm/, id => `RHYTHM ${digit(id) + 1}`],
  [/^freq/, id => `VCO ${digit(id) + 1} FREQ`],
  [/^wave/, id => `VCO ${digit(id) + 1} WAVE`],
  [/^level/, id => `VCO ${digit(id) + 1} LEVEL`],
  [/^sublevel/, id => `SUB ${digit(id) + 1} LEVEL`],
  [/^div/, id => `SUB ${digit(id) + 1} FREQ`]
];

export function caption(model, control) {
  const { id } = control;
  if (model === 'lab' && labCaptions[id]) return labCaptions[id];
  if (model === 'mother') {
    if (motherCaptions[id]) return motherCaptions[id];
    if (id.startsWith('note')) return String(digit(id) + 1);
    if (id.startsWith('bank')) return ['1–8', '9–16', '17–24', '25–32', 'SET END'][digit(id)];
  }
  if (model === 'sub') {
    if (subCaptions[id]) return subCaptions[id];
    const match = subPatterns.find(([pattern]) => pattern.test(id));
    if (match) return match[1](id);
  }
  return common[id] || control.label.toUpperCase();
}

// Text printed on Undertone's small keys.
export function keyCapText(id) {
  if (id.startsWith('assign')) return 'SEQ ' + (Number(id[6]) + 1);
  if (id.startsWith('pitchAssign')) return ['OSC ' + (Number(id[11]) + 1), 'SUB 1', 'SUB 2'][digit(id)];
  return { run: 'PLAY', trigger: 'TRIGGER', reset: 'RESET', eg: 'EG', advance: 'NEXT', range: 'SEQ OCT', quantize: 'QUANTIZE' }[id] || '';
}

// Upper and lower switch legends. Wave switches print symbols in the panel art instead.
const switchLabels = {
  wave: ['PULSE', 'SAW'], vca: ['ON', 'EG'], oscSource: ['EG / VCO MOD', 'LFO'], oscDest: ['PULSE WIDTH', 'FREQUENCY'],
  filterType: ['HI PASS', 'LOW PASS'], filterSource: ['EG', 'LFO'], polarity: ['+', '−'],
  lfoWave: ['PULSE', 'TRIANGLE'], sustain: ['ON', 'OFF'], order: ['VCW → VCF', 'VCF → VCW']
};
export function switchLegends(model, control) {
  if ((model === 'sub' && control.id.startsWith('wave')) || ['wave', 'lfoWave'].includes(control.id)) return [];
  return switchLabels[control.id] || ['', ''];
}

// Scale endpoints printed either side of a dial, below its center.
export const dialLegends = {
  mother: { mix: ['VCO', 'NOISE / EXT'], cutoff: ['20Hz', '20kHz'], vcMix: ['LO / MIX 1', 'HI / MIX 2'] },
  sub: { filterMod: ['(−)', '(+)'] },
  lab: {}
};

// Print positions are measured independently of cap size using the front photos.
const printedBaselines = {
  mother: {
    hold: 384, pattern: 384, reset: 416, shift: 416, run: 416, octDown: 422, octUp: 422,
    wave: 151, vca: 151, oscSource: 226, oscDest: 226, filterType: 226,
    filterSource: 226, polarity: 226, lfoWave: 301, sustain: 301
  },
  sub: {
    freq0: 159, freq1: 159, wave0: 162, wave1: 162,
    level0: 329, level1: 329, tempo: 377,
    div0_0: 238, div0_1: 238, div1_0: 238, div1_1: 238
  },
  lab: {
    frequency: 138, modFrequency: 235, fold: 138, bias: 138, blend: 138, volume: 138,
    pitchEnv: 155, seqAmt0: 155, oscLevel: 144, noise: 175, fm: 204, ring: 204, noiseTone: 237,
    modEnv: 252, seqAmt1: 252, modLevel: 266, cutoff: 235, foldEnv: 155, foldSeq: 155,
    filterMod: 252, filterSeq: 252, resonance: 235, filterType: 235, uMix: 235,
    order: 200, trigger: 324, run: 376, tempo: 331, egMix: 331, filterDecay: 325, decay: 378,
    corrupt0: 325, corrupt1: 378, range0: 325, range1: 378,
    buffer0: 331, length0: 331, rotate0: 331, flip0: 331, reset: 358, chain: 358,
    advance1: 384, length1: 384, rotate1: 384, flip1: 384
  }
};

// Where a control's caption is printed: measured, or just above (knobs,
// switches) or below (keys) the hardware.
export function printPosition(model, control, spec) {
  const y = printedBaselines[model][control.id];
  if (y !== undefined) return [control.x, y];
  if (control.type === 'button') return [control.x, control.y + spec.height / 2 + 3];
  return [control.x, control.y - spec.width / 2 - 3];
}

// Fasteners: the top row sits on the faceplate, the bottom row in the signature strip.
export const screwColumns = {
  mother: [100, 334, 579, 818],
  sub: { top: [88, 256, 630, 828], bottom: [88, 373, 630, 828] },
  lab: [100, 334, 579, 818]
};

// Additional printing, indicators and ports for each panel.
// label: [text, x, y, width, classes]; led: [x, y, kind, lane, index].
const legend = 'panel-legend';
const centered = 'panel-legend centered-legend';
const heading = 'panel-heading';

export const panelExtras = {
  mother: {
    midiPort: [114, 395],
    headings: [],
    leds: [
      ...range(8).flatMap(i => [[280 + i * 11.8, 374, 'octave', 0, i], [394 + i * 38.2, 426, 'sequence', 0, i]]),
      [216, 374, 'shift', 0, 0],
      [114, 326, 'midi', 0, 0],
      [319, 323, 'lfo', 0, 0]
    ],
    labels: [
      ['MIDI IN', 114, 367, 48, 'panel-label'],
      ['OCTAVE / LOCATION', 321, 367, 100, `${legend} octave-legend`],
      ['(SWING)', 181, 355, 36, `${legend} below`],
      ['200Hz', 410, 155, 32, legend],
      ['2kHz', 476, 155, 32, legend],
      ...range(8).map(i => [String(i + 1), 280 + i * 11.8, 381, 9, `${legend} below`])
    ]
  },
  sub: {
    headings: [
      ['SEQUENCER 1', 175, 146, 150, heading],
      ['SEQUENCER 2', 175, 211, 150, heading]
    ],
    leds: [
      ...range(2).flatMap(lane => range(4).map(i => [102 + i * 48.5, 198 + lane * 65, 'sequence', lane, i])),
      ...range(3).map(i => [415, 173 + i * 12.5, 'range', 0, i]),
      ...range(4).map(i => [415, 287 + i * 13, 'quantize', 0, i]),
      [702, 394, 'midi', 0, 0]
    ],
    labels: [
      ...['±5', '±2', '±1'].map((text, i) => [text, 425, 176 + i * 12.5, 18, legend]),
      ...['12-ET', '8-ET', '12-JI', '8-JI'].map((text, i) => [text, 428, 290 + i * 13, 28, legend]),
      ['OSCILLATORS', 415, 136, 89, `${heading} centered-legend`],
      ['1', 285, 142, 12, `${centered} oscillator-number`],
      ['2', 544, 142, 12, `${centered} oscillator-number`],
      ['POLYRHYTHM', 175, 272, 120, heading],
      ['SEQ 1 ASSIGN', 343, 290, 85, `${centered} assignment-heading`],
      ['SEQ 2 ASSIGN', 486, 290, 85, `${centered} assignment-heading`]
    ]
  },
  lab: {
    headings: [],
    leds: [
      ...range(2).flatMap(lane => range(8).map(i => [386 + i * 15.35, 341 + lane * 53, 'sequence', lane, i])),
      [100, 394, 'run', 0, 0],
      [284, 367, 'chain', 0, 0],
      [702, 378, 'midi', 0, 0]
    ],
    labels: [
      // Dial endpoints, measured from the front-panel photo against the jack grid.
      ...[
        ['20Hz', 87, 207], ['5kHz', 145, 207], ['LO', 87, 304], ['1.3kHz', 145, 304],
        ['(−)', 508, 207], ['(+)', 550, 207], ['VCW', 577, 207], ['VCF', 621, 207],
        ['20Hz', 341, 304], ['20kHz', 384, 304], ['LP', 577, 304], ['BP', 621, 304],
        ['SEQ1', 577, 402], ['SEQ2', 621, 402]
      ].map(([text, x, y]) => [text, x, y, 35, `${centered} dial-legend`]),
      ['SEQ1', 372, 341, 24, centered],
      ['SEQ2', 372, 394, 24, centered],
      ['BITS', 440, 324, 65, heading],
      ...range(8).map(i => [String(i + 1), 386 + i * 15.35, 371, 12, legend]),
      ['PARALLEL', 476, 222, 42, centered],
      ['(HOLD TO SAVE)', 222, 320.5, 55, legend],
      ['(QTZ SCALE)', 283, 320.5, 38, legend],
      ['QTZ', 237, 185, 18, centered],
      ['QTZ', 237, 282, 18, centered],
      ...[[179, 173], [179, 270], [424, 173], [424, 270]].flatMap(([x, y]) => [
        ['(−)', x - 14, y + 12, 12, centered],
        ['(+)', x + 14, y + 12, 12, centered]
      ])
    ]
  }
};
