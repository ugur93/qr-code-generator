{
const $=id=>document.getElementById(id), v=id=>$(id).value.trim();
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,x){try{localStorage.setItem(k,JSON.stringify(x));return true}catch{return false}}};
qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];

/* ---------- Controls ---------- */
const radios=(box,name,list)=>$(box).innerHTML=list.map(([k,l],i)=>`<label><input type="radio" name="${name}" id="${name}-${k}" value="${k}"${i?'':' checked'}><span>${l}</span></label>`).join('');
radios('outlines','outline',[['none','Square'],['circle','Circle'],['heart','Heart'],['flower','Flower'],['star','Star'],['hexagon','Hexagon'],['shield','Shield'],['bubble','Bubble'],['own','Your own'],
  ['butterfly','Butterfly'],['cat','Cat'],['house','House'],['cloud','Cloud'],['tree','Tree'],['gift','Gift'],['diamond','Diamond'],['crown','Crown'],['cup','Cup'],['letter','Letter']]);
radios('frames','frame',[['none','No frame'],['caption','Caption'],['banner','Banner']]);
radios('anims','anim',[['none','No animation'],['shimmer','Shimmer'],['beat','Heartbeat'],['flow','Flowing colours']]);
radios('shapes','shape',[['square','Square'],['round','Rounded'],['dot','Dots']]);
const form=$('form'), radio=n=>form.elements[n].value, type=()=>radio('type'), RADIOS=['outline','frame','shape','anim'];

/* ---------- Language ---------- */
let lang=store.get('qr-lang')||(/^tr/i.test(navigator.language)?'tr':'en');
const t=(s,o={})=>((lang=='tr'&&TR[s])||s).replace(/\{(\w+)\}/g,(m,k)=>k in o?o[k]:m);
const texts=[];
{
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while(w.nextNode()){const n=w.currentNode, s=n.data.trim();if(s&&!n.parentElement.closest('[data-raw],script,textarea'))texts.push([x=>n.data=x,s])}
  for(const a of ['aria-label','placeholder','alt'])document.querySelectorAll(`[${a}]`).forEach(e=>{const s=e.getAttribute(a);if(s)texts.push([x=>e.setAttribute(a,x),s])});
}
function translate(){
  document.documentElement.lang=lang;document.title=t('QR code generator');
  for(const [set,s] of texts)set(t(s));
  $('lang').value=lang;
  if(['Scan me',TR['Scan me']].includes($('caption').value))$('caption').value=t('Scan me');
}

