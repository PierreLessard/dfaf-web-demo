import { identities } from './identity.js?v=20261206d';
// Coordinates measured against the front-panel patch sheets in the official manuals.
// Reference space: 918px-wide PDF render; each panel crops x=72..846.
const k=(id,label,x,y,size=60,value=.5,kind='knob')=>({id,label,x,y,size,value,kind,type:'knob'});
const s=(id,label,x,y,options,value=0)=>({id,label,x,y,size:22,options,value,type:'switch'});
const b=(id,label,x,y,size=21)=>({id,label,x,y,size,type:'button'});
const mother=[k('frequency','Frequency',132,174,65,.45,'coarse'),k('pulse','Pulse width',280,174,65,.5,'coarse'),k('mix','Mix',354,174,61,.08),k('cutoff','Cutoff',443,174,65,.65),k('resonance','Resonance',533,174,65,.25),k('volume','Volume',650,174,65,.65),k('glide','Glide',132,249,61,.05),k('oscMod','VCO modulation amount',280,249,61,.08),k('filterMod','VCF modulation amount',575,249,61,.45),k('tempo','Tempo / gate length',181,323,65,.42,'coarse'),k('lfo','LFO rate',280,323,65,.3,'coarse'),k('attack','Attack',428,323,65,.01),k('decay','Decay',575,323,65,.35),k('vcMix','VC mix',650,323,65),s('wave','VCO wave',206,175,['Saw','Pulse']),s('vca','VCA mode',594,175,['EG','On']),s('oscSource','VCO modulation source',206,249,['LFO','EG']),s('oscDest','VCO modulation destination',354,249,['Frequency','Pulse width']),s('filterType','VCF mode',428,249,['Low pass','High pass']),s('filterSource','VCF modulation source',502,249,['LFO','EG'],1),s('polarity','VCF modulation polarity',650,249,['Positive','Negative']),s('lfoWave','LFO wave',354,323,['Triangle','Square']),s('sustain','Sustain',502,323,['Off','On']),b('hold','Hold / rest',179,374),b('reset','Reset / accent',179,405),b('shift','Shift',216,405),b('pattern','Pattern',255,374),b('run','Run / stop',255,405),b('octDown','Octave down',302,405,28),b('octUp','Octave up',344,405,28)];
for(let i=0;i<8;i++)mother.push(b('note'+i,['C','D','E','F','G','A','B','C octave'][i],394+i*38.2,405));
for(let i=0;i<5;i++)mother.push(b('bank'+i,['Steps 1–8','Steps 9–16','Steps 17–24','Steps 25–32','Set end','Step edit'][i],[413,451,527,566,604,662][i],374,18));
const sub=[];
for(let lane=0;lane<2;lane++)for(let i=0;i<4;i++)sub.push(k(`seq${lane}_${i}`,`Sequencer ${lane+1} step ${i+1}`,102+i*48.5,172+lane*65,27,[.5,.58,.67,.54][i],'trim'));
for(let i=0;i<4;i++){sub.push(k('rhythm'+i,`Rhythm ${i+1}`,102+i*48.5,300,32,[.0,.15,.3,.45][i],'trim'));for(let j=0;j<2;j++)sub.push(b(`assign${j}_${i}`,`Rhythm ${i+1} to sequencer ${j+1}`,102+i*48.5,332+j*23,21));}
for(let j=0;j<2;j++){const x=343+j*143;sub.push(k('freq'+j,`VCO ${j+1} frequency`,x,196,65,.4+j*.07,'coarse'),s('wave'+j,`VCO ${j+1} wave`,294+j*240,196,['Saw','Pulse','Mixed']),k('level'+j,`VCO ${j+1} level`,x,351,54,.55));for(let i=0;i<2;i++)sub.push(k(`div${j}_${i}`,`VCO ${j+1} sub ${i+1} frequency`,x-36+i*72,261,46,.15+i*.15,'coarse'),k(`sublevel${j}_${i}`,`VCO ${j+1} sub ${i+1} level`,x-36+i*72,410,51,.45));for(let i=0;i<3;i++)sub.push(b(`pitchAssign${j}_${i}`,`Sequencer ${j+1} pitch to ${['oscillator','sub 1','sub 2'][i]}`,x-34+i*34,307,23));}
sub.push(k('tempo','Tempo',126,410,68,.38,'coarse'),k('cutoff','Cutoff',593,172,64,.65),k('volume','Volume',670,172,64,.6),k('resonance','Resonance',593,252,64,.2),k('filterMod','VCF EG amount',670,252,64,.5),k('filterAttack','VCF attack',593,331,64,.01,'coarse'),k('filterDecay','VCF decay',670,331,64,.3,'coarse'),k('attack','VCA attack',593,410,64,.01,'coarse'),k('decay','VCA decay',670,410,64,.4,'coarse'),b('range','Sequence octave range',415,220,24),b('quantize','Quantize',415,350,24),b('reset','Reset',185,389),b('eg','Envelope mode',218,389),b('advance','Next',251,389),b('run','Play',194,415,27),b('trigger','Trigger',242,415,27));
const lab=[k('frequency','VCO frequency',118,173,64,.4,'coarse'),k('modFrequency','Mod VCO frequency',118,270,64,.3,'coarse'),k('fold','VCW fold',363,173,65,.35),k('bias','VCW bias',530,173,65,.5),k('blend','Blend',600,173,65,.45),k('volume','Volume',670,173,65,.6),k('cutoff','VCF cutoff',363,270,65,.65),k('resonance','Resonance',530,270,65,.25),k('filterType','Filter mode',600,270,65,0),k('uMix','U mix 1 level',670,270,65,.3),k('tempo','Tempo',171,367,65,.4,'coarse'),k('egMix','EG trigger mix',600,367,65,.5),s('order','Signal order',446,222,['VCW → VCF','Parallel','VCF → VCW'],1),b('trigger','Trigger',118,341,27),b('run','Run / stop',118,394,27)];
for(const [id,label,x,y,v] of [['pitchEnv','VCO EG1 amount',179,173,.2],['seqAmt0','Sequencer 1 amount',224,173,.45],['oscLevel','VCO level',269,161,.65],['noise','Noise level',304,191,0],['fm','Mod → VCO FM amount',200,222,.1],['ring','Ring modulation level',269,222,.1],['noiseTone','Noise tone',304,252,.5],['modEnv','Mod VCO EG1 amount',179,270,.1],['seqAmt1','Sequencer 2 amount',224,270,.4],['modLevel','Mod VCO level',269,282,.35],['foldEnv','Wavefolder EG1 amount',424,173,.4],['foldSeq','Wavefolder sequence amount',469,173,.3],['filterMod','Filter EG1 amount',424,270,.4],['filterSeq','Filter sequence amount',469,270,.4],['corrupt0','Sequencer 1 corrupt',351,341,.1],['corrupt1','Sequencer 2 corrupt',351,394,.15],['range0','Sequencer 1 CV range',529,341,.45],['range1','Sequencer 2 CV range',529,394,.4],['filterDecay','EG1 decay',670,341,.25],['decay','EG2 VCA decay',670,394,.35]])lab.push(k(id,label,x,y,25,v,'trim'));
for(let j=0;j<2;j++)for(let i=0;i<4;i++)lab.push(b(`${i===0&&j===1?'advance':['buffer','length','rotate','flip'][i]}${j}`,`Sequencer ${j+1} ${[j?'advance':'buffer','length','bit shift','bit flip'][i]}`,222+i*30.5,341+j*53,16));
lab.push(b('reset','Reset',222,367,16),b('chain','Chain sequences',252,367,16));
const jacks=(rows)=>rows.flatMap((row,r)=>row.split('|').map((label,c)=>({label:label.replace(/^>/,''),output:label.startsWith('>'),x:718+c*34.5,y:171+r*34.5})));
export const instruments={
 mother:{name:identities.mother,referenceModel:'Mother-32',top:128,controls:mother,manual:'https://cdn.inmusicbrands.com/Moog/Mother32/Mother_32_Users_Manual.pdf',page:68,description:'One oscillator. A ladder filter. Thirty-two steps.',jacks:jacks(['EXT. AUDIO|MIX CV|VCA CV|>VCA','>NOISE|VCF CUTOFF|VCF RES.|>VCF','VCO 1V/OCT|VCO LIN FM|>VCO SAW|>VCO PULSE','VCO MOD|LFO RATE|>LFO TRI|>LFO SQ','MIX 1|MIX 2|VC MIX CTRL|>VC MIX','MULT|>MULT 1|>MULT 2|>ASSIGN','GATE|>EG|>KB|>GATE','TEMPO|RUN/STOP|RESET|HOLD'])},
 sub:{name:identities.sub,referenceModel:'Subharmonicon',top:128,controls:sub,manual:'https://cdn.inmusicbrands.com/Moog/Subharmonicon/Subharmonicon_Manual%20AMZ.pdf',page:49,description:'Six tones. Two sequences. Four interlocking rhythms.',jacks:jacks(['VCO 1|VCO 1 SUB|VCO 1 PWM|>VCA','>VCO 1|>VCO 1 SUB 1|>VCO 1 SUB 2|VCA','VCO 2|VCO 2 SUB|VCO 2 PWM|>VCA EG','>VCO 2|>VCO 2 SUB 1|>VCO 2 SUB 2|CUTOFF','PLAY|RESET|TRIGGER|>VCF EG','RHYTHM 1|RHYTHM 2|RHYTHM 3|RHYTHM 4','>SEQ 1|>SEQ 1 CLK|>SEQ 2|>SEQ 2 CLK','MIDI IN|CLOCK|>CLOCK|>TRIGGER'])},
 lab:{name:identities.lab,referenceModel:'Labyrinth',top:112,controls:lab,manual:'https://cdn.inmusicbrands.com/Moog/Labyrinth/LABYRINTH-MANUAL%201.pdf',page:54,description:'Two evolving sequences through a wavefolder and state-variable filter.',jacks:jacks(['VCO 1V/OCT|M VCO SYNC|M VCO 1V/OCT|>VCA','BLEND|>M VCO|>NOISE|>MIXER','VCW IN|FOLD|VCW VCA CV|>EG1','VCF IN|CUTOFF|VCF VCA CV|>EG2','U MIX 1 (RING)|U MIX 2|>U MIX 1+2|EG2 TRIG','CLOCK 1|BIT FLIP 1|>SEQ1 CV|>SEQ1 TRIG','CLOCK 2|BIT FLIP 2|>SEQ2 CV|>SEQ2 TRIG','MIDI|TRIGGER|RESET|>CLOCK']).map(j=>({...j,y:j.y-16}))}
};

