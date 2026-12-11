// Controlled, deterministic measurements. These validate architecture and transfer
// behavior; they do not claim a null-test match against a physical instrument.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {instruments} from '../instruments.js';
let Voice;
const context=vm.createContext({sampleRate:48000,AudioWorkletProcessor:class{constructor(){this.port={postMessage(){}};}},registerProcessor:(_,v)=>Voice=v});
vm.runInContext(readFileSync(new URL('../collection-voice.js',import.meta.url),'utf8'),context);
function create(model,overrides={},routes={}){const voice=new Voice({processorOptions:{model}});const state=Object.fromEntries(instruments[model].controls.map(c=>[c.id,c.value??0]));if(model==='sub')Object.assign(state,{assign0_0:1,assign1_1:1,pitchAssign0_0:1,pitchAssign1_0:1});Object.assign(state,overrides);voice.message({type:'settings',state,routes});return voice;}
function render(v,seconds=.2){const result=new Float32Array(Math.ceil(seconds*48000/128)*128);for(let i=0;i<result.length;i+=128)v.process([],[[result.subarray(i,i+128)]]);assert.ok(result.every(Number.isFinite),'finite samples');return result;}
const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
const difference=(a,b)=>rms(a.map((x,i)=>x-b[i]));
const peak=a=>a.reduce((p,x)=>Math.max(p,Math.abs(x)),0);
function frequency(a,rate=48000){let first=-1,last=0,crossings=0;for(let i=1;i<a.length;i++)if(a[i-1]<0&&a[i]>=0){const t=i-1-a[i-1]/(a[i]-a[i-1]);if(first<0)first=t;last=t;crossings++;}return (crossings-1)*rate/(last-first);}
const checks=[];
function check(name,fn){const result=fn();checks.push({name,...result});console.log('PASS',name,JSON.stringify(result));}
check('Main oscillator preserves negative instantaneous frequency',()=>{const v=create('lab');v.phases[0]=.5;v.osc(0,-220,2);assert.ok(v.phases[0]<.5);return {phase:v.phases[0]};});
check('Wanderer clean oscillator, no implicit utility-mixer leakage',()=>{
 const overrides={fold:0,bias:.5,blend:0,pitchEnv:.5,modEnv:.5,foldEnv:.5,filterMod:.5,seqAmt0:0,seqAmt1:0,noise:0,ring:0,modLevel:0,fm:0,oscLevel:.4,volume:.7};
 const a=create('lab',{...overrides,uMix:0}),b=create('lab',{...overrides,uMix:1});a.trigger();b.trigger();const aa=render(a),bb=render(b);assert.equal(difference(aa,bb),0);const hz=frequency(aa.subarray(300,7000));assert.ok(Math.abs(hz-220)<1);return {frequencyHz:hz,utilityMixerDifferenceRms:difference(aa,bb)};
});
check('Zero fold and centered bias pass clean signal unchanged',()=>{const v=create('lab');let error=0;for(let i=0;i<1000;i++){const x=Math.sin(i*.03);error=Math.max(error,Math.abs(v.fold(x,0,0)-x));}assert.equal(error,0);return {maxError:error};});
check('Center attenuverters ignore EG1 decay changes',()=>{const patch={pitchEnv:.5,modEnv:.5,foldEnv:.5,filterMod:.5,fm:0,seqAmt0:0,seqAmt1:0};const a=create('lab',{...patch,filterDecay:0}),b=create('lab',{...patch,filterDecay:1});a.trigger();b.trigger();assert.equal(difference(render(a),render(b)),0);return {differenceRms:0};});
check('Noise tone changes spectrum, not just volume',()=>{const a=create('lab',{noise:1,oscLevel:0,modLevel:0,ring:0,noiseTone:0,blend:0,fold:0}),b=create('lab',{noise:1,oscLevel:0,modLevel:0,ring:0,noiseTone:1,blend:0,fold:0});a.trigger();b.trigger();const aa=render(a),bb=render(b);const brightness=x=>rms(x.slice(1).map((v,i)=>v-x[i]))/rms(x);assert.ok(brightness(bb)>brightness(aa)*2);return {darkBrightness:brightness(aa),brightBrightness:brightness(bb)};});
check('EG trigger blend suppresses only the selected lane endpoint',()=>{const v=create('lab',{egMix:0});v.bits=[[0,0,0,0,0,0,0,0],[1,1,1,1,1,1,1,1]];v.advance();assert.equal(v.envelopes[1].stage,0);v.s.egMix=.5;v.advance();assert.equal(v.envelopes[1].stage,1);return {centerVelocity:v.envelopes[1].target};});
check('Both VCA patch inputs replace the normalled EG2',()=>{const v=create('lab',{blend:.5,fold:0},{'in:VCW VCA CV':'out:UNCONNECTED','in:VCF VCA CV':'out:UNCONNECTED'});v.trigger();assert.equal(rms(render(v)),0);return {rms:0};});
check('Bit flip changes rhythm and length decrements 8 to 7',()=>{const v=create('lab');const bit=v.bits[0][0];v.message({type:'flip0'});assert.equal(v.bits[0][0],1-bit);v.message({type:'length0'});assert.equal(v.length[0],7);return {length:v.length[0]};});
check('Sub-divider and rhythm directions match clockwise unison',()=>{const v=create('sub',{div0_0:1,rhythm0:0});assert.equal(v.divisor('div0_0'),1);assert.equal(v.divisor('rhythm0'),16);return {clockwise:1,counterclockwise:16};});
check('Undertone main oscillator spans C4 through C8',()=>{for(const [setting,hz] of [[0,261.6255653],[1,4186.009]]){const v=create('sub',{freq0:setting,quantize:4});render(v,.05);const a=new Float32Array(9600);for(let i=0;i<a.length;i++){v.process([],[[new Float32Array(1)]]);a[i]=v.last['VCO 1'];}const actual=frequency(a);assert.ok(Math.abs(actual/hz-1)<.005);}return {lowHz:261.6255653,highHz:4186.009};});
check('Father tuning knob spans two octaves, not eight',()=>{const v=create('mother',{frequency:0,oscMod:0});render(v,.1);const low=v.pitch;v.message({type:'settings',state:{...v.s,frequency:1},routes:{}});render(v,.2);assert.ok(Math.abs(v.pitch/low-4)<.01);return {ratio:v.pitch/low};});
check('Wanderer LP and BP endpoints reject the expected bands',()=>{function response(hz,mode){const v=create('lab');let sum=0;for(let i=0;i<48000;i++){const y=v.stateVariable(Math.sin(2*Math.PI*hz*i/v.rate),1000,.1,mode);if(i>24000)sum+=y*y;}return Math.sqrt(sum/23999);}const lpLow=response(100,0),lpHigh=response(10000,0),bpLow=response(30,1),bpCenter=response(1000,1);assert.ok(lpLow>lpHigh*20);assert.ok(bpCenter>bpLow*10);return {lpLow,lpHigh,bpLow,bpCenter};});
check('Father utility mixer rests at zero volts with MIX 1 selected',()=>{
 const v=create('mother',{vcMix:0});
 render(v,.02);
 assert.equal(v.last['VC MIX'],0);
 return {restingVolts:v.last['VC MIX']};
});
check('Undertone normalled pitch CV tracks continuously across both oscillators',()=>{
 const hz=(lane,volts,separate=false)=>{
  const routes={'in:VCO 1':'out:CV'};
  if(separate)routes['in:VCO 2']='out:ZERO';
  const v=create('sub',{freq0:0,freq1:0,pitchAssign0_0:0,pitchAssign1_0:0},routes);
  v.last.CV=volts;
  const samples=new Float32Array(9600),block=new Float32Array(1);
  for(let i=0;i<samples.length;i++){v.process([],[[block]]);samples[i]=v.last['VCO '+(lane+1)];}
  return frequency(samples);
 };
 const target=261.6255653*2**.17;
 const first=hz(0,.17),normalled=hz(1,.17),patched=hz(1,.17,true);
 assert.ok(Math.abs(first-target)<.2&&Math.abs(normalled-target)<.2&&Math.abs(patched-261.6255653)<.2);
 return {first,normalled,patched};
});
check('Undertone volume attenuates listening output while the VCA jack stays live',()=>{
 const v=create('sub',{volume:0,cutoff:.9});
 v.trigger();
 assert.equal(rms(render(v,.025)),0);
 assert.ok(Math.abs(v.last.VCA)>.01);
 return {patchOutputVolts:v.last.VCA};
});
function wav(path,samples){const b=Buffer.alloc(44+samples.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(samples.length*2,40);samples.forEach((x,i)=>b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,x))*32767),44+i*2));writeFileSync(path,b);}
const directory=process.argv[2];
if(directory){mkdirSync(directory,{recursive:true});for(const model of ['mother','sub','lab']){const v=create(model);v.message({type:'run'});const a=render(v,6);checks.push({name:instruments[model].name+' default render',rms:rms(a),peak:peak(a)});wav(`${directory}/${model}-default.wav`,a);}writeFileSync(`${directory}/measurements.json`,JSON.stringify({sampleRate:48000,checks},null,2));}
