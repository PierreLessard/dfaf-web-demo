import { collectionPatches } from './patches.js?v=20261211j';
import { mountWorkbench } from './workbench.js?v=20261206d';
import { createDisplays } from './displays.js?v=20261206d';
import { caption, dialLegends, labDialEndpoints, printPosition, switchLegends } from './panel-labels.js?v=20261211j';
import { addPanelGeometry, frequencyMark } from './panel-geometry.js?v=20261211j';
import { instruments, hardwareSpec, switchOrder } from './instruments.js?v=20261211j';
import { drawCap, drawToggle, hardwareReady } from './models.js?v=20261206d';
import { drawLeads } from './cables.js?v=20261206d';
const $=id=>document.getElementById(id), clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const requested=new URLSearchParams(location.search).get('model');
const model=Object.hasOwn(instruments,requested)?requested:'mother', config=instruments[model];
const state=Object.fromEntries(config.controls.map(c=>[c.id,c.value??0]));
if(model==='sub')Object.assign(state,{assign0_0:1,assign1_1:1,pitchAssign0_0:1,pitchAssign1_0:1});
const defaults=structuredClone(state), routes={}, renders=[], sockets=new Map(), leds=[];
const defaultBits=[[1,0,1,1,0,1,0,1],[1,0,0,1,0,1,1,0]];
let latestBits=defaultBits,latestSteps=[0,0],lengths=[8,8];
let lfoLamp,motherPage=0;
let audio,node,ready,running=false,selected=null,octave=0,pattern=0,browsed=0,edited=false,pendingRun=false;
const presets=collectionPatches[model];
const life=new AbortController(),signal=life.signal;
const tempoValue=v=>Math.round(model==='sub'?20*150**v:30+v*210);
mountWorkbench(model,presets[0].name,tempoValue(state.tempo));
const clearCables=document.createElement('button');
clearCables.type='button';
clearCables.id='clear-cables';
clearCables.disabled=true;
clearCables.textContent='Clear cables';
$('patch-module-title').after(clearCables);
$('reset').textContent='Load patch';
$('reset').title='Load the selected starting patch';
$('scope-state').classList.add('sr-only');
document.documentElement.dataset.instrument=model;
$('panel').setAttribute('aria-busy','true');
$('scope-state').textContent='LOADING';
addPanelGeometry($('panel'),model,config.top);
const displays=createDisplays({autoScale:true});
$('model-name').textContent=config.name;
document.title=`${config.name} — Desktop Workshop`;$('panel').setAttribute('aria-label',`${config.name} synthesizer`);
$('signature-name').textContent=config.name;
$('signature-caption').textContent=model==='sub'?'Semi-modular analog polyrhythmic synthesizer':model==='lab'?'Parallel generative analog synthesizer':'Semi-modular analog synthesizer';
const utility=document.createElement('div');utility.className='panel-utilities';utility.innerHTML='<h2>In / <span>Out</span></h2>';$('panel').append(utility);
const send=()=>node?.port.postMessage({type:'settings',state,routes});
const status=text=>{ $('value').textContent=text; };
function transportState(){ $('scope-state').textContent=running?'LIVE':'STANDBY'; }
function position(el,x,y,size){el.style.left=`${(x-72)/774*100}%`;el.style.top=`${(y-config.top)/304*100}%`;if(size)el.style.setProperty('--diameter',`${size/774*100}%`);}
function valueText(c){const v=state[c.id];if(c.options)return c.options[v];if(c.id==='tempo')return `${tempoValue(v)} BPM`;if(c.id.startsWith('rhythm')||c.id.startsWith('div'))return `÷ ${16-Math.round(v*15)}`;if((model==='lab'&&['pitchEnv','modEnv','foldEnv','filterMod','bias'].includes(c.id))||(model==='sub'&&c.id==='filterMod'))return `${Math.round((v-.5)*200)}%`;return `${Math.round(v*100)}%`;}
function renderAll(){renders.forEach(f=>f());displays.drawTempo(tempoValue(state.tempo));renderPreset();renderIndicators();}
function renderPreset(){const browsing=browsed!==pattern;const tempo=browsing?patchState(browsed).tempo:state.tempo;$('patch-name').textContent=presets[browsed].name;$('patch-detail').textContent=`${tempoValue(tempo)} BPM · ${browsing?'PRESS LOAD':edited?'EDITED':'LOADED'}`;}
function label(text,x,y,width,classes='panel-label'){const el=document.createElement('span');el.className=classes;el.textContent=text;el.setAttribute('aria-hidden','true');position(el,x,y);el.style.width=`${width/774*100}%`;$('hardware').append(el);return el;}
const screwPositions=model==='sub'?[[88,256,630,828],[88,373,630,828]]:[[100,334,579,818],[100,334,579,818]];
screwPositions.forEach((positions,row)=>{
 for(const x of positions){
  const screw=document.createElement('i');
  screw.className='panel-screw faceplate-screw';
  screw.setAttribute('aria-hidden','true');
  if(row===0){
   position(screw,x,config.top+1);
   $('hardware').append(screw);
  }else{
   screw.style.left=`${(x-72)/774*100}%`;
   $('signature-name').parentElement.append(screw);
  }
 }
});
if(model==='sub'){label('SEQUENCER 1',175,146,150,'panel-heading');label('SEQUENCER 2',175,211,150,'panel-heading');}

