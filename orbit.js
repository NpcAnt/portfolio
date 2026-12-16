"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const stage = $("#stage"), gallery = $("#work"), field = $("#spine"), current = $("#current");
const ctx = field.getContext("2d");
const planet=$(".planet"), intro=$(".intro"), meter=$(".progress b");
const coarse=matchMedia("(pointer: coarse)");
const graphics=$("#graphics"), automaticOption=$("#graphics-auto");
const graphicsKey="antester-graphics";
let graphicsMode="auto";
try{
 const saved=localStorage.getItem(graphicsKey);
 if(saved==="full"||saved==="light")graphicsMode=saved;
}catch{}
graphics.value=graphicsMode;
const modes=[
 {dpr:1.5,dust:1,dots:1,stars:1,rim:1,wall:1,near:true},
 {dpr:1,dust:5,dots:3,stars:4,rim:2,wall:2,near:false},
 {dpr:.75,dust:7,dots:5,stars:6,rim:3,wall:4,near:false}
];
let tier=0, quality=null, pixelRatio=0;
const qualityNames=["full","light","minimum"];
// Width and hardware hints only set the starting budget. Actual frame times
// decide whether that budget is right. Only try the full tier once per visit
// to avoid repeated canvas reallocations on devices on the borderline.
function qualityController(initial){
 let level=initial, triedFull=initial===0, missed=0, heavy=0, smoothPaints=0;
 // Let desktop compositor/main-thread startup settle before taking away detail.
 const desktopStart=initial===0;
 const missLimit=desktopStart?12:7, drawLimit=desktopStart?9:5;
 function reset(){missed=heavy=smoothPaints=0;}
 return {
   settle(){missed=heavy=0;},
   sample(frameMs,drawMs,cameraMoving){
     if(frameMs!==null)missed=frameMs>(desktopStart?27:23)?missed+1:Math.max(0,missed-.8);
     if(drawMs!==null)heavy=drawMs>(desktopStart?16:12)?heavy+1:Math.max(0,heavy-1);
     if(level<2&&(missed>=missLimit||heavy>=drawLimit)){
       ++level;reset();return level;
     }
     if(level===1&&!triedFull&&cameraMoving){
       if(frameMs!==null&&frameMs>20.5){smoothPaints=0;}
       else if(drawMs!==null&&frameMs!==null){
         smoothPaints=drawMs<=6?smoothPaints+1:Math.max(0,smoothPaints-3);
       }
       if(smoothPaints>=42){
         level=0;triedFull=true;reset();
       }
     }
     return level;
   }
 };
}
let depthMemo="", progressMemo="", introMemo="";
const slideMemo=[];
const near = $("#near-dust"), nearCtx = near.getContext("2d");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const dialog = $("#project"), open = $("#open-case"), depthLabel = $("#depth");
const tabs = $$(".rail button"), slides = $$(".slide"), previous = $("#previous"), next = $("#next");
const projects = $$(".entry").map((entry,i) => ({
  name: $("h3",entry).textContent, description: $(".entry-summary",entry).textContent,
  sections: $(".entry-notes",entry),
  stack: ["Ollama · Qwen · Local inference","Python · Signal plots · RMS verification","Local notes · Retrieval · Exam revision","Smart India Hackathon · Agriculture · Shortlisted"][i],
  alt: ["Illustration of a laptop running two local models, alongside GPU and system memory.",
        "Worked example: a 10 amp half-wave rectified sine with a 5 amp RMS guide.",
        "Illustration of study notes leading to a practice question that links back to the source.",
        "Illustration of cultivated fields and a path toward the horizon."][i],
  status: $(".status",entry).textContent, color: entry.dataset.tint,
  category: ["LOCAL AI","PYTHON & VISUALIZATION","STUDY TOOL","HACKATHON"][i],
  image: $("img",slides[i]).getAttribute("src")
}));

