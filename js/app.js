{
const $=i=>document.getElementById(i),MIN=6e4,H12=432e5,DAY=864e5,mod=(a,b)=>((a%b)+b)%b,p2=n=>String(n).padStart(2,'0');
const store={get(k){try{return JSON.parse(localStorage.getItem('ewt.'+k))}catch{return null}},set(k,v){try{localStorage.setItem('ewt.'+k,JSON.stringify(v))}catch{}}};
const fresh=()=>{const t=Date.now(),z=-new Date(t).getTimezoneOffset();return{wall:t+z*6e4,epoch:t,photo0:t,zone:z,camera:'',day:null,source:'none',img:null,w:1000,h:1000,pts:[],amb:false,date:false,ran:false}};
let S=fresh(),V=null,cur={key:null,i:-1,stops:null},phase='idle',target=0,mine=false,pull=0,ac=null,beeps=new Set(),view={x:.5,y:.5},sample=null,db=null,lock=null,job=0,mjob=0,last=null;
const guides=new Map();
const NAMES=['12 mark','3 mark','6 mark','9 mark','centre, where the hands meet','tip of the minute hand','tip of the second hand'],TAG=['12','3','6','9','centre','min','sec'];

// "wall" values are clock-face times held as if they were UTC. dev() is this device's clock; now() is corrected.
const dev=()=>Date.now(),adj=()=>(+$('adj').value||0)*1000,now=()=>dev()+adj();
const wallOf=t=>t-new Date(t).getTimezoneOffset()*MIN;
const watchAt=d=>S.wall+(d-S.epoch);
const near=x=>mod(x+H12/2,H12)-H12/2,near60=x=>mod(x+3e4,MIN)-3e4;
const diffAt=d=>near(watchAt(d)-wallOf(d+adj()));
const hms=w=>{const d=new Date(w);return p2(d.getUTCHours())+':'+p2(d.getUTCMinutes())+':'+p2(d.getUTCSeconds())};
const hm=w=>hms(w).slice(0,5);
const shownAt=d=>hms(wallOf(d+adj())+diffAt(d));
const say12=w=>{const d=new Date(w);return (d.getUTCHours()%12||12)+':'+p2(d.getUTCMinutes())};
const span=ms=>{let s=Math.round(Math.abs(ms)/1000);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);s%=60;return[h&&h+' h',m&&m+' min',(s||!(h||m))&&s+' s'].filter(Boolean).join(' ')};
const list=(id,a)=>$(id).replaceChildren(...a.map(t=>{const l=document.createElement('li');l.textContent=t;return l}));

/* dial */
const ticks=Array.from({length:60},(_,i)=>i%5?`<path d="M0-80V-76" stroke="#33363a" stroke-width=".8" transform="rotate(${i*6})"/>`:i==15?'':`<rect x="-3" y="-80" width="6" height="${i?14:18}" fill="#fff" stroke="#17181a" stroke-width="1.6" transform="rotate(${i*6})"/>`).join('');
const sub=(x,y)=>`<g transform="translate(${x} ${y})"><circle r="19" fill="#c9ccd0" stroke="#44474c" stroke-width=".8"/>${[0,90,180,270].map(a=>`<path d="M0-18V-14" stroke="#17181a" stroke-width="1.4" transform="rotate(${a})"/>`).join('')}<path d="M0 4V-13" stroke="#17181a" stroke-width="1.8"/><circle r="2.2"/></g>`;
$('dial').innerHTML=`<defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f1f2f4"/><stop offset="1" stop-color="#a9adb3"/></linearGradient></defs>
<rect x="97" y="-7" width="12" height="14" rx="2" fill="url(#m)"/><circle r="101" fill="url(#m)"/><circle r="98" fill="#1b1d20"/><circle r="85" fill="#eef0f1"/><circle r="80" fill="url(#m)"/>
${[10,20,30,40,50,60].map(n=>{const a=n*Math.PI/30;return`<text x="${91.5*Math.sin(a)}" y="${-91.5*Math.cos(a)+3}" fill="#e8eaec" font-size="8" text-anchor="middle">${n}</text>`}).join('')}
${ticks}<g id="chrono">${sub(0,-36)}${sub(-36,0)}${sub(0,36)}</g><g id="window"><rect id="dw" y="-8" height="16" fill="#fff" stroke="#44474c"/><text id="dd" y="4.5" font-size="12" fill="#17181a" text-anchor="end" x="68"></text></g>
<g id="ghost" opacity=".35"><path id="gh" d="M-3 8V-42L0-48 3-42V8Z"/><path id="gm" d="M-2.5 8V-68L0-74 2.5-68V8Z"/></g>
<g id="live" stroke="#17181a" stroke-width="1.5" fill="#fff"><path id="hh" d="M-4 9V-42L0-49 4-42V9Z"/><path id="mh" d="M-3 9V-68L0-75 3-68V9Z"/></g><path id="sh" d="M0 20V-76" stroke="#d63a0c" stroke-width="1.6"/><circle r="4" fill="#17181a"/>`;
const rot=(id,a)=>$(id).setAttribute('transform',`rotate(${a})`);
function face(){$('chrono').style.display=V?.chrono?'':'none';$('window').style.display=V&&V.calendar!='none'?'':'none';const wide=V?.calendar=='day-date';$('dw').setAttribute('x',wide?22:52);$('dw').setAttribute('width',wide?49:19)}
function hands(w,sec,g){const m=mod(w,H12)/MIN;rot('hh',m/2);rot('mh',m*6);rot('sh',sec*6);$('ghost').style.display=g==null?'none':'';if(g!=null){const q=mod(g,H12)/MIN;rot('gh',q/2);rot('gm',q*6)}for(const e of['hh','mh'])$(e).setAttribute('fill',g==null?'#fff':'#ff7a50')}

