// Panel-space geometry measured from the manual sheets, checked against frontal
// product photos. Artwork is vector-only; no source branding is copied.
export function addPanelGeometry(host,model,top){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox',`72 ${top} 774 304`);svg.classList.add('panel-print');svg.setAttribute('aria-hidden','true');
 const path=(d,kind='rule')=>{const e=document.createElementNS(ns,'path');e.setAttribute('d',d);e.setAttribute('class',kind);svg.append(e);};
 if(model==='sub'){
  path('M284 155V140H393 M437 140H544V155 M415 144V161 M415 231V276 M415 363V427');
  path('M298 320V293H391V320 M441 320V293H534V320');
  for(const x of [102,150.5,199,247.5])path(`M${x} 313V322 M${x} 342V347`);
  for(let lane=0;lane<2;lane++)for(let i=0;i<4;i++){
   const x=102+i*48.5,y=172+lane*65;
   for(let t=0;t<=10;t++){const a=(-135+t*27)*Math.PI/180;path(`M${x+Math.sin(a)*13} ${y-Math.cos(a)*13}L${x+Math.sin(a)*17} ${y-Math.cos(a)*17}`,'tick');}
  }
  for(const x of [102,150.5,199,247.5]){const y=300;for(let t=0;t<16;t++){const a=t*Math.PI/8;path(`M${x+Math.sin(a)*12} ${y-Math.cos(a)*12}L${x+Math.sin(a)*17} ${y-Math.cos(a)*17}`,'tick');}}
 }else if(model==='lab'){
  for(const [x,y] of [[179,173],[179,270],[424,173],[424,270]])path(`M${x-28} ${y}H${x-14} M${x+14} ${y}H${x+28} M${x-28} ${y}l3 -2m-3 2 3 2`);
  path('M459 212H470V232H459 M259 327H319 M259 327l3 -2m-3 2 3 2m57 -2 -3 -2m3 2 -3 2');
 }
 host.prepend(svg);
}