/* ---------- Content ---------- */
const web=s=>!s||/^[a-z][a-z0-9+.-]*:/i.test(s)&&!/^[^/]+:\d+(\/|$)/.test(s)?s:'https://'+s;
const auto=s=>/^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(s)?'https://'+s:s;
const wf=s=>s.replace(/([\\;,:"])/g,'\\$1'), vc=s=>s.replace(/([\\;,])/g,'\\$1');
const stamp=d=>{const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`};
// Text stored in the code, or '' while a required field is empty.
const content={
  any:()=>auto(v('any')),
  wifi:()=>{
    const sec=v('sec'), pw=$('wifipass').value;
    if(!$('ssid').value||sec!='nopass'&&!pw)return '';
    return `WIFI:T:${sec};S:${wf($('ssid').value)};${sec=='nopass'?'':`P:${wf(pw)};`}${$('hid').checked?'H:true;':''};`;
  },
  contact:()=>{
    const f=v('first'), l=v('last'), name=[f,l].filter(Boolean).join(' ')||v('org');
    if(!name)return '';
    const o=['BEGIN:VCARD','VERSION:3.0',`N:${vc(l)};${vc(f)};;;`,`FN:${vc(name)}`];
    for(const [k,x] of [['ORG',vc(v('org'))],['TEL',v('cphone')],['EMAIL',v('cmail')],['URL',web(v('cweb'))]])if(x)o.push(k+':'+x);
    return [...o,'END:VCARD'].join('\r\n');
  },
  email:()=>{
    if(!v('to'))return '';
    const q=[['subject',v('subj')],['body',$('body').value]].filter(x=>x[1]).map(([k,x])=>k+'='+encodeURIComponent(x.replace(/\r?\n/g,'\r\n')));
    return 'mailto:'+v('to')+(q.length?'?'+q.join('&'):'');
  },
  phone:()=>v('tel')&&'tel:'+v('tel').replace(/[^\d+*#,;]/g,''),
  whatsapp:()=>{
    const n=v('wa').replace(/\D/g,'').replace(/^00/,'');
    return n&&`https://wa.me/${n}${v('watext')?'?text='+encodeURIComponent(v('watext')):''}`;
  },
  event:()=>{
    if(!v('evname')||!v('evstart'))return '';
    const a=new Date(v('evstart')), b=v('evend')?new Date(v('evend')):new Date(+a+36e5);
    if(b<=a)throw 'The event must end after it starts.';
    const o=['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','SUMMARY:'+vc(v('evname')),'DTSTART:'+stamp(a),'DTEND:'+stamp(b)];
    if(v('evplace'))o.push('LOCATION:'+vc(v('evplace')));
    return [...o,'END:VEVENT','END:VCALENDAR'].join('\r\n');
  },
  place:()=>v('place')&&'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v('place'))
};
// Every code to make: one, or one per line of the list.
function items(){
  if(type()!='many'){const text=content[type()]();return text?[{text,name:''}]:[]}
  const list=$('many').value.split('\n').map((s,i)=>{
    const m=s.match(/^([^|]*)\|(.+)$/);
    return {line:i+1,name:m?m[1].trim():'',text:auto((m?m[2]:s).trim())};
  }).filter(x=>x.text);
  if(list.length>200)throw 'Use at most 200 lines.';
  return list;
}

/* ---------- Shapes ---------- */
// Outlines are drawn into a 200 x 200 mask. The real code goes into the largest square
// that fits inside, and decorative dots fill the rest of the silhouette.
const FONT='Onest, Arial, sans-serif';
const M=200, paths={
  circle:'M100 0a100 100 0 1 1 0 200a100 100 0 1 1 0-200z',
  heart:'M100 190C60 158 2 120 2 62C2 26 28 8 54 8C76 8 92 20 100 36C108 20 124 8 146 8C172 8 198 26 198 62C198 120 140 158 100 190z',
  flower:'M45 45A55 55 0 1 1 155 45A55 55 0 1 1 155 155A55 55 0 1 1 45 155A55 55 0 1 1 45 45z',
  star:'M100 2L132 62L198 74L152 124L160 192L100 163L40 192L48 124L2 74L68 62z',
  hexagon:'M100 0L187 50V150L100 200L13 150V50z',
  shield:'M100 0C128 16 158 22 190 22V96C190 148 150 182 100 200C50 182 10 148 10 96V22C42 22 72 16 100 0z',
  bubble:'M24 4H176A22 22 0 0 1 198 26V138A22 22 0 0 1 176 160H92L46 198V160H24A22 22 0 0 1 2 138V26A22 22 0 0 1 24 4z',
  butterfly:'M100 66C108 18 168 -2 194 18C206 60 184 98 154 106C188 118 188 162 160 186C130 198 106 164 100 136C94 164 70 198 40 186C12 162 12 118 46 106C16 98 -6 60 6 18C32 -2 92 18 100 66z',
  cat:'M18 4L72 42C90 37 110 37 128 42L182 4C190 40 197 70 197 104C197 160 150 196 100 196C50 196 3 160 3 104C3 70 10 40 18 4z',
  house:'M100 4L198 88H174V196H26V88H2z',
  cloud:'M48 172A46 46 0 0 1 40 82A64 64 0 0 1 162 68A53 53 0 0 1 150 172z',
  tree:'M100 0L150 62H130L174 118H150L198 174H118V200H82V174H2L50 118H26L70 62H50z',
  gift:'M14 60H186V200H14zM100 62C58 64 26 42 42 16C62 -8 98 22 100 62zM100 62C142 64 174 42 158 16C138 -8 102 22 100 62z',
  diamond:'M42 14H158L198 74L100 198L2 74z',
  crown:'M4 52L52 96L100 14L148 96L196 52L180 192H20z',
  cup:'M8 34H150V150A42 42 0 0 1 108 192H50A42 42 0 0 1 8 150zM146 54H158A42 42 0 0 1 158 142H146V120H156A20 20 0 0 0 156 76H146z'
};
// Smallest code for shapes with narrow parts. It covers a little of the shape, but stays easy to scan.
const least={butterfly:92,tree:92,crown:100,letter:84};
let logo=null, own=null; // loaded images
const cache={};
function mask(kind){
  const key=kind=='letter'?'letter '+v('letter'):kind;
  if(cache[key])return cache[key];
  const c=document.createElement('canvas');c.width=c.height=M;
  const x=c.getContext('2d',{willReadFrequently:true});
  let ox=0, oy=0;
  if(kind=='own'){
    const k=M/Math.max(own.naturalWidth,own.naturalHeight), w=own.naturalWidth*k, h=own.naturalHeight*k;
    x.drawImage(own,(M-w)/2,(M-h)/2,w,h);
    ox=Math.ceil((M-w)/2)+1;oy=Math.ceil((M-h)/2)+1;
  }else if(kind=='letter'){
    x.font=`900 100px ${FONT}`;x.textAlign='left';
    const m=x.measureText(v('letter')), w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight, h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent, k=M/Math.max(w,h,1);
    x.save();x.translate((M-w*k)/2,(M-h*k)/2);x.scale(k,k);x.fillText(v('letter'),m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);x.restore();
  }else x.fill(new Path2D(paths[kind]));
  const p=x.getImageData(0,0,M,M).data, on=new Uint8Array(M*M);
  for(let i=0;i<M*M;i++)on[i]=p[i*4+3]>127?1:0;
  // A picture with no transparency: whatever differs from its corner is the shape.
  if(kind=='own'&&[[ox,oy],[M-1-ox,oy],[ox,M-1-oy],[M-1-ox,M-1-oy]].every(([i,j])=>on[j*M+i])){
    const q=(oy*M+ox)*4;
    for(let i=0;i<M*M;i++)on[i]=on[i]&&Math.abs(p[i*4]-p[q])+Math.abs(p[i*4+1]-p[q+1])+Math.abs(p[i*4+2]-p[q+2])>90?1:0;
  }
  // Largest square inside the mask (dynamic programming), the most central one on ties.
  const z=new Uint16Array(M*M);let best=0,bx=0,by=0,far=1e9,x0=M,y0=M,x1=0,y1=0;
  for(let j=0;j<M;j++)for(let i=0;i<M;i++)if(on[j*M+i]){
    x0=Math.min(x0,i);x1=Math.max(x1,i+1);y0=Math.min(y0,j);y1=Math.max(y1,j+1);
    const s=z[j*M+i]=i&&j?1+Math.min(z[j*M+i-1],z[(j-1)*M+i],z[(j-1)*M+i-1]):1;
    const d=Math.abs(i+1-s/2-M/2)+Math.abs(j+1-s/2-M/2);
    if(s>best||s==best&&d<far){best=s;bx=i+1-s;by=j+1-s;far=d}
  }
  if(best&&best<least[kind]){
    // Slide a larger square to where it covers most of the shape.
    const S=least[kind], sum=new Uint32Array((M+1)*(M+1));let top=-1;
    for(let j=0;j<M;j++)for(let i=0;i<M;i++)sum[(j+1)*(M+1)+i+1]=on[j*M+i]+sum[j*(M+1)+i+1]+sum[(j+1)*(M+1)+i]-sum[j*(M+1)+i];
    for(let j=y0;j+S<=y1;j++)for(let i=Math.max(0,Math.min(x0,(x0+x1-S)>>1));i+S<=Math.min(M,Math.max(x1,(x0+x1+S+1)>>1));i++){
      const a=sum[(j+S)*(M+1)+i+S]-sum[j*(M+1)+i+S]-sum[(j+S)*(M+1)+i]+sum[j*(M+1)+i]-(Math.abs(i+S/2-(x0+x1)/2)+Math.abs(j+S/2-(y0+y1)/2))*4;
      if(a>top){top=a;bx=i;by=j}
    }
    best=S;x0=Math.min(x0,bx);x1=Math.max(x1,bx+S);
  }
  // These would be all code and no outline, so the code gives up some room for the edges.
  const cut=Math.round(best*({bubble:.11,house:.1,cup:.12,gift:.1,cloud:.07,diamond:.07}[kind]||0));
  bx+=cut;by+=cut;best-=2*cut;
  return cache[key]={on,best,bx,by,x0,y0,x1,y1};
}

/* ---------- Drawing ---------- */
const pen=document.createElement('canvas').getContext('2d');
const box=(x,y,w,h,r)=>r?`M${x+r} ${y}h${w-2*r}a${r} ${r} 0 0 1 ${r} ${r}v${h-2*r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w-2*r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h-2*r)}a${r} ${r} 0 0 1 ${r} ${-r}z`:`M${x} ${y}h${w}v${h}h${-w}z`;
const rect=(x,y,s,r)=>box(x,y,s,s,r);
// The design in module units. Its even-odd paths serve both the SVG file and the PNG canvas.
function build(text,name=''){
  const q=qrcode(0,logo?'H':$('ec').value);q.addData(text);
  try{q.make()}catch{throw 'long'}
  const n=q.getModuleCount(), sh=radio('shape'), o=radio('outline'), fr=radio('frame'), gap=3;
  const edge=fr=='banner'?Math.max(1,Math.round((n+8)*.035)):0;
  const deco=Array(6).fill(''); // decorative dots, in groups that shimmer in turn
  let d='', side=n+8, mx=4, my=4;
  const dot=(x,y)=>{x+=edge;y+=edge;return sh=='square'?rect(x,y,1,0):sh=='round'?rect(x+.04,y+.04,.92,.3):rect(x,y,1,.5)};
  if(o!='none'){
    const k=mask(o);
    if(k.best<(k.x1-k.x0)*.2||k.best<20)throw 'There is no room for a code inside that shape. Try a wider, more solid one.';
    const u=k.best/(n+2*gap), L=Math.ceil((k.bx-k.x0)/u), T=Math.ceil((k.by-k.y0)/u);
    const R=Math.ceil((k.x1-k.bx)/u), B=Math.ceil((k.y1-k.by)/u);
    side=Math.max(L+R,T+B)+4;
    const cx=Math.floor((side-L-R)/2)+L, cy=Math.floor((side-T-B)/2)+T;
    mx=cx+gap;my=cy+gap;
    for(let j=-T;j<B;j++)for(let i=-L;i<R;i++){
      if(i>=0&&j>=0&&i<n+2*gap&&j<n+2*gap)continue;
      const a=Math.floor(k.bx+(i+.5)*u), b=Math.floor(k.by+(j+.5)*u), z=Math.sin(i*127.1+j*311.7)*43758.5453;
      if(a>=0&&b>=0&&a<M&&b<M&&k.on[b*M+a]&&z-Math.floor(z)<.55)deco[Math.floor((z-Math.floor(z))/.55*6)]+=dot(i+cx,j+cy);
    }
  }
  // A logo clears a square of about a quarter of the width; level H repairs the loss.
  let hole=0;if(logo){hole=Math.max(5,Math.floor(n*.24));if(hole%2==0)hole--}
  const e=(n-hole)/2, inHole=(r,c)=>hole&&r>=e&&r<e+hole&&c>=e&&c<e+hole, corner=(r,c)=>r<7&&(c<7||c>=n-7)||r>=n-7&&c<7;
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c)&&!corner(r,c)&&!inHole(r,c))d+=dot(c+mx,r+my);
  // More rounding than this looks nice but stops strict scanners finding the corners.
  mx+=edge;my+=edge;
  const k={square:0,round:.3,dot:.5}[sh];let eyes='';
  for(const [x,y] of [[mx,my],[mx+n-7,my],[mx,my+n-7]])eyes+=rect(x,y,7,2.2*k)+rect(x+1,y+1,5,1.4*k)+rect(x+2,y+2,3,1.2*k);
  let pic=null;
  if(logo){
    const s=(hole-.6)/Math.max(logo.naturalWidth,logo.naturalHeight), a=logo.naturalWidth*s, b=logo.naturalHeight*s;
    pic={x:mx+n/2-a/2,y:my+n/2-b/2,w:a,h:b};
  }
  const out={w:side+2*edge,h:side+2*edge,mid:edge+side/2,d,deco,eyes,pic,frame:'',cap:null};
  const cap=fr=='none'?'':$('caption').value.replaceAll('{name}',name).trim();
  if(fr=='banner'){
    const band=cap?Math.round(side*.18):0, r=side*.06;
    out.h+=band;out.frame=box(0,0,out.w,out.h,r)+box(edge,edge,side,side,r*.6);
    if(cap)out.cap={y:side+edge+(band+edge)/2,max:side*.115,on:true};
  }else if(cap){const row=Math.round(side*.15);out.cap={y:side+row*.38,max:side*.115};out.h+=row}
  if(cap){
    pen.font=`700 100px ${FONT}`;const m=pen.measureText(cap).width;
    out.cap.size=Math.min(out.cap.max,out.w*.86/m*100);out.cap.width=m*out.cap.size/100;out.cap.text=cap;
  }
  return out;
}
const light=()=>$('clear').checked?'#ffffff':$('bg').value;
const path=(code,k)=>{code.paths??={};return code.paths[k]??=new Path2D(k in code?code[k]:code.deco[k])};
// fx is one moment of an animation: {kind, p}, where p runs from 0 to 1.
function canvas(code,size,solid,fx){
  const low=Math.floor(size/code.w), snug=low*code.w>size*.92, s=snug?low:Math.ceil(size/code.w);
  const pad=snug?size-s*code.w:0, c=document.createElement('canvas');
  c.width=s*code.w+pad;c.height=s*code.h+pad;
  const x=c.getContext('2d');
  if(solid||!$('clear').checked){x.fillStyle=light();x.fillRect(0,0,c.width,c.height)}
  x.translate(Math.floor(pad/2),Math.floor(pad/2));x.scale(s,s);
  let ink=$('fg').value;
  if($('grad').checked){ink=x.createLinearGradient(0,0,code.w,code.h);ink.addColorStop(0,$('fg').value);ink.addColorStop(1,$('fg2').value)}
  if(fx?.kind=='flow'){
    // Two full colour cycles, sliding by exactly one, so the loop has no jump.
    const a=fx.p-1, b=fx.p+1;ink=x.createLinearGradient(a*code.w,a*code.h,b*code.w,b*code.h);
    for(let i=0;i<5;i++)ink.addColorStop(i/4,$(i%2?'fg2':'fg').value);
  }
  x.fillStyle=ink;
  if(code.frame)x.fill(path(code,'frame'),'evenodd');
  x.save();
  if(fx?.kind=='beat'){
    // Two quick beats, then a rest. It only shrinks, so nothing leaves the picture.
    const hit=c=>Math.exp(-(((fx.p-c)/.07)**2)), s=.93+.07*Math.max(hit(.2),.7*hit(.42));
    x.translate(code.mid,code.mid);x.scale(s,s);x.translate(-code.mid,-code.mid);
  }
  x.fill(path(code,'d'),'evenodd');
  code.deco.forEach((q,i)=>{
    if(!q)return;
    if(fx?.kind=='shimmer')x.globalAlpha=.25+.75*(.5+.5*Math.cos(2*Math.PI*(fx.p-i/6)));
    x.fill(path(code,i),'evenodd');x.globalAlpha=1;
  });
  if($('eyeon').checked)x.fillStyle=$('eye').value;
  x.fill(path(code,'eyes'),'evenodd');
  if(code.pic)x.drawImage(logo,code.pic.x,code.pic.y,code.pic.w,code.pic.h);
  x.restore();
  if(code.cap){x.fillStyle=code.cap.on?light():ink;x.font=`700 ${code.cap.size}px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText(code.cap.text,code.w/2,code.cap.y)}
  if(snug)return c;
  const f=document.createElement('canvas');f.width=size;f.height=Math.round(size*code.h/code.w);
  const y=f.getContext('2d');y.imageSmoothingQuality='high';y.drawImage(c,0,0,f.width,f.height);
  return f;
}
const xml=s=>s.replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
function svg(c){
  const ink=$('grad').checked?'url(#g)':$('fg').value, p=(d,f)=>d&&`<path fill="${f}" fill-rule="evenodd" d="${d}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c.w} ${c.h}" width="1024" height="${Math.round(1024*c.h/c.w)}"${radio('shape')=='square'?' shape-rendering="crispEdges"':''}>`
    +($('grad').checked?`<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${c.w}" y2="${c.h}"><stop stop-color="${$('fg').value}"/><stop offset="1" stop-color="${$('fg2').value}"/></linearGradient></defs>`:'')
    +($('clear').checked?'':p(`M0 0h${c.w}v${c.h}H0z`,$('bg').value))+p(c.frame,ink)+p(c.d+c.deco.join(''),ink)+p(c.eyes,$('eyeon').checked?$('eye').value:ink)
    +(c.pic?`<image x="${c.pic.x}" y="${c.pic.y}" width="${c.pic.w}" height="${c.pic.h}" href="${logo.src}"/>`:'')
    +(c.cap?`<text x="${c.w/2}" y="${c.cap.y}" dy=".35em" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${c.cap.size}" textLength="${c.cap.width}" lengthAdjust="spacingAndGlyphs" fill="${c.cap.on?light():ink}">${xml(c.cap.text)}</text>`:'')+'</svg>';
}

/* ---------- Preview and scan check ---------- */
const lum=h=>{const [r,g,b]=[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
function reads(code,text,size,fx){
  const c=canvas(code,size,true,fx), d=c.getContext('2d').getImageData(0,0,c.width,c.height);
  try{return jsQR(d.data,c.width,c.height,{inversionAttempts:'dontInvert'})?.data===text}catch{return false}
}
let code=null, list=[], timer=0;
function scan(){
  if(!code)return;
  const kind=radio('anim');let ok=[900,560,360].filter(s=>reads(code,list[0].text,s)).length;
  // Every moment of an animation must read too.
  if(ok&&kind!='none')ok=Math.min(ok,[.05,.2,.4,.6,.8].filter(p=>reads(code,list[0].text,640,{kind,p})).length-2);
  $('check').textContent=t(ok>1?'Scan check passed.':ok?'Scan check: this reads, but not at every size. Print it large, shorten the content or use the Square style.':'Scan check failed: phones may not read this code. Try darker colours, the Square style or shorter content.');
}
// Date boxes use the browser's own order of day and month, so the date is also written out in words.
function eventNote(){
  const f=new Intl.DateTimeFormat(lang=='tr'?'tr-TR':/^en/i.test(navigator.language)?navigator.language:'en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'});
  const a=new Date(v('evstart')), b=new Date(v('evend')), ok=!isNaN(a);
  $('evnote').hidden=!ok;$('evnote').textContent=!ok?'':b>a?f.formatRange(a,b):f.format(a);
}
const moreText=()=>{const shut=$('outlines').classList.contains('fewer');$('more').textContent=t(shut?'More shapes':'Fewer shapes');$('more').setAttribute('aria-expanded',!shut)};
/* Animation: the length of one loop in seconds, always cut into the same number of frames. */
const FRAMES=20, secs={shimmer:1.6,beat:1.2,flow:2.4}, still=matchMedia('(prefers-reduced-motion:reduce)');
let raf=0;
function play(){
  cancelAnimationFrame(raf);
  const kind=radio('anim'), on=!!code&&kind!='none', cv=$('live');cv.hidden=!on;if(!on)return;
  $('img').hidden=true;let last=-1;
  const step=now=>{
    raf=requestAnimationFrame(step);
    const i=still.matches?0:Math.floor(now/1000/secs[kind]*FRAMES)%FRAMES;if(i==last)return;last=i;
    const f=canvas(code,560,false,{kind,p:i/FRAMES});
    if(cv.width!=f.width||cv.height!=f.height){cv.width=f.width;cv.height=f.height}
    const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);x.drawImage(f,0,0);
  };
  step(performance.now());
}
function draw(){
  eventNote();
  const kind=type();
  document.querySelectorAll('.f[data-t]').forEach(e=>e.hidden=e.dataset.t!=kind);
  $('passbox').hidden=$('sec').value=='nopass';$('ownbox').hidden=radio('outline')!='own';$('nologo').hidden=!logo;$('ec').disabled=!!logo;
  const kinds=radio('anim'), shut=$('outlines').classList.contains('fewer'), extra=[...$('outlines').children].findIndex(x=>x.firstChild.checked)>8;
  if(extra&&shut)$('outlines').classList.remove('fewer');
  moreText();$('letterbox').hidden=radio('outline')!='letter';
  const tip=kinds=='shimmer'&&radio('outline')=='none'?'Shimmer moves the dots around the code. Choose a shape other than Square to see it.':kinds=='flow'?'Flows between your code colour and second colour. Change them under Colours and style.':'';
  $('animnote').textContent=t(tip);$('animnote').hidden=!tip;$('gif').hidden=kinds=='none';
  $('capbox').hidden=radio('frame')=='none';$('fg2box').hidden=!$('grad').checked&&kinds!='flow';$('eyebox').hidden=!$('eyeon').checked;$('bg').disabled=$('clear').checked;
  code=null;list=[];let note='Fill in the details and your code appears here.';
  try{
    list=items();
    if(radio('outline')=='own'&&!own)note='Add a shape picture and your code appears here.';
    else if(radio('outline')=='letter'&&!v('letter'))note='Type a letter or number and your code appears here.';
    else if(list.length)code=build(list[0].text,list[0].name);
  }catch(e){note=e=='long'?'That is too much for one QR code. Shorten it.':String(e)}
  $('empty').textContent=t(note);$('empty').hidden=!!code;$('img').hidden=$('mini').hidden=!code;
  $('card').style.background=code?light():'';$('card').classList.toggle('framed',radio('frame')=='banner');$('card').classList.toggle('clear',!!code&&$('clear').checked);
  if(code)$('img').src=$('mini').firstChild.src=canvas(code,1024).toDataURL();
  const many=kind=='many'&&list.length>1?` (${list.length})`:'';
  play();
  for(const k of ['png','svg','gif']){$(k).disabled=!code;$(k).textContent=t(`Download ${k.toUpperCase()}`)+many}
  $('msg').textContent=!code?'':many?t('Showing the first of {n} codes.',{n:list.length}):kind!='wifi'&&/^https?:/i.test(list[0].text)?t('Opens {x}',{x:list[0].text}):'';
  const inks=[$('fg').value,($('grad').checked||kinds=='flow')&&$('fg2').value,$('eyeon').checked&&$('eye').value].filter(Boolean).map(lum), b=lum(light());
  const w=inks.some(a=>a>b)?'Many scanners need a dark code on a light background. Try swapping the colours.':inks.some(a=>ratio(a,b)<4)?'These colours are too close to scan reliably. Darken the code or lighten the background.':$('clear').checked?'Place the transparent code on a plain, light surface.':'';
  $('warn').textContent=t(w);$('warn').hidden=!w;
  sheetInfo();
  clearTimeout(timer);$('check').textContent=code?t('Checking that it scans…'):'';timer=setTimeout(scan,350);
}

/* ---------- Remembering ---------- */
// Wi-Fi passwords are never stored.
const fields=()=>form.querySelectorAll('input:not([type=radio],[type=file]),textarea,select');
function state(){
  const o={};for(const r of RADIOS)o[r]=radio(r);
  fields().forEach(e=>{if(!['wifipass','savename'].includes(e.id))o[e.id]=e.type=='checkbox'?e.checked:e.value});
  if(logo)o.logo=logo.src;if(own)o.own=own.src;
  return o;
}
const styleOnly=o=>Object.fromEntries(Object.entries(o).filter(([k])=>k!='type'&&!$('what').contains($(k))));
const keep=()=>store.set('qr-generator',state());
const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
// Uploads are redrawn as PNGs of at most 400 px, so they can be remembered and embedded.
async function setPic(k,src){
  let img=null;
  if(typeof src=='string'&&/^(blob:|data:image\/png;)/.test(src)){
    img=await load(src);
    if(src.startsWith('blob:')){
      const w=img.naturalWidth||400, h=img.naturalHeight||400, s=Math.min(1,400/Math.max(w,h)), c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);img=await load(c.toDataURL());
    }
  }
  if(k=='logo')logo=img;else{own=img;delete cache.own}
}
async function restore(o){
  for(const r of RADIOS)if(!(r in o))form.elements[r][0].checked=true; // saved before this choice existed
  for(const [k,x] of Object.entries(o)){
    if(RADIOS.includes(k)){const r=$(k+'-'+x);if(r)r.checked=true;continue}
    const e=$(k);
    if(e&&form.contains(e)&&e.matches('input:not([type=file]),textarea,select')){if(e.type=='checkbox')e.checked=!!x;else e.value=x;if(e.tagName=='SELECT'&&e.selectedIndex<0)e.selectedIndex=0}
  }
  for(const k of ['logo','own'])try{await setPic(k,o[k])}catch{}
  $('logofile').value=$('ownfile').value='';
  draw();
}