/* photo points: map the four marks to a true circle, then measure hand angles from the centre */
function solve(A){const n=A.length;for(let i=0;i<n;i++){let p=i;for(let r=i;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];if(Math.abs(A[i][i])<1e-9)return null;for(let r=0;r<n;r++)if(r!=i){const f=A[r][i]/A[i][i];for(let c=i;c<=n;c++)A[r][c]-=f*A[i][c]}}return A.map((r,i)=>r[n]/r[i])}
function measure(pts,ar){const T=[[0,1],[1,0],[0,-1],[-1,0]],A=[],P=pts.map(([x,y])=>[x*ar,y]);
T.forEach(([u,v],i)=>{const[x,y]=P[i];A.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v])});
const h=solve(A);if(!h)return null;const f=([x,y])=>{const w=h[6]*x+h[7]*y+1;return[(h[0]*x+h[1]*y+h[2])/w,(h[3]*x+h[4]*y+h[5])/w]};
const c=f(P[4]),ang=i=>{const q=f(P[i]);return mod(Math.atan2(q[0]-c[0],q[1]-c[1])*30/Math.PI,60)};
const s=Math.round(ang(6))%60,e=ang(5)-s/60,m=Math.round(e);return{m:mod(m,60),s,amb:Math.abs(e-m)>.3}}
function fromPoints(){if(S.pts.length<7)return;const r=measure(S.pts,S.w/S.h);if(!r||Number.isNaN(r.m)){$('pmsg').textContent="Those points don't form a dial. Place them again.";return}
const day=photoWall();let best=0,bd=1/0;for(let h=0;h<24;h++){const w=Math.floor(day/DAY)*DAY+h*36e5+r.m*MIN+r.s*1000,d=Math.abs(near(w-day))+(Math.abs(w-day)>H12/2?1:0);if(d<bd){bd=d;best=w}}
S.wall=best;S.epoch=S.photo0;S.amb=r.amb;S.source='photo';readChanged()}
const photoWall=()=>S.photo0+S.zone*MIN;
function drawPic(){$('picbox').hidden=!S.img;$('photoonly').hidden=!S.img;if(!S.img)return;const z=+$('zoom').value,sz=Math.max(S.w,S.h)/z;view.vx=view.x*S.w-sz/2;view.vy=view.y*S.h-sz/2;view.sz=sz;const v=$('pic');v.setAttribute('viewBox',`${view.vx} ${view.vy} ${sz} ${sz}`);
const u=sz/Math.max(v.clientWidth,200),P=S.pts.map(p=>[p[0]*S.w,p[1]*S.h]);
v.innerHTML=`<image width="${S.w}" height="${S.h}"/>`+(P[5]?`<path d="M${P[4]}L${P[5]}" stroke="#fff" stroke-width="${2*u}"/>`:'')+(P[6]?`<path d="M${P[4]}L${P[6]}" stroke="#ff7a50" stroke-width="${2*u}"/>`:'')+
P.map(([x,y],i)=>`<g transform="translate(${x} ${y}) scale(${u})" tabindex="0" role="button" aria-label="${NAMES[i]}. Move with the arrow keys." data-i="${i}"><circle r="22" fill="transparent"/><circle r="9" fill="none" stroke="#101113" stroke-width="5"/><circle r="9" fill="none" stroke="#ff7a50" stroke-width="2.5"/><circle r="1.5" fill="#ff7a50"/><text x="13" y="-10" font-size="14" font-weight="600" fill="#fff" stroke="#101113" stroke-width="4" paint-order="stroke">${TAG[i]}</text></g>`).join('');
v.firstChild.setAttribute('href',S.img);
$('guide').textContent=S.pts.length<7?`Point ${S.pts.length+1} of 7: tap the ${NAMES[S.pts.length]}. Zoom in first, and drag the photo to move it.`:'The lines should lie along the minute and second hands. Zoom in and drag any point that is off.'}
{let g=null;const v=$('pic'),at=e=>{const r=v.getBoundingClientRect();return[(view.vx+(e.clientX-r.left)/r.width*view.sz)/S.w,(view.vy+(e.clientY-r.top)/r.height*view.sz)/S.h]};
v.addEventListener('pointerdown',e=>{const n=e.target.closest('[data-i]'),i=n&&S.pts.length==7?+n.dataset.i:-1;g={i,x:e.clientX,y:e.clientY,vx:view.x,vy:view.y,p:at(e),o:i>=0?S.pts[i]:null,moved:false};v.setPointerCapture(e.pointerId)});
v.addEventListener('pointermove',e=>{if(!g)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.hypot(dx,dy)>5)g.moved=true;if(!g.moved)return;const k=view.sz/v.clientWidth;
if(g.i>=0){S.pts[g.i]=[g.o[0]+dx*k/S.w,g.o[1]+dy*k/S.h]}else{view.x=Math.min(1,Math.max(0,g.vx-dx*k/S.w));view.y=Math.min(1,Math.max(0,g.vy-dy*k/S.h))}drawPic()});
v.addEventListener('pointerup',()=>{if(!g)return;const q=g;g=null;if(q.i>=0&&q.moved)fromPoints();else if(!q.moved&&S.pts.length<7){S.pts.push(q.p);drawPic();fromPoints()}});
v.addEventListener('pointercancel',()=>g=null);
v.addEventListener('keydown',e=>{const n=e.target.closest('[data-i]'),d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!n||!d)return;e.preventDefault();const i=n.dataset.i,k=view.sz/v.clientWidth;S.pts[i]=[S.pts[i][0]+d[0]*k/S.w,S.pts[i][1]+d[1]*k/S.h];drawPic();v.querySelector(`[data-i="${i}"]`).focus();fromPoints()})}
$('zoom').oninput=drawPic;$('redo').onclick=()=>{S.pts=[];drawPic()};

