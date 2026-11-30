const CACHE="younis-d24d07f069";
const AI_CACHE="younis-ai-17e479076e";   // the AI worker and ONNX Runtime: kept across deploys until the worker changes
const ASSETS=["./", "./index.html", "./js/i18n.js?v=8d20813c3c", "./js/web.js?v=1617d98249", "./js/app.js?v=f465129516", "./manifest.webmanifest", "./fonts/fonts.css", "./icons/icon-192.png", "./icons/icon-512.png", "./data/unis/index.json", "./data/catalog/index.json"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting()});
// delete only our own old caches: "transformers-cache" (the downloaded model) must survive every update
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("younis-")&&k!==CACHE&&k!==AI_CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// cross-origin isolation (COOP + COEP) lets the on-device model use several CPU threads; every resource here is
// same-origin or fetched with CORS, so nothing else changes
function isolate(res){
  if(!res||res.type!=="basic"||res.status!==200) return res;
  const h=new Headers(res.headers);
  h.set("Cross-Origin-Opener-Policy","same-origin");h.set("Cross-Origin-Embedder-Policy","require-corp");h.set("Cross-Origin-Resource-Policy","same-origin");
  return new Response(res.body,{status:res.status,statusText:res.statusText,headers:h});
}
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==self.location.origin) return;
  const nav=e.request.mode==="navigate";
  if(u.pathname.includes("/vendor/ort/")||u.pathname.includes("/js/ai-worker.js")){
    e.respondWith(caches.open(AI_CACHE).then(c=>c.match(e.request).then(hit=>hit||fetch(e.request).then(res=>{if(res.ok&&res.type==="basic") c.put(e.request,res.clone());return res}))).then(isolate));
    return;
  }
  // always ask the server first ("no-cache" = revalidate): unchanged files cost a tiny 304, changed files arrive at once
  const fresh=nav?new Request(e.request.url,{cache:"no-cache",credentials:"same-origin"}):new Request(e.request,{cache:"no-cache"});
  e.respondWith(fetch(fresh).then(res=>{
    if(res.ok&&res.type==="basic"){const cp=res.clone();caches.open(CACHE).then(c=>c.put(e.request,cp))}
    return isolate(res);
  }).catch(()=>caches.match(e.request).then(hit=>hit?isolate(hit):nav?caches.match("./index.html").then(isolate):Response.error())));
});
