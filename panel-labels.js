// Printed faceplate text is independent of transport and patch state.
const common={frequency:'FREQUENCY',pulse:'PULSE WIDTH',mix:'MIX',cutoff:'CUTOFF',resonance:'RESONANCE',volume:'VOLUME',glide:'GLIDE',oscMod:'VCO MOD AMOUNT',filterMod:'VCF MOD AMOUNT',tempo:'TEMPO / GATE LENGTH',lfo:'LFO RATE',attack:'ATTACK',decay:'DECAY',vcMix:'VC MIX',wave:'VCO WAVE',vca:'VCA MODE',oscSource:'VCO MOD SOURCE',oscDest:'VCO MOD DEST',filterType:'VCF MODE',filterSource:'VCF MOD SOURCE',polarity:'VCF MOD POLARITY',lfoWave:'LFO WAVE',sustain:'SUSTAIN',hold:'HOLD / REST',reset:'RESET',shift:'SHIFT',pattern:'PATTERN',run:'RUN / STOP',octDown:'KB',octUp:'STEP',trigger:'TRIGGER',advance:'NEXT',range:'SEQ OCT',quantize:'QUANTIZE',eg:'EG'};
const lab={tempo:'TEMPO',frequency:'VCO FREQUENCY',modFrequency:'MOD VCO FREQUENCY',fold:'VCW FOLD',bias:'VCW BIAS',blend:'BLEND',filterType:'FILTER MODE',uMix:'U MIX 1 LVL',egMix:'EG TRIG MIX',order:'ORDER',pitchEnv:'EG1 AMT',seqAmt0:'SEQ1 AMT',oscLevel:'VCO LVL',noise:'NOISE LVL',fm:'MOD → VCO FM AMT',ring:'RING MOD LVL',noiseTone:'NOISE TONE',modEnv:'EG1 AMT',seqAmt1:'SEQ2 AMT',modLevel:'MOD VCO LVL',foldEnv:'EG1 / CV AMT',foldSeq:'SEQ1 AMT',filterMod:'EG1 / CV AMT',filterSeq:'SEQ2 AMT',corrupt0:'CORRUPT',corrupt1:'CORRUPT',range0:'SEQ1 CV RANGE',range1:'SEQ2 CV RANGE',filterDecay:'EG1 DECAY',decay:'EG2 / VCA DECAY',buffer0:'BUFFER',length0:'LENGTH',length1:'LENGTH',rotate0:'BIT SHIFT',rotate1:'BIT SHIFT',flip0:'BIT FLIP',flip1:'BIT FLIP',advance1:'ADVANCE',chain:'CHAIN SEQ'};
export function caption(model,c){
 if(model==='lab'&&lab[c.id])return lab[c.id];
 if(model==='mother'){
  const legend={reset:'RESET / ACCENT',shift:'(SHIFT)',pattern:'PATTERN (BANK)',run:'RUN / STOP (REC)',octDown:'(KB)',octUp:'(STEP)'};
  if(legend[c.id])return legend[c.id];
 }
 if(model==='mother'&&c.id.startsWith('note'))return String(Number(c.id.slice(4))+1);
 if(model==='mother'&&c.id.startsWith('bank'))return ['1–8','9–16','17–24','25–32','SET END'][Number(c.id.slice(4))];
 if(model==='sub'){
  if(c.id==='tempo')return 'TEMPO';
  if(c.id.startsWith('seq'))return 'STEP '+(Number(c.id.slice(-1))+1);
  if(c.id.startsWith('rhythm'))return 'RHYTHM '+(Number(c.id.slice(-1))+1);
  if(c.id.startsWith('freq'))return `VCO ${Number(c.id.slice(-1))+1} FREQ`;
  if(c.id.startsWith('wave'))return `VCO ${Number(c.id.slice(-1))+1} WAVE`;
  if(c.id.startsWith('level'))return `VCO ${Number(c.id.slice(-1))+1} LEVEL`;
  if(c.id.startsWith('sublevel'))return `SUB ${Number(c.id.slice(-1))+1} LEVEL`;
  if(c.id.startsWith('div'))return `SUB ${Number(c.id.slice(-1))+1} FREQ`;
  if(c.id==='filterMod')return 'VCF EG AMT';
  if(c.id==='filterAttack')return 'VCF ATTACK';if(c.id==='filterDecay')return 'VCF DECAY';
  if(c.id==='attack')return 'VCA ATTACK';if(c.id==='decay')return 'VCA DECAY';
 }
 return common[c.id]||c.label.toUpperCase();
}
export function switchLegends(model,c){const labels={wave:['PULSE','SAW'],vca:['ON','EG'],oscSource:['EG / VCO MOD','LFO'],oscDest:['PULSE WIDTH','FREQUENCY'],filterType:['HI PASS','LOW PASS'],filterSource:['EG','LFO'],polarity:['+','−'],lfoWave:['PULSE','TRIANGLE'],sustain:['ON','OFF'],order:['VCW → VCF','VCF → VCW']};if((model==='sub'&&c.id.startsWith('wave'))||['wave','lfoWave'].includes(c.id))return [];return labels[c.id]||['',''];}

export const dialLegends={
 mother:{mix:['VCO','NOISE / EXT'],cutoff:['20Hz','20kHz'],vcMix:['LO / MIX 1','HI / MIX 2']},
 sub:{filterMod:['(−)','(+)']},
 lab:{}
};


// Measured from the front-panel photo using the patch jack grid as reference.
export const labDialEndpoints=[
 ['20Hz',87,207],['5kHz',145,207],
 ['LO',87,304],['1.3kHz',145,304],
 ['(−)',508,207],['(+)',550,207],
 ['VCW',577,207],['VCF',621,207],
 ['20Hz',341,304],['20kHz',384,304],
 ['LP',577,304],['BP',621,304],
 ['SEQ1',577,402],['SEQ2',621,402]
];

// Print positions are measured independently of cap size using the front photos.
// All coordinates share the patchbay-aligned reference space in instruments.js.
const printedBaselines={
 mother:{
  hold:384,pattern:384,reset:416,shift:416,run:416,octDown:422,octUp:422,
  wave:151,vca:151,oscSource:226,oscDest:226,filterType:226,
  filterSource:226,polarity:226,lfoWave:301,sustain:301
 },
 sub:{
  freq0:159,freq1:159,wave0:162,wave1:162,
  level0:329,level1:329,tempo:377,
  div0_0:238,div0_1:238,div1_0:238,div1_1:238
 },
 lab:{
  frequency:138,modFrequency:235,fold:138,bias:138,blend:138,volume:138,
  pitchEnv:155,seqAmt0:155,oscLevel:144,noise:175,fm:204,ring:204,noiseTone:237,
  modEnv:252,seqAmt1:252,modLevel:266,cutoff:235,foldEnv:155,foldSeq:155,
  filterMod:252,filterSeq:252,resonance:235,filterType:235,uMix:235,
  order:200,trigger:324,run:376,tempo:331,egMix:331,filterDecay:325,decay:378,
  corrupt0:325,corrupt1:378,range0:325,range1:378,
  buffer0:331,length0:331,rotate0:331,flip0:331,reset:358,chain:358,
  advance1:384,length1:384,rotate1:384,flip1:384
 }
};

export function printPosition(model,control,spec){
 const y=printedBaselines[model][control.id];
 if(y!==undefined)return [control.x,y];
 if(control.type==='button')return [control.x,control.y+spec.height/2+3];
 return [control.x,control.y-spec.width/2-3];
}