/* photo file */
function exif(buf){const b=new Uint8Array(buf),d=new DataView(buf);for(let i=0;i<b.length-14;i++){if(b[i]!=69||b[i+1]!=120||b[i+2]!=105||b[i+3]!=102||b[i+4]||b[i+5])continue;
const t=i+6,le=b[t]==73;if(!(le&&b[t+1]==73)&&!(b[t]==77&&b[t+1]==77))continue;
try{const o={},u2=x=>d.getUint16(x,le),u4=x=>d.getUint32(x,le),ifd=at=>{const n=u2(at);for(let k=0;k<n;k++){const e=at+2+k*12,g=u2(e),ty=u2(e+2),c=u4(e+4);if(ty==2){let s='';const q=c>4?t+u4(e+8):e+8;for(let j=0;j<c&&b[q+j];j++)s+=String.fromCharCode(b[q+j]);o[g]=s.trim()}else if(g==0x8769)ifd(t+u4(e+8))}};
ifd(t+u4(t+4));return o}catch{}}return{}}
$('photo').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const my=++job;$('pmsg').textContent='Reading the photo…';
try{const x=exif(await f.arrayBuffer()),url=URL.createObjectURL(f),im=new Image();im.src=url;await im.decode();if(my!=job)return;
const k=Math.min(1,1800/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);
const m=/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(x[0x9003]||x[0x0132]||'');let ep,zone;
if(m&&+m[1]){const w=Date.UTC(m[1],m[2]-1,m[3],m[4],m[5],m[6])+Math.round(+('0.'+(x[0x9291]||'0').replace(/\D/g,''))*1000||0),z=/^([+-])(\d\d):(\d\d)/.exec(x[0x9011]||x[0x9010]||'');
zone=z?(z[1]=='-'?-1:1)*(z[2]*60+ +z[3]):-new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]).getTimezoneOffset();ep=w-zone*MIN;$('pmsg').textContent=''}
else{ep=f.lastModified;zone=-new Date(ep).getTimezoneOffset();$('pmsg').textContent="This photo doesn't record when it was taken. We used the file's date, which may be wrong. Correct it below, or use the original photo from your camera."}
Object.assign(S,{img:c.toDataURL('image/jpeg',.86),w:c.width,h:c.height,pts:[],epoch:ep,photo0:ep,zone,camera:[x[0x010F],x[0x0110]].filter(Boolean).join(' '),wall:ep+zone*MIN,source:'none',amb:false,day:null,date:false});
view.x=view.y=.5;$('zoom').value=1;reset();drawPic();readChanged()}catch(err){if(my==job)$('pmsg').textContent="This browser can't open that photo. Try a JPEG."}};

