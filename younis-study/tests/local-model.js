// Real-model test: serves the built site (docs/) and lets Chromium download and run the actual free model
// (Qwen3.5 from Hugging Face) through the app's own UI. Needs internet access to huggingface.co.
//   node tests/local-model.js            -> chat question in Arabic, streamed answer, stop button
//   FULL=1 node tests/local-model.js     -> also waits for complete answers (slow on CPU-only machines)
//   SITE=https://younis-ajaj.github.io/Younis-Ajaj/ node tests/local-model.js   -> the same on the live site
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..', '..', 'docs');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const results = []; let failures = 0;
const check = (name, ok, info) => { results.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); if (!ok) failures++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

(async () => {
  // SITE=https://... tests a published copy instead of the local build
  const srv = process.env.SITE ? { close() { } } : http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d) });
  }).listen(8780);
  const URL0 = process.env.SITE || 'http://localhost:8780/';
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
  // a persistent profile, like a real browser: a temporary profile limits Cache Storage and can refuse the large model files
  // PROFILE=dir keeps the browser profile between runs, so the model is downloaded only once
  const profile = process.env.PROFILE || fs.mkdtempSync(path.join(require('os').tmpdir(), 'younis-profile-'));
  const ctx = await chromium.launchPersistentContext(profile, { proxy, viewport: { width: 1280, height: 900 } });
  ctx.setDefaultTimeout(120000); const b = { close: () => ctx.close() };
  const hosts = new Set(); ctx.on('request', q => { const h = new URL(q.url()).hostname; if (h !== 'localhost' && !q.url().startsWith('data:') && !q.url().startsWith('blob:')) hosts.add(h) });
  const p = ctx.pages()[0] || await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); if (process.env.DEBUG) log('console', m.type(), m.text().slice(0, 300)) });
  p.on('worker', w => { if (process.env.DEBUG) log('worker started', w.url().slice(-40)) });
  await p.goto(URL0);
  await p.evaluate(() => localStorage.setItem('studyplan.v1', JSON.stringify({ lang: 'ar', onboarded: true, subjects: [{ id: 1, name: 'الإحصاء', date: '2099-01-10', diff: 1, ready: 0, ch: 6 }], hours: 4, off: -1, done: {}, built: false, scores: [], profile: { stage: 2 }, uniNudgeOff: true })));
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await wait(800);
  const iso = await p.evaluate(() => crossOriginIsolated);
  check('page is cross-origin isolated (the CPU model can use several threads)', iso === true);

  await p.goto(URL0 + '#chat'); await wait(500);
  check('chat says it runs on the free AI', (await p.textContent('#chatMode')).includes('مجاني'));
  const t0 = Date.now();
  await p.fill('#chatIn', 'ما هو الانحدار الخطي؟ أجب بجملتين قصيرتين.'); await p.click('#chatSend');
  let sawBar = false, lastPct = -10;
  for (;;) {
    const bar = await p.isVisible('#laiBar');
    if (bar) { sawBar = true; const t = await p.textContent('#laiBar'); const m = t.match(/(\d+)%/); if (m && +m[1] - lastPct >= 20) { lastPct = +m[1]; log('download', t.slice(0, 80)) } }
    const box = await p.textContent('#aiKeyBox').catch(() => '');
    if (!bar && sawBar) break;
    if (Date.now() - t0 > 15 * 60e3) break;
    await wait(1000);
  }
  const loadS = Math.round((Date.now() - t0) / 1000);
  log('after load: chat =', (await p.textContent('#chatLog')).slice(-200).replace(/\s+/g, ' '));
  check('the one-time download shows progress, then the model is ready', sawBar && !(await p.isVisible('#laiBar')), 'loaded in ' + loadS + 's');
  // stream: wait for real words from the model (not the "thinking" placeholder)
  const PH = await p.evaluate(() => T.ar.tThinking);
  const botText = pg => pg.evaluate(() => { const b = [...document.querySelectorAll('#chatLog .msg.bot')].pop(); return b ? b.textContent.trim() : '' });
  const isAnswer = t => !!t && !t.includes(PH) && /[\u0600-\u06FF]{3,}/.test(t);
  const t1 = Date.now(); let first = 0, text = '';
  for (;;) {
    text = await botText(p);
    if (isAnswer(text)) { if (!first) first = Date.now(); if (!process.env.FULL || !(await p.isVisible('#chatStop'))) break }
    if (Date.now() - t1 > 25 * 60e3) break;
    await wait(1000);
  }
  check('the real model writes an Arabic answer (real tokens, not the placeholder)', isAnswer(text), 'first words after ' + Math.round(((first || Date.now()) - t1) / 1000) + 's: ' + text.slice(0, 160));
  if (await p.isVisible('#chatStop')) {
    const a0 = (await botText(p)).length; await wait(20000); const a1 = (await botText(p)).length;
    log('streaming speed on this machine: ' + ((a1 - a0) / 20).toFixed(1) + ' characters/s');
    await p.click('#chatStop'); await wait(3000);
    const s1 = await botText(p); await wait(5000); const s2 = await botText(p);
    check('stop keeps what was written and nothing more arrives', !(await p.isVisible('#chatStop')) && s1 === s2 && isAnswer(s2), a0 + ' -> ' + a1 + ' chars while streaming; after stop: ' + s2.length);
  }
  // the Lens: the real vision model reads a photo of a physics problem
  await p.goto(URL0 + '#lens'); await wait(600);
  const img = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 420; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 420); x.fillStyle = '#111'; x.font = 'bold 64px sans-serif'; x.fillText('F = m × a', 60, 130); x.fillText('m = 2 kg , a = 3', 60, 250); x.fillText('F = ?', 60, 370); return c.toDataURL('image/png').split(',')[1] });
  const imgFile = path.join(require('os').tmpdir(), 'younis-physics.png'); fs.writeFileSync(imgFile, Buffer.from(img, 'base64'));
  await p.setInputFiles('#imgFile', imgFile); await wait(800);
  await p.click('[data-lm="ocr"]'); await p.click('#lensGo');
  const t4 = Date.now(); let lens = '';
  const readIt = t => /F\s*=\s*m/i.test(t.replace(/\s+/g, ' ')) && /\b2\b/.test(t);
  while (Date.now() - t4 < 25 * 60e3) { lens = await p.evaluate(() => document.getElementById('lensOut').textContent.trim()); if (lens && !lens.includes(PH) && (readIt(lens) || !(await p.isVisible('#lensStop')))) break; await wait(2000) }
  if (await p.isVisible('#lensStop')) await p.click('#lensStop');
  check('the real vision model reads the photo (Lens, transcribe)', readIt(lens), Math.round((Date.now() - t4) / 1000) + 's: ' + lens.replace(/\s+/g, ' ').slice(0, 160));
  await p.goto(URL0 + '#chat'); await wait(400);
  if (process.env.SHOT) { await p.evaluate(() => document.getElementById('chatLog').scrollTop = 1e6); await p.locator('.chatwrap, #v-chat').first().screenshot({ path: path.join(process.env.SHOT, 'chat-free.png') }).catch(e => log('shot failed', e.message)) }
  await p.goto(URL0 + '#tutor'); await wait(500);
  if (process.env.SHOT) await p.locator('#aiKeyBox').screenshot({ path: path.join(process.env.SHOT, 'free-ai.png') }).catch(e => log('shot failed', e.message));
  check('AI box reports the model ready on this device', (await p.textContent('#aiKeyBox')).includes('جاهز على جهازك'), (await p.textContent('#aiKeyBox')).slice(0, 160));
  const cacheInfo = await p.evaluate(async () => { const c = await caches.open('transformers-cache'); const k = await c.keys(); return k.length + ' files, e.g. ' + k.map(r => r.url.split('/').pop()).filter(n => /onnx/.test(n)).slice(0, 3).join(', ') });
  check('model files are kept in the browser cache for next time and offline', /onnx/.test(cacheInfo), cacheInfo);
  const site = new URL(URL0).hostname;
  check('downloads come only from the site and Hugging Face', [...hosts].every(h => h === site || h === 'huggingface.co' || h.endsWith('.hf.co')), [...hosts].join(', '));
  check('no errors in the page', errs.length === 0, errs.slice(0, 3).join(' | '));

  // second visit: the model loads from the cache, without downloading again
  const p2 = await ctx.newPage(); const net = [];
  p2.on('request', q => { if (/huggingface|hf\.co/.test(q.url())) net.push(q.url()) });
  await p2.goto(URL0 + '#chat'); await wait(800);
  await p2.fill('#chatIn', 'قل مرحبا بكلمة واحدة.'); await p2.click('#chatSend');
  const t2 = Date.now(); let out2 = '';
  while (Date.now() - t2 < 20 * 60e3) { out2 = await botText(p2); if (isAnswer(out2)) break; await wait(1000) }
  log('second visit: first words after ' + Math.round((Date.now() - t2) / 1000) + 's');
  if (await p2.isVisible('#chatStop')) await p2.click('#chatStop');
  const bigDownloads = net.filter(u => /onnx_data|\.onnx/.test(u));
  check('second visit reuses the saved model (no new model download) and answers', bigDownloads.length === 0 && isAnswer(out2), 'model requests: ' + bigDownloads.length + ', answer: ' + out2.slice(0, 80));
  await p2.close();
  // third visit with no internet at all: the site comes from the service worker, the model from the browser cache
  await ctx.setOffline(true);
  const p3 = await ctx.newPage(); const offErr = []; p3.on('pageerror', e => offErr.push(e.message));
  await p3.goto(URL0 + '#chat').catch(e => offErr.push('goto: ' + e.message)); await wait(1000);
  await p3.fill('#chatIn', 'قل: شكراً'); await p3.click('#chatSend');
  const t3 = Date.now(); let out3 = '';
  while (Date.now() - t3 < 20 * 60e3) { out3 = await botText(p3); if (isAnswer(out3) || /^>/.test(out3)) break; await wait(1000) }
  if (await p3.isVisible('#chatStop')) await p3.click('#chatStop');
  check('works with no internet: site and model both load from the device', isAnswer(out3) && !/^>/.test(out3), 'answer: ' + out3.slice(0, 80) + (offErr.length ? ' | ' + offErr[0] : ''));
  await ctx.setOffline(false);
  await b.close(); srv.close();
  console.log(results.join('\n')); console.log('\n' + (results.length - failures) + '/' + results.length + ' passed (real model)');
})();
