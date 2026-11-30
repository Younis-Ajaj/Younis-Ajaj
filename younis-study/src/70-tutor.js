<script>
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
</script>
