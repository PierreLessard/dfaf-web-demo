export const base = {
  tempo: 124, freq1: .29, freq2: .48, wave1: 0, wave2: 0,
  eg1: .81, eg2: .54, pitchDecay: .33, sync: 0, fm: .08, pitchMode: 1,
  mix1: .92, mix2: .3, noise: .16, cutoff: .53, resonance: .29,
  filterMode: 0, noiseMod: .42, filterEnv: .76, filterDecay: .35, attack: 0, ampDecay: .39, volume: .76,
  pitch: [.46,.56,.44,.58,.46,.51,.47,.65],
  velocity: [1,.21,.62,.56,.97,.24,.76,.38]
};

export const patches = {
  warehouse: base,
  metal: {...base, tempo: 138, freq1: .52, freq2: .64, wave2: 1, fm: .58,
    mix1: .4, mix2: .78, noiseMod: .27, cutoff: .65, resonance: .48, ampDecay: .28,
    pitch: [.5,.60,.45,.53,.58,.49,.63,.51], velocity: [.92,.56,.66,0,.79,.5,.7,.35]},
  hats: {...base, tempo: 116, mix1: 0, mix2: 0, noise: 1, filterMode: 1, cutoff: .64,
    noiseMod: .1, filterEnv: .39, filterDecay: .24, ampDecay: .25, volume: .88, pitchMode: 0,
    velocity: [.62,.31,.91,.38,.58,.22,1,.39]},
  toms: {...base, tempo: 105, freq1: .33, freq2: .37, mix2: .47, noise: .05, noiseMod: 0, eg1: .69,
    eg2: .6, cutoff: .39, resonance: .39, ampDecay: .48,
    pitch: [.50,.55,.58,.51,.49,.52,.59,.54], velocity: [1,.29,.72,.48,.89,.28,.71,.51]}
};

// Rows follow the hardware patch bay, including its two bottom rows.
export const sockets = [
  ['trigIn','Trigger'], ['vca','VCA CV'], ['audio','VCA',true],
  ['velIn','Velocity'], ['ampD','VCA Decay'], ['amp','VCA EG',true],
  ['ext','Ext Audio'], ['filterD','VCF Decay'], ['filter','VCF EG',true],
  ['noiseIn','Noise Level'], ['pitchD','VCO Decay'], ['pitchEnv','VCO EG',true],
  ['filterIn','VCF Mod'], ['osc1In','VCO 1 CV'], ['osc1','VCO 1',true],
  ['fmIn','1→2 FM Amt'], ['osc2In','VCO 2 CV'], ['osc2','VCO 2',true],
  ['tempoIn','Tempo'], ['runIn','Run / Stop'], ['clockIn','Adv / Clock'],
  ['trig','Trigger',true], ['vel','Velocity',true], ['pitch','Pitch',true]
];