function readChanged(){const w=new Date(S.wall);$('rh').value=w.getUTCHours();$('rm').value=w.getUTCMinutes();$('rs').value=w.getUTCSeconds();$('rd').value=S.day??'';
$('taken').value=new Date(photoWall()).toISOString().slice(0,19);showRead()}
function showRead(){const d=near(S.wall-(S.epoch+S.zone*MIN)),src=S.source;
$('diff').textContent={none:'Not read yet',tap:'Second hand known',set:'Set. Add a new photo to check'}[src]||(Math.abs(d)<1500?'Within about a second':span(d)+(d>0?' fast':' slow'));
$('facts').textContent=(['photo','typed','claude'].includes(src)?`The watch showed ${say12(S.wall)}:${hms(S.wall).slice(6)}. `:'')+(S.img?`The photo was taken at ${hms(photoWall())} on ${new Date(photoWall()).toLocaleDateString('en-ZA',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}${S.camera?' with a '+S.camera:''}.`:src=='none'?"Add a photo of your watch to see how fast or slow it is. You don't need one to set the time. Choose your manual at the top, then press the button there when your second hand reaches 12.":'');
$('amb').textContent=S.amb?`The minute hand isn't quite lined up with the second hand, so this could also be a minute later, at ${say12(S.wall+MIN)}. That doesn't affect the setting steps, which only need the second hand.`:'';dateText();render()}
$('tap').onclick=()=>{const d=dev();S.wall=Math.round(wallOf(d+adj())/MIN)*MIN;S.epoch=d;S.source='tap';S.amb=false;reset();showRead()};
for(const i of['rh','rm','rs'])$(i).onchange=()=>{const d=new Date(photoWall());S.wall=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),mod(+$('rh').value||0,24),mod(+$('rm').value||0,60),mod(+$('rs').value||0,60));S.epoch=S.photo0;S.source='typed';S.amb=false;reset();showRead()};
$('rd').onchange=()=>{const n=+$('rd').value;S.day=n>=1&&n<=31?n:null;dateText()};
$('taken').onchange=()=>{const t=Date.parse($('taken').value+'Z');if(Number.isNaN(t))return;S.photo0=S.epoch=t-S.zone*MIN;if(S.pts.length==7)fromPoints();else showRead()};
$('adj').oninput=()=>{render();dateText()};