/* ---------- Saved designs ---------- */
let gone=null;
const label=()=>type()=='many'?t('Many at once')+` (${list.length})`:v({any:'any',wifi:'ssid',contact:'first',email:'to',phone:'tel',whatsapp:'wa',event:'evname',place:'place'}[type()])||t('Design');
// A Wi-Fi thumbnail shows the style only, because the real code holds the password.
const entry=name=>({name:name.slice(0,60),state:state(),thumb:canvas(type()=='wifi'?build('https://example.com'):code,180).toDataURL()});
function shelf(key){
  const all=store.get(key)||[], ul=$(key=='qr-saved'?'saved':'recent');ul.textContent='';
  all.forEach((d,i)=>{
    const li=document.createElement('li'), im=new Image(), s=document.createElement('span');
    im.src=d.thumb;im.alt='';s.textContent=s.title=d.name;li.append(im,s);
    const b=(txt,fn)=>{const x=document.createElement('button');x.type='button';x.className='small';x.textContent=t(txt);x.setAttribute('aria-label',t(txt)+': '+d.name);x.onclick=fn;li.append(x)};
    b('Open',async()=>{await restore(d.state);keep();say(d.state.type=='wifi'&&d.state.sec!='nopass'&&!$('wifipass').value?'Enter the Wi-Fi password again. It was not saved.':'');$('card').scrollIntoView({block:'center'})});
    b('Use style',async()=>{await restore(styleOnly(d.state));keep();say('')});
    b('Delete',()=>{const l=store.get(key)||[];gone={key,i,d};l.splice(i,1);store.set(key,l);shelf(key);say('Deleted.');$('undo').hidden=false;$('undo').focus()});
    ul.append(li);
  });
  if(key=='qr-recent')$('rech').hidden=!all.length;
}
const say=s=>{$('savemsg').textContent=t(s);$('undo').hidden=true};
$('savebtn').onclick=()=>{
  if(!code)return;
  const ok=store.set('qr-saved',[entry(v('savename')||label()),...store.get('qr-saved')||[]]);
  if(ok){$('savename').value='';shelf('qr-saved')}
  say(ok?'Saved.':'There is no space left to save this. Delete an old design first.');
};
$('undo').onclick=()=>{if(!gone)return;const l=store.get(gone.key)||[];l.splice(gone.i,0,gone.d);store.set(gone.key,l);shelf(gone.key);gone=null;say('')};
$('savename').onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();$('savebtn').click()}};

