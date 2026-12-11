const svgNamespace='http://www.w3.org/2000/svg';
const waveOutlines={
 pulse:'M-4 2H-2V-2H2V2H4',
 saw:'M-4 2V-2L4 2',
 triangle:'M-4 2L0 -2L4 2',
 sine:'M-4 0c1.3 -3.3 2.7 -3.3 4 0s2.7 3.3 4 0',
 folded:'M-4 2l2 -4 2 3 2 -3 2 4'
};

export function frequencyMark(shape){
 const svg=document.createElementNS(svgNamespace,'svg');
 svg.setAttribute('viewBox','-5 -4 10 8');
 svg.classList.add('frequency-mark');
 const line=document.createElementNS(svgNamespace,'path');
 line.setAttribute('d',waveOutlines[shape]);
 svg.append(line);
 return svg;
}

// Panel-space geometry measured from the manual sheets, checked against frontal
// product photos. Artwork is vector-only; no source branding is copied.
export function addPanelGeometry(host,model,top){
 const ns=svgNamespace,svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox',`72 ${top} 774 304`);svg.classList.add('panel-print');svg.setAttribute('aria-hidden','true');
 const path=(d,kind='rule')=>{const e=document.createElementNS(ns,'path');e.setAttribute('d',d);e.setAttribute('class',kind);svg.append(e);};
 const waveform=(x,y,shape)=>{
  const mark=document.createElementNS(ns,'g');
  mark.setAttribute('transform',`translate(${x} ${y})`);
  const line=document.createElementNS(ns,'path');
  line.setAttribute('d',waveOutlines[shape]);mark.append(line);svg.append(mark);
 };
 if(model==='mother'){
  waveform(206,158,'pulse');waveform(206,191,'saw');
  waveform(354,306,'pulse');waveform(354,339,'triangle');
 }else if(model==='sub'){
  for(const x of [294,534]){
   waveform(x,180,'pulse');waveform(x,212,'saw');
   const side=x===294?-1:1;
   waveform(x+side*18-5,196,'pulse');waveform(x+side*18+5,196,'saw');
  }
  // Silk-screen brackets have a gap for their titles and end at the cap centers.
  path('M279 136H389 M441 136H550 M279 136V148H291V136 M538 136V148H550V136');
  path('M415 144V164 M415 231V277 M415 363V427');
  for(const x of [343,486]){
   path(`M${x-16} 290H${x-48}V307H${x+48}V290H${x+16}`);
  }
  for(const x of [307,379,450,522]){
   const y=262.6,radius=21.1;
   path(`M${x-radius} ${y}a${radius} ${radius} 0 1 0 ${2*radius} 0a${radius} ${radius} 0 1 0 ${-2*radius} 0`);
   for(let i=0;i<16;i++){
    const angle=(-135+i*18)*Math.PI/180;
    const dx=Math.sin(angle),dy=-Math.cos(angle);
    path(`M${x+dx*19.65} ${y+dy*19.65}L${x+dx*radius} ${y+dy*radius}`,'tick');
   }
  }
  for(const x of [102,150.5,199,247.5])path(`M${x} 313V322 M${x} 342V347`);
  for(let lane=0;lane<2;lane++)for(let i=0;i<4;i++){
   const x=102+i*48.5,y=172+lane*65;
   for(let t=0;t<=10;t++){const a=(-135+t*27)*Math.PI/180;path(`M${x+Math.sin(a)*13} ${y-Math.cos(a)*13}L${x+Math.sin(a)*17} ${y-Math.cos(a)*17}`,'tick');}
  }
  for(const x of [102,150.5,199,247.5]){const y=300;path(`M${x-17} ${y}a17 17 0 1 0 34 0a17 17 0 1 0 -34 0`);for(let t=0;t<16;t++){const a=t*Math.PI/8;path(`M${x+Math.sin(a)*12} ${y-Math.cos(a)*12}L${x+Math.sin(a)*17} ${y-Math.cos(a)*17}`,'tick');}}
 }else if(model==='lab'){
  // Horizontal modulation lines start at the arrow and end at the next trim.
  for(const y of [173,270]){
   path(`M153 ${y}H167 M191 ${y}H212 M153 ${y}l3 -2m-3 2 3 2`);
   path(`M399 ${y}H412 M436 ${y}H457 M399 ${y}l3 -2m-3 2 3 2`);
  }
  path('M460 211H469V234H460 M252 318H269 M297 318H314 M252 318l3 -2m-3 2 3 2 M314 318l-3 -2m3 2 -3 2 M704 380H710');
  waveform(344,205,'triangle');waveform(384,205,'folded');
 }
 host.prepend(svg);
}
