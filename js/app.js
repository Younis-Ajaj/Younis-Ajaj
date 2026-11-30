(function(){
"use strict";
var IS_WEB=!!window.IS_WEB_SITE;
if(IS_WEB&&window.top!==window.self){try{window.top.location.href=window.location.href}catch(e){document.documentElement.innerHTML=""; return}}
var KEY="studyplan.v1";
var HL=["--hl1","--hl2","--hl3","--hl4","--hl5","--hl6"];
var GAP=[1,0.6,0.3], HPC=[1.5,2.5,3.5], OFFSET=[0,0.25,0.5];
var VIEWS=["today","chat","lens","plan","focus","tutor","review","stats","grades"].filter(function(v){return IS_WEB||v!=="lens"});
var ICON={lens:"i-cam",uni:"i-uni",chat:"i-chat",today:"i-today",plan:"i-plan",focus:"i-focus",tutor:"i-tutor",review:"i-review",stats:"i-stats",grades:"i-grades"};
var $=function(id){return document.getElementById(id)};
var qa=function(sel,root){return [].slice.call((root||document).querySelectorAll(sel))};

/* ---------- state ---------- */
var state={lang:"ar",subjects:[],hours:4,off:-1,done:{},start:null,built:false,updated:0,scores:[],tutor:{major:"",course:"",topic:""}};
function L(){return T[state.lang==="en"?"en":"ar"]}
function dw(n){
  if(state.lang==="en") return n+" "+(n===1?"day":"days");
  return n+" "+(n===1?"يوم":n===2?"يومان":n<=10?"أيام":"يوماً");
}
window.dw=dw;
function dur(u){
  var h=u/2, f=Math.floor(h), half=h!==f;
  if(state.lang==="en") return h<1?"30 min":h+" h";
  if(h===0.5) return "نصف ساعة";
  var base=f===1?"ساعة":f===2?"ساعتان":f<=10?f+" ساعات":f+" ساعة";
  return half?base+" ونصف":base;
}
function dayFmt(d,short){
  return new Intl.DateTimeFormat(state.lang==="en"?"en-GB":"ar-JO-u-nu-latn",short?{weekday:"short",day:"numeric",month:"short"}:{weekday:"long",day:"numeric",month:"long"}).format(d);
}
function today(){var d=new Date(); return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function parse(s){var p=String(s).split("-"); return new Date(+p[0],+p[1]-1,+p[2])}
function iso(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function addDays(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)}
function diffDays(a,b){return Math.round((b-a)/864e5)}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function r1(x){return Math.round(x*2)/2}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function clamp(x,a,b){return Math.max(a,Math.min(b,x))}

var nextId=1, booting=true, dbDoc=null, dbTimer=0, dbBusy=false, dbDirty=false, syncKey="syncLocal";
function saveLocal(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}
function save(){
  if(!booting) state.updated=Date.now();
  saveLocal();
  if(dbDoc&&!booting){dbDirty=true; clearTimeout(dbTimer); dbTimer=setTimeout(push,1500)}
}
function setSync(k){syncKey=k; $("sync").textContent=L()[k]}
function push(){
  if(!dbDoc||dbBusy||!dbDirty) return;
  dbBusy=true; dbDirty=false;
  dbDoc.set({json:JSON.stringify(state),updated:state.updated||0})
    .then(function(){setSync("syncCloud")}).catch(function(){setSync("syncLocal")})
    .then(function(){dbBusy=false; if(dbDirty) push()});
}
function normalize(){
  var d={subjects:[],scores:[],cards:[],mistakes:[],done:{},active:{},log:{},bank:{},focusBy:{},badges:{},
    tutor:{major:"",course:"",topic:""},grade:{now:"",fin:"40"},gpa:{rows:[],prev:"",prevH:"",target:""},
    cnt:{sessions:0,cardsMade:0,perfect:0,maps:0,mistRev:0,fey:0},profile:{},eve:{},chat:[],uni:{},uniPlans:{},uniAi:{}};
  Object.keys(d).forEach(function(k){
    var v=state[k];
    if(Array.isArray(d[k])){if(!Array.isArray(v)) state[k]=d[k]}
    else if(!v||typeof v!=="object") state[k]=d[k];
  });
  Object.keys(d.cnt).forEach(function(k){if(!(state.cnt[k]>=0)) state.cnt[k]=0});
  if(!Array.isArray(state.gpa.rows)) state.gpa.rows=[];
  ["xp","focusMin","bestStreak","fPreset","sound"].forEach(function(k){if(!(state[k]>=0)) state[k]=0});
  if(!(state.vol>=0)) state.vol=0.5;
  if(!Array.isArray(state.focusHours)||state.focusHours.length!==24) state.focusHours=new Array(24).fill(0);
  state.subjects.forEach(function(x){if(x.id>=nextId) nextId=x.id+1; if(!(x.ch>0)) x.ch=6});
  state.cards.forEach(function(c){if(!(c.box>=0)) c.box=0});
  if(typeof state.onboarded!=="boolean") state.onboarded=!state.demo&&(!!state.built||state.subjects.some(function(s){return s.name&&s.name.trim()}));
}
function load(){
  var had=false;
  try{var raw=localStorage.getItem(KEY); if(raw){var s=JSON.parse(raw); if(s&&Array.isArray(s.subjects)){state=Object.assign(state,s); had=true}}}catch(e){}
  normalize(); return had;
}

/* ---------- activity log, XP, levels, badges ---------- */
function dayLog(){var k=iso(today()); return state.log[k]||(state.log[k]={m:0,s:0,c:0,q:0})}
function markActive(){state.active[iso(today())]=true; var n=streakN(); if(n>state.bestStreak) state.bestStreak=n}
function streakN(){var n=0, d=today(); if(!state.active[iso(d)]) d=addDays(d,-1); while(state.active[iso(d)]){n++; d=addDays(d,-1)} return n}
function lvlOf(xp){var n=Math.floor(Math.sqrt(xp/40))+1; return {n:n,base:40*(n-1)*(n-1),next:40*n*n}}
function lvlName(n){return L().levels[Math.min(5,Math.floor((n-1)/3))]}
function addXP(n){
  if(!n) return;
  var before=lvlOf(state.xp).n; state.xp=Math.max(0,state.xp+n);
  var after=lvlOf(state.xp).n;
  renderLevel();
  if(after>before&&!booting){celebrate(); showModal(String(after),L().levelUp,lvlName(after))}
  checkBadges();
}
function badgeTests(){
  var c=state.cnt, mastered=state.cards.filter(function(x){return x.box>=4}).length;
  return [c.sessions>=1,state.focusMin>=60,state.focusMin>=600,state.bestStreak>=3,state.bestStreak>=7,c.cardsMade>=25,mastered>=20,c.perfect>=1,c.fey>=80,c.maps>=1,c.sessions>=50,c.mistRev>=10];
}
function checkBadges(){
  var tests=badgeTests(), l=L();
  tests.forEach(function(ok,i){
    if(ok&&!state.badges[i]){
      state.badges[i]=Date.now();
      if(!booting){celebrate(); showModal("★",l.badgeNew,l.badges[i][0]+": "+l.badges[i][1])}
    }
  });
}
function renderLevel(){
  var lv=lvlOf(state.xp), l=L();
  $("lvlName").textContent=(state.lang==="en"?"Level ":"المستوى ")+lv.n+" · "+lvlName(lv.n);
  $("lvlXp").textContent=state.xp+" XP";
  $("lvlBar").style.width=((state.xp-lv.base)/(lv.next-lv.base)*100)+"%";
}

/* ---------- toast, modal, confetti ---------- */
var toastTimer;
function toast(msg){var el=$("toast"); el.textContent=msg; el.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(function(){el.classList.remove("show")},2600)}
var modalQ=[];
function showModal(icon,title,text){modalQ.push([icon,title,text]); if($("modal").hidden) nextModal()}
function nextModal(){var m=modalQ.shift(); if(!m){$("modal").hidden=true; return} var ic=$("mdIcon"); if(m[0]==="owl"){ic.innerHTML=owlSvg("happy"); ic.style.cssText="width:auto;height:auto;background:none"}else{ic.textContent=m[0]; ic.style.cssText=""} $("mdTitle").textContent=m[1]; $("mdText").textContent=m[2]; $("modal").hidden=false; $("mdOk").focus()}
$("mdOk").onclick=nextModal;
var reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function cssVar(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()||"#FFE14D"}
function celebrate(){
  if(reduce) return;
  var cv=$("confetti"), ctx=cv.getContext("2d"), W=cv.width=innerWidth, H=cv.height=innerHeight, cols=HL.map(cssVar), ps=[];
  for(var i=0;i<140;i++) ps.push({x:W/2+(Math.random()-.5)*W*.3,y:H*.35,vx:(Math.random()-.5)*14,vy:-Math.random()*13-4,w:6+Math.random()*10,h:4+Math.random()*5,r:Math.random()*6,vr:(Math.random()-.5)*.3,c:pick(cols)});
  var t0=performance.now();
  (function f(t){
    ctx.clearRect(0,0,W,H);
    ps.forEach(function(p){p.vy+=.35; p.vx*=.99; p.x+=p.vx; p.y+=p.vy; p.r+=p.vr; ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.r); ctx.fillStyle=p.c; ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h); ctx.restore()});
    if(t-t0<2600) requestAnimationFrame(f); else ctx.clearRect(0,0,W,H);
  })(t0);
}

/* ---------- ambient highlighter aurora ---------- */
(function(){
  var cv=$("aurora"), ctx=cv.getContext("2d"), blobs=[], W=0, H=0, running=true;
  function size(){W=cv.width=Math.round(innerWidth/4); H=cv.height=Math.round(innerHeight/4)}
  size(); addEventListener("resize",size);
  var cols=[cssVar("--hl1"),cssVar("--hl4"),cssVar("--hl2"),cssVar("--hl3")];
  for(var i=0;i<4;i++) blobs.push({x:Math.random(),y:Math.random(),r:.25+Math.random()*.2,a:Math.random()*6.28,s:.0006+Math.random()*.0008,c:cols[i]});
  function draw(){
    if(!running) return;
    ctx.clearRect(0,0,W,H);
    blobs.forEach(function(b){
      b.a+=b.s*(reduce?0:1); var x=(b.x+Math.cos(b.a)*.18)*W, y=(b.y+Math.sin(b.a*1.3)*.18)*H, r=b.r*Math.max(W,H);
      var g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,b.c+"55"); g.addColorStop(1,b.c+"00");
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    });
    if(!reduce) requestAnimationFrame(draw);
  }
  document.addEventListener("visibilitychange",function(){running=!document.hidden; if(running) draw()});
  draw();
})();

/* ---------- theme ---------- */
function applyTheme(){
  var r=document.documentElement;
  if(state.theme==="dark"||state.theme==="light") r.setAttribute("data-theme",state.theme); else r.removeAttribute("data-theme");
  var dark=state.theme==="dark"||(!state.theme&&matchMedia("(prefers-color-scheme: dark)").matches);
  $("themeBtn").innerHTML='<svg><use href="#'+(dark?"i-sun":"i-moon")+'"/></svg>';
  $("themeBtn").setAttribute("aria-label",L().aTheme||"Theme"); $("lTheme").innerHTML=$("themeBtn").innerHTML;
}
$("themeBtn").onclick=function(){
  var dark=state.theme==="dark"||(!state.theme&&matchMedia("(prefers-color-scheme: dark)").matches);
  state.theme=dark?"light":"dark"; applyTheme(); save();
};

/* ---------- navigation ---------- */
var route="today", onRoute={};
function renderNav(){
  var l=L(), due=dueCards().length;
  var html=VIEWS.map(function(v){
    return '<a href="#'+v+'" data-v="'+v+'"'+(v===route?' aria-current="page"':'')+'><svg><use href="#'+ICON[v]+'"/></svg><span>'+l.nav[v]+'</span>'+(v==="review"&&due?'<span class="badge">'+due+'</span>':'')+'</a>';
  }).join("");
  $("sideNav").innerHTML=html; $("tabNav").innerHTML=html;
  var cur=$("tabNav").querySelector("[aria-current]"); if(cur&&cur.scrollIntoView&&!$("tabNav").hidden) cur.scrollIntoView({block:"nearest",inline:"center"});
}
function go(){
  var h=(location.hash||"").replace("#","");
  if(h==="start"){openOnb(); h=""}
  if(h==="uni"){history.replaceState(null,"","#stats"); h="stats"; setTimeout(function(){var g=$("gradSec"); if(g&&!g.hidden) g.scrollIntoView({block:"start"})},60)}
  route=(VIEWS.indexOf(h)>=0||h==="welcome")?h:(state.onboarded?"today":"welcome");
  var land=route==="welcome";
  $("landing").hidden=!land; document.querySelector(".shell").hidden=land; $("tabNav").hidden=land;
  qa(".view").forEach(function(v){v.classList.toggle("on",v.id==="v-"+route)});
  renderNav();
  if(onRoute[route]) onRoute[route]();
  updateMini();
}
addEventListener("hashchange",function(){go(); window.scrollTo(0,0)});

function applyLang(){
  var l=L(), en=state.lang==="en";
  document.documentElement.lang=en?"en":"ar"; document.documentElement.dir=en?"ltr":"rtl";
  document.title=l.title; $("langBtn").textContent=l.lang;
  qa("[data-t]").forEach(function(el){var v=l[el.dataset.t]; if(typeof v==="string") el.textContent=v});
  qa("[data-tp]").forEach(function(el){el.placeholder=l[el.dataset.tp]});
  qa("[data-ta]").forEach(function(el){var v=l[el.dataset.ta]; if(typeof v==="string") el.setAttribute("aria-label",v)});
  $("sync").textContent=l[syncKey];
}
/* ================= PLANNER ================= */
function addSubject(o){state.subjects.push(Object.assign({id:nextId++,name:"",date:"",diff:1,ready:0,ch:6},o||{}))}
function seg(field,labels,val,id){
  return '<div class="seg" role="group">'+labels.map(function(l,i){
    return '<button type="button" data-id="'+id+'" data-field="'+field+'" data-val="'+i+'" aria-pressed="'+(i===val)+'">'+l+'</button>';
  }).join("")+'</div>';
}
function subColor(id){var i=state.subjects.findIndex(function(s){return s.id===+id}); return HL[(i<0?0:i)%6]}
function renderForm(){
  var l=L();
  $("subjects").innerHTML=state.subjects.map(function(s,i){
    return '<div class="subject"><div class="row">'+
      '<div class="field"><label for="n'+s.id+'"><i class="swatch" style="background:var('+HL[i%6]+')"></i>'+l.name+'</label>'+
      '<input type="text" id="n'+s.id+'" data-id="'+s.id+'" data-field="name" value="'+esc(s.name)+'" placeholder="'+esc(l.nameP)+'" autocomplete="off"></div>'+
      '<div class="field"><label for="d'+s.id+'">'+l.date+'</label><input type="date" id="d'+s.id+'" data-id="'+s.id+'" data-field="date" value="'+esc(s.date)+'"></div>'+
      '<div class="field" style="flex:0 1 120px"><label for="c'+s.id+'">'+l.chapters+'</label><input type="number" inputmode="numeric" min="1" max="40" id="c'+s.id+'" data-id="'+s.id+'" data-field="ch" value="'+(+s.ch||6)+'"></div>'+
      '</div><div class="row" style="margin-top:10px">'+
      '<div class="field"><span class="lab">'+l.diffQ+'</span>'+seg("diff",l.diff,s.diff,s.id)+'</div>'+
      '<div class="field"><span class="lab">'+l.readyQ+'</span>'+seg("ready",l.ready,s.ready,s.id)+'</div></div>'+
      (state.subjects.length>1?'<button type="button" class="link" data-remove="'+s.id+'">'+l.remove+'</button>':'')+'</div>';
  }).join("");
  $("hours").value=state.hours; $("hoursOut").textContent=dur(state.hours*2);
  $("off").value=String(state.off);
  var names=state.subjects.filter(function(x){return x.name.trim()});
  $("courseList").innerHTML=names.map(function(x){return '<option value="'+esc(x.name.trim())+'">'}).join("");
}
function find(id){return state.subjects.filter(function(s){return s.id===+id})[0]}
$("subjects").addEventListener("input",function(e){
  var t=e.target; if(!t.dataset.field) return;
  var s=find(t.dataset.id); if(!s) return;
  s[t.dataset.field]=t.dataset.field==="ch"?clamp(Math.round(+t.value)||1,1,40):t.value; save();
});
$("subjects").addEventListener("click",function(e){
  var t=e.target.closest("button"); if(!t) return;
  if(t.dataset.remove){state.subjects=state.subjects.filter(function(s){return s.id!==+t.dataset.remove}); save(); renderForm(); return}
  if(t.dataset.field){
    var s=find(t.dataset.id); if(!s) return;
    s[t.dataset.field]=+t.dataset.val; save();
    qa("button",t.parentNode).forEach(function(b){b.setAttribute("aria-pressed",String(b===t))});
  }
});
$("addBtn").onclick=function(){addSubject(); save(); renderForm(); $("n"+state.subjects[state.subjects.length-1].id).focus()};
function loadDemo(){
  var t=today(), n=L().demoNames; state.subjects=[]; state.done={}; state.bank={};
  addSubject({name:n[0],date:iso(addDays(t,9)),diff:2,ready:0,ch:7});
  addSubject({name:n[1],date:iso(addDays(t,12)),diff:1,ready:1,ch:6});
  addSubject({name:n[2],date:iso(addDays(t,16)),diff:2,ready:1,ch:8});
  addSubject({name:n[3],date:iso(addDays(t,19)),diff:0,ready:2,ch:5});
  var st=state.subjects[2].id, en=state.lang==="en";
  if(!state.cards.length) state.cards=(en?[["What does a p-value measure?","The probability of data at least as extreme as observed, assuming H0 is true."],["Type I error","Rejecting H0 when it is actually true (false positive)."],["Standard error of the mean","σ / √n"]]:
    [["ماذا تقيس القيمة الاحتمالية (p-value)؟","احتمال الحصول على بيانات متطرفة مثل المشاهدة أو أكثر، بافتراض صحة فرضية العدم."],["الخطأ من النوع الأول","رفض فرضية العدم وهي صحيحة (إيجابي كاذب)."],["الخطأ المعياري للمتوسط","σ / √n"]]).map(function(c,i){return {id:Date.now()+i,q:c[0],a:c[1],box:0,due:"",sub:st,demo:true}});
  state.demo=true;
}
$("demoBtn").onclick=function(){loadDemo(); save(); renderForm(); build(true); renderAll()};
$("hours").addEventListener("input",function(){state.hours=+this.value; $("hoursOut").textContent=dur(state.hours*2); save()});
$("off").addEventListener("change",function(){state.off=+this.value; save()});

function need(s){return Math.max(1,(+s.ch||6)*HPC[s.diff]*GAP[s.ready])}
function allocate(items,cap){
  var total=items.reduce(function(a,x){return a+x.v},0), used=0;
  items.forEach(function(x){x.raw=x.v/total*cap; x.u=Math.floor(x.raw); x.rem=x.raw-x.u; used+=x.u});
  items.slice().sort(function(a,b){return b.rem-a.rem}).forEach(function(x){if(used<cap){x.u++; used++}});
  return items.filter(function(x){return x.u>0});
}
function plan(subs,start,hours,off){
  var last=subs.reduce(function(m,s){return s.d>m?s.d:m},subs[0].d);
  var n=diffDays(start,last), days=[], lastSeen={}, got={};
  for(var k=0;k<=n;k++){
    var d=addDays(start,k);
    var exams=subs.filter(function(s){return diffDays(d,s.d)===0});
    var active=subs.filter(function(s){return diffDays(d,s.d)>0});
    var isOff=d.getDay()===off, cap=isOff?0:Math.round(hours*2);
    if(exams.length) cap=Math.floor(cap/2);
    var blocks=[];
    if(cap>0&&active.length){
      var items=active.map(function(s){
        var left=diffDays(d,s.d), remaining=Math.max(s.left*2-(got[s.id]||0),s.left*0.3);
        var urgency=left===1?4:1+2/left;
        var wait=lastSeen[s.id]===undefined?k:k-lastSeen[s.id]-1;
        return {s:s,left:left,v:remaining/left*urgency*(1+Math.min(wait,5)*0.15)};
      }).sort(function(a,b){return b.v-a.v});
      blocks=allocate(items.slice(0,Math.min(4,Math.max(1,Math.floor(cap/2)))),cap);
      blocks.forEach(function(b){lastSeen[b.s.id]=k; got[b.s.id]=(got[b.s.id]||0)+b.u});
    }
    days.push({date:d,key:iso(d),blocks:blocks,exams:exams,off:isOff});
  }
  var run={};
  days.forEach(function(day){day.blocks.forEach(function(b){
    var id=b.s.id, mid=((run[id]||0)+b.u/2)/got[id]; run[id]=(run[id]||0)+b.u;
    var base=OFFSET[b.s.ready]+(1-OFFSET[b.s.ready])*Math.min(0.6,b.s.banked/b.s.need);
    var f=base+mid*(1-base);
    b.ph=b.left===1?3:f<0.45?0:f<0.8?1:2;
  })});
  return {days:days,totals:got};
}
var current=null;
function validSubjects(start){
  var l=L(), err="", subs=[];
  state.subjects.forEach(function(s,i){
    var name=s.name.trim();
    if(!name&&!s.date) return;
    if(!name||!s.date){err=err||l.eFill; return}
    var d=parse(s.date);
    if(isNaN(d)||diffDays(start,d)<1){err=err||l.eDate(name); return}
    if(diffDays(start,d)>120){err=err||l.eFar; return}
    var nd=need(s), banked=(state.bank[s.id]||0)/2;
    subs.push({id:s.id,name:name,d:d,diff:s.diff,ready:s.ready,need:nd,banked:banked,left:Math.max(nd-banked,nd*0.15),color:HL[i%6]});
  });
  if(!err&&!subs.length) err=l.eNone;
  return {err:err,subs:subs};
}
function doneUnits(k,b){var v=state.done[k]; return v===true?b.u:(+v||0)}
function bankDone(){
  if(!current) return;
  current.days.forEach(function(d){d.blocks.forEach(function(b){
    var u=doneUnits(d.key+"|"+b.s.id,b); if(u) state.bank[b.s.id]=(state.bank[b.s.id]||0)+u;
  })});
  state.done={};
}
function build(fresh){
  var t=today();
  if(fresh||!state.start) state.start=iso(t);
  var start=parse(state.start), v=validSubjects(fresh?t:start);
  if(v.err&&!fresh&&state.start!==iso(t)){state.start=iso(t); start=t; v=validSubjects(t)}
  var e=$("error");
  if(v.err){e.textContent=v.err; e.hidden=false; $("result").hidden=true; state.built=false; current=null; save(); return false}
  e.hidden=true;
  current=plan(v.subs,start,state.hours,state.off); current.subs=v.subs;
  state.built=true; save(); renderResult(fresh); return true;
}
function rebuildKeep(){bankDone(); build(true); renderAll(); toast(L().redone)}
$("buildBtn").onclick=function(){bankDone(); if(build(true)){renderAll(); $("result").scrollIntoView({behavior:"smooth",block:"start"})}};
$("restartBtn").onclick=rebuildKeep;
$("missBtn").onclick=rebuildKeep;

/* ---------- plan output ---------- */
function sessionsOf(day){return day.blocks.map(function(b){var k=day.key+"|"+b.s.id; return {b:b,k:k,done:!!state.done[k]}})}
function blockHtml(day,b,di,bi){
  var l=L(), k=day.key+"|"+b.s.id, done=!!state.done[k];
  return '<label class="block'+(done?" done":"")+'"><input type="checkbox" data-k="'+esc(k)+'" data-u="'+b.u+'"'+(done?" checked":"")+'>'+
    '<span class="strip" style="background:var('+b.s.color+');animation-delay:'+Math.min(di*40+bi*60,900)+'ms"><span><strong>'+esc(b.s.name)+'</strong><span>'+l.ph[b.ph]+'</span></span><em>'+dur(b.u)+'</em></span></label>';
}
function renderResult(animate){
  var l=L(), t=today(), p=current, subs=p.subs, totalU=0, needT=0;
  subs.forEach(function(s){totalU+=p.totals[s.id]||0; needT+=s.left});
  var up=subs.map(function(s){return diffDays(t,s.d)}).filter(function(x){return x>=0}).sort(function(a,b){return a-b});
  $("stats").innerHTML=
    '<div class="kpi"><b>'+(up.length?up[0]:0)+'</b><small>'+l.sFirst+'</small></div>'+
    '<div class="kpi"><b>'+(totalU/2)+'</b><small>'+l.sHours+'</small></div>'+
    '<div class="kpi"><b>'+Math.round(needT)+'</b><small>'+l.sNeed+'</small></div>';
  var weakest=null, minCov=Infinity;
  subs.forEach(function(s){s.got=(p.totals[s.id]||0)/2; s.cov=s.got/s.left; if(s.cov<minCov){minCov=s.cov; weakest=s}});
  var ratio=(totalU/2)/needT, want=Math.min(12,Math.ceil(state.hours/Math.max(ratio,0.1)*2)/2);
  var hint=want>state.hours&&want<12.5?dur(want*2):"";
  var v, cls="";
  if(ratio<0.6||minCov<0.45){v=l.vTight(esc(weakest.name),hint); cls=" tight"}
  else if(ratio<0.95||minCov<0.75) v=l.vNear(esc(weakest.name),hint);
  else if(ratio>1.6) v=l.vEasy; else v=l.vOk;
  $("verdict").innerHTML='<p class="verdict'+cls+'">'+v+'</p>';
  var maxN=Math.max.apply(null,subs.map(function(s){return Math.max(s.left,s.got)}));
  $("shares").innerHTML=subs.map(function(s){
    var st=s.cov>=0.95?0:s.cov>=0.6?1:2;
    return '<li><span class="nm">'+esc(s.name)+'</span><span class="bar"><i style="width:'+(s.got/maxN*100)+'%;background:var('+s.color+')"></i><b style="inset-inline-start:'+(s.left/maxN*100)+'%"></b></span>'+
      '<span class="small">'+l.of(s.got,r1(s.left))+' <span class="chip st'+st+'">'+l.st[st]+'</span></span></li>';
  }).join("");
  var tk=iso(t), maxDay=Math.max.apply(null,p.days.map(function(d){return d.blocks.reduce(function(a,b){return a+b.u},0)}).concat([1]));
  $("chart").innerHTML=p.days.map(function(d){
    return '<div class="col'+(d.exams.length?" exam":"")+(d.off?" off":"")+(d.key===tk?" today":"")+'" title="'+esc(dayFmt(d.date))+'">'+
      d.blocks.map(function(b){return '<i style="height:'+(b.u/maxDay*120)+'px;background:var('+b.s.color+')"></i>'}).join("")+'</div>';
  }).join("");
  $("legendSubs").innerHTML=subs.map(function(s){return '<span><i style="background:var('+s.color+');transform:none;border-radius:3px"></i>'+esc(s.name)+'</span>'}).join(" ");
  var box=$("days");
  box.className=animate?"drawn":"";
  box.innerHTML=p.days.map(function(d,di){
    var html='<div class="day'+(d.key<tk?" past":"")+'"><h3>'+esc(dayFmt(d.date))+(d.key===tk?'<span class="tag">'+l.today+'</span>':'')+'</h3>';
    d.exams.forEach(function(s){html+='<div class="exam-row">'+l.exam+esc(s.name)+'</div>'});
    d.blocks.forEach(function(b,bi){html+=blockHtml(d,b,di,bi)});
    if(d.key===tk&&d.blocks.length) html+='<a class="btn sm" href="#focus" style="margin-top:4px"><svg><use href="#i-focus"/></svg>'+l.focusBtn+'</a>';
    if(!d.blocks.length&&!d.exams.length) html+='<p class="soft small" style="margin:0">'+(d.off?l.restDay:l.noStudy)+'</p>';
    return html+'</div>';
  }).join("");
  $("copyBox").hidden=true; $("calNote").hidden=true; $("result").hidden=false; updateProgress();
}
function missedCount(){
  if(!current) return 0; var tk=iso(today()), n=0;
  current.days.forEach(function(d){if(d.key<tk) d.blocks.forEach(function(b){if(!state.done[d.key+"|"+b.s.id]) n++})});
  return n;
}
function updateProgress(){
  if(!current) return;
  var total=0, done=0;
  current.days.forEach(function(d){d.blocks.forEach(function(b){total++; if(state.done[d.key+"|"+b.s.id]) done++})});
  $("progBar").style.width=(total?done/total*100:0)+"%";
  $("progText").textContent=total?L().prog(done,total):"";
  var m=missedCount(); $("missBanner").hidden=!m; if(m) $("missText").textContent=L().missText(m);
}
function toggleSession(k,u,on){
  if(on){
    if(state.done[k]) return;
    state.done[k]=u; markActive(); dayLog().s++; state.cnt.sessions++; addXP(20); owlCheer();
  }else{
    if(!state.done[k]) return;
    delete state.done[k]; var lg=dayLog(); lg.s=Math.max(0,lg.s-1); state.cnt.sessions=Math.max(0,state.cnt.sessions-1); addXP(-20);
  }
  save();
}
document.addEventListener("change",function(e){
  var t=e.target; if(!t.dataset||!t.dataset.k) return;
  toggleSession(t.dataset.k,+t.dataset.u||2,t.checked);
  qa('input[data-k="'+CSS.escape(t.dataset.k)+'"]').forEach(function(x){x.checked=t.checked; x.closest(".block").classList.toggle("done",t.checked)});
  updateProgress(); if(route==="today") renderToday();
  if(t.checked&&current){
    var tk=iso(today()), all=current.days.filter(function(d){return d.key===tk})[0];
    if(all&&all.blocks.length&&all.blocks.every(function(b){return state.done[tk+"|"+b.s.id]})) celebrate();
  }
});

/* ---------- copy, calendar export ---------- */
function weekText(){
  var l=L(), tk=iso(today()), lines=[l.planTitle], count=0;
  current.days.forEach(function(d){
    if(d.key<tk||count>=7) return; count++;
    lines.push("",dayFmt(d.date));
    d.exams.forEach(function(s){lines.push("  "+l.exam+s.name)});
    d.blocks.forEach(function(b){lines.push("  "+b.s.name+" ("+dur(b.u)+"): "+l.ph[b.ph])});
    if(!d.blocks.length&&!d.exams.length) lines.push("  "+l.rest);
  });
  return lines.join("\n");
}
$("copyBtn").onclick=function(){
  var text=weekText(), box=$("copyBox"), l=L();
  function fallback(){box.value=text; box.hidden=false; box.focus(); box.select(); toast(l.selectCopy)}
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){toast(l.copied)},fallback);
    else fallback();
  }catch(e){fallback()}
};
var downloads=null;
function saveFile(name,data){
  if(!downloads&&IS_WEB){
    var type=/\.json$/.test(name)?"application/json":/\.png$/.test(name)?"image/png":/\.txt$/.test(name)?"text/plain;charset=utf-8":/\.docx$/.test(name)?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":"text/csv;charset=utf-8";
    var a=document.createElement("a"), url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:type}));
    a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){URL.revokeObjectURL(url)},4000);
    return Promise.resolve({status:"saved"});
  }
  if(!downloads){toast(L().dlFail); return Promise.reject()}
  return downloads.save({filename:name,data:data}).then(function(r){return r},function(e){if(!e||e.code!=="declined") toast(L().dlFail); throw e});
}
function csvCell(s){s=String(s); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function usDate(d){return String(d.getMonth()+1).padStart(2,"0")+"/"+String(d.getDate()).padStart(2,"0")+"/"+d.getFullYear()}
function ampm(m){var h=Math.floor(m/60)%24, mm=m%60; return (h%12||12)+":"+String(mm).padStart(2,"0")+" "+(h<12?"AM":"PM")}
$("calBtn").onclick=function(){
  if(!current) return; var l=L(), tk=iso(today());
  var rows=[["Subject","Start Date","Start Time","End Date","End Time","All Day Event","Description"]];
  current.days.forEach(function(d){
    if(d.key<tk) return;
    d.exams.forEach(function(s){rows.push([l.exam+s.name,usDate(d.date),"",usDate(d.date),"","True",l.planTitle])});
    var m=[540,960,1200][(state.profile&&state.profile.time!=null)?state.profile.time:1];
    d.blocks.forEach(function(b){var len=b.u*30; rows.push([b.s.name+" — "+l.ph[b.ph],usDate(d.date),ampm(m),usDate(d.date),ampm(m+len),"False",l.planTitle]); m+=len+15});
  });
  saveFile("exam-plan.csv","﻿"+rows.map(function(r){return r.map(csvCell).join(",")}).join("\r\n")).then(function(){$("calNote").hidden=false},function(){});
};
/* ================= TODAY DASHBOARD ================= */
function norm2(s){return String(s||"").trim().toLowerCase()}
function readiness(s){
  var nd=need(s), doneU=state.bank[s.id]||0;
  if(current) current.days.forEach(function(d){d.blocks.forEach(function(b){if(b.s.id===s.id) doneU+=doneUnits(d.key+"|"+b.s.id,b)})});
  var base=[0,0.25,0.5][s.ready]||0;
  var cov=clamp(base+(1-base)*(doneU/2)/nd,0,1), parts=[[cov,0.55]];
  var qs=state.scores.filter(function(x){return norm2(x.course)===norm2(s.name)}).slice(0,5);
  if(qs.length) parts.push([qs.reduce(function(a,x){return a+x.right/x.total},0)/qs.length,0.3]);
  var cs=state.cards.filter(function(c){return +c.sub===s.id});
  if(cs.length) parts.push([cs.reduce(function(a,c){return a+c.box/4},0)/cs.length,0.15]);
  var w=parts.reduce(function(a,p){return a+p[1]},0);
  return Math.round(parts.reduce(function(a,p){return a+p[0]*p[1]},0)/w*100);
}
function ringSvg(pct,color,size){
  var r=40, c=2*Math.PI*r;
  return '<div class="in"><svg viewBox="0 0 96 96" style="width:'+(size||96)+'px;height:'+(size||96)+'px"><circle class="bg" cx="48" cy="48" r="'+r+'"/><circle class="fg" cx="48" cy="48" r="'+r+'" stroke="var('+color+')" stroke-dasharray="'+c.toFixed(1)+'" stroke-dashoffset="'+c.toFixed(1)+'" data-off="'+(c*(1-pct/100)).toFixed(1)+'"/></svg><b>'+pct+'%</b></div>';
}
function animateRings(root){requestAnimationFrame(function(){requestAnimationFrame(function(){qa(".fg[data-off]",root).forEach(function(c){c.style.strokeDashoffset=c.dataset.off})})})}
function renderToday(){
  var l=L(), t=today(), tk=iso(t), h=new Date().getHours();
  $("demoBanner").hidden=!state.demo;
  $("greet").textContent=l.greet[h<12?0:h<21?1:2]+(state.lang==="en"?".":"،")+" "+dayFmt(t);
  var subs=current?current.subs:[], up=subs.filter(function(s){return diffDays(t,s.d)>=0}).sort(function(a,b){return a.d-b.d});
  if(up.length){
    var n=diffDays(t,up[0].d);
    $("countBig").textContent=n; $("countLbl").textContent=l.countFirst; $("countSub").textContent=l.countSub(up[0].name,dayFmt(up[0].d));
  }else{
    $("countBig").textContent="—"; $("countLbl").textContent=l.countNone; $("countSub").textContent="";
  }
  var day=current&&current.days.filter(function(d){return d.key===tk})[0], nu=$("nextUp");
  if(!current){
    nu.innerHTML='<div><p style="margin:0">'+esc(l.noPlan)+'</p></div><a class="btn primary" href="#plan">'+esc(l.build)+'</a>';
  }else{
    var next=day?day.blocks.filter(function(b){return !state.done[tk+"|"+b.s.id]})[0]:null;
    if(next) nu.innerHTML='<span class="sw" style="background:var('+next.s.color+')"></span><div><span class="soft small">'+esc(l.nextH)+'</span><h3>'+esc(next.s.name)+'</h3><span class="small">'+esc(l.ph[next.ph])+' · '+dur(next.u)+'</span></div><a class="btn primary" href="#focus" data-fsub="'+next.s.id+'"><svg><use href="#i-play"/></svg>'+esc(l.nextGo)+'</a>';
    else nu.innerHTML='<div><p style="margin:0">'+esc(day&&day.blocks.length?l.allDone:l.noStudy)+'</p></div><a class="btn" href="#review">'+esc(l.dueGo)+'</a>';
  }
  $("rings").innerHTML=state.subjects.filter(function(s){return s.name.trim()}).map(function(s,i){
    var pct=readiness(s), stc=pct>=75?0:pct>=45?1:2;
    return '<div class="ring">'+ringSvg(pct,HL[state.subjects.indexOf(s)%6],86)+'<span class="nm">'+esc(s.name)+'</span>'+(pct===0?'<span class="chip">'+esc(l.ready[0])+'</span>':'<span class="chip st'+stc+'">'+l.st[stc]+'</span>')+'</div>';
  }).join("")||'<p class="soft small">'+esc(l.noPlan)+'</p>';
  animateRings($("rings"));
  var lg=state.log[tk]||{m:0,s:0}, due=dueCards().length;
  $("kpis").innerHTML=[[streakN(),l.kStreak],[lg.m||0,l.kFocus],[state.cnt.sessions,l.kDone],[due,l.kCards]].map(function(k){return '<div class="kpi"><b>'+k[0]+'</b><small>'+esc(k[1])+'</small></div>'}).join("");
  $("todayList").innerHTML=day?(day.exams.map(function(s){return '<div class="exam-row">'+l.exam+esc(s.name)+'</div>'}).join("")+day.blocks.map(function(b,bi){return blockHtml(day,b,0,bi)}).join("")||'<p class="soft small" style="margin:0">'+esc(day.off?l.restDay:l.noStudy)+'</p>'):'<p class="soft small" style="margin:0">'+esc(l.noPlan)+'</p>';
  $("dueBox").innerHTML=due?'<p style="margin:0 0 10px">'+esc(l.cInfo(state.cards.length,due))+'</p><a class="btn sm primary" href="#review">'+esc(l.dueGo)+'</a>':'<p class="soft small" style="margin:0">'+esc(l.dueNone)+'</p>';
  $("quote").textContent=l.quotes[(t.getDate()+t.getMonth())%l.quotes.length];
  renderTodayExtras(); renderInsights();
}
onRoute.today=renderToday;
document.addEventListener("click",function(e){var a=e.target.closest("[data-fsub]"); if(a){fSubPending=+a.dataset.fsub}});
$("realBtn").onclick=function(){openOnb()};

/* ================= FOCUS ROOM ================= */
var PRESETS=[[25,5,15],[50,10,20],[90,15,25]], fSubPending=null;
var F={phase:"focus",left:25*60,total:25*60,running:false,end:0,tick:0,round:0,started:0};
var CIRC=2*Math.PI*86;
(function(){var g="";for(var i=0;i<60;i++){var a=i/60*Math.PI*2, r1=i%5?96:93, x1=100+Math.cos(a)*r1, y1=100+Math.sin(a)*r1, x2=100+Math.cos(a)*99, y2=100+Math.sin(a)*99; g+='<line x1="'+x1.toFixed(1)+'" y1="'+y1.toFixed(1)+'" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'"/>'} $("ticks").innerHTML=g; $("arc").setAttribute("stroke-dasharray",CIRC.toFixed(1))})();
function fPresetLen(ph){var p=PRESETS[state.fPreset]||PRESETS[0]; return (ph==="focus"?p[0]:ph==="break"?p[1]:p[2])*60}
function fmt(s){s=Math.max(0,Math.ceil(s)); return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function fLeftNow(){return F.running?(F.end-Date.now())/1000:F.left}
function fSubName(){var v=$("fSub").value, s=find(v); return s&&s.name.trim()?s.name.trim():L().fFree}
function renderFocusForm(){
  var l=L(), cur=fSubPending!=null?String(fSubPending):$("fSub").value;
  $("fSub").innerHTML='<option value="">'+esc(l.fFree)+'</option>'+state.subjects.filter(function(s){return s.name.trim()}).map(function(s){return '<option value="'+s.id+'">'+esc(s.name)+'</option>'}).join("");
  if(cur&&find(cur)) $("fSub").value=cur; fSubPending=null;
  $("fPreset").innerHTML=l.presets.map(function(p,i){return '<button type="button" data-p="'+i+'" aria-pressed="'+(i===state.fPreset)+'" class="num">'+p+'</button>'}).join("");
  $("sounds").innerHTML=l.sounds.map(function(s,i){return '<button type="button" class="snd" data-s="'+i+'" aria-pressed="'+(i===soundOn)+'"><svg><use href="#'+["i-mute","i-rain","i-wave","i-fire"][i]+'"/></svg>'+esc(s)+'</button>'}).join("");
  $("vol").value=state.vol;
  var lg=state.log[iso(today())]||{m:0};
  $("fStats").innerHTML='<div class="kpi"><b>'+(lg.m||0)+'</b><small>'+esc(l.fToday)+'</small></div><div class="kpi"><b>'+state.focusMin+'</b><small>'+esc(l.fTotal)+'</small></div>';
  fPaint();
}
function fPaint(){
  var l=L(), left=fLeftNow();
  $("fTime").textContent=fmt(left);
  $("arc").style.strokeDashoffset=(CIRC*(1-clamp(left/F.total,0,1))).toFixed(1);
  $("fPhase").textContent=F.phase==="focus"?l.phFocus:F.phase==="break"?l.phBreak:l.phLong;
  $("fSubName").textContent=F.phase==="focus"?fSubName():"";
  $("fStart").textContent=F.running?l.fPauseB:(F.left<F.total?l.fResumeB:l.fStartB);
  $("fDots").innerHTML=[0,1,2,3].map(function(i){return '<i class="'+(i<F.round%4||(F.round%4===0&&F.round>0&&F.phase==="long")?"on":"")+'"></i>'}).join("");
  var s=find($("fSub").value); $("room").style.setProperty("--room-accent",F.phase==="focus"?"var("+(s?subColor(s.id):"--hl4")+")":"var(--hl3)");
  updateMini();
}
function updateMini(){
  var show=F.running&&route!=="focus"; $("miniFocus").hidden=!show;
  if(show) $("miniTime").textContent=fmt(fLeftNow());
}
$("miniFocus").onclick=function(){location.hash="focus"};
var wake=null;
function fRun(){
  F.end=Date.now()+F.left*1000; F.running=true; if(!F.started) F.started=Date.now();
  clearInterval(F.tick); F.tick=setInterval(function(){fPaint(); prayCheck(); if(fLeftNow()<=0) fPhaseDone()},250);
  try{navigator.wakeLock&&navigator.wakeLock.request("screen").then(function(w){wake=w}).catch(function(){})}catch(e){}
  $("fTip").textContent=pick(F.phase==="focus"?L().tipsF:L().tipsB);
  fPaint();
}
function fPause(){F.left=fLeftNow(); F.running=false; clearInterval(F.tick); try{wake&&wake.release()}catch(e){} wake=null; fPaint()}
function logFocus(min){
  if(min<1) return;
  var name=fSubName(); state.focusMin+=min;
  if(!Array.isArray(state.focusHours)||state.focusHours.length!==24) state.focusHours=new Array(24).fill(0); state.focusHours[new Date().getHours()]+=min; dayLog().m+=min; state.focusBy[name]=(state.focusBy[name]||0)+min;
  markActive(); addXP(Math.round(min*1.2)); save();
}
function fSet(ph){F.phase=ph; F.total=F.left=fPresetLen(ph); F.started=0}
function fPhaseDone(){
  fPause(); chime(F.phase==="focus"?880:660);
  if(F.phase==="focus"){
    logFocus(Math.round(F.total/60)); F.round++;
    toast(L().focusDone(Math.round(F.total/60))); fSet(F.round%4===0?"long":"break");
  }else{toast(L().breakDone); fSet("focus")}
  renderFocusForm(); if(route==="today") renderToday();
}
function chime(f){
  try{var a=audio(), o=a.createOscillator(), g=a.createGain(); o.frequency.value=f; o.type="sine"; g.gain.setValueAtTime(0.25,a.currentTime); g.gain.exponentialRampToValueAtTime(0.001,a.currentTime+1.2); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime+1.25)}catch(e){}
}
$("fStart").onclick=function(){audio(); if(F.running) fPause(); else fRun()};
$("fReset").onclick=function(){
  if(F.phase==="focus"&&F.started){var el=Math.floor((F.total-fLeftNow())/60); if(el>=5) logFocus(el)}
  fPause(); fSet(F.phase); renderFocusForm();
};
$("fSkip").onclick=function(){
  if(F.phase==="focus"){var el=Math.floor((F.total-fLeftNow())/60); if(el>=5) logFocus(el); fPause(); F.round++; fSet(F.round%4===0?"long":"break")}
  else{fPause(); fSet("focus")}
  renderFocusForm();
};
$("fFull").onclick=function(){var r=$("room"); try{if(document.fullscreenElement) document.exitFullscreen(); else r.requestFullscreen().catch(function(){})}catch(e){}};
$("fPreset").addEventListener("click",function(e){var b=e.target.closest("[data-p]"); if(!b) return; state.fPreset=+b.dataset.p; save(); if(!F.running) fSet(F.phase); renderFocusForm()});
$("fSub").addEventListener("change",fPaint);

/* ambient sound, generated in the browser */
var AC=null, soundOn=0, sNodes=[], master=null;
function audio(){
  if(!AC){var C=window.AudioContext||window.webkitAudioContext; AC=new C(); master=AC.createGain(); master.gain.value=state.vol; master.connect(AC.destination)}
  if(AC.state==="suspended") AC.resume(); return AC;
}
function noiseBuf(kind){
  var a=audio(), n=a.sampleRate*4, b=a.createBuffer(1,n,a.sampleRate), d=b.getChannelData(0), last=0, p=[0,0,0,0,0,0,0];
  for(var i=0;i<n;i++){
    var w=Math.random()*2-1;
    if(kind==="brown"){last=(last+0.02*w)/1.02; d[i]=last*3.5}
    else{p[0]=0.99886*p[0]+w*0.0555179; p[1]=0.99332*p[1]+w*0.0750759; p[2]=0.969*p[2]+w*0.153852; p[3]=0.8665*p[3]+w*0.3104856; p[4]=0.55*p[4]+w*0.5329522; p[5]=-0.7616*p[5]-w*0.016898; d[i]=(p[0]+p[1]+p[2]+p[3]+p[4]+p[5]+p[6]+w*0.5362)*0.11; p[6]=w*0.115926}
  }
  return b;
}
function stopSound(){sNodes.forEach(function(n){try{n.stop?n.stop():n.disconnect()}catch(e){}}); sNodes=[]}
function playSound(i){
  stopSound(); soundOn=i; if(!i) return;
  var a=audio(), src=a.createBufferSource(); src.loop=true;
  if(i===1){src.buffer=noiseBuf("pink"); var hp=a.createBiquadFilter(); hp.type="highpass"; hp.frequency.value=500; var lp=a.createBiquadFilter(); lp.type="lowpass"; lp.frequency.value=7000; src.connect(hp); hp.connect(lp); lp.connect(master); sNodes.push(src,hp,lp)}
  else if(i===2){src.buffer=noiseBuf("brown"); var lp2=a.createBiquadFilter(); lp2.type="lowpass"; lp2.frequency.value=700; var g=a.createGain(); g.gain.value=0.5; var lfo=a.createOscillator(); lfo.frequency.value=0.09; var lg=a.createGain(); lg.gain.value=0.45; lfo.connect(lg); lg.connect(g.gain); src.connect(lp2); lp2.connect(g); g.connect(master); lfo.start(); sNodes.push(src,lp2,g,lfo,lg)}
  else{src.buffer=noiseBuf("brown"); var lp3=a.createBiquadFilter(); lp3.type="lowpass"; lp3.frequency.value=420; src.connect(lp3); lp3.connect(master); sNodes.push(src,lp3)}
  src.start();
}
$("sounds").addEventListener("click",function(e){var b=e.target.closest("[data-s]"); if(!b) return; playSound(+b.dataset.s); qa(".snd").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))})});
$("vol").addEventListener("input",function(){state.vol=+this.value; if(master) master.gain.value=state.vol; save()});
onRoute.focus=renderFocusForm;
/* ================= AI: COACH + TUTOR ================= */
var sample=null, sampleChecked=false, ctl=null, tts=null, dict=null;
function langRule(){return state.lang==="en"?"Write in English.":"اكتب بالعربية مع إبقاء المصطلحات العلمية بالإنجليزية بين قوسين."}
var PLAIN="\nPlain text only: no markdown symbols such as asterisks or heading marks.";
function errCopy(e){var l=L(), c=e&&e.code; return c==="rate_limited"?l.eRate:c==="invalid_json"?l.eJson:c==="auth"?l.aiBadKey:c==="refused"?l.aiRefused:c==="network"?(sample&&sample.local?l.laiNet:l.aiNet):c==="web_off"?l.uniWebOff:c==="lai_memory"?l.laiMem:c==="lai_unsupported"?l.laiNoSupport:c==="lai_later"?l.laiLaterMsg:l.eGen}
$("coachStop").onclick=function(){if(ctl) ctl.abort()};
$("coachBtn").onclick=function(){
  if(!sample||!current) return;
  var t=today(), out=$("coachOut"), btn=this, l=L();
  var list=current.subs.map(function(s){
    return "- "+s.name+": exam in "+diffDays(t,s.d)+" days; difficulty "+(s.diff+1)+"/3; preparation "+T.en.ready[s.ready]+"; estimated need "+r1(s.need)+" h; already studied "+r1(s.banked)+" h; scheduled "+s.got+" h; readiness "+readiness(find(s.id)||s)+"%";
  }).join("\n");
  var prompt="You are a study coach for a student. They study "+state.hours+" hours a day. Their courses and the plan an algorithm produced:\n"+list+
    "\n\nGive a precise analysis: 1) the biggest risk in this plan and why, 2) for each course, whether its scheduled hours are enough and exactly what to prioritise or cut, 3) three concrete changes that would improve the result most. Be specific and brief. "+langRule()+PLAIN;
  ctl=new AbortController(); btn.disabled=true; $("coachStop").hidden=false; out.textContent=l.thinking;
  sample(prompt,{signal:ctl.signal,onText:function(r){out.textContent=r.text}})
    .then(function(r){out.textContent=r.text})
    .catch(function(e){
      var kept=e&&e.text?e.text:"";
      if(e&&e.code==="cancelled"){out.textContent=kept; return}
      if(e&&e.code==="not_granted"){tutorOff(); return}
      out.textContent=(kept?kept+"\n\n":"")+errCopy(e);
    })
    .then(function(){btn.disabled=false; $("coachStop").hidden=true});
};

/* ---------- reading PDF, Word, PowerPoint and Excel files in the browser ---------- */
var CDN=IS_WEB?"vendor/":"https://cdnjs.cloudflare.com/ajax/libs/";
function lib(p){return IS_WEB?CDN+p.split("/").pop():CDN+p}
function loadScript(src){return new Promise(function(res,rej){var s=document.createElement("script"); s.src=src; s.onload=res; s.onerror=function(){rej(new Error("load"))}; document.head.appendChild(s)})}
function xmlText(x){return x.replace(/<[^>]+>/g,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,function(m,n){return String.fromCharCode(+n)}).replace(/&amp;/g,"&")}
async function readPdf(buf){
  if(!window.pdfjsLib){await loadScript(lib("pdf.js/3.11.174/pdf.worker.min.js")); await loadScript(lib("pdf.js/3.11.174/pdf.min.js"))}
  window.pdfjsLib.GlobalWorkerOptions.workerSrc=lib("pdf.js/3.11.174/pdf.worker.min.js");
  var doc=await window.pdfjsLib.getDocument({data:buf,isEvalSupported:false}).promise, out=[];
  for(var i=1;i<=Math.min(doc.numPages,80);i++){var page=await doc.getPage(i), tc=await page.getTextContent(); out.push(tc.items.map(function(it){return it.str+(it.hasEOL?"\n":" ")}).join(""))}
  return out.join("\n\n");
}
async function readZip(buf,ext){
  if(!window.JSZip) await loadScript(lib("jszip/3.10.1/jszip.min.js"));
  var zip=await window.JSZip.loadAsync(buf);
  function num(n){return +(n.match(/(\d+)\.xml$/)||[0,0])[1]}
  if(ext==="docx"){var f=zip.file("word/document.xml"); if(!f) return ""; return xmlText((await f.async("string")).replace(/<\/w:p>/g,"\n").replace(/<w:tab\/>/g,"\t"))}
  if(ext==="pptx"){
    var names=Object.keys(zip.files).filter(function(n){return /^ppt\/slides\/slide\d+\.xml$/.test(n)}).sort(function(a,b){return num(a)-num(b)}), parts=[];
    for(var i=0;i<names.length;i++){var x=await zip.file(names[i]).async("string"); parts.push("["+(i+1)+"]\n"+xmlText(x.replace(/<\/a:p>/g,"\n")).trim())}
    return parts.join("\n\n");
  }
  var shared=[], sf=zip.file("xl/sharedStrings.xml");
  if(sf) shared=((await sf.async("string")).match(/<si>[\s\S]*?<\/si>/g)||[]).map(xmlText);
  var sheets=Object.keys(zip.files).filter(function(n){return /^xl\/worksheets\/sheet\d+\.xml$/.test(n)}).sort(function(a,b){return num(a)-num(b)}), rowsOut=[];
  for(var k=0;k<sheets.length;k++){
    var sx=await zip.file(sheets[k]).async("string"), rows=sx.match(/<row[\s\S]*?<\/row>/g)||[];
    rows.slice(0,400).forEach(function(r){
      var cells=(r.match(/<c[\s>][\s\S]*?<\/c>|<c[^>]*\/>/g)||[]).map(function(c){
        var v=(c.match(/<v>([\s\S]*?)<\/v>/)||[])[1], inl=(c.match(/<t[^>]*>([\s\S]*?)<\/t>/)||[])[1];
        if(/t="s"/.test(c)&&v!==undefined) return shared[+v]||"";
        return xmlText(v!==undefined?v:(inl||""));
      }).filter(function(v){return v!==""});
      if(cells.length) rowsOut.push(cells.join(" | "));
    });
  }
  return rowsOut.join("\n");
}
async function readFile(file){
  var ext=(file.name.split(".").pop()||"").toLowerCase();
  if(ext==="txt"||ext==="md"||ext==="csv") return await file.text();
  if(ext==="pdf") return await readPdf(await file.arrayBuffer());
  if(ext==="docx"||ext==="pptx"||ext==="xlsx") return await readZip(await file.arrayBuffer(),ext);
  throw {old:true};
}
$("tFile").addEventListener("change",async function(){
  var files=[].slice.call(this.files||[]), msg=$("fileMsg"), l=L(), lines=[];
  for(var i=0;i<files.length;i++){
    var f=files[i]; if(f.size>25*1024*1024){lines.push(l.fileBig(f.name)); continue}
    msg.textContent=lines.concat(l.reading(f.name)).join(" ");
    try{
      var text=(await readFile(f)).replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
      if(text.length<20) lines.push(l.readEmpty(f.name));
      else{var box=$("tNotes"); box.value=(box.value?box.value+"\n\n":"")+"=== "+f.name+" ===\n"+text; lines.push(l.readOk(f.name,text.length))}
    }catch(e){lines.push(e&&e.old?l.readOld(f.name):l.readFail(f.name))}
  }
  msg.textContent=lines.join(" "); this.value="";
});

/* ---------- tutor ---------- */
var turns=[], tctl=null, quizData=null, lastMode="";
function tErr(msg){var e=$("tError"); e.textContent=msg||""; e.hidden=!msg}
function renderTools(){
  var l=L(), keys=["explain","summary","quiz","map","cards","feynman"], ai={explain:1,map:1,cards:1,feynman:1};
  $("tools").innerHTML=keys.map(function(k,i){
    return '<button type="button" class="tool'+(ai[k]?" ai-only":"")+'" data-mode="'+k+'"><i style="background:var('+HL[i]+')"></i><b>'+esc(l.tools[k][0])+'</b><small>'+esc(l.tools[k][1])+'</small></button>';
  }).join("");
}
function tutorBase(){
  var m=$("tMajor").value.trim(), c=$("tCourse").value.trim(), t=$("tTopic").value.trim(), n=$("tNotes").value.trim();
  if(!c||!t){tErr(L().eTopic); return null}
  var sc=$("tSchool").value.trim(), lv=(state.tutor||{}).level==="school";
  state.tutor=Object.assign(state.tutor||{},{major:m,course:c,topic:t,school:sc}); save();
  return (lv?"You are an expert school teacher teaching a school student":"You are an expert university lecturer teaching a university student")+(sc?" at "+sc:"")+(m?(lv?", grade or track: ":", majoring in ")+m:"")+". Match the level, curriculum and exam style of that institution and country when you know them, and say so briefly when you are unsure of them. Rely on the standard, widely used textbooks and references for this subject, be exact with definitions, formulas and numbers, and if you are not sure of a fact, say so instead of guessing.\nCourse: "+c+"\nTopic: "+t+
    (n?"\n\nThis is the student's own course material. Base everything on it first and stay within it:\n"+n.slice(0,40000):"")+"\n\n";
}
function busy(on){
  qa("#tutor [data-mode]").forEach(function(b){b.disabled=on});
  $("tAskBtn").disabled=on; $("feyGo").disabled=on; $("tStop").hidden=!on;
}
function panel(title){
  $("tutorPanel").hidden=false; $("panelTitle").textContent=title; $("tutorOut").textContent=""; $("tutorExtra").innerHTML=""; $("askRow").hidden=true; $("ttsBtn").hidden=true;
  stopTts();
}
function stream(){
  var out=$("tutorOut"); tctl=new AbortController(); busy(true); tErr(""); out.textContent=L().tThinking;
  sample(turns,{signal:tctl.signal,cache:false,onText:function(r){out.textContent=r.text}})
    .then(function(r){out.textContent=r.text; turns.push({role:"assistant",content:r.text}); $("askRow").hidden=false; $("ttsBtn").hidden=!tts})
    .catch(function(e){
      var kept=e&&e.text?e.text:""; out.textContent=kept;
      if(kept){turns.push({role:"assistant",content:kept}); $("askRow").hidden=false} else turns.pop();
      if(e&&e.code==="not_granted"){tutorOff(); return}
      if(!e||e.code!=="cancelled") tErr(errCopy(e));
    })
    .then(function(){busy(false)});
}
function teach(kind,extraTopic){
  var base=tutorBase(); if(!base) return;
  var l=L(); panel(kind==="explain"?l.tools.explain[0]:l.tools.summary[0]); $("quiz").innerHTML=""; quizData=null; $("feyBox").hidden=true;
  var ask=kind==="explain"
    ?"Teach "+(extraTopic?"this part of the topic: \""+extraTopic+"\"":"this topic")+" step by step from the ground up: start with the big idea in two lines, then ordered numbered steps, a worked example for every important idea, then the common mistakes students make in exams, and finish with one question that checks my understanding."
    :"Write a focused revision summary for the exam: core definitions, laws or rules, key comparisons, then the points most often examined on this topic at this level.";
  turns=[{role:"user",content:base+ask+" End with two or three well-known textbooks or references on this topic, naming only ones you are certain exist. "+langRule()+PLAIN}];
  $("tutorPanel").scrollIntoView({behavior:"smooth",block:"start"});
  stream();
}

/* ---------- quiz and timed exam: six question types, shaped by the student's university exams ---------- */
var examTimer=0, QTYPES=["mcq","tf","fill","match","order","short"];
/* how many of each type for each kind of exam (the free on-device model gets a lighter set) */
var QMIX={quick:{mcq:3,tf:1,fill:1,match:1,order:1,short:1},first:{mcq:5,tf:2,fill:2,match:1,order:1,short:1},second:{mcq:5,tf:2,fill:2,match:1,order:1,short:1},final:{mcq:6,tf:3,fill:2,match:2,order:1,short:2}};
var QMIX_LOCAL={quick:{mcq:1,tf:1,fill:1,match:1,order:1,short:1},first:{mcq:3,tf:2,fill:1,match:1,order:1,short:1},second:{mcq:3,tf:2,fill:1,match:1,order:1,short:1},final:{mcq:4,tf:2,fill:2,match:1,order:1,short:1}};
function examKind(){var v=$("examType")?$("examType").value:"quick"; return QMIX[v]?v:"quick"}
function examBrief(kind){
  var s=uniSys(), part=s&&s.assess.filter(function(a){return a.k===kind})[0], uni=state.uni&&state.uni.uname?state.uni.uname:"";
  if(kind==="first"||kind==="second") return "This is a practice version of the student's "+(kind==="first"?"first":"second")+" written test"+(part?" ("+part.w+"% of the course grade, held in week "+part.weeks+" of the semester"+(uni?" at "+uni:"")+")":"")+": cover the material taught up to that point and mix recall with application. ";
  if(kind==="final") return "This is a practice version of the student's comprehensive written final exam"+(part?" ("+part.w+"% of the course grade"+(uni?" at "+uni:"")+")":"")+": cover the whole course, with more analytical and applied questions. ";
  return "";
}
/* ---------- the free on-device model: a glossary first, then the quiz is built from it ----------
   A small model drifts off-topic and makes mistakes when asked for a long JSON quiz. Asked for one simple,
   on-topic thing (the topic's key terms with short definitions, and the steps of its main procedure), it is
   accurate and fast. The app then builds all six question types from that list, so every question is about
   the topic, every wrong option is a real definition from the same topic, and every answer is known. */
/* A small model follows a worked example far better than abstract instructions, and knows academic subjects best
   in English: a short conversation with one solved example asks for the topic's glossary in English. Real runs
   showed its translations to Arabic spoil correct content, so terms stay in English (as most university courses
   in these fields are taught) inside Arabic question frames. */
function glossaryPrompt(kind,en){
  var t=en||state.tutor||{}, n=$("tNotes").value.trim(), all=kind==="final";
  return [
    {role:"user",content:"Course: Biology. Topic: The cell.\nIn English, list the 6 most important terms of this topic, one per line as \"term: definition\", then a line STEPS, then the 3 steps of its main process in order."},
    {role:"assistant",content:"## Key terms of The cell (Biology)\n1. Cell membrane: the layer around the cell that controls what enters and leaves.\n2. Nucleus: the organelle that holds the genetic material and controls the cell.\n3. Mitochondrion: the organelle that produces the cell's energy.\n4. Ribosome: the organelle that makes proteins.\n5. Cytoplasm: the jelly-like fluid that fills the cell and holds the organelles.\n6. Chromosome: a long strand of DNA that carries the cell's genes.\nSTEPS\n1. The genetic material is copied\n2. The nucleus divides\n3. The cytoplasm divides"},
    {role:"user",content:"Course: "+(t.course||"")+". Topic: "+(t.topic||"")+"."+(n?"\nUse these notes:\n"+n.slice(0,2500):"")+"\nIn English, list the 6 most important terms of this topic"+(all?" across the whole course":"")+", one per line as \"term: definition\", then a line STEPS, then the 4 steps of its main procedure in order. Write nothing else."}
  ];
}
/* The course and topic as the student typed them (often Arabic), in English: a tiny call with one example.
   The glossary request is then all English, and the reply starts with the topic's name (prefill). */
var AR_RE=/[\u0600-\u06FF]/;
function topicInEnglish(){
  var t=state.tutor||{}, c=String(t.course||"").trim(), p=String(t.topic||"").trim();
  if(!AR_RE.test(c+p)) return Promise.resolve({course:c,topic:p});
  return sample([
    {role:"user",content:"Translate this study course and topic to English. Reply only as: Course | Topic\nالأحياء | الخلية"},
    {role:"assistant",content:"Biology | The cell"},
    {role:"user",content:"Translate this study course and topic to English. Reply only as: Course | Topic\n"+(c||"-")+" | "+(p||c)}
  ],{precise:true,maxTokens:24,signal:tctl.signal,cache:false}).then(function(r){
    var bits=String(r.text||"").split("\n")[0].replace(/[*"`]/g,"").split("|").map(function(x){return x.trim()});
    function ok(x){return x&&x.length<=80&&!AR_RE.test(x)&&/[a-z]/i.test(x)}
    return {course:ok(bits[0])?bits[0]:c, topic:ok(bits[1])?bits[1]:p};
  }).catch(function(e){if(e&&e.code==="cancelled") throw e; return {course:c,topic:p}});
}
function delatex(x){return String(x||"").replace(/\$+([^$]*)\$+/g,function(m,t){return t.replace(/\\alpha/g,"α").replace(/\\beta/g,"β").replace(/\\mu/g,"μ").replace(/\\sigma/g,"σ").replace(/[_{}\\]/g,"")})}
function cleanBit(x){return delatex(x).replace(/\*\*|__|`/g,"").replace(/^[\s\-–•*\d.)٠-٩]+/,"").replace(/\s+/g," ").trim()}
function firstSentence(x){var m=String(x).match(/^(.{20,}?[.;؛])\s/); return (m?m[1]:String(x)).replace(/[.;؛]$/,"").trim()}
function parseGlossary(text){
  var pairs=[], steps=[], seen={}, inSteps=false, pending="";
  String(text||"").split(/\n+/).forEach(function(line){
    var raw=line.trim(); if(!raw||/^#/.test(raw)) return;   // markdown headings are not terms
    // a term alone on its line, then its definition on the next line
    if(pending&&!/[:：]/.test(raw)&&!/^(الخطوات|steps)/i.test(raw)&&raw.split(" ").length>=3){raw=pending+": "+raw; pending=""}
    if(/^[#*\s]*(الخطوات|steps)\s*[*]*\s*$/i.test(raw.replace(/[:：]/g,""))){inSteps=true; return}   // (\b does not work next to Arabic letters)
    if(inSteps){var m=raw.match(/^[\s*]*[\d٠-٩]+\s*[.)\-–:]\s*(.+)$/); if(m){var st=cleanBit(m[1]), c=st.search(/[:：]/); if(c>=6&&st.slice(0,c).split(" ").length>=2) st=st.slice(0,c).trim(); if(st.length>=4&&steps.indexOf(st)<0) steps.push(st.slice(0,120))} return}
    // "term: definition", "term - definition", "term – definition", or a bold term followed by its definition
    var i=raw.search(/[:：]/), sep=1;
    if(i<1){var m2=raw.match(/^(.{2,60}?)\s+[-–—]\s+/); if(m2){i=m2[1].length; sep=m2[0].length-m2[1].length}}
    if(i<1){var m3=raw.match(/^\s*[\d.)\-*•\s]*\*\*([^*]{2,60})\*\*\s*(.+)$/); if(m3){raw=m3[1]+": "+m3[2]; i=m3[1].length; sep=1}}
    if(i<1){pending=cleanBit(raw); return}
    var term=cleanBit(raw.slice(0,i)), def=firstSentence(cleanBit(raw.slice(i+sep)));
    if(!def&&term){pending=term; return}
    var tw=term.split(" ").length, dw=def.split(" ").length, k=normAns(term);
    if(!term||!def||tw>6||dw<3||seen[k]||isPlaceholder(term)||/^(المصطلح|term|terms|definition|التعريف|المصطلحات)$/i.test(term)||/\b(topic|course)\b|الموضوع|المادة/i.test(term)) return;
    seen[k]=1; pairs.push([term.slice(0,80),def.slice(0,240)]);
  });
  return {pairs:pairs.slice(0,10),steps:steps.slice(0,6)};
}
function quizFromGlossary(g,mix){
  var l=L(), P=g.pairs, used=0, qs=[], topic=(state.tutor||{}).topic||"";
  function next(){return P[(used++)%P.length]}
  function others(pair,n,idx){return P.filter(function(p){return p!==pair}).sort(function(){return Math.random()-0.5}).slice(0,n).map(function(p){return p[idx]})}
  for(var a=0;a<(mix.mcq||0);a++){
    var p=next(), reverse=a%2===1, wrong=others(p,3,reverse?0:1); if(wrong.length<2) break;
    var right=reverse?p[0]:p[1], opts=wrong.concat([right]).sort(function(){return Math.random()-0.5});
    qs.push({t:"mcq",q:reverse?l.gqWhichTerm(p[1]):l.gqMeaning(p[0]),options:opts,answer:opts.indexOf(right),why:p[0]+": "+p[1]});
  }
  for(var b=0;b<(mix.tf||0);b++){
    var q=next(), truth=Math.random()<0.5, wd=others(q,1,1)[0];
    if(!wd) truth=true;
    qs.push({t:"tf",q:l.gqTf(q[0],truth?q[1]:wd),answer:truth,why:truth?"":l.bRight+" "+q[0]+": "+q[1]});
  }
  for(var c=0;c<(mix.fill||0);c++){var f=next(); qs.push({t:"fill",q:l.gqFill(f[1]),answer:f[0],why:f[0]+": "+f[1]})}
  for(var d=0;d<(mix.match||0)&&P.length>=3;d++){
    var start=(used+d*3)%P.length, set=[]; for(var e=0;e<Math.min(4,P.length);e++) set.push(P[(start+e)%P.length]);
    qs.push({t:"match",q:l.gqMatch,pairs:set.map(function(x){return [x[0],x[1]]}),why:""});
  }
  if((mix.order||0)&&g.steps.length>=3) qs.push({t:"order",q:l.gqOrder(topic),items:g.steps.slice(0,5),why:""});
  for(var s=0;s<(mix.short||0);s++){var h=next(); qs.push({t:"short",q:l.gqShort(h[0]),answer:h[1],keys:keyWords(h[1]),why:""})}
  return qs.map(normQ).filter(Boolean);
}
function localQuiz(kind){
  var box=$("quiz"), l=L(), mix=QMIX_LOCAL[kind];
  tctl=new AbortController(); busy(true); tErr(""); $("tutorPanel").hidden=true; $("feyBox").hidden=true;
  box.innerHTML='<div class="sheet" style="margin-top:16px"><p class="soft" style="margin:0" id="gqStatus">'+esc(l.gqStep1)+'</p></div>';
  function status(x){var st=$("gqStatus"); if(st) st.textContent=x}
  function dbg(label,text,g){try{if(localStorage.getItem("younis.debug")==="1") console.info("[younis quiz] "+label+":\n"+text+"\n[younis quiz] parsed: "+JSON.stringify(g))}catch(x){}}
  var sys="You are an expert, precise university lecturer. You always answer in English, in exactly the format asked.";
  var en=null;
  function head(){return "## Key terms of "+(en.topic||en.course)+(en.course&&en.topic?" ("+en.course+")":"")+"\n"}
  function ask(){
    var start=head()+"1. ";
    return sample(glossaryPrompt(kind,en),{system:sys,precise:true,prefill:start,signal:tctl.signal,cache:false,onText:function(r){var g=parseGlossary(r.text); status(l.gqProgress(g.pairs.length,g.steps.length))}})
      .then(function(r){var g=parseGlossary(r.text); dbg("glossary reply",r.text,g); return g});
  }
  /* The small model tends to stop at 4 terms whatever number is asked. Its reply is restarted with the terms it
     wrote and the next number ("5. "), so it has to add terms on the same topic: a short call (~2 lines). */
  function more(g){
    if(g.pairs.length>=6) return g;
    var start=head()+g.pairs.map(function(p,i){return (i+1)+". "+p[0]+": "+p[1]}).join("\n")+"\n"+(g.pairs.length+1)+". ";
    return sample(glossaryPrompt(kind,en),{system:sys,precise:true,prefill:start,maxTokens:60*(6-g.pairs.length),signal:tctl.signal,cache:false,
      onText:function(r){status(l.gqProgress(parseGlossary(r.text).pairs.length,g.steps.length))}})
      .then(function(r){var g2=parseGlossary(r.text); dbg("more terms",r.text,g2); return g2.pairs.length>g.pairs.length?{pairs:g2.pairs.slice(0,6),steps:g.steps.length>=3?g.steps:g2.steps}:g})
      .catch(function(e){if(e&&e.code==="cancelled") throw e; return g});
  }
  topicInEnglish().then(function(x){en=x; return ask()}).then(function(g){
    if(g.pairs.length>=4) return g;
    status(l.gqStep1);   // a reply that is not a usable list: ask once more
    return ask().then(function(g2){if(g2.pairs.length<4) throw {code:"invalid_json"}; return g2});
  }).then(more).then(function(g){
    var qs=quizFromGlossary(g,mix);
    if(qs.length<3) throw {code:"invalid_json"};
    startQuiz(qs,kind);
  }).catch(function(e){
    box.innerHTML=""; if(e&&e.code==="cancelled") return;
    if($("tNotes").value.trim().length>200&&basicQuiz(true)) return;
    tErr(errCopy(e));
  }).then(function(){busy(false)});
}
function runQuiz(base){
  if(sample&&sample.local) return localQuiz(examKind());   // the free model: glossary first, quiz built by the app
  var box=$("quiz"), kind=examKind(), mix=(sample&&sample.local?QMIX_LOCAL:QMIX)[kind];
  tctl=new AbortController(); busy(true); tErr(""); $("tutorPanel").hidden=true; $("feyBox").hidden=true;
  box.innerHTML='<div class="sheet" style="margin-top:16px"><p class="soft" style="margin:0">'+L().qWriting+'</p></div>';
  var want=Object.keys(mix).map(function(t){return mix[t]+" "+t}).join(", ");
  var prompt=base+examBrief(kind)+"Write a varied quiz in the style of "+(state.tutor.level==="school"?"school":"university")+" exams with these question types: "+want+". Order from easy to hard; at least half applied or analytical. "+
    (state.lang==="en"?"Write everything in English.":"اكتب الأسئلة والإجابات والشرح بالعربية مع إبقاء المصطلحات العلمية بالإنجليزية بين قوسين.")+
    "\nReturn JSON only, with no other text. Replace every <...> with real content about the topic; never copy the placeholders:\n{\"questions\":["+
    "{\"type\":\"mcq\",\"q\":\"<question>\",\"options\":[\"<option>\",\"<option>\",\"<option>\",\"<option>\"],\"answer\":<index of the correct option>,\"why\":\"<reason>\"},"+
    "{\"type\":\"tf\",\"q\":\"<statement>\",\"answer\":<true or false>,\"why\":\"<reason>\"},"+
    "{\"type\":\"fill\",\"q\":\"<sentence with ____ in place of one key term>\",\"answer\":\"<the missing term>\",\"why\":\"<reason>\"},"+
    "{\"type\":\"match\",\"q\":\"<instruction>\",\"pairs\":[[\"<term>\",\"<its meaning>\"],[\"<term>\",\"<its meaning>\"],[\"<term>\",\"<its meaning>\"]],\"why\":\"<reason>\"},"+
    "{\"type\":\"order\",\"q\":\"<instruction>\",\"items\":[\"<first real step>\",\"<second real step>\",\"<third real step>\",\"<fourth real step>\"],\"why\":\"<reason>\"},"+
    "{\"type\":\"short\",\"q\":\"<question answered in one or two sentences>\",\"answer\":\"<model answer>\",\"keys\":[\"<key word>\",\"<key word>\"],\"why\":\"<reason>\"}]}"+
    "\nFor mcq, answer is the index of the correct option (0-3); spread correct answers across positions, with convincing wrong options. For order, list items in the correct order (they are shuffled for the student). For fill, the answer is one or two words. Before fixing each answer, solve the question yourself and confirm it is correct.";
  var sys=state.lang==="en"?"You write exam questions in English.":"أنت تكتب أسئلة امتحانات جامعية باللغة العربية الفصحى. اكتب كل الأسئلة والخيارات والإجابات والشرح بالعربية، وضع المصطلح العلمي بالإنجليزية بين قوسين عند أول ذكر له.";
  sample.json(prompt,{system:sys,signal:tctl.signal,cache:false,modelTier:"complex"})
    .then(function(d){
      var qs=(d&&Array.isArray(d.questions)?d.questions:[]).map(normQ).filter(Boolean);
      if(qs.length<3) throw {code:"invalid_json"};
      startQuiz(qs,kind);
    })
    .catch(function(e){
      box.innerHTML=""; if(e&&e.code==="not_granted"){tutorOff(); return}
      if(e&&e.code==="cancelled") return;
      if($("tNotes").value.trim().length>200&&basicQuiz(true)) return;   // the exact local generator, from the student's own file
      tErr(errCopy(e));
    })
    .then(function(){busy(false)});
}
/* Accept only well-formed questions, whatever the model wrote. */
function qs_(x,max){return typeof x==="string"?x.replace(/\s+/g," ").trim().slice(0,max||400):(typeof x==="number"?String(x):"")}
function isPlaceholder(x){return /<[^>]{1,40}>/.test(x)||/^(step|item|term|meaning|option|question|statement|answer|reason)\s*\d*\.?$/i.test(String(x).trim())||/^(a|b|c|d)$/i.test(String(x).trim())}
function normQ(q){
  if(!q||typeof q!=="object") return null;
  if(JSON.stringify(q).match(/<[^>]{1,40}>|"step \d/i)) return null;
  var ty=q.type||q.t, t=QTYPES.indexOf(ty)>=0?ty:(Array.isArray(q.options)?"mcq":""), o={t:t,q:qs_(q.q,600),why:qs_(q.why,600)};
  if(!o.q) return null;
  if(t==="mcq"){o.options=(Array.isArray(q.options)?q.options:[]).map(function(x){return qs_(x,300)}).filter(function(x){return x&&!isPlaceholder(x)}).slice(0,6); o.answer=+q.answer; return o.options.length>=2&&o.answer>=0&&o.answer<o.options.length?o:null}
  if(t==="tf"){var a=q.answer; o.answer=a===true||a==="true"||a===1||/^(صح|صحيح|نعم|true|t)$/i.test(String(a)); if(!(a===true||a===false||/^(true|false|صح|صحيح|خطأ|خطا|نعم|لا|0|1)$/i.test(String(a)))) return null; return o}
  if(t==="fill"){o.answer=qs_(q.answer,80); if(!o.answer) return null; if(!/_{2,}|…|\.\.\./.test(o.q)) o.q+=" ____"; return o}
  if(t==="match"){var seenL={}, seenR={}; o.pairs=(Array.isArray(q.pairs)?q.pairs:[]).map(function(p){return Array.isArray(p)?[qs_(p[0],160),qs_(p[1],240)]:null}).filter(function(p){
      if(!p||!p[0]||!p[1]||isPlaceholder(p[0])) return false; var a=normAns(p[0]), b=normAns(p[1]); if(seenL[a]||seenR[b]||a===b) return false; seenL[a]=seenR[b]=1; return true;   // no repeated terms or meanings
    }).slice(0,5); return o.pairs.length>=2?o:null}
  if(t==="order"){var seenO={}; q.items=(Array.isArray(q.items)?q.items:[]).filter(function(x){var k=normAns(x); if(!k||seenO[k]) return false; seenO[k]=1; return true})}
  if(t==="order"){o.items=(Array.isArray(q.items)?q.items:[]).map(function(x){return qs_(x,200)}).filter(function(x){return x&&!isPlaceholder(x)}).slice(0,6); return o.items.length>=3?o:null}
  if(t==="short"){o.answer=qs_(q.answer,600); if(!o.answer) return null; o.keys=(Array.isArray(q.keys)?q.keys:[]).map(function(x){return qs_(x,60)}).filter(Boolean).slice(0,6); if(!o.keys.length) o.keys=keyWords(o.answer); return o}
  return null;
}
function keyWords(s){var seen={}; return (s.match(/[\p{L}\p{N}]+/gu)||[]).map(normW).filter(function(w){if(w.length<4||STOP[w]||seen[w]) return false; seen[w]=1; return true}).slice(0,4)}
function shuffled(n){var a=[]; for(var i=0;i<n;i++) a.push(i); for(var j=n-1;j>0;j--){var k=Math.floor(Math.random()*(j+1)), t=a[j]; a[j]=a[k]; a[k]=t} return a}
function startQuiz(qs,kind){
  qs.forEach(function(q){q.t=q.t||"mcq"; if(q.t==="match") q.mix=shuffled(q.pairs.length); if(q.t==="order"){var m=shuffled(q.items.length); if(m.every(function(v,i){return v===i})) m.reverse(); q.mix=m}});
  quizData=qs; quizData.graded=false; quizData.course=state.tutor.course; quizData.topic=state.tutor.topic; quizData.kind=kind||"quick";
  quizData.timed=$("examMode").checked&&!!sample; quizData.secs=(+$("examMin").value||15)*60; quizData.end=Date.now()+quizData.secs*1000;
  renderQuiz(); $("quiz").scrollIntoView({behavior:"smooth",block:"start"});
  clearInterval(examTimer);
  if(quizData.timed) examTimer=setInterval(function(){
    var left=(quizData.end-Date.now())/1000, el=$("examLeft");
    if(!el||quizData.graded){clearInterval(examTimer); return}
    el.textContent=fmt(left); $("examBar").style.width=clamp(left/quizData.secs*100,0,100)+"%";
    if(left<=0){clearInterval(examTimer); gradeQuiz(true)}
  },250);
}
function qBody(q,i){
  var l=L();
  if(q.t==="mcq") return q.options.map(function(o,k){return '<label class="opt"><input type="radio" name="q'+i+'" value="'+k+'"><span>'+esc(o)+'</span></label>'}).join("");
  if(q.t==="tf") return '<div class="tfrow">'+[[1,l.qTrue],[0,l.qFalse]].map(function(x){return '<label class="opt"><input type="radio" name="q'+i+'" value="'+x[0]+'"><span>'+esc(x[1])+'</span></label>'}).join("")+'</div>';
  if(q.t==="fill") return '<input type="text" class="qin" data-qi="'+i+'" autocomplete="off" aria-label="'+esc(l.qYour)+'" placeholder="'+esc(l.qYour)+'">';
  if(q.t==="short") return '<textarea class="qin" data-qi="'+i+'" rows="3" aria-label="'+esc(l.qYour)+'" placeholder="'+esc(l.qShortP)+'"></textarea>';
  if(q.t==="match") return q.pairs.map(function(p,j){
    return '<div class="mrow"><span>'+esc(p[0])+'</span><select data-qi="'+i+'" data-mj="'+j+'" aria-label="'+esc(p[0])+'"><option value="">—</option>'+q.mix.map(function(r){return '<option value="'+r+'">'+esc(q.pairs[r][1])+'</option>'}).join("")+'</select></div>';
  }).join("");
  if(q.t==="order") return q.mix.map(function(r,j){
    return '<div class="mrow"><select data-qi="'+i+'" data-oj="'+r+'" aria-label="'+esc(l.qPos+": "+q.items[r])+'"><option value="">#</option>'+q.items.map(function(x,n){return '<option value="'+n+'">'+(n+1)+'</option>'}).join("")+'</select><span>'+esc(q.items[r])+'</span></div>';
  }).join("");
  return "";
}
function renderQuiz(){
  if(!quizData||quizData.graded) return;
  var l=L(), kindLbl=quizData.kind&&quizData.kind!=="quick"?examLabel(quizData.kind):"";
  $("quiz").innerHTML='<div class="sheet" style="margin-top:16px"><h3>'+esc(kindLbl||l.quizH)+(quizData.course?' · '+esc(quizData.course):'')+'</h3>'+
    (quizData.timed?'<div class="timerbar"><span class="num" id="examLeft">'+fmt(quizData.secs)+'</span><div class="progress"><i id="examBar" style="width:100%;background:var(--hl1)"></i></div></div>':'')+
    quizData.map(function(q,i){
      return '<fieldset class="q" data-qt="'+q.t+'"><legend>'+(i+1)+". "+esc(q.q)+' <span class="qtag">'+esc(l.qType[q.t])+'</span></legend>'+qBody(q,i)+'<p class="why" hidden></p></fieldset>';
    }).join("")+'<button class="btn primary" type="button" id="gradeBtn" style="margin-top:10px">'+l.grade+'</button><p class="score" id="scoreOut"></p><p class="soft small" id="scoreNote"></p></div>';
}
/* compare typed answers kindly: no diacritics, alef forms, "al-", punctuation or case; one typo allowed in long words */
function normAns(s){return String(s||"").split(/\s+/).map(normW).join(" ").replace(/[^\p{L}\p{N} ]/gu,"").replace(/\s+/g," ").trim()}
function near(a,b){
  if(a===b) return true; if(Math.min(a.length,b.length)<5||Math.abs(a.length-b.length)>1) return false;
  var d=0, i=0, j=0; while(i<a.length&&j<b.length){if(a[i]===b[j]){i++; j++; continue} if(++d>1) return false; if(a.length>b.length) i++; else if(b.length>a.length) j++; else{i++; j++}}
  return d+(a.length-i)+(b.length-j)<=1;
}
function checkQ(q,fs){
  var l=L(), r={ok:false,you:"—",right:""};
  if(q.t==="mcq"||q.t==="tf"){
    var picked=fs.querySelector("input:checked"), v=picked?+picked.value:null, ans=q.t==="tf"?(q.answer?1:0):q.answer;
    qa(".opt",fs).forEach(function(o){var x=+o.querySelector("input").value; if(x===ans) o.classList.add("right"); else if(v===x) o.classList.add("wrong"); o.querySelector("input").disabled=true});
    r.ok=v===ans; r.you=v===null?"—":(q.t==="tf"?(v?l.qTrue:l.qFalse):q.options[v]); r.right=q.t==="tf"?(q.answer?l.qTrue:l.qFalse):q.options[q.answer];
  }else if(q.t==="fill"||q.t==="short"){
    var inp=fs.querySelector(".qin"), val=inp.value.trim(); inp.disabled=true; r.you=val||"—"; r.right=q.answer;
    if(q.t==="fill") r.ok=!!val&&near(normAns(val),normAns(q.answer));
    else{var have=normAns(val), hit=q.keys.filter(function(k){return k&&have.indexOf(normAns(k))>=0}).length; r.ok=!!val&&hit>=Math.max(1,Math.ceil(q.keys.length/2))}
    inp.classList.add(r.ok?"right":"wrong");
  }else if(q.t==="match"){
    var good=0; qa("select",fs).forEach(function(sel){var ok=sel.value!==""&&+sel.value===+sel.dataset.mj; if(ok) good++; sel.classList.add(ok?"right":"wrong"); sel.disabled=true});
    r.ok=good===q.pairs.length; r.you=good+"/"+q.pairs.length; r.right=q.pairs.map(function(p){return p[0]+" ← "+p[1]}).join(" · ");
  }else if(q.t==="order"){
    var good2=0; qa("select",fs).forEach(function(sel){var ok=sel.value!==""&&+sel.value===+sel.dataset.oj; if(ok) good2++; sel.classList.add(ok?"right":"wrong"); sel.disabled=true});
    r.ok=good2===q.items.length; r.you=good2+"/"+q.items.length; r.right=q.items.map(function(x,n){return (n+1)+". "+x}).join(" · ");
  }
  return r;
}
function gradeQuiz(auto){
  if(!quizData||quizData.graded) return;
  var right=0, added=0, l=L();
  qa("#quiz .q").forEach(function(fs,i){
    var q=quizData[i], r=checkQ(q,fs);
    fs.classList.add(r.ok?"ok":"bad");
    if(r.ok) right++;
    else{state.mistakes.unshift({id:Date.now()+i,q:q.q,you:r.you,right:r.right,why:q.why||"",course:quizData.course||"",at:Date.now()}); added++}
    var w=fs.querySelector(".why"), show=(q.t==="mcq"||q.t==="tf")?q.why:(r.ok?"":l.qAnswer+" "+r.right)+(q.why?(r.ok?"":"\n")+q.why:"");
    w.textContent=show||""; w.hidden=!show;
  });
  state.mistakes=state.mistakes.slice(0,200);
  $("gradeBtn").hidden=true; quizData.graded=true; clearInterval(examTimer);
  $("scoreOut").textContent=l.score(right,quizData.length);
  var part=uniSys()&&uniSys().assess.filter(function(a){return a.k===quizData.kind})[0];
  $("scoreNote").textContent=(auto?l.timeUp+" ":"")+l.toMist(added)+(part?" "+l.qWorth(Math.round(right/quizData.length*part.w*10)/10,part.w):"");
  state.scores.unshift({course:quizData.course||"",topic:quizData.topic||"",right:right,total:quizData.length,at:Date.now()});
  state.scores=state.scores.slice(0,50);
  if(right===quizData.length) state.cnt.perfect++;
  dayLog().q++; markActive(); addXP(right*5+5); save(); renderHistory(); renderNav();
  if(right/quizData.length>=0.75) celebrate();
}
$("quiz").addEventListener("click",function(e){if(e.target.id==="gradeBtn") gradeQuiz(false)});
function renderHistory(){
  var h=state.scores||[];
  $("history").innerHTML=h.length?'<li style="font-weight:600;color:var(--ink)">'+L().past+'</li>'+h.slice(0,6).map(function(x){
    return '<li>'+esc(x.course)+" / "+esc(x.topic)+': <span class="num">'+x.right+" / "+x.total+'</span></li>';
  }).join(""):"";
}

/* ---------- mind map ---------- */
function runMap(base){
  var l=L(); panel(l.mapH); $("quiz").innerHTML=""; $("feyBox").hidden=true; $("tutorOut").textContent=l.mapWriting;
  tctl=new AbortController(); busy(true); tErr("");
  var prompt=base+"Build a mind map of this topic for exam revision. "+(state.lang==="en"?"Labels in English.":"اكتب العناوين بالعربية، ويمكن إبقاء المصطلح العلمي بالإنجليزية.")+
    " Use 4 to 6 main branches, each with 2 to 4 short sub-points. Every label at most 5 words."+
    "\nReturn JSON only: {\"center\":\"topic\",\"branches\":[{\"title\":\"branch\",\"children\":[\"point\",\"point\"]}]}";
  sample.json(prompt,{signal:tctl.signal,cache:false})
    .then(function(d){
      if(!d||!Array.isArray(d.branches)||!d.branches.length) throw {code:"invalid_json"};
      $("tutorOut").textContent=l.mapTip; drawMap(d); state.cnt.maps++; addXP(15); save();
    })
    .catch(function(e){$("tutorOut").textContent=""; if(e&&e.code==="not_granted"){tutorOff(); return} if(!e||e.code!=="cancelled") tErr(errCopy(e))})
    .then(function(){busy(false)});
}
function trunc(s,n){s=String(s||""); return s.length>n?s.slice(0,n-1)+"…":s}
function drawMap(d){
  var W=1000, H=640, cx=W/2, cy=H/2, br=d.branches.slice(0,6), n=br.length, svg=[], nodes=[];
  function box(x,y,label,fill,fs,bold,data){
    var w=Math.min(210,label.length*fs*0.62+26), h=fs*2.3;
    nodes.push('<g class="mapnode" data-node="'+esc(data)+'"><rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" rx="'+(h/2)+'" fill="'+fill+'" stroke="var(--rule)" stroke-width="1.5"/><text x="'+x+'" y="'+(y+fs*0.36)+'" text-anchor="middle" font-size="'+fs+'" font-weight="'+(bold?700:500)+'"'+(fill.indexOf("--hl")>=0?' style="fill:var(--on-hl)"':'')+'>'+esc(label)+'</text></g>');
  }
  br.forEach(function(b,i){
    var a=-Math.PI/2+i/n*Math.PI*2, bx=cx+Math.cos(a)*250, by=cy+Math.sin(a)*170, col="var("+HL[i%6]+")";
    svg.push('<path d="M'+cx+' '+cy+' C'+(cx+Math.cos(a)*120)+' '+(cy+Math.sin(a)*40)+' '+(bx-Math.cos(a)*90)+' '+(by-Math.sin(a)*20)+' '+bx+' '+by+'" stroke="'+col+'" stroke-width="9" fill="none" stroke-linecap="round" opacity=".9"/>');
    var kids=(Array.isArray(b.children)?b.children:[]).slice(0,4), m=kids.length;
    kids.forEach(function(k,j){
      var spread=m>1?(j/(m-1)-0.5)*0.9:0, ka=a+spread, kx=bx+Math.cos(ka)*170, ky=by+Math.sin(ka)*95;
      kx=clamp(kx,95,W-95); ky=clamp(ky,24,H-24);
      svg.push('<path d="M'+bx+' '+by+' Q'+((bx+kx)/2+Math.cos(a)*20)+' '+((by+ky)/2)+' '+kx+' '+ky+'" stroke="'+col+'" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".75"/>');
      box(kx,ky,trunc(k,28),"var(--sheet)",13,false,k+" — "+b.title);
    });
    box(bx,by,trunc(b.title,26),col,15,true,b.title);
  });
  box(cx,cy,trunc(d.center||state.tutor.topic,24),"var(--inverse)",19,true,d.center||state.tutor.topic);
  var html='<div class="mapwrap"><svg viewBox="0 0 '+W+' '+H+'" role="img">'+svg.join("")+nodes.join("")+'</svg></div>';
  $("tutorExtra").innerHTML=html;
  var last=$("tutorExtra").querySelector(".mapnode:last-child text"); if(last) last.style.fill="var(--on-inverse)";
}
$("tutorExtra").addEventListener("click",function(e){var g=e.target.closest(".mapnode"); if(g&&sample) teach("explain",g.dataset.node)});

/* ---------- auto flashcards ---------- */
var aiCards=[];
function runCards(base){
  var l=L(); panel(l.tools.cards[0]); $("quiz").innerHTML=""; $("feyBox").hidden=true; $("tutorOut").textContent=l.cardsWriting;
  tctl=new AbortController(); busy(true); tErr("");
  var prompt=base+"Extract the 10 most exam-relevant flashcards from this topic and material: definitions, formulas, distinctions and facts a student must recall. Questions short and precise; answers at most 2 sentences. "+
    (state.lang==="en"?"Write in English.":"اكتب بالعربية مع إبقاء المصطلحات العلمية بالإنجليزية بين قوسين.")+"\nReturn JSON only: {\"cards\":[{\"q\":\"question\",\"a\":\"answer\"}]}";
  sample.json(prompt,{signal:tctl.signal,cache:false})
    .then(function(d){
      aiCards=(d&&Array.isArray(d.cards)?d.cards:[]).filter(function(c){return c&&c.q&&c.a}).slice(0,15);
      if(!aiCards.length) throw {code:"invalid_json"};
      $("tutorOut").textContent=l.cardsPickH;
      $("tutorExtra").innerHTML='<ul class="cardpick">'+aiCards.map(function(c,i){return '<li><label><input type="checkbox" data-ac="'+i+'" checked><span><b>'+esc(c.q)+'</b><br><span class="soft">'+esc(c.a)+'</span></span></label></li>'}).join("")+'</ul><button class="btn primary sm" type="button" id="acAdd" style="margin-top:12px">'+esc(l.cardsAddSel)+'</button>';
    })
    .catch(function(e){$("tutorOut").textContent=""; if(e&&e.code==="not_granted"){tutorOff(); return} if(!e||e.code!=="cancelled") tErr(errCopy(e))})
    .then(function(){busy(false)});
}
$("tutorExtra").addEventListener("click",function(e){
  if(e.target.id!=="acAdd") return;
  var s=state.subjects.filter(function(x){return norm2(x.name)===norm2(state.tutor.course)})[0], n=0;
  qa("[data-ac]:checked").forEach(function(cb){var c=aiCards[+cb.dataset.ac]; state.cards.push({id:Date.now()+n,q:String(c.q).slice(0,300),a:String(c.a).slice(0,600),box:0,due:"",sub:s?s.id:""}); n++});
  state.cnt.cardsMade+=n; addXP(n*2); save(); renderCards(); renderNav(); toast(L().cardsAdded(n)); e.target.disabled=true;
});

/* ---------- Feynman check ---------- */
function openFeynman(){
  var base=tutorBase(); if(!base) return;
  $("tutorPanel").hidden=true; $("quiz").innerHTML=""; $("feyBox").hidden=false; $("feyOut").innerHTML=""; $("feyIn").focus();
  $("feyBox").scrollIntoView({behavior:"smooth",block:"start"});
}
$("feyGo").onclick=function(){
  var base=tutorBase(); if(!base) return; var txt=$("feyIn").value.trim(), l=L();
  if(txt.split(/\s+/).length<8){tErr(l.feyShort); return}
  tctl=new AbortController(); busy(true); tErr(""); $("feyOut").innerHTML='<p class="soft">'+l.tThinking+'</p>';
  var prompt=base+"The student explained the topic in their own words (Feynman technique):\n\"\"\""+txt.slice(0,6000)+"\"\"\"\n\nAssess their understanding strictly but kindly against the correct content. "+
    (state.lang==="en"?"Write in English.":"اكتب بالعربية مع إبقاء المصطلحات العلمية بالإنجليزية بين قوسين.")+
    "\nReturn JSON only: {\"score\":0-100,\"good\":[\"what is correct\"],\"gaps\":[\"important missing idea\"],\"wrong\":[\"misconception and its correction\"],\"better\":\"a clear 4-6 sentence model explanation\",\"next\":\"one question that targets their biggest gap\"}";
  sample.json(prompt,{signal:tctl.signal,cache:false,modelTier:"complex"})
    .then(function(d){
      if(!d||typeof d.score!=="number") throw {code:"invalid_json"};
      var sc=clamp(Math.round(d.score),0,100), col=sc>=80?"--hl3":sc>=50?"--hl1":"--hl2";
      function list(t,a,c){a=Array.isArray(a)?a:[]; return a.length?'<div class="sheet" style="border-inline-start:6px solid var('+c+')"><h3>'+esc(t)+'</h3><ul>'+a.map(function(x){return '<li>'+esc(x)+'</li>'}).join("")+'</ul></div>':""}
      $("feyOut").innerHTML='<div class="gauge"><div class="ring">'+ringSvg(sc,col,110)+'</div><div><span class="soft small">'+esc(l.feyScore)+'</span><div class="score" style="margin:0">'+sc+'%</div></div></div><div class="fey">'+
        list(l.feyGood,d.good,"--hl3")+list(l.feyGaps,d.gaps,"--hl1")+list(l.feyWrong,d.wrong,"--hl2")+
        (d.better?'<div class="sheet"><h3>'+esc(l.feyBetter)+'</h3><p style="margin:6px 0 0">'+esc(d.better)+'</p></div>':'')+
        (d.next?'<div class="sheet"><h3>'+esc(l.feyNext)+'</h3><p style="margin:6px 0 0">'+esc(d.next)+'</p></div>':'')+'</div>';
      animateRings($("feyOut"));
      if(sc>state.cnt.fey) state.cnt.fey=sc; markActive(); addXP(Math.round(sc/5)); save(); if(sc>=80) celebrate();
    })
    .catch(function(e){$("feyOut").innerHTML=""; if(e&&e.code==="not_granted"){tutorOff(); return} if(!e||e.code!=="cancelled") tErr(errCopy(e))})
    .then(function(){busy(false)});
};

/* ---------- basic mode: summary and quiz from the file with TF-IDF, no AI ---------- */
var STOP={};
("في من علي الي عن مع هذا هذه ذلك تلك التي الذي الذين ان كان كانت يكون تكون هو هي هم هن ما لا لم لن قد كل او ثم بين عند حتي اذا لكن بعد قبل غير حيث كما به بها له لها فيه فيها منه منها عليه عليها هناك هنا نحن انت انا اي ايضا مثل عبر خلال ضمن دون لدي لان لذلك وذلك بان فان حين اما ولا وما وهو وهي وفي ومن وعلي والي عندما يستخدم تستخدم يمكن يجب يتم تم اكثر اقل اصغر اكبر فانه فاننا وهذا وهذه نفس بعض جدا فقط يسمي تسمي يعني الا انه انها لكي حول نحو منذ ليس ليست يحدث تحدث "+
 "the and for with that this from are was were which can not have has had but they their its also more than such these those into may will one two been when what how why use used using each other some most very then there here where while about between over under your you our all any both only same so if is it of to in on as by an be or at we").split(" ").forEach(function(w){STOP[w]=1});
function normW(w){
  w=w.toLowerCase().replace(/[ً-ْـ]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه");
  if(/^[وبكف]ال/.test(w)&&w.length>5) w=w.slice(3);
  else if(/^(ال|لل)/.test(w)&&w.length>4) w=w.slice(2);
  return w;
}
function analyse(text){
  var sents=text.replace(/^===.*===$/gm,"").replace(/([.!?؟])\s+/g,"$1\n").split(/\n+/).map(function(x){return x.replace(/\s+/g," ").trim()}).filter(function(x){return x.length>=40&&x.length<=420});
  var seen={}; sents=sents.filter(function(x){if(seen[x]) return false; seen[x]=1; return true}).slice(0,600);
  var df={}, tf={}, surf={}, toks=sents.map(function(sn){
    var uniq={}, list=[];
    (sn.match(/[\p{L}\p{N}]+/gu)||[]).forEach(function(w){
      var n=normW(w); if(n.length<3||STOP[n]||/^\d+$/.test(n)) return;
      tf[n]=(tf[n]||0)+1; list.push(n); if(!uniq[n]){uniq[n]=1; df[n]=(df[n]||0)+1}
      (surf[n]=surf[n]||{})[w]=(surf[n][w]||0)+1;
    });
    return list;
  });
  var N=sents.length, w8={};
  Object.keys(tf).forEach(function(k){w8[k]=df[k]>=2?tf[k]*Math.log(1+N/df[k]):tf[k]*0.4});
  var scored=sents.map(function(sn,i){var u={}, sum=0; toks[i].forEach(function(k){if(!u[k]){u[k]=1; sum+=w8[k]}}); return {i:i,text:sn,toks:toks[i],score:toks[i].length>=4?sum/Math.sqrt(toks[i].length):0}});
  var terms=Object.keys(w8).filter(function(k){return k.length>=4}).sort(function(a,b){return w8[b]-w8[a]});
  function surface(k){var m=surf[k], best=k, c=0; Object.keys(m).forEach(function(x){if(m[x]>c){c=m[x]; best=x}}); return best}
  return {sents:scored,terms:terms,w:w8,surface:surface};
}
function basicText(){var a=analyse($("tNotes").value.trim()); if(a.sents.length<6||a.terms.length<8){tErr(L().bShort); return null} tErr(""); return a}
function basicSummary(){
  var a=basicText(); if(!a) return;
  var l=L(), k=Math.min(10,Math.max(5,Math.round(a.sents.length*0.12)));
  var top=a.sents.slice().sort(function(x,y){return y.score-x.score}).slice(0,k).sort(function(x,y){return x.i-y.i});
  $("quiz").innerHTML=""; quizData=null; panel(l.bSumH);
  $("tutorOut").textContent=top.map(function(x,i){return (i+1)+". "+x.text}).join("\n\n")+"\n\n"+l.bTerms+": "+a.terms.slice(0,12).map(a.surface).join(state.lang==="en"?", ":"، ");
  $("ttsBtn").hidden=!tts;
}
/* Exact, no-AI questions from the student's own file: choose the missing word, type it, true or false, and matching.
   Every answer comes straight from a sentence of the file, so nothing is invented. */
function basicQuiz(quiet){
  var a=quiet?analyse($("tNotes").value.trim()):basicText(); if(!a||a.sents.length<6||a.terms.length<8){if(quiet) return false; return}
  var l=L(), pool=a.terms.slice(0,60), inPool={}; pool.forEach(function(k){inPool[k]=1});
  var used={}, items=[], ranked=a.sents.slice().sort(function(x,y){return y.score-x.score}).slice(0,60);
  ranked.forEach(function(sn){
    if(items.length>=10) return;
    var best=null; sn.toks.forEach(function(k){if(inPool[k]&&!used[k]&&(!best||a.w[k]>a.w[best])) best=k});
    if(!best) return;
    var ans=null, text=sn.text.replace(/[\p{L}\p{N}]+/gu,function(w){if(ans===null&&normW(w)===best){ans=w; return "_____"} return w});
    if(ans===null) return; used[best]=1; items.push({sn:sn,key:best,ans:ans,blank:text});
  });
  var qs=[], others=function(it,n){return pool.slice(0,24).filter(function(k){return k!==it.key&&it.sn.toks.indexOf(k)<0}).sort(function(){return Math.random()-0.5}).slice(0,n).map(a.surface)};
  items.forEach(function(it,i){
    var kind=["mcq","tf","fill","mcq","tf","fill","mcq","mcq"][i]||"mcq";
    if(kind==="mcq"){var o=others(it,3); if(o.length<3) return; var opts=o.concat([it.ans]).sort(function(){return Math.random()-0.5}); qs.push({t:"mcq",q:l.bFill+it.blank,options:opts,answer:opts.indexOf(it.ans),why:it.sn.text})}
    else if(kind==="fill") qs.push({t:"fill",q:l.bType+it.blank,answer:it.ans,why:it.sn.text});
    else{
      var swap=others(it,1)[0], truth=!swap||Math.random()<0.5;
      qs.push({t:"tf",q:l.bTf+(truth?it.sn.text:it.blank.replace("_____",swap)),answer:truth,why:truth?"":l.bRight+" "+it.sn.text});
    }
  });
  // one matching question: three terms and the sentences they complete
  var m=items.slice(-3);
  if(m.length===3) qs.push({t:"match",q:l.bMatch,pairs:m.map(function(it){return [it.ans,it.blank.length>110?it.blank.slice(0,110)+"…":it.blank]}),why:""});
  if(qs.length<3){if(quiet) return false; tErr(l.bShort); return}
  $("tutorPanel").hidden=true; state.tutor=Object.assign(state.tutor||{},{course:l.bFile,topic:l.bAuto});
  startQuiz(qs,examKind()); return true;
}

$("tutor").addEventListener("click",function(e){
  var lvb=e.target.closest("[data-level]");
  if(lvb){state.tutor=Object.assign(state.tutor||{},{level:lvb.dataset.level}); setLevel(lvb.dataset.level); save(); return}
  var b=e.target.closest("[data-mode]"); if(!b) return;
  var m=b.dataset.mode;
  if(!sample){if(m==="quiz") basicQuiz(); else basicSummary(); return}
  if(m==="explain"||m==="summary"){teach(m); return}
  if(m==="feynman"){openFeynman(); return}
  var base=tutorBase(); if(!base) return;
  if(m==="quiz") runQuiz(base); else if(m==="map") runMap(base); else if(m==="cards") runCards(base);
});
function askMore(){
  var q=$("tAsk").value.trim(); if(!q||!sample||!turns.length) return;
  $("tAsk").value=""; turns.push({role:"user",content:q+"\n(Answer briefly and clearly. "+langRule()+PLAIN+")"}); stream();
}
$("tAskBtn").onclick=askMore;
$("tAsk").addEventListener("keydown",function(e){if(e.key==="Enter") askMore()});
$("tStop").onclick=function(){if(tctl) tctl.abort(); stopTts()};
function setLevel(v){qa("[data-level]").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.level===v))})}
function fillTutor(){
  var t=state.tutor||{}; renderExamTypes();
  $("tMajor").value=t.major||""; $("tCourse").value=t.course||""; $("tTopic").value=t.topic||""; $("tSchool").value=t.school||""; setLevel(t.level==="school"?"school":"uni"); renderHistory();
}
function tutorOff(){
  sample=null; sampleChecked=true; document.body.classList.add("noai");
  $("coach").hidden=true; $("tutor").classList.add("basic");
  $("tutorNote").hidden=false; $("tutorNote").textContent=L().tutorOff;
  if(IS_WEB&&L().webAI) $("tutorNote").insertAdjacentHTML("beforeend",' <a href="https://claude.ai/artifact/TXJqkw8BpsTdVT36RQevMt" target="_blank" rel="noopener noreferrer">'+esc(L().webAI)+'</a>');
}

/* ---------- voice: read aloud and dictation ---------- */
var speaking=false;
function stopTts(){if(tts&&speaking){try{tts.stop()}catch(e){}} }
$("ttsBtn").onclick=function(){
  if(!tts) return; if(speaking){stopTts(); return}
  var text=$("tutorOut").textContent.trim(); if(!text) return;
  var chunks=[], buf="";
  text.split(/\n+/).forEach(function(p){if((buf+"\n"+p).length>1800){if(buf) chunks.push(buf); buf=p.slice(0,1800)} else buf=buf?buf+"\n"+p:p});
  if(buf) chunks.push(buf);
  tts.speak(chunks.slice(0,12).map(function(c){return {text:c}}),{language:state.lang==="en"?"en":"ar"}).catch(function(e){if(e&&e.code==="not_granted"){tts=null; $("ttsBtn").hidden=true}});
};
var micTarget=null, micBtn=null;
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-mic]"); if(!b||!dict) return;
  if(micBtn===b&&dict.active()){dict.stop().catch(function(){}); return}
  micTarget=$(b.dataset.mic); micBtn=b;
  dict.start({language:state.lang==="en"?"en-US":"ar"}).catch(function(err){
    if(err&&err.code==="invalid_argument") dict.start().catch(function(){});
    else if(err&&err.code==="not_granted"){dict=null; qa("[data-mic]").forEach(function(x){x.hidden=true})}
  });
});
function wireDictation(){
  dict.onFinal(function(e){if(!micTarget) return; var v=micTarget.value; micTarget.value=(v&&!/\s$/.test(v)?v+" ":v)+e.text; micTarget.dispatchEvent(new Event("input"))});
  dict.onState(function(e){qa("[data-mic]").forEach(function(x){x.setAttribute("aria-pressed",String(x===micBtn&&(e.state==="listening"||e.state==="starting")))})});
  qa("[data-mic]").forEach(function(x){x.hidden=false});
}

/* ---------- browser-native voice for the standalone website ---------- */
function setupTts(t){tts=t; t.onState(function(e){speaking=e.state!=="idle"; $("ttsBtn").querySelector("span").textContent=speaking?L().stop:L().listen})}
function webTts(){
  if(!("speechSynthesis" in window)) return null;
  var cb=function(){};
  return {
    speak:function(lines,o){return new Promise(function(res){
      speechSynthesis.cancel();
      var arr=Array.isArray(lines)?lines:[{text:String(lines)}], lang=o&&o.language==="en"?"en-US":"ar-SA";
      arr.forEach(function(ln,i){var u=new SpeechSynthesisUtterance(ln.text); u.lang=lang;
        if(i===0) u.onstart=function(){cb({state:"speaking"})};
        if(i===arr.length-1){u.onend=u.onerror=function(){cb({state:"idle"}); res({playedMs:0})}}
        speechSynthesis.speak(u)});
    })},
    stop:function(){speechSynthesis.cancel(); cb({state:"idle"}); return Promise.resolve()},
    onState:function(f){cb=f; return function(){}}
  };
}
function webDict(){
  var R=window.SpeechRecognition||window.webkitSpeechRecognition; if(!R) return null;
  var r=null, on=false, fin=function(){}, st=function(){};
  return {
    start:function(o){return new Promise(function(res,rej){
      r=new R(); r.lang=o&&o.language==="en-US"?"en-US":"ar-SA"; r.interimResults=false; r.continuous=true;
      r.onresult=function(e){for(var i=e.resultIndex;i<e.results.length;i++) if(e.results[i].isFinal) fin({text:e.results[i][0].transcript})};
      r.onstart=function(){on=true; st({state:"listening"}); res()};
      r.onend=function(){on=false; st({state:"idle"})};
      r.onerror=function(e){on=false; st({state:"idle"}); rej({code:e.error==="not-allowed"?"not_granted":"unavailable"})};
      try{r.start()}catch(err){rej({code:"unavailable"})}
    })},
    stop:function(){if(r) r.stop(); return Promise.resolve()},
    active:function(){return on}, onFinal:function(f){fin=f}, onPartial:function(){}, onState:function(f){st=f}
  };
}
/* ================= Lens: camera + image analysis with Claude vision ================= */
/* Flow: photo (camera, upload, paste or drop) -> resize in a <canvas> -> base64 JPEG ->
   one Claude request with the image blocks + a precise instruction -> streamed Markdown answer. */
var IMG_EDGE=2576, IMG_PIXELS=3.75e6, IMG_MAX=5, IMG_B64_MAX=5e6;
var lensImgs=[], lensMode="solve", lensCtl=null, lensMsgs=null, lensText="", camStream=null, camFacing="environment";
var LENS_MODES=["solve","explain","ocr","summary","cards","check","custom"];
var LENS_EFFORT={solve:"high",check:"high",explain:"high",custom:"high",ocr:"medium",summary:"medium",cards:"medium"};

function lensSystem(){
  return "You are Younis (يونس), a meticulous study assistant. Students send you photos of their study material: textbook pages, handwritten notes, exam questions, diagrams, charts, code and their own solutions.\n"+
  "Accuracy rules:\n"+
  "- Read the whole image carefully first. Quote the exact numbers, symbols, units and wording you rely on.\n"+
  "- If a part is blurry, cut off or ambiguous, say exactly which part and what you assumed. Never invent content that is not visible.\n"+
  "- For any calculation, work step by step, then check the result by substituting back or by a second method.\n"+
  "- Do exactly what the student asked. If there are several questions and the student did not pick one, answer all of them in order, numbered as in the image.\n"+
  "Format: Markdown with short headings, numbered steps and lists, and | tables when useful. Write maths in plain text with Unicode symbols (x², √, π, ≤, →, ∫, Σ), never LaTeX.\n"+
  langRule();
}
function lensTask(mode,n){
  var many=n>1?" The student sent "+n+" photos, in order; treat them as one piece of material.":"";
  return ({
    solve:"Solve the problem(s) in the image step by step, explaining each step briefly so a student can follow. Finish with a line that starts with **"+(state.lang==="en"?"Final answer:":"الجواب النهائي:")+"**",
    explain:"Explain what the image shows for a student: the main idea, the key concepts, how to read any diagram or chart, and what students often get wrong. Add a short example if it helps.",
    ocr:"Transcribe all the text in the image exactly as written, in its original language. Keep the structure: headings, lists, tables, line breaks and equations. Do not translate, correct or summarise. Write [?] for any word you cannot read.",
    summary:"Summarise this material for exam revision: the main idea in one sentence, the key points as a list, important definitions and formulas, then 3 likely exam questions.",
    check:"The image shows the student's own solution. Check it line by line: say what is correct, point to the first mistake and explain why it is wrong, show the correct working from there, and end with a one-line verdict (correct / partly correct / wrong).",
    custom:"Answer the student's question about the image."
  })[mode]+many;
}

/* ---------- images: load, resize, rotate ---------- */
function loadImg(src){return new Promise(function(res,rej){var im=new Image(); im.onload=function(){res(im)}; im.onerror=function(){rej(new Error("img"))}; im.src=src})}
/* Claude reads up to 2576 px on the long edge and 3.75 MP; we resize to exactly that budget,
   so text stays sharp but nothing is wasted. White background for transparent PNGs. */
function fitImage(source,w,h,rot){
  var s=Math.min(1,IMG_EDGE/Math.max(w,h),Math.sqrt(IMG_PIXELS/(w*h)));
  var cw=Math.max(1,Math.round(w*s)), ch=Math.max(1,Math.round(h*s)), turn=rot%180!==0;
  var c=document.createElement("canvas"); c.width=turn?ch:cw; c.height=turn?cw:ch;
  var x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height);
  x.translate(c.width/2,c.height/2); x.rotate(rot*Math.PI/180); x.drawImage(source,-cw/2,-ch/2,cw,ch);
  var q=0.92, url=c.toDataURL("image/jpeg",q);
  while(url.length>IMG_B64_MAX&&q>0.5){q-=0.1; url=c.toDataURL("image/jpeg",q)}
  return {url:url,data:url.slice(url.indexOf(",")+1),w:c.width,h:c.height};
}
function addImage(source,w,h,name,revoke){
  if(lensImgs.length>=IMG_MAX){toast(L().imgMax); if(revoke) URL.revokeObjectURL(revoke); return}
  lensImgs.push({src:source,w:w,h:h,rot:0,name:name||"",revoke:revoke||null,fit:fitImage(source,w,h,0)});
  lensMsgs=null; renderThumbs();
}
function addImageFile(file){
  if(!file||!/^image\//.test(file.type)) return Promise.resolve();
  if(file.size>40*1024*1024){toast(L().imgBad); return Promise.resolve()}
  var url=URL.createObjectURL(file);
  return loadImg(url).then(function(im){addImage(im,im.naturalWidth,im.naturalHeight,file.name,url)},function(){URL.revokeObjectURL(url); toast(L().imgBad)});
}
function renderThumbs(){
  var l=L();
  $("imgThumbs").innerHTML=lensImgs.map(function(m,i){
    return '<div class="thumb"><img src="'+m.fit.url+'" alt="'+esc(l.imgAlt(i+1))+'">'+
      '<button class="tb r" type="button" data-rot="'+i+'" aria-label="'+esc(l.imgRotate)+'"><svg><use href="#i-rotate"/></svg></button>'+
      '<button class="tb x" type="button" data-rm="'+i+'" aria-label="'+esc(l.imgRemove)+'"><svg><use href="#i-x"/></svg></button>'+
      '<small>'+m.fit.w+'×'+m.fit.h+'</small></div>';
  }).join("");
}
$("imgThumbs").addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b) return;
  if(b.dataset.rm){var m=lensImgs.splice(+b.dataset.rm,1)[0]; if(m&&m.revoke) URL.revokeObjectURL(m.revoke)}
  else if(b.dataset.rot){var r=lensImgs[+b.dataset.rot]; r.rot=(r.rot+90)%360; r.fit=fitImage(r.src,r.w,r.h,r.rot)}
  lensMsgs=null; renderThumbs();
});
$("imgFile").addEventListener("change",function(){
  var files=[].slice.call(this.files||[]); this.value="";
  files.reduce(function(p,f){return p.then(function(){return addImageFile(f)})},Promise.resolve());
});
document.addEventListener("paste",function(e){
  if(route!=="lens"||$("lensA").hidden) return;
  var items=[].slice.call((e.clipboardData||{}).items||[]).filter(function(it){return it.kind==="file"&&/^image\//.test(it.type)});
  if(!items.length) return; e.preventDefault();
  items.forEach(function(it){addImageFile(it.getAsFile())});
});
["dragover","drop"].forEach(function(ev){
  $("lensA").addEventListener(ev,function(e){
    if(!e.dataTransfer||[].indexOf.call(e.dataTransfer.types||[],"Files")<0) return;
    e.preventDefault();
    if(ev==="drop") [].slice.call(e.dataTransfer.files||[]).forEach(addImageFile);
  });
});

/* ---------- camera (getUserMedia) ---------- */
function camError(msg){var el=$("camErr"); el.textContent=msg; el.hidden=false}
function camStop(){
  if(camStream){camStream.getTracks().forEach(function(t){t.stop()}); camStream=null}
  var v=$("camVideo"); v.srcObject=null; $("camBox").hidden=true;
}
function camStart(){
  var l=L(); $("camErr").hidden=true;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){camError(l.camNone); return}
  camStop();
  navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:camFacing},width:{ideal:3840},height:{ideal:2160}}})
    .then(function(stream){
      if(route!=="lens"){stream.getTracks().forEach(function(t){t.stop()}); return}
      camStream=stream; var v=$("camVideo"); v.srcObject=stream; $("camBox").hidden=false; v.play().catch(function(){});
      $("camShot").focus();
    })
    .catch(function(e){var n=e&&e.name; camError(n==="NotAllowedError"||n==="SecurityError"?l.camDenied:n==="NotFoundError"||n==="OverconstrainedError"?l.camNone:l.camFail)});
}
$("camOpen").onclick=camStart;
$("camClose").onclick=camStop;
$("camFlip").onclick=function(){camFacing=camFacing==="environment"?"user":"environment"; camStart()};
$("camShot").onclick=function(){
  var v=$("camVideo"), w=v.videoWidth, h=v.videoHeight; if(!w||!h) return;
  var c=document.createElement("canvas"); c.width=w; c.height=h; c.getContext("2d").drawImage(v,0,0,w,h);
  addImage(c,w,h,"camera");
  if(lensImgs.length>=IMG_MAX) camStop();
};
document.addEventListener("visibilitychange",function(){if(document.hidden) camStop()});
addEventListener("hashchange",function(){if(route!=="lens") camStop()});

/* ---------- tabs and modes ---------- */
function lensTab(t){
  var a=t!=="tr";
  $("lensTabA").setAttribute("aria-selected",a); $("lensTabT").setAttribute("aria-selected",!a);
  $("lensA").hidden=!a; $("lensT").hidden=a;
  if(!a) camStop();
}
$("lensTabA").onclick=function(){lensTab("a")};
$("lensTabT").onclick=function(){lensTab("tr")};
function renderLensModes(){
  var l=L();
  $("lensModes").innerHTML=LENS_MODES.map(function(m){return '<button type="button" data-lm="'+m+'" aria-pressed="'+(m===lensMode)+'">'+esc(l.lensModes[m])+'</button>'}).join("");
}
$("lensModes").addEventListener("click",function(e){
  var b=e.target.closest("[data-lm]"); if(!b) return;
  lensMode=b.dataset.lm; renderLensModes(); if(lensMode==="custom") $("lensAsk").focus();
});
function renderLens(){
  var ok=IS_WEB&&!!sample;
  $("lensKey").hidden=ok; renderLensModes(); renderTrLangs();
}
onRoute.lens=renderLens;

/* ---------- streaming answer ---------- */
var lensFrame=0;
function showLens(text,busy){
  lensText=text;
  if(lensFrame) return;
  lensFrame=requestAnimationFrame(function(){lensFrame=0; var o=$("lensOut"); o.innerHTML=renderMd(lensText); o.setAttribute("aria-busy",busy?"true":"false")});
}
function lensBusy(on){$("lensGo").disabled=on; $("lensStop").hidden=!on; $("lensOut").setAttribute("aria-busy",on?"true":"false")}
function lensAsk(messages,mode){
  var l=L(); lensCtl=new AbortController(); lensBusy(true); $("lensPanel").hidden=false; $("lensExtra").innerHTML=""; $("lensFollow").hidden=true;
  showLens(l.thinking,true);
  var opts={system:lensSystem(),effort:LENS_EFFORT[mode]||"high",signal:lensCtl.signal,onText:function(r){showLens(r.text,true)}};
  if(mode==="cards"){
    return sample.json(messages,{system:lensSystem(),effort:"medium",signal:lensCtl.signal}).then(function(j){
      var cards=(j&&Array.isArray(j.cards)?j.cards:[]).filter(function(c){return c&&c.q&&c.a}).slice(0,15);
      showLens(cards.length?"":l.lensCardsNone,false); lensCardsUi(cards);
    }).catch(function(e){showLens(errCopy(e),false)}).then(function(){lensBusy(false)});
  }
  return sample(messages,opts).then(function(r){
    lensText=r.text; showLens(r.text,false);
    lensMsgs=messages.concat([{role:"assistant",content:r.text}]);
    $("lensFollow").hidden=false;
  }).catch(function(e){
    var kept=e&&e.text?e.text:""; showLens(e&&e.code==="cancelled"?kept:(kept?kept+"\n\n":"")+errCopy(e),false);
  }).then(function(){lensBusy(false); $("lensPanel").scrollIntoView({behavior:"smooth",block:"start"})});
}
$("lensGo").onclick=function(){
  var l=L(), ask=$("lensAsk").value.trim();
  if(!sample){$("lensKey").hidden=false; toast(l.lensNeedKey); return}
  if(!lensImgs.length){toast(l.lensNoImg); return}
  if(lensMode==="custom"&&!ask){toast(l.lensNeedAsk); $("lensAsk").focus(); return}
  var task=lensMode==="cards"?
    "Create up to 12 flashcards from the most important facts, definitions and formulas in the image, for exam revision. Questions short and specific; answers short. "+langRule()+" Return JSON only: {\"cards\":[{\"q\":\"question\",\"a\":\"answer\"}]}":
    lensTask(lensMode,lensImgs.length);
  var content=lensImgs.map(function(m){return {type:"image",source:{type:"base64",media_type:"image/jpeg",data:m.fit.data}}});
  content.push({type:"text",text:task+(ask?"\n\nThe student's exact request: "+ask:"")});
  lensAsk([{role:"user",content:content}],lensMode);
};
$("lensStop").onclick=function(){if(lensCtl) lensCtl.abort()};
$("lensFollow").addEventListener("submit",function(e){
  e.preventDefault(); var q=$("lensQ").value.trim(); if(!q||!lensMsgs||!sample) return;
  $("lensQ").value="";
  lensAsk(lensMsgs.concat([{role:"user",content:q}]),"custom");
});
$("lensCopy").onclick=function(){copyText(lensText)};
function copyText(t){
  if(!t) return;
  (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){toast(L().copied)},function(){toast(L().eGen)});
}

/* ---------- photo -> flashcards in the Review deck ---------- */
var lensCards=[];
function lensCardsUi(cards){
  var l=L(); lensCards=cards; if(!cards.length) return;
  var opts='<option value="">'+esc(l.lensNoSub)+'</option>'+state.subjects.filter(function(s){return s.name}).map(function(s){return '<option value="'+s.id+'">'+esc(s.name)+'</option>'}).join("");
  $("lensExtra").innerHTML='<ul class="crs" style="margin-top:6px">'+cards.map(function(c,i){
    return '<li><label class="row c chk" style="align-items:flex-start"><input type="checkbox" data-lc="'+i+'" checked><span><span class="nm">'+esc(String(c.q).slice(0,300))+'</span><span class="meta">'+esc(String(c.a).slice(0,600))+'</span></span></label></li>';
  }).join("")+'</ul><div class="row c" style="margin-top:10px;gap:10px"><select id="lensCardSub" style="width:auto" aria-label="'+esc(l.course)+'">'+opts+'</select><button class="btn primary sm" type="button" id="lensCardAdd">'+esc(l.lensCardsAdd)+'</button></div>';
}
$("lensExtra").addEventListener("click",function(e){
  if(e.target.id!=="lensCardAdd") return;
  var sub=$("lensCardSub").value, n=0;
  qa("[data-lc]:checked").forEach(function(cb){var c=lensCards[+cb.dataset.lc]; state.cards.push({id:Date.now()+n,q:String(c.q).slice(0,300),a:String(c.a).slice(0,600),box:0,due:"",sub:sub?+sub:""}); n++});
  if(!n) return;
  state.cnt.cardsMade+=n; save(); renderNav(); $("lensExtra").innerHTML=""; toast(L().lensCardsDone(n));
});
/* ================= Translation of files and images ================= */
/* Text files are read in the browser (pdf.js, JSZip) and translated part by part.
   Scanned PDFs and photos have no text layer, so their pages go to Claude as images. */
var TR_LANGS=["ar","en","fr","tr","de","es","it","pt","ru","zh","ja","ko","hi","ur","fa","id","ms","nl"];
var TR_RTL={ar:1,ur:1,fa:1};
var TR_CHUNK_MAX=5000, TR_MAX_CHARS=200000, TR_MAX_PAGES=40;
var trSrc=null, trCtl=null, trOut="", trName="translation";

function langName(code){
  try{return new Intl.DisplayNames([state.lang==="en"?"en":"ar"],{type:"language"}).of(code)}catch(e){return code}
}
function renderTrLangs(){
  var sel=$("trTo"), cur=sel.value||state.trTo||(state.lang==="en"?"en":"ar");
  sel.innerHTML=TR_LANGS.map(function(c){return '<option value="'+c+'"'+(c===cur?" selected":"")+'>'+esc(langName(c))+'</option>'}).join("");
}
$("trTo").addEventListener("change",function(){state.trTo=this.value; save()});

/* Split text into parts of about TR_CHUNK characters at paragraph (then sentence) boundaries. */
function chunkText(text){
  var TR_CHUNK=sample&&sample.local?1400:TR_CHUNK_MAX;   // the free on-device model translates smaller parts well
  var paras=text.split(/\n\s*\n/), parts=[], cur="";
  function flush(){if(cur.trim()) parts.push(cur.trim()); cur=""}
  paras.forEach(function(p){
    if(p.length>TR_CHUNK){
      flush();
      var bits=p.match(/[^.!?؟。\n]+[.!?؟。\n]*\s*/g)||[p], piece="";
      bits.forEach(function(b){if((piece+" "+b).length>TR_CHUNK&&piece){parts.push(piece.trim()); piece=""} piece+=(piece?" ":"")+b});
      if(piece.trim()) parts.push(piece.trim());
      return;
    }
    if((cur+"\n\n"+p).length>TR_CHUNK) flush();
    cur+=(cur?"\n\n":"")+p;
  });
  flush();
  return parts;
}

/* PDF: read the text layer page by page; if almost empty, render the pages as images. */
async function pdfDoc(buf){
  if(!window.pdfjsLib){await loadScript(lib("pdf.js/3.11.174/pdf.worker.min.js")); await loadScript(lib("pdf.js/3.11.174/pdf.min.js"))}
  window.pdfjsLib.GlobalWorkerOptions.workerSrc=lib("pdf.js/3.11.174/pdf.worker.min.js");
  return window.pdfjsLib.getDocument({data:buf,isEvalSupported:false}).promise;
}
async function pdfPagesAsImages(doc,max){
  var out=[];
  for(var i=1;i<=Math.min(doc.numPages,max);i++){
    var page=await doc.getPage(i), v1=page.getViewport({scale:1}), s=Math.min(3,2000/Math.max(v1.width,v1.height));
    var vp=page.getViewport({scale:s}), c=document.createElement("canvas"); c.width=Math.round(vp.width); c.height=Math.round(vp.height);
    var x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height);
    await page.render({canvasContext:x,viewport:vp}).promise;
    out.push(fitImage(c,c.width,c.height,0).data);
    $("trInfo").textContent=L().trRendering(i,Math.min(doc.numPages,max));
  }
  return out;
}
async function loadTrFile(file){
  var l=L(), ext=(file.name.split(".").pop()||"").toLowerCase();
  trName=file.name.replace(/\.[^.]+$/,"")||"translation";
  if(file.size>25*1024*1024){toast(l.fileBig(file.name)); return}
  $("trInfo").textContent=l.trReading(file.name);
  try{
    if(/^image\//.test(file.type)){
      var url=URL.createObjectURL(file), im=await loadImg(url);
      trSrc={kind:"image",images:[fitImage(im,im.naturalWidth,im.naturalHeight,0).data]}; URL.revokeObjectURL(url);
      $("trInfo").textContent=l.trInfoImg; return;
    }
    if(ext==="pdf"){
      var doc=await pdfDoc(await file.arrayBuffer()), pages=[];
      for(var i=1;i<=doc.numPages;i++){var tc=await (await doc.getPage(i)).getTextContent(); pages.push(tc.items.map(function(it){return it.str+(it.hasEOL?"\n":" ")}).join(""))}
      var chars=pages.join("").replace(/\s/g,"").length;
      if(chars<30*doc.numPages){
        if(doc.numPages>TR_MAX_PAGES) toast(l.trTooMany);
        trSrc={kind:"pages",images:await pdfPagesAsImages(doc,TR_MAX_PAGES)};
        $("trInfo").textContent=l.trScanned+" "+l.trInfoPages(trSrc.images.length); return;
      }
      setTrText(pages.join("\n\n")); return;
    }
    setTrText(await readFile(file));
  }catch(e){trSrc=null; $("trInfo").textContent=""; toast(l.readFail(file.name))}
}
function setTrText(text){
  var l=L(); text=String(text||"").replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
  if(text.length>TR_MAX_CHARS){toast(l.trTooBig); text=text.slice(0,TR_MAX_CHARS)}
  trSrc={kind:"text",text:text};
  $("trText").value=text.length<=20000?text:text.slice(0,20000)+"\n…";
  $("trInfo").textContent=l.trInfoText(text.length,chunkText(text).length);
}
$("trFile").addEventListener("change",function(){var f=this.files&&this.files[0]; if(f) loadTrFile(f)});
$("trText").addEventListener("input",function(){
  var t=this.value; trName="translation";
  trSrc=t.trim()?{kind:"text",text:t.slice(0,TR_MAX_CHARS)}:null;
  $("trInfo").textContent=trSrc?L().trInfoText(trSrc.text.length,chunkText(trSrc.text).length):"";
});

function trSystem(to){
  var name=new Intl.DisplayNames(["en"],{type:"language"}).of(to);
  return "You are a professional academic translator helping university and school students. Translate the content the student sends into "+name+".\n"+
  "Rules:\n- Translate everything faithfully and completely: no summarising, no omissions, no notes or comments of your own.\n"+
  "- Keep the structure in Markdown: headings, numbered and bulleted lists, tables, paragraphs.\n"+
  "- Keep numbers, formulas, code, URLs, references and people's names unchanged.\n"+
  "- Use the correct, standard terminology of the subject.\n"+
  ($("trTerms").checked&&to!=="en"?"- The first time a technical term appears in this part, add the original English term in parentheses after its translation.\n":"")+
  ($("trSimple").checked?"- Use clear, simple wording that a first-year student understands, without changing the meaning.\n":"")+
  "- If the content is already in "+name+", return it unchanged.\nOutput only the translation.";
}
var trFrame=0;
function showTr(text,busy){
  if(trFrame) cancelAnimationFrame(trFrame);
  trFrame=requestAnimationFrame(function(){trFrame=0; var o=$("trOut"); o.innerHTML=renderMd(text); o.setAttribute("aria-busy",busy?"true":"false")});
}
function trProgress(i,n,label){var p=$("trProg"); p.hidden=false; p.firstElementChild.style.width=Math.round(i/n*100)+"%"; $("trStatus").textContent=label}
$("trGo").onclick=async function(){
  var l=L(), to=$("trTo").value;
  if(!sample){$("lensKey").hidden=false; toast(l.lensNeedKey); return}
  if(!trSrc){toast(l.trEmpty); return}
  var jobs=trSrc.kind==="text"?chunkText(trSrc.text).map(function(t){return {text:t}}):trSrc.images.map(function(d){return {img:d}});
  if(!jobs.length){toast(l.trEmpty); return}
  trCtl=new AbortController(); trOut=""; var btn=this, sys=trSystem(to), stopped=false;
  btn.disabled=true; $("trStop").hidden=false; $("trPanel").hidden=false;
  $("trOut").setAttribute("dir",TR_RTL[to]?"rtl":"ltr");
  for(var i=0;i<jobs.length;i++){
    var n=jobs.length, label=trSrc.kind==="text"?l.trPart(i+1,n):l.trPage(i+1,n), head=trSrc.kind==="pages"&&n>1?"### "+l.trPageH(i+1)+"\n\n":"";
    trProgress(i,n,label);
    var content;
    if(jobs[i].img){
      content=[{type:"image",source:{type:"base64",media_type:"image/jpeg",data:jobs[i].img}},
        {type:"text",text:"Translate all the text visible in this "+(trSrc.kind==="pages"?"page ("+(i+1)+" of "+n+")":"image")+". Keep its layout as Markdown (headings, lists, tables). If there is no text, reply with —."}];
    }else{
      var prev=trOut.slice(-600);
      content=(n>1?"This is part "+(i+1)+" of "+n+" of one document."+(prev?"\nThe end of the previous part, already translated (for consistent terms only, do not repeat it):\n<previous>\n"+prev+"\n</previous>\n":"\n"):"")+
        "Translate:\n<document_part>\n"+jobs[i].text+"\n</document_part>";
    }
    var before=trOut+(trOut?"\n\n":"")+head;
    try{
      var r=await sample([{role:"user",content:content}],{system:sys,effort:"medium",signal:trCtl.signal,onText:function(x){showTr(before+x.text,true)}});
      trOut=before+r.text.trim();
      if(r.truncated) trOut+="\n\n[…]";
    }catch(e){
      if(e&&e.text) trOut=before+e.text;
      stopped=true;
      $("trStatus").textContent=e&&e.code==="cancelled"?l.trStopped:errCopy(e)+" — "+l.trStopped;
      break;
    }
  }
  showTr(trOut,false);
  if(!stopped){trProgress(1,1,l.trDone)}
  btn.disabled=false; $("trStop").hidden=true;
};
$("trStop").onclick=function(){if(trCtl) trCtl.abort()};
$("trCopy").onclick=function(){copyText(trOut)};
$("trTxt").onclick=function(){if(trOut) saveFile(trName+"-"+$("trTo").value+".txt",trOut).catch(function(){})};
$("trDocx").onclick=function(){
  if(!trOut) return;
  docxFromMarkdown(trOut,!!TR_RTL[$("trTo").value]).then(function(blob){return saveFile(trName+"-"+$("trTo").value+".docx",blob)}).catch(function(){toast(L().dlFail)});
};

/* A minimal Word document (Office Open XML) built with JSZip: headings, bold, lists, RTL. */
function xmlEsc(s){return String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}
function docxPara(line,rtl){
  var m, size=0, prefix="";
  if((m=line.match(/^(#{1,4})\s+(.*)$/))){size=[0,36,30,26,24][m[1].length]; line=m[2]}
  else if((m=line.match(/^\s*[-*•]\s+(.*)$/))){prefix="• "; line=m[1]}
  else if(/^\s*\|?\s*:?-{2,}/.test(line)&&/-\s*\|/.test(line)) return "";
  else if(/^\s*\|.*\|\s*$/.test(line)){line=line.trim().replace(/^\||\|$/g,"").split("|").map(function(c){return c.trim()}).join("   |   ")}
  var runs=(prefix+line).split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(function(part){
    var bold=/^\*\*[^*]+\*\*$/.test(part)||size>0, t=part.replace(/^\*\*|\*\*$/g,"").replace(/`/g,"");
    return '<w:r><w:rPr>'+(bold?'<w:b/><w:bCs/>':'')+(size?'<w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/>':'')+(rtl?'<w:rtl/>':'')+'</w:rPr><w:t xml:space="preserve">'+xmlEsc(t)+'</w:t></w:r>';
  }).join("");
  return '<w:p><w:pPr>'+(rtl?'<w:bidi/><w:jc w:val="right"/>':'')+'<w:spacing w:after="120"/></w:pPr>'+runs+'</w:p>';
}
async function docxFromMarkdown(md,rtl){
  if(!window.JSZip) await loadScript(lib("jszip/3.10.1/jszip.min.js"));
  var zip=new window.JSZip();
  zip.file("[Content_Types].xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file("_rels/.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  var body=md.split("\n").filter(function(l){return !/^```/.test(l)}).map(function(l){return l.trim()?docxPara(l,rtl):'<w:p/>'}).join("");
  zip.file("word/document.xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>');
  return zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
/* ================= University data and the graduation tracker (shown in Progress) =================
   The student picks country -> university -> major in onboarding (75-site.js). This file loads the data
   and draws "Your road to graduation" in the Progress page. */
/* Data layers, from most to least trusted:
   1. data/catalog/*.json  official study plans scraped from the university's own site (tools/fetch_aau.py)
   2. AI search            Claude + web search limited to the university's domain, with sources shown
   3. Manual               the student pastes or uploads their own study plan
   The world list of universities (data/unis/*.json) comes from the open Hipo dataset (MIT). */
var uniIdx=null, catIdx=null, uniCountry={}, catCache={}, uniCtl=null, uniBusyMsg="", uniFac="", uniQ="", uniShow="all", uniManualOpen=false;
var uniDraft={name:"",text:""}, uniTyping=0, GROUP_ORDER=["university","faculty","major","ancillary","other","remedial","complementary"];

function getJSON(path){return fetch("data/"+path).then(function(r){if(!r.ok) throw new Error(r.status); return r.json()})}
function uniState(){var u=state.uni; if(!u.st||typeof u.st!=="object") u.st={}; if(!(u.perSem>=6)) u.perSem=15; return u}
function regionName(cc){try{return new Intl.DisplayNames([state.lang==="en"?"en":"ar"],{type:"region"}).of(cc)}catch(e){return cc}}
function loc(o){if(!o) return ""; if(typeof o==="string") return o; return (state.lang!=="en"&&o.ar)?o.ar:(o.en||o.ar||"")}
function fold(s){return String(s||"").toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0300-\u036f]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[^\p{L}\p{N}]+/gu," ").trim()}
function matches(hay,q){var h=fold(hay); return fold(q).split(" ").every(function(w){return !w||h.indexOf(w)>=0})}
function safeUrl(u){return typeof u==="string"&&/^https:\/\/[^\s"<>]+$/.test(u)?u:""}
function link(u,text){u=safeUrl(u); return u?'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(text||u)+'</a>':esc(text||"")}
function loadIndexes(){
  if(uniIdx&&catIdx) return Promise.resolve();
  return Promise.all([getJSON("unis/index.json"),getJSON("catalog/index.json")]).then(function(r){uniIdx=r[0]; catIdx=r[1]});
}
function catFor(dom){return (catIdx||[]).filter(function(c){return c.dom===dom})[0]||null}
function loadCountry(cc){return uniCountry[cc]?Promise.resolve(uniCountry[cc]):getJSON("unis/"+cc+".json").then(function(a){uniCountry[cc]=a; return a})}
function loadCat(id){return catCache[id]?Promise.resolve(catCache[id]):getJSON("catalog/"+id+".json").then(function(c){catCache[id]=c; return c})}

function busyHtml(){
  if(!uniBusyMsg) return "";
  return '<div class="banner" style="margin-bottom:14px"><p role="status">'+esc(uniBusyMsg)+'</p><button class="btn sm ghost" type="button" data-u="stop">'+esc(L().stop)+'</button></div>';
}
/* ================= The student's university system: grades, exam weights, attendance =================
   Three layers, most trusted first:
   1. "ver"  the university's official regulations, collected from its website (data/systems/*.json)
   2. "me"/"ai" the system the student entered, or found on the university's own website with Claude's web search
   3. "tpl"  the scale most common in the university's country, applied automatically and labelled as approximate */
var SYS_TPL={
  us4:{kind:"letters",grades:[["A","A",4],["A-","A-",3.7],["B+","B+",3.3],["B","B",3],["B-","B-",2.7],["C+","C+",2.3],["C","C",2],["C-","C-",1.7],["D+","D+",1.3],["D","D",1],["F","F",0]],
    passCourse:60,passGpa:2,standing:[[3.5,"ممتاز","Excellent"],[3,"جيد جداً","Very good"],[2.5,"جيد","Good"],[2,"مقبول","Satisfactory"],[0,"ضعيف","Weak"]],
    assess:[{k:"mid",w:30},{k:"work",w:20},{k:"final",w:50}]},
  sa5:{kind:"letters",grades:[["A+","أ+",5],["A","أ",4.75],["B+","ب+",4.5],["B","ب",4],["C+","ج+",3.5],["C","ج",3],["D+","د+",2.5],["D","د",2],["F","هـ",1]],
    passCourse:60,passGpa:2,standing:[[4.5,"ممتاز","Excellent"],[3.75,"جيد جداً","Very good"],[2.75,"جيد","Good"],[2,"مقبول","Pass"],[0,"ضعيف","Weak"]],
    assess:[{k:"first",w:20},{k:"second",w:20},{k:"work",w:20},{k:"final",w:40}]},
  n20:{kind:"numeric",max:20,pass:10,higher:true,standing:[[16,"ممتاز","Très bien"],[14,"جيد جداً","Bien"],[12,"جيد","Assez bien"],[10,"مقبول","Passable"],[0,"راسب","Ajourné"]],
    assess:[{k:"work",w:40},{k:"final",w:60}]},
  de:{kind:"numeric",max:5,min:1,pass:4,higher:false,standing:[[1.5,"ممتاز","sehr gut"],[2.5,"جيد جداً","gut"],[3.5,"جيد","befriedigend"],[4,"مقبول","ausreichend"],[5,"راسب","nicht ausreichend"]],
    assess:[{k:"final",w:100}]},
  uk:{kind:"numeric",max:100,pass:40,higher:true,standing:[[70,"مرتبة أولى","First"],[60,"ثانية عليا","Upper second (2:1)"],[50,"ثانية دنيا","Lower second (2:2)"],[40,"ثالثة","Third"],[0,"راسب","Fail"]],
    assess:[{k:"work",w:30},{k:"final",w:70}]},
  pct:{kind:"numeric",max:100,pass:50,higher:true,standing:[[85,"ممتاز","Excellent"],[75,"جيد جداً","Very good"],[65,"جيد","Good"],[50,"مقبول","Pass"],[0,"راسب","Fail"]],
    assess:[{k:"mid",w:30},{k:"work",w:20},{k:"final",w:50}]}
};
var SYS_CC={SA:"sa5",MA:"n20",DZ:"n20",TN:"n20",FR:"n20",BE:"n20",LU:"n20",SN:"n20",CI:"n20",CM:"n20",ML:"n20",MR:"n20",
  DE:"de",AT:"de",GB:"uk",IE:"uk",US:"us4",CA:"us4",JO:"us4",EG:"us4",PS:"us4",LB:"us4",IQ:"us4",SY:"us4",YE:"us4",SD:"us4",LY:"us4",
  KW:"us4",AE:"us4",QA:"us4",BH:"us4",OM:"us4",TR:"us4",MY:"us4",PK:"us4",NG:"us4"};
var ASSESS_KEYS=["first","second","mid","work","project","lab","final"];
function uniSys(){
  var u=state.uni||{}, c=u.dom&&typeof catFor==="function"?catFor(u.dom):null;
  if(c&&c.sys) return Object.assign({kind:"letters",tag:"ver"},c.sys);
  if(!u.dom&&!u.cc) return null;
  var name={ar:(state.profile&&state.profile.uniName)||u.uname||"",en:u.uname||(state.profile&&state.profile.uniName)||""};
  if(u.sys&&typeof u.sys==="object") return Object.assign({name:name},u.sys);
  var t=SYS_TPL[SYS_CC[u.cc]||"pct"];
  return Object.assign({tag:"tpl",tpl:SYS_CC[u.cc]||"pct",name:name},JSON.parse(JSON.stringify(t)));
}
function sysTagHtml(s){var l=L(); return '<span class="vtag'+(s.tag==="ver"?"":s.tag==="ai"?" ai":s.tag==="me"?" me":" tpl")+'">'+(s.tag==="ver"?"✓ ":"")+esc(l.sysTag[s.tag])+'</span>'}
function sysName(s){return loc(s.name)||L().sysYourUni}
function examKinds(){var s=uniSys(), ks=["quick"]; (s?s.assess:[{k:"first"},{k:"second"},{k:"final"}]).forEach(function(a){if(["first","second","mid","final"].indexOf(a.k)>=0&&ks.indexOf(a.k)<0) ks.push(a.k)}); return ks}
function examLabel(k){var l=L(), s=uniSys(), p=s&&s.assess.filter(function(a){return a.k===k})[0]; return l.examKinds[k]+(p?" ("+p.w+"%)":"")}
function renderExamTypes(){
  var sel=$("examType"); if(!sel) return; var v=sel.value||"quick", l=L(), s=uniSys(), ks=examKinds();
  if(ks.indexOf(v)<0) v="quick";
  sel.innerHTML=ks.map(function(k){return '<option value="'+k+'"'+(k===v?" selected":"")+'>'+esc(examLabel(k))+'</option>'}).join("");
  $("examTypeNote").textContent=s?l.examSysNote(sysName(s)):"";
}
/* standing and pass/fail for an average, in letters (points) or numeric scales */
function standingOf(v,S){var hi=S.kind!=="numeric"||S.higher!==false; var st=S.standing.filter(function(x){return hi?v>=x[0]:v<=x[0]})[0]||S.standing[S.standing.length-1]; return state.lang==="en"?st[2]:st[1]}
function standingTxt(v,S){
  var l=L(), below=S.kind==="numeric"?(S.higher===false?v>S.pass:v<S.pass):v<S.passGpa;
  return l.gpaStanding(standingOf(v,S))+(below?" "+l.gpaBelow(S.kind==="numeric"?S.pass:S.passGpa):"");
}
var sysEditOpen=false, sysDraft=null;
function sysCard(){
  var s=uniSys(), l=L(), u=uniState(); if(!s) return "";
  var parts=s.assess.map(function(a){return esc(l.assessK[a.k]||a.k)+" <b>"+a.w+"%</b>"+(a.weeks?' <span class="soft small">('+esc(l.weekN(a.weeks))+')</span>':"")}).join(" · ");
  var scale=s.kind==="numeric"?l.sysNumeric(s.min||0,s.max,s.pass,s.higher!==false):l.sysLetters(s.grades.map(function(g){return (state.lang!=="en"&&g[1]!==g[0]?g[1]:g[0])+" "+g[2]}).join("، "));
  var lpc=s.lecturesPerCredit||16, now=Object.keys(u.st).filter(function(id){return u.st[id]==="n"}), abs=u.abs||{};
  var rows=s.absenceMax&&uniPlanNow?now.filter(function(id){return uniPlanNow.courses[id]}).map(function(id){
    var cr=crOf(uniPlanNow,id)||3, max=Math.floor(cr*lpc*s.absenceMax/100), n=abs[id]||0, st=n>max?2:n>=max*0.7?1:0;
    return '<li><span>'+esc(courseName(uniPlanNow,id))+'</span><span class="absc"><button class="iconbtn sm" type="button" data-u="abs" data-c="'+esc(id)+'" data-v="-1" aria-label="−">−</button><b class="chip st'+st+'">'+esc(l.absOf(n,max))+'</b><button class="iconbtn sm" type="button" data-u="abs" data-c="'+esc(id)+'" data-v="1" aria-label="+">+</button></span></li>';
  }).join(""):"";
  return '<div class="sheet tape" style="margin-top:16px" id="sysCard"><div class="row c" style="justify-content:space-between;gap:8px"><h3 style="margin:0">'+esc(l.sysH(sysName(s)))+'</h3>'+sysTagHtml(s)+'</div>'+
    (s.tag==="tpl"?'<p class="soft small" style="margin:6px 0 0">'+esc(l.sysTplNote)+'</p>':"")+
    '<p style="margin:8px 0 0">'+esc(scale)+'</p>'+
    '<p style="margin:6px 0 0">'+esc(l.sysMarks)+' '+parts+'</p>'+
    (s.assessAlt?'<p class="soft small" style="margin:4px 0 0">'+esc(l.sysAlt(s.assessAlt.mid,s.assessAlt.weeks,s.assessAlt.work))+'</p>':"")+
    (s.kind!=="numeric"?'<p style="margin:6px 0 0">'+esc(l.sysPass(s.passCourse,s.passGpa))+'</p>':"")+
    (s.absenceMax?'<p style="margin:8px 0 0"><b>'+esc(l.sysAbs(s.absenceMax))+'</b></p>'+(rows?'<ul class="nextlist absl">'+rows+'</ul>':'<p class="soft small" style="margin:4px 0 0">'+esc(l.sysAbsNone)+'</p>'):'<p class="soft small" style="margin:8px 0 0">'+esc(l.sysAbsUnknown)+'</p>')+
    (s.sources&&s.sources.length?'<p class="srcline">'+esc(s.tag==="ver"?l.uniSourceOff:l.uniSources)+' '+s.sources.map(function(x){return link(x.url,loc(x.title)||x.url)}).join(" · ")+'</p>':"")+
    (s.tag!=="ver"?'<div class="actions" style="margin-top:10px"><button class="btn sm" type="button" data-u="sysedit">'+esc(l.sysEdit)+'</button>'+(sample&&sample.search&&state.uni.dom?'<button class="btn sm ghost" type="button" data-u="sysai">'+esc(l.sysAiFind)+'</button>':"")+(s.tag!=="tpl"?'<button class="link" type="button" data-u="sysreset">'+esc(l.sysReset)+'</button>':"")+'</div>'+(sysEditOpen?sysFormHtml(s):""):"")+
    '</div>';
}
function sysFormHtml(s){
  var l=L(), d=sysDraft||(sysDraft=JSON.parse(JSON.stringify(s)));
  var tplSel='<select id="sysTpl" aria-label="'+esc(l.sysTplL)+'"><option value="">—</option>'+Object.keys(SYS_TPL).map(function(k){return '<option value="'+k+'"'+(d.tpl===k?" selected":"")+'>'+esc(l.sysTpls[k])+'</option>'}).join("")+'</select>';
  var grades=d.kind==="numeric"?'<div class="row"><div class="field"><label for="sysMax">'+esc(l.sysMaxL)+'</label><input type="number" id="sysMax" value="'+esc(d.max)+'"></div><div class="field"><label for="sysPassN">'+esc(l.sysPassNL)+'</label><input type="number" id="sysPassN" step="0.1" value="'+esc(d.pass)+'"></div></div>':
    '<div style="margin-top:8px"><label for="sysGrades">'+esc(l.sysGradesL)+'</label><textarea id="sysGrades" dir="ltr">'+esc(d.grades.map(function(g){return g[0]+" = "+g[2]}).join("\n"))+'</textarea></div>'+
    '<div class="row"><div class="field"><label for="sysPassC">'+esc(l.sysPassCL)+'</label><input type="number" id="sysPassC" value="'+esc(d.passCourse)+'"></div><div class="field"><label for="sysPassG">'+esc(l.sysPassGL)+'</label><input type="number" id="sysPassG" step="0.01" value="'+esc(d.passGpa)+'"></div></div>';
  var sum=d.assess.reduce(function(a,p){return a+(+p.w||0)},0);
  return '<div class="sheet sysform" style="margin-top:12px"><div class="field"><label for="sysTpl">'+esc(l.sysTplL)+'</label>'+tplSel+'</div>'+grades+
    '<h4 style="margin:12px 0 0">'+esc(l.sysMarks)+' <span class="soft small">('+esc(l.sysSum(sum))+')</span></h4>'+
    d.assess.map(function(p,i){return '<div class="prow"><select data-sysk="'+i+'" aria-label="'+esc(l.sysPartL)+'">'+ASSESS_KEYS.map(function(k){return '<option value="'+k+'"'+(k===p.k?" selected":"")+'>'+esc(l.assessK[k])+'</option>'}).join("")+'</select><input type="number" min="0" max="100" data-sysw="'+i+'" value="'+esc(p.w)+'" aria-label="%"><button class="x" type="button" data-u="sysdel" data-i="'+i+'" aria-label="×">×</button></div>'}).join("")+
    '<button class="link" type="button" data-u="sysadd">'+esc(l.sysAddPart)+'</button>'+
    '<div class="row"><div class="field"><label for="sysAbs">'+esc(l.sysAbsL)+'</label><input type="number" id="sysAbs" min="0" max="100" value="'+esc(d.absenceMax||"")+'"></div></div>'+
    '<div class="actions" style="margin-top:10px"><button class="btn sm primary" type="button" data-u="syssave">'+esc(l.save)+'</button><button class="btn sm ghost" type="button" data-u="syscancel">'+esc(l.cancel)+'</button></div></div>';
}
function sysFromForm(){
  var d=sysDraft, l=L(); if(!d) return null;
  if(d.kind==="numeric"){d.max=+$("sysMax").value||d.max; d.pass=+$("sysPassN").value||d.pass}
  else{
    var g=$("sysGrades").value.split(/\n+/).map(function(line){var m=line.match(/^\s*([^=:\s]+)\s*[=:\s]\s*([0-9.]+)\s*$/); return m?[m[1].slice(0,6),m[1].slice(0,6),+m[2]]:null}).filter(Boolean);
    if(g.length<2){toast(l.sysBadGrades); return null}
    d.grades=g.sort(function(a,b){return b[2]-a[2]}); d.passCourse=+$("sysPassC").value||d.passCourse; d.passGpa=+$("sysPassG").value||d.passGpa;
  }
  d.assess=d.assess.filter(function(p){return +p.w>0});
  var sum=d.assess.reduce(function(a,p){return a+(+p.w||0)},0);
  if(sum!==100){toast(l.sysSum(sum)); return null}
  var ab=+$("sysAbs").value; d.absenceMax=ab>0&&ab<100?ab:null;
  delete d.name; d.tag="me"; return d;
}
/* Claude (with the student's key): read the grading and exam regulations on the university's own website */
function sysAiFind(){
  var u=state.uni, l=L(); if(!(sample&&sample.search)) return;
  uniBusy(l.sysAiSearching);
  var prompt="Find the official undergraduate grading system of "+(u.uname||u.dom)+" on its official website ("+u.dom+"): the letter grades with their grade points (or the numeric scale), the pass mark for a course, the minimum cumulative GPA, how a course grade is split between exams and coursework, and the maximum allowed absence. Use only what the official site states.\n"+
    "Reply with one short sentence, then a JSON code block exactly like:\n```json\n{\"kind\":\"letters\",\"grades\":[[\"A\",4]],\"passCourse\":50,\"passGpa\":2,\"assess\":[{\"k\":\"first\",\"w\":20}],\"absenceMax\":15}\n```\nk is one of first, second, mid, work, project, lab, final, and the weights add up to 100. Use null for anything the site does not state. If you find nothing official, return {}.";
  sample.search(prompt,{domains:[u.dom],effort:"medium",maxUses:6,signal:uniCtl.signal}).then(function(r){
    var j=parseJsonBlock(r.text)||{}, base=uniSys(), d=JSON.parse(JSON.stringify(base));
    var g=Array.isArray(j.grades)?j.grades.map(function(x){return Array.isArray(x)&&x[0]&&isFinite(+x[1])?[String(x[0]).slice(0,6),String(x[0]).slice(0,6),+x[1]]:null}).filter(Boolean):[];
    var as=Array.isArray(j.assess)?j.assess.filter(function(a){return a&&ASSESS_KEYS.indexOf(a.k)>=0&&+a.w>0}).map(function(a){return {k:a.k,w:+a.w}}):[];
    uniBusyMsg="";
    if(g.length<2&&!as.length){toast(l.sysAiNone); return renderUni()}
    if(g.length>=2){d.kind="letters"; d.grades=g; delete d.max}
    if(as.length&&as.reduce(function(a,p){return a+p.w},0)===100) d.assess=as;
    if(+j.passCourse>0) d.passCourse=+j.passCourse; if(+j.passGpa>0) d.passGpa=+j.passGpa; if(+j.absenceMax>0&&+j.absenceMax<100) d.absenceMax=+j.absenceMax;
    delete d.name; d.tag="ai"; d.sources=(r.sources||[]).slice(0,4).map(function(s){return {title:{en:s.title,ar:s.title},url:s.url}});
    u.sys=d; save(); renderUni(); renderExamTypes();
  }).catch(uniFail);
}
function isUniStudent(){var p=state.profile||{}; return p.stage===2||(p.stage==null&&!!state.onboarded&&(state.tutor||{}).level!=="school")}
function renderUni(){
  var box=$("uniBody"), u=uniState(), l=L();
  if(!IS_WEB){box.innerHTML='<p class="banner">'+esc(l.uniWebOnly)+'</p>'; return Promise.resolve()}
  return loadIndexes().then(function(){
    if(!u.dom) return renderUniPrompt();
    if(!u.pid) return renderMajorPick();
    return renderTracker();
  }).catch(function(){box.innerHTML='<p class="error">'+esc(l.uniLoadFail)+'</p>'});
}
/* Progress page: the tracker appears for university students (or anyone who picked a university). */
function renderGrad(){
  var on=IS_WEB&&(isUniStudent()||!!(state.uni&&state.uni.dom));
  $("gradSec").hidden=!on; if(on) renderUni();
}
function renderUniPrompt(){
  var l=L(), p=state.profile||{};
  $("uniBody").innerHTML='<div class="sheet tape mint"><p style="margin:0 0 12px">'+esc(p.uniName?p.uniName+(p.major?" · "+p.major:"")+" — ":"")+esc(l.gradPickP)+'</p><button class="btn primary sm" type="button" data-u="pickuni">'+esc(l.uniNudgeBtn)+'</button></div>';
}

/* ---------- the major (kept here for universities without a verified catalog, and to change the plan) ---------- */
function uniHeader(withMajor){
  var u=state.uni, l=L(), c=catFor(u.dom);
  return '<div class="uni-head"><div><h2>'+esc(c?loc(c.name):u.uname)+'</h2><p class="soft small">'+esc(regionName(u.cc))+' · <bdi>'+esc(u.dom)+'</bdi></p></div>'+
    '<div class="actions">'+(withMajor?'<button class="btn sm ghost" type="button" data-u="chmajor">'+esc(l.uniChangeMajor)+'</button>':'')+'<button class="btn sm ghost" type="button" data-u="chuni">'+esc(l.uniChangeUni)+'</button></div></div>';
}
function renderMajorPick(){
  uniPlanNow=null;   // no plan chosen yet: the absence list must not show another plan's courses
  var u=state.uni, l=L(), c=catFor(u.dom), box=$("uniBody");
  if(c){
    box.innerHTML=busyHtml()+'<div class="sheet tape mint">'+uniHeader(false)+'<p class="soft small" style="margin:6px 0 0">'+esc(l.uniLoading)+'</p></div>';
    return loadCat(c.id).then(function(cat){
      var facs=cat.faculties.map(function(f){return f.en});
      var progs=cat.programs.filter(function(p){return (!uniFac||p.fac===uniFac)&&matches(p.en+" "+p.ar,uniQ)});
      box.innerHTML='<div class="sheet tape mint">'+uniHeader(false)+
        '<p class="srcline"><span class="vtag">✓ '+esc(l.uniVerTag)+'</span> '+esc(l.uniSourceOff)+' '+link(cat.source,cat.domain)+' · '+esc(l.uniFetched(cat.fetched))+'</p>'+
        '<div class="field" style="margin-top:12px"><label for="majSearch">'+esc(l.uniMajorQ)+'</label><input type="search" id="majSearch" autocomplete="off" placeholder="'+esc(l.uniMajorSearchP)+'" value="'+esc(uniQ)+'"></div>'+
        '<div class="chips facs" role="group" aria-label="'+esc(l.uniFaculty)+'"><button type="button" data-u="fac" data-f="" aria-pressed="'+(!uniFac)+'">'+esc(l.uniAllFacs)+'</button>'+
        cat.faculties.map(function(f){return '<button type="button" data-u="fac" data-f="'+esc(f.en)+'" aria-pressed="'+(uniFac===f.en)+'">'+esc(loc(f))+'</button>'}).join("")+'</div>'+
        '<ul class="pick" aria-label="'+esc(l.uniMajorQ)+'">'+(progs.length?progs.map(function(p){
          var f=cat.faculties[facs.indexOf(p.fac)];
          return '<li><button type="button" data-u="prog" data-p="'+esc(p.id)+'"><span><span class="rtl">'+esc(loc(p))+'</span><span class="sub rtl">'+esc(loc(f))+' · '+esc(l.uniHours(p.hours))+(p.degree==="diploma"?" · "+esc(l.uniDiploma):"")+'</span></span><span class="soft small">'+(p.groups?esc(l.uniNCourses(p.groups.reduce(function(a,g){return a+g.c.length},0))):"")+'</span></button></li>';
        }).join(""):'<li class="empty">'+esc(l.uniNoMatch)+'</li>')+'</ul>'+
        '<p class="soft small" style="margin:10px 0 0">'+esc(l.uniNotListed)+' <button class="link" type="button" data-u="manual">'+esc(l.uniManual)+'</button></p>'+
        (uniManualOpen?manualHtml():"")+mineHtml()+'</div>'+sysCard();
    });
  }
  var ai=state.uniAi[u.dom];
  var hasAI=!!(sample&&sample.search);   // searching the university's site needs Claude's web search
  box.innerHTML=busyHtml()+'<div class="sheet tape mint">'+uniHeader(false)+
    '<p style="margin:12px 0 10px">'+esc(l.uniNoCat)+'</p>'+
    '<div class="grad" style="margin-top:0">'+
      '<div class="sheet"><h3>'+esc(l.uniAiFind)+'</h3><p class="soft small">'+esc(l.uniAiFindLede)+'</p>'+
        (hasAI?'<button class="btn primary sm" type="button" data-u="aiprogs"'+(uniBusyMsg?" disabled":"")+'>'+esc(ai?l.uniAiAgain:l.uniAiFind)+'</button><p class="soft small" style="margin:8px 0 0">'+esc(l.uniCost)+'</p>':'<a class="btn sm primary" href="#tutor">'+esc(l.lensKeyBtn)+'</a> <span class="soft small">'+esc(l.lensNeedKey)+'</span>')+'</div>'+
      '<div class="sheet"><h3>'+esc(l.uniManual)+'</h3><p class="soft small">'+esc(l.uniManualLede)+'</p><button class="btn sm" type="button" data-u="manual">'+esc(l.uniManual)+'</button></div>'+
    '</div>'+
    (uniManualOpen?manualHtml():"")+
    (ai&&ai.programs.length?'<h3 style="margin:18px 0 0">'+esc(l.uniMajorQ)+' <span class="vtag ai">'+esc(l.uniAiTag)+'</span></h3><ul class="pick">'+ai.programs.map(function(p,i){
      return '<li><button type="button" data-u="aiprog" data-i="'+i+'"><span><span class="rtl">'+esc(loc(p))+'</span><span class="sub rtl">'+esc(p.faculty||"")+'</span></span>'+(state.uniPlans[u.dom+"|ai:"+i]?'<span class="vtag ai">✓</span>':'')+'</button></li>';
    }).join("")+'</ul>'+sourcesHtml(ai.sources):"")+
    mineHtml()+'</div>'+sysCard();
}
function mineHtml(){
  var u=state.uni, l=L(), mine=Object.keys(state.uniPlans).filter(function(k){return k.indexOf(u.dom+"|me:")===0});
  return mine.length?'<h3 style="margin:18px 0 0">'+esc(l.uniMine)+'</h3><ul class="pick">'+mine.map(function(k){return '<li><button type="button" data-u="mine" data-k="'+esc(k)+'"><span class="rtl">'+esc(loc(state.uniPlans[k].name))+'</span><span class="vtag me">'+esc(l.uniMeTag)+'</span></button></li>'}).join("")+'</ul>':"";
}
function sourcesHtml(src){
  if(!src||!src.length) return "";
  return '<p class="srcline">'+esc(L().uniSources)+' '+src.slice(0,6).map(function(s){return link(s.url,(s.title||s.url).slice(0,70))}).join(" · ")+'</p>';
}
function manualHtml(){
  var l=L();
  return '<div class="sheet" style="margin-top:14px" id="uniManual"><h3>'+esc(l.uniManual)+'</h3>'+
    '<div class="field"><label for="upName">'+esc(l.uniPlanName)+'</label><input type="text" id="upName" maxlength="120" autocomplete="off" value="'+esc(uniDraft.name)+'"></div>'+
    '<div style="margin-top:10px"><label for="upText">'+esc(l.uniPlanText)+'</label><textarea id="upText" rows="6" maxlength="60000" placeholder="'+esc(l.uniPlanTextP)+'">'+esc(uniDraft.text)+'</textarea></div>'+
    '<div class="row c" style="margin-top:10px;gap:10px"><label class="btn sm ghost" style="margin:0;color:var(--ink)"><svg><use href="#i-up"/></svg><span>'+esc(l.uniPlanFile)+'</span><input type="file" id="upFile" accept=".pdf,.docx,.xlsx,.txt,.csv" hidden></label>'+
    '<button class="btn sm primary" type="button" data-u="manualgo">'+esc(l.uniPlanGo)+'</button></div></div>';
}

/* ---------- plans: one shape for every source ---------- */
/* plan = {name, groups:[{g,k,h,c:[ids]}], courses:{id:{en,ar,cr}}, pre:{id:[ids]}, total, source, sources, tag} */
function groupKey(name){
  var n=fold(name);
  if(/remedial|استدراك/.test(n)) return "remedial";
  if(/complementary|تكميل/.test(n)) return "complementary";
  if(/universit|جامع/.test(n)) return "university";
  if(/facult|college|school|كليه/.test(n)) return "faculty";
  if(/ancillar|support|مساند/.test(n)) return "ancillary";
  if(/major|special|department|program|تخصص|قسم/.test(n)) return "major";
  return "other";
}
function num(x,max){x=+x; return isFinite(x)&&x>0&&x<=max?Math.round(x):null}
function str(x,max){return typeof x==="string"?x.replace(/\s+/g," ").trim().slice(0,max):""}
function planFromJson(j,name){
  var courses={}, groups=[], byKey={}, n=0, pending=[];
  (Array.isArray(j&&j.groups)?j.groups:[]).slice(0,30).forEach(function(g){
    var ids=[];
    (Array.isArray(g&&g.courses)?g.courses:[]).forEach(function(c){
      if(n>=300) return;
      var nm=str(c&&c.name,160); if(!nm) return;
      var code=str(c.code,24).replace(/[^\w\- ]/g,""), id=code||("x"+(++n));
      if(courses[id]) id=id+"_"+(++n); else n++;
      courses[id]={en:nm,ar:/[\u0600-\u06FF]/.test(nm)?nm:"",cr:num(c.cr,30)||0,code:code};
      byKey[fold(nm)]=id; if(code) byKey[fold(code)]=id;
      if(Array.isArray(c.pre)) pending.push([id,c.pre]);
      ids.push(id);
    });
    if(ids.length) groups.push({g:groupKey(str(g.name,80)),label:str(g.name,80),k:/elect|اختيار/i.test(String(g.kind||"")+" "+String(g.name||""))?"elective":"compulsory",h:num(g.hours,120),c:ids});
  });
  var pre={};
  pending.forEach(function(p){var ids=p[1].map(function(x){return byKey[fold(String(x))]}).filter(function(x){return x&&x!==p[0]}); if(ids.length) pre[p[0]]=ids});
  return {name:{en:name,ar:/[\u0600-\u06FF]/.test(name)?name:""},groups:groups,courses:courses,pre:pre,total:num(j&&j.total_hours,250),source:safeUrl(j&&j.source)};
}
function parsePlanLocally(text,name){
  var groups=[{name:"",kind:"compulsory",courses:[]}];
  text.split(/\n/).forEach(function(line){
    var t=line.replace(/[|\t]+/g," ").replace(/\s+/g," ").trim(), m;
    if(!t) return;
    if((m=t.match(/^([A-Za-z]{0,6}\s?-?\d{3,9})\s+(.+?)\s+(\d{1,2})(?:\s|$)/))) groups[0].courses.push({code:m[1],name:m[2],cr:+m[3]});
    else if((m=t.match(/^(.{3,120}?)\s+(\d{1,2})$/))) groups[0].courses.push({name:m[1],cr:+m[2]});
  });
  return planFromJson({groups:groups},name);
}
function getPlan(){
  var u=state.uni;
  if(u.src==="cat") return loadCat(u.cat).then(function(cat){
    var p=cat.programs.filter(function(x){return x.id===u.pid})[0]; if(!p) return null;
    return {name:{en:p.en,ar:p.ar},groups:p.groups||[],courses:cat.courses,pre:p.pre||{},total:p.hours,source:p.plan||p.page||cat.source,fetched:cat.fetched,tag:"ver"};
  });
  var p=state.uniPlans[u.dom+"|"+u.pid];
  return Promise.resolve(p?Object.assign({tag:u.src==="ai"?"ai":"me"},p):null);
}

/* ---------- graduation maths ---------- */
function crOf(plan,id){return (plan.courses[id]||{}).cr||0}
function counted(g){return g.g!=="remedial"&&g.g!=="complementary"}
function planStats(plan){
  var st=state.uni.st, need=0, got=0, bars={}, order=[];
  plan.groups.forEach(function(g){
    if(!counted(g)) return;
    var all=g.c.reduce(function(a,id){return a+crOf(plan,id)},0), req=g.h||all;
    var done=Math.min(req,g.c.reduce(function(a,id){return a+(st[id]==="d"?crOf(plan,id):0)},0));
    var key=g.g==="other"?"o:"+loc(g.label):g.g;
    if(!bars[key]){bars[key]={g:g.g,label:g.label,req:0,done:0}; order.push(key)}
    bars[key].req+=req; bars[key].done+=done; need+=req; got+=done;
  });
  var total=plan.total||need;
  return {total:total,got:Math.min(got,total),left:Math.max(0,total-got),pct:total?Math.min(100,Math.round(got/total*100)):0,bars:order.map(function(k){return bars[k]})};
}
function level(id){var m=String(id).match(/(\d)\d\d$/); return m?+m[1]:9}
/* Remedial courses depend on a placement test (many students are exempt), so they never block a course. */
function remedialSet(plan){
  if(!plan._rem){plan._rem={}; plan.groups.forEach(function(g){if(g.g==="remedial") g.c.forEach(function(id){plan._rem[id]=1})})}
  return plan._rem;
}
function missingPre(plan,id){var rem=remedialSet(plan); return (plan.pre[id]||[]).filter(function(p){return plan.courses[p]&&!rem[p]&&state.uni.st[p]!=="d"})}
function available(plan){
  var st=state.uni.st, seen={}, out=[];
  plan.groups.forEach(function(g,gi){
    if(!counted(g)) return;
    if(g.k==="elective"&&g.h){var d=g.c.reduce(function(a,id){return a+(st[id]==="d"?crOf(plan,id):0)},0); if(d>=g.h) return}
    g.c.forEach(function(id){
      if(st[id]||seen[id]||missingPre(plan,id).length) return;
      seen[id]=1; out.push({id:id,el:g.k==="elective",lvl:level(id),gi:gi});
    });
  });
  out.sort(function(a,b){return (a.el-b.el)||(a.lvl-b.lvl)||(a.gi-b.gi)});
  var room=state.uni.perSem;
  out.forEach(function(x){var c=crOf(plan,x.id); if(!x.el&&c<=room){x.pick=true; room-=c}});
  out.forEach(function(x){var c=crOf(plan,x.id); if(x.el&&c<=room&&!out.some(function(y){return y.pick&&y.el&&y.gi===x.gi})){x.pick=true; room-=c}});
  return out;
}
function courseName(plan,id){return loc(plan.courses[id])||id}

/* ---------- step 3: my courses and the tracker ---------- */
var uniPlanNow=null;
function renderTracker(){
  var l=L(), u=uniState(), box=$("uniBody");
  return getPlan().then(function(plan){
    uniPlanNow=plan;
    if(!plan){u.pid=""; save(); return renderMajorPick()}
    if(!plan.groups.length){
      box.innerHTML='<div class="sheet tape">'+uniHeader(true)+'<h3 style="margin-top:12px">'+esc(loc(plan.name))+'</h3><p class="banner">'+esc(l.uniNoPlan)+' '+link(plan.source,l.uniOpenSource)+'</p><button class="btn sm" type="button" data-u="manual">'+esc(l.uniManual)+'</button>'+(uniManualOpen?manualHtml():"")+'</div>';
      return;
    }
    var s=planStats(plan), av=available(plan), now=Object.keys(u.st).filter(function(id){return u.st[id]==="n"&&plan.courses[id]});
    var sems=Math.ceil(s.left/u.perSem), tag={ver:['',l.uniVerTag],ai:[' ai',l.uniAiTag],me:[' me',l.uniMeTag]}[plan.tag];
    var perSel='<select id="uniPerSem" style="width:auto;min-height:36px;display:inline-block" aria-label="'+esc(l.gradPerSem)+'">'+[9,12,15,18,21].map(function(h){return '<option'+(h===u.perSem?" selected":"")+'>'+h+'</option>'}).join("")+'</select>';
    var html='<div class="sheet tape">'+uniHeader(true)+
      '<div class="row c" style="justify-content:space-between;margin-top:12px;gap:8px"><h2 style="margin:0;font-size:1.15rem">'+esc(loc(plan.name))+'</h2><span class="vtag'+tag[0]+'">'+(plan.tag==="ver"?"✓ ":"")+esc(tag[1])+'</span></div>'+
      '<p class="srcline">'+(plan.source?esc(plan.tag==="ver"?l.uniSourceOff:l.uniSources)+' '+link(plan.source,l.uniOpenSource):"")+(plan.fetched?' · '+esc(l.uniFetched(plan.fetched)):"")+'</p>'+
      (plan.sources?sourcesHtml(plan.sources):"")+'</div>'+
      '<div class="grad">'+
        '<div class="sheet tape mint"><h3>'+esc(l.gradH)+'</h3><div class="bigpct">'+s.pct+'%</div>'+
          '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+s.pct+'" aria-label="'+esc(l.gradH)+'"><i style="width:'+s.pct+'%"></i></div>'+
          '<p style="margin:8px 0 0">'+esc(l.gradDone(s.got,s.total))+' · <b>'+esc(l.gradLeft(s.left))+'</b></p>'+
          (s.left?'<p class="soft small" style="margin:6px 0 0">'+esc(l.gradSem(sems))+' '+perSel+' '+esc(l.gradPerSem)+'</p>':'<p style="margin:6px 0 0">'+esc(l.gradAll)+'</p>')+
          '<div class="gbars">'+s.bars.map(function(b){var p=b.req?Math.round(b.done/b.req*100):0; return '<div class="gbar"><div class="row c"><span>'+esc(b.g!=="other"&&l.grp[b.g]||loc(b.label)||l.grp.other)+'</span><span class="soft small">'+esc(l.ofH(b.done,b.req))+'</span></div><div class="progress"><i style="width:'+p+'%"></i></div></div>'}).join("")+'</div>'+
          (plan.groups.some(function(g){return g.g==="remedial"})?'<p class="soft small" style="margin:10px 0 0">'+esc(l.gradRem)+'</p>':"")+
        '</div>'+
        '<div class="sheet tape pink"><h3>'+esc(l.nextH)+'</h3><p class="soft small" style="margin:2px 0 0">'+esc(l.nextLede(u.perSem))+'</p>'+
          (Object.keys(u.st).length?(av.length?'<ul class="nextlist">'+av.slice(0,14).map(function(x){return '<li><span>'+(x.pick?'★ ':'')+esc(courseName(plan,x.id))+(x.el?' <span class="soft small">('+esc(l.kind.elective)+')</span>':'')+'</span><span class="soft small">'+crOf(plan,x.id)+' '+esc(l.crH)+'</span></li>'}).join("")+'</ul><p class="soft small" style="margin:6px 0 0">'+esc(l.nextStar)+'</p>':'<p>'+esc(l.gradAll)+'</p>'):'<p class="soft small">'+esc(l.nextNone)+'</p>')+
          '<h3 style="margin-top:16px">'+esc(l.nowH)+'</h3>'+
          (now.length?'<ul class="nextlist">'+now.map(function(id){return '<li><span>'+esc(courseName(plan,id))+'</span><span class="soft small">'+crOf(plan,id)+' '+esc(l.crH)+'</span></li>'}).join("")+'</ul><button class="btn sm primary" type="button" data-u="toplan" style="margin-top:10px">'+esc(l.nowAdd)+'</button>':'<p class="soft small">'+esc(l.nowNone)+'</p>')+
        '</div>'+
      '</div>'+
      '<div class="row c" style="margin-top:18px;gap:10px;flex-wrap:wrap"><div class="seg" role="group" style="max-width:320px">'+
        ['all','left','now','done'].map(function(f){return '<button type="button" data-u="show" data-f="'+f+'" aria-pressed="'+(uniShow===f)+'">'+esc(l.uniShow[f])+'</button>'}).join("")+'</div>'+
        '<div class="field" style="flex:1 1 220px"><input type="search" id="crsSearch" autocomplete="off" placeholder="'+esc(l.searchCourse)+'" aria-label="'+esc(l.searchCourse)+'" value="'+esc(uniQ)+'"></div></div>'+
      sysCard()+groupsHtml(plan)+
      '<p class="soft small" style="margin-top:16px"><button class="link" type="button" data-u="reset">'+esc(l.uniReset)+'</button></p>';
    box.innerHTML=html;
  });
}
function groupsHtml(plan){
  var l=L(), st=state.uni.st, out="";
  var gs=plan.groups.map(function(g,i){return {g:g,i:i}}).sort(function(a,b){return (GROUP_ORDER.indexOf(a.g.g)-GROUP_ORDER.indexOf(b.g.g))||(a.i-b.i)});
  gs.forEach(function(x){
    var g=x.g, ids=g.c.filter(function(id){
      var s=st[id]||"";
      if(uniShow==="left"&&s==="d") return false;
      if(uniShow==="now"&&s!=="n") return false;
      if(uniShow==="done"&&s!=="d") return false;
      var c=plan.courses[id]||{}; return matches((c.en||"")+" "+(c.ar||"")+" "+id,uniQ);
    });
    if(!ids.length) return;
    var title=(loc(g.label)||l.grp[g.g]||l.grp.other)+" · "+l.kind[g.k];
    out+='<section class="grp"><h3><span>'+esc(title)+'</span><span class="soft small">'+(g.k==="elective"&&g.h?esc(l.grpElect(g.h)):(g.h?esc(l.uniHours(g.h)):""))+'</span></h3><ul class="crs">'+ids.map(function(id){
      var c=plan.courses[id]||{}, s=st[id]||"", miss=missingPre(plan,id), pre=plan.pre[id]||[], other=state.lang!=="en"?c.en:c.ar;
      return '<li class="'+(s==="d"?"done":s==="n"?"now":"")+'"><div><span class="nm">'+esc(loc(c)||id)+'</span>'+
        '<span class="meta">'+(c.code!==""&&!/^x\d/.test(id)?'<bdi>'+esc(c.code||id)+'</bdi> · ':'')+(c.cr||"?")+' '+esc(l.crH)+(other&&other!==loc(c)?' · <bdi>'+esc(other)+'</bdi>':'')+'</span>'+
        (pre.length?'<span class="meta'+(miss.length&&s!=="d"?' lock':'')+'">'+esc(l.prereq)+' '+pre.map(function(p){return esc(courseName(plan,p))}).join("، ")+'</span>':'')+
        '</div><div class="st" role="group" aria-label="'+esc(loc(c)||id)+'">'+["","n","d"].map(function(v,k){return '<button type="button" data-u="st" data-c="'+esc(id)+'" data-v="'+v+'" aria-pressed="'+(s===v)+'">'+esc(l.st[k])+'</button>'}).join("")+'</div></li>';
    }).join("")+'</ul></section>';
  });
  return out||'<p class="empty">'+esc(l.uniNoMatch)+'</p>';
}

/* ---------- AI: find majors and study plans on the university's own website ---------- */
function parseJsonBlock(text){
  var m=String(text||"").match(/```(?:json)?\s*([\s\S]*?)```/), t=m?m[1]:String(text||""), a=t.indexOf("{"), b=t.lastIndexOf("}");
  if(a<0||b<a) return null; try{return JSON.parse(t.slice(a,b+1))}catch(e){return null}
}
function uniBusy(msg){uniBusyMsg=msg; uniCtl=msg?new AbortController():uniCtl; renderUni()}
function uniFail(e){var l=L(); uniBusyMsg=""; if(!(e&&e.code==="cancelled")) toast(errCopy(e)); renderUni()}
function aiPrograms(){
  var u=state.uni, l=L(); if(!sample) return;
  uniBusy(l.uniAiSearching);
  var prompt="Find the current list of undergraduate programs (bachelor's degrees and diplomas) offered by "+u.uname+", using web search on its official website ("+u.dom+"). Use only what the official site says, and keep the program names exactly as the site writes them.\n"+
    "Reply with one short sentence, then a JSON code block exactly like:\n```json\n{\"programs\":[{\"en\":\"program name in English\",\"ar\":\"Arabic name if the site gives one, else empty\",\"faculty\":\"faculty or college\",\"url\":\"official page URL\"}]}\n```\nIf you cannot find an official list, return {\"programs\":[]}.";
  sample.search(prompt,{domains:[u.dom],effort:"medium",maxUses:6,signal:uniCtl.signal}).then(function(r){
    var j=parseJsonBlock(r.text), progs=(j&&Array.isArray(j.programs)?j.programs:[]).map(function(p){
      var en=str(p&&p.en,150), ar=str(p&&p.ar,150); return en||ar?{en:en||ar,ar:ar,faculty:str(p.faculty,150),url:safeUrl(p.url)}:null;
    }).filter(Boolean).slice(0,160);
    state.uniAi[u.dom]={programs:progs,sources:r.sources,at:Date.now()}; save();
    uniBusyMsg=""; if(!progs.length) toast(l.uniAiNone); renderUni();
  }).catch(uniFail);
}
function aiCourses(i){
  var u=state.uni, l=L(), p=state.uniAi[u.dom].programs[i], key=u.dom+"|ai:"+i;
  if(state.uniPlans[key]){if(u.pid!=="ai:"+i) u.st={}; u.pid="ai:"+i; u.src="ai"; save(); return renderUni()}
  if(!sample) return;
  uniBusy(l.uniAiCourses);
  var prompt="Find the official study plan (curriculum) of the \""+(p.en||p.ar)+"\" program at "+u.uname+", using web search on its official website ("+u.dom+")"+(p.url?"; its program page is "+p.url:"")+". List every course in the plan with its code, name and credit hours exactly as the site gives them, grouped as the site groups them (for example university, faculty and major requirements; compulsory or elective). Do not add courses that are not in the official plan.\n"+
    "Reply with one short sentence, then a JSON code block exactly like:\n```json\n{\"total_hours\":132,\"source\":\"URL of the study plan\",\"groups\":[{\"name\":\"Major requirements\",\"kind\":\"compulsory\",\"hours\":48,\"courses\":[{\"code\":\"CS101\",\"name\":\"Introduction to Programming\",\"cr\":3,\"pre\":[\"code of each prerequisite\"]}]}]}\n```\nUse null for anything the site does not state. If the plan is not published online, return {\"groups\":[]}.";
  sample.search(prompt,{domains:[u.dom],effort:"high",maxUses:8,maxTokens:48000,signal:uniCtl.signal}).then(function(r){
    var plan=planFromJson(parseJsonBlock(r.text),p.en||p.ar);
    uniBusyMsg="";
    if(!Object.keys(plan.courses).length){toast(l.uniAiNoPlan); uniManualOpen=true; return renderUni()}
    plan.name={en:p.en,ar:p.ar}; plan.sources=r.sources; plan.at=Date.now();
    state.uniPlans[key]=plan; u.pid="ai:"+i; u.src="ai"; u.st={}; save(); renderUni();
  }).catch(uniFail);
}
async function manualGo(){
  var l=L(), u=state.uni, name=($("upName").value||"").trim(), text=($("upText").value||"").trim();
  if(!name||text.length<20){toast(l.uniPlanNone); return}
  // the small on-device model: try the exact parser first, and only ask the model if it finds nothing
  var plan=sample&&sample.local?parsePlanLocally(text,name):null;
  if(!plan||!Object.keys(plan.courses).length){
    if(sample){
      uniBusy(l.uniExtracting);
      try{
        var j=await sample.json("Extract the study plan below into JSON. Copy course codes, names and credit hours exactly; keep the groups it uses (university, faculty, major, elective...). Do not add courses.\nStudy plan:\n\"\"\"\n"+text.slice(0,50000)+"\n\"\"\"\nReturn JSON only: {\"total_hours\":null,\"groups\":[{\"name\":\"\",\"kind\":\"compulsory\",\"hours\":null,\"courses\":[{\"code\":\"\",\"name\":\"\",\"cr\":3,\"pre\":[]}]}]}",{effort:"medium",signal:uniCtl.signal});
        plan=planFromJson(j,name);
      }catch(e){if(e&&e.code==="cancelled"){uniBusyMsg=""; return renderUni()} plan=parsePlanLocally(text,name)}
      uniBusyMsg="";
    }else plan=parsePlanLocally(text,name);
  }
  if(!Object.keys(plan.courses).length){toast(l.uniPlanNone); return renderUni()}
  var key=u.dom+"|me:"+Date.now().toString(36);
  plan.at=Date.now(); state.uniPlans[key]=plan; u.pid=key.split("|")[1]; u.src="me"; u.st={}; uniManualOpen=false; uniDraft={name:"",text:""}; save(); renderUni();
}

/* ---------- events (one delegated listener for the whole page) ---------- */
$("uniBody").addEventListener("click",function(e){
  var b=e.target.closest("[data-u]"); if(!b) return;
  var a=b.dataset.u, u=uniState(), l=L();
  if(a==="pickuni"||a==="chuni") openOnb("uni");
  else if(a==="fac"){uniFac=b.dataset.f; renderUni()}
  else if(a==="prog"){u.pid=b.dataset.p; u.src="cat"; u.st={}; uniQ=""; uniShow="all"; save(); renderUni()}
  else if(a==="aiprogs") aiPrograms();
  else if(a==="aiprog"){uniQ=""; aiCourses(+b.dataset.i)}
  else if(a==="mine"){var pid=b.dataset.k.split("|")[1]; if(u.pid!==pid) u.st={}; u.pid=pid; u.src="me"; uniQ=""; save(); renderUni()}
  else if(a==="manual"){uniManualOpen=!uniManualOpen; renderUni()}
  else if(a==="manualgo") manualGo();
  else if(a==="stop"){if(uniCtl) uniCtl.abort()}
  else if(a==="chmajor") openOnb("uni");
  else if(a==="show"){uniShow=b.dataset.f; renderUni()}
  else if(a==="reset"){if(confirm(l.uniResetAsk)){u.st={}; save(); renderUni()}}
  else if(a==="st"){var id=b.dataset.c, v=b.dataset.v; if(v) u.st[id]=v; else delete u.st[id]; save(); renderUni()}
  else if(a==="sysedit"){sysEditOpen=!sysEditOpen; sysDraft=null; renderUni()}
  else if(a==="syscancel"){sysEditOpen=false; sysDraft=null; renderUni()}
  else if(a==="sysadd"){sysDraft.assess.push({k:"work",w:0}); renderUni()}
  else if(a==="sysdel"){sysDraft.assess.splice(+b.dataset.i,1); renderUni()}
  else if(a==="syssave"){var nd=sysFromForm(); if(nd){u.sys=nd; sysEditOpen=false; sysDraft=null; save(); renderUni(); renderExamTypes(); toast(l.sysSaved)}}
  else if(a==="sysreset"){delete u.sys; save(); renderUni(); renderExamTypes()}
  else if(a==="sysai") sysAiFind();
  else if(a==="abs"){u.abs=u.abs||{}; var ac=b.dataset.c; u.abs[ac]=Math.max(0,(u.abs[ac]||0)+(+b.dataset.v)); save(); renderUni()}
  else if(a==="toplan"){
    var plan=uniPlanNow, n=0; if(!plan) return;
    Object.keys(u.st).filter(function(id){return u.st[id]==="n"&&plan.courses[id]}).forEach(function(id){
      var nm=courseName(plan,id); if(state.subjects.some(function(s){return norm2(s.name)===norm2(nm)})) return;
      var blank=state.subjects.filter(function(s){return !s.name||!s.name.trim()})[0];
      if(blank) blank.name=nm; else addSubject({name:nm}); n++;
    });
    if(!state.tutor.major) state.tutor.major=loc(plan.name);
    save(); renderForm(); renderNav(); toast(n?l.nowAdded(n):l.nowAlready);
  }
});
$("uniBody").addEventListener("input",function(e){
  var id=e.target.id;
  if(e.target.dataset.sysw&&sysDraft){sysDraft.assess[+e.target.dataset.sysw].w=+e.target.value||0; return}
  if(id==="upName") uniDraft.name=e.target.value;
  else if(id==="upText") uniDraft.text=e.target.value;
  else if(id==="majSearch"||id==="crsSearch"){
    uniQ=e.target.value; var pos=e.target.selectionStart;
    clearTimeout(uniTyping);
    uniTyping=setTimeout(function(){
      renderUni().then(function(){var el=$(id); if(el){el.focus(); try{el.setSelectionRange(pos,pos)}catch(x){}}});
    },220);
  }
});
$("uniBody").addEventListener("change",function(e){
  var id=e.target.id, u=uniState();
  if(id==="sysTpl"&&e.target.value){var t=JSON.parse(JSON.stringify(SYS_TPL[e.target.value])); sysDraft=Object.assign(t,{tpl:e.target.value,absenceMax:sysDraft&&sysDraft.absenceMax||null}); renderUni(); return}
  if(e.target.dataset.sysk&&sysDraft){sysDraft.assess[+e.target.dataset.sysk].k=e.target.value; return}
  if(id==="uniPerSem"){u.perSem=+e.target.value||15; save(); renderUni()}
  else if(id==="upFile"){
    var f=e.target.files&&e.target.files[0]; e.target.value=""; if(!f) return;
    readFile(f).then(function(t){uniDraft.text=String(t).slice(0,60000); if(!uniDraft.name) uniDraft.name=f.name.replace(/\.[^.]+$/,""); $("upText").value=uniDraft.text; $("upName").value=uniDraft.name},function(){toast(L().readFail(f.name))});
  }
});
/* ================= MASCOT ================= */
function owlSvg(cls,attrs){
  return '<svg class="owl mark '+(cls||"")+'" viewBox="0 0 64 64" '+(attrs||"")+' aria-hidden="true"><rect x="1" y="1" width="62" height="62" rx="17" fill="#18284D" stroke="rgba(255,255,255,.16)" stroke-width="1.5"/><path d="M13 47c11-5 26-5 38-2" stroke="#FFE14D" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M21 16 32 30 43 16M32 30v17" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path class="spark" d="M50 9.5l1.7 4.3 4.3 1.7-4.3 1.7-1.7 4.3-1.7-4.3-4.3-1.7 4.3-1.7z" fill="#7FE3B2"/></svg>';
}
function owlCheer(){var o=document.querySelector("#helloOwl .owl"); if(!o) return; o.classList.remove("happy"); void o.getBBox(); o.classList.add("happy"); setTimeout(function(){o.classList.remove("happy")},2200)}

/* ================= COUNTRIES, PRAYER TIMES, HIJRI ================= */
var COUNTRIES=[["JO","الأردن","Jordan","عمّان","Amman",31.95,35.93,18,18,"Asia/Amman"],["SA","السعودية","Saudi Arabia","الرياض","Riyadh",24.71,46.68,18.5,"90","Asia/Riyadh"],["EG","مصر","Egypt","القاهرة","Cairo",30.04,31.24,19.5,17.5,"Africa/Cairo"],["PS","فلسطين","Palestine","القدس","Jerusalem",31.77,35.21,18,18,"Asia/Hebron"],["IQ","العراق","Iraq","بغداد","Baghdad",33.31,44.36,18,17,"Asia/Baghdad"],["SY","سوريا","Syria","دمشق","Damascus",33.51,36.29,18,17,"Asia/Damascus"],["LB","لبنان","Lebanon","بيروت","Beirut",33.89,35.5,18,17,"Asia/Beirut"],["KW","الكويت","Kuwait","الكويت","Kuwait City",29.37,47.98,18,17.5,"Asia/Kuwait"],["AE","الإمارات","UAE","أبوظبي","Abu Dhabi",24.45,54.38,18.2,18.2,"Asia/Dubai"],["QA","قطر","Qatar","الدوحة","Doha",25.29,51.53,18,"90","Asia/Qatar"],["BH","البحرين","Bahrain","المنامة","Manama",26.23,50.59,18.5,"90","Asia/Bahrain"],["OM","عُمان","Oman","مسقط","Muscat",23.59,58.41,18,18,"Asia/Muscat"],["YE","اليمن","Yemen","صنعاء","Sanaa",15.37,44.19,18,17,"Asia/Aden"],["LY","ليبيا","Libya","طرابلس","Tripoli",32.89,13.19,18,17,"Africa/Tripoli"],["TN","تونس","Tunisia","تونس","Tunis",36.81,10.18,18,18,"Africa/Tunis"],["DZ","الجزائر","Algeria","الجزائر","Algiers",36.75,3.06,18,17,"Africa/Algiers"],["MA","المغرب","Morocco","الرباط","Rabat",34.02,-6.84,19,17,"Africa/Casablanca"],["SD","السودان","Sudan","الخرطوم","Khartoum",15.5,32.56,18,17,"Africa/Khartoum"]];
function country(code){return COUNTRIES.filter(function(c){return c[0]===code})[0]||COUNTRIES[0]}
function cName(c){return state.lang==="en"?c[2]:c[1]}
function cCity(c){return state.lang==="en"?c[4]:c[3]}
var prayCache={};
function prayTimes(date,c){
  var key=c[0]+iso(date); if(prayCache[key]) return prayCache[key];
  var R=Math.PI/180, sin=function(x){return Math.sin(x*R)}, cos=function(x){return Math.cos(x*R)}, tan=function(x){return Math.tan(x*R)};
  var asin=function(x){return Math.asin(x)/R}, acos=function(x){return Math.acos(x)/R}, atan2=function(y,x){return Math.atan2(y,x)/R}, acot=function(x){return Math.atan(1/x)/R};
  var fix=function(a,b){a=a-b*Math.floor(a/b); return a<0?a+b:a};
  var lat=c[5], lng=c[6], y=date.getFullYear(), m=date.getMonth()+1, d=date.getDate();
  if(m<=2){y--; m+=12}
  var A=Math.floor(y/100), B=2-A+Math.floor(A/4), JD=Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5-lng/360;
  function sun(jd){var D=jd-2451545, g=fix(357.529+0.98560028*D,360), q=fix(280.459+0.98564736*D,360), L=fix(q+1.915*sin(g)+0.02*sin(2*g),360), e=23.439-0.00000036*D, RA=atan2(cos(e)*sin(L),cos(L))/15; return {decl:asin(sin(e)*sin(L)),eqt:q/15-fix(RA,24)}}
  function mid(t){return fix(12-sun(JD+t).eqt,24)}
  function ang(a,t,ccw){var s=sun(JD+t), v=clamp((-sin(a)-sin(s.decl)*sin(lat))/(cos(s.decl)*cos(lat)),-1,1), T=acos(v)/15; return mid(t)+(ccw?-T:T)}
  function asr(t){var s=sun(JD+t); return ang(-acot(1+tan(Math.abs(lat-s.decl))),t)}
  var mg=ang(0.833,18/24), hrs=[ang(c[7],5/24,true),ang(0.833,6/24,true),mid(0.5)+1/60,asr(13/24),mg,c[8]==="90"?mg+1.5:ang(c[8],18/24)];
  var base=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  return (prayCache[key]=hrs.map(function(h){return new Date(base+(h-lng/15)*36e5)}));
}
function hm(d,tz){var o={hour:"numeric",minute:"2-digit"}; if(tz) o.timeZone=tz; try{return new Intl.DateTimeFormat(state.lang==="en"?"en-GB":"ar-JO-u-nu-latn",o).format(d)}catch(e){delete o.timeZone; return new Intl.DateTimeFormat(state.lang==="en"?"en-GB":"ar-JO-u-nu-latn",o).format(d)}}
function cityDate(c){
  try{var pr=new Intl.DateTimeFormat("en-CA",{timeZone:c[9],year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()), g=function(t){return +pr.filter(function(x){return x.type===t})[0].value}; return new Date(g("year"),g("month")-1,g("day"))}catch(e){return today()}
}
function hijri(d){
  try{return new Intl.DateTimeFormat(state.lang==="en"?"en-u-ca-islamic-umalqura":"ar-SA-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"long",year:"numeric"}).format(d)}catch(e){return ""}
}
function nextPrayer(){
  var c=country(state.profile.country), now=new Date(), list=prayTimes(cityDate(c),c), i;
  for(i=0;i<6;i++) if(i!==1&&list[i]>now) return {i:i,t:list[i]};
  return {i:0,t:prayTimes(addDays(cityDate(c),1),c)[0]};
}
var lastPrayCheck=Date.now();
function prayCheck(){
  if(!state.profile.pray||!F.running||F.phase!=="focus"){lastPrayCheck=Date.now(); return}
  var cc=country(state.profile.country), now=Date.now(), list=prayTimes(cityDate(cc),cc);
  for(var i=0;i<6;i++){if(i===1) continue; var t=+list[i]; if(t>lastPrayCheck&&t<=now){fPause(); chime(520); toast(L().prayAlert(L().prayNames[i])); break}}
  lastPrayCheck=now;
}

/* ================= COURSE CATALOG ================= */
var CAT={
 school:"الرياضيات|Mathematics;العلوم|Science;الفيزياء|Physics;الكيمياء|Chemistry;الأحياء|Biology;اللغة العربية|Arabic;اللغة الإنجليزية|English;التربية الإسلامية|Islamic Education;الاجتماعيات|Social Studies;الحاسوب|Computer Science",
 tawjihiSci:"الرياضيات|Mathematics;الفيزياء|Physics;الكيمياء|Chemistry;الأحياء|Biology;علوم الأرض والبيئة|Earth and Environmental Science;اللغة العربية|Arabic;اللغة الإنجليزية|English;التربية الإسلامية|Islamic Education;التاريخ|History",
 tawjihiLit:"اللغة العربية|Arabic;اللغة الإنجليزية|English;التربية الإسلامية|Islamic Education;التاريخ|History;الجغرافيا|Geography;الرياضيات|Mathematics;الحاسوب|Computer Science",
 it:"البرمجة 1|Programming 1;البرمجة الكائنية|Object-Oriented Programming;تراكيب البيانات|Data Structures;الخوارزميات|Algorithms;قواعد البيانات|Databases;شبكات الحاسوب|Computer Networks;أنظمة التشغيل|Operating Systems;تطوير تطبيقات الإنترنت|Web Application Development;الذكاء الاصطناعي|Artificial Intelligence;تعلّم الآلة|Machine Learning;الإحصاء والاحتمالات|Probability and Statistics;الرياضيات المتقطعة|Discrete Mathematics;الجبر الخطي|Linear Algebra",
 med:"التشريح|Anatomy;علم وظائف الأعضاء|Physiology;الكيمياء الحيوية|Biochemistry;علم الأدوية|Pharmacology;الأحياء الدقيقة|Microbiology;علم الأمراض|Pathology;أساسيات التمريض|Nursing Fundamentals;الإحصاء الحيوي|Biostatistics",
 eng:"التفاضل والتكامل|Calculus;الفيزياء الهندسية|Engineering Physics;الاستاتيكا|Statics;الدارات الكهربائية|Electric Circuits;الرسم الهندسي|Engineering Drawing;المعادلات التفاضلية|Differential Equations;البرمجة للمهندسين|Programming for Engineers",
 bus:"مبادئ المحاسبة|Principles of Accounting;مبادئ الإدارة|Principles of Management;الاقتصاد الجزئي|Microeconomics;الاقتصاد الكلي|Macroeconomics;مبادئ التسويق|Principles of Marketing;الإدارة المالية|Financial Management;الإحصاء للأعمال|Business Statistics",
 gen:"اللغة العربية|Arabic Language;اللغة الإنجليزية|English Language;مهارات الاتصال|Communication Skills;التربية الوطنية|National Education;الثقافة الإسلامية|Islamic Culture;مهارات الحاسوب|Computer Skills"
};
function catList(k){return CAT[k].split(";").map(function(p){var s=p.split("|"); return state.lang==="en"?s[1]:s[0]})}
function catGroups(o){
  if(o.stage===0) return ["school"];
  if(o.stage===1) return o.branch===0?["tawjihiSci"]:o.branch===1?["tawjihiLit"]:["tawjihiSci","tawjihiLit"];
  var g=["it","med","eng","bus","gen"], m=(o.major||"").toLowerCase();
  var hit=/بيان|حاسوب|برمج|معلومات|ذكاء|شبك|data|comput|software|\bit\b|ai/.test(m)?"it":/طب|تمريض|صيدل|صح|med|nurs|pharm|health/.test(m)?"med":/هندس|engin/.test(m)?"eng":/محاسب|إدار|اقتصاد|تسويق|مال|busin|account|econ|market|financ/.test(m)?"bus":"";
  if(hit) g=[hit].concat(g.filter(function(x){return x!==hit}));
  return g;
}

/* ================= LANDING ================= */
var FEAT_IC=["i-plan","i-stats","i-focus","i-tutor","i-today","i-review","i-fire","i-grades","i-cam","i-tr","i-uni","i-flag"];
function renderLanding(){
  var l=L();
  $("featGrid").innerHTML=l.feats.map(function(f,i){return '<article class="fcard reveal"><div class="ic" style="background:var('+HL[i%6]+')"><svg><use href="#'+FEAT_IC[i]+'"/></svg></div><h3>'+esc(f[0])+'</h3><p>'+esc(f[1])+'</p></article>'}).join("");
  $("howGrid").innerHTML=l.hows.map(function(h,i){return '<div class="st3 reveal"><span class="n">'+(i+1)+'</span><h3>'+esc(h[0])+'</h3><p>'+esc(h[1])+'</p></div>'}).join("");
  var glyph=["ع","هـ","☾","✓","❝"];
  $("arabList").innerHTML=l.arabs.map(function(a,i){return '<li class="reveal"><i style="background:var('+HL[(i+2)%6]+')">'+glyph[i]+'</i><div><b>'+esc(a[0])+'</b><span>'+esc(a[1])+'</span></div></li>'}).join("");
  $("faqList").innerHTML=l.faqs.map(function(f){return '<details><summary>'+esc(f[0])+'</summary><p>'+esc(f[1])+'</p></details>'}).join("");
  $("pvRings").innerHTML=[[82,"--hl3",l.l_pv2],[61,"--hl1",l.l_pv1],[38,"--hl2",l.demoNames[3]]].map(function(r){return '<div class="ring">'+ringSvg(r[0],r[1],76)+'<span class="nm">'+esc(r[2])+'</span></div>'}).join("");
  var c=country(state.profile.country), t=new Date(), np=nextPrayerFor(c);
  $("mkGreg").textContent=dayFmt(today()); $("mkHijri").textContent=hijri(t);
  $("mkPrayLbl").textContent=l.mkPrayLbl(cCity(c));
  var list=prayTimes(cityDate(c),c);
  $("mkPray").innerHTML=[0,2,3,4,5].map(function(i){return '<div'+(i===np?' class="nx"':'')+'>'+esc(l.prayNames[i])+'<b>'+hm(list[i],c[9])+'</b></div>'}).join("");
  $("mkQuote").textContent=l.quotes[1];
  $("ctaOwl").innerHTML=owlSvg(); if(!$("sceneOwl").firstChild) $("sceneOwl").innerHTML=owlSvg("",'x="472" y="226" width="70" height="70"');
  qa("[data-go-app]").forEach(function(b){b.textContent=state.onboarded?l.openApp:l.startNow});
  $("lLang").textContent=l.lang; $("lTheme").innerHTML=$("themeBtn").innerHTML;
  animateRings($("pvRings")); observeReveal();
}
function nextPrayerFor(c){var now=new Date(), list=prayTimes(cityDate(c),c); for(var i=0;i<6;i++) if(i!==1&&list[i]>now) return i; return 0}
var revObs=null;
function observeReveal(){
  if(reduce||!("IntersectionObserver" in window)) return;
  if(!revObs) revObs=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in"); revObs.unobserve(e.target)}})},{threshold:.15});
  qa(".reveal:not(.in)").forEach(function(el){revObs.observe(el)});
}
document.addEventListener("click",function(e){
  var j=e.target.closest("[data-jump]"); if(j){var el=$(j.dataset.jump); if(el) el.scrollIntoView({behavior:"smooth",block:"start"}); return}
  if(e.target.closest("[data-go-app]")){if(state.onboarded) location.hash="today"; else openOnb()}
});
$("lLang").onclick=function(){$("langBtn").click()};
$("lTheme").onclick=function(){$("themeBtn").click(); $("lTheme").innerHTML=$("themeBtn").innerHTML};

/* ================= ONBOARDING ================= */
var O=null;
/* mode "uni": only the university + major steps (returning students, or "change" from Progress) */
function openOnb(mode){
  var p=state.profile||{}, u=state.uni||{};
  O={step:0,mode:mode||"",name:p.name||"",stage:p.stage>=0?p.stage:-1,country:p.country||guessCountry(),branch:p.branch||0,major:p.major||"",pray:!!p.pray,picks:[],dates:{},hours:state.hours||4,off:state.off,time:p.time||1,
    uni:u.dom?{dom:u.dom,name:u.uname||u.dom,cat:u.cat||""}:null,pid:u.src==="cat"?u.pid||"":"",uniOther:!u.dom&&!!p.uniName,uniName:u.dom?"":(p.uniName||""),majOther:false,uq:"",mq:"",pq:"",ids:{}};
  if(O.mode==="uni"){O.stage=2; O.step=1; if(u.cc&&COUNTRIES.some(function(c){return c[0]===u.cc})) O.country=u.cc}
  $("onb").hidden=false; renderOnb();
}
function guessCountry(){
  try{var tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"", map={Amman:"JO",Riyadh:"SA",Cairo:"EG",Gaza:"PS",Hebron:"PS",Baghdad:"IQ",Damascus:"SY",Beirut:"LB",Kuwait:"KW",Dubai:"AE",Qatar:"QA",Bahrain:"BH",Muscat:"OM",Aden:"YE",Tripoli:"LY",Tunis:"TN",Algiers:"DZ",Casablanca:"MA",Khartoum:"SD"};
    for(var k in map) if(tz.indexOf(k)>=0) return map[k];}catch(e){}
  return "JO";
}
function onbSeg(field,labels,val){return '<div class="seg">'+labels.map(function(x,i){return '<button type="button" data-of="'+field+'" data-ov="'+i+'" aria-pressed="'+(i===val)+'">'+esc(x)+'</button>'}).join("")+'</div>'}
function onbSteps(){return O.mode==="uni"?(O.pid?[1,2]:[1]):[0,1,2,3,4]}
function onbPlanOn(){return O.stage===2&&!!O.pid&&!!O.uni&&!!O.uni.cat}
function renderOnb(){
  var l=L(), o=l.onb, s=O.step, h="", uniStep=s===1&&O.stage===2, planStep=s===2&&onbPlanOn(), steps=onbSteps();
  // the university step needs the catalog index, the courses step needs this university's catalog
  if((uniStep&&!catIdx)||(planStep&&!catCache[O.uni.cat])){
    $("onbStep").innerHTML='<p class="soft" role="status">'+esc(l.onbLoading)+'</p>';
    (uniStep?loadIndexes():loadIndexes().then(function(){return loadCat(O.uni.cat)})).then(renderOnb,function(){
      if(planStep){O.pid=""; renderOnb()} else {catIdx=catIdx||[]; renderOnb()}
    });
    return;
  }
  $("onbDots").innerHTML=steps.map(function(i){return '<i class="'+(i===s?"on":i<s?"done":"")+'"></i>'}).join("");
  $("onbOwl").innerHTML=owlSvg(s===4?"happy":""); $("onbSay").textContent=uniStep?l.onbUniSay:planStep?l.onbPlanSay:o.say[s];
  if(uniStep) h=onbUniHtml();
  else if(planStep) h=onbPlanHtml();
  else if(s===0){
    h='<h2>'+esc(o.h[0])+'</h2><div style="margin:10px 0 16px"><label for="oName">'+esc(o.nameL)+'</label><input type="text" id="oName" autocomplete="given-name" placeholder="'+esc(o.nameP)+'" value="'+esc(O.name)+'"></div>'+
      '<span class="lab">'+esc(o.stageQ)+'</span><div class="bigseg">'+o.stages.map(function(st,i){return '<button type="button" data-of="stage" data-ov="'+i+'" aria-pressed="'+(O.stage===i)+'"><svg><use href="#'+["i-review","i-grades","i-tutor"][i]+'"/></svg><b>'+esc(st[0])+'</b><small>'+esc(st[1])+'</small></button>'}).join("")+'</div>';
  }else if(s===1){
    h='<h2>'+esc(o.h[1])+'</h2><div class="grid g2" style="margin-top:10px"><div><label for="oCountry">'+esc(o.countryL)+'</label><select id="oCountry">'+COUNTRIES.map(function(c){return '<option value="'+c[0]+'"'+(c[0]===O.country?" selected":"")+'>'+esc(cName(c))+'</option>'}).join("")+'</select></div>'+
      (O.stage===2?'<div><label for="oMajor">'+esc(o.majorL)+'</label><input type="text" id="oMajor" placeholder="'+esc(o.majorP)+'" value="'+esc(O.major)+'"></div>':'<div><span class="lab">'+esc(o.branchQ)+'</span>'+onbSeg("branch",o.branches,O.branch)+'</div>')+'</div>'+
      '<label class="row c" style="gap:10px;margin-top:16px;color:var(--ink);font-size:.95rem"><input type="checkbox" id="oPray"'+(O.pray?" checked":"")+' style="width:20px;height:20px;accent-color:var(--ink)">'+esc(o.prayL)+'</label>';
  }else if(s===2){
    h='<h2>'+esc(o.h[2])+'</h2><p class="small">'+esc(o.picked(O.picks.length))+'</p>'+catGroups(O).map(function(g){
      return '<div class="catg"><h4>'+esc(l.cats[g])+'</h4><div class="chips">'+catList(g).map(function(n){return '<button type="button" data-pick="'+esc(n)+'" aria-pressed="'+(O.picks.indexOf(n)>=0)+'">'+esc(n)+'</button>'}).join("")+'</div></div>';
    }).join("")+
      (O.picks.filter(function(n){return !catGroups(O).some(function(g){return catList(g).indexOf(n)>=0})}).length?'<div class="catg"><div class="chips">'+O.picks.filter(function(n){return !catGroups(O).some(function(g){return catList(g).indexOf(n)>=0})}).map(function(n){return '<button type="button" data-pick="'+esc(n)+'" aria-pressed="true">'+esc(n)+'</button>'}).join("")+'</div></div>':'')+
      '<div class="row c" style="margin-top:14px"><div class="field"><input type="text" id="oCustom" placeholder="'+esc(o.customP)+'" aria-label="'+esc(o.customP)+'"></div><button class="btn sm" type="button" id="oAdd">'+esc(o.addCustom)+'</button></div>';
  }else if(s===3){
    h='<h2>'+esc(o.h[3])+'</h2><div class="onbsubs" style="margin-top:10px">'+O.picks.map(function(n,i){
      var d=O.dates[n]||(O.dates[n]={date:"",diff:1});
      return '<div class="onbsub"><span class="nm"><i class="swatch" style="background:var('+HL[i%6]+')"></i>'+esc(n)+'</span><input type="date" data-od="'+esc(n)+'" value="'+esc(d.date)+'" aria-label="'+esc(l.date)+'">'+
        '<div class="quick">'+o.quick.map(function(q){return '<button type="button" data-oq="'+esc(n)+'" data-days="'+q[1]+'">'+esc(q[0])+'</button>'}).join("")+'<div style="flex:1 1 180px">'+
        '<div class="seg">'+l.diff.map(function(x,k){return '<button type="button" data-odf="'+esc(n)+'" data-ov="'+k+'" aria-pressed="'+(d.diff===k)+'">'+esc(x)+'</button>'}).join("")+'</div></div></div></div>';
    }).join("")+'</div>';
  }else{
    h='<h2>'+esc(o.h[4])+'</h2><div style="margin-top:10px"><label for="oHours">'+esc(l.hoursQ)+'</label><div class="range-row"><input type="range" id="oHours" min="1" max="12" step="0.5" value="'+O.hours+'"><output id="oHoursOut">'+dur(O.hours*2)+'</output></div></div>'+
      '<div class="grid g2" style="margin-top:12px"><div><label for="oOff">'+esc(l.offQ)+'</label><select id="oOff"><option value="-1">'+esc(l.off0)+'</option><option value="5">'+esc(l.fri)+'</option><option value="6">'+esc(l.sat)+'</option><option value="0">'+esc(l.sun)+'</option></select></div>'+
      '<div><span class="lab">'+esc(o.timeQ)+'</span>'+onbSeg("time",o.times,O.time)+'</div></div>';
  }
  $("onbStep").innerHTML=h; $("onbErr").hidden=true;
  if(s===4) $("oOff").value=String(O.off);
  if(uniStep){onbFillUnis(); onbFillProgs()}
  var last=s===steps[steps.length-1];
  $("onbBack").textContent=o.back; $("onbBack").style.visibility=s>steps[0]?"visible":"hidden";
  $("onbNext").textContent=O.mode==="uni"&&last?l.onbSave:s===4?o.finish:o.next; $("onbDemo").textContent=o.skipDemo; $("onbDemo").hidden=s!==0||!!O.mode;
}

/* ---------- step 2 for university students: country -> university -> major ---------- */
function onbChosen(title,sub,verified,action){
  return '<div class="chosen"><div><b class="rtl">'+esc(title)+'</b><small><bdi>'+esc(sub)+'</bdi>'+(verified?' <span class="vtag">✓ '+esc(L().uniVerified)+'</span>':'')+'</small></div><button class="btn sm ghost" type="button" data-ou="'+action+'">'+esc(L().onbChange)+'</button></div>';
}
function onbProg(){var c=O.uni&&catFor(O.uni.dom), cat=c&&catCache[c.id]; return cat&&O.pid?cat.programs.filter(function(p){return p.id===O.pid})[0]:null}
function onbUniHtml(){
  var l=L(), o=l.onb, c=O.uni&&catFor(O.uni.dom);
  var h='<h2>'+esc(l.onbUniH)+'</h2><div style="margin-top:10px"><label for="oCountry">'+esc(o.countryL)+'</label><select id="oCountry">'+COUNTRIES.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===O.country?" selected":"")+'>'+esc(cName(x))+'</option>'}).join("")+'</select></div>';
  h+='<div class="onbf"><span class="lab" id="oUniLab">'+esc(l.onbUniL)+'</span>';
  if(O.uni) h+=onbChosen(c?loc(c.name):O.uni.name,O.uni.dom,!!c,"chuni")+'<p class="soft small" style="margin:6px 0 0">'+esc(c&&c.sys?l.onbSysVer:l.onbSysTpl)+'</p>';
  else if(O.uniOther) h+='<input type="text" id="oUniName" maxlength="120" autocomplete="organization" aria-labelledby="oUniLab" placeholder="'+esc(l.onbUniName)+'" value="'+esc(O.uniName)+'"><button class="link" type="button" data-ou="unilist">'+esc(l.onbUniList)+'</button>';
  else h+='<input type="search" id="oUniQ" autocomplete="off" aria-labelledby="oUniLab" aria-controls="oUniList" placeholder="'+esc(l.onbUniP)+'" value="'+esc(O.uq)+'"><ul class="pick onbpick" id="oUniList" aria-labelledby="oUniLab"><li class="empty">'+esc(l.onbLoading)+'</li></ul><button class="link" type="button" data-ou="other">'+esc(l.onbUniOther)+'</button>';
  h+='</div>';
  if(O.uni||O.uniOther){
    h+='<div class="onbf"><span class="lab" id="oMajLab">'+esc(l.onbMajL)+'</span>';
    var prog=onbProg();
    if(c&&!O.majOther){
      if(O.pid&&prog) h+=onbChosen(loc(prog),l.uniHours(prog.hours),true,"chprog");
      else h+='<input type="search" id="oMajQ" autocomplete="off" aria-labelledby="oMajLab" aria-controls="oMajList" placeholder="'+esc(l.onbMajP)+'" value="'+esc(O.mq)+'"><ul class="pick onbpick" id="oMajList" aria-labelledby="oMajLab"><li class="empty">'+esc(l.onbLoading)+'</li></ul><button class="link" type="button" data-ou="majother">'+esc(l.onbMajOther)+'</button>';
    }else h+='<input type="text" id="oMajor" maxlength="60" aria-labelledby="oMajLab" placeholder="'+esc(o.majorP)+'" value="'+esc(O.major)+'">'+(c?'<button class="link" type="button" data-ou="majlist">'+esc(l.onbUniList)+'</button>':'');
    h+='</div>';
  }
  if(O.mode!=="uni") h+='<label class="row c" style="gap:10px;margin-top:16px;color:var(--ink);font-size:.95rem"><input type="checkbox" id="oPray"'+(O.pray?" checked":"")+' style="width:20px;height:20px;accent-color:var(--ink)">'+esc(o.prayL)+'</label>';
  return h;
}
var onbTyping=0;
function onbFillUnis(){
  var l=L(), cc=O.country, list=$("oUniList"); if(!list) return;
  loadCountry(cc).then(function(arr){
    if(O.country!==cc||!$("oUniList")) return;
    var q=O.uq, phrase=fold(q);
    var rows=arr.map(function(x,i){var c=catFor(x[1]); return {i:i,name:x[0],dom:x[1],cat:c}}).filter(function(r){return matches(r.name+" "+r.dom+" "+(r.cat?r.cat.name.ar+" "+r.cat.name.en:""),q)});
    rows.forEach(function(r){var n=fold(r.cat?r.cat.name.ar+" "+r.cat.name.en+" "+r.name:r.name), at=phrase?n.indexOf(phrase):-1; r.score=(r.cat?4:0)+(at===0?2:0)+(at>=0?1:0)});
    rows.sort(function(a,b){return (b.score-a.score)||(a.i-b.i)});
    $("oUniList").innerHTML=rows.length?rows.slice(0,q?40:8).map(function(r){
      return '<li><button type="button" data-ou="uni" data-i="'+r.i+'"><span><span class="rtl">'+esc(r.cat?loc(r.cat.name):r.name)+'</span><span class="sub">'+esc(r.cat&&state.lang!=="en"?r.name+" · "+r.dom:r.dom)+'</span></span>'+(r.cat?'<span class="vtag">✓ '+esc(l.uniVerified)+'</span>':'')+'</button></li>';
    }).join(""):'<li class="empty">'+esc(l.uniNoMatch)+'</li>';
  }).catch(function(){var x=$("oUniList"); if(x) x.innerHTML='<li class="empty">'+esc(l.onbNoUnis)+'</li>'});
}
function onbFillProgs(){
  var l=L(), list=$("oMajList"), c=O.uni&&catFor(O.uni.dom); if(!list||!c) return;
  loadCat(c.id).then(function(cat){
    if(!$("oMajList")) return;
    var facs=cat.faculties.map(function(f){return f.en});
    var progs=cat.programs.filter(function(p){return matches(p.en+" "+p.ar,O.mq)});
    $("oMajList").innerHTML=progs.length?progs.slice(0,O.mq?60:12).map(function(p){
      var f=cat.faculties[facs.indexOf(p.fac)];
      return '<li><button type="button" data-ou="prog" data-p="'+esc(p.id)+'"><span><span class="rtl">'+esc(loc(p))+'</span><span class="sub rtl">'+esc(loc(f))+' · '+esc(l.uniHours(p.hours))+(p.degree==="diploma"?" · "+esc(l.uniDiploma):"")+'</span></span></button></li>';
    }).join("")+(!O.mq&&progs.length>12?'<li class="empty">'+esc(l.onbMajMore(progs.length))+'</li>':''):'<li class="empty">'+esc(l.uniNoMatch)+'</li>';
  }).catch(function(){var x=$("oMajList"); if(x) x.innerHTML='<li class="empty">'+esc(l.uniLoadFail)+'</li>'});
}

/* ---------- step 3 for students of a verified plan: this semester's courses, from the official plan ---------- */
function onbPlanHtml(){
  var l=L(), o=l.onb, prog=onbProg();
  return '<h2>'+esc(l.onbPlanH)+'</h2><p class="small" id="oPicked">'+esc(o.picked(O.picks.length))+'</p><p class="soft small" style="margin:-4px 0 10px">'+esc(l.onbPlanSrc(loc(prog)))+'</p>'+
    '<div class="field"><input type="search" id="oPlanQ" autocomplete="off" placeholder="'+esc(l.onbPlanQ)+'" aria-label="'+esc(l.onbPlanQ)+'" value="'+esc(O.pq)+'"></div>'+
    '<div id="oPlanList">'+onbPlanList()+'</div>'+
    '<div class="row c" style="margin-top:14px"><div class="field"><input type="text" id="oCustom" placeholder="'+esc(o.customP)+'" aria-label="'+esc(o.customP)+'"></div><button class="btn sm" type="button" id="oAdd">'+esc(o.addCustom)+'</button></div>';
}
function onbPlanList(){
  var l=L(), prog=onbProg(), cat=catCache[O.uni.cat]; if(!prog) return "";
  var gs=(prog.groups||[]).map(function(g,i){return {g:g,i:i}}).filter(function(x){return x.g.g!=="remedial"}).sort(function(a,b){return (GROUP_ORDER.indexOf(a.g.g)-GROUP_ORDER.indexOf(b.g.g))||(a.i-b.i)});
  var out=gs.map(function(x){
    var g=x.g, ids=g.c.filter(function(id){var c=cat.courses[id]||{}; return matches((c.en||"")+" "+(c.ar||"")+" "+id,O.pq)});
    if(!ids.length) return "";
    return '<div class="catg"><h4>'+esc((loc(g.label)||l.grp[g.g]||l.grp.other)+" · "+l.kind[g.k])+'</h4><div class="chips">'+ids.map(function(id){
      var c=cat.courses[id]||{}, n=loc(c)||id;
      return '<button type="button" data-pc="'+esc(id)+'" title="'+esc(id+" · "+(c.cr||"?")+" "+l.crH)+'" aria-pressed="'+(O.picks.indexOf(n)>=0)+'">'+esc(n)+'</button>';
    }).join("")+'</div></div>';
  }).join("");
  var custom=O.picks.filter(function(n){return !O.ids[n]});
  if(custom.length) out+='<div class="catg"><div class="chips">'+custom.map(function(n){return '<button type="button" data-pick="'+esc(n)+'" aria-pressed="true">'+esc(n)+'</button>'}).join("")+'</div></div>';
  return out||'<p class="empty">'+esc(l.uniNoMatch)+'</p>';
}

/* Save the university choice into the tracker's state (used by full onboarding and by "university" mode). */
function onbSaveUni(){
  if(O.stage!==2) return;
  var prev=state.uni||{}, keep=O.uni&&prev.dom===O.uni.dom&&(O.pid?prev.pid===O.pid:prev.src!=="cat"), prog=onbProg();
  if(O.uni) state.uni={cc:O.country,dom:O.uni.dom,uname:O.uni.name,cat:O.uni.cat||"",pid:O.pid||(keep?prev.pid||"":""),src:O.pid?"cat":(keep?prev.src||"":""),st:keep?(prev.st||{}):{},perSem:prev.perSem||15};
  else state.uni={cc:O.country,perSem:prev.perSem||15,st:{}};
  O.picks.forEach(function(n){var id=O.ids[n]; if(id&&state.uni.st[id]!=="d") state.uni.st[id]="n"});
  state.profile=state.profile||{};
  state.profile.stage=2;
  var vc=O.uni&&catFor(O.uni.dom);
  state.profile.uniName=O.uni?(vc?loc(vc.name):O.uni.name):O.uniName.trim();
  state.profile.major=prog?loc(prog):O.major.trim();
  state.tutor=state.tutor||{}; state.tutor.level="uni"; if(state.profile.major) state.tutor.major=state.profile.major;
  state.uniNudgeOff=true;
}
function onbErr(m){var e=$("onbErr"); e.textContent=m; e.hidden=false}
$("onbStep").addEventListener("click",function(e){
  var u=e.target.closest("[data-ou]");
  if(u){
    var a=u.dataset.ou;
    if(a==="uni"){var r=uniCountry[O.country][+u.dataset.i], c=catFor(r[1]); O.uni={dom:r[1],name:r[0],cat:c?c.id:""}; O.pid=""; O.mq=""; O.majOther=false; O.picks=[]; O.ids={}}
    else if(a==="chuni"){O.uni=null; O.pid=""; O.uq=""; O.picks=[]; O.ids={}}
    else if(a==="other"){O.uniOther=true; O.uni=null; O.pid=""}
    else if(a==="unilist") O.uniOther=false;
    else if(a==="prog"){O.pid=u.dataset.p; O.picks=[]; O.ids={}; var pr=onbProg(); if(pr) O.major=loc(pr)}
    else if(a==="chprog"){O.pid=""; O.mq=""; O.picks=[]; O.ids={}}
    else if(a==="majother"){O.majOther=true; O.pid=""}
    else if(a==="majlist") O.majOther=false;
    renderOnb();
    var f=$("oMajQ")||$("oMajor")||$("oUniQ")||$("oUniName"); if(f&&a!=="prog") f.focus(); else $("onbNext").focus();
    return;
  }
  var pc=e.target.closest("[data-pc]");
  if(pc){
    var cat=catCache[O.uni.cat], id=pc.dataset.pc, n=loc(cat.courses[id])||id, k=O.picks.indexOf(n);
    if(k>=0){O.picks.splice(k,1); delete O.ids[n]} else if(O.picks.length<12){O.picks.push(n); O.ids[n]=id} else return;
    pc.setAttribute("aria-pressed",String(k<0)); $("oPicked").textContent=L().onb.picked(O.picks.length);
    return;
  }
  var b=e.target.closest("[data-of]");
  if(b){O[b.dataset.of]=+b.dataset.ov; qa('[data-of="'+b.dataset.of+'"]',$("onbStep")).forEach(function(x){x.setAttribute("aria-pressed",String(x===b))}); return}
  var p=e.target.closest("[data-pick]");
  if(p){var n=p.dataset.pick, i=O.picks.indexOf(n); if(i>=0) O.picks.splice(i,1); else if(O.picks.length<12) O.picks.push(n); renderOnb(); return}
  if(e.target.id==="oAdd"){var v=$("oCustom").value.trim(); if(v&&O.picks.indexOf(v)<0&&O.picks.length<12){O.picks.push(v.slice(0,40)); renderOnb(); $("oCustom").focus()} return}
  var q=e.target.closest("[data-oq]");
  if(q){var d=O.dates[q.dataset.oq]; d.date=iso(addDays(today(),+q.dataset.days)); var inp=$("onbStep").querySelector('[data-od="'+CSS.escape(q.dataset.oq)+'"]'); if(inp) inp.value=d.date; return}
  var df=e.target.closest("[data-odf]");
  if(df){O.dates[df.dataset.odf].diff=+df.dataset.ov; qa('[data-odf="'+CSS.escape(df.dataset.odf)+'"]',$("onbStep")).forEach(function(x){x.setAttribute("aria-pressed",String(x===df))})}
});
$("onbStep").addEventListener("input",function(e){
  var t=e.target;
  if(t.id==="oName") O.name=t.value.slice(0,30);
  else if(t.id==="oMajor") O.major=t.value.slice(0,60);
  else if(t.id==="oUniName") O.uniName=t.value.slice(0,120);
  else if(t.id==="oUniQ"){O.uq=t.value; clearTimeout(onbTyping); onbTyping=setTimeout(onbFillUnis,150)}
  else if(t.id==="oMajQ"){O.mq=t.value; clearTimeout(onbTyping); onbTyping=setTimeout(onbFillProgs,150)}
  else if(t.id==="oPlanQ"){O.pq=t.value; clearTimeout(onbTyping); onbTyping=setTimeout(function(){var x=$("oPlanList"); if(x) x.innerHTML=onbPlanList()},150)}
  else if(t.id==="oCountry") O.country=t.value;
  else if(t.id==="oPray") O.pray=t.checked;
  else if(t.id==="oHours"){O.hours=+t.value; $("oHoursOut").textContent=dur(O.hours*2)}
  else if(t.id==="oOff") O.off=+t.value;
  else if(t.dataset.od) O.dates[t.dataset.od].date=t.value;
});
$("onbStep").addEventListener("change",function(e){var t=e.target; if(t.id==="oCountry"){O.country=t.value; if(O.stage===2&&O.step===1){O.uni=null; O.pid=""; O.uq=""; O.uniOther=false; renderOnb(); $("oCountry").focus()}} if(t.id==="oPray") O.pray=t.checked; if(t.id==="oOff") O.off=+t.value});
$("onbStep").addEventListener("keydown",function(e){if(e.target.id==="oCustom"&&e.key==="Enter"){e.preventDefault(); $("oAdd").click()}});
$("onbBack").onclick=function(){if(O.step>onbSteps()[0]){O.step--; renderOnb()}};
$("onbX").onclick=function(){$("onb").hidden=true; if(location.hash==="#start") history.replaceState(null,"",location.pathname+location.search); go()};
$("onbDemo").onclick=function(){
  loadDemo(); state.onboarded=true; state.profile=Object.assign(state.profile||{},{name:O.name}); save(); renderForm(); build(true);
  $("onb").hidden=true; location.hash="today"; renderAll(); celebrate();
};
$("onbNext").onclick=function(){
  var o=L().onb;
  var l=L();
  if(O.step===0&&O.stage<0){onbErr(state.lang==="en"?"Choose your stage.":"اختر مرحلتك."); return}
  if(O.step===1&&O.stage===2){
    if(!O.uni&&!(O.uniOther&&O.uniName.trim())){onbErr(l.eUni); return}
    if(!O.pid&&!O.major.trim()){onbErr(l.eMaj); return}
  }
  if(O.mode==="uni"){
    if(O.step===1&&onbPlanOn()){O.step=2; renderOnb(); return}
    onbSaveUni(); save(); $("onb").hidden=true;
    if(location.hash==="#stats") go(); else location.hash="stats";
    toast(l.onbSaved); setTimeout(function(){var g=$("gradSec"); if(g&&!g.hidden) g.scrollIntoView({behavior:"smooth",block:"start"})},120);
    return;
  }
  if(O.step===2&&!O.picks.length){onbErr(o.eSubs); return}
  if(O.step===3){
    var t=today(), bad=O.picks.some(function(n){var d=O.dates[n]; if(!d||!d.date) return true; var x=diffDays(t,parse(d.date)); return isNaN(x)||x<1||x>120});
    if(bad){onbErr(o.eDates); return}
  }
  if(O.step<4){O.step++; renderOnb(); $("onbStep").scrollIntoView({block:"nearest"}); return}
  finishOnb();
};
function finishOnb(){
  var l=L();
  state.profile={name:O.name.trim(),stage:O.stage,country:O.country,branch:O.branch,major:O.major.trim(),pray:O.pray,time:O.time};
  if(O.stage===2) onbSaveUni();
  state.subjects=[]; state.done={}; state.bank={}; state.demo=false;
  state.cards=state.cards.filter(function(c){return !c.demo});
  O.picks.forEach(function(n){var d=O.dates[n]; addSubject({name:n,date:d.date,diff:d.diff,ready:0,ch:6})});
  state.hours=O.hours; state.off=O.off; state.onboarded=true; state.gpa.rows=[];
  state.tutor=Object.assign(state.tutor||{},{level:O.stage===2?"uni":"school",major:O.stage===2?(state.profile.major||""):"",course:O.picks[0]||""});
  save(); renderForm(); build(true);
  $("onb").hidden=true; location.hash="today"; renderAll(); celebrate();
  showModal("owl",l.onb.done,l.onb.doneText);
}

/* ================= TODAY EXTRAS: greeting, hijri, prayer, exam eve ================= */
function renderUniNudge(){
  var box=$("uniNudge"), l=L(), show=IS_WEB&&state.onboarded&&!state.demo&&isUniStudent()&&!(state.uni&&state.uni.dom)&&!state.uniNudgeOff;
  box.hidden=!show; if(!show) return;
  box.innerHTML='<div style="flex:1 1 260px"><b>'+esc(l.uniNudgeH)+'</b><p style="margin:4px 0 0">'+esc(l.uniNudgeP)+'</p></div><div class="actions"><button class="btn sm primary" type="button" data-nudge="go">'+esc(l.uniNudgeBtn)+'</button><button class="btn sm ghost" type="button" data-nudge="later">'+esc(l.uniNudgeLater)+'</button></div>';
}
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-nudge]"); if(!b) return;
  if(b.dataset.nudge==="go") openOnb("uni"); else{state.uniNudgeOff=true; save(); renderUniNudge()}
});
function renderTodayExtras(){
  renderUniNudge();
  var l=L(), p=state.profile||{}, h=new Date().getHours(), g=l.greet[h<12?0:h<21?1:2];
  $("greet").textContent=(p.name?l.greetName(g,p.name):g)+(state.lang==="en"?" · ":" · ")+dayFmt(today());
  $("hijri").textContent=hijri(new Date());
  if(!$("helloOwl").firstChild) $("helloOwl").innerHTML=owlSvg();
  var pb=$("prayBox");
  if(p.pray){
    var c=country(p.country), np=nextPrayer(), list=prayTimes(cityDate(c),c), mins=Math.max(0,Math.round((np.t-new Date())/6e4));
    pb.hidden=false;
    pb.innerHTML='<div class="pray"><div style="flex:1 1 160px"><span class="soft small">'+esc(l.prayNext)+' · '+esc(cCity(c))+'</span><div class="pn">'+esc(l.prayNames[np.i])+' <span class="num" style="font-size:1rem">'+hm(np.t,c[9])+'</span></div><span class="soft small">'+esc(l.prayIn(mins))+'</span></div></div>'+
      '<div class="prayrow">'+[0,2,3,4,5].map(function(i){return '<div'+(i===np.i?' class="nx"':'')+'>'+esc(l.prayNames[i])+'<b>'+hm(list[i],c[9])+'</b></div>'}).join("")+'</div>';
  }else pb.hidden=true;
  var eb=$("eveBox"), t=today(), subs=current?current.subs:[];
  var tom=subs.filter(function(s){return diffDays(t,s.d)===1})[0], tod=subs.filter(function(s){return diffDays(t,s.d)===0})[0];
  var s=tod||tom;
  if(!s){eb.hidden=true; return}
  var key=s.id+"|"+iso(s.d)+(tod?"|d":"|e"), items=tod?l.dayItems:l.eveItems, st=(state.eve&&state.eve[key])||{};
  eb.hidden=false;
  eb.innerHTML='<div class="row c" style="justify-content:space-between"><h3>'+esc(tod?l.eveToday(s.name):l.eveH(s.name))+'</h3>'+(tom&&!tod?'<a class="btn sm" href="#review">'+esc(l.dueGo)+'</a>':'')+'</div><ul>'+
    items.map(function(x,i){return '<li><label><input type="checkbox" data-eve="'+esc(key)+'" data-ei="'+i+'"'+(st[i]?" checked":"")+'>'+esc(x)+'</label></li>'}).join("")+'</ul>';
}
document.addEventListener("change",function(e){
  var t=e.target; if(!t.dataset||!t.dataset.eve) return;
  state.eve=state.eve||{}; var k=t.dataset.eve; state.eve[k]=state.eve[k]||{}; state.eve[k][t.dataset.ei]=t.checked; save();
});

/* ================= PROFILE (in Progress) ================= */
function renderProfile(){
  var l=L(), p=state.profile||{};
  $("profBox").innerHTML='<h3>'+esc(l.profH)+'</h3><p class="soft small" style="margin:2px 0 12px">'+esc(l.profLede)+'</p><div class="grid g3">'+
    '<div><label for="pName">'+esc(l.profName)+'</label><input type="text" id="pName" value="'+esc(p.name||"")+'" autocomplete="given-name"></div>'+
    '<div><label for="pCountry">'+esc(l.profCountry)+'</label><select id="pCountry">'+COUNTRIES.map(function(c){return '<option value="'+c[0]+'"'+(c[0]===(p.country||"JO")?" selected":"")+'>'+esc(cName(c))+'</option>'}).join("")+'</select></div>'+
    '<div><span class="lab">'+esc(l.profTime)+'</span><div class="seg">'+l.onb.times.map(function(x,i){return '<button type="button" data-pt="'+i+'" aria-pressed="'+(i===(p.time==null?1:p.time))+'">'+esc(x)+'</button>'}).join("")+'</div></div></div>'+
    (IS_WEB&&isUniStudent()?'<div class="chosen" style="margin-top:14px"><div><span class="soft small">'+esc(l.profUni)+'</span><b class="rtl">'+esc((p.uniName||(state.uni&&state.uni.uname))?(p.uniName||state.uni.uname)+(p.major?" · "+p.major:""):l.profUniNone)+'</b></div><button class="btn sm ghost" type="button" data-u2="uni">'+esc(l.onbChange)+'</button></div>':'')+
    '<div class="row c" style="margin-top:14px;justify-content:space-between"><label class="row c" style="gap:10px;margin:0;color:var(--ink)"><input type="checkbox" id="pPray"'+(p.pray?" checked":"")+' style="width:20px;height:20px;accent-color:var(--ink)">'+esc(l.profPray)+'</label><button class="btn sm ghost" type="button" id="pRedo">'+esc(l.profRedo)+'</button></div>';
}
document.addEventListener("input",function(e){
  var t=e.target; if(!state.profile) state.profile={};
  if(t.id==="pName"){state.profile.name=t.value.slice(0,30); save()}
});
document.addEventListener("change",function(e){
  var t=e.target; if(!state.profile) state.profile={};
  if(t.id==="pCountry"){state.profile.country=t.value; save()}
  if(t.id==="pPray"){state.profile.pray=t.checked; save()}
});
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-pt]"); if(b){state.profile=state.profile||{}; state.profile.time=+b.dataset.pt; save(); qa("[data-pt]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))}); return}
  if(e.target.id==="pRedo") openOnb();
  if(e.target.closest("[data-u2]")) openOnb("uni");
});
/* ================= Free AI on the student's device: an open Hugging Face model, no key, no server =================
   Every AI feature (chat, tutor, quizzes, lens, translation, reports, timetable import) calls `sample()`.
   On the website, `sample` is this local engine unless the student adds their own Claude key for higher quality.
   The model (Qwen3.5, Apache-2.0, vision + 201 languages) runs in ai-worker.js with Transformers.js:
   it downloads once from Hugging Face, stays in the browser cache, then works offline. Nobody pays for it.
   "fast" (0.8B) runs on every device; "better" (2B) is offered on computers with a graphics card (WebGPU). */
var LAI_MODELS={
  fast:{id:"onnx-community/Qwen3.5-0.8B-ONNX-OPT",rev:"9a4c21d8f724176b0a7edaaed36303044451886e",size:700},
  better:{id:"onnx-community/Qwen3.5-2B-ONNX-OPT",rev:"ed446636739bf426e73c5a00714fd8e010d36c21",size:1600,gpu:true}
};
var LAI={pick:"fast",id:"",rev:"",size:0,gpu:null,
  st:"idle",loaded:0,total:0,device:"",err:"",w:null,ready:null,chain:Promise.resolve(),seq:0,jobs:{},cached:null,ask:null};
function laiSetModel(k){
  var m=LAI_MODELS[k]||LAI_MODELS.fast; LAI.pick=LAI_MODELS[k]?k:"fast"; LAI.id=m.id; LAI.rev=m.rev; LAI.size=m.size; LAI.cached=null;
}
try{laiSetModel(localStorage.getItem("younis.lai")||"fast")}catch(e){laiSetModel("fast")}
/* Does this device have a usable graphics card for the browser (WebGPU)? Checked once, quietly. */
function laiGpu(){
  if(LAI.gpu!==null) return Promise.resolve(LAI.gpu);
  if(!navigator.gpu){LAI.gpu=false; return Promise.resolve(false)}
  return navigator.gpu.requestAdapter().then(function(a){LAI.gpu=!!a; return LAI.gpu},function(){LAI.gpu=false; return false});
}
function laiChoose(k){
  if(k===LAI.pick||!LAI_MODELS[k]) return;
  if(LAI.w){LAI.w.terminate(); LAI.w=null}
  if(LAI.ask) LAI.ask.no({code:"cancelled"});
  var r=LAI.ready; LAI.ready=null; if(r) r.no({code:"cancelled"});
  Object.keys(LAI.jobs).forEach(function(j){LAI.jobs[j].no({code:"cancelled"}); delete LAI.jobs[j]});
  LAI.st="idle"; LAI.err=""; LAI.device="";
  laiSetModel(k); try{localStorage.setItem("younis.lai",k)}catch(e){}
  laiBar(); renderAiKey();
}
var AI_WORKER="js/ai-worker.js?v=17e479076e";   // the build adds ?v=<hash>
function laiSupported(){
  try{return IS_WEB&&typeof Worker==="function"&&typeof WebAssembly==="object"&&"caches" in window&&typeof TextDecoderStream!=="undefined"}catch(e){return false}
}
/* Is the model already in this browser? (Transformers.js keeps it in Cache Storage) */
function laiIsCached(){
  if(LAI.cached!==null) return Promise.resolve(LAI.cached);
  return caches.open("transformers-cache").then(function(c){return c.keys()}).then(function(keys){
    LAI.cached=keys.some(function(r){return r.url.indexOf(LAI.id)>=0&&/decoder_model_merged/.test(r.url)});
    return LAI.cached;
  }).catch(function(){return false});
}
function laiSlowNet(){var c=navigator.connection; return !!(c&&(c.saveData||c.type==="cellular"||/(^|-)(2g|3g)$/.test(c.effectiveType||"")))}
function laiWorker(){
  if(LAI.w) return LAI.w;
  LAI.w=new Worker(AI_WORKER,{type:"module"});
  LAI.w.onmessage=function(e){
    var m=e.data||{}, job=LAI.jobs[m.id];
    if(m.type==="progress"){LAI.loaded=m.loaded; LAI.total=m.total; laiBar()}
    else if(m.type==="ready"){LAI.st="ready"; LAI.device=m.device; LAI.cached=true; laiBar(); renderAiKey(); if(LAI.ready) LAI.ready.ok()}
    else if(m.type==="tok"&&job){job.text+=m.text; if(job.onText) job.onText({text:job.text,delta:m.text})}
    else if(m.type==="done"&&job){delete LAI.jobs[m.id]; job.ok({text:job.text||m.text,truncated:!!m.truncated})}
    else if(m.type==="error"){
      if(job){delete LAI.jobs[m.id]; job.no({code:m.code||"error",message:m.message,text:job.text})}
      else if(m.device==="webgpu"&&!LAI.retried){
        // this graphics card could not start the model: start again on the processor, with the fast model
        LAI.retried=true; LAI.w.terminate(); LAI.w=null; if(LAI.pick!=="fast") laiSetModel("fast");
        laiWorker().postMessage({type:"load",id:LAI.id,revision:LAI.rev,prefer:"wasm"});
      }
      else laiFail(m.code||"error",m.message);
    }
  };
  LAI.w.onerror=function(e){e.preventDefault&&e.preventDefault(); laiFail("lai_unsupported",String(e.message||""))};
  return LAI.w;
}
function laiFail(code,msg){
  LAI.st="error"; LAI.err=code;
  var r=LAI.ready; LAI.ready=null;
  if(LAI.w){LAI.w.terminate(); LAI.w=null}
  Object.keys(LAI.jobs).forEach(function(k){LAI.jobs[k].no({code:code,message:msg}); delete LAI.jobs[k]});
  laiBar(); renderAiKey();
  if(r) r.no({code:code,message:msg});
}
/* Load the model once. On mobile data we ask first: it is a one-time download of about 700 MB. */
function laiLoad(fromUser){
  if(LAI.st==="ready") return Promise.resolve();
  if(LAI.ready) return LAI.ready.p;
  var d={}; d.p=new Promise(function(ok,no){d.ok=ok; d.no=no}); LAI.ready=d;
  laiGpu().then(function(gpu){if(LAI_MODELS[LAI.pick].gpu&&!gpu) laiSetModel("fast"); return laiIsCached()}).then(function(cached){
    if(!cached&&!fromUser&&laiSlowNet()) return new Promise(function(ok,no){LAI.ask={ok:ok,no:no}; LAI.st="ask"; laiBar()});
  }).then(function(){
    LAI.ask=null; LAI.st="loading"; LAI.err=""; LAI.loaded=0; LAI.total=0; laiBar(); renderAiKey();
    laiWorker().postMessage({type:"load",id:LAI.id,revision:LAI.rev,prefer:LAI_MODELS[LAI.pick].gpu?"webgpu":""});
  }).catch(function(e){LAI.st="idle"; LAI.ask=null; LAI.ready=null; laiBar(); renderAiKey(); d.no(e)});
  return d.p;
}
function laiStopLoading(){if(LAI.st==="loading"||LAI.st==="ask"){if(LAI.ask) LAI.ask.no({code:"cancelled"}); else laiFail("cancelled","")} LAI.st="idle"; LAI.err=""; laiBar(); renderAiKey()}
function laiDelete(){
  laiStopLoading(); if(LAI.w){LAI.w.terminate(); LAI.w=null} LAI.st="idle"; LAI.cached=false;
  return caches.delete("transformers-cache").then(function(){renderAiKey(); toast(L().laiDeleted)});
}

/* ---------- the bar that shows the one-time download ---------- */
function mb(n){return Math.round(n/1048576)}
function laiBar(){
  var b=$("laiBar"), l=L(); if(!b) return;
  if(LAI.st==="ask"){
    b.hidden=false;
    b.innerHTML='<div class="laiIn"><b>'+esc(l.laiAskH)+'</b><p>'+esc(l.laiAskP(LAI.size))+'</p><div class="actions"><button class="btn sm primary" type="button" data-lai="yes">'+esc(l.laiYes)+'</button><button class="btn sm ghost" type="button" data-lai="later">'+esc(l.laiLater)+'</button></div></div>';
  }else if(LAI.st==="loading"){
    var known=LAI.total>50*1048576, pct=known?Math.min(99,Math.floor(LAI.loaded/LAI.total*100)):0;   // small config files come first
    b.hidden=false;
    b.innerHTML='<div class="laiIn"><b>'+esc(l.laiLoadingH)+'</b><p>'+esc(known?l.laiLoadingP(pct,mb(LAI.loaded),mb(LAI.total)):l.laiStarting)+'</p>'+
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'" aria-label="'+esc(l.laiLoadingH)+'"><i style="width:'+pct+'%"></i></div>'+
      '<p class="soft small">'+esc(l.laiOnce)+'</p><button class="link" type="button" data-lai="stop">'+esc(l.laiCancel)+'</button></div>';
  }else b.hidden=true;
}
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-lai]"); if(!b) return;
  var a=b.dataset.lai;
  if(a==="yes"&&LAI.ask) LAI.ask.ok();
  else if(a==="later"&&LAI.ask) LAI.ask.no({code:"lai_later"});
  else if(a==="stop") laiStopLoading();
  else if(a==="get") laiLoad(true).catch(function(err){if(err&&err.code!=="cancelled") toast(errCopy(err))});
  else if(a==="del"&&confirm(L().laiDelAsk)) laiDelete();
});

/* ---------- turn the app's requests into the model's chat format ---------- */
function laiB64(data,type){var bin=atob(data), a=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i); return new Blob([a],{type:type||"image/jpeg"})}
/* A small model has a small window: keep the start and the end of very long texts. */
function laiFit(s,max){s=String(s); if(s.length<=max) return s; var h=Math.floor(max*0.7); return s.slice(0,h)+"\n…\n"+s.slice(s.length-(max-h))}
function laiConvert(input,opts){
  var gpu=LAI.device!=="wasm", budget=gpu?14000:6000, images=[], msgs=[];
  var list=typeof input==="string"?[{role:"user",content:input}]:input;
  if(opts.system) msgs.push({role:"system",content:laiFit(opts.system,2500)});
  var maxImg=gpu?3:1;
  list.forEach(function(m){
    if(typeof m.content==="string"){msgs.push({role:m.role,content:m.content}); return}
    var parts=[];
    (m.content||[]).forEach(function(c){
      if(c.type==="text") parts.push({type:"text",text:c.text});
      else if(c.type==="image"&&c.source&&c.source.type==="base64"&&images.length<maxImg){images.push(laiB64(c.source.data,c.source.media_type)); parts.push({type:"image"})}
    });
    msgs.push({role:m.role,content:parts});
  });
  // too long: drop the oldest turns (keeping the system prompt and the newest message, and starting on a user turn),
  // then shorten the longest texts that are left
  function size(){return msgs.reduce(function(a,m){return a+(typeof m.content==="string"?m.content.length:m.content.reduce(function(b,p){return b+(p.text||"").length},0))},0)}
  function first(){return msgs.length&&msgs[0].role==="system"?1:0}
  while(size()>budget&&msgs.length-first()>1){
    msgs.splice(first(),1);
    while(msgs.length-first()>1&&msgs[first()].role!=="user") msgs.splice(first(),1);
  }
  msgs.forEach(function(m){
    var over=size()-budget; if(over<=0) return;
    if(typeof m.content==="string"&&m.content.length>800) m.content=laiFit(m.content,Math.max(800,m.content.length-over));
    else if(Array.isArray(m.content)) m.content.forEach(function(p){if(p.text&&p.text.length>800){var o=size()-budget; if(o>0) p.text=laiFit(p.text,Math.max(800,p.text.length-o))}});
  });
  return {messages:msgs,images:images};
}
function laiRun(input,opts){
  opts=opts||{};
  if(opts.signal&&opts.signal.aborted) return Promise.reject({code:"cancelled",text:""});
  var job=LAI.chain.then(function(){return laiLoad(false)}).then(function(){
    if(opts.signal&&opts.signal.aborted) throw {code:"cancelled",text:""};
    var gpu=LAI.device!=="wasm", c=laiConvert(input,opts), id=++LAI.seq;
    var maxTokens=opts.maxTokens||opts.precise?(opts.maxTokens||(gpu?700:520)):opts.json?(gpu?1400:1000):(gpu?1536:768);
    return new Promise(function(ok,no){
      var j=LAI.jobs[id]={text:opts.prefill||"",onText:opts.onText,ok:ok,no:function(e){no(e)}};
      if(opts.signal) opts.signal.addEventListener("abort",function(){if(LAI.jobs[id]){LAI.w&&LAI.w.postMessage({type:"stop",id:id}); j.no({code:"cancelled",text:j.text}); delete LAI.jobs[id]}},{once:true});
      // short structured answers (JSON, a glossary) need a steady format: low temperature
      var sampling=(opts.json||opts.precise)?{temperature:0.2,top_p:0.8,top_k:20,repetition_penalty:1.05}:(c.images.length?{temperature:0.7,top_p:0.8,top_k:20,repetition_penalty:1.05}:{temperature:0.7,top_p:0.8,top_k:20,repetition_penalty:1.1});
      LAI.w.postMessage({type:"gen",id:id,messages:c.messages,images:c.images,maxTokens:maxTokens,sampling:sampling,prefill:opts.prefill||""});
    });
  });
  LAI.chain=job.catch(function(){});   // one request at a time; a failed one doesn't block the next
  return job;
}
/* JSON from a small model: ask plainly, cut the object out of the reply, try once more if it is broken. */
function laiJsonParse(t){
  t=String(t||"").replace(/```(?:json)?/gi,"");
  var a=t.indexOf("{"), b=t.lastIndexOf("}");
  if(a>=0&&b>a){try{return JSON.parse(t.slice(a,b+1))}catch(e){}
    try{return JSON.parse(t.slice(a,b+1).replace(/,\s*([}\]])/g,"$1").replace(/[“”]/g,'"'))}catch(e){}}
  // a reply cut off by the length limit: keep every complete object inside the "questions"/"cards" array
  var arrAt=t.search(/"(questions|cards|branches|exams|items)"\s*:\s*\[/);
  if(arrAt>=0){
    var key=t.slice(arrAt).match(/"(\w+)"/)[1], i=t.indexOf("[",arrAt)+1, depth=0, start=-1, inStr=false, esc=false, got=[];
    for(;i<t.length;i++){
      var ch=t[i];
      if(inStr){if(esc) esc=false; else if(ch==="\\") esc=true; else if(ch==='"') inStr=false; continue}
      if(ch==='"'){inStr=true; continue}
      if(ch==="{"){if(depth===0) start=i; depth++}
      else if(ch==="}"){depth--; if(depth===0&&start>=0){try{got.push(JSON.parse(t.slice(start,i+1)))}catch(e){} start=-1}}
      else if(ch==="]"&&depth===0) break;
    }
    if(got.length){var o={}; o[key]=got; return o}
  }
  var x=t.indexOf("["), y=t.lastIndexOf("]");
  if(x>=0&&y>x){try{var arr=JSON.parse(t.slice(x,y+1)); return {items:arr,cards:arr,questions:arr}}catch(e){}}
  return null;
}
function makeLocalSample(){
  var fn=function(input,opts){return laiRun(input,opts)};
  fn.json=function(input,opts){
    var o=Object.assign({},opts||{},{json:true,onText:null}), sys=(o.system?o.system+"\n":"")+"Reply with valid JSON only, no other text.";
    o.system=sys;
    return laiRun(input,o).then(function(r){
      var j=laiJsonParse(r.text); if(j&&!(Array.isArray(j.questions)&&j.questions.length<3)) return j;
      return laiRun(input,o).then(function(r2){var j2=laiJsonParse(r2.text); if(j2) return j2; throw {code:"invalid_json"}});
    });
  };
  fn.local=true;   // no fn.search: web search needs the Claude key
  return fn;
}
function useLocalAI(){
  if(!laiSupported()) return false;
  enableAI(makeLocalSample()); renderAiKey(); return true;
}
/* ================= AI: own-key Claude client (website), insights, weekly report, mistake analysis ================= */
var AK="younis.ak", OLD_AK="younis.ak";
function getKey(){try{
  var k=sessionStorage.getItem(AK)||localStorage.getItem(AK);
  if(!k){var lo=localStorage.getItem(OLD_AK), so=sessionStorage.getItem(OLD_AK); k=lo||so; if(lo) localStorage.setItem(AK,lo); if(k) sessionStorage.setItem(AK,k); localStorage.removeItem(OLD_AK); sessionStorage.removeItem(OLD_AK)}
  return k||"";
}catch(e){return ""}}
function setKey(k,remember){try{sessionStorage.setItem(AK,k); if(remember) localStorage.setItem(AK,k); else localStorage.removeItem(AK)}catch(e){}}
function clearKey(){try{[AK,OLD_AK].forEach(function(k){sessionStorage.removeItem(k); localStorage.removeItem(k)})}catch(e){}}

function makeSample(key){
  var A=window.AnthropicSDK, client=new A({apiKey:key,dangerouslyAllowBrowser:true,maxRetries:2});
  function toMsgs(input){return typeof input==="string"?[{role:"user",content:input}]:input.map(function(m){return {role:m.role,content:m.content}})}
  function mapErr(e,text){
    var c="error";
    if(e instanceof A.APIUserAbortError||(e&&e.name==="AbortError")) c="cancelled";
    else if(e instanceof A.AuthenticationError||e instanceof A.PermissionDeniedError) c="auth";
    else if(e instanceof A.RateLimitError) c="rate_limited";
    else if(e instanceof A.APIConnectionError) c="network";
    return {code:c,message:(e&&e.message)||"",text:text||""};
  }
  function params(input,opts,extra){
    var p={
      model:"claude-opus-5-5", max_tokens:opts.maxTokens||64000,
      output_config:{effort:opts.effort||(opts.modelTier==="complex"?"high":"medium")},
      betas:["server-side-fallback-2026-07-01"], fallbacks:"default",
      messages:toMsgs(input)
    };
    if(opts.system) p.system=opts.system;
    return Object.assign(p,extra||{});
  }
  function run(input,opts){
    opts=opts||{}; var text="";
    var stream=client.beta.messages.stream(params(input,opts),{signal:opts.signal});
    stream.on("error",function(){});
    stream.on("text",function(delta){text+=delta; if(opts.onText) opts.onText({text:text,delta:delta})});
    return stream.finalMessage().then(function(msg){
      if(msg.stop_reason==="refusal") throw {code:"refused",text:text};
      var t=msg.content.filter(function(b){return b.type==="text"}).map(function(b){return b.text}).join("");
      return {text:t||text,truncated:msg.stop_reason==="max_tokens"};
    },function(e){throw (e&&e.code&&!(e instanceof Error))?e:mapErr(e,text)});
  }
  var fn=function(input,opts){return run(input,opts)};
  /* Web search on Anthropic's servers, limited to the given domains. Claude reads the pages,
     answers, and we keep the URLs it used so the student can check them. */
  fn.search=function(input,opts){
    opts=opts||{}; var msgs=params(input,opts).messages.slice(), text="", rounds=0, found=[], cited=[], fail="";
    var tool={type:"web_search_20260209",name:"web_search",max_uses:opts.maxUses||8};
    if(opts.domains&&opts.domains.length) tool.allowed_domains=opts.domains;
    function step(){
      var stream=client.beta.messages.stream(params(msgs,opts,{max_tokens:opts.maxTokens||32000,tools:[tool]}),{signal:opts.signal});
      stream.on("error",function(){});
      stream.on("text",function(delta){text+=delta; if(opts.onText) opts.onText({text:text,delta:delta})});
      return stream.finalMessage().then(function(msg){
        msg.content.forEach(function(b){
          if(b.type==="web_search_tool_result"){
            if(Array.isArray(b.content)) b.content.forEach(function(r){if(r&&r.url) found.push({url:r.url,title:r.title||""})});
            else if(b.content&&b.content.error_code) fail=b.content.error_code;
          }
          if(b.type==="text"&&Array.isArray(b.citations)) b.citations.forEach(function(c){if(c&&c.url) cited.push({url:c.url,title:c.title||""})});
        });
        if(msg.stop_reason==="refusal") throw {code:"refused",text:text};
        if(msg.stop_reason==="pause_turn"&&rounds++<4){msgs.push({role:"assistant",content:msg.content}); return step()}
        var seen={}, sources=(cited.length?cited:found).filter(function(x){if(seen[x.url]) return false; seen[x.url]=1; return /^https:\/\//.test(x.url)});
        return {text:text,sources:sources.slice(0,12),searchError:fail};
      },function(e){
        if(e&&e.status===400&&/web.?search/i.test(e.message||"")) throw {code:"web_off",text:text};
        throw (e&&e.code&&!(e instanceof Error))?e:mapErr(e,text);
      });
    }
    return step();
  };
  fn.json=function(input,opts){
    return run(input,opts).then(function(r){
      var t=r.text, a=t.indexOf("{"), b=t.lastIndexOf("}");
      if(a<0||b<a) throw {code:"invalid_json"};
      try{return JSON.parse(t.slice(a,b+1))}catch(e){throw {code:"invalid_json"}}
    });
  };
  return fn;
}
function enableAI(fn){
  sample=fn; sampleChecked=true;
  $("coach").hidden=false; $("tutorNote").hidden=true; $("tutor").classList.remove("basic");
  document.body.classList.remove("noai");
  if(route==="lens"||route==="stats") onRoute[route]();   // the AI can switch on after the page drew
}
function activateKey(k,remember,silent){
  var l=L();
  var ready=window.AnthropicSDK?Promise.resolve():loadScript("vendor/anthropic.min.js");
  return ready.then(function(){
    if(!window.AnthropicSDK){toast(l.eGen); return}
    try{if(!silent) setKey(k,remember); enableAI(makeSample(k)); renderAiKey(); if(!silent) toast(l.aiOnToast)}catch(err){toast(l.eGen)}
  },function(){if(!silent) toast(l.aiNet)});
}
function renderAiKey(){
  var box=$("aiKeyBox"); if(!IS_WEB){box.hidden=true; return}
  var l=L(), claude=!!getKey()&&!!sample&&!sample.local; box.hidden=false;
  var keyForm='<div class="row"><div class="field"><label for="aiKey">'+esc(l.aiKeyL)+'</label><input type="password" id="aiKey" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" dir="ltr"></div><button class="btn" type="button" id="aiSave">'+esc(l.aiActivate)+'</button></div>'+
    '<label class="row c" style="gap:8px;margin:10px 0 0;color:var(--ink);font-size:.9rem"><input type="checkbox" id="aiRemember" style="width:18px;height:18px;accent-color:var(--ink)">'+esc(l.aiRemember)+'</label>'+
    '<p class="soft small" style="margin:10px 0 0">'+esc(l.aiPrivacy)+' <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">'+esc(l.aiGetKey)+'</a></p>';
  if(claude){
    box.innerHTML='<div class="row c" style="justify-content:space-between"><div><h3>'+esc(l.aiOn)+'</h3><p class="soft small" style="margin:2px 0 0">'+esc(l.aiPrivacy)+'</p></div><div class="actions"><button class="btn sm" type="button" id="aiTest">'+esc(l.aiTest)+'</button><button class="btn sm ghost" type="button" id="aiRemove">'+esc(l.aiRemove)+'</button></div></div><p class="soft small" id="aiTestOut" style="margin:8px 0 0"></p>'+
      (laiSupported()?'<p class="soft small" style="margin:8px 0 0">'+esc(l.laiBack)+'</p>':'');
    return;
  }
  if(!laiSupported()){
    box.innerHTML='<h3>'+esc(l.aiKeyH)+'</h3><p class="soft small" style="margin:4px 0 12px">'+esc(l.laiNoSupport)+'</p>'+keyForm;
    return;
  }
  var st=LAI.st, line, act="";
  if(st==="ready"){line=l.laiReady(LAI.device==="webgpu"); act='<button class="btn sm ghost" type="button" data-lai="del">'+esc(l.laiDel)+'</button>'}
  else if(st==="loading"||st==="ask"){line=l.laiLoadingH; act='<button class="btn sm ghost" type="button" data-lai="stop">'+esc(l.laiCancel)+'</button>'}
  else if(st==="error"&&LAI.err!=="cancelled"){line=errCopy({code:LAI.err}); act='<button class="btn sm" type="button" data-lai="get">'+esc(l.laiRetry)+'</button>'}
  else{line=LAI.cached?l.laiCached:l.laiAuto(LAI.size); act=LAI.cached?"":'<button class="btn sm" type="button" data-lai="get">'+esc(l.laiGetNow)+'</button>'}
  var gpuOk=LAI.gpu!==false, busy=st==="loading"||st==="ask";
  var models='<div style="margin-top:12px"><span class="lab" id="laiModelL">'+esc(l.laiModelQ)+'</span><div class="seg" role="group" aria-labelledby="laiModelL">'+
    ["fast","better"].map(function(k){var m=LAI_MODELS[k], off=(m.gpu&&!gpuOk)||busy; return '<button type="button" data-laim="'+k+'" aria-pressed="'+(LAI.pick===k)+'"'+(off?" disabled":"")+'>'+esc(l.laiModel[k](m.size))+'</button>'}).join("")+'</div>'+
    '<p class="soft small" style="margin:6px 0 0">'+esc(gpuOk?l.laiModelHint:l.laiModelNoGpu)+'</p></div>';
  box.innerHTML='<div class="row c" style="justify-content:space-between;gap:10px"><div style="flex:1 1 260px"><h3>'+esc(l.laiH)+' <span class="vtag">'+esc(l.laiFree)+'</span></h3>'+
    '<p class="soft small" style="margin:4px 0 0">'+esc(l.laiLede)+'</p><p style="margin:8px 0 0" role="status">'+esc(line)+'</p></div><div class="actions">'+act+'</div></div>'+models+
    '<details class="aiMore"><summary>'+esc(l.laiClaudeH)+'</summary><p class="soft small" style="margin:6px 0 12px">'+esc(l.laiClaudeLede)+'</p>'+keyForm+'</details>';
  if(LAI.cached===null) laiIsCached().then(function(){if(LAI.st==="idle") renderAiKey()});
  if(LAI.gpu===null) laiGpu().then(function(){renderAiKey()});
}
document.addEventListener("click",function(e){
  var mb=e.target.closest("[data-laim]"); if(mb){laiChoose(mb.dataset.laim); return}
  var id=e.target.id, l=L();
  if(id==="aiSave"){
    var k=($("aiKey").value||"").trim();
    if(!/^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(k)){toast(l.aiBadFormat); return}
    activateKey(k,$("aiRemember").checked,false); return;
  }
  if(id==="aiRemove"){clearKey(); sample=null; if(!useLocalAI()) tutorOff(); renderAiKey(); toast(l.aiRemoved); return}
  if(id==="aiTest"&&sample){
    var out=$("aiTestOut"); out.textContent=l.tThinking; e.target.disabled=true;
    sample("Reply with the single word: OK",{effort:"low",maxTokens:2000}).then(function(){out.textContent=l.aiTestOk},function(err){out.textContent=errCopy(err)}).then(function(){e.target.disabled=false});
  }
});

/* ---------- local smart insights (no AI needed) ---------- */
function insights(){
  var l=L(), out=[], t=today(), tk=iso(t);
  if(!current) return out;
  var up=current.subs.filter(function(s){return diffDays(t,s.d)>=1}).map(function(s){var r=readiness(find(s.id)||s), d=diffDays(t,s.d); return {s:s,r:r,d:d,score:(100-r)/Math.max(1,d)}}).sort(function(a,b){return b.score-a.score});
  if(up.length){var u=up[0]; out.push({tone:u.r<50&&u.d<=7?"warn":"info",text:l.inRisk(u.s.name,u.r,u.d)})}
  var since=iso(addDays(t,-7)), sch=0, dn=0;
  current.days.forEach(function(d){if(d.key<tk&&d.key>=since) d.blocks.forEach(function(b){sch++; if(state.done[d.key+"|"+b.s.id]) dn++})});
  if(sch>=2){var p=Math.round(dn/sch*100); out.push({tone:p<60?"warn":"ok",text:p<60?l.inPaceLow(p):l.inPaceGood(p)})}
  var fh=state.focusHours||[], tot=fh.reduce(function(a,b){return a+(b||0)},0);
  if(tot>=50){var bins=[[5,12],[12,17],[17,21],[21,29]].map(function(r){var s=0; for(var h=r[0];h<r[1];h++) s+=fh[h%24]||0; return s}), bi=bins.indexOf(Math.max.apply(null,bins)); out.push({tone:"info",text:l.inBest(l.times4[bi])})}
  var mc={}; state.mistakes.forEach(function(m){if(m.course) mc[m.course]=(mc[m.course]||0)+1});
  var mk=Object.keys(mc).sort(function(a,b){return mc[b]-mc[a]})[0];
  if(mk&&mc[mk]>=3) out.push({tone:"warn",text:l.inMist(mk,mc[mk])});
  var due=dueCards().length; if(due>20) out.push({tone:"warn",text:l.inCards(due)});
  var st=streakN(); if(st>=3) out.push({tone:"ok",text:l.inStreak(st)});
  if(!state.focusMin&&!state.cnt.sessions&&!state.cards.some(function(c){return c.box>0})) out.push({tone:"info",text:l.inStart});
  return out.slice(0,4);
}
function insightsHtml(list){return '<ul class="ins">'+list.map(function(x){return '<li class="'+x.tone+'"><i></i><span>'+esc(x.text)+'</span></li>'}).join("")+'</ul>'}
function renderInsights(){
  var box=$("insBox"), list=insights(), l=L();
  if(!list.length){box.hidden=true; return}
  box.hidden=false;
  box.innerHTML='<div class="row c" style="justify-content:space-between"><h3>'+esc(l.inH)+'</h3><a class="btn sm ghost" href="#stats">'+esc(l.inReport)+'</a></div>'+insightsHtml(list);
}

/* ---------- AI weekly report ---------- */
var repCtl=null;
function statsPayload(){
  var t=today(), days=[];
  for(var i=6;i>=0;i--){var d=addDays(t,-i), g=state.log[iso(d)]||{}; days.push({date:iso(d),focusMin:g.m||0,sessions:g.s||0,cardsReviewed:g.c||0,quizzes:g.q||0})}
  var subs=(current?current.subs:[]).map(function(s){return {name:s.name,examInDays:diffDays(t,s.d),readinessPct:readiness(find(s.id)||s),neededHours:r1(s.need),studiedHours:r1(s.banked),scheduledHours:s.got||0}});
  var mc={}; state.mistakes.forEach(function(m){var k=m.course||"?"; mc[k]=(mc[k]||0)+1});
  return {dailyHoursTarget:state.hours,streakDays:streakN(),courses:subs,last7Days:days,focusMinutesByCourse:state.focusBy,
    recentQuizzes:state.scores.slice(0,10).map(function(q){return {course:q.course,topic:q.topic,scorePct:Math.round(q.right/q.total*100)}}),
    mistakesByCourse:mc,flashcards:{total:state.cards.length,due:dueCards().length,mastered:state.cards.filter(function(c){return c.box>=4}).length}};
}
$("repBtn").onclick=function(){
  if(!sample) return; var l=L(), out=$("repOut"), btn=this;
  var p=state.profile||{}, uni=p.stage===2||(p.stage==null&&(state.tutor||{}).level!=="school");
  var prompt="You are an experienced academic coach for a "+(uni?"university":"school")+" student. Here is their real study data as JSON:\n"+JSON.stringify(statsPayload())+
    "\n\nWrite their weekly review: 1) what went well, citing their numbers, 2) the biggest risks before their exams and why, 3) a concrete priority plan for each of the next 7 days, 4) three habits to change. Be specific and brief; if data is thin, say what to track. "+langRule()+PLAIN;
  repCtl=new AbortController(); btn.disabled=true; $("repStop").hidden=false; out.textContent=l.thinking;
  sample(prompt,{signal:repCtl.signal,cache:false,onText:function(r){out.textContent=r.text}})
    .then(function(r){out.textContent=r.text; var wk=iso(addDays(today(),-today().getDay())); if(state.repXpWeek!==wk){state.repXpWeek=wk; addXP(10)} save()})
    .catch(function(e){if(e&&e.code==="not_granted"){out.textContent=""; tutorOff(); return} var kept=e&&e.text?e.text:""; out.textContent=e&&e.code==="cancelled"?kept:(kept?kept+"\n\n":"")+errCopy(e)})
    .then(function(){btn.disabled=false; $("repStop").hidden=true});
};
$("repStop").onclick=function(){if(repCtl) repCtl.abort()};

/* ---------- AI mistake analysis ---------- */
var mistCtl=null;
$("mistAIBtn").onclick=function(){
  if(!sample||!state.mistakes.length) return; var l=L(), out=$("mistAIOut"), btn=this;
  var list=state.mistakes.slice(0,30).map(function(m,i){return (i+1)+". ["+(m.course||"?")+"] Q: "+m.q+" | student answered: "+m.you+" | correct: "+m.right+(m.why?" | reason: "+m.why:"")}).join("\n");
  var prompt="These are a student's wrong answers from practice quizzes:\n"+list+"\n\nAnalyse them: 1) the patterns behind the mistakes (misunderstood concepts, careless errors, confusions between similar ideas), 2) which concepts to revisit first and how, 3) three new practice questions that target the weakest concept, each followed by its answer. Be specific and brief. "+langRule()+PLAIN;
  mistCtl=new AbortController(); btn.disabled=true; out.textContent=l.thinking;
  sample(prompt,{signal:mistCtl.signal,cache:false,modelTier:"complex",onText:function(r){out.textContent=r.text}})
    .then(function(r){out.textContent=r.text})
    .catch(function(e){if(e&&e.code==="not_granted"){out.textContent=""; tutorOff(); return} out.textContent=(e&&e.text?e.text+"\n\n":"")+errCopy(e)})
    .then(function(){btn.disabled=false});
};
$("mlist").addEventListener("click",function(e){
  var b=e.target.closest("[data-mx]"); if(!b||!sample) return;
  var id=+b.dataset.mx, m=state.mistakes.filter(function(x){return x.id===id})[0]; if(!m) return;
  var out=$("mlist").querySelector('[data-mxo="'+id+'"]'); out.hidden=false; out.textContent=L().thinking; b.disabled=true;
  var prompt="Question: "+m.q+"\nThe student answered: "+m.you+"\nThe correct answer: "+m.right+"\n\nExplain briefly why the student's answer is wrong, why the correct answer is right, and give one tip to avoid this mistake. "+langRule()+PLAIN;
  sample(prompt,{effort:"low",onText:function(r){out.textContent=r.text}}).then(function(r){out.textContent=r.text},function(err){if(err&&err.code==="not_granted"){out.hidden=true; tutorOff(); return} out.textContent=errCopy(err)}).then(function(){b.disabled=false});
});
/* ================= "Ask Younis" chat ================= */
var chatCtl=null;
function mdInline(s){
  return s.replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>");
}
function renderMd(text){
  var lines=esc(text).split("\n"), out=[], list=null, code=null, table=null;
  function closeTable(){if(table){out.push('<div class="tbl"><table>'+table.join("")+'</table></div>'); table=null}}
  function closeList(){closeTable(); if(list){out.push("</"+list+">"); list=null}}
  function cells(ln){return ln.trim().replace(/^\||\|$/g,"").split("|").map(function(c){return mdInline(c.trim())})}
  lines.forEach(function(raw){
    var ln=raw.replace(/\s+$/,"");
    if(/^```/.test(ln)){if(code!==null){out.push("<pre><code>"+code.join("\n")+"</code></pre>"); code=null} else {closeList(); code=[]} return}
    if(code!==null){code.push(raw); return}
    var m;
    if(/^\s*\|.*\|\s*$/.test(ln)){
      if(/^\s*\|?[\s:|-]+\|?\s*$/.test(ln)&&/-/.test(ln)) return;
      if(!table){closeList(); table=[]; table.push("<tr>"+cells(ln).map(function(c){return "<th>"+c+"</th>"}).join("")+"</tr>"); return}
      table.push("<tr>"+cells(ln).map(function(c){return "<td>"+c+"</td>"}).join("")+"</tr>"); return;
    }
    closeTable();
    if(/^\s*(-{3,}|\*{3,})\s*$/.test(ln)){closeList(); out.push("<hr>"); return}
    if((m=ln.match(/^#{1,4}\s+(.*)$/))){closeList(); out.push("<h4>"+mdInline(m[1])+"</h4>"); return}
    if((m=ln.match(/^\s*[-*•]\s+(.*)$/))){if(list!=="ul"){closeList(); out.push("<ul>"); list="ul"} out.push("<li>"+mdInline(m[1])+"</li>"); return}
    if((m=ln.match(/^\s*\d+[.)]\s+(.*)$/))){if(list!=="ol"){closeList(); out.push("<ol>"); list="ol"} out.push("<li>"+mdInline(m[1])+"</li>"); return}
    closeList();
    if(ln.trim()) out.push("<p>"+mdInline(ln)+"</p>");
  });
  if(code!==null) out.push("<pre><code>"+code.join("\n")+"</code></pre>");
  closeList();
  return out.join("");
}
function chatSystem(useFiles){
  var p=state.profile||{}, t=today(), uni=p.stage===2||(p.stage==null&&(state.tutor||{}).level!=="school");
  var courses=(current?current.subs:[]).map(function(s){return s.name+" (exam in "+diffDays(t,s.d)+" days, readiness "+readiness(find(s.id)||s)+"%)"}).join("; ");
  var notes=useFiles?$("tNotes").value.trim().slice(0,30000):"";
  return ["You are Younis (يونس), an expert and warm study tutor inside an exam-preparation platform for Arab students.",
    "Student: "+(p.name||"(no name given)")+"; level: "+(uni?"university":"school")+(state.uni&&state.uni.uname?"; university: "+state.uni.uname:"")+(p.major?"; major: "+p.major:"")+(courses?"; courses: "+courses:"")+"; today: "+iso(t)+".",
    "How you answer:",
    "1. Accuracy first. Rely on standard textbook knowledge and be exact with definitions, formulas, numbers and units. If you are not sure, say so plainly and say how to check. Never invent sources, quotes or statistics.",
    "2. Structure every substantive answer: open with a direct answer in one or two sentences, then short headed sections, numbered steps for procedures, a worked example where it helps, the common exam mistakes when relevant, and close with one short question that checks understanding.",
    "3. Match the student's level, define new terms, and keep it concise: clarity over length. Short questions get short answers.",
    "4. For exercises, teach the method step by step with the reasoning, then state the final answer clearly.",
    "5. Reply in the language the student writes in (Arabic by default), keeping scientific terms in English in parentheses the first time they appear.",
    "6. Formatting: simple Markdown only: ## headings, - bullets, 1. numbered lists, **bold**, `inline code`, and fenced code blocks for code. No tables, images or HTML.",
    "7. Academic integrity: help the student learn. If asked to do a live graded exam or assignment for them, decline in one sentence and offer to teach the concept instead.",
    "8. Wellbeing: for exam stress give brief, practical support. If the student mentions self-harm or a crisis, respond with care and urge them to contact a trusted person or local emergency services now.",
    "9. Stay on studying, learning, careers and this platform; redirect other requests politely.",
    "10. When planning helps, use their real courses and exam dates above, and point to the platform's tools (plan, focus room, flashcards, mistake notebook, tutor)."
  ].join("\n")+(notes?"\n\nThe student's own course material. Use it first when it is relevant, and say when an answer comes from it:\n\"\"\"\n"+notes+"\n\"\"\"":"");
}
/* The small on-device model follows short, plain instructions best (and reads them faster on a phone). */
function chatSystemLite(useFiles){
  var p=state.profile||{}, t=today();
  var courses=(current?current.subs:[]).map(function(s){return s.name+" ("+diffDays(t,s.d)+" days to exam)"}).join("; ");
  var notes=useFiles?$("tNotes").value.trim().slice(0,2500):"";
  return "You are Younis (يونس), a kind and accurate study tutor for Arab students."+
    (p.name?" Student: "+p.name+".":"")+(state.uni&&state.uni.uname?" University: "+state.uni.uname+".":"")+(p.major?" Major: "+p.major+".":"")+(courses?" Courses: "+courses+".":"")+
    "\nAnswer the question directly first, then explain in short steps or bullets with one example when useful. Be exact; if you are not sure, say so. "+
    "Reply in the student's language (Arabic by default) and keep scientific terms in English in parentheses. Use simple Markdown: - bullets, 1. steps, **bold**. "+
    "Help the student learn; do not do graded exams for them."+(notes?"\nThe student's notes:\n"+notes:"");
}
function chatRender(){
  var l=L(), log=$("chatLog"), msgs=state.chat;
  $("chatMode").textContent=sample?(sample.local?l.chatModeFree:l.chatModeAI):l.chatModeLocal;
  $("chatMode").className="chip"+(sample?" st0":"");
  log.innerHTML=msgs.length?msgs.map(function(m,i){
    return '<div class="msg '+(m.role==="user"?"user":"bot")+'">'+(m.role==="user"?'<p>'+esc(m.content).replace(/\n/g,"<br>")+'</p>':renderMd(m.content))+
      (m.role==="assistant"?'<div class="msgact"><button class="link" type="button" data-copy="'+i+'">'+esc(l.chatCopy)+'</button>'+(tts?'<button class="link" type="button" data-say="'+i+'">'+esc(l.listen)+'</button>':'')+'</div>':'')+'</div>';
  }).join(""):'<div class="chatempty">'+owlSvg()+'<p>'+esc(l.chatHello(state.profile&&state.profile.name))+'</p></div>';
  $("chatSug").innerHTML=l.chatSug.map(function(s){return '<button type="button" data-sug="'+esc(s)+'">'+esc(s)+'</button>'}).join("");
  log.scrollTop=log.scrollHeight;
}
function chatPush(role,content){state.chat.push({role:role,content:content,at:Date.now()}); if(state.chat.length>60) state.chat=state.chat.slice(-60); save()}
function chatSend(text){
  text=String(text||"").trim().slice(0,4000); if(!text||chatCtl) return;
  $("chatIn").value=""; chatPush("user",text); chatRender(); markActive();
  if(!sample){chatPush("assistant",localReply(text)); chatRender(); return}
  var local=!!sample.local, hist=state.chat.slice(local?-6:-20), sys=local?chatSystemLite($("chatFiles").checked):chatSystem($("chatFiles").checked);
  while(hist.length&&hist[0].role!=="user") hist.shift();
  var turns=hist.map(function(m,i){return {role:m.role,content:!local&&i===0?sys+"\n\n---\nStudent message:\n"+m.content:m.content}});
  var log=$("chatLog"), bubble=document.createElement("div"); bubble.className="msg bot"; bubble.innerHTML='<p class="soft">'+esc(L().tThinking)+'</p>'; log.appendChild(bubble); log.scrollTop=log.scrollHeight;
  chatCtl=new AbortController(); $("chatSend").disabled=true; $("chatStop").hidden=false;
  sample(turns,{system:local?sys:undefined,signal:chatCtl.signal,cache:false,onText:function(r){bubble.innerHTML=renderMd(r.text); log.scrollTop=log.scrollHeight}})
    .then(function(r){chatPush("assistant",r.text)})
    .catch(function(e){
      var kept=e&&e.text?e.text:"";
      if(e&&e.code==="not_granted"){tutorOff(); chatPush("assistant",localReply(text)); return}
      if(kept) chatPush("assistant",kept);
      if(!e||e.code!=="cancelled") chatPush("assistant","> "+errCopy(e));
    })
    .then(function(){chatCtl=null; $("chatSend").disabled=false; $("chatStop").hidden=true; chatRender()});
}
function localReply(q){
  var l=L(), n=normW(q).replace(/[؟?!.،,]/g," "), t=today(), tk=iso(t), has=function(re){return re.test(q.toLowerCase())};
  var subs=current?current.subs:[];
  if(has(/^\s*(مرحب|السلام|اهلا|أهلا|هلا|hi\b|hello|hey)/)) return l.lrHello+"\n\n"+l.lrCan.map(function(x){return "- "+x}).join("\n");
  if(has(/متوتر|قلق|خايف|خائف|ضغط|توتر|stress|anxious|nervous|scared/)) return l.lrStress;
  if(has(/اليوم|أذاكر|اذاكر|ادرس|أدرس|ابدأ|today|study now|what should i/)){
    var d=current&&current.days.filter(function(x){return x.key===tk})[0];
    if(!d) return l.lrNoPlan;
    var left=d.blocks.filter(function(b){return !state.done[tk+"|"+b.s.id]});
    return left.length?l.lrToday+"\n"+left.map(function(b){return "- **"+b.s.name+"**: "+l.ph[b.ph]+" ("+dur(b.u)+")"}).join("\n")+"\n\n"+l.lrTodayTip:l.allDone;
  }
  if(has(/امتحان|امتحاني|متى|exam|when/)){
    var up=subs.filter(function(s){return diffDays(t,s.d)>=0}).sort(function(a,b){return a.d-b.d});
    return up.length?l.lrExams+"\n"+up.map(function(s){return "- **"+s.name+"**: "+dayFmt(s.d)+" ("+dw(diffDays(t,s.d))+")"}).join("\n"):l.lrNoPlan;
  }
  if(has(/جاهز|جاهزية|مستواي|ready|readiness|progress/)){
    if(!subs.length) return l.lrNoPlan;
    var rs=subs.map(function(s){return {n:s.name,r:readiness(find(s.id)||s)}}).sort(function(a,b){return a.r-b.r});
    return l.lrReady+"\n"+rs.map(function(x){return "- **"+x.n+"**: "+x.r+"%"}).join("\n")+"\n\n"+l.lrWeakest(rs[0].n);
  }
  var hit=l.help.filter(function(h){return new RegExp(h.k,"i").test(q)})[0];
  if(hit) return hit.a;
  var notes=$("tNotes").value.trim();
  if(notes.length>200){
    var a=analyse(notes), qt={}; (q.match(/[\p{L}\p{N}]+/gu)||[]).forEach(function(w){var k=normW(w); if(k.length>=3&&!STOP[k]) qt[k]=1});
    var keys=Object.keys(qt);
    if(keys.length){
      var best=a.sents.map(function(s){var sc=0; keys.forEach(function(k){if(s.toks.indexOf(k)>=0) sc+=a.w[k]||1}); return {s:s,sc:sc}}).filter(function(x){return x.sc>0}).sort(function(x,y){return y.sc-x.sc}).slice(0,3);
      if(best.length) return l.lrFromNotes+"\n"+best.map(function(x){return "- "+x.s.text}).join("\n")+"\n\n"+l.lrNotesNote;
    }
  }
  return l.lrFallback+"\n\n"+l.lrCan.map(function(x){return "- "+x}).join("\n");
}
$("chatForm").addEventListener("submit",function(e){e.preventDefault(); chatSend($("chatIn").value)});
$("chatIn").addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault(); chatSend($("chatIn").value)}});
$("chatStop").onclick=function(){if(chatCtl) chatCtl.abort()};
$("chatClear").onclick=function(){state.chat=[]; save(); chatRender()};
document.addEventListener("click",function(e){
  var s=e.target.closest("[data-sug]"); if(s){chatSend(s.dataset.sug); return}
  var c=e.target.closest("[data-copy]");
  if(c){var m=state.chat[+c.dataset.copy]; if(m&&navigator.clipboard) navigator.clipboard.writeText(m.content).then(function(){toast(L().copied2)},function(){}); return}
  var y=e.target.closest("[data-say]");
  if(y&&tts){var mm=state.chat[+y.dataset.say]; if(mm) tts.speak([{text:mm.content.replace(/[#*`>]/g,"").slice(0,1800)}],{language:state.lang==="en"?"en":"ar"}).catch(function(){})}
});
onRoute.chat=chatRender;
/* ================= Exam timetable import + shareable progress card ================= */
function toLatinDigits(s){return String(s).replace(/[٠-٩]/g,function(c){return String(c.charCodeAt(0)-0x660)}).replace(/[۰-۹]/g,function(c){return String(c.charCodeAt(0)-0x6F0)})}
function parseTimetable(text){
  var t=today(), out=[], seen={};
  toLatinDigits(text).split(/\n+/).forEach(function(line){
    var raw=line.trim(); if(raw.length<4) return;
    var d=null, m;
    if((m=raw.match(/(20\d\d)[-\/.](\d{1,2})[-\/.](\d{1,2})/))) d=new Date(+m[1],+m[2]-1,+m[3]);
    else if((m=raw.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](20\d\d)/))) d=new Date(+m[3],+m[2]-1,+m[1]);
    else if((m=raw.match(/(?:^|\D)(\d{1,2})[\/.](\d{1,2})(?!\d)/))){d=new Date(t.getFullYear(),+m[2]-1,+m[1]); if(diffDays(t,d)<0) d=new Date(t.getFullYear()+1,+m[2]-1,+m[1])}
    if(!d||isNaN(d)) return;
    var name=raw.replace(m[0],"").replace(/\b\d{1,2}:\d{2}\s*(am|pm|ص|م)?/ig,"").replace(/(السبت|الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|saturday|sunday|monday|tuesday|wednesday|thursday|friday|sat|sun|mon|tue|wed|thu|fri)/ig,"")
      .replace(/(امتحان|اختبار|نهائي|final|exam|midterm|موعد|التاريخ|date|الساعة|time)\s*[:：]?/ig,"").replace(/[|،,:\-–—()\[\]]+/g," ").replace(/\s+/g," ").trim();
    if(name.length<2||name.length>60) return;
    var k=normW(name); if(seen[k]) return; seen[k]=1;
    out.push({name:name,date:iso(d)});
  });
  return out;
}
var impRows=[], impCtl=null;
function renderImport(){
  var l=L(), box=$("impOut");
  if(!impRows.length){box.innerHTML=""; return}
  box.innerHTML='<ul class="cardpick">'+impRows.map(function(r,i){
    var bad=diffDays(today(),parse(r.date))<1;
    return '<li><label><input type="checkbox" data-imp="'+i+'"'+(bad?"":" checked")+'><span style="flex:1;display:grid;grid-template-columns:minmax(0,1fr) 150px;gap:8px;align-items:center"><input type="text" data-impn="'+i+'" value="'+esc(r.name)+'" aria-label="'+esc(l.name)+'"><input type="date" data-impd="'+i+'" value="'+esc(r.date)+'" aria-label="'+esc(l.date)+'"></span></label></li>';
  }).join("")+'</ul><button class="btn primary sm" type="button" id="impAdd" style="margin-top:10px">'+esc(l.impAdd)+'</button>';
}
$("impToggle").onclick=function(){var p=$("impPanel"); p.hidden=!p.hidden; if(!p.hidden) $("impText").focus()};
$("ttFile").addEventListener("change",async function(){
  var f=this.files&&this.files[0]; this.value=""; if(!f) return;
  if(f.size>25*1024*1024){toast(L().fileBig(f.name)); return}
  try{var txt=await readFile(f); $("impText").value=($("impText").value?$("impText").value+"\n":"")+txt.slice(0,20000)}catch(e){toast(L().readFail(f.name))}
});
$("impGo").onclick=function(){
  var text=$("impText").value.trim(), l=L(), btn=this; if(text.length<6){toast(l.impEmpty); return}
  // the exact parser first when the AI is the small on-device model (or absent): instant and never invents dates
  if(!sample||sample.local){impRows=parseTimetable(text); if(impRows.length||!sample){renderImport(); if(!impRows.length) toast(l.impNone); return}}
  impCtl=new AbortController(); btn.disabled=true; $("impOut").innerHTML='<p class="soft small">'+esc(l.thinking)+'</p>';
  var prompt="Extract every exam from this exam timetable. Today is "+iso(today())+"; if a date has no year, use the nearest future date. Keep course names exactly as written (no codes unless they are the only name).\nTimetable:\n\"\"\"\n"+text.slice(0,15000)+"\n\"\"\"\nReturn JSON only: {\"exams\":[{\"name\":\"course\",\"date\":\"YYYY-MM-DD\"}]}";
  sample.json(prompt,{signal:impCtl.signal,cache:false})
    .then(function(d){impRows=(d&&Array.isArray(d.exams)?d.exams:[]).filter(function(x){return x&&x.name&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)}).slice(0,15).map(function(x){return {name:String(x.name).slice(0,60),date:x.date}}); if(!impRows.length) impRows=parseTimetable(text); renderImport(); if(!impRows.length) toast(l.impNone)})
    .catch(function(e){if(e&&e.code==="not_granted") tutorOff(); impRows=parseTimetable(text); renderImport(); if(!impRows.length) toast(errCopy(e))})
    .then(function(){btn.disabled=false; impCtl=null});
};
$("impOut").addEventListener("input",function(e){var t=e.target; if(t.dataset.impn) impRows[+t.dataset.impn].name=t.value.slice(0,60); if(t.dataset.impd) impRows[+t.dataset.impd].date=t.value});
$("impOut").addEventListener("click",function(e){
  if(e.target.id!=="impAdd") return; var l=L(), n=0;
  state.subjects=state.subjects.filter(function(s){return s.name.trim()||s.date});
  qa("[data-imp]:checked").forEach(function(cb){
    var r=impRows[+cb.dataset.imp]; if(!r.name.trim()||!r.date) return;
    var ex=state.subjects.filter(function(s){return norm2(s.name)===norm2(r.name)})[0];
    if(ex) ex.date=r.date; else addSubject({name:r.name.trim(),date:r.date,diff:1,ready:0,ch:6});
    n++;
  });
  if(!state.subjects.length){addSubject(); addSubject()}
  save(); renderForm(); impRows=[]; renderImport(); $("impPanel").hidden=true; toast(l.impDone(n));
  $("buildBtn").scrollIntoView({behavior:"smooth",block:"center"});
});

/* ---------- shareable progress card (1080 x 1350) ---------- */
function cardStats(){
  var t=today(), wk=0, ss=0;
  for(var i=0;i<7;i++){var g=state.log[iso(addDays(t,-i))]||{}; wk+=g.m||0; ss+=g.s||0}
  var subs=state.subjects.filter(function(s){return s.name.trim()}).map(function(s){return {n:s.name.trim(),r:readiness(s)}}).sort(function(a,b){return b.r-a.r}).slice(0,4);
  return {wk:wk,ss:ss,streak:streakN(),lvl:lvlOf(state.xp).n,subs:subs};
}
function drawCard(){
  var l=L(), ar=state.lang!=="en", W=1080, H=1350, cv=document.createElement("canvas"); cv.width=W; cv.height=H;
  var c=cv.getContext("2d"), st=cardStats(), name=(state.profile&&state.profile.name)||"";
  var DISP=ar?'"Lalezar","Readex Pro",sans-serif':'"Readex Pro",sans-serif', BODY='"Readex Pro",Tahoma,sans-serif', MONO='"IBM Plex Mono",monospace';
  c.direction=ar?"rtl":"ltr"; c.textAlign=ar?"right":"left";
  var X=ar?W-90:90, g=c.createLinearGradient(0,0,W,H); g.addColorStop(0,"#16264A"); g.addColorStop(1,"#0A1124"); c.fillStyle=g; c.fillRect(0,0,W,H);
  [["#FFE14D",.16,880,180,360],["#7FE3B2",.12,160,1180,420],["#93CCFF",.12,120,240,300]].forEach(function(b){var rg=c.createRadialGradient(b[2],b[3],0,b[2],b[3],b[4]); rg.addColorStop(0,b[0]+"55"); rg.addColorStop(1,b[0]+"00"); c.fillStyle=rg; c.fillRect(0,0,W,H)});
  c.strokeStyle="rgba(255,255,255,.04)"; c.lineWidth=2; for(var y=120;y<H;y+=48){c.beginPath(); c.moveTo(0,y); c.lineTo(W,y); c.stroke()}
  var mx=ar?90:W-90-120; c.save(); c.translate(mx,90); c.fillStyle="#1E3160"; roundRect(c,0,0,120,120,32); c.fill(); c.strokeStyle="#FFE14D"; c.lineWidth=13; c.lineCap="round"; c.beginPath(); c.moveTo(26,86); c.quadraticCurveTo(60,76,96,84); c.stroke();
  c.strokeStyle="#fff"; c.lineWidth=12; c.lineJoin="round"; c.beginPath(); c.moveTo(36,30); c.lineTo(60,58); c.lineTo(84,30); c.moveTo(60,58); c.lineTo(60,90); c.stroke(); c.restore();
  c.fillStyle="#fff"; c.font="64px "+DISP; c.fillText(l.brand,X,150); c.fillStyle="rgba(255,255,255,.6)"; c.font="30px "+BODY; c.fillText(l.tagline,X,198);
  c.fillStyle="#fff"; c.font="54px "+DISP; c.fillText(l.cardTitle(name),X,330);
  var tiles=[[st.wk,l.cardMin],[st.ss,l.cardSess],[st.streak,l.cardStreak],[st.lvl,l.cardLvl]], tw=(W-180-36)/2;
  tiles.forEach(function(tl,i){
    var col=i%2, row=Math.floor(i/2), x=ar?W-90-tw-col*(tw+36):90+col*(tw+36), y=390+row*200;
    c.fillStyle="rgba(255,255,255,.07)"; roundRect(c,x,y,tw,170,28); c.fill();
    c.fillStyle=["#FFE14D","#7FE3B2","#FF9DBB","#93CCFF"][i]; c.font="600 76px "+MONO; c.textAlign=ar?"right":"left"; c.fillText(String(tl[0]),ar?x+tw-34:x+34,y+92);
    c.fillStyle="rgba(255,255,255,.75)"; c.font="30px "+BODY; c.fillText(tl[1],ar?x+tw-34:x+34,y+140);
  });
  var y0=820; c.fillStyle="#fff"; c.font="40px "+DISP; c.fillText(l.readyH,X,y0);
  st.subs.forEach(function(s,i){
    var y=y0+60+i*74, bw=W-180, col=["#FFE14D","#FF9DBB","#7FE3B2","#93CCFF"][i];
    c.fillStyle="rgba(255,255,255,.85)"; c.font="30px "+BODY; c.fillText(s.n.slice(0,26),X,y);
    c.fillStyle="rgba(255,255,255,.12)"; roundRect(c,90,y+14,bw,18,9); c.fill();
    c.fillStyle=col; var fw=Math.max(18,bw*s.r/100); roundRect(c,ar?90+bw-fw:90,y+14,fw,18,9); c.fill();
    c.textAlign=ar?"left":"right"; c.font="600 28px "+MONO; c.fillText(s.r+"%",ar?90:W-90,y); c.textAlign=ar?"right":"left";
  });
  if(!st.subs.length){c.fillStyle="rgba(255,255,255,.6)"; c.font="30px "+BODY; c.fillText(l.noPlan.slice(0,48),X,y0+70)}
  c.fillStyle="rgba(255,255,255,.55)"; c.font="28px "+BODY; c.fillText(l.quotes[(today().getDate())%l.quotes.length].slice(0,60),X,H-125);
  c.fillStyle="#FFE14D"; c.font="600 30px "+MONO; c.textAlign="center"; c.direction="ltr"; c.fillText("younis-ajaj.github.io/Younis-Ajaj",W/2,H-58);
  return cv;
}
function roundRect(c,x,y,w,h,r){c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath()}
$("shareBtn").onclick=function(){
  var l=L(), cv=drawCard(), prev=$("sharePrev");
  prev.hidden=false; prev.innerHTML=""; var img=new Image(); img.alt=l.cardAlt; img.src=cv.toDataURL("image/png"); prev.appendChild(img);
  cv.toBlob(function(blob){
    if(!blob) return;
    var file=null; try{file=new File([blob],"younis-progress.png",{type:"image/png"})}catch(e){}
    if(file&&navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file],title:l.brand,text:l.cardShareText}).catch(function(){})}
    else saveFile("younis-progress.png",blob).catch(function(){});
  },"image/png");
  markActive(); save();
};
/* ================= REVIEW: SPACED REPETITION + MISTAKES ================= */
var BOX=[0,1,3,7,14], cQueue=[], cCur=null, cTotal=0;
function dueCards(){var t=iso(today()); return state.cards.filter(function(c){return !c.due||c.due<=t})}
function subOptions(withAll){
  var l=L(), opts=state.subjects.filter(function(s){return s.name.trim()}).map(function(s){return '<option value="'+s.id+'">'+esc(s.name)+'</option>'}).join("");
  return (withAll?'<option value="all">'+esc(l.cAll)+'</option>':'<option value="">'+esc(l.cNone)+'</option>')+opts;
}
function renderCards(){
  var l=L(), due=dueCards(), f=$("cFilter").value||"all";
  $("cFilter").innerHTML=subOptions(true); $("cFilter").value=f; if($("cFilter").value!==f) $("cFilter").value="all";
  var cs=$("cSub").value; $("cSub").innerHTML=subOptions(false); $("cSub").value=cs||"";
  var fd=due.filter(function(c){return $("cFilter").value==="all"||String(c.sub)===$("cFilter").value});
  $("cInfo").textContent=l.cInfo(state.cards.length,due.length); $("cStart").disabled=!fd.length;
  var counts=[0,0,0,0,0]; state.cards.forEach(function(c){counts[clamp(c.box||0,0,4)]++});
  $("cBoxes").innerHTML=counts.map(function(n,i){return '<span><b>'+n+'</b>'+esc(l.boxes[i])+'</span>'}).join("");
  renderMistakes();
}
$("cFilter").addEventListener("change",renderCards);
function subName(id){var s=find(id); return s?s.name:""}
function nextCard(){
  if(!cQueue.length){cCur=null; $("cReview").hidden=true; $("cIdle").hidden=false; renderCards(); renderNav(); toast(L().cDone); if(cTotal>=5) celebrate(); return}
  cCur=cQueue.shift(); $("cFlash").classList.remove("flip");
  $("cFront").textContent=cCur.q; $("cBack").textContent=cCur.a; $("cTagF").textContent=$("cTagB").textContent=subName(cCur.sub);
  $("cBtns").hidden=true; $("cReview").hidden=false; $("cIdle").hidden=true; $("cLeft").textContent=L().cLeft(cQueue.length+1);
}
function rateCard(q){
  if(!cCur) return;
  cCur.box=q===2?Math.min(4,(cCur.box||0)+1):q===1?Math.max(1,cCur.box||0):0;
  cCur.due=iso(addDays(today(),BOX[cCur.box]));
  if(q===0) cQueue.push(cCur);
  markActive(); dayLog().c++; addXP(2); save(); nextCard();
}
$("cAdd").onclick=function(){
  var q=$("cQ").value.trim(), a=$("cA").value.trim(); if(!q||!a) return;
  state.cards.push({id:Date.now(),q:q.slice(0,300),a:a.slice(0,600),box:0,due:"",sub:$("cSub").value?+$("cSub").value:""});
  if(state.cards.length>500) state.cards.shift();
  state.cnt.cardsMade++; addXP(2);
  $("cQ").value=""; $("cA").value=""; save(); renderCards(); renderNav(); toast(L().cAdded); $("cQ").focus();
};
$("cA").addEventListener("keydown",function(e){if(e.key==="Enter") $("cAdd").click()});
$("cStart").onclick=function(){var f=$("cFilter").value; cQueue=dueCards().filter(function(c){return f==="all"||String(c.sub)===f}).slice(0,40); cTotal=cQueue.length; nextCard()};
$("cEnd").onclick=function(){cQueue=[]; cTotal=0; nextCard()};
$("cFlash").onclick=function(){if(!cCur) return; this.classList.toggle("flip"); $("cBtns").hidden=false};
$("cFlash").setAttribute("tabindex","0");
$("cFlash").addEventListener("keydown",function(e){if(e.key===" "||e.key==="Enter"){e.preventDefault(); this.click()}});
$("cYes").onclick=function(){rateCard(2)};
$("cHard").onclick=function(){rateCard(1)};
$("cNo").onclick=function(){rateCard(0)};
$("cDel").onclick=function(){
  if(!cCur) return; var id=cCur.id;
  state.cards=state.cards.filter(function(c){return c.id!==id}); cQueue=cQueue.filter(function(c){return c.id!==id});
  save(); nextCard();
};
function renderMistakes(){
  var l=L(), m=state.mistakes;
  $("mistCount").textContent=m.length;
  $("mlist").innerHTML=m.length?m.slice(0,30).map(function(x){
    return '<li><div class="q1">'+esc(x.q)+'</div>'+(x.course?'<span class="chip" style="margin-top:4px">'+esc(x.course)+'</span>':'')+
      '<p class="a1">'+esc(l.mistYou)+': <s>'+esc(x.you)+'</s></p><p class="a1">'+esc(l.mistRight)+': <mark>'+esc(x.right)+'</mark></p>'+(x.why?'<p class="a1 soft">'+esc(x.why)+'</p>':'')+
      '<div class="actions" style="margin-top:8px"><button class="btn sm ghost ai-only" type="button" data-mx="'+x.id+'">'+esc(l.mistExplain)+'</button><button class="btn sm" type="button" data-mc="'+x.id+'">'+esc(l.mistCard)+'</button><button class="link" type="button" data-md="'+x.id+'">'+esc(l.mistDel)+'</button></div><p class="out" data-mxo="'+x.id+'" hidden></p></li>';
  }).join(""):'<li class="empty" style="border:0;background:none">'+esc(l.mistNone)+'</li>';
}
$("mlist").addEventListener("click",function(e){
  var c=e.target.closest("[data-mc]"), d=e.target.closest("[data-md]"), id=+(c||d||{dataset:{}}).dataset[c?"mc":"md"];
  if(!c&&!d) return;
  var x=state.mistakes.filter(function(m){return m.id===id})[0]; if(!x) return;
  if(c){var s=state.subjects.filter(function(z){return norm2(z.name)===norm2(x.course)})[0]; state.cards.push({id:Date.now(),q:x.q.slice(0,300),a:(x.right+(x.why?" — "+x.why:"")).slice(0,600),box:0,due:"",sub:s?s.id:""}); state.cnt.cardsMade++; toast(L().cAdded)}
  state.mistakes=state.mistakes.filter(function(m){return m.id!==id}); state.cnt.mistRev++; addXP(3); save(); renderCards(); renderNav();
});
onRoute.review=renderCards;

/* ================= INSIGHTS ================= */
function renderStats(){
  var l=L(), lv=lvlOf(state.xp), t=today(), tk=iso(t);
  var qavg=state.scores.length?Math.round(state.scores.slice(0,20).reduce(function(a,x){return a+x.right/x.total},0)/Math.min(20,state.scores.length)*100)+"%":"—";
  $("sKpis").innerHTML=[[lv.n+" · "+lvlName(lv.n),l.sLevel],[state.xp,l.sXp],[dw(Math.max(state.bestStreak,streakN())),l.sBest],[qavg,l.sQuiz]].map(function(k){return '<div class="kpi"><b style="font-size:1.25rem">'+esc(k[0])+'</b><small>'+esc(k[1])+'</small></div>'}).join("");
  var start=addDays(t,-(7*15+t.getDay())), cells=[];
  for(var d=start;d<=t;d=addDays(d,1)){
    var g=state.log[iso(d)]||{}, sc=(g.m||0)+(g.s||0)*15+(g.c||0)+(g.q||0)*10;
    var lvl=sc<=0?0:sc<20?1:sc<45?2:sc<90?3:4;
    cells.push('<i data-l="'+lvl+'"'+(iso(d)===tk?' class="t"':'')+' title="'+esc(dayFmt(d,true))+' · '+(g.m||0)+' min"></i>');
  }
  $("heat").innerHTML=cells.join("");
  var bars=[], mx=1;
  for(var i=13;i>=0;i--){var dd=addDays(t,-i), m=(state.log[iso(dd)]||{}).m||0; bars.push([dd,m]); if(m>mx) mx=m}
  $("bars14").innerHTML=bars.map(function(b){return '<div title="'+esc(dayFmt(b[0],true))+'"><small>'+(b[1]||"")+'</small><i'+(iso(b[0])===tk?' class="t"':'')+' style="height:'+(b[1]/mx*110)+'px"></i><small>'+b[0].getDate()+'</small></div>'}).join("");
  var by=Object.keys(state.focusBy).map(function(k){return [k,state.focusBy[k]]}).sort(function(a,b){return b[1]-a[1]}), tot=by.reduce(function(a,x){return a+x[1]},0);
  if(!tot){$("donut").innerHTML='<p class="soft small">'+esc(l.noData)+'</p>'}
  else{
    var r=52, c=2*Math.PI*r, off=0, segs=by.slice(0,6).map(function(x,i){var len=x[1]/tot*c, s='<circle cx="75" cy="75" r="'+r+'" fill="none" stroke="var('+HL[i%6]+')" stroke-width="22" stroke-dasharray="'+len.toFixed(1)+' '+(c-len).toFixed(1)+'" stroke-dashoffset="'+(-off).toFixed(1)+'" transform="rotate(-90 75 75)"/>'; off+=len; return s});
    $("donut").innerHTML='<svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="'+r+'" fill="none" stroke="var(--rule)" stroke-width="22"/>'+segs.join("")+'<text x="75" y="72" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="20" fill="var(--ink)">'+tot+'</text><text x="75" y="92" text-anchor="middle" font-size="11" fill="var(--ink-soft)">min</text></svg><ul>'+
      by.slice(0,6).map(function(x,i){return '<li><i style="background:var('+HL[i%6]+')"></i>'+esc(x[0])+'<span>'+Math.round(x[1]/tot*100)+'%</span></li>'}).join("")+'</ul>';
  }
  var tests=badgeTests();
  $("badges").innerHTML=l.badges.map(function(b,i){var on=!!state.badges[i]||tests[i]; return '<div class="bdg'+(on?" on":"")+'"><span class="md">'+(on?"★":"☆")+'</span><div><b>'+esc(b[0])+'</b><small>'+esc(b[1])+'</small></div></div>'}).join("");
}
onRoute.stats=function(){renderStats(); renderGrad(); renderProfile()};
onRoute.welcome=function(){renderLanding()};
$("expBtn").onclick=function(){saveFile("exam-plan-backup-"+iso(today())+".json",JSON.stringify(state,null,1)).catch(function(){})};
$("impFile").addEventListener("change",function(){
  var f=this.files&&this.files[0]; this.value=""; if(!f) return;
  if(f.size>5*1024*1024){toast(L().impBad); return}
  f.text().then(function(txt){
    var s=JSON.parse(txt); if(!s||!Array.isArray(s.subjects)) throw 0;
    booting=true; state=Object.assign({lang:state.lang},s); normalize(); booting=false; state.updated=Date.now(); save();
    current=null; if(state.built) build(false); renderAll(); toast(L().impOk);
  }).catch(function(){toast(L().impBad)});
});
$("wipeBtn").onclick=function(){$("wipeAsk").hidden=false};
$("wipeNo").onclick=function(){$("wipeAsk").hidden=true};
$("wipeYes").onclick=function(){
  var lang=state.lang, theme=state.theme;
  state={lang:lang,theme:theme,subjects:[],hours:4,off:-1,done:{},start:null,built:false,updated:Date.now(),scores:[],tutor:{major:"",course:"",topic:""}};
  normalize(); addSubject(); addSubject(); current=null; save(); $("wipeAsk").hidden=true;
  if(IS_WEB){clearKey(); sample=null; if(!useLocalAI()) tutorOff(); renderAiKey()} $("result").hidden=true; renderAll(); toast(L().wiped);
};

/* ================= GRADES ================= */
var LETTERS=[["A",4],["A-",3.7],["B+",3.3],["B",3],["B-",2.7],["C+",2.3],["C",2],["C-",1.7],["D+",1.3],["D",1],["F",0]];
function renderGradeSys(){
  var s=uniSys(), l=L(), box=$("gSys"); if(!box) return;
  if(!s){box.innerHTML=""; return}
  var g=state.grade.parts||{};
  box.innerHTML='<p class="soft small" style="margin:6px 0 0">'+esc(l.gSysLede(sysName(s)))+'</p><div class="row" style="margin-top:8px">'+
    s.assess.filter(function(a){return a.k!=="final"}).map(function(a){return '<div class="field"><label for="gp_'+a.k+'">'+esc(l.assessK[a.k])+' / '+a.w+'</label><input type="number" id="gp_'+a.k+'" data-gp="'+a.k+'" min="0" max="'+a.w+'" step="0.5" inputmode="decimal" value="'+esc(g[a.k]==null?"":g[a.k])+'"></div>'}).join("")+'</div>';
}
function renderGrade(){
  var l=L(), g=state.grade, out=$("gOut"), s=uniSys();
  renderGradeSys();
  if(s){
    var parts=g.parts||{}, sum=0, any=false;
    s.assess.forEach(function(a){if(a.k!=="final"&&parts[a.k]!==""&&parts[a.k]!=null){sum+=Math.min(a.w,Math.max(0,+parts[a.k]||0)); any=true}});
    if(any){g.now=String(Math.round(sum*10)/10)}
    var fin=s.assess.filter(function(a){return a.k==="final"})[0]; if(fin&&!g.finSet) g.fin=String(fin.w);   // the university's final-exam weight, until the student types their own
  }
  if($("gNow").value!==String(g.now)) $("gNow").value=g.now;
  if($("gFinal").value!==String(g.fin)) $("gFinal").value=g.fin;
  var now=parseFloat(g.now), fin=parseFloat(g.fin);
  if(isNaN(now)||isNaN(fin)||fin<=0||now<0){out.innerHTML=""; return}
  var passPct=s?(s.kind==='numeric'?(s.higher===false?null:Math.round(s.pass/s.max*100)):s.passCourse):null, targets=[50,60,70,80,90];
  if(passPct&&targets.indexOf(passPct)<0) targets.push(passPct); targets.sort(function(a,b){return a-b});
  out.innerHTML=targets.map(function(t){
    var nd=Math.round((t-now)*10)/10, st=nd<=0?0:nd>fin?2:1;
    var txt=nd<=0?l.gHave:nd>fin?l.gNo:l.gNeed(nd,fin,Math.round(nd/fin*100));
    return '<li><strong>'+(passPct&&t===passPct?l.gPass(t):l.gFor(t))+'</strong><span class="chip st'+st+'">'+txt+'</span></li>';
  }).join("");
}
["gNow","gFinal"].forEach(function(id){$(id).addEventListener("input",function(){state.grade.now=$("gNow").value; state.grade.fin=$("gFinal").value; if(id==="gNow") state.grade.parts={}; else state.grade.finSet=true; save(); renderGrade()})});
$("gSys").addEventListener("input",function(e){var k=e.target.dataset.gp; if(!k) return; state.grade.parts=state.grade.parts||{}; state.grade.parts[k]=e.target.value; save(); renderGrade(); var el=$("gp_"+k); if(el){el.focus(); var v=el.value; el.value=""; el.value=v}});
function renderGpa(full){
  var l=L(), G=state.gpa, S=uniSys(), num=!!S&&S.kind==="numeric", scale=S&&!num?S.grades:LETTERS.map(function(x){return [x[0],x[0],x[1]]});
  var top=num?S.max:Math.max.apply(null,scale.map(function(x){return x[2]}));
  $("gpaSys").textContent=S?l.gpaSysNote(sysName(S)):"";
  if(!G.rows.length){state.subjects.filter(function(s){return s.name.trim()}).forEach(function(s){G.rows.push({name:s.name,cr:3,g:"B"})}); if(!G.rows.length) G.rows.push({name:"",cr:3,g:"B"})}
  if(full!==false) $("gpaRows").innerHTML=G.rows.map(function(r,i){
    var grade=num?'<input type="number" step="0.1" min="'+(S.min||0)+'" max="'+S.max+'" data-gi="'+i+'" data-gf="m" value="'+esc(r.m==null?"":r.m)+'" aria-label="'+esc(l.aGrade)+'" placeholder="/'+S.max+'">':
      '<select data-gi="'+i+'" data-gf="g" aria-label="'+esc(l.aGrade)+'">'+scale.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===r.g?" selected":"")+'>'+(state.lang!=="en"&&x[1]!==x[0]?x[1]+' ('+x[0]+')':x[0])+' · '+x[2].toFixed(2)+'</option>'}).join("")+'</select>';
    return '<div class="gpa-row"><input type="text" data-gi="'+i+'" data-gf="name" value="'+esc(r.name)+'" placeholder="'+esc(l.gpaName)+'" aria-label="'+esc(l.gpaName)+'"><input type="number" min="0" max="12" data-gi="'+i+'" data-gf="cr" value="'+esc(r.cr)+'" aria-label="'+esc(l.gpaCr)+'">'+grade+'<button class="x" type="button" data-gx="'+i+'" aria-label="×">×</button></div>';
  }).join("");
  if(full!==false){$("gpaPrev").value=G.prev; $("gpaPrevH").value=G.prevH; $("gpaTarget").value=G.target; $("gpaPrev").max=top; $("gpaTarget").max=top}
  var pts=0, hrs=0; G.rows.forEach(function(r){
    var c=+r.cr||0, p;
    if(num){if(r.m===""||r.m==null||isNaN(+r.m)) return; p=+r.m}
    else p=(scale.filter(function(x){return x[0]===r.g})[0]||[0,0,0])[2];
    pts+=c*p; hrs+=c;
  });
  var sem=hrs?pts/hrs:0; $("gpaOut").textContent=sem.toFixed(2);
  var pv=parseFloat(G.prev), ph=parseFloat(G.prevH), tg=parseFloat(G.target), hint=S?(hrs?standingTxt(sem,S):""):l.gpaScale;
  if(!isNaN(pv)&&ph>0&&hrs){
    var cum=(pv*ph+pts)/(ph+hrs); $("gpaCumOut").textContent=cum.toFixed(2);
    var better=!num||S.higher!==false;
    if(!isNaN(tg)){var needSem=(tg*(ph+hrs)-pv*ph)/hrs, imp=better?needSem>top:needSem<(S.min||0), have=better?needSem<=sem:needSem>=sem; hint=(imp?l.gpaNo:have?l.gpaHave:l.gpaNeed(needSem.toFixed(2)))+" "+(S?standingTxt(cum,S):l.gpaScale)}
    else if(S) hint=standingTxt(cum,S);
  }else $("gpaCumOut").textContent="—";
  $("gpaHint").textContent=hint;
}
$("gpaRows").addEventListener("input",function(e){var t=e.target; if(!t.dataset.gf) return; state.gpa.rows[+t.dataset.gi][t.dataset.gf]=t.value; save(); renderGpa(false)});
$("gpaRows").addEventListener("click",function(e){var b=e.target.closest("[data-gx]"); if(!b) return; state.gpa.rows.splice(+b.dataset.gx,1); if(!state.gpa.rows.length) state.gpa.rows.push({name:"",cr:3,g:"B"}); save(); renderGpa()});
$("gpaAdd").onclick=function(){state.gpa.rows.push({name:"",cr:3,g:"B"}); save(); renderGpa()};
[["gpaPrev","prev"],["gpaPrevH","prevH"],["gpaTarget","target"]].forEach(function(p){$(p[0]).addEventListener("input",function(){state.gpa[p[1]]=this.value; save(); renderGpa(false)})});
onRoute.grades=function(){renderGrade(); renderGpa()};

/* ================= BOOT ================= */
function renderAll(){
  applyLang(); applyTheme(); renderForm(); renderTools(); fillTutor(); renderCards(); renderLevel(); renderNav();
  if(state.built&&current) renderResult(false);
  if(quizData&&!quizData.graded) renderQuiz();
  if(!sample&&sampleChecked) tutorOff();
  renderAiKey(); $("repNoAI").hidden=!IS_WEB;
  if(onRoute[route]) onRoute[route]();
}
$("langBtn").onclick=function(){state.lang=state.lang==="en"?"ar":"en"; save(); renderAll(); if(!$("onb").hidden&&O) renderOnb()};
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",applyTheme);

document.body.classList.add("noai");
var had=load();
if(!state.subjects.length){addSubject(); addSubject()}
fSet("focus");
if(state.built||state.demo) build(false);
renderAll(); go();
booting=false;
checkBadges();

if(window.claude&&typeof window.claude.use==="function"){
  window.claude.use("sample").then(function(fn){
    if(fn){enableAI(fn)}
    else tutorOff();
  }).catch(tutorOff);
  window.claude.use("tts").then(function(t){if(t) setupTts(t)}).catch(function(){});
  window.claude.use("dictation").then(function(d){if(d){dict=d; wireDictation()}}).catch(function(){});
  window.claude.use("downloads").then(function(d){downloads=d; if(!d){$("calBtn").hidden=true; $("expBtn").hidden=true}}).catch(function(){$("calBtn").hidden=true; $("expBtn").hidden=true});
  Promise.all([window.claude.use("db"),window.claude.use("user")]).then(function(r){
    var db=r[0], user=r[1]; if(!db||!user) return;
    return user.id().then(function(id){
      if(!id) return;
      var doc=db.collection("data/users/"+id).doc("state");
      return doc.get().then(function(snap){
        var d=snap.exists?snap.data():null; dbDoc=doc;
        if(d&&typeof d.json==="string"&&(d.updated||0)>(state.updated||0)){
          booting=true;
          try{state=Object.assign(state,JSON.parse(d.json))}catch(e){}
          normalize(); saveLocal(); current=null;
          if(state.built) build(false); else $("result").hidden=true;
          renderAll(); booting=false; setSync("syncCloud");
        }else{dbDirty=true; push()}
      });
    });
  }).catch(function(){});
}else if(IS_WEB){
  if(!useLocalAI()) tutorOff();   // free on-device AI for everyone; a saved Claude key switches to Claude
  if(state.uni&&state.uni.dom) loadIndexes().then(function(){renderExamTypes(); if(route==="grades"||route==="stats"||route==="tutor") onRoute[route]&&onRoute[route]()}).catch(function(){});
  var wt=webTts(); if(wt) setupTts(wt); var wd=webDict(); if(wd){dict=wd; wireDictation()}
  renderAiKey(); var savedKey=getKey(); if(savedKey) activateKey(savedKey,false,true);
  if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function(){});
}else{tutorOff(); $("calBtn").hidden=true; $("expBtn").hidden=true}
})();
