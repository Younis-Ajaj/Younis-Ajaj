<script>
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
var AI_WORKER="js/ai-worker.js";   // the build adds ?v=<hash>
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
</script>