/* manuals: the checked library first, then this browser, then guides other people's uploads produced, then Claude */
const label=g=>g.name+(g.source=='library'?'':' (read by Claude)');
function add(raw,trusted){const g=Guide.normalise(raw);if(!g||!/^[tf][0-9a-f]{32}$/.test(g.key)||raw.v&&raw.v!=Guide.VERSION)return null;if(!trusted)g.source='claude';const old=guides.get(g.key);if(old?.source=='library'&&!trusted)return old;guides.set(g.key,g);return g}
function fillPicker(){const o=(v,t)=>{const e=document.createElement('option');e.value=v;e.textContent=t;return e};
$('manual').replaceChildren(o('',guides.size?'Choose a manual we know':'Loading manuals…'),...[...guides.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(g=>o(g.key,label(g))));$('manual').value=guides.has(cur.key)?cur.key:''}
function choose(key,i,stops=null){const g=guides.get(key);cur={key:g?key:null,i:g?(i??Guide.guess(g,'')):-1,stops};V=g?.variants[cur.i]||null;if(g)store.set('cur',cur);fillPicker();
$('varbox').hidden=!g||g.variants.length<2;if(g)$('variant').replaceChildren(...[['-1','Choose yours'],...g.variants.map((v,k)=>[k,v.names.join(', ')||'Version '+(k+1)])].map(([v,t])=>{const e=document.createElement('option');e.value=v;e.textContent=t;return e}));$('variant').value=cur.i;
S.date=S.ran=false;face();reset();showManual()}
$('manual').onchange=()=>{$('mmsg').textContent='';mjob++;last=null;choose($('manual').value)};$('variant').onchange=()=>choose(cur.key,+$('variant').value);
const stops=()=>V?(V.stops=='unstated'?cur.stops:V.stops):null;
for(const a of['yes','no'])$('stop'+a).onclick=()=>choose(cur.key,cur.i,a);
$('setdate').onchange=()=>{S.date=$('setdate').checked;mine=false;target=auto();render()};$('ran').onchange=()=>{S.ran=$('ran').checked;mine=false;target=auto();render()};
function showManual(){const g=guides.get(cur.key);$('msec').hidden=!V;$('again2').hidden=!(last&&last.key==cur.key&&g?.source=='claude'&&sample);if(V){
$('mname').textContent=g.name+(V.names.length?'. For '+V.names.join(', '):'')+'.';
$('msrc').textContent=g.source=='library'?'These steps were compared with the manual by hand.':`Claude read these steps from the manual${g.read?' on '+g.read:''}. Nobody has checked them, so compare them with yours before you pull the crown.`;
list('before',V.before.length?V.before:['Nothing to do first.']);list('steps',Guide.timeSteps(V,stops()));$('battery').textContent=Guide.batteryText(V);
const D={stops:'whether the second hand stops',approach:'which way to turn the hands',avoid:'when not to change the date',battery:'the battery type'};
list('care',[...V.care,...V.doubts.filter(k=>D[k]).map(k=>`We couldn't match the manual's words on ${D[k]}. Check that part yourself.`)]);
const about={stops:'On the second hand',approach:'On turning the hands',avoid:'On when not to change the date',battery:'On the battery'};$('proof').replaceChildren(...Object.entries(V.proof).map(([k,p])=>{const q=document.createElement('blockquote'),c=document.createElement('cite');q.textContent='“'+p.text+'”';c.textContent=about[k]+(p.page?', PDF page '+p.page:'');q.append(c);return q}));$('proofbox').hidden=!Object.keys(V.proof).length;
$('acc').textContent=V.accuracy?`The manual gives the watch's accuracy as ${V.accuracy}, so it will drift again.`:'All watches drift, so check it again now and then.'}dateText();render()}
let pdfjs=null;const lib=()=>pdfjs??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=()=>{self.pdfjsLib.GlobalWorkerOptions.workerSrc=s.src.replace('pdf.min','pdf.worker.min');ok(self.pdfjsLib)};s.onerror=()=>{pdfjs=null;no(new Error('lib'))};document.head.append(s)});
const why=e=>e?.code=='rate_limited'?'Claude is busy or you have reached a limit. Try again later.':e?.code=='not_granted'?'This page needs your permission to ask Claude.':"Claude couldn't read it. Try again.";
const msay=t=>$('mmsg').textContent=t,timed=(p,ms)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('slow')),ms))]);
function open_(g,hint,note){const i=Guide.guess(g,hint);choose(g.key,i);msay(note+(g.variants.length<2?'':i<0?' It covers several movements that are set differently. Choose yours.':` We chose ${g.variants[i].names.join(', ')} from the file name. Check that it's right.`))}
$('pdf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const my=++mjob;
try{msay('Opening the PDF…');const L=await lib(),bytes=await f.arrayBuffer(),doc=await L.getDocument({data:bytes.slice(0)}).promise,n=Math.min(doc.numPages,150);let text='';
for(let i=1;i<=n;i++){if(my!=mjob)return;msay(`Reading page ${i} of ${n}…`);text+=Guide.pageText(i,(await(await doc.getPage(i)).getTextContent()).items)}
const key=await Guide.keyOf(text,bytes);last={key,text,doc,n,name:f.name,scan:key[0]=='f'};await ready;
let g=guides.get(key);if(!g&&db)try{const s=await timed(db.doc('manuals/'+key).get(),6000);if(s.exists)g=add({...s.data(),key})}catch{}
if(my!=mjob)return;if(g)return open_(g,f.name,'We already know this manual, so there was nothing to read again.');
await learn(my)}catch(err){if(my==mjob)msay(failed(err))}};
const failed=e=>e?.message=='lib'?"The PDF reader didn't load. Check your connection.":e?.name=='PasswordException'?'This PDF needs a password.':e?.name=='InvalidPDFException'?"That file isn't a readable PDF.":why(e);
async function learn(my){const{key,doc,n,name,scan}=last;let text=last.text;
if(!sample)return msay("We don't have this manual yet. New manuals can only be read when this page is open in Claude.");
const pics=[];if(scan){if(!(await sample.limits()).images)return msay("This PDF is a scan, and Claude can't look at pictures here. Use a PDF with text in it.");
if(n>8)return msay('This PDF is a scan of '+n+' pages. Save only the pages about setting the time, 8 at most, and add those.');
for(let i=1;i<=n;i++){const pg=await doc.getPage(i),vp=pg.getViewport({scale:1.8}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;pics.push(await new Promise(r=>c.toBlob(r,'image/jpeg',.8)))}}
if(text.length>120000){const parts=text.split(/(?=\n\[page \d+\]\n)/),hit=parts.filter((p,i)=>i<2||/crown|second hand|accuracy|set(ting)? the (time|date|day)/i.test(p));text=(hit.length>4?hit:parts).join('').slice(0,120000)}
if(my!=mjob)return;msay('This manual is new to us. Claude is working out how the watch is set…');
const j=await sample.json(`${Guide.PROMPT}\n\nFile name: ${JSON.stringify(name)}\n<manual>${scan?'See the page pictures, in order.':text}</manual>`,{modelTier:'complex',...(scan?{images:pics}:{})});
if(my!=mjob)return;if(j?.notWatch)return msay("That doesn't look like a watch manual, so nothing was saved.");
let g=Guide.normalise({...j,key,source:'claude',read:new Date(dev()-new Date().getTimezoneOffset()*MIN).toISOString().slice(0,10)});if(!g)throw 0;
if(!scan)g=Guide.verify(g,last.text);else for(const v of g.variants){v.doubts=Object.keys(v.proof);v.proof={}}
guides.set(key,g);const mineG=store.get('guides')||{};mineG[key]=g;for(const k of Object.keys(mineG).slice(0,-30))delete mineG[k];store.set('guides',mineG);open_(g,name,'Claude has read this manual.');
if(db)try{await db.doc('manuals/'+key).set(g)}catch{}}
$('again2').onclick=async()=>{const my=++mjob;$('again2').disabled=true;try{await learn(my)}catch(e){if(my==mjob)msay(why(e))}finally{$('again2').disabled=false}};
$('ask').onclick=async()=>{if(!S.img)return;const my=++job;$('ask').disabled=true;$('pmsg').textContent='Claude is looking at the hands…';
try{if(!(await sample.limits()).images)throw 0;const bl=await(await fetch(S.img)).blob();
const j=await sample.json('Read the time on this analogue watch. The running second hand is normally the long thin centre hand; small dials are usually a stopwatch. The watch may be tilted, so judge angles from its own 12 mark. Reply with JSON only: {"hour":0-12,"minute":0-59,"second":0-59 or null,"day":1-31 or null}. "day" is the number in the date window.',{images:[bl],modelTier:'complex'});
if(my!=job)return;const ok=(x,n)=>Number.isInteger(x)&&x>=0&&x<=n;if(!ok(j.hour,23)||!ok(j.minute,59))throw 0;
S.day=ok(j.day,31)&&j.day?j.day:S.day;const t=new Date(photoWall()),w=Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate(),j.hour,j.minute,ok(j.second,59)?j.second:0);S.wall=photoWall()+near(w-photoWall());S.epoch=S.photo0;S.source='claude';S.amb=false;reset();readChanged();
$('pmsg').textContent=(ok(j.second,59)?'':"Claude couldn't see the second hand. Enter it below. ")+"Check this against the photo. Placing the points is more exact than Claude's reading."}catch(e){if(my==job)$('pmsg').textContent=e?why(e):"Claude couldn't read the hands. Place the points instead."}finally{$('ask').disabled=false}};