// Hardware dimensions in the manual coordinate space. Do not apply one scale to
// every control: keys, transport caps, trimmers and large dials differ physically.
export function hardwareSpec(model,c){
 if(model==='sub'&&c.id.startsWith('div'))return {width:49,height:49,skin:c.kind};
 if(c.type==='knob')return {width:c.size*(c.kind==='trim'?1:.9),height:c.size*(c.kind==='trim'?1:.9),skin:c.kind};
 if(c.type==='switch')return {width:25,height:25,skin:'toggle'};
 if(model==='mother'){
  const octave=c.id.startsWith('oct');
  return {width:octave?25:19,height:octave?28:18,skin:'ivory'};
 }
 if(model==='sub'){
  if(c.id==='run'||c.id==='trigger')return {width:37,height:21,skin:'ivory'};
  if(c.id.startsWith('assign'))return {width:28,height:16,skin:'ivory'};
  if(c.id==='range'||c.id==='quantize')return {width:26,height:16,skin:'ivory'};
  return {width:21,height:20,skin:'ivory'};
 }
 return {width:c.id==='run'||c.id==='trigger'?24:9,height:c.id==='run'||c.id==='trigger'?24:9,skin:c.id==='run'?'red':c.id==='trigger'?'ivory-round':c.id.startsWith('length')?'cyan':c.id.startsWith('rotate')?'coral':c.id.startsWith('flip')?'mint':'black-round'};
}
export const switchOrder={mother:{wave:[1,0],vca:[1,0],oscSource:[1,0],oscDest:[1,0],filterType:[1,0],filterSource:[1,0],polarity:[0,1],lfoWave:[1,0],sustain:[1,0]},sub:{wave0:[1,2,0],wave1:[1,2,0]},lab:{order:[0,1,2]}};
const startingValues={
 mother:{frequency:.5,mix:0,oscMod:0,filterMod:.25,cutoff:.57,decay:.45,glide:0},
 sub:{freq0:0,freq1:7/48,div0_0:14/15,div0_1:12/15,div1_0:14/15,div1_1:11/15,rhythm0:1,rhythm1:14/15,rhythm2:13/15,rhythm3:12/15,tempo:Math.log(180/20)/Math.log(150),filterMod:.65,attack:.12,decay:.55,filterAttack:.1,filterDecay:.5,range:2,quantize:0,eg:1},
 lab:{frequency:Math.log(220/20)/Math.log(250),modFrequency:Math.log(110/.01)/Math.log(130000),pitchEnv:.5,modEnv:.5,foldEnv:.5,filterMod:.5,seqAmt0:1,seqAmt1:1,oscLevel:.45,modLevel:0,noise:0,ring:0,fm:0,fold:.18,bias:.5,foldSeq:0,filterSeq:0,blend:.65,cutoff:.8,uMix:.5,range0:.5,range1:.5,corrupt0:0,corrupt1:0,filterDecay:.45,decay:.6,egMix:.5}
};
for(const [model,values] of Object.entries(startingValues))for(const c of instruments[model].controls)if(values[c.id]!==undefined)c.value=values[c.id];