function set(c,v){state[c.id]=clamp(v);edited=true;send();renderAll();$('value').textContent=`${c.label} · ${valueText(c)}`;}
for(const c of config.controls){
 const el=document.createElement('button');el.type='button';el.className='replica-control';el.dataset.control=c.id;el.setAttribute('aria-label',c.label);
 const spec=hardwareSpec(model,c),size=spec.width;el.dataset.skin=spec.skin;
 position(el,c.x,c.y,size);
 if(c.type==='knob'){
  const [x,y]=printPosition(model,c,spec);
  const title=label(caption(model,c),x,y,90,c.kind==='trim'?'panel-label trim-title':model==='sub'&&c.id.startsWith('level')?'panel-label dial-title level-title':'panel-label dial-title');
  if(model==='lab'&&(c.id==='frequency'||c.id==='modFrequency')){
   const print=document.createElement('span');
   print.className='wave-caption';
   print.textContent=title.textContent;
   print.append(frequencyMark(c.id==='frequency'?'sine':'triangle'));
   title.replaceChildren(print);
  }
 }
 if(c.type==='knob'){
  const endpoints=dialLegends[model][c.id];
  if(endpoints)endpoints.forEach((text,i)=>label(text,c.x+(i===0?-1:1)*size*.36,c.y+size*.46,40,'panel-legend below dial-legend'));
 }
 if(c.type==='switch'){
  const [upper,lower]=switchLegends(model,c);
  const [x,y]=printPosition(model,c,spec);
  label(caption(model,c),x,y,70);
  if(upper)label(upper,c.x,c.y-13,42,'panel-legend');
  if(lower)label(lower,c.x,c.y+14,42,'panel-legend below');
 }
 if(c.type==='button'&&model!=='sub'){
  const [x,y]=printPosition(model,c,spec);
  label(caption(model,c),x,y,60,model==='lab'?'panel-label key-legend':'panel-label below key-legend');
 }
 if(c.type==='knob'){
  el.classList.add('knob');el.setAttribute('role','slider');el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax','100');
  const canvas=document.createElement('canvas');canvas.className='hardware-model';canvas.setAttribute('aria-hidden','true');el.append(canvas);
  renders.push(()=>{drawCap(canvas,-135+state[c.id]*270,c.kind,model!=='sub'||!c.id.startsWith('div'));el.setAttribute('aria-valuenow',Math.round(state[c.id]*100));el.setAttribute('aria-valuetext',valueText(c));el.title=`${c.label}: ${valueText(c)}`;});
  let drag;
  el.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;el.setPointerCapture(e.pointerId);el.focus({preventScroll:true});
   const r=el.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
   drag={id:e.pointerId,y:e.clientY,v:state[c.id],cx:r.left+r.width/2,cy:r.top+r.height/2,rotary:e.pointerType==='mouse'&&Math.hypot(x,y)>r.width*.29,angle:Math.atan2(y,x)};
  });
  el.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(drag.rotary){const angle=Math.atan2(e.clientY-drag.cy,e.clientX-drag.cx);let delta=angle-drag.angle;if(delta>Math.PI)delta-=Math.PI*2;if(delta< -Math.PI)delta+=Math.PI*2;drag.v=clamp(drag.v+delta/(Math.PI*1.5)/(e.shiftKey?5:1));drag.angle=angle;}
   else{drag.v=clamp(drag.v+(drag.y-e.clientY)/(e.shiftKey?850:150));drag.y=e.clientY;}
   set(c,drag.v);
  });
  el.addEventListener('pointerup',()=>drag=null);el.addEventListener('pointercancel',()=>drag=null);el.addEventListener('lostpointercapture',()=>drag=null);
  el.addEventListener('dblclick',()=>set(c,patchState(pattern)[c.id]));
  el.addEventListener('keydown',e=>{const delta={ArrowUp:.01,ArrowRight:.01,ArrowDown:-.01,ArrowLeft:-.01,PageUp:.1,PageDown:-.1}[e.key];if(delta!==undefined||['Home','End'].includes(e.key)){e.preventDefault();set(c,e.key==='Home'?0:e.key==='End'?1:state[c.id]+delta);}});
 }else if(c.type==='switch'){
  el.classList.add('toggle');el.style.width=`${size/774*100}%`;const canvas=document.createElement('canvas');canvas.className='hardware-model';el.append(canvas);
  renders.push(()=>{const order=switchOrder[model][c.id];drawToggle(canvas,order.indexOf(state[c.id])/(order.length-1)*2-1);el.title=`${c.label}: ${valueText(c)}`;el.setAttribute('aria-label',`${c.label}: ${valueText(c)}`);});
  el.addEventListener('click',()=>{const order=switchOrder[model][c.id];state[c.id]=order[(order.indexOf(state[c.id])+1)%order.length];edited=true;send();renderAll();$('value').textContent=`${c.label} · ${valueText(c)}`;});
 }else{
  el.classList.add('panel-key');if(model==='lab')el.classList.add('round-key');el.style.width=`${spec.width/774*100}%`;el.style.height=`${spec.height/304*100}%`;
  const cap=document.createElement('span');
  cap.className='key-cap';
  cap.setAttribute('aria-hidden','true');
  el.append(cap);
  if(model==='sub'){
   const label=c.id.startsWith('assign')?'SEQ '+(Number(c.id[6])+1):c.id.startsWith('pitchAssign')?['OSC '+(Number(c.id[11])+1),'SUB 1','SUB 2'][Number(c.id.slice(-1))]:({run:'PLAY',trigger:'TRIGGER',reset:'RESET',eg:'EG',advance:'NEXT',range:'SEQ OCT',quantize:'QUANTIZE'}[c.id]||'');
   cap.textContent=label;el.classList.add('printed-key');
  }
  if(model==='mother'&&c.id.startsWith('oct')){
   el.classList.add('octave-key');
   if(c.id==='octUp')el.classList.add('right');
   const hull='M4 12 22 2Q26 0 26 5V25Q26 30 22 28L4 18Q0 15 4 12Z';
   const face='M5 12 22 3Q24 2 24 5V24Q24 27 21 26L5 17Q2 15 5 12Z';
   const gradientId='octave-'+c.id;
   cap.innerHTML=`<svg viewBox="0 0 28 30" aria-hidden="true">
    <defs><linearGradient id="${gradientId}" x2="0" y2="1">
     <stop stop-color="#e1ded5"/><stop offset="1" stop-color="#b8b4aa"/>
    </linearGradient></defs>
    <path class="key-recess" d="${hull}"/>
    <g class="octave-cap">
     <path class="key-bevel" d="${hull}"/>
     <path class="key-face" fill="url(#${gradientId})" d="${face}"/>
    </g>
   </svg>`;
  }
  el.title=c.label;
  let held=false,holdTimer;
  if((model==='lab'&&c.id==='buffer0')||(model==='sub'&&c.id==='eg')){
   el.addEventListener('pointerdown',()=>{held=false;holdTimer=setTimeout(async()=>{held=true;try{await start();if(c.id==='buffer0'){node.port.postMessage({type:'saveBuffer'});status('Sequence buffer saved');}else{state.eg=2;send();node.port.postMessage({type:'trigger'});renderAll();}el.classList.add('held');}catch(error){status('Audio could not start. Press Run to retry.');$('scope-state').textContent='OFFLINE';}},1000);});
   for(const event of ['pointerup','pointercancel','pointerleave'])el.addEventListener(event,()=>{clearTimeout(holdTimer);el.classList.remove('held');});
  }
  el.addEventListener('click',()=>{if(!held)action(c.id);held=false;});
  renders.push(()=>{
   el.setAttribute('aria-pressed',c.id==='run'?running:!!state[c.id]);
   const illuminated=model==='sub'&&(c.id.startsWith('assign')||c.id.startsWith('pitchAssign')||['run','eg'].includes(c.id));
   el.classList.toggle('is-lit',illuminated&&(c.id==='run'?running:!!state[c.id]));
   if(['advance','advance1'].includes(c.id))el.disabled=running;
  });
 }
 $('hardware').append(el);
}
if(model==='mother'){
 const midi=document.createElement('div');midi.className='midi-port';position(midi,114,395);midi.setAttribute('aria-hidden','true');
 midi.innerHTML='<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#73766c" stroke="#b5b7a9"/><circle cx="20" cy="20" r="14" fill="#1a1d1a" stroke="#969a8b"/><path d="M15 7h10v4H15z" fill="#101310"/>'+[[10,21],[13,28],[20,31],[27,28],[30,21]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2" fill="#090b09" stroke="#73786a" stroke-width=".7"/>`).join('')+'</svg>';
 $('hardware').append(midi);label('MIDI IN',114,367,48);
}
function addLed(x,y,lane,index,kind='sequence'){
 const led=document.createElement('i');led.className='sequence-led';led.dataset.kind=kind;led.setAttribute('aria-hidden','true');position(led,x,y);$('hardware').append(led);leds.push({led,lane,index,kind});return led;
}
if(model==='mother'){
 for(let i=0;i<8;i++){addLed(280+i*11.8,374,0,i,'octave');addLed(394+i*38.2,426,0,i);}
 addLed(216,374,0,0,'shift');
 addLed(114,326,0,0,'midi');
 lfoLamp=addLed(319,323,0,0,'lfo');
 label('OCTAVE / LOCATION',321,367,100,'panel-legend octave-legend');
 label('(SWING)',181,355,36,'panel-legend below');
 label('200Hz',410,155,32,'panel-legend');
 label('2kHz',476,155,32,'panel-legend');
 for(let i=0;i<8;i++)label(String(i+1),280+i*11.8,381,9,'panel-legend below');
}
if(model==='sub'){
 for(let j=0;j<2;j++)for(let i=0;i<4;i++)addLed(102+i*48.5,198+j*65,j,i);
 for(let i=0;i<3;i++){addLed(415,173+i*12.5,0,i,'range');label(['±5','±2','±1'][i],425,176+i*12.5,18,'panel-legend');}
 for(let i=0;i<4;i++){addLed(415,287+i*13,0,i,'quantize');label(['12-ET','8-ET','12-JI','8-JI'][i],428,290+i*13,28,'panel-legend');}
 addLed(702,394,0,0,'midi');
 label('OSCILLATORS',415,136,89,'panel-heading centered-legend');
 for(const [x,n] of [[285,'1'],[544,'2']])label(n,x,142,12,'panel-legend centered-legend oscillator-number');
 label('POLYRHYTHM',175,272,120,'panel-heading');
 label('SEQ 1 ASSIGN',343,290,85,'panel-legend centered-legend assignment-heading');
 label('SEQ 2 ASSIGN',486,290,85,'panel-legend centered-legend assignment-heading');
}
if(model==='lab'){
 for(const [text,x,y] of labDialEndpoints)label(text,x,y,35,'panel-legend centered-legend dial-legend');
 for(let j=0;j<2;j++){for(let i=0;i<8;i++)addLed(386+i*15.35,341+j*53,j,i);label('SEQ'+(j+1),372,341+j*53,24,'panel-legend centered-legend');}
 label('BITS',440,324,65,'panel-heading');for(let i=0;i<8;i++)label(String(i+1),386+i*15.35,371,12,'panel-legend');
 addLed(100,394,0,0,'run');addLed(284,367,0,0,'chain');
 addLed(702,378,0,0,'midi');
 label('PARALLEL',476,222,42,'panel-legend centered-legend');
 label('(HOLD TO SAVE)',222,320.5,55,'panel-legend');
 label('(QTZ SCALE)',283,320.5,38,'panel-legend');
 for(const y of [185,282])label('QTZ',237,y,18,'panel-legend centered-legend');
 for(const [x,y] of [[179,173],[179,270],[424,173],[424,270]]){label('(−)',x-14,y+12,12,'panel-legend centered-legend');label('(+)',x+14,y+12,12,'panel-legend centered-legend');}
}
function renderIndicators(){
 for(const l of leds){let on=false,color='red';
  if(l.kind==='range')on=state.range===l.index;
  else if(l.kind==='quantize')on=state.quantize===l.index;
  else if(l.kind==='chain')on=!!state.chain;
  else if(l.kind==='run')on=running;
  else if(l.kind==='shift')on=!!state.shift;
  else if(l.kind==='lfo'||l.kind==='midi')on=false;
  else if(l.kind==='octave'){
   on=l.index===octave+3||(running&&l.index===motherPage);
   color=l.index===octave+3?'red':'green';
  }
  else if(model==='mother')on=running&&latestSteps[0]===l.index;
  else if(model==='lab'){on=!!latestBits[l.lane]?.[l.index];if(l.index===latestSteps[l.lane]){on=true;color='green';}}
  else on=latestSteps[l.lane]===l.index;
  l.led.classList.toggle('lit',on);l.led.dataset.color=color;
 }
}
const roundCollars=new Set(['GATE','RUN/STOP','RESET','HOLD']);
config.jacks.forEach((j,index)=>{
 label(j.label,j.x,j.y-12,33,'panel-label socket-label'+(j.output?' output':''));
 const key=(j.output?'out:':'in:')+j.label, el=document.createElement('button');el.className='replica-control jack';el.type='button';position(el,j.x,j.y);el.innerHTML='<span class="socket"></span>';el.setAttribute('aria-label',`${j.label} ${j.output?'output':'input'}`);el.title=`${j.label} · ${j.output?'output':'input'}`;el.setAttribute('aria-pressed','false');
 if(model==='mother'&&!j.output&&roundCollars.has(j.label))el.classList.add('collared-jack');
 if(j.label.includes('MIDI')){el.disabled=true;el.title='Hardware MIDI is not emulated';}
 el.addEventListener('click',()=>{
  const previous=sockets.get(selected);
  if(previous&&previous.output!==j.output){const input=j.output?selected:key,output=j.output?key:selected;routes[input]=output;selected=null;edited=true;status(`${sockets.get(output).label} → ${sockets.get(input).label}`);}
  else if(!selected&&routes[key]){delete routes[key];edited=true;status(`${j.label} disconnected`);}
  else{selected=selected===key?null:key;status(selected?`Select an ${j.output?'input':'output'} for ${j.label}.`:'Selection cleared');}
  sockets.forEach((v,k)=>v.el.setAttribute('aria-pressed',k===selected));send();drawCables();renderPreset();
 });
 sockets.set(key,{...j,el,index});$('hardware').append(el);
});
function drawCables(){const r=$('panel').getBoundingClientRect();const leads=Object.entries(routes).map(([input,output],i)=>{const a=sockets.get(output),b=sockets.get(input);return {a:{x:(a.x-72)/774*r.width,y:(a.y-config.top)/304*r.height},b:{x:(b.x-72)/774*r.width,y:(b.y-config.top)/304*r.height},color:i};});
 // drawLeads expects from/to endpoints and a colour index.
 drawLeads($('leads'),r.width,r.height,leads.map(l=>({from:l.a,to:l.b,tint:l.color%5})));$('clear-cables').disabled=!leads.length&&!selected;
}
async function start(){if(!ready){ready=(async()=>{audio=new AudioContext({latencyHint:'interactive'});await audio.audioWorklet.addModule('./collection-voice.js?v=20261211j');node=new AudioWorkletNode(audio,'desktop-voice',{outputChannelCount:[1],processorOptions:{model}});node.onprocessorerror=()=>{running=false;status('Audio engine stopped unexpectedly. Reload to restart.');transportState();$('scope-state').textContent='OFFLINE';renderAll();};const analyser=audio.createAnalyser();node.connect(analyser).connect(audio.destination);displays.connect(analyser);node.port.onmessage=({data})=>{
 if(data.lfoLevel!==undefined){lfoLamp?.style.setProperty('--emission',data.lfoLevel);return;}
 if(data.page!==undefined)motherPage=data.page;
 if(data.steps)latestSteps=data.steps;if(data.bits)latestBits=data.bits;if(data.length)lengths=data.length;if(data.running!==undefined){running=data.running;transportState();}if(data.chain!==undefined)state.chain=data.chain;renderAll();};send();resetPatchSequence();})();}try{await ready;await audio.resume();}catch(error){ready=null;if(audio)await audio.close();node=null;throw error;}}
async function action(id){try{
 const key=$('hardware').querySelector(`.panel-key[data-control="${id}"]`);
 if(key&&!key.disabled){
  key.classList.add('depressed');
  clearTimeout(key.releaseTimer);
  key.releaseTimer=setTimeout(()=>key.classList.remove('depressed'),150);
 }
 if(id==='run'){if(pendingRun)return;pendingRun=true;try{await start();running=!running;node.port.postMessage({type:running?'run':'stop'});transportState();renderAll();}finally{pendingRun=false;}return;}
 if(id==='trigger'||id==='advance'||id==='advance1'||id==='reset'){if((id==='advance'||id==='advance1')&&running)return;await start();node.port.postMessage({type:id==='advance1'?'advance':id});status(id==='reset'?'Sequence returned to start':id==='advance'?'Sequence advanced':'Triggered');return;}
 if(id.startsWith('note')){await start();const note=Number(id.slice(4));node.port.postMessage({type:'note',note:[0,2,4,5,7,9,11,12][note]});status(`Playing ${['C','D','E','F','G','A','B','C'][note]}`);return;}
 if(id==='octDown'||id==='octUp'){octave=clamp(octave+(id==='octUp'?1:-1),-3,3);node?.port.postMessage({type:'octave',octave});status(`Octave ${octave>=0?'+':''}${octave}`);return;}
 if(id==='pattern'){browsed=(browsed+1)%presets.length;renderPreset();return;}
 if(id==='shift'){state.shift=1-state.shift;status('Shift '+(state.shift?'on':'off'));}
 else if(id.startsWith('bank')){const bank=+id.slice(4);await start();node.port.postMessage(state.shift?{type:'bank',bank}:{type:'note',note:[1,3,6,8,10][bank]});status(state.shift?(bank<4?`Sequence bank ${bank+1}`:'Sequence end set'):'Playing keyboard note');}
 else if(id==='range'||id==='quantize'){state[id]=(state[id]+1)%(id==='range'?3:5);status(`${id==='range'?'Octave range':'Quantization'} mode ${state[id]+1}`);}
 else if(/^(buffer|length|rotate|flip)/.test(id)){await start();node.port.postMessage({type:id});status(config.controls.find(c=>c.id===id).label);}
 else {state[id]=state[id]?0:1;status(`${config.controls.find(c=>c.id===id)?.label??id}: ${state[id]?'on':'off'}`);}
 edited=true;send();renderAll();
 }catch(error){status('Audio could not start. Press Run to retry.');$('scope-state').textContent='OFFLINE';console.error(error);}}
function patchState(index){
 return {...defaults,...presets[index].values};
}
function resetPatchSequence(){
 node?.port.postMessage({type:'resetPatch',sequence:presets[pattern].sequence});
}
function loadPatch(){
 pattern=browsed;Object.assign(state,patchState(pattern));
 latestBits=presets[pattern].sequence?.bits??defaultBits;latestSteps=[0,0];motherPage=0;
 for(const key of Object.keys(routes))delete routes[key];selected=null;edited=false;
 sockets.forEach(s=>s.el.setAttribute('aria-pressed','false'));send();resetPatchSequence();renderAll();drawCables();status('Starting patch loaded');
}
$('patch-prev').onclick=()=>{browsed=(browsed+presets.length-1)%presets.length;renderPreset();};
$('patch-next').onclick=()=>{browsed=(browsed+1)%presets.length;renderPreset();};
$('reset').onclick=loadPatch;
$('clear-cables').onclick=()=>{for(const k of Object.keys(routes))delete routes[k];selected=null;edited=true;sockets.forEach(s=>s.el.setAttribute('aria-pressed','false'));send();drawCables();renderPreset();status('Cables cleared');};
document.addEventListener('keyup',e=>{if(e.code==='Space'&&!e.target.closest('select,input,textarea'))e.preventDefault();},{signal});
document.addEventListener('keydown',e=>{
 if(e.code==='Space'&&!e.target.closest('select,input,textarea'))e.preventDefault();
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('select,input,textarea'))return;
 if(e.code==='Space')action('run');else if(e.key.toLowerCase()==='t')action('trigger');else if(e.key.toLowerCase()==='a')action('advance');
 else if(e.key==='Escape'){browsed=pattern;selected=null;sockets.forEach(s=>s.el.setAttribute('aria-pressed','false'));renderPreset();drawCables();}
},{signal});
const resize=new ResizeObserver(()=>{renderAll();drawCables();});resize.observe($('panel'));
Promise.all([hardwareReady,document.fonts.ready]).then(()=>{if(signal.aborted)return;
 document.documentElement.classList.add('hardware-loaded');renderAll();$('panel').setAttribute('aria-busy','false');document.documentElement.classList.add('panel-ready');transportState();
}).catch(()=>{if(signal.aborted)return;status('Hardware artwork failed to load. Reload to retry.');$('scope-state').textContent='RELOAD';document.documentElement.classList.add('panel-failed');});
loadPatch();
function unmount(){if(signal.aborted)return;life.abort();resize.disconnect();displays.dispose();if(node){node.port.onmessage=null;node.onprocessorerror=null;}audio?.close();}
window.addEventListener('pagehide',unmount,{signal});window.addEventListener('instrument:unmount',unmount,{signal});