/* day window */
const dayName=(w,l='long')=>new Date(w).toLocaleDateString('en-ZA',{weekday:l,timeZone:'UTC'});
function dateText(){const w=wallOf(now()),D=new Date(w),today=D.getUTCDate(),h=D.getUTCHours();$('dsec').hidden=!V||V.calendar=='none';
const bad=!!V&&Guide.avoidNow(V,h),a=V?.avoid;$('nodate').hidden=!bad;$('setdatebox').hidden=!V||V.calendar=='none'||V.dateHow!='previous-day'||bad;if(bad&&S.date&&phase=='idle')S.date=false;$('setdate').checked=S.date;
if(bad){const t=`Don't set the ${V.calendar=='day-date'?'day or date':'date'} now. It's ${hm(w)}, and the manual says to leave it alone from ${p2(a[0])}:00 to ${p2(a[1])}:00. You can still set the time.`;if($('nodate').textContent!==t)$('nodate').textContent=t}
let sh=null;if(S.day)sh=mod(S.day-1+Math.floor(w/DAY)-Math.floor(photoWall()/DAY),31)+1;$('dd').textContent=(V?.calendar=='day-date'?dayName(w,'short').toUpperCase().slice(0,3)+' ':'')+(sh??today);if(!V||V.calendar=='none')return;
$('dnow').textContent=!sh?'Today is '+(V.calendar=='day-date'?dayName(w)+' ':'the ')+today:sh==today?'The date is correct':`${sh} should be ${today}`;
$('dtext').textContent=!V.datePos?"The manual doesn't say how to set the date.":sh==today&&V.calendar=='date'?'':bad?`Wait until after ${p2(a[1])}:00. Changing it earlier can stop the date moving on properly at midnight. Then:`:'To set it:';
const later=bad&&a[0]>a[1]&&h>=a[0]?DAY:0,W=w+later,Y=W-DAY;list('dsteps',V.datePos&&!(sh==today&&V.calendar=='date')?Guide.dateSteps(V,{today:new Date(W).getUTCDate(),todayName:dayName(W),yesterday:new Date(Y).getUTCDate(),yesterdayName:dayName(Y)}):[]);
$('dnoon').textContent=V.dateHow=='direct'?'If the date changes at noon instead of midnight, your watch is 12 hours out. Turn the hands on 12 hours.':''}

