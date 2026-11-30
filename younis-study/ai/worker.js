/* Free AI on the student's own device.
   Runs an open model from Hugging Face (Qwen3.5-0.8B, Apache-2.0) with Transformers.js inside a Web Worker:
   no API key, no server, no cost to anyone. The model is downloaded once from Hugging Face, kept in the
   browser's cache, and then works offline. Built into ../docs/js/ai-worker.js by tools/build_ai.mjs. */
import { env, AutoProcessor, Qwen3_5ForConditionalGeneration, TextStreamer, RawImage, InterruptableStoppingCriteria } from "@huggingface/transformers";

env.allowLocalModels = false;
env.useBrowserCache = true;
// Hugging Face may answer "busy" (429) or fail briefly (5xx): wait and try again, up to 4 times
const netFetch = self.fetch.bind(self);
env.fetch = async (url, opts) => {
  for (let i = 0; ; i++) {
    let r;
    try { r = await netFetch(url, opts); }
    catch (e) {
      // offline: the model's files come from the browser cache; the optional files the model doesn't have were
      // never cached, so answer "not found" for them, as Hugging Face would, instead of failing the whole load
      if (self.navigator && self.navigator.onLine === false) {
        // Transformers.js 4.3.2 checks for the tokenizer without the pinned revision ("resolve/main/..."),
        // which is never cached: answer it from the cached copy of the pinned revision
        const u = String(url && url.url || url);
        const hit = pinned && u.includes("/resolve/main/") && await caches.match(u.replace("/resolve/main/", "/resolve/" + pinned + "/"));
        return hit || new Response(null, { status: 404, statusText: "offline" });
      }
      throw e;
    }
    if ((r.status === 429 || r.status >= 500) && i < 4) { await new Promise(ok => setTimeout(ok, 2000 * 2 ** i)); continue; }
    return r;
  }
};
// the model's files load in parallel; when one fails the others' errors are already reported once
self.addEventListener("unhandledrejection", e => e.preventDefault());
const ORT = new URL("../vendor/ort/", self.location.href).href;
const stop = new InterruptableStoppingCriteria();
let processor = null, model = null, device = "", maxEdge = 448, running = 0, pinned = "";
const cancelled = new Set();

const post = (m, transfer) => self.postMessage(m, transfer || []);

/* What this device can run: WebGPU (fast) or WebAssembly on the CPU (works everywhere). */
async function probe() {
  let webgpu = false, f16 = false;
  try {
    const a = navigator.gpu && await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
    if (a) { webgpu = true; f16 = a.features.has("shader-f16"); }
  } catch { /* no WebGPU */ }
  // leave two cores for the page and the system so the interface stays smooth while the model thinks
  const cores = navigator.hardwareConcurrency || 2;
  return { webgpu, f16, threads: self.crossOriginIsolated ? Math.max(1, Math.min(4, cores - 2)) : 1 };
}

async function load({ id, revision, prefer }) {
  pinned = revision || "";
  const caps = await probe();
  device = caps.webgpu && prefer !== "wasm" ? "webgpu" : "wasm";
  // WebGPU uses the asyncify build of ONNX Runtime; the CPU path uses the plain build, which has every
  // quantized kernel this model needs. Both are served from our own site, not a CDN.
  const build = device === "webgpu" ? "ort-wasm-simd-threaded.asyncify" : "ort-wasm-simd-threaded";
  env.backends.onnx.wasm.wasmPaths = { mjs: ORT + build + ".mjs", wasm: ORT + build + ".wasm" };
  env.backends.onnx.wasm.numThreads = caps.threads;
  const q = device === "webgpu" && caps.f16 ? "q4f16" : "q4";
  const dtype = { embed_tokens: q, vision_encoder: q, decoder_model_merged: q };
  maxEdge = device === "webgpu" ? 896 : 448;
  // Transformers.js reports one combined total for all the model's files ("progress_total")
  const progress_callback = info => {
    if (info.status === "progress_total") post({ type: "progress", loaded: info.loaded || 0, total: info.total || 0 });
  };
  processor = await AutoProcessor.from_pretrained(id, { revision, progress_callback });
  model = await Qwen3_5ForConditionalGeneration.from_pretrained(id, { revision, dtype, device, progress_callback });
  post({ type: "ready", device, dtype: q, threads: caps.threads });
}

async function toImage(blob) {
  let img = await RawImage.fromBlob(blob);
  const edge = Math.max(img.width, img.height);
  if (edge > maxEdge) {
    const s = maxEdge / edge;
    img = await img.resize(Math.max(28, Math.round(img.width * s)), Math.max(28, Math.round(img.height * s)));
  }
  return img.rgb();
}

async function generate({ id, messages, images, maxTokens, sampling, prefill }) {
  if (cancelled.delete(id)) return;   // stopped while it was still waiting in the queue
  running = id;
  stop.reset();
  // prefill: the reply starts with this text and the model continues it (keeps a small model on format)
  const text = processor.apply_chat_template(messages, { add_generation_prompt: true, enable_thinking: false }) + (prefill || "");
  const pics = [];
  for (const b of images || []) pics.push(await toImage(b));
  const inputs = pics.length ? await processor(text, pics.length === 1 ? pics[0] : pics) : await processor(text);
  let out = "", n = 0;
  const streamer = new TextStreamer(processor.tokenizer, {
    skip_prompt: true, skip_special_tokens: true,
    callback_function: t => { out += t; n++; post({ type: "tok", id, text: t }); },
  });
  await model.generate({ ...inputs, max_new_tokens: maxTokens, do_sample: true, ...sampling, streamer, stopping_criteria: stop });
  running = 0;
  post({ type: "done", id, text: out, truncated: n >= maxTokens - 1 });
}

function code(e) {
  const m = String((e && e.message) || e || "");
  if (/\b429\b|\b50\d\b|fetch|network|Failed to load|NetworkError|ERR_/i.test(m)) return "network";
  if (/memory|allocation|OOM|out of bounds|Aborted/i.test(m)) return "lai_memory";
  return "error";
}

async function handle(data) {
  try {
    if (data.type === "load") await load(data);
    else if (data.type === "gen") await generate(data);
  } catch (e) {
    running = 0;
    console.warn("[younis ai]", data.type, e && (e.stack || e.message) || e);
    post({ type: "error", id: data.id, code: code(e), device, message: String((e && e.message) || e).slice(0, 400) });
  }
}
/* One job at a time: a new request waits until the previous one (even a stopped one) has finished. */
let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  if (data.type === "stop") { if (data.id === running) stop.interrupt(); else cancelled.add(data.id); return; }
  queue = queue.then(() => handle(data));
};
