import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {initialState,instruments} from '../instruments.js';
let Voice;
const context=vm.createContext({sampleRate:48000,AudioWorkletProcessor:class{constructor(){this.port={postMessage(){}};}},registerProcessor:(name,processor)=>Voice=processor});
vm.runInContext(readFileSync(new URL('../collection-voice.js',import.meta.url),'utf8'),context);
function render(voice,blocks=80){let sum=0,max=0;for(let b=0;b<blocks;b++){const out=new Float32Array(128);voice.process([],[[out]]);for(const v of out){assert.ok(Number.isFinite(v),'finite output');sum+=v*v;max=Math.max(max,Math.abs(v));}}assert.ok(max<=1,'bounded output');return Math.sqrt(sum/(blocks*128));}
for(const [model,config] of Object.entries(instruments)){
 const voice=new Voice({processorOptions:{model}}),state=initialState(model);
 const ids=config.controls.map(c=>c.id);assert.equal(new Set(ids).size,ids.length,'unique controls');assert.equal(config.jacks.length,32);
 voice.message({type:'settings',state,routes:{}});assert.equal(render(voice),0,'silent before trigger');
 voice.message({type:'run'});assert.ok(render(voice)>.001,`${model} audible`);
 const before=voice.tick;render(voice,500);assert.ok(voice.tick>before,'sequencer advances');
 voice.message({type:'stop'});render(voice,400);assert.ok(render(voice,80)<.001,'stop allows envelope tail then silence');
 voice.message({type:'settings',state:{...state,volume:0},routes:{}});render(voice);voice.message({type:'trigger'});assert.ok(render(voice)<.00001,'volume zero mutes');
 voice.message({type:'settings',state,routes:{'in:CUTOFF':'out:EG1','in:VCF CUTOFF':'out:EG','in:VCO 1V/OCT':'out:NOISE'}});voice.message({type:'run'});render(voice,400);
 if(model==='mother'){const keys=new Voice({processorOptions:{model}});keys.message({type:'settings',state:{...state,sustain:1},routes:{}});keys.message({type:'note',note:4,held:true});render(keys,800);assert.ok(keys.gateTime>0&&render(keys)>.001,'held key keeps its gate and sustains');keys.message({type:'note',note:7,held:true,legato:true});assert.equal(keys.note,7,'legato changes pitch');keys.message({type:'noteOff'});render(keys,1);assert.equal(keys.gateTime,0,'noteOff closes the gate');const tap=new Voice({processorOptions:{model}});tap.message({type:'settings',state,routes:{}});tap.message({type:'note',note:0});render(tap,200);assert.equal(tap.gateTime,0,'panel keys still play a short gate');}
 if(model==='sub'){voice.message({type:'settings',state:{...state,assign0_0:0,assign1_1:0},routes:{}});const steps=voice.steps.slice();for(let i=0;i<10;i++)voice.advance();assert.deepEqual(voice.steps,steps,'unassigned rhythm stops sequence');}
 if(model==='lab'){const old=voice.bits[0].join();voice.message({type:'rotate0'});assert.notEqual(voice.bits[0].join(),old,'bit shift changes sequence');voice.message({type:'length0'});assert.equal(voice.length[0],7);}
 console.log(`${config.name}: audio, transport, controls, routing and sequencing passed`);
}