/* setting */
// Three ways to time it. "hack": the second hand stops, so we choose when it restarts. "run": it never stops, so we push
// the crown in as it passes 12. "still": the watch has run down, so we start it at the right moment.
const mode=()=>S.ran&&stops()=='no'?'still':stops()=='yes'?'hack':'run';
const nextPull=lead=>{const d=dev()+lead;return d+mod(-watchAt(d),MIN)};
const room=()=>S.date?27e4:15e4;
const auto=()=>Math.ceil(((mode()=='hack'?nextPull(15000):dev())+adj()+room())/MIN)*MIN;
const drift=()=>near60(watchAt(target-adj())); // how far the running second hand is ahead of true time
const pushAt=()=>mode()=='run'?target-drift():target+mod(+$('stop').value||0,60)*1000;
function reset(){phase='idle';mine=false;target=auto();beeps.clear();$('stop').value=0;render();lock?.release?.().catch(()=>{});lock=null}
function chips(){const a=auto(),v=[0,1,2,3,5].map(i=>a+i*MIN),k=v.join()+target;if($('chips').dataset.k==k)return;$('chips').dataset.k=k;const f=document.activeElement?.closest?.('#chips')&&document.activeElement.dataset.t;
$('chips').replaceChildren(...v.map(t=>{const b=document.createElement('button');b.textContent=hm(wallOf(t));b.dataset.t=t;b.setAttribute('aria-pressed',t==target);b.onclick=()=>{target=t;mine=true;$('warn').textContent='';render()};return b}));if(f)$('chips').querySelector(`[data-t="${f}"]`)?.focus()}
$('other').onchange=()=>{const m=/^(\d\d):(\d\d)/.exec($('other').value);if(!m)return;const d=new Date(now());d.setHours(+m[1],+m[2],0,0);if(+d<now()-DAY/2)d.setDate(d.getDate()+1);
if(+d<auto()-MIN){$('warn').textContent=`That's too soon to set the hands. Choose ${hm(wallOf(auto()))} or later.`;return}if(+d>now()+30*MIN){$('warn').textContent='Choose a time in the next 30 minutes.';return}
$('warn').textContent='';target=+d;mine=true;render()};
$('start').onclick=async()=>{if(phase=='done'){reset();return}try{ac??=new(self.AudioContext||self.webkitAudioContext)();ac.resume()}catch{}try{lock=await navigator.wakeLock?.request('screen')}catch{}
beeps.clear();$('warn').textContent='';if(mode()=='hack'){pull=nextPull(12000);phase='wait'}else phase='set';fix();render()};
function fix(){const from=phase=='wait'?pull+adj():now();if(target<from+room()-6e4){target=Math.ceil((from+room())/MIN)*MIN;$('warn').textContent='We moved the time to '+hm(wallOf(target))+' so you have long enough to set the hands.'}}
$('miss').onclick=()=>{beeps.clear();if(phase=='done'){phase='set';target=Math.ceil((now()+45000)/MIN)*MIN}else{pull=nextPull(8000);phase='wait';fix()}render()};
$('minute').onclick=()=>{target+=MIN;beeps.clear();$('warn').textContent='';render()};$('again').onclick=reset;$('stop').oninput=()=>{beeps.clear();render()};
function beep(left){if(!ac)return;for(let k=5;k>=0;k--){const d=left/1000-k;if(d<.35&&d>-.05&&!beeps.has(k)){beeps.add(k);const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+Math.max(0,d);o.frequency.value=k?880:1320;g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+(k?.12:.6));o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.7)}}}
const clock=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+p2(s%60)},set=(i,t)=>{if($(i).textContent!==t)$(i).textContent=t};
function render(){const d=dev(),m=mode(),idle=phase=='idle';
if(phase=='wait'&&d>=pull){phase='set';beeps.clear()}
if(phase=='set'&&now()>=pushAt()){phase='done';const w=m=='run'?wallOf(target):wallOf(now());S.epoch=d;S.wall=w;S.source='set';S.amb=false;S.ran=false;beeps.clear();$('ran').checked=false;showRead();return}
const need=!cur.key?'manual':!V?'variant':V.kind!='crown'?'kind':!stops()?'stops':S.source=='none'&&m!='still'?'read':'';
if(idle&&(!mine||target<auto())){target=auto();mine=false}if(idle)chips();const T=hm(wallOf(target)),T12=say12(wallOf(target));
$('choose').hidden=!idle;$('stopask').hidden=!idle||V?.stops!='unstated'||V.kind!='crown';$('pick').hidden=!idle||!!need;$('ranbox').hidden=!idle||!V||V.start!='swing'||stops()!='no';
$('tap').hidden=!idle||need=='manual'||need=='variant'||need=='kind'||need=='stops'||m=='still';$('stopbox').hidden=phase!='set'||m=='run';
$('miss').hidden=!(phase=='set'&&m=='hack'||phase=='done');$('minute').hidden=phase!='set';$('again').hidden=idle||phase=='done';$('start').hidden=idle?!!need:phase!='done';$('setdatebox').classList.toggle('off',!idle||!!need);
set('start',phase=='done'?'Finish':'Start with sound');set('miss',phase=='done'?"I didn't push it in":"I didn't pull it out");
const w=S.source=='none'?wallOf(now()):wallOf(d+adj())+diffAt(d),sec=w/1000%60,st=mod(+$('stop').value||0,60);$('count').hidden=idle||phase=='done';
if(idle){hands(w,m=='still'&&S.ran?st:sec);const r=Math.round(drift()/1000);
const[a,b]=need?{manual:['Which watch are you setting?','Choose its manual, or add the PDF. The page then works out the steps for that watch.'],variant:['Which movement is it?','This manual covers several that are set differently. Seiko and many other makers print the number on the case back.'],kind:["This watch isn't set with a crown","This page can only time watches with hands and a crown. The manual's own steps are below."],stops:['Does the second hand stop?',`The manual doesn't clearly say. Pull the crown out to ${V?.timePos} and watch the second hand, then push it back in and answer.`],read:['Where is the second hand?','Press the button below at the moment it reaches 12, or add a photo of the watch further down.'+(V?.start=='swing'||V?.start=='wind'?'':" If it isn't moving, see Battery below.")]}[need]
:m=='still'?['Start the stopped watch on time',"Take the watch off and leave it until it stops. You'll set the hands, then swing it to start at zero. This is our method, built on the manual's steps for starting the watch. It takes a second or two to get going."]
:[S.source=='tap'?'Ready to set':'Your watch should show '+shownAt(d)+' now',(S.source=='tap'?'The page knows where your second hand is. ':'The drawing follows your watch. If yours differs by more than a second or two, take a new photo. ')+(m=='run'?`The second hand on this watch doesn't stop for setting, so it will still be ${Math.abs(r)<1?'within a second':Math.abs(r)+' s '+(r>0?'ahead':'behind')} afterwards.`:'')+(d-S.epoch>7*DAY?' This reading is over a week old, so take a new one.':'')];set('say',a);set('more',b)}
if(phase=='wait'){const l=pull-d;hands(w,sec);set('count',clock(l));beep(l);set('say',`Pull the crown out to ${V.timePos} when this reaches zero`);set('more','The second hand will be at 12. Trust the hand on your watch if it differs from the countdown.')}
if(phase=='set'){const l=pushAt()-now(),W=wallOf(target),frozen=m=='hack'?w-mod(w,MIN)-Math.floor(Math.max(0,d-pull)/MIN)*MIN:null;hands(W,m=='run'?sec:st,frozen);set('count',clock(l));beep(l);
const x=V.approachMin*MIN,out=m=='hack'?'':`Pull the crown out to ${V.timePos}. `,noon=new Date(W).getUTCHours()>=12?', past noon,':'',go=V.approach=='past-then-back'?`Turn the minute hand forward to ${say12(W+x)}, then back to ${T12}`:V.approach=='before-then-forward'?`Turn the hands to ${say12(W-x)}, then forward to ${T12}`:`Turn the hands to ${T12}`;
set('say',l<20000?(m=='still'?`Push the crown in and keep the watch still. Swing it at zero`:m=='run'?`At zero, have the minute hand on ${T12} and push the crown in`:`Push the crown in at zero. The hands should show ${T12}`):out+(S.date?`Turn the hands forward until the date changes to ${new Date(W).getUTCDate()}, then on${noon} to ${T12}`:go));
set('more',(m=='run'?'At zero the second hand passes 12. ':m=='still'?`Zero is ${hms(wallOf(pushAt()))}, to match where the second hand stopped. `:`Push the crown in at zero, when the time is ${hms(wallOf(pushAt()))}. `)+'The orange hands show where to stop.'+(!S.date&&V.approach=='past-then-back'&&Math.floor((W+x)/DAY)>Math.floor(wallOf(now())/DAY)?' Turning past midnight may move the date on.':''))}
if(phase=='done'){const w2=wallOf(d+adj())+diffAt(d);hands(w2,w2/1000%60);const r=Math.round(near60(diffAt(d))/1000);set('say','Your watch is set to '+T);set('more',(Math.abs(r)>1?`Its second hand is still about ${Math.abs(r)} s ${r>0?'ahead':'behind'}, because this watch can't stop it. `:'Its second hand should match the drawing. ')+'If the crown screws in, screw it down now.')}}
let lastMin=0;setInterval(()=>{render();const m=Math.floor(now()/MIN);if(m!=lastMin){lastMin=m;dateText()}},50);
const boot=d=>{if(d?.S){S=d.S;$('adj').value=d.adj||0;if(d.cur)cur=d.cur}else cur=store.get('cur')||cur;target=auto();drawPic();readChanged();face();showManual()};
const hot=self.claude?.hot;hot?.snapshot?.(()=>({S,cur,adj:$('adj').value}));hot?.ready?hot.ready(boot):boot(hot?.data);
const refresh=()=>{if(!V&&guides.has(cur.key))choose(cur.key,cur.i,cur.stops);else fillPicker()};
const ready=(async()=>{for(const g of Object.values(store.get('guides')||{}))add(g);try{const r=await fetch('manuals/library.json');for(const g of await r.json())add(g,true)}catch{$('mmsg').textContent="The list of known manuals didn't load. Reload the page to try again."}refresh()})();
new ResizeObserver(drawPic).observe($('pic'));
self.claude?.use?.('sample').then(s=>{sample=s;$('ask').hidden=!s;showManual()}).catch(()=>{});
self.claude?.use?.('db').then(async x=>{db=x;if(!x)return;await ready;const q=await x.collection('manuals').limit(200).get();for(const s of q.docs)if(!guides.has(s.id))add({...s.data(),key:s.id});refresh()}).catch(()=>{});
}