/* ---------- Downloads ---------- */
const crcs=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?n>>>1^0xedb88320:n>>>1;return n>>>0});
// A plain ZIP without compression: PNG files are already compressed.
function zip(files){
  const parts=[], dir=[];let at=0, size=0;const now=new Date();
  const time=now.getHours()<<11|now.getMinutes()<<5|now.getSeconds()>>1, day=now.getFullYear()-1980<<9|now.getMonth()+1<<5|now.getDate();
  for(const {name,data} of files){
    const id=new TextEncoder().encode(name);let crc=~0;for(const b of data)crc=crcs[(crc^b)&255]^crc>>>8;crc=~crc>>>0;
    const h=new DataView(new ArrayBuffer(30)), c=new DataView(new ArrayBuffer(46));
    h.setUint32(0,0x04034b50,true);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);
    for(const [w,o] of [[h,4],[c,6]]){
      w.setUint16(o,20,true);w.setUint16(o+2,0x800,true);w.setUint16(o+6,time,true);w.setUint16(o+8,day,true);
      w.setUint32(o+10,crc,true);w.setUint32(o+14,data.length,true);w.setUint32(o+18,data.length,true);w.setUint16(o+22,id.length,true);
    }
    c.setUint32(42,at,true);parts.push(h.buffer,id,data);dir.push(c.buffer,id);at+=30+id.length+data.length;size+=46+id.length;
  }
  const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,at,true);
  return new Blob([...parts,...dir,e.buffer],{type:'application/zip'});
}
// A small GIF writer: one shared palette of up to 255 colours, and only the changed pixels per frame.
async function gif(c,progress){
  const kind=radio('anim'), clear=$('clear').checked, frames=[], pause=()=>new Promise(r=>setTimeout(r));let W=0,H=0;
  const bins=new Map();
  for(let i=0;i<FRAMES;i++){
    const f=canvas(c,640,false,{kind,p:i/FRAMES});W=f.width;H=f.height;
    const px=new Uint32Array(f.getContext('2d').getImageData(0,0,W,H).data.buffer);frames.push(px);
    for(let k=0;k<px.length;k++){
      const q=px[k];if(q>>>24<128)continue;
      const r=q&255, g=q>>8&255, b=q>>16&255, id=(r>>3)<<10|(g>>3)<<5|b>>3;let e=bins.get(id);
      if(!e)bins.set(id,e=[0,0,0,0,id]);e[0]+=r;e[1]+=g;e[2]+=b;e[3]++;
    }
    progress((i+1)/FRAMES*.4);await pause();
  }
  // Median cut: keep splitting the group with the widest spread of colour.
  const groups=[[...bins.values()].map(e=>({c:[e[0]/e[3],e[1]/e[3],e[2]/e[3]],n:e[3],id:e[4]}))];
  const spread=g=>{let best=[0,0];for(let a=0;a<3;a++){let lo=255,hi=0;for(const e of g){lo=Math.min(lo,e.c[a]);hi=Math.max(hi,e.c[a])}if(hi-lo>best[0])best=[hi-lo,a]}return best};
  const wide=groups.map(spread);
  while(groups.length<255){
    let k=0;for(let i=1;i<groups.length;i++)if(wide[i][0]>wide[k][0])k=i;
    if(!wide[k]||wide[k][0]<1||groups[k].length<2)break;
    const g=groups[k].sort((a,b)=>a.c[wide[k][1]]-b.c[wide[k][1]]), h=g.splice(g.length>>1);groups.push(h);wide[k]=spread(g);wide.push(spread(h));
  }
  const pal=new Uint8Array(768), map=new Uint8Array(32768), NONE=255;
  groups.forEach((g,i)=>{const n=g.reduce((s,e)=>s+e.n,0)||1;for(let a=0;a<3;a++)pal[i*3+a]=Math.round(g.reduce((s,e)=>s+e.c[a]*e.n,0)/n);for(const e of g)map[e.id]=i});
  const parts=[], put=a=>parts.push(Uint8Array.from(a)), two=n=>[n&255,n>>8], delay=Math.round(secs[kind]*100/FRAMES);
  put([...new TextEncoder().encode('GIF89a'),...two(W),...two(H),0xf7,0,0]);parts.push(pal);
  put([0x21,0xff,11,...new TextEncoder().encode('NETSCAPE2.0'),3,1,0,0,0]);
  const table=new Uint32Array(4096*256);let gen=0;
  for(let i=0;i<FRAMES;i++){
    const px=frames[i], old=!clear&&i?frames[i-1]:null, ix=new Uint8Array(px.length);
    for(let k=0;k<px.length;k++){const q=px[k];ix[k]=q>>>24<128||old&&old[k]==q?NONE:map[(q&255)>>3<<10|(q>>8&255)>>3<<5|(q>>16&255)>>3]}
    put([0x21,0xf9,4,(clear?2:1)<<2|1,...two(delay),NONE,0,0x2c,0,0,0,0,...two(W),...two(H),0,8]);
    // LZW, written in blocks of at most 255 bytes.
    let out=new Uint8Array(1<<16), at=1, block=0, acc=0, bits=0, size=9, next=258;gen++;
    const byte=b=>{if(at+2>out.length){const o=new Uint8Array(out.length*2);o.set(out);out=o}out[at++]=b;if(at-block==256){out[block]=255;block=at++}};
    const code=n=>{acc|=n<<bits;bits+=size;while(bits>7){byte(acc&255);acc>>>=8;bits-=8}};
    code(256);let run=ix[0];
    for(let k=1;k<ix.length;k++){
      const key=run<<8|ix[k], hit=table[key];
      if(hit>>>12==gen){run=hit&4095;continue}
      code(run);
      if(next<4096){table[key]=gen<<12|next;if(next==1<<size)size++;next++}else{code(256);gen++;size=9;next=258}
      run=ix[k];
    }
    code(run);code(257);if(bits)byte(acc&255);
    out[block]=at-block-1;if(at-block>1)out[at++]=0;
    parts.push(out.slice(0,at));progress(.4+(i+1)/FRAMES*.6);await pause();
  }
  put([0x3b]);
  return new Blob(parts,{type:'image/gif'});
}
const file=async(c,ext,progress)=>ext=='gif'?gif(c,progress):ext=='svg'?new Blob([svg(c)],{type:'image/svg+xml'}):new Promise((ok,no)=>canvas(c,+$('size').value).toBlob(b=>b?ok(b):no(),'image/png'));
let saver=null, busy=false;
async function deliver(filename,data){
  if(saver)await saver.save({filename,data});
  else if(!window.claude){const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9999)}
  else{$('msg').textContent=t('Downloads are not available here. Right-click or press and hold the code to save it.');return false}
  return true;
}
async function save(ext){
  if(!code||busy)return;
  if(ext=='gif'&&list.length>20){$('msg').textContent=t('Use at most 20 lines for GIFs.');return}
  // The controls are read while files are made, so they must not change meanwhile.
  busy=form.inert=true;const before=$('msg').textContent, step=i=>x=>$('msg').textContent=t('Making the GIF… {n}%',{n:Math.round((i+x)/jobs.length*100)});const jobs=list, kept=entry(label());let name=`qr-${type()}.${ext}`, data;
  try{
    if(jobs.length==1)data=await file(code,ext,step(0));
    else{
      const files=[], used=new Set();
      for(const [i,j] of jobs.entries()){
        let c;try{c=build(j.text,j.name)}catch(e){$('msg').textContent=e=='long'?t('Line {n} is too long for one QR code. Shorten it.',{n:j.line}):t(String(e));return}
        const base=(j.name||'qr-'+String(i+1).padStart(3,'0')).replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').replace(/^\.+/,'')||'qr';
        let id=base;for(let k=2;used.has(id.toLowerCase());k++)id=`${base}-${k}`;used.add(id.toLowerCase());
        files.push({name:`${id}.${ext}`,data:new Uint8Array(await (await file(c,ext,step(i))).arrayBuffer())});
      }
      data=zip(files);name='qr-codes.zip';
    }
    if(ext=='gif')$('msg').textContent=before;
    if(!await deliver(name,data))return;
    store.set('qr-recent',[kept,...store.get('qr-recent')||[]].slice(0,6));shelf('qr-recent');
  }catch{$('msg').textContent=t('The file was not saved.')}
  finally{busy=form.inert=false}
}
$('png').onclick=()=>save('png');$('svg').onclick=()=>save('svg');$('gif').onclick=()=>save('gif');

