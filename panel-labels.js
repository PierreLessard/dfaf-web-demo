// Short panel legends keep the manual's control positions without its masked artwork.
const common={frequency:'FREQUENCY',pulse:'PULSE WIDTH',mix:'MIX',cutoff:'CUTOFF',resonance:'RESONANCE',volume:'VOLUME',glide:'GLIDE',oscMod:'VCO MOD AMOUNT',filterMod:'VCF MOD AMOUNT',tempo:'TEMPO',lfo:'LFO RATE',attack:'ATTACK',decay:'DECAY',vcMix:'VC MIX',wave:'VCO WAVE',vca:'VCA MODE',oscSource:'VCO MOD SOURCE',oscDest:'VCO MOD DEST',filterType:'VCF MODE',filterSource:'VCF MOD SOURCE',polarity:'VCF MOD POLARITY',lfoWave:'LFO WAVE',sustain:'SUSTAIN',hold:'HOLD / REST',reset:'RESET',shift:'SHIFT',pattern:'PATTERN',run:'RUN / STOP',octDown:'KB',octUp:'STEP',trigger:'TRIGGER',advance:'NEXT',range:'SEQ OCT',quantize:'QUANTIZE',eg:'EG'};
const lab={frequency:'VCO FREQUENCY',modFrequency:'MOD VCO FREQUENCY',fold:'VCW FOLD',bias:'VCW BIAS',blend:'BLEND',filterType:'FILTER MODE',uMix:'U MIX 1 LVL',egMix:'EG TRIG MIX',order:'ORDER',pitchEnv:'EG1 AMT',seqAmt0:'SEQ1 AMT',oscLevel:'VCO LVL',noise:'NOISE LVL',fm:'MOD → VCO FM AMT',ring:'RING MOD LVL',noiseTone:'NOISE TONE',modEnv:'EG1 AMT',seqAmt1:'SEQ2 AMT',modLevel:'MOD VCO LVL',foldEnv:'EG1 / CV AMT',foldSeq:'SEQ1 AMT',filterMod:'EG1 / CV AMT',filterSeq:'SEQ2 AMT',corrupt0:'CORRUPT',corrupt1:'CORRUPT',range0:'SEQ1 CV RANGE',range1:'SEQ2 CV RANGE',filterDecay:'EG1 DECAY',decay:'EG2 / VCA DECAY',buffer0:'BUFFER',length0:'LENGTH',length1:'LENGTH',rotate0:'BIT SHIFT',rotate1:'BIT SHIFT',flip0:'BIT FLIP',flip1:'BIT FLIP',advance1:'ADVANCE',chain:'CHAIN SEQ'};
export function caption(model,c){
 if(model==='lab'&&lab[c.id])return lab[c.id];
 if(model==='mother'&&c.id.startsWith('note'))return String(Number(c.id.slice(4))+1);
 if(model==='mother'&&c.id.startsWith('bank'))return ['1–8','9–16','17–24','25–32','SET END'][Number(c.id.slice(4))];
 if(model==='sub'){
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
export function switchLegends(model,c){const labels={wave:['PULSE','SAW'],vca:['ON','EG'],oscSource:['EG / VCO MOD','LFO'],oscDest:['PULSE WIDTH','FREQUENCY'],filterType:['HI PASS','LOW PASS'],filterSource:['EG','LFO'],polarity:['+','−'],lfoWave:['PULSE','TRIANGLE'],sustain:['ON','OFF'],order:['VCW → VCF','VCF → VCW']};if(model==='sub'&&c.id.startsWith('wave'))return ['PULSE','SAW / MIX'];return labels[c.id]||['',''];}
