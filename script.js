"use strict";
document.addEventListener("DOMContentLoaded",()=>{
const poolsize=48;
const rowheight=28;
const services=["auth-api","edge-gw","pg-shard","worker-01","cache-lru","billing"];
const levels=["INFO","INFO","INFO","INFO","WARN","DEBUG","ERROR"];
const msgs=[
"GET /v2/session 200 OK (4ms)",
"Token refresh completed for tenant",
"Connection pool utilization at 78%",
"Upstream timeout on shard-03 retrying",
"Cache miss for key user:profile:9412",
"Query execution exceeded 120ms threshold",
"Unhandled promise rejection in webhook",
"Heartbeat ack received from peer node",
"Rate limit bucket replenished"
];
const bentostage=document.getElementById("bentostage");
const livebadge=document.getElementById("livebadge");
const scrollribbon=document.getElementById("scrollribbon");
const magcursor=document.getElementById("magcursor");
const scrambletitle=document.getElementById("scrambletitle");
const btnstream=document.getElementById("btnstream");
const btn3d=document.getElementById("btn3d");
const btnexport=document.getElementById("btnexport");
const stattotal=document.getElementById("stattotal");
const statfiltered=document.getElementById("statfiltered");
const statdom=document.getElementById("statdom");
const statmatches=document.getElementById("statmatches");
const rateval=document.getElementById("rateval");
const sparkcanvas=document.getElementById("sparkcanvas");
const sctx=sparkcanvas.getContext("2d");
const lvlbtns=document.querySelectorAll(".lvlbtn");
const searchinput=document.getElementById("searchinput");
const btnregex=document.getElementById("btnregex");
const btnprev=document.getElementById("btnprev");
const btnnext=document.getElementById("btnnext");
const regexerr=document.getElementById("regexerr");
const viewport=document.getElementById("viewport");
const spacer=document.getElementById("spacer");
const loglayer=document.getElementById("loglayer");
const btnjump=document.getElementById("btnjump");
const inspector=document.getElementById("inspector");
const inspbody=document.getElementById("inspbody");
const btncopyinsp=document.getElementById("btncopyinsp");
const btncloseinsp=document.getElementById("btncloseinsp");
const alllogs=[];
let filtered=[];
let matches=[];
let matchcursor=-1;
let activelevel="ALL";
let searchquery="";
let regexmode=false;
let compiledregex=null;
let streampaused=false;
let autoscroll=true;
let programmaticscroll=false;
let renderpending=false;
let nextid=1;
let cursecerrors=0;
const sparkhistory=new Array(30).fill(0);
const pool=[];
for(let i=0;i<poolsize;i++){
const row=document.createElement("div");
row.className="log-row";
row.style.display="none";
const cidx=document.createElement("span");
cidx.className="colidx";
const ctime=document.createElement("span");
ctime.className="coltime";
const clvl=document.createElement("span");
clvl.className="collvl";
const csvc=document.createElement("span");
csvc.className="colsvc";
const cmsg=document.createElement("span");
cmsg.className="colmsg";
row.append(cidx,ctime,clvl,csvc,cmsg);
loglayer.appendChild(row);
pool.push({row,cidx,ctime,clvl,csvc,cmsg,filteredidx:-1});
}
function pad2(n){
return n<10?"0"+n:String(n);
}
function formattime(ms){
const d=new Date(ms);
return pad2(d.getHours())+":"+pad2(d.getMinutes())+":"+pad2(d.getSeconds())+"."+String(d.getMilliseconds()).padStart(3,"0");
}
function makelog(ts){
const lvl=levels[Math.floor(Math.random()*levels.length)];
const svc=services[Math.floor(Math.random()*services.length)];
const msg=msgs[Math.floor(Math.random()*msgs.length)]+" #"+(nextid%997);
const item={id:nextid++,time:formattime(ts),level:lvl,service:svc,message:msg};
return item;
}
function generateinitial(count){
const base=Date.now()-count*40;
for(let i=0;i<count;i++){
alllogs.push(makelog(base+i*40));
}
}
function getvisiblerange(scrolltop,viewh,rowh,total,overscan){
const start=Math.max(0,Math.floor(scrolltop/rowh)-overscan);
const visiblecount=Math.ceil(viewh/rowh)+overscan*2;
const end=Math.min(total,start+visiblecount);
return{start,end,offsety:start*rowh};
}
function compilefilter(){
regexerr.hidden=true;
compiledregex=null;
if(!searchquery)return true;
if(regexmode){
try{
compiledregex=new RegExp(searchquery,"i");
return true;
}catch{
regexerr.hidden=false;
return false;
}
}
return true;
}
function logmatchessearch(item){
if(!searchquery)return false;
if(regexmode){
return compiledregex?compiledregex.test(item.message)||compiledregex.test(item.service):false;
}
const q=searchquery.toLowerCase();
return item.message.toLowerCase().indexOf(q)!==-1||item.service.toLowerCase().indexOf(q)!==-1;
}
function rebuildfilter(){
compilefilter();
filtered=[];
matches=[];
matchcursor=-1;
for(let i=0;i<alllogs.length;i++){
const item=alllogs[i];
if(activelevel!=="ALL"&&item.level!==activelevel)continue;
const fidx=filtered.length;
filtered.push(item);
if(searchquery&&logmatchessearch(item)){
matches.push(fidx);
}
}
if(matches.length>0)matchcursor=0;
spacer.style.height=(filtered.length*rowheight)+"px";
if(autoscroll){
scrolltobottom();
}else{
viewport.scrollTop=Math.min(viewport.scrollTop,Math.max(0,filtered.length*rowheight-viewport.clientHeight));
}
updatestats();
schedulerender();
}
function scrolltobottom(){
programmaticscroll=true;
viewport.scrollTop=Math.max(0,filtered.length*rowheight-viewport.clientHeight);
requestAnimationFrame(()=>{
programmaticscroll=false;
});
}
function renderhighlighted(el,text){
el.textContent="";
if(!searchquery){
el.textContent=text;
return;
}
if(regexmode){
if(!compiledregex){
el.textContent=text;
return;
}
const re=new RegExp(compiledregex.source,compiledregex.flags.indexOf("g")===-1?compiledregex.flags+"g":compiledregex.flags);
let last=0;
let m=null;
let guard=0;
while((m=re.exec(text))!==null&&guard<20){
guard++;
if(m[0].length===0)break;
if(m.index>last){
el.appendChild(document.createTextNode(text.slice(last,m.index)));
}
const mk=document.createElement("mark");
mk.textContent=m[0];
el.appendChild(mk);
last=m.index+m[0].length;
}
if(last<text.length){
el.appendChild(document.createTextNode(text.slice(last)));
}
return;
}
const lower=text.toLowerCase();
const q=searchquery.toLowerCase();
let pos=0;
let idx=lower.indexOf(q,pos);
if(idx===-1){
el.textContent=text;
return;
}
while(idx!==-1){
if(idx>pos)el.appendChild(document.createTextNode(text.slice(pos,idx)));
const mk=document.createElement("mark");
mk.textContent=text.slice(idx,idx+q.length);
el.appendChild(mk);
pos=idx+q.length;
idx=lower.indexOf(q,pos);
}
if(pos<text.length)el.appendChild(document.createTextNode(text.slice(pos)));
}
function renderwindow(){
renderpending=false;
const total=filtered.length;
const range=getvisiblerange(viewport.scrollTop,viewport.clientHeight,rowheight,total,4);
const count=Math.min(poolsize,Math.max(0,range.end-range.start));
const activematchidx=matchcursor>=0&&matchcursor<matches.length?matches[matchcursor]:-1;
for(let i=0;i<poolsize;i++){
const slot=pool[i];
if(i>=count){
slot.row.style.display="none";
slot.filteredidx=-1;
continue;
}
const fidx=range.start+i;
const item=filtered[fidx];
slot.filteredidx=fidx;
slot.row.style.display="grid";
slot.row.style.transform="translate3d(0,"+(fidx*rowheight)+"px,0)";
slot.row.classList.toggle("activematch",fidx===activematchidx);
slot.row.style.borderLeftColor=fidx===activematchidx?"#f59e0b":(item.level==="ERROR"?"rgba(239,68,68,0.65)":(item.level==="WARN"?"rgba(245,158,11,0.5)":"transparent"));
slot.cidx.textContent="#"+item.id;
slot.ctime.textContent=item.time;
slot.clvl.textContent=item.level;
slot.clvl.className="collvl "+item.level;
slot.csvc.textContent=item.service;
renderhighlighted(slot.cmsg,item.message);
}
statdom.textContent=count+" / 60";
const maxscroll=Math.max(1,viewport.scrollHeight-viewport.clientHeight);
const pct=Math.min(100,Math.max(0,Math.round((viewport.scrollTop/maxscroll)*100)));
scrollribbon.style.width=pct+"%";
}
function schedulerender(){
if(renderpending)return;
renderpending=true;
requestAnimationFrame(renderwindow);
}
function updatestats(){
stattotal.textContent=alllogs.length.toLocaleString();
statfiltered.textContent=filtered.length.toLocaleString();
statmatches.textContent=matches.length?(matchcursor+1)+" / "+matches.length:"0 / 0";
}
function jumpmatch(dir){
if(matches.length===0)return;
matchcursor=(matchcursor+dir+matches.length)%matches.length;
const targetfidx=matches[matchcursor];
autoscroll=false;
btnjump.hidden=false;
programmaticscroll=true;
viewport.scrollTop=Math.max(0,targetfidx*rowheight-viewport.clientHeight*0.4);
requestAnimationFrame(()=>{
programmaticscroll=false;
});
updatestats();
schedulerender();
}
function drawsparkline(){
const w=sparkcanvas.width;
const h=sparkcanvas.height;
sctx.clearRect(0,0,w,h);
const maxv=Math.max(4,...sparkhistory);
const step=w/(sparkhistory.length-1);
sctx.beginPath();
for(let i=0;i<sparkhistory.length;i++){
const x=i*step;
const y=h-4-(sparkhistory[i]/maxv)*(h-10);
if(i===0)sctx.moveTo(x,y);
else sctx.lineTo(x,y);
}
sctx.strokeStyle="#c84b31";
sctx.lineWidth=2;
sctx.stroke();
sctx.lineTo(w,h);
sctx.lineTo(0,h);
sctx.closePath();
sctx.fillStyle="rgba(200,75,49,0.14)";
sctx.fill();
}
function streamtick(){
if(streampaused)return;
const now=Date.now();
for(let i=0;i<5;i++){
const item=makelog(now+i*4);
alllogs.push(item);
if(item.level==="ERROR"||item.level==="WARN")cursecerrors++;
if(activelevel==="ALL"||item.level===activelevel){
const fidx=filtered.length;
filtered.push(item);
if(searchquery&&logmatchessearch(item)){
matches.push(fidx);
if(matchcursor===-1)matchcursor=0;
}
}
}
spacer.style.height=(filtered.length*rowheight)+"px";
if(autoscroll){
scrolltobottom();
}
updatestats();
schedulerender();
}
function scrambletext(el,finaltext){
const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#";
let frame=0;
const total=12;
clearInterval(el.timerid);
el.timerid=setInterval(()=>{
frame++;
let out="";
for(let i=0;i<finaltext.length;i++){
if(finaltext[i]===" "||frame/total>i/finaltext.length){
out+=finaltext[i];
}else{
out+=chars[Math.floor(Math.random()*chars.length)];
}
}
el.textContent=out;
if(frame>=total){
clearInterval(el.timerid);
el.textContent=finaltext;
}
},28);
}
function initmagnetic(){
window.addEventListener("pointermove",(e)=>{
magcursor.style.transform="translate3d("+(e.clientX-13)+"px,"+(e.clientY-13)+"px,0)";
});
document.querySelectorAll(".magbtn,.lvlbtn,.jumpbtn").forEach((btn)=>{
btn.addEventListener("mouseenter",()=>magcursor.classList.add("snap"));
btn.addEventListener("mousemove",(e)=>{
const r=btn.getBoundingClientRect();
const dx=(e.clientX-(r.left+r.width*0.5))*0.24;
const dy=(e.clientY-(r.top+r.height*0.5))*0.24;
btn.style.transform="translate("+dx.toFixed(1)+"px,"+dy.toFixed(1)+"px)";
});
btn.addEventListener("mouseleave",()=>{
magcursor.classList.remove("snap");
btn.style.transform="none";
});
});
document.querySelectorAll(".tiltbox").forEach((box)=>{
box.addEventListener("mousemove",(e)=>{
const r=box.getBoundingClientRect();
const px=(e.clientX-r.left)/r.width-0.5;
const py=(e.clientY-r.top)/r.height-0.5;
box.style.transform="perspective(800px) rotateX("+(-py*5).toFixed(2)+"deg) rotateY("+(px*5).toFixed(2)+"deg)";
});
box.addEventListener("mouseleave",()=>{
box.style.transform="none";
});
});
}
function runsplitreveal(){
const words=scrambletitle.textContent.split(" ");
scrambletitle.textContent="";
words.forEach((w,idx)=>{
const span=document.createElement(w==="events,"?"em":"span");
span.className="splitword";
span.style.animationDelay=(idx*65)+"ms";
span.textContent=w+(idx<words.length-1?" ":"");
scrambletitle.appendChild(span);
});
}
function exportlogs(){
const lines=filtered.slice(-2000).map((item)=>item.time+" ["+item.level+"] "+item.service+": "+item.message);
const blob=new Blob([lines.join("\n")],{type:"text/plain"});
const url=URL.createObjectURL(blob);
const a=document.createElement("a");
a.href=url;
a.download="logstream-export.log";
a.click();
URL.revokeObjectURL(url);
}
viewport.addEventListener("scroll",()=>{
if(!programmaticscroll){
const atbottom=viewport.scrollTop+viewport.clientHeight>=viewport.scrollHeight-rowheight*2;
autoscroll=atbottom;
btnjump.hidden=atbottom;
}
schedulerender();
});
btnjump.addEventListener("click",()=>{
autoscroll=true;
btnjump.hidden=true;
scrolltobottom();
schedulerender();
});
btnstream.addEventListener("click",()=>{
streampaused=!streampaused;
btnstream.setAttribute("aria-pressed",String(streampaused));
btnstream.textContent=streampaused?"Resume Stream":"Pause Stream";
livebadge.classList.toggle("paused",streampaused);
livebadge.lastChild.textContent=streampaused?"PAUSED":"LIVE 25/S";
});
btn3d.addEventListener("click",()=>{
const on=bentostage.classList.toggle("stage3d");
btn3d.setAttribute("aria-pressed",String(on));
});
btnexport.addEventListener("click",exportlogs);
lvlbtns.forEach((btn)=>{
btn.addEventListener("click",()=>{
activelevel=btn.dataset.level;
lvlbtns.forEach((b)=>b.classList.toggle("active",b===btn));
scrambletext(scrambletitle,activelevel==="ALL"?"Fifty thousand events, zero jank.":"Filtering stream // "+activelevel);
rebuildfilter();
});
});
searchinput.addEventListener("input",(e)=>{
searchquery=e.target.value;
rebuildfilter();
});
btnregex.addEventListener("click",()=>{
regexmode=!regexmode;
btnregex.setAttribute("aria-pressed",String(regexmode));
rebuildfilter();
});
btnnext.addEventListener("click",()=>jumpmatch(1));
btnprev.addEventListener("click",()=>jumpmatch(-1));
loglayer.addEventListener("click",(e)=>{
const row=e.target.closest(".log-row");
if(!row)return;
const slot=pool.find((s)=>s.row===row);
if(!slot||slot.filteredidx<0)return;
const item=filtered[slot.filteredidx];
inspbody.textContent=JSON.stringify(item,null,2);
inspector.hidden=false;
});
btncopyinsp.addEventListener("click",()=>{
if(navigator.clipboard&&inspbody.textContent){
navigator.clipboard.writeText(inspbody.textContent).catch(()=>{});
btncopyinsp.textContent="Copied";
setTimeout(()=>{
btncopyinsp.textContent="Copy JSON";
},1200);
}
});
btncloseinsp.addEventListener("click",()=>{
inspector.hidden=true;
});
window.addEventListener("keydown",(e)=>{
if(e.key==="Escape"){
inspector.hidden=true;
return;
}
if(e.key==="/"&&document.activeElement!==searchinput){
e.preventDefault();
searchinput.focus();
return;
}
if(document.activeElement===searchinput){
if(e.key==="Enter"){
e.preventDefault();
jumpmatch(e.shiftKey?-1:1);
}
return;
}
const k=e.key.toLowerCase();
if(e.code==="Space"){
e.preventDefault();
btnstream.click();
}else if(k==="j"){
btnjump.click();
}else if(k==="r"){
btnregex.click();
}
});
window.addEventListener("resize",schedulerender);
generateinitial(50000);
initmagnetic();
runsplitreveal();
rebuildfilter();
drawsparkline();
setInterval(streamtick,200);
setInterval(()=>{
sparkhistory.push(cursecerrors);
sparkhistory.shift();
rateval.textContent=cursecerrors+" / sec";
cursecerrors=0;
drawsparkline();
},1000);
});
