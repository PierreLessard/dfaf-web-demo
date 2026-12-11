// Architecture checked against the owner manuals. This is a digital instrument,
// not a transistor-level model. See FIDELITY.md for reference patches and limits.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const TAU=2*Math.PI;
const JI=[1,16/15,9/8,6/5,5/4,4/3,45/32,3/2,8/5,5/3,9/5,15/8,2];
const MAJOR=[0,2,4,5,7,9,11,12];
function quantize(semitones,mode=0){
 if(mode===4)return semitones;
 const octave=Math.floor(semitones/12),pitch=semitones-octave*12;
 let best=0,distance=Infinity;
 for(let i=0;i<=12;i++){
  if(mode%2&&!MAJOR.includes(i))continue;
  const note=mode>=2?12*Math.log2(JI[i]):i,d=Math.abs(note-pitch);
  if(d<distance){distance=d;best=note;}
 }
 return octave*12+best;
}
function blep(t,dt){if(t<dt){t/=dt;return t+t-t*t-1;}if(t>1-dt){t=(t-1)/dt;return t*t+t+t+1;}return 0;}
class Envelope {
 constructor(){this.value=0;this.stage=0;this.target=1;this.held=false;}
 trigger(velocity=1,protectAttack=false){if(protectAttack&&this.stage===1)return;this.target=velocity;this.stage=1;}
 step(rate,attack,decay,hold=false){
  if(this.stage===1){this.value+=this.target/(Math.max(attack,.0005)*rate);if(this.value>=this.target){this.value=this.target;this.stage=2;}}
  else if(this.stage===2&&!hold){this.value*=Math.exp(-6.907755/(Math.max(decay,.005)*rate));if(this.value<.00001){this.value=0;this.stage=0;}}
  return this.value;
 }
}
class DesktopVoice extends AudioWorkletProcessor {
 constructor({processorOptions}){
  super();this.model=processorOptions.model;this.rate=sampleRate*2;
  this.s={};this.smooth={};this.keys=[];this.routes={};this.last={};this.previous={};
  this.lfoLightSum=0;this.lfoLightSamples=0;
  this.phases=new Float64Array(8);this.filters=new Float64Array(4);this.svf=new Float64Array(2);
  this.envelopes=[new Envelope(),new Envelope()];this.steps=[0,0];this.length=[8,8];
  this.running=false;this.clock=0;this.tick=0;this.note=0;this.octave=0;this.motherStep=0;this.motherPage=0;this.sequenceLength=32;
  this.gateTime=0;this.pulses=[0,0];this.masterPulse=0;this.pitch=130.8128;this.seed=73013;
  this.noiseLow=0;this.dcIn=0;this.dcOut=0;this.level=0;this.seqCV=[0,0];this.chainStep=0;
  this.resetSequences();this.saveBuffer();
  this.port.onmessage=({data})=>this.message(data);
 }
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 resetSequences(sequence={}){
  const notes=sequence.notes??[0,0,7,10,12,7,3,5];
  this.notes=Array.from({length:32},(_,i)=>notes[i%notes.length]);
  this.note=notes[0];
  this.sequenceLength=32;
  this.steps=[0,0];this.displaySteps=[0,0];this.motherStep=0;this.motherPage=0;this.chainStep=0;this.tick=0;this.clock=0;
  const bits=sequence.bits??[[1,0,1,1,0,1,0,1],[1,0,0,1,0,1,1,0]];
  this.bits=bits.map(lane=>lane.slice());
  this.voltages=[[0,0,7/12,-5/12,0,1,0,3/12],[0,0,0,-1,0,5/12,7/12,0]];
  this.length=[8,8];this.seqCV=[0,0];
 }
 saveBuffer(){this.buffer={bits:this.bits.map(a=>a.slice()),voltages:this.voltages.map(a=>a.slice()),length:this.length.slice(),chain:this.s.chain||0};}
 message(d){
  if(d.type==='settings'){
   this.s={...d.state};this.routes={...d.routes};this.keys=Object.keys(this.s);
   for(const k of this.keys)if(this.smooth[k]===undefined)this.smooth[k]=this.s[k];
  }else if(d.type==='run'){this.running=true;this.clock=0;this.report();}
  else if(d.type==='stop'){this.running=false;this.gateTime=0;this.report();}
  else if(d.type==='trigger'){this.trigger();this.report();}
  else if(d.type==='reset'){this.steps=[0,0];this.displaySteps=[0,0];this.motherStep=0;this.motherPage=0;this.chainStep=0;this.tick=0;this.seqCV=[0,0];this.report();}
  else if(d.type==='resetPatch'){this.resetSequences(d.sequence);this.saveBuffer();this.envelopes.forEach(e=>{e.value=0;e.stage=0;});this.report();}
  else if(d.type==='advance'){if(!this.running)this.advance(false);}
  else if(d.type==='note'){this.note=d.note;if(this.s.shift)this.notes[(this.bank||0)*8+this.steps[0]]=d.note;this.gateTime=this.rate*.25;this.trigger();}
  else if(d.type==='octave')this.octave=d.octave;
  else if(d.type==='bank'){if(d.bank<4)this.bank=d.bank;else this.sequenceLength=(this.bank||0)*8+this.steps[0]+1;}
  else if(d.type==='saveBuffer'){this.saveBuffer();this.report();}
  else if(d.type==='buffer0'){
   this.bits=this.buffer.bits.map(a=>a.slice());this.voltages=this.buffer.voltages.map(a=>a.slice());this.length=this.buffer.length.slice();this.s.chain=this.buffer.chain;this.steps=this.steps.map((v,i)=>v%this.length[i]);this.report();
  }else if(/^(length|rotate|flip)/.test(d.type)){
   const lane=+d.type.slice(-1),len=this.length[lane];
   if(d.type.startsWith('length')){this.length[lane]=len===1?8:len-1;this.steps[lane]%=this.length[lane];}
   else if(d.type.startsWith('rotate')){for(const data of [this.bits[lane],this.voltages[lane]]){const last=data[len-1];for(let i=len-1;i>0;i--)data[i]=data[i-1];data[0]=last;}}
   else this.flip(lane,this.displaySteps[lane]);
   this.report();
  }
 }
 report(){this.port.postMessage({steps:(this.model==='lab'?this.displaySteps:this.steps).slice(),bits:this.bits.map(a=>a.slice()),length:this.length.slice(),running:this.running,chain:this.s.chain||0,page:this.motherPage});}
 flip(lane,index){this.bits[lane][index]=1-this.bits[lane][index];if(this.bits[lane][index])this.voltages[lane][index]=this.random()*10-5;}
 trigger(velocity=1){
  if(velocity<=0)return;
  const protect=this.model==='sub';this.envelopes[0].trigger(velocity,protect);this.envelopes[1].trigger(velocity,protect);
  this.masterPulse=this.rate*.005;
 }
 advance(play=true,onlyLane=null){
  this.tick++;this.masterPulse=this.rate*.005;
  if(this.model==='sub'){
   let fire=false;
   for(let lane=0;lane<2;lane++){
    let active=!play;
    for(let r=0;r<4;r++)if(this.s[`assign${lane}_${r}`]&&this.tick%this.divisor('rhythm'+r,this.input('RHYTHM '+(r+1))/5)===0)active=true;
    if(active){this.steps[lane]=(this.steps[lane]+1)%4;this.pulses[lane]=this.rate*.005;fire=true;}
   }
   if(play&&fire&&this.s.eg===1)this.trigger();
  }else if(this.model==='lab'){
   let velocity=0;
   for(let lane=0;lane<2;lane++){
    if(onlyLane!==null&&lane!==onlyLane)continue;
    if(onlyLane===null&&play&&this.routes['in:CLOCK '+(lane+1)])continue;
    if(this.s.chain){const total=this.length[0]+this.length[1],head=this.chainStep%total;if(lane!==(head<this.length[0]?0:1))continue;this.steps[lane]=lane?head-this.length[0]:head;}
    const index=this.steps[lane];this.displaySteps[lane]=index;const corrupt=this.s['corrupt'+lane]||0;
    if(play){
     if(this.random()<corrupt*.5)this.voltages[lane][index]=this.random()*10-5;
     if(corrupt>.5&&this.random()<(corrupt-.5))this.flip(lane,index);
    }
    if(this.bits[lane][index]){
     this.seqCV[lane]=quantize(this.voltages[lane][index]*(this.s['range'+lane]??0)*12,0)/12;
     this.pulses[lane]=this.rate*.005;
     const mix=this.s.egMix??.5;velocity=Math.max(velocity,lane?Math.min(1,mix*2):Math.min(1,(1-mix)*2));
    }
    if(play&&onlyLane!==null)this.steps[lane]=(this.steps[lane]+1)%this.length[lane];
   }
   if(play&&velocity>0)this.trigger(velocity);
   this.report();
   if(this.s.chain)this.chainStep=(this.chainStep+1)%(this.length[0]+this.length[1]);
   else if(onlyLane===null)this.steps=this.steps.map((v,i)=>play&&this.routes['in:CLOCK '+(i+1)]?v:(v+1)%this.length[i]);
   return;
  }else{
   if(!this.s.hold&&!this.input('HOLD')){
    this.steps[0]=this.motherStep%8;this.motherPage=Math.floor(this.motherStep/8);this.note=this.notes[this.motherStep];this.motherStep=(this.motherStep+1)%this.sequenceLength;
    if(play){this.gateTime=this.rate*60/this.tempo()*.45;this.trigger();}
   }
  }
  this.report();
 }
 p(key,fallback=0){return this.smooth[key]??fallback;}
 tempo(){return this.model==='sub'?20*Math.pow(150,this.p('tempo')):30+this.p('tempo')*210;}
 divisor(key,cv=0){return 16-Math.round(clamp(this.p(key)+cv)*15);}
 input(name,normal=0){const route=this.routes['in:'+name];return route?(this.last[route.slice(4)]??0):normal;}
 edge(name){const value=this.input(name),last=this.previous[name]??0;this.previous[name]=value;return value>1&&last<=1;}
 osc(index,hz,wave=0,pulse=.5){
  const delta=clamp(hz/this.rate,-.45,.45),dt=Math.max(1e-8,Math.abs(delta));
  this.phases[index]=(this.phases[index]+delta+1)%1;const t=this.phases[index];
  if(wave===2)return Math.sin(TAU*t);
  if(wave===3)return 1-4*Math.abs(t-.5);
  if(wave===1){if(pulse<=0||pulse>=1)return pulse>=1?1:-1;return (t<pulse?1:-1)+blep(t,dt)-blep((t+1-pulse)%1,dt);}
  return 2*t-1-blep(t,dt);
 }
 fold(input,amount,bias){
  // Smooth periodic fold, blended into a truly clean pass-through at zero.
  // Not a fitted model of the proprietary diode/transistor transfer curve.
  const depth=clamp(amount),gain=1+depth*7;
  return input*(1-depth)+Math.sin((input+bias)*gain)*depth;
 }
 ladder(input,cutoff,resonance,highpass=false){
  // Four topology-preserving one-pole sections with feedback. The HP response
  // uses the four-pole binomial combination, not input minus a low-pass output.
  const g=Math.tan(Math.PI*cutoff/this.rate),G=g/(1+g),G2=G*G,G3=G2*G,G4=G2*G2,k=4.05*resonance;
  const z=this.filters,S=(G3*z[0]+G2*z[1]+G*z[2]+z[3])/(1+g);
  let u=(input-k*S)/(1+k*G4);u=Math.tanh(u);
  let v=(u-z[0])*G,y1=v+z[0];z[0]=y1+v;
  v=(y1-z[1])*G;const y2=v+z[1];z[1]=y2+v;
  v=(y2-z[2])*G;const y3=v+z[2];z[2]=y3+v;
  v=(y3-z[3])*G;const y4=v+z[3];z[3]=y4+v;
  return highpass?u-4*y1+6*y2-4*y3+y4:y4;
 }
 stateVariable(input,cutoff,resonance,mode){
  const g=Math.tan(Math.PI*cutoff/this.rate),k=2-1.94*resonance,a1=1/(1+g*(g+k)),a2=g*a1,a3=g*a2;
  const v3=input-this.svf[1],bp=a1*this.svf[0]+a2*v3,lp=this.svf[1]+a2*this.svf[0]+a3*v3;
  this.svf[0]=clamp(2*bp-this.svf[0],-12,12);this.svf[1]=clamp(2*lp-this.svf[1],-12,12);
  return lp*(1-mode)+bp*mode;
 }
 process(inputs,outputs){
  const out=outputs[0][0];if(!out)return true;if(this.s.volume===undefined){out.fill(0);return true;}
  const p=(key,fallback)=>this.p(key,fallback),s=this.s;
  for(let n=0;n<out.length;n++){
   let sum=0;
   for(let oversample=0;oversample<2;oversample++){
    for(const key of this.keys)this.smooth[key]+=(s[key]-this.smooth[key])*.0015;
    const tempo=clamp(this.tempo()*Math.pow(2,this.input('TEMPO')),10,3000);
    const ext=this.routes['in:CLOCK'];
    if(this.edge('PLAY')||this.edge('RUN/STOP')){this.running=!this.running;this.report();}
    if(this.edge('RESET')){this.steps=[0,0];this.displaySteps=[0,0];this.motherStep=0;this.motherPage=0;this.chainStep=0;this.tick=0;this.report();}
    if(this.running&&!ext){this.clock--;if(this.clock<=0){this.clock+=this.rate*60/tempo;this.advance(true);}}
    if(this.edge('CLOCK'))this.advance(true);
    if(this.model==='lab'){
     for(let lane=0;lane<2;lane++){if(this.edge('CLOCK '+(lane+1)))this.advance(true,lane);if(this.edge('BIT FLIP '+(lane+1))){this.flip(lane,this.displaySteps[lane]);this.report();}}
    }
    if(this.edge('TRIGGER')||this.edge('GATE')){this.gateTime=this.rate*.25;this.trigger();}
    if(this.edge('EG2 TRIG'))this.envelopes[1].trigger();
    this.masterPulse=Math.max(0,this.masterPulse-1);this.gateTime=Math.max(0,this.gateTime-1);this.pulses[0]=Math.max(0,this.pulses[0]-1);this.pulses[1]=Math.max(0,this.pulses[1]-1);
    const sub=this.model==='sub',lab=this.model==='lab';
    const attack0=lab?.0005:sub?.001*Math.pow(10000,p('filterAttack')):.001*Math.pow(10000,p('attack'));
    const attack1=lab?.0005:.001*Math.pow(10000,p('attack'));
    const decay0=lab?.01*Math.pow(600,p('filterDecay')):sub?.005*Math.pow(2000,p('filterDecay')):.01*Math.pow(1000,p('decay'));
    const decay1=lab?.01*Math.pow(600,p('decay')):sub?.005*Math.pow(2000,p('decay')):.01*Math.pow(1000,p('decay'));
    const hold=sub?s.eg===2:!lab&&s.sustain&&this.gateTime>0;
    const eg1=this.envelopes[0].step(this.rate,attack0,decay0,hold),eg2=this.envelopes[1].step(this.rate,attack1,decay1,hold);
    const white=this.random()*2-1;let signal=0,filtered=0,amp=eg2,lfo=0;
    let cutoff=20*Math.pow(1000,p('cutoff')),res=clamp(p('resonance')+this.input('VCF RES.')/10);
    if(this.model==='mother'){
     lfo=this.osc(6,.1*Math.pow(6000,clamp(p('lfo')+this.input('LFO RATE')/5)),s.lfoWave?1:3);
     this.lfoLightSum+=Math.max(0,lfo);
     this.lfoLightSamples++;
     const mod=(s.oscSource?this.input('VCO MOD',eg1*5)/5:lfo)*p('oscMod');
     const target=130.81278265*Math.pow(2,(p('frequency')-.5)*2+(this.note+this.octave*12)/12+this.input('VCO 1V/OCT')+(s.oscDest?0:mod*2));
     this.pitch+=(target-this.pitch)/(1+p('glide')*this.rate*.3);
     const pulse=clamp(p('pulse')+(s.oscDest?mod*.5:0)),hz=this.pitch+this.input('VCO LIN FM')*100;
     const oscillator=this.osc(0,hz,s.wave,pulse),phase=this.phases[0],dt=Math.max(1e-8,Math.abs(hz/this.rate));
     const mix=clamp(p('mix')+this.input('MIX CV')/10);
     signal=oscillator*(1-mix)+this.input('EXT. AUDIO',white*5)/5*mix;
     const filterMod=(s.filterSource?eg1:lfo)*p('filterMod')*(s.polarity?-1:1);
     cutoff*=Math.pow(2,filterMod*5)*Math.pow(1000,this.input('VCF CUTOFF')/10);
     amp=s.vca?clamp(1+this.input('VCA CV')/5):clamp(eg2+this.input('VCA CV')/8);
     filtered=this.ladder(signal,clamp(cutoff,20,this.rate*.2),res,!!s.filterType);
     Object.assign(this.last,{'VCO SAW':(2*phase-1-blep(phase,dt))*5,'VCO PULSE':((phase<pulse?1:-1)+blep(phase,dt)-blep((phase+1-pulse)%1,dt))*5,'LFO TRI':(1-4*Math.abs(this.phases[6]-.5))*5,'LFO SQ':(this.phases[6]<.5?1:-1)*5,KB:(this.note+this.octave*12)/12,ASSIGN:this.note/12,'VC MIX':this.input('MIX 1')*(1-clamp(p('vcMix')+this.input('VC MIX CTRL')/10))+this.input('MIX 2',5)*clamp(p('vcMix')+this.input('VC MIX CTRL')/10),'MULT 1':this.input('MULT'),'MULT 2':this.input('MULT')});
    }else if(sub){
     const pitchCV=this.input('VCO 1');
     for(let lane=0;lane<2;lane++){
      const mode=s.quantize??0,seq=(p(`seq${lane}_${this.steps[lane]}`)-.5)*[120,48,24][s.range??2];
      const base=quantize(48*p('freq'+lane),mode);
      const sequencePitch=s[`pitchAssign${lane}_0`]?quantize(seq,mode):0;
      const externalPitch=lane===0?pitchCV:this.input('VCO 2',pitchCV);
      const hz=261.6255653*Math.pow(2,(base+sequencePitch)/12+externalPitch);
      const wave=s['wave'+lane]??0,pwmName=`VCO ${lane+1} PWM`;
      const externalPWM=clamp(.5+this.input(pwmName)/10,.01,.99);
      const subs=[];
      for(let i=0;i<2;i++){
       const offset=s[`pitchAssign${lane}_${i+1}`]?seq/120:0;
       const div=this.divisor(`div${lane}_${i}`,offset+this.input(`VCO ${lane+1} SUB`)/5);
       const tone=this.osc(lane*3+i+1,hz/div,wave===1?1:0,externalPWM);subs.push(tone);signal+=tone*p(`sublevel${lane}_${i}`)*.32;
       this.last[`VCO ${lane+1} SUB ${i+1}`]=tone*5;
      }
      const duty=wave===2&&!this.routes['in:'+pwmName]?clamp(.5+subs[lane]*.5,.01,.99):externalPWM;
      const main=this.osc(lane*3,hz,wave===0?0:1,duty);signal+=main*p('level'+lane)*.32;
      this.last['VCO '+(lane+1)]=main*5;this.last['SEQ '+(lane+1)]=quantize(seq,mode)/12;this.last[`SEQ ${lane+1} CLK`]=this.pulses[lane]>0?5:0;
     }
     cutoff*=Math.pow(2,eg1*(2*p('filterMod')-1)*5+this.input('CUTOFF'));
     filtered=this.ladder(signal,clamp(cutoff,20,this.rate*.2),res);amp=clamp(eg2+this.input('VCA')/8);
    }else{
     if(this.edge('M VCO SYNC'))this.phases[1]=0;
     const modHz=.01*Math.pow(130000,p('modFrequency'))*Math.pow(2,this.seqCV[1]*p('seqAmt1')+eg1*(2*p('modEnv')-1)*4+this.input('M VCO 1V/OCT'));
     const mod=this.osc(1,modHz,3);
     const fundamental=20*Math.pow(250,p('frequency'))*Math.pow(2,this.seqCV[0]*p('seqAmt0')+eg1*(2*p('pitchEnv')-1)*4+this.input('VCO 1V/OCT'));
     // Bipolar instantaneous frequency is intentional: the phase can reverse.
     const osc=this.osc(0,fundamental+mod*fundamental*p('fm')*8,2);
     const noiseCut=100*Math.pow(100,p('noiseTone'));this.noiseLow+=(1-Math.exp(-TAU*noiseCut/this.rate))*(white-this.noiseLow);
     const tone=p('noiseTone'),noise=tone<.5?this.noiseLow*(1-tone*2)+white*tone*2:white-this.noiseLow*(tone*2-1);
     const channel=(x,level)=>{
      const drive=x*level*2;
      const saturation=clamp((level-.5)*2);
      return drive+(Math.tanh(drive*1.8)-drive)*saturation;
     };
     signal=channel(osc,p('oscLevel'))+channel(mod,p('modLevel'))+osc*mod*p('ring')+channel(noise,p('noise'));
     // U MIX is a separate patchbay utility. It is not normalled into this mixer.
     const foldAmount=clamp(p('fold')+this.input('FOLD',eg1*5)/5*(2*p('foldEnv')-1)+this.seqCV[0]*p('foldSeq')/5);
     const bias=(p('bias')-.5)*2;
     cutoff*=Math.pow(2,this.input('CUTOFF',eg1*5)*(2*p('filterMod')-1)+this.seqCV[1]*p('filterSeq'));
     cutoff=clamp(cutoff,20,this.rate*.2);
     let folded,filterOut;
     if(s.order===2){filterOut=this.stateVariable(this.input('VCF IN',signal*5)/5,cutoff,res,p('filterType'));folded=this.fold(this.input('VCW IN',filterOut*5)/5,foldAmount,bias);}
     else {folded=this.fold(this.input('VCW IN',signal*5)/5,foldAmount,bias);filterOut=this.stateVariable(this.input('VCF IN',(s.order===0?folded:signal)*5)/5,cutoff,res,p('filterType'));}
     const blend=clamp(p('blend')+this.input('BLEND')/5);
     const foldAmp=clamp(this.input('VCW VCA CV',eg2*8)/8),filterAmp=clamp(this.input('VCF VCA CV',eg2*8)/8);
     filtered=folded*foldAmp*(1-blend)+filterOut*filterAmp*blend;amp=1;
     Object.assign(this.last,{'M VCO':mod*5,MIXER:signal*5,NOISE:noise*5,'U MIX 1+2':this.input('U MIX 1 (RING)',osc*mod*5)*p('uMix')+this.input('U MIX 2'),'SEQ1 CV':this.seqCV[0],'SEQ2 CV':this.seqCV[1],'SEQ1 TRIG':this.pulses[0]>0?5:0,'SEQ2 TRIG':this.pulses[1]>0?5:0});
    }
    const voice=filtered*amp;
    const volume=p('volume');
    const raw=voice*volume*.38;
    // DC block prevents asymmetric folds and pulse widths moving the output cone.
    const dc=raw-this.dcIn+.99935*this.dcOut;this.dcIn=raw;this.dcOut=dc;
    const sample=clamp(dc,-1,1);sum+=Number.isFinite(sample)?sample:0;
    Object.assign(this.last,{VCA:clamp(voice*(sub?1:volume),-1,1)*5,VCF:filtered*5,EG:eg1*8,EG1:eg1*8,EG2:eg2*8,'VCA EG':eg2*8,'VCF EG':eg1*8,CLOCK:this.masterPulse>0?5:0,TRIGGER:this.masterPulse>0?5:0,GATE:this.gateTime>0?5:0});
    if(!lab)this.last.NOISE=white*5;
   }
   out[n]=sum*.5;
  }
  if(this.lfoLightSamples>=this.rate/30){
   this.port.postMessage({lfoLevel:this.lfoLightSum/this.lfoLightSamples});
   this.lfoLightSum=0;
   this.lfoLightSamples=0;
  }
  return true;
 }
}
registerProcessor('desktop-voice',DesktopVoice);