/* ---------- Printable sheet ---------- */
// Sizes are in PDF points: 72 to the inch.
function grid(){
  const pt=72/2.54, [W,H]=v('paper')=='A4'?[595.28,841.89]:[612,792], gap=.4*pt, w=v('cm')*pt;
  const h=radio('frame')=='none'?w:w*1.2; // a framed code is never taller than this
  const cols=Math.floor((W-2*pt+gap)/(w+gap)), rows=Math.floor((H-2*pt+gap)/(h+gap)), per=cols*rows;
  const n=Math.min(500,Math.floor(+v('copies'))||0), copies=n>0?n:list.length>1?1:per;
  return {W,H,w,h,gap,cols,per,copies,total:copies*list.length,left:(W-cols*(w+gap)+gap)/2,top:pt};
}
function sheetInfo(){
  $('sheet').disabled=!code;$('copies').placeholder=list.length>1?'1':t('Fill one page');
  if(!code){$('sheetnote').textContent='';return}
  const g=grid(), long=list.reduce((a,b)=>b.text.length>a.text.length?b:a);
  let tiny=false;try{tiny=v('cm')*10/build(long.text,long.name).w<.4}catch{}
  $('sheetnote').textContent=t('{n} on the sheet, {p} page(s).',{n:g.total,p:Math.ceil(g.total/g.per)})+(tiny?' '+t('At this size the dots are very small, so phones may struggle. Choose a bigger size or shorter content.'):'');
}
// A small PDF writer: each code is one JPEG image, reused for all its copies.
function pdf(g,pics){
  const parts=[], at=[], enc=new TextEncoder();let size=0;
  const put=x=>{const b=typeof x=='string'?enc.encode(x):x;parts.push(b);size+=b.length};
  const obj=(id,dict,data)=>{at[id]=size;put(`${id} 0 obj\n${dict}\n`);if(data){put('stream\n');put(data);put('\nendstream\n')}put('endobj\n')};
  const pages=Math.ceil(g.total/g.per), P=3+pics.length, f=x=>x.toFixed(2);
  put('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');
  obj(2,`<</Type/Pages/Count ${pages}/Kids[${Array.from({length:pages},(_,i)=>`${P+2*i} 0 R`).join(' ')}]>>`);
  pics.forEach((p,i)=>obj(3+i,`<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.data.length}>>`,p.data));
  for(let i=0;i<pages;i++){
    let s='0.6 G 0.5 w [3 3] 0 d\n';const used=new Set();
    for(let k=i*g.per;k<Math.min(g.total,(i+1)*g.per);k++){
      const n=Math.floor(k/g.copies), p=pics[n], c=k-i*g.per, h=g.w*p.h/p.w;used.add(n);
      const x=g.left+c%g.cols*(g.w+g.gap), y=g.H-g.top-Math.floor(c/g.cols)*(g.h+g.gap)-g.h;
      if($('cut').checked)s+=`${f(x-g.gap/2)} ${f(y-g.gap/2)} ${f(g.w+g.gap)} ${f(g.h+g.gap)} re S\n`;
      s+=`q ${f(g.w)} 0 0 ${f(h)} ${f(x)} ${f(y+(g.h-h)/2)} cm /I${n} Do Q\n`;
    }
    obj(P+2*i,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${g.W} ${g.H}]/Contents ${P+2*i+1} 0 R/Resources<</XObject<<${[...used].map(n=>`/I${n} ${3+n} 0 R`).join('')}>>>>>>`);
    obj(P+2*i+1,`<</Length ${s.length}>>`,s);
  }
  const start=size;
  put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}
$('sheet').onclick=async()=>{
  if(!code||busy)return;
  busy=true;
  try{
    const g=grid(), px=Math.round(v('cm')/2.54*400), pics=[];
    for(const j of list){
      let c;try{c=build(j.text,j.name)}catch(e){$('sheetnote').textContent=e=='long'?t('Line {n} is too long for one QR code. Shorten it.',{n:j.line}):t(String(e));return}
      const k=canvas(c,px,true), b=await new Promise((ok,no)=>k.toBlob(b=>b?ok(b):no(),'image/jpeg',.95));
      pics.push({w:k.width,h:k.height,data:new Uint8Array(await b.arrayBuffer())});
    }
    await deliver('qr-sheet.pdf',pdf(g,pics));
  }catch{$('sheetnote').textContent=t('The file was not saved.')}
  finally{busy=false}
};

/* ---------- Scanner ---------- */
let stream=null, loop=0, turn=0; // turn: ignores a camera that starts after the dialog moved on
const eye=document.createElement('canvas');
function look(src,w,h,max){
  const s=Math.min(1,max/Math.max(w,h));eye.width=Math.max(1,Math.round(w*s));eye.height=Math.max(1,Math.round(h*s));
  const x=eye.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,eye.width,eye.height);x.drawImage(src,0,0,eye.width,eye.height);
  try{return jsQR(x.getImageData(0,0,eye.width,eye.height).data,eye.width,eye.height)?.data||''}catch{return ''}
}
function stopCamera(){turn++;clearTimeout(loop);stream?.getTracks().forEach(x=>x.stop());stream=null;$('video').srcObject=null;$('video').hidden=true}
function result(text){
  stopCamera();$('found').textContent=text;$('found').hidden=$('acts').hidden=!text;
  // Only web links can be opened; anything else is shown as text.
  let url='';try{const u=new URL(text);if(/^https?:$/.test(u.protocol))url=u.href}catch{}
  $('golink').hidden=!url;if(url)$('golink').href=url;else $('golink').removeAttribute('href');
  if(text)$('scanmsg').textContent=t('This code contains:');
}
async function startCamera(){
  result('');const mine=turn, video=$('video');$('scanfile').value='';$('scanmsg').textContent=t('Starting the camera…');
  try{
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280}}});
    if(mine!=turn){s.getTracks().forEach(x=>x.stop());return}
    stream=s;video.srcObject=s;video.hidden=false;await video.play();
    $('scanmsg').textContent=t('Point your camera at a QR code.');
    const tick=()=>{
      if(mine!=turn)return;
      const text=video.videoWidth?look(video,video.videoWidth,video.videoHeight,800):'';
      if(text)result(text);else loop=setTimeout(tick,120);
    };
    tick();
  }catch{if(mine==turn){stopCamera();$('scanmsg').textContent=t('The camera is not available. Allow it in your browser settings, or choose a photo.')}}
}
$('scan').onclick=()=>{$('scanner').showModal();startCamera()};
$('again').onclick=startCamera;
$('scanclose').onclick=()=>$('scanner').close();
$('scanner').addEventListener('close',stopCamera);
$('scanfile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  result('');const u=URL.createObjectURL(f);let text='';
  try{const i=await load(u);for(const m of [1000,600,1600,400])if(text=look(i,i.naturalWidth||1000,i.naturalHeight||1000,m))break}catch{}
  URL.revokeObjectURL(u);
  if(text)result(text);else $('scanmsg').textContent=t('No QR code found in that picture. Try a sharper, closer photo.');
};
$('copy').onclick=async()=>{let ok=true;try{await navigator.clipboard.writeText($('found').textContent)}catch{ok=false}$('scanmsg').textContent=t(ok?'Copied.':'Copying is not available here.')};
$('reuse').onclick=()=>{$('type').value='any';$('any').value=$('found').textContent;$('scanner').close();draw();keep()};

/* ---------- Dark mode ---------- */
// Follows the device until the person chooses. Inside claude.ai the viewer sets the theme.
const dark=matchMedia('(prefers-color-scheme:dark)'), root=document.documentElement;
const isDark=()=>root.dataset.theme?root.dataset.theme=='dark':dark.matches;
const showTheme=()=>{$('theme').setAttribute('aria-pressed',isDark());document.querySelector('meta[name=theme-color]').content=isDark()?'#3d1a12':'#ff6b4a'};
$('theme').hidden=!!window.claude;
$('theme').onclick=()=>{root.dataset.theme=isDark()?'light':'dark';store.set('qr-theme',root.dataset.theme);showTheme()};
dark.addEventListener('change',showTheme);showTheme();

/* ---------- Start ---------- */
if(/-(US|CA)$/i.test(navigator.language))$('paper').value='Letter';
for(const [id,k] of [['logofile','logo'],['ownfile','own']])$(id).onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  const u=URL.createObjectURL(f);
  try{await setPic(k,u);draw();keep()}catch{$('msg').textContent=t('That picture could not be opened. Try a PNG, JPG or SVG.')}
  URL.revokeObjectURL(u);
};
$('nologo').onclick=()=>{$('logofile').value='';logo=null;draw();keep()};
$('lang').onchange=()=>{lang=$('lang').value;store.set('qr-lang',lang);translate();draw();say('');shelf('qr-saved');shelf('qr-recent');keep()};
// Open one section at a time to keep the page short.
document.querySelectorAll('details').forEach(d=>d.ontoggle=()=>{if(d.open)document.querySelectorAll('details').forEach(x=>{if(x!=d)x.open=false})});
$('more').onclick=()=>{
  const shut=$('outlines').classList.toggle('fewer');
  if(shut&&[...$('outlines').children].findIndex(x=>x.firstChild.checked)>8){$('outline-none').checked=true;draw();keep()}
  moreText();
};
$('mini').onclick=()=>scrollTo({top:0});
// The code stays in view while you scroll, but only if the whole panel fits in the window.
const panel=document.querySelector('.in'), fit=()=>panel.classList.toggle('fits',innerWidth>640&&panel.offsetHeight+60<=innerHeight);
const sized=new ResizeObserver(fit);sized.observe(panel);addEventListener('resize',fit);
const seen=new IntersectionObserver(([e])=>$('mini').style.visibility=e.isIntersecting?'hidden':'');seen.observe($('card'));
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('input',e=>{if(e.target.id!='savename'&&e.target.type!='file'){draw();keep()}});
translate();shelf('qr-saved');shelf('qr-recent');
restore(store.get('qr-generator')||{}).then(()=>{
  const hot=window.claude?.hot;
  hot?.snapshot?.(state);
  hot?.ready?.(d=>{if(d?.type)restore(d)});
});
// Captions are drawn on a canvas, which does not wait for the font by itself.
Promise.all(['Aa','ğşİ'].map(s=>document.fonts.load('700 20px Onest',s))).then(()=>{for(const k in cache)if(k.startsWith('letter'))delete cache[k];draw()},()=>{});
window.claude?.use?.('downloads').then(d=>saver=d,()=>{});
if(!window.claude){
  if('serviceWorker' in navigator&&/^http/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{});
  let ask=null;
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;$('install').hidden=false});
  addEventListener('appinstalled',()=>$('install').hidden=true);
  $('install').onclick=()=>{ask?.prompt();$('install').hidden=true};
  $('ios').hidden=!(/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone);
}
}