const clamp = (x,a,b) => Math.max(a,Math.min(b,x)), lerp = (a,b,t) => a+(b-a)*t;
const angleStep = 1.75, interval = 3.45, TAU = Math.PI * 2, cameraDistance = 10.8;
const n = projects.length - 1, introPhase = -1, stops = n - introPhase;
const palettes = [
 [[92,49,223],[100,244,231]],   // entry: violet + turquoise
 [[70,46,213],[177,251,97]],    // local models: electric indigo + lime
 [[75,51,231],[92,210,255]],    // waveforms: cobalt + cyan
 [[102,28,193],[255,104,190]],  // study tools: ultraviolet + rose
 [[32,71,128],[255,161,75]]     // agriculture: petrol + amber
];
let lighting=palettes[0], paintMemo="";
const rgba=(v,a)=>'rgba('+v.map(x=>Math.round(x)).join(',')+','+a+')';
const blend=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
const startButton=$("#start-orbit");
let W=0,H=0,focal=1, mobile=false, centerX=0,centerY=0;
let progress=introPhase, target=introPhase, selection=-2, loop=0, last=0, elapsed=0, onScreen=true;
let aimX=0, aimY=0, pointerX=0, pointerY=0, sceneX=1, sceneY=1, ux=1, uz=0, cy=0, tilt=0;
let startTouch=null, anchorY=0, travel=1;
let seed=3623;
let sinTilt=0, cosTilt=1, lastPaint=-Infinity;
const depthBins=Array.from({length:72},()=>[]);
let activeFlights=[], closing=false;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
// Geometry is generated once. The rings have a real inner wall and a hole:
// light is drawn along their rims and on sampled surfaces, never as a solid face.
const backbone = y=>[Math.sin(y*.24)*.57+Math.sin(y*.47)*.27,.48*Math.cos(y*.25)];
const vertebrae=Array.from({length:51},(_,i)=>{
 const y=(i-18)*.74, [x,z]=backbone(y);
 const twist=y*.44+.47*Math.sin(y*.83);
 const bank=.32+.31*Math.sin(i*.66), lean=.27*Math.cos(i*.37), size=.94+.19*Math.sin(i*.41);
 function surface(a,t){
   const inner=.48+.042*Math.sin(a*3+twist);
   const outer=1.05+.225*Math.cos(a*3+.52)+.17*Math.pow(Math.max(0,Math.cos(a*3+.55)),6)+.09*Math.sin(a*7);
   const q=(1+Math.cos(t))*.5;
   const r=lerp(inner,outer,q)*size;
   const w=a+twist;
   const bx=Math.sin(w)*r*1.14, bz=Math.cos(w)*r;
   const by=Math.sin(t)*.212*(.58+q*.68)+bank*bz+lean*bx+.055*Math.sin(a*3);
   return [x+bx,y+by,z+bz,q];
 }
 const rims=[0,.63,1.38,Math.PI,3.66,5.35].map((t,j)=>({
   path:Array.from({length:61},(_,k)=>surface(k/60*TAU,t)),
   inner:j===3
 }));
 const dots=Array.from({length:325},(_,j)=>{
   const a=rnd()*TAU, w=rnd(), t=w<.42?(rnd()-.5)*1.05:w<.72?Math.PI+(rnd()-.5)*1.08:rnd()*TAU;
   const point=surface(a,t);
   const tension=.62+.38*Math.sin(a*4+twist+i*.51);
   const th=rnd();
   return [point[0]+(rnd()-.5)*.07,point[1]+(rnd()-.5)*.13,point[2]+(rnd()-.5)*.08,Math.min(5,Math.floor((j%4===0?.67*th:.97*th)*6)),rnd(),rnd(),tension,point[3]];
 });
 // Two walls frame the bore, leaving the center completely open.
 const bore=[2.43,3.85].map(t=>Array.from({length:33},(_,k)=>surface(k/32*TAU,t)));
 return {y,rims,bore,dots};
});
const dust=Array.from({length:6370},(_,i)=>{
 const t=rnd(), s=rnd(), u=rnd();
 const y=t*33-9;
 const arm=i%4;
 const r=.88+Math.pow(s,1.37)*(arm===3?5.5:4.50);
 const a=arm*1.571+1.63*Math.sin(y*.34+arm*.81)+y*.41+(rnd()-.5)*2.60;
 const [x,z]=backbone(y);
 return [x,y,z,a,r,u,rnd(),rnd(),i%6];
});
const distant=Array.from({length:660},()=>[rnd()*32-16,rnd()*54-17,rnd()*35-15,rnd(),rnd()]);
// Keep the original field intact and add a small, close-in cloud.
const closeDust=Array.from({length:1470},(_,i)=>{
 const y=rnd()*32-9, arm=i%4;
 const [x,z]=backbone(y);
 const a=arm*1.571+y*.49+.56*Math.sin(y*.7+arm)+(rnd()-.5)*2.0;
 const r=1.26+Math.pow(rnd(),1.35)*2.1;
 return [x,y,z,a,r,.13+rnd()*.62,rnd()*.85,rnd(),i%6];
});
const particleField=dust.concat(closeDust);
function glows(colors){
 return colors.map((c,i)=>{
   const sprite=document.createElement("canvas");sprite.width=sprite.height=44;
   const d=sprite.getContext("2d");
   const g=d.createRadialGradient(22,22,0,22,22,22);
   g.addColorStop(0,rgba(blend(c,[255,255,255],.72),.98));
   g.addColorStop(.15,rgba(c,.89));
   g.addColorStop(.34,rgba(c,.42));
   g.addColorStop(.69,rgba(c,.09));
   g.addColorStop(1,rgba(c,0));
   d.fillStyle=g;d.fillRect(0,0,44,44);return sprite;
 });
}
const baseSwatches=[[95,94,255],[172,76,250],[252,73,191],[68,212,255],[255,175,102],[188,248,244]];
const soft=glows(baseSwatches);
function project(x,y,z) {
  const horizontal=x*ux-z*uz;
  const raw=cameraDistance-(x*uz+z*ux);
  const rise=y-cy;
  const pd=raw*cosTilt+rise*sinTilt;
  const pv=rise*cosTilt-(raw-cameraDistance)*sinTilt;
  const scale=focal/Math.max(pd,2);
  return [sceneX+horizontal*scale,sceneY+pv*scale,pd,scale];
}
function appendPath(list,close=false){
  ctx.moveTo(list[0][0],list[0][1]);
  for(let i=1;i<list.length;i++)ctx.lineTo(list[i][0],list[i][1]);
  if(close)ctx.closePath();
}
function trace(list,close=false){ctx.beginPath();appendPath(list,close);}
function walk(points,stride){
 if(stride===1)return points;
 const chosen=[];
 for(let i=0;i<points.length-1;i+=stride)chosen.push(points[i]);
 chosen.push(points.at(-1));return chosen;
}
for(const segment of vertebrae){
 segment.paths=modes.map(m=>segment.rims.map(r=>walk(r.path,m.rim)));
 segment.walls=modes.map(m=>segment.bore.map(row=>walk(row,m.wall)));
}
function filament(f,from,to,color,width,step=.26) {
  const pts=[];
  for(let y=from;y<=to;y+=step)pts.push(f(y));
  trace(pts);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function drawScene() {
 if(!ctx)return;
 ctx.clearRect(0,0,W,H);
 const mode=modes[tier], foreground=mode.near?nearCtx:null;
 if(foreground)foreground.clearRect(0,0,W,H);
 const colors=[
   blend(baseSwatches[0],lighting[0],.25),baseSwatches[1],
   blend(baseSwatches[2],lighting[1],.12),blend(baseSwatches[3],lighting[1],.23),
   baseSwatches[4],blend(baseSwatches[5],lighting[1],.46)
 ];
 // Phones keep the same colored ambient lighting in the CSS planet layer.
 if(!tier){
 const faint=project(0,cy-2,-4);
 const haze=ctx.createRadialGradient(faint[0],faint[1],2,faint[0],faint[1],Math.min(W,H)*.76);
 haze.addColorStop(0,rgba(lighting[0],.20));haze.addColorStop(.38,rgba([82,39,200],.12));haze.addColorStop(1,"rgba(0,0,0,0)");
 ctx.fillStyle=haze;ctx.fillRect(0,0,W,H);
 }
 // Distant field is dim and fine; only the near camera field blooms.
 ctx.globalCompositeOperation="lighter";
 for(let i=0;i<distant.length;i+=mode.stars){
   const [x,y,z,r,c]=distant[i], p=project(x,y+elapsed*.11,z);
   if(p[2]<4||p[0]<0||p[0]>W||p[1]<0||p[1]>H)continue;
   const sz=clamp(.009*p[3]+r*r,.35,1.55);
   ctx.fillStyle=rgba(colors[c>.72?4:i%3],(.09+r*.38)*clamp(1-p[2]/37,.17,1));
   ctx.fillRect(p[0],p[1],sz,sz);
 }
 // Binned depth and brightness keep thousands of colored motes cheap to draw.
 const bins=depthBins;for(const bucket of bins)bucket.length=0;
 const wallFill=[rgba(colors[1],.053),rgba(colors[0],.12)];
 const wallLight=[rgba(colors[5],.23),rgba(colors[3],.11)];
 const flareColors=colors.map(c=>[rgba(c,.36),rgba(c,.47)]);
 const bin=(p,c,b,sz)=>{
   if(p[2]<3||p[0]<-4||p[0]>W+4||p[1]<-4||p[1]>H+4)return;
   const d=clamp(Math.floor((p[2]-5)/2.7),0,3);
   bins[(3-d)*18+c*3+b].push(p[0],p[1],sz);
 };
 for(let i=0;i<particleField.length;i+=mode.dust){
   const [bx,y,bz,a,r,j,w,k,c]=particleField[i];
   if(Math.abs(y-cy)>15)continue;
   const az=a+elapsed*(.16+j*.19)+.15*Math.sin(elapsed*.41+w*TAU);
   const lift=(j-.59)*Math.sin(elapsed*.42+y*.70)*.48;
   const rad=r+.17*Math.sin(elapsed*1.2+a+w);
   const x=bx+Math.sin(az)*rad, z=bz+Math.cos(az)*rad;
   const p=project(x,y+lift,z), d=p[2];
   const pulse=.76+.24*Math.sin(elapsed*(.6+w*.75)+a*3);
   const size=clamp(p[3]*(.008+j*j*.032)*pulse,.51,5.2);
   const level=j>.83?2:j>.38?1:0;
   if(d<7.4&&w>(tier?.963:.86)&&p[0]>-25&&p[0]<W+25&&p[1]>-25&&p[1]<H+25){
     const halo=clamp(size*(w>.976?8.8:4.4),2,25);
     const layer=foreground||ctx;
     layer.globalAlpha=(w>.977?.66:.34)*pulse;
     layer.drawImage(soft[c],p[0]-halo*.5,p[1]-halo*.5,halo,halo);
     if(!foreground)ctx.globalAlpha=1;
   } else bin(p,c,level,size);
 }
 if(foreground)foreground.globalAlpha=1;
 for(const segment of vertebrae){
   if(Math.abs(segment.y-cy)>12.4)continue;
   const mid=project(0,segment.y,0);
   if(mid[1]<-H*.50||mid[1]>H*1.50)continue;
   // Separate the near lip from the far wall with a faint, depth-lit inner rim.
   const bore=segment.walls[tier].map(row=>row.map(([x,y,z])=>project(x,y,z)));
   const walls=[[],[]], rimLight=[[],[]];
   for(let j=0;j<bore[0].length-1;j++){
     const a=bore[0][j],b=bore[0][j+1],c=bore[1][j+1],d=bore[1][j];
     const front=+(a[2]+b[2]+c[2]+d[2]<mid[2]*4);
     walls[front].push([a,b,c,d]);
     if(front&&j%2===0){rimLight[0].push([a,b]);if(tier<2)rimLight[1].push([d,c]);}
   }
   for(let j=0;j<2;j++){
     if(walls[j].length){
       ctx.beginPath();for(const shape of walls[j])appendPath(shape,true);
       ctx.fillStyle=wallFill[j];ctx.fill();
     }
     if(rimLight[j].length){
       ctx.beginPath();for(const shape of rimLight[j])appendPath(shape);
       ctx.strokeStyle=wallLight[j];ctx.lineWidth=j?.55:.72;ctx.stroke();
     }
   }
   // Keep the inner and outer contours on all tiers, simplifying secondary rims.
   let shell;
   for(let j=0;j<segment.rims.length;j++){
     const {inner}=segment.rims[j];
     if(tier===2&&j!==0&&!inner&&j!==1)continue;
     const line=segment.paths[tier][j].map(([x,y,z])=>project(x,y,z));
     if(j===0)shell=line;
     const color=j===0||inner?colors[5]:colors[(j+segment.rims.length)%4];
     if(inner){
       // Reuse the outer shape for the cutout.
       ctx.beginPath();
       for(const loop of [shell,line]){
         ctx.moveTo(loop[0][0],loop[0][1]); 
         for(let k=1;k<loop.length;k++) ctx.lineTo(loop[k][0],loop[k][1]);
         ctx.closePath();
       }
       ctx.fillStyle=rgba(colors[1],.12);
       ctx.fill("evenodd");
     }
     ctx.strokeStyle=rgba(color,inner?.31:j===0?.19:.066);
     ctx.lineWidth=inner?1.15:j===0?1.05:.70;
     trace(line,true);ctx.stroke();
     if(inner||j===0){
       for(let k=0;k<line.length-2;k+=tier?4:2){
         if(Math.sin(k*.71+segment.y*1.26+elapsed*.68)<.52)continue;
         ctx.strokeStyle=flareColors[(k>>1)%6][+inner];
         ctx.lineWidth=inner?1.15:1.58;trace([line[k],line[k+1],line[k+2]]);ctx.stroke();
       }
     }
   }
   for(let j=0;j<segment.dots.length;j+=mode.dots){
     const [x,y,z,c,r,w,t,q]=segment.dots[j];
     if(t<.22&&w>.66)continue;
     const p=project(x,y,z);
     if(p[2]<3||p[0]<-16||p[0]>W+16||p[1]<-16||p[1]>H+16)continue;
     const pulse=.82+.18*Math.sin(elapsed*(.7+w)+j*.31+segment.y);
     const size=clamp(p[3]*(.012+r*r*.041)*(q>.82?1.14:.88)*pulse,.48,4.8);
     const level=w>.78?2:w>.27?1:0;
     bin(p,c,level,size);
     if(w>.98&&r>.47&&p[2]>3.6&&p[0]>-16&&p[0]<W+16&&p[1]>-16&&p[1]<H+16){
       const glow=size*4.4;ctx.globalAlpha=.49*pulse;
       ctx.drawImage(soft[c],p[0]-glow*.5,p[1]-glow*.5,glow,glow);ctx.globalAlpha=1;
     }
   }
 }
 for(let i=0;i<bins.length;i++){
   const points=bins[i];
   if(!points.length)continue;
   const color=colors[Math.floor(i/3)%6], level=i%3, layer=Math.floor(i/18);
   ctx.fillStyle=rgba(color,[.25,.55,.90][level]*(.51+layer*.163));
   ctx.beginPath();
   for(let j=0;j<points.length;j+=3){
     const x=points[j],y=points[j+1],sz=points[j+2];
     if(tier||sz<1.5){ctx.rect(x,y,sz,sz);}
     else{const r=sz*.51;ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,TAU);}
   }
   ctx.fill();
 }
 // A handful of long filaments give the floating points a direction of travel.
 for(let j=0;j<(tier===2?2:4);j++){
   filament(y=>{
     const [x,z]=backbone(y),a=y*.74+j*1.66+elapsed*.29;
     const r=1.42+j*.22+.30*Math.sin(y*.73+j);
     return project(x+Math.sin(a)*r,y,z+Math.cos(a)*r);
   },cy-12.8,cy+13.8,rgba(colors[j],j===2?.29:.21),j===2?.92:.66,tier?.30:.16);
 }
 ctx.globalCompositeOperation="source-over";
}
function introEmblem(phase){
  const opacity=clamp((-phase-.14)/.73,0,1);
  if(!ctx||opacity<=0)return;
  const radius=Math.min(W*.218,H*.27);
  const x=W*(mobile?.59:.598)+pointerX*24, y=H*(mobile?.55:.48)+pointerY*16+((phase+1)*-125);
  const t=elapsed*.42+(phase+1)*1.2;
  const shades=[[116,100,255],[85,243,234],[229,159,255],[182,255,128]];
  ctx.save();ctx.globalAlpha=opacity;ctx.globalCompositeOperation="screen";
  for(let j=0;j<4;j++){
    const mx=.29*Math.sin(t+j*.8), tilt=-.39+j*.22+t*.17;
    const glow=ctx.createLinearGradient(x-radius,y-radius,x+radius,y+radius);
    glow.addColorStop(0,rgba(shades[j],.18));glow.addColorStop(.40,rgba(shades[j],.93));glow.addColorStop(.65,rgba([244,238,255],.9));glow.addColorStop(1,rgba(shades[(j+1)%4],.13));
    ctx.beginPath();
    ctx.ellipse(x+j*3,y-j*2,Math.max(1,radius-j*8),Math.max(1,radius*(.59+mx)-j*4),tilt,0,TAU);
    ctx.strokeStyle=glow;ctx.shadowColor=rgba(shades[j],.85);ctx.shadowBlur=tier?0:j%2?11:18;ctx.lineWidth=j%2?2:2.6;ctx.stroke();
  }
  ctx.shadowBlur=tier?0:15;ctx.shadowColor="#a78cff";
  const sz=radius*.43, edge=sz*.24;
  const notch=sz*.35+Math.sin(t)*3;
  trace([[x-sz,y+sz*.52],[x-edge,y-sz*.75],[x+sz*.19,y-sz*.75],[x+sz,y+sz*.52],[x+sz*.55,y+sz*.52],[x,y-sz*.33],[x-sz*.54,y+sz*.52],[x-sz,y+sz*.52]],true);
  ctx.strokeStyle="#b7fff4";ctx.fillStyle="#8d79ff49";ctx.lineWidth=2;ctx.fill();ctx.stroke();
  trace([[x-notch,y+sz*.18],[x+notch,y+sz*.18]]);ctx.strokeStyle="#ecddff";ctx.stroke();
  ctx.restore();
}
function placeSlides(phase,yaw){
  for(let i=0;i<slides.length;i++){
    const slide=slides[i];
    const a=i*angleStep+.28;
    const radius=mobile?2.95:4.10;
    const offset=i-phase;
    const shimmer=reduced.matches?0:.18*Math.cos(elapsed*.84+i);
    const p=project(radius*Math.sin(a),i*interval+.14+shimmer,radius*Math.cos(a));
    const front=clamp(1-Math.abs(offset)*1.2,0,1);
    const fade=clamp(1-Math.abs(offset)*.245,0,1);
    const size=(p[3]/(focal/cameraDistance))*(mobile?.73:.75);
    const angle=a-yaw;
    const turn=clamp(Math.atan2(Math.sin(angle),Math.cos(angle))*.51,-1.13,1.13);
    const rz=-.032+.15*Math.sin(offset*.82);
    const transform='translate3d('+p[0].toFixed(1)+'px,'+p[1].toFixed(1)+'px,0) translate(-50%,-50%) perspective(760px) rotateY('+turn.toFixed(3)+'rad) rotateZ('+rz.toFixed(3)+'rad) scale('+clamp(size,.38,1.48).toFixed(3)+')';
    const visible=!(Math.abs(offset)>2.35||p[1]<-H*.35||p[1]>H*1.35);
    const alpha=visible?(fade*(.48+front*.51)).toFixed(3):"0";
    const depth=p[2]<cameraDistance-.18?"5":"2";
    const key=[visible,visible?transform:"",alpha,depth].join("|");
    if(slideMemo[i]===key)continue;
    slideMemo[i]=key;
    slide.style.visibility=visible?"visible":"hidden";
    if(visible){slide.style.transform=transform;slide.style.opacity=alpha;slide.style.zIndex=depth;}

  }
}
function updateLabels(i){
  if(i===selection)return;
  selection=i;
  const p=projects[i];
  current.hidden=!p;
  startButton.hidden=!!p;
  if(p){
    current.style.setProperty("--tint",p.color);
    $("#category").textContent='0'+(i+1)+' / '+p.category;
    $("#active-title").textContent=p.name;
  }
  $("#current-number").textContent='0'+(i+1);
  tabs.forEach((tab,j)=>{if(i===j)tab.setAttribute("aria-current","true");else tab.removeAttribute("aria-current");});
  previous.disabled=i===introPhase;next.disabled=i===n;
  $("#hint").textContent=reduced.matches?'USE THE ARROWS':i===n?'SCROLL FOR INDEX':mobile?'SWIPE OR SCROLL':'SCROLL TO ORBIT';
}
function render(paint=true){
  const phase=progress;
  // Set local variables only on the layers that use them, not on the entire stage.
  const mood=clamp(phase+1,0,palettes.length-1), lo=Math.floor(mood), hi=Math.min(lo+1,palettes.length-1);
  const lightStep=tier?12:32, mix=Math.round((mood-lo)*lightStep)/lightStep;
  const key=lo+"|"+mix;
  if(key!==paintMemo){
    lighting=[blend(palettes[lo][0],palettes[hi][0],mix),blend(palettes[lo][1],palettes[hi][1],mix)];
    const shade=lighting.map(c=>c.map(Math.round).join(" "));
    planet.style.setProperty("--ambient",shade[0]);planet.style.setProperty("--accent",shade[1]);paintMemo=key;
  }
  const alpha=clamp((-phase-.23)/.63,0,1).toFixed(3);
  if(alpha!==introMemo){intro.style.setProperty("--intro-alpha",alpha);introMemo=alpha;}
  const yaw=phase*angleStep+pointerX*.19;
  ux=Math.cos(yaw);uz=Math.sin(yaw);
  cy=phase*interval+pointerY*.36-(1-clamp(phase+1,0,1))*1.22;
  tilt=.079+pointerY*.04;sinTilt=Math.sin(tilt);cosTilt=Math.cos(tilt);
  sceneX=centerX+pointerX*(mobile?8:25);
  sceneY=centerY+pointerY*13;
  updateLabels(clamp(Math.round(phase),introPhase,n));
  placeSlides(phase,yaw);
  const depth=String(Math.round((phase+1)*120)).padStart(3,"0");
  if(depth!==depthMemo){depthLabel.textContent=depth;depthMemo=depth;}
  const position=((phase+1)/stops).toFixed(4);
  if(position!==progressMemo){meter.style.transform="scaleX("+position+")";progressMemo=position;}
  if(paint){drawScene();introEmblem(phase);}
}
function sizeCanvases(){
  const mode=modes[tier];
  pixelRatio=Math.min(devicePixelRatio||1,mode.dpr,Math.sqrt(1800000/(W*H)));
  const cw=Math.round(W*pixelRatio),ch=Math.round(H*pixelRatio);
  field.width=cw;field.height=ch;
  if(ctx)ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
  near.hidden=!mode.near;
  near.width=mode.near?cw:1;near.height=mode.near?ch:1;
  if(nearCtx&&mode.near)nearCtx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
}
function initialQuality(){return mobile||coarse.matches?1:0;}
function setQuality(next){
 const changed=next!==tier;
 tier=next;stage.dataset.quality=qualityNames[tier];stage.dataset.graphics=graphicsMode;
 automaticOption.textContent="Auto: "+["Full","Light","Lite"][tier];
 if(changed&&W&&H&&pixelRatio)sizeCanvases();
}
function setGraphicsMode(){
 graphicsMode=graphics.value;
 try{localStorage.setItem(graphicsKey,graphicsMode);}catch{}
 const budget=initialQuality();
 quality=qualityController(budget);
 setQuality(graphicsMode==="full"?0:graphicsMode==="light"?1:budget);
 lastPaint=-Infinity;last=0;render();sync();
}
graphics.addEventListener("change",setGraphicsMode);
function measure(){
  const width=stage.clientWidth,height=stage.clientHeight;if(!width||!height)return;
  const initial=!W;
  const resized=W!==width||H!==height;
  W=width;H=height;mobile=W<=600;
  if(initial){
    const budget=initialQuality();
    quality=qualityController(budget);
    setQuality(graphicsMode==="full"?0:graphicsMode==="light"?1:budget);
    graphics.hidden=false;
  }
  centerX=W*(mobile?.474:.477);centerY=H*(mobile?.475:.455);
  focal=Math.min(W*(mobile?1.08:.59),H*.96);
  anchorY=window.scrollY+gallery.getBoundingClientRect().top;
  travel=Math.max(1,gallery.offsetHeight-stage.offsetHeight);
  if(!reduced.matches)target=clamp((window.scrollY-anchorY)/travel*stops+introPhase,introPhase,n);
  if(initial||reduced.matches)progress=target;
  if(resized||!pixelRatio)sizeCanvases();
  render();sync();
}
function tick(now){
  loop=0;
  if(!onScreen||document.hidden||reduced.matches||dialog.open)return;
  const frameMs=last?now-last:null,dt=Math.min(50,frameMs??16.67);
  last=now;elapsed+=dt*.001;
  const ease=1-Math.exp(-dt/(tier?80:101));
  progress=lerp(progress,target,ease);
  if(Math.abs(progress-target)<.001)progress=target;
  pointerX=lerp(pointerX,aimX,ease);pointerY=lerp(pointerY,aimY,ease);
  if(Math.abs(pointerX-aimX)<.002)pointerX=aimX;
  if(Math.abs(pointerY-aimY)<.002)pointerY=aimY;
  const cameraMoving=progress!==target;
  const moving=cameraMoving||pointerX!==aimX||pointerY!==aimY;
  const paint=!moving||now-lastPaint>=(tier===2?28:13);
  const start=paint?performance.now():0;
  render(paint);
  const drawMs=paint?performance.now()-start:null;
  if(paint)lastPaint=now;
  if(moving){
    const nextTier=graphicsMode==="auto"?quality.sample(frameMs,drawMs,cameraMoving):tier;
    if(nextTier!==tier){
      setQuality(nextTier);render();lastPaint=now;
      // A canvas resize is a one-off cost, not a sustained missed frame.
      last=0;
    }
    loop=requestAnimationFrame(tick);
  }else quality.settle();
}
function sync(){
 if(!onScreen||document.hidden||reduced.matches||dialog.open){
   if(loop)cancelAnimationFrame(loop);loop=0;quality?.settle();return;
 }
 if(!loop&&(progress!==target||aimX!==pointerX||aimY!==pointerY)){
   last=0;loop=requestAnimationFrame(tick);
 }
}
function go(i){
 const j=clamp(i,introPhase,n);
 target=j;
 if(reduced.matches){progress=j;render();return;}
 window.scrollTo({top:anchorY+travel*((j-introPhase)/stops),behavior:"instant"});
 sync();
}
function adjacent(step){
  go(clamp(Math.round(target),introPhase,n)+step);
}
const art=$("#case-art");
const still=()=>reduced.matches||typeof art.animate!=="function";
function cancelFlights(){
 for(const fx of activeFlights)fx.cancel();
 activeFlights=[];
}
function morphFrom(box,base){
 const sx=clamp(box.width/Math.max(1,base.width),.18,2),sy=clamp(box.height/Math.max(1,base.height),.17,2);
 return 'translate3d('+(box.left-base.left).toFixed(1)+'px,'+(box.top-base.top).toFixed(1)+'px,0) scale('+sx+','+sy+')';
}
function animateCase(el,frames,duration,easing){
 const a=el.animate(frames,{duration,easing,fill:"both"});
 activeFlights.push(a);return a;
}
function showProject(){
 const p=projects[selection];
 if(!p||dialog.open)return;
 const oldBox=slides[selection].getBoundingClientRect();
 cancelFlights();
 $("#detail-image").src=p.image;$("#detail-image").alt=p.alt;
 dialog.style.setProperty("--case-tint",p.color);
 $("#case-count").textContent='ANTESTER / 0'+(selection+1);
 $("#detail-category").textContent=p.category+' / '+p.status;
 $("#dialog-title").textContent=p.name;
 $("#detail-text").textContent=p.description;
 const caseSections=$(".case-sections");
 caseSections.replaceChildren(...[...p.sections.children].map(el=>el.cloneNode(true)));
 $("#case-stack").textContent=p.stack;
 dialog.showModal();sync();
 dialog.scrollTop=0;
 if(!still()){
   const base=art.getBoundingClientRect();
   const ease="cubic-bezier(.18,.73,.22,1)";
   animateCase(art,[{transform:morphFrom(oldBox,base),offset:0},{transform:"translate3d(0,0,0) scale(1.025)",offset:.72},{transform:"none"}],575,ease);
   animateCase($(".case-atmosphere"),[{opacity:0,transform:"scale(1.11)"},{opacity:1,transform:"none"}],560,ease);
   animateCase($(".case-title"),[{opacity:0,transform:"translateY(24px)",offset:0},{opacity:0,offset:.28},{opacity:1,transform:"none"}],590,ease);
   animateCase($(".case-bar"),[{opacity:0},{opacity:1}],510,ease);
 }
}
function closeProject(){
 if(!dialog.open||closing)return;
 if(still()){dialog.close();return;}
 closing=true;
 cancelFlights();
 const ease="cubic-bezier(.42,0,.48,1)", faded=$(".case-title");
 const full=dialog.scrollTop<90;
 const base=art.getBoundingClientRect(), targetBox=slides[selection]?.getBoundingClientRect();
 let exit;
 if(full&&targetBox){
   exit=animateCase(art,[{transform:"none"},{transform:morphFrom(targetBox,base)}],390,ease);
   animateCase(faded,[{opacity:1},{opacity:0}],205,ease);
   animateCase($(".case-atmosphere"),[{opacity:1},{opacity:0}],370,ease);
   animateCase($(".case-bar"),[{opacity:1},{opacity:0}],230,ease);
 }else exit=animateCase($(".case-space"),[{opacity:1},{opacity:0}],220,ease);
 exit.finished.then(()=>dialog.close(),()=>{closing=false;});
}
open.addEventListener("click",showProject);
startButton.addEventListener("click",()=>{go(0);if(reduced.matches){open.focus({preventScroll:true});}else{tabs[0].focus({preventScroll:true});}});
$(".close").addEventListener("click",closeProject);
$("#read-case").addEventListener("click",()=>{
 const section=$("#case-body");
 section.focus({preventScroll:true});
 section.scrollIntoView({behavior:reduced.matches?"instant":"smooth",block:"start"});
});
dialog.addEventListener("cancel",e=>{e.preventDefault();closeProject();});
dialog.addEventListener("close",()=>{
 cancelFlights();closing=false;open.focus({preventScroll:true});sync();
});
previous.addEventListener("click",()=>adjacent(-1));next.addEventListener("click",()=>adjacent(1));
tabs.forEach((tab,j)=>tab.addEventListener("click",()=>go(j)));
stage.addEventListener("keydown",e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest("select"))return;
 if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();adjacent(e.key==="ArrowLeft"?-1:1);}
});
stage.addEventListener("pointerdown",e=>{
 if(e.button!==0||e.target.closest("button,a,select,label"))return;
 startTouch=[e.clientX,e.clientY];
 if(e.pointerType==="mouse")stage.setPointerCapture(e.pointerId);
});
stage.addEventListener("pointerup",e=>{
 if(!startTouch)return;
 const dx=e.clientX-startTouch[0],dy=e.clientY-startTouch[1];
 startTouch=null;
 if(Math.abs(dx)>34&&Math.abs(dx)>Math.abs(dy)*1.4){adjacent(dx<0?1:-1);return;}
 if(selection<introPhase+1)return;
 const box=slides[selection].getBoundingClientRect();
 if(Math.abs(dx)<10&&Math.abs(dy)<10&&e.clientX>box.left&&e.clientX<box.right&&e.clientY>box.top&&e.clientY<box.bottom&&!e.target.closest("button,a,select,label"))showProject();
});
stage.addEventListener("pointercancel",()=>{startTouch=null;});
stage.addEventListener("pointermove",e=>{
 if(e.pointerType==="mouse"&&!reduced.matches&&tier===0&&W&&H){aimX=e.clientX/W-.5;aimY=e.clientY/H-.5;sync();}
});
stage.addEventListener("pointerleave",()=>{aimX=aimY=0;sync();});
window.addEventListener("scroll",()=>{
 if(!reduced.matches){target=clamp((window.scrollY-anchorY)/travel*stops+introPhase,introPhase,n);sync();}
},{passive:true});
document.addEventListener("visibilitychange",sync);
new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;sync();}).observe(stage);
let resizeFrame=0;
function queueMeasure(){
 if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;measure();});
}
new ResizeObserver(queueMeasure).observe(stage);
coarse.addEventListener("change",queueMeasure);
reduced.addEventListener("change",()=>{
 aimX=aimY=pointerX=pointerY=0;
 if(reduced.matches){target=selection>=introPhase?selection:introPhase;elapsed=0;}
 measure();sync();
});
const navLinks=$$(".top nav a");
function nav(){
 const hash=location.hash||"#work";
 for(const a of navLinks){if(a.hash===hash)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current");}
}
window.addEventListener("hashchange",nav);nav();

const copy=$("#copy"), discord=$("#discord"), status=$("#copy-state");let copyTimer;
copy.hidden=false;
copy.addEventListener("click",async()=>{
 try{await navigator.clipboard.writeText(discord.textContent.trim());copy.textContent="Copied";status.textContent="Discord username copied.";}
 catch{
   const range=document.createRange();range.selectNodeContents(discord);const sel=getSelection();
   if(sel){sel.removeAllRanges();sel.addRange(range);}
   copy.textContent="Selected";status.textContent="Discord username selected. Use your copy keyboard shortcut.";
 }
 clearTimeout(copyTimer);copyTimer=setTimeout(()=>{copy.textContent="Copy";status.textContent="";},2400);
});

document.body.classList.add("enhanced");
gallery.classList.add("active");stage.classList.add("running");
measure();sync();
