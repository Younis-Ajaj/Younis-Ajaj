// End-to-end checks for the Younis website (docs/), served over HTTP with its real CSP.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..', '..', 'docs');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const results = []; let failures = 0;
function check(name, ok, info) { results.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); if (!ok) failures++; }
const LONG = Array.from({ length: 14 }, (_, i) => 'اختبار الفرضيات أداة إحصائية تستخدم لتقييم الادعاءات حول المجتمع الإحصائي اعتماداً على بيانات العينة رقم ' + i + '. القيمة الاحتمالية تقيس احتمال الحصول على نتائج متطرفة بافتراض صحة فرضية العدم في التجربة ' + i + '. مستوى الدلالة يحدد عتبة رفض الفرضية الصفرية عند الباحث في الدراسة ' + i + '.').join('\n');
function sseSearch(text, url) {
  const ev = (t, d) => 'event: ' + t + '\ndata: ' + JSON.stringify(d) + '\n\n';
  return ev('message_start', { type: 'message_start', message: { id: 'msg_s', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } }) +
    ev('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: [{ type: 'web_search_result', url: url, title: 'Official page', encrypted_content: 'x', page_age: null }] } }) +
    ev('content_block_stop', { type: 'content_block_stop', index: 0 }) +
    ev('content_block_start', { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } }) +
    ev('content_block_delta', { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: text } }) +
    ev('content_block_stop', { type: 'content_block_stop', index: 1 }) +
    ev('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 20 } }) +
    ev('message_stop', { type: 'message_stop' });
}
function sse(text) {
  const ev = (t, d) => 'event: ' + t + '\ndata: ' + JSON.stringify(d) + '\n\n';
  return ev('message_start', { type: 'message_start', message: { id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } }) +
    ev('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }) +
    ev('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: text } }) +
    ev('content_block_stop', { type: 'content_block_stop', index: 0 }) +
    ev('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 20 } }) +
    ev('message_stop', { type: 'message_stop' });
}
(async () => {
  const FAKE_AI = fs.readFileSync(path.join(__dirname, 'fake-ai-worker.js'));
  let swBumped = false;
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/__bump') { swBumped = true; r.writeHead(204); r.end(); return }
    if (u === '/js/ai-worker.js') { r.writeHead(200, { 'Content-Type': 'text/javascript' }); r.end(FAKE_AI); return }
    let f = path.join(ROOT, u); if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, d) => {
      if (e) { r.writeHead(404); r.end(); return }
      if (u === '/sw.js' && swBumped) d = Buffer.from(d.toString().replace(/const CACHE="younis-[0-9a-f]+"/, 'const CACHE="younis-bumped"'));
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d);
    });
  }).listen(8770);
  const URL0 = 'http://localhost:8770/';
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/New_York', acceptDownloads: true });
  let apiCalls = 0; let lastApiHeaders = null; let lastBody = null; let trCalls = 0; let searchCalls = 0; let lastSearch = null;
  await ctx.route('https://api.anthropic.com/**', async route => {
    apiCalls++; lastApiHeaders = await route.request().allHeaders();
    const body = JSON.parse(route.request().postData() || '{}'); lastBody = body;
    const prompt = JSON.stringify(body.messages || '');
    let text = 'شرح تجريبي من المعلّم.';
    if (prompt.includes('mind map')) text = JSON.stringify({ center: 'الفرضيات', branches: [{ title: 'فرضية العدم', children: ['H0', 'رفض'] }, { title: 'الدلالة', children: ['alpha'] }, { title: 'القيمة الاحتمالية', children: ['p-value'] }, { title: 'الأخطاء', children: ['النوع الأول', 'النوع الثاني'] }] });
    else if (prompt.includes('varied quiz')) text = JSON.stringify({ questions: [
      { type: 'mcq', q: 'ما مستوى الدلالة الشائع؟', options: ['0.05', '0.5', '5', '50'], answer: 0, why: 'الأكثر استخداماً' },
      { type: 'mcq', q: 'ماذا تعني H0؟', options: ['البديلة', 'فرضية العدم', 'العينة', 'المجتمع'], answer: 1, why: 'تعريف' },
      { type: 'tf', q: 'نرفض فرضية العدم إذا كانت القيمة الاحتمالية أصغر من مستوى الدلالة.', answer: true, why: 'قاعدة القرار' },
      { type: 'fill', q: 'احتمال رفض فرضية عدم صحيحة يسمى خطأ من النوع ____.', answer: 'الأول', why: 'تعريف' },
      { type: 'match', q: 'صِل كل رمز بمعناه', pairs: [['H0', 'فرضية العدم'], ['H1', 'الفرضية البديلة'], ['α', 'مستوى الدلالة']], why: '' },
      { type: 'order', q: 'رتّب خطوات اختبار الفرضيات', items: ['صياغة الفرضيات', 'اختيار مستوى الدلالة', 'حساب الإحصاءة', 'اتخاذ القرار'], why: '' },
      { type: 'short', q: 'ما الفرق بين الخطأ من النوع الأول والثاني؟', answer: 'الأول رفض فرضية صحيحة والثاني قبول فرضية خاطئة', keys: ['رفض', 'قبول'], why: '' }] });
    else if (prompt.includes('most exam-relevant flashcards')) text = JSON.stringify({ cards: [{ q: 'ما القيمة الاحتمالية؟', a: 'احتمال نتائج متطرفة بافتراض H0' }, { q: 'ما الخطأ من النوع الأول؟', a: 'رفض H0 وهي صحيحة' }] });
    else if (prompt.includes('Feynman')) text = JSON.stringify({ score: 84, good: ['فهمت H0'], gaps: ['الدلالة'], wrong: [], better: 'شرح أفضل', next: 'سؤال' });
    else if (prompt.includes('Create up to 12 flashcards')) text = JSON.stringify({ cards: [{ q: 'ما ناتج 6×7؟', a: '42' }, { q: 'ما الجذر التربيعي لـ 49؟', a: '7' }] });
    else if (prompt.includes('Solve the problem')) text = '## الحل\n1. نضرب 6 في 7.\n2. نتحقق: 42 ÷ 7 = 6.\n\n| الخطوة | الناتج |\n|---|---|\n| 6×7 | 42 |\n\n**الجواب النهائي:** 42';
    else if (String(body.system || '').includes('professional academic translator')) { trCalls++; text = 'ترجمة الجزء ' + trCalls; }
    else if (prompt.includes('Extract the study plan below')) text = JSON.stringify({ total_hours: 9, groups: [{ name: 'Major requirements', kind: 'compulsory', hours: 9, courses: [{ code: 'CS101', name: 'Programming 1', cr: 3, pre: [] }, { code: 'CS102', name: 'Programming 2', cr: 3, pre: ['CS101'] }, { code: 'CS201', name: 'Data Structures', cr: 3, pre: ['CS102'] }] }] });
    if (body.tools && body.tools.some(t => t.type === 'web_search_20260209')) {
      searchCalls++; lastSearch = body;
      const progs = '```json\n' + JSON.stringify({ programs: [{ en: 'Computer Science', ar: 'علم الحاسوب', faculty: 'King Abdullah II School of IT', url: 'https://ju.edu.jo/cs' }, { en: 'Data Science', ar: '', faculty: 'IT', url: '' }] }) + '\n```';
      const plan = '```json\n' + JSON.stringify({ total_hours: 12, source: 'https://ju.edu.jo/plan.pdf', groups: [{ name: 'University requirements', kind: 'compulsory', hours: 3, courses: [{ code: 'UNI101', name: 'Arabic Skills', cr: 3, pre: [] }] }, { name: 'Major requirements', kind: 'compulsory', hours: 9, courses: [{ code: 'CS1', name: 'Intro to CS', cr: 3, pre: [] }, { code: 'CS2', name: 'Programming', cr: 3, pre: ['CS1'] }, { code: 'CS3', name: 'Algorithms', cr: 3, pre: ['CS2'] }] }] }) + '\n```';
      await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: sseSearch(prompt.includes('list of undergraduate programs') ? 'Found the list.\n' + progs : 'Found the plan.\n' + plan, 'https://ju.edu.jo/programs') });
      return;
    }
    await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: sse(text) });
  });
  const p = await ctx.newPage(); const errs = []; const csp = [];
  const D = async () => { for (let i = 0; i < 6 && await p.isVisible('#modal'); i++) { await p.click('#mdOk'); await p.waitForTimeout(150) } };
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); if (/Content.Security.Policy/i.test(m.text())) csp.push(m.text()) });

  await D();
  // 1. landing
  await p.goto(URL0); await p.waitForTimeout(1500); await D();
  check('landing shows for a new visitor', await p.isVisible('#landing') && !(await p.isVisible('.shell')));
  check('brand is Younis', (await p.textContent('.lnav .brand b')).trim() === 'يونس');
  await D();
  // 2. onboarding
  await p.click('.lhero [data-go-app]');
  await p.click('#onbNext'); check('onboarding requires a stage', await p.isVisible('#onbErr'));
  await p.fill('#oName', 'سارة'); await p.click('[data-of="stage"][data-ov="2"]'); await p.click('#onbNext');
  await p.waitForSelector('#oUniQ'); await p.selectOption('#oCountry', 'JO'); await p.waitForTimeout(400);
  await p.click('#onbNext'); check('onboarding requires a university', await p.isVisible('#onbErr') && (await p.textContent('#onbErr')).includes('جامعتك'));
  await p.fill('#oUniQ', 'ahliyya'); await p.waitForTimeout(600);
  check('university search inside onboarding finds AAU, marked verified', await p.isVisible('#oUniList .vtag'));
  await p.click('#oUniList button'); await p.waitForSelector('[data-ou="prog"]', { timeout: 5000 }).catch(() => { });
  const nMaj = (await p.$$('[data-ou="prog"]')).length, chosenTxt = await p.textContent('.chosen');
  check('picking the university lists its own majors', nMaj >= 10 && /عم+ّ?ان الأهلية/.test(chosenTxt), nMaj + ' / ' + chosenTxt);
  await p.click('#onbNext'); check('onboarding requires a major', (await p.textContent('#onbErr')).includes('تخصصك'));
  await p.fill('#oMajQ', 'Data Science'); await p.waitForTimeout(500);
  await p.click('[data-ou="prog"]'); await p.waitForTimeout(300);
  await p.check('#oPray'); await p.click('#onbNext'); await p.waitForTimeout(900);
  const planChips = (await p.$$('[data-pc]')).length;
  check('courses step shows the official plan of the chosen major (remedial left out)', planChips === 59, 'chips=' + planChips);
  await p.click('#onbNext'); check('onboarding requires a course', await p.isVisible('#onbErr'));
  await p.fill('#oPlanQ', 'Big Data'); await p.waitForTimeout(400);
  check('searching the plan filters its courses', (await p.$$('[data-pc]')).length === 1);
  await p.click('[data-pc="03007306"]'); await p.fill('#oPlanQ', ''); await p.waitForTimeout(400);
  await p.click('[data-pc="01006146"]');
  await p.fill('#oCustom', 'مادة خاصة'); await p.click('#oAdd');
  check('custom course added', (await p.$$('[data-pc][aria-pressed="true"], [data-pick][aria-pressed="true"]')).length === 3);
  await p.click('#onbNext'); await p.click('#onbNext'); check('onboarding requires dates', await p.isVisible('#onbErr'));
  for (const q of await p.$$('[data-oq][data-days="14"]')) await q.click();
  await p.click('#onbNext'); await p.fill('#oHours', '5').catch(() => { }); await p.click('#onbNext'); await p.waitForTimeout(1200);
  await D();
  check('plan built and Today shown', await p.isVisible('#v-today') && (await p.$$('#todayList .block')).length > 0);
  const uniSaved = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('studyplan.v1')); return s.uni.dom + '|' + s.uni.pid + '|' + Object.keys(s.uni.st).filter(k => s.uni.st[k] === 'n').sort().join(',') + '|' + s.profile.major });
  check("onboarding saves university, major and this semester's courses", uniSaved === 'ammanu.edu.jo|data-science-and-artificial-intelligence|01006146,03007306|علم البيانات و الذكاء الاصطناعي', uniSaved);
  await p.evaluate(() => location.hash = 'grades'); await p.waitForTimeout(900);
  const aauOpts = await p.$$eval('#gpaRows select >> nth=0 >> option', os => os.map(o => o.textContent));
  check("grades follow the university's official scale (أ- = 3.75, هـ = 0.50)", aauOpts.some(t => t.includes('أ- (A-) · 3.75')) && aauOpts.some(t => t.includes('هـ (F) · 0.50')), aauOpts.slice(0, 3).join(' | '));
  await p.fill('#gp_first', '18'); await p.fill('#gp_second', '15'); await p.fill('#gp_work', '9'); await p.waitForTimeout(200);
  check('marks typed per the university distribution add up, and the final is out of 50', (await p.inputValue('#gNow')) === '42' && (await p.inputValue('#gFinal')) === '50', (await p.inputValue('#gNow')) + ' / ' + (await p.inputValue('#gFinal')));
  await p.evaluate(() => location.hash = 'today'); await p.waitForTimeout(300);
  check('no "My university" page in the navigation', !(await p.$$eval('#sideNav a', as => as.map(a => a.dataset.v))).includes('uni'));
  check('greeting uses the name', (await p.textContent('#greet')).includes('سارة'));
  check('prayer card shown', await p.isVisible('#prayBox'));
  const fajr = await p.textContent('#prayBox .prayrow div >> nth=0'); check('Amman Fajr shows in Amman morning time on a New York device', /[0-9]:[0-9]{2}\s*ص/.test(fajr), fajr);
  check('insights card shown', await p.isVisible('#insBox'));
  await D();
  // planner invariants
  await p.evaluate(() => location.hash = 'plan'); await p.waitForTimeout(500);
  const caps = await p.$$eval('#days .day', ds => ds.map(d => ({ u: [...d.querySelectorAll('input[data-u]')].reduce((a, i) => a + (+i.dataset.u), 0), exam: !!d.querySelector('.exam-row') })));
  const hours = await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).hours);
  check('no day exceeds daily hours', caps.every(c => c.u / 2 <= hours + 1e-9), 'hours=' + hours);
  check('exam days are at most half load', caps.every(c => !c.exam || c.u / 2 <= hours / 2 + 1e-9));
  await D();
  // 3. sessions and XP
  const xp0 = await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).xp);
  await p.check('#days .day:not(.past) input[data-k] >> nth=0'); await p.waitForTimeout(300); await D();
  const xp1 = await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).xp);
  check('checking a session gives XP', xp1 === xp0 + 20, xp0 + '→' + xp1);
  await p.uncheck('#days .day:not(.past) input[data-k] >> nth=0'); await p.waitForTimeout(300);
  check('unchecking removes XP', (await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).xp)) === xp0);
  await D();
  // 4. missed sessions
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('studyplan.v1')); const d = new Date(); d.setDate(d.getDate() - 3); s.start = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); s.updated = Date.now(); localStorage.setItem('studyplan.v1', JSON.stringify(s)) });
  await p.reload(); await p.waitForTimeout(1200); await p.evaluate(() => location.hash = 'plan'); await p.waitForTimeout(400);
  check('missed-sessions banner appears', await p.isVisible('#missBanner'));
  await p.click('#missBtn'); await p.waitForTimeout(400);
  check('reschedule clears the banner', !(await p.isVisible('#missBanner')));
  await D();
  // timetable import (no AI: local parser)
  await p.click('#impToggle'); await p.fill('#impText', 'إحصاء حيوي 2027-01-10 الساعة 9:00\nالأحد ١٢/١/٢٠٢٧ - الشبكات\nfinal: Physics 15/01/2027');
  await p.click('#impGo'); await p.waitForTimeout(300);
  const impN = (await p.$$('#impOut [data-imp]')).length; check('timetable parser finds 3 exams (Arabic digits, weekday, mixed formats)', impN === 3, 'found ' + impN);
  await p.click('#impAdd'); await p.waitForTimeout(300);
  const subNames = await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).subjects.map(s => s.name + '@' + s.date).join(' | '));
  check('imported exams added to the plan', /الشبكات@2027-01-12/.test(subNames) && /Physics@2027-01-15/.test(subNames), subNames);
  await D();
  // chat on the free on-device model (no key)
  await p.evaluate(() => location.hash = 'chat'); await p.waitForTimeout(400);
  check('chat runs on the free AI without a key', (await p.textContent('#chatMode')).includes('مجاني'));
  await p.fill('#chatIn', 'اشرح لي القيمة الاحتمالية'); await p.click('#chatSend'); await p.waitForTimeout(250);
  check('first question shows the one-time model download with progress', await p.isVisible('#laiBar') && /%/.test(await p.textContent('#laiBar')), await p.textContent('#laiBar'));
  await p.waitForTimeout(1500);
  check("chat streams the free model's answer", (await p.textContent('#chatLog .msg.bot >> nth=-1')).includes('النموذج المجاني'));
  check('download bar hides when the model is ready', !(await p.isVisible('#laiBar')));
  await p.fill('#chatIn', '<img src=x onerror=alert(1)>'); await p.click('#chatSend'); await p.waitForTimeout(600);
  check('chat escapes HTML from the user', (await p.$$('#chatLog img')).length === 0);
  await D();
  // 5. review cards
  await p.evaluate(() => location.hash = 'review'); await p.waitForTimeout(300);
  await p.fill('#cQ', 'ما H0؟'); await p.fill('#cA', 'فرضية العدم'); await p.click('#cAdd');
  await D(); await p.click('#cStart'); await p.click('#cFlash'); await p.click('#cYes'); await p.waitForTimeout(300); await D();
  const card = await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).cards.slice(-1)[0]);
  const pageToday = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') });
  check('spaced repetition moves a known card to box 1, due tomorrow', card.box === 1 && card.due > pageToday, JSON.stringify({ box: card.box, due: card.due, today: pageToday }));
  await D();
  // 6. the AI tutor is on for free (no key)
  await p.evaluate(() => location.hash = 'tutor'); await p.waitForTimeout(300);
  check('AI tools available without a key', await p.isVisible('[data-mode="map"]'));
  check('AI box says the free model is on and ready on this device', (await p.textContent('#aiKeyBox')).includes('مفعّل مجاناً') && (await p.textContent('#aiKeyBox')).includes('جاهز على جهازك'), (await p.textContent('#aiKeyBox')).slice(0, 120));
  await p.fill('#tNotes', LONG); await p.fill('#tCourse', 'إحصاء'); await p.fill('#tTopic', 'اختبار الفرضيات');
  await p.click('[data-mode="explain"]'); await p.waitForTimeout(900);
  check('explain answers from the free model', (await p.textContent('#tutorOut')).includes('النموذج المجاني'));
  await p.click('[data-mode="quiz"]'); await p.waitForTimeout(900);
  const nq = (await p.$$('#quiz .q')).length;
  const types = await p.$$eval('#quiz .q', fs => fs.map(f => f.dataset.qt).join(','));
  check('free model: the quiz is built from the topic glossary with all six types', nq === 6 && types === 'mcq,tf,fill,match,order,short', nq + ': ' + types);
  const qtext = await p.textContent('#quiz');
  check('free model: every question is about the topic (glossary terms, no template text)', ['Null hypothesis', 'Significance level', 'P-value', 'Type I error'].filter(t => qtext.includes(t)).length >= 3 && qtext.includes('ما المقصود بـ') && !qtext.includes('Topic') && !/<[^>]+>/.test(qtext));
  check('free model: a reply that stops at 4 terms is continued to 6 (the extra terms reach the quiz)', qtext.includes('Type I error') && qtext.includes('Type II error'));
  check('free model: the ordering question uses the real steps of the topic', (await p.textContent('#quiz .q[data-qt="order"]')).includes('Choose the significance level'));
  check('exam types follow the university: first 20%, second 20%, final 50%', (await p.$$eval('#examType option', os => os.map(o => o.textContent).join('|'))) === 'اختبار سريع|الاختبار الأول (20%)|الاختبار الثاني (20%)|الامتحان النهائي الشامل (50%)', await p.$$eval('#examType option', os => os.map(o => o.textContent).join('|')));
  await p.evaluate(() => { document.querySelectorAll('#quiz .q select').forEach(s => { s.value = s.dataset.mj !== undefined ? s.dataset.mj : s.dataset.oj }) });
  await p.click('#gradeBtn'); await p.waitForTimeout(300); await D();
  check('free model quiz: matching and ordering graded right, unanswered ones go to the notebook', (await p.$$('#quiz .q[data-qt="match"].ok')).length === 1 && (await p.$$('#quiz .q[data-qt="order"].ok')).length === 1 && (await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).mistakes.length)) >= 4);
  await p.selectOption('#examType', 'final'); await p.click('[data-mode="quiz"]'); await p.waitForTimeout(900);
  await p.click('#gradeBtn'); await p.waitForTimeout(300); await D();
  check('a final-exam practice shows its weight and fills the mistake notebook', (await p.textContent('#quiz h3')).includes('النهائي') && (await p.textContent('#scoreNote')).includes('من 50') && (await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).mistakes.length)) >= 7, await p.textContent('#scoreNote'));
  await p.selectOption('#examType', 'quick');
  await p.click('[data-mode="map"]'); await p.waitForTimeout(900); await D();
  check('free model draws a mind map', (await p.$$('#tutorExtra .mapnode')).length >= 8);
  await p.evaluate(() => location.hash = 'lens'); await p.waitForTimeout(400);
  const small = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 500; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 500); x.fillStyle = '#123'; x.font = '60px serif'; x.fillText('F = m × a', 100, 250); return c.toDataURL('image/png').split(',')[1] });
  const smallFile = path.join(require('os').tmpdir(), 'younis-small.png'); fs.writeFileSync(smallFile, Buffer.from(small, 'base64'));
  check('lens needs no key with the free model', !(await p.isVisible('#lensKey')));
  await p.setInputFiles('#imgFile', smallFile); await p.waitForTimeout(800); await p.click('#lensGo'); await p.waitForTimeout(1200);
  check('lens sends the photo to the free model and shows its answer', (await p.textContent('#lensOut')).includes('[صور: 1]'), (await p.textContent('#lensOut')).slice(0, 80));
  await p.click('#imgThumbs [data-rm="0"]');
  await p.evaluate(() => location.hash = 'tutor'); await p.waitForTimeout(300);
  await D();
  // 7. optional: the student's own Claude key (mocked API)
  await p.click('.aiMore summary'); await p.waitForTimeout(150);
  await p.fill('#aiKey', 'bad'); await p.click('#aiSave'); await p.waitForTimeout(200);
  check('bad key format rejected', !(await p.isVisible('#aiTest')));
  await p.fill('#aiKey', 'sk-ant-test-0000000000000000000000000000'); await p.click('#aiSave'); await p.waitForTimeout(1500); await D();
  check('key activates the AI tutor', await p.isVisible('[data-mode="map"]') && await p.isVisible('#aiTest'));
  await p.click('[data-mode="explain"]'); await p.waitForTimeout(1500); await D();
  check('explain streams the AI answer', (await p.textContent('#tutorOut')).includes('شرح تجريبي'));
  check('request sends the key with the browser-access header', !!lastApiHeaders && lastApiHeaders['authorization'] === 'Bearer sk-ant-test-0000000000000000000000000000' && lastApiHeaders['anthropic-dangerous-direct-browser-access'] === 'true', lastApiHeaders ? Object.keys(lastApiHeaders).join(',') : 'none');
  check('request body uses claude-opus-5-5 with fallbacks', !!lastBody && lastBody.model === 'claude-opus-5-5' && lastBody.fallbacks === 'default', lastBody ? lastBody.model + ' / ' + JSON.stringify(lastBody.fallbacks) : 'none');
  await p.click('[data-mode="map"]'); await p.waitForTimeout(1500); await D();
  check('mind map renders', (await p.$$('#tutorExtra .mapnode')).length >= 8);
  await p.check('#examMode'); await p.click('[data-mode="quiz"]'); await p.waitForTimeout(1500); await D();
  check('timed AI quiz renders with timer', (await p.$$('#quiz .q')).length === 7 && await p.isVisible('#examLeft'));
  // answer every type correctly: mcq, mcq, true/false, typed word (with a prefix and no diacritics), matching, ordering, short answer
  await p.evaluate(() => {
    const qs = [...document.querySelectorAll('#quiz .q')];
    qs[0].querySelectorAll('input')[0].click(); qs[1].querySelectorAll('input')[1].click(); qs[2].querySelector('input[value="1"]').click();
    qs[3].querySelector('.qin').value = 'الاول';
    qs[4].querySelectorAll('select').forEach(s => { s.value = s.dataset.mj });
    qs[5].querySelectorAll('select').forEach(s => { s.value = s.dataset.oj });
    qs[6].querySelector('.qin').value = 'الأول هو رفض فرضية صحيحة، والثاني قبول فرضية خاطئة';
  });
  await p.click('#gradeBtn'); await p.waitForTimeout(300); await D();
  check('every question type is graded: 7 of 7 when all answers are right', (await p.textContent('#scoreOut')).includes('7') && (await p.$$('#quiz .q.ok')).length === 7, await p.textContent('#scoreOut'));


  await p.click('[data-mode="cards"]'); await p.waitForTimeout(1500); await D();
  await p.click('#acAdd'); await p.waitForTimeout(300); await D();
  check('AI cards added to the deck', (await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).cards.length)) >= 3);
  await p.click('[data-mode="feynman"]'); await p.fill('#feyIn', 'فرضية العدم هي الادعاء الذي نختبره ونرفضه إذا كانت القيمة الاحتمالية أصغر من مستوى الدلالة المختار مسبقاً.'); await p.click('#feyGo'); await p.waitForTimeout(1500); await D();
  check('Feynman score shown', (await p.textContent('#feyOut')).includes('84'));
  await p.evaluate(() => location.hash = 'chat'); await p.waitForTimeout(300);
  check('chat switches to AI mode with a key', (await p.textContent('#chatMode')).includes('الذكاء'));
  await p.fill('#chatIn', 'اشرح لي القيمة الاحتمالية'); await p.click('#chatSend'); await p.waitForTimeout(1500); await D();
  check('chat streams the AI answer', (await p.textContent('#chatLog .msg.bot >> nth=-1')).includes('شرح تجريبي'));
  check('chat sends tutor instructions with the question', !!lastBody && JSON.stringify(lastBody.messages).includes('You are Younis') && JSON.stringify(lastBody.messages).includes('القيمة الاحتمالية'));
  await p.evaluate(() => location.hash = 'stats'); await p.waitForTimeout(300);
  await p.click('#repBtn'); await p.waitForTimeout(1500); await D();
  check('weekly AI report written', (await p.textContent('#repOut')).length > 5);
  await p.evaluate(() => location.hash = 'review'); await p.waitForTimeout(300);
  await p.click('#mistAIBtn'); await p.waitForTimeout(1500); await D();
  check('mistake analysis written', (await p.textContent('#mistAIOut')).length > 5);
  check('key never stored in backup state', !(await p.evaluate(() => localStorage.getItem('studyplan.v1'))).includes('sk-ant-'));

  await D();
  // 7b. Lens: real photo -> resized image block -> streamed, rendered answer
  await p.evaluate(() => location.hash = 'lens'); await p.waitForTimeout(400);
  check('lens page needs no key prompt once AI is on', !(await p.isVisible('#lensKey')));
  // a 12-megapixel "phone photo" (4000×3000) made in the page, then uploaded like a real file
  const big = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 4000, 3000); x.fillStyle = '#123'; x.font = '200px serif'; x.fillText('6 × 7 = ?', 800, 1500); return c.toDataURL('image/png').split(',')[1] });
  const bigFile = path.join(require('os').tmpdir(), 'younis-12mp.png'); fs.writeFileSync(bigFile, Buffer.from(big, 'base64'));
  await p.setInputFiles('#imgFile', bigFile); await p.waitForTimeout(1500);
  const dims = await p.textContent('#imgThumbs small');
  const [tw, th] = dims.split('×').map(Number);
  check('12 MP photo resized to Claude\'s vision budget (≤2576px, ≤3.75MP, ratio kept)', Math.max(tw, th) <= 2576 && tw * th <= 3.75e6 && tw * th > 3.6e6 && Math.abs(tw / th - 4 / 3) < 0.01, dims);
  await p.click('#lensGo'); await p.waitForTimeout(1500);
  const img = (lastBody.messages[0].content || []).find(c => c.type === 'image');
  check('request carries a base64 JPEG image block', !!img && img.source.media_type === 'image/jpeg' && img.source.data.length > 10000);
  check('lens sends a system prompt and high effort for solving', String(lastBody.system).includes('Younis') && lastBody.output_config.effort === 'high');
  check('answer rendered as safe markdown with a table', await p.isVisible('#lensOut table') && (await p.textContent('#lensOut')).includes('42'));
  await p.click('#imgThumbs [data-rot="0"]'); await p.waitForTimeout(600);
  check('rotate swaps width and height', (await p.textContent('#imgThumbs small')) === th + '×' + tw);
  await p.click('[data-lm="cards"]'); await p.click('#lensGo'); await p.waitForTimeout(1500);
  const cardsBefore = await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).cards.length);
  await p.click('#lensCardAdd'); await p.waitForTimeout(300);
  const cardsAfter = await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).cards.length);
  check('photo turned into review flashcards', cardsAfter === cardsBefore + 2, cardsBefore + ' -> ' + cardsAfter);
  // translation: long text is split into parts and every part is translated in order
  await p.click('#lensTabT'); await p.waitForTimeout(200);
  const para = 'Hypothesis testing is a statistical method used to decide whether the data support a claim about a population. ';
  const longText = Array.from({ length: 3 }, () => para.repeat(40)).join('\n\n');
  await p.fill('#trText', longText); await p.selectOption('#trTo', 'ar');
  const parts = await p.textContent('#trInfo');
  trCalls = 0; await p.click('#trGo'); await p.waitForTimeout(3000);
  const trOut = await p.textContent('#trOut');
  check('long text translated in 3 parts, in order', trCalls === 3 && trOut.indexOf('ترجمة الجزء 1') < trOut.indexOf('ترجمة الجزء 3'), parts + ' / calls=' + trCalls);
  check('translation output is right-to-left for Arabic', (await p.getAttribute('#trOut', 'dir')) === 'rtl');
  const [docx] = await Promise.all([p.waitForEvent('download'), p.click('#trDocx')]);
  const dpath = path.join(require('os').tmpdir(), 'younis-tr-test.docx'); await docx.saveAs(dpath);
  const zbuf = fs.readFileSync(dpath);
  check('translation downloads as a real Word file', docx.suggestedFilename().endsWith('.docx') && zbuf.slice(0, 2).toString() === 'PK' && zbuf.includes(Buffer.from('word/document.xml')));

  await D();
  // 7c. Road to graduation in Progress (the university was picked during onboarding)
  await p.evaluate(() => location.hash = 'stats'); await p.waitForTimeout(900);
  check('Progress shows the road to graduation for the chosen major', await p.isVisible('#gradSec') && await p.isVisible('.bigpct') && (await p.$$('.crs li')).length >= 55, 'courses=' + (await p.$$('.crs li')).length);
  check("courses picked in onboarding are marked 'taking now'", (await p.$$('.crs li.now')).length === 2);
  await p.click('[data-u="st"][data-c="01006145"][data-v="d"]'); await p.waitForTimeout(400);
  check('passing a 3-hour course adds 3 hours', (await p.textContent('.grad')).includes('3 من 132'), (await p.textContent('.grad p')).slice(0, 60));
  const nextTxt = await p.textContent('.grad .sheet.pink');
  check("its dependent course (already 'taking now') is listed under this semester, not offered again", nextTxt.includes('مقدمة في البرمجة') && (await p.$$eval('.grad .nextlist >> nth=0 >> li', ls => ls.map(l => l.textContent))).every(t => !t.includes('مقدمة في البرمجة')));
  check("Progress shows the university's verified system: marks 20/20/10/50 and the 15% absence rule", await p.isVisible('#sysCard') && (await p.textContent('#sysCard')).includes('نظام رسمي موثّق') && (await p.textContent('#sysCard')).includes('15%') && (await p.textContent('#sysCard')).includes('50%'));
  await p.click('#sysCard [data-u="abs"][data-v="1"]'); await p.waitForTimeout(300);
  check('absence counter per course follows the rule (3 credit hours × 16 lectures × 15% = 7)', (await p.textContent('#sysCard .absl')).includes('غبت 1 من 7'), (await p.textContent('#sysCard .absl')).slice(0, 80));
  await p.evaluate(() => location.hash = 'uni'); await p.waitForTimeout(500);
  check('old #uni links open the tracker in Progress', (await p.evaluate(() => location.hash)) === '#stats' && await p.isVisible('#gradSec'));
  // a university without a verified plan: pick it in the onboarding sheet, then search its own site (Claude key)
  await p.click('[data-u="chuni"]'); await p.waitForTimeout(500);
  check('"change" opens the university step of onboarding, not a separate page', await p.isVisible('#onb') && await p.isVisible('.chosen') && !(await p.isVisible('#oName')));
  await p.click('[data-ou="chuni"]'); await p.waitForTimeout(300);
  await p.fill('#oUniQ', 'University of Jordan'); await p.waitForTimeout(600);
  check('search ranks the exact name first', (await p.textContent('#oUniList button')).includes('University of Jordan') && !(await p.textContent('#oUniList button')).includes('Science'), await p.textContent('#oUniList button'));
  await p.click('#oUniList button'); await p.waitForTimeout(400);
  await p.fill('#oMajor', 'علم الحاسوب'); await p.click('#onbNext'); await p.waitForTimeout(900);
  check('saving returns to Progress with the new university', !(await p.isVisible('#onb')) && (await p.evaluate(() => location.hash)) === '#stats' && (await p.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).uni.dom)) === 'ju.edu.jo');
  check('a university without a verified system gets the common system of its country, clearly labelled', (await p.textContent('#sysCard')).includes('النظام الشائع في بلدك'));
  await p.click('[data-u="sysedit"]'); await p.waitForTimeout(300);
  await p.selectOption('#sysTpl', 'sa5'); await p.waitForTimeout(300); await p.fill('#sysAbs', '25'); await p.click('[data-u="syssave"]'); await p.waitForTimeout(400);
  check('the student can edit the system, and it is saved as theirs', (await p.textContent('#sysCard')).includes('أدخلته أنت') && (await p.textContent('#sysCard')).includes('25%'));
  await p.evaluate(() => location.hash = 'grades'); await p.waitForTimeout(400);
  check('the GPA calculator follows the edited system (5-point scale)', (await p.$$eval('#gpaRows select >> nth=0 >> option', os => os.map(o => o.textContent))).some(t => t.includes('5.00')));
  await p.evaluate(() => location.hash = 'stats'); await p.waitForTimeout(800);
  await p.click('[data-u="sysreset"]'); await p.waitForTimeout(300);
  await p.click('[data-u="aiprogs"]'); await p.waitForTimeout(1500);
  check("AI search is restricted to the university's domain", !!lastSearch && lastSearch.tools[0].allowed_domains[0] === 'ju.edu.jo', lastSearch ? JSON.stringify(lastSearch.tools[0]) : 'none');
  check('AI-found majors listed with sources', (await p.$$('[data-u="aiprog"]')).length === 2 && await p.isVisible('.srcline a'));
  await p.click('[data-u="aiprog"]'); await p.waitForTimeout(1500);
  check('AI-found plan shows courses, tagged for checking', (await p.$$('.crs li')).length === 4 && await p.isVisible('.vtag.ai'));
  const srcHref = await p.getAttribute('.srcline a', 'href');
  check('source links are https with noopener', /^https:/.test(srcHref) && (await p.getAttribute('.srcline a', 'rel')).includes('noopener'));
  await D();
  // 8. grades
  await p.evaluate(() => location.hash = 'grades'); await p.waitForTimeout(300);
  await p.fill('#gNow', '45'); await p.fill('#gFinal', '40');
  const g = await p.textContent('#gOut'); check('final calculator: need 15 of 40 for 60', g.includes('15 من 40'), g.slice(0, 80));
  check('the pass line follows the university (60% in the common Jordanian scale)', g.includes('للنجاح (60)'), g.slice(0, 120));
  await p.evaluate(() => { document.querySelectorAll('#gpaRows select').forEach((s, i) => { s.value = i % 2 ? 'B' : 'A'; s.dispatchEvent(new Event('input', { bubbles: true })) }) });
  const nr = (await p.$$('#gpaRows select')).length; let sum = 0; for (let i = 0; i < nr; i++) sum += (i % 2 ? 3 : 4); const exp = (sum / nr).toFixed(2);
  const gp = await p.textContent('#gpaOut'); check('GPA of alternating A/B matches hand calculation', gp.trim() === exp, gp + ' vs ' + exp + ' (' + nr + ' rows)');
  await D();
  // 9. export / import
  await p.evaluate(() => location.hash = 'stats'); await p.waitForTimeout(300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#expBtn')]);
  const file = path.join(require('os').tmpdir(), 'younis-backup-test.json'); await dl.saveAs(file);
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  check('backup exports state', Array.isArray(exported.subjects) && exported.subjects.length >= 3 && !JSON.stringify(exported).includes('sk-ant-'));
  check('file inputs have unique ids', await p.evaluate(() => document.querySelectorAll('#impFile').length === 1 && !!document.getElementById('ttFile')));
  await p.setInputFiles('#impFile', file); await p.waitForTimeout(500);
  const okMsg = await p.evaluate(() => T.ar.impOk);
  check('backup restore works', (await p.textContent('#toast')) === okMsg, await p.textContent('#toast'));
  await D();
  const [cardDl] = await Promise.all([p.waitForEvent('download'), p.click('#shareBtn')]);
  check('progress card downloads as a PNG', cardDl.suggestedFilename() === 'younis-progress.png' && await p.isVisible('#sharePrev img'));
  await D();
  // 10. language switch
  await p.click('#langBtn'); await p.waitForTimeout(400);
  check('English switches direction', (await p.evaluate(() => document.documentElement.dir)) === 'ltr');
  await p.evaluate(() => location.hash = 'tutor'); await p.waitForTimeout(300);
  check('key box follows language', (await p.textContent('#aiKeyBox')).includes('AI tutor'));
  await p.click('#langBtn'); await p.waitForTimeout(300);
  await D();
  // 11. wipe clears key
  await p.evaluate(() => location.hash = 'stats'); await p.waitForTimeout(300);
  await p.click('#wipeBtn'); await p.click('#wipeYes'); await p.waitForTimeout(400);
  check('erase removes the saved key', !(await p.evaluate(() => (sessionStorage.getItem('younis.ak') || '') + (localStorage.getItem('younis.ak') || ''))));
  await p.evaluate(() => location.hash = 'tutor'); await p.waitForTimeout(300);
  check('after erasing, the free on-device AI is back on', (await p.textContent('#aiKeyBox')).includes('مفعّل مجاناً'));
  await p.evaluate(() => location.hash = 'stats'); await p.waitForTimeout(200);
  check('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  check('no CSP violations', csp.length === 0, csp.slice(0, 2).join(' | '));
  check('mocked API was called', apiCalls >= 8, 'calls=' + apiCalls);

  await D();
  // 12. focus timer with a fake clock
  const fctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const f = await fctx.newPage();
  await f.clock.install(); await f.goto(URL0); await f.waitForTimeout(500);
  await f.evaluate(() => { localStorage.setItem('studyplan.v1', JSON.stringify({ lang: 'ar', onboarded: true, subjects: [], hours: 4, off: -1, done: {}, built: false, scores: [] })) });
  await f.goto(URL0 + '#focus'); await f.waitForTimeout(500);
  await f.click('#fStart'); await f.clock.fastForward('25:05'); await f.waitForTimeout(300);
  const fm = await f.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')).focusMin);
  check('25-minute focus session is logged', fm === 25, 'focusMin=' + fm);
  check('break starts after focus', (await f.textContent('#fPhase')).includes('استراحة'));
  await fctx.close();

  await D();
  // 13. mobile overflow in both languages, all views
  const m = await b.newPage({ viewport: { width: 375, height: 800 } }); const over = [];
  await m.goto(URL0); await m.waitForTimeout(800);
  for (const lang of ['ar', 'en']) {
    await m.evaluate(l => { const s = JSON.parse(localStorage.getItem('studyplan.v1') || '{}'); s.lang = l; s.onboarded = true; localStorage.setItem('studyplan.v1', JSON.stringify(s)) }, lang);
    for (const v of ['welcome', 'today', 'chat', 'lens', 'plan', 'focus', 'tutor', 'review', 'stats', 'grades']) { await m.goto(URL0 + '#' + v); await m.waitForTimeout(350); const w = await m.evaluate(() => document.documentElement.scrollWidth); if (w > 375) over.push(lang + ':' + v + '=' + w + ' ' + await m.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > 375.5 || b.left < -0.5) }).slice(0, 4).map(e => e.tagName + '#' + e.id + '.' + String(e.className).slice(0, 30) + '[' + Math.round(e.getBoundingClientRect().left) + ',' + Math.round(e.getBoundingClientRect().right) + ']').join('|'))) }
  }
  check('no horizontal overflow at 375px', over.length === 0, over.join(', '));

  await D();
  // 13b. a returning university student (from before this update) is invited to add their university
  const rctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const r = await rctx.newPage(); const rErr = [];
  r.on('pageerror', e => rErr.push(e.message));
  await r.goto(URL0); await r.waitForTimeout(400);
  await r.evaluate(() => localStorage.setItem('studyplan.v1', JSON.stringify({ lang: 'ar', onboarded: true, built: false, subjects: [{ id: 1, name: 'الإحصاء', date: '', diff: 1, ready: 0, ch: 6 }], profile: { name: 'أحمد', stage: 2, country: 'JO', major: 'علم البيانات' }, tutor: { level: 'uni' } })));
  await r.goto(URL0 + '#today'); await r.reload(); await r.waitForTimeout(900);
  check('returning university student sees the new "add your university" card on Today', await r.isVisible('#uniNudge') && (await r.textContent('#uniNudge')).includes('جامعتك'));
  await r.click('[data-nudge="go"]'); await r.waitForTimeout(500);
  check('the card opens only the university step (no name, no stage)', await r.isVisible('#oUniQ') && !(await r.isVisible('#oName')) && !(await r.isVisible('#onbDemo')));
  await r.fill('#oUniQ', 'ahliyya'); await r.waitForTimeout(600); await r.click('#oUniList button'); await r.waitForTimeout(500);
  await r.fill('#oMajQ', 'Data Science'); await r.waitForTimeout(500); await r.click('[data-ou="prog"]'); await r.click('#onbNext'); await r.waitForTimeout(900);
  check('then the courses of the official plan', (await r.$$('[data-pc]')).length === 59);
  await r.click('[data-pc="03007306"]'); await r.click('#onbNext'); await r.waitForTimeout(1000);
  const rs = await r.evaluate(() => JSON.parse(localStorage.getItem('studyplan.v1')));
  check("saving keeps the student's existing courses and marks the new one", rs.subjects.length === 1 && rs.subjects[0].name === 'الإحصاء' && rs.uni.st['03007306'] === 'n' && rs.uni.pid === 'data-science-and-artificial-intelligence');
  check('and opens the road to graduation in Progress', (await r.evaluate(() => location.hash)) === '#stats' && await r.isVisible('.bigpct'));
  await r.goto(URL0 + '#today'); await r.waitForTimeout(400);
  check('the card does not come back once the university is set', !(await r.isVisible('#uniNudge')));
  check('no errors for the returning student', rErr.length === 0, rErr.slice(0, 2).join(' | '));
  await rctx.close();

  // 13c. a browser that cannot run the model still gets the basic tools and can add a key
  const nctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); await nctx.addInitScript(() => { Object.defineProperty(window, 'Worker', { value: undefined, configurable: true }) });
  const n = await nctx.newPage(); const nErr = []; n.on('pageerror', e => nErr.push(e.message));
  await n.goto(URL0); await n.waitForTimeout(400);
  await n.evaluate(() => localStorage.setItem('studyplan.v1', JSON.stringify({ lang: 'ar', onboarded: true, subjects: [{ id: 1, name: 'الإحصاء', date: '2099-01-01', diff: 1, ready: 0, ch: 6 }], hours: 4, off: -1, done: {}, built: false, scores: [] })));
  await n.goto(URL0 + '#chat'); await n.reload(); await n.waitForTimeout(800);
  check('unsupported browser: chat falls back to basic mode', (await n.textContent('#chatMode')).includes('الأساسي'));
  await n.fill('#chatIn', 'كيف أستخدم البطاقات؟'); await n.click('#chatSend'); await n.waitForTimeout(300);
  check('unsupported browser: chat explains a tool with a formatted answer', (await n.$$('#chatLog .msg.bot >> nth=-1 >> h4')).length === 1 && (await n.$$('#chatLog .msg.bot >> nth=-1 >> li')).length >= 3);
  await n.goto(URL0 + '#tutor'); await n.waitForTimeout(400);
  check('unsupported browser: AI box explains and offers the optional key', (await n.textContent('#aiKeyBox')).includes('لا يدعم') && await n.isVisible('#aiKey'));
  await n.fill('#tNotes', LONG); await n.click('[data-mode="summary"]'); await n.waitForTimeout(300);
  check('unsupported browser: basic summary works', (await n.textContent('#tutorOut')).length > 100);
  await n.click('[data-mode="quiz"]'); await n.waitForTimeout(300);
  const bt = await n.$$eval('#quiz .q', fs => fs.map(f => f.dataset.qt));
  check('unsupported browser: the exact quiz from the file mixes types (choice, true/false, typed, matching)', bt.length >= 6 && ['mcq', 'tf', 'fill', 'match'].every(t => bt.includes(t)), bt.join(','));
  check('unsupported browser: no errors', nErr.length === 0, nErr.slice(0, 2).join(' | '));
  await nctx.close();

  // 13d. service worker: cross-origin isolation for multi-threaded AI, and updates never delete the downloaded model
  const sctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const sp = await sctx.newPage(); const sErr = [];
  sp.on('pageerror', e => sErr.push(e.message)); sp.on('console', m => { if (m.type() === 'error') sErr.push(m.text()) });
  await sp.goto(URL0); await sp.evaluate(() => navigator.serviceWorker.ready); await sp.reload(); await sp.waitForTimeout(800);
  check('controlled page is cross-origin isolated (threads for the CPU model)', await sp.evaluate(() => crossOriginIsolated === true && !!navigator.serviceWorker.controller));
  await sp.evaluate(() => caches.open('transformers-cache').then(c => c.put('https://huggingface.co/x/decoder_model_merged_q4.onnx', new Response('model'))));
  const before = await sp.evaluate(() => caches.keys());
  await fetch(URL0 + '__bump');
  await sp.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); await new Promise(ok => { if (r.installing || r.waiting) navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }); else ok(); setTimeout(ok, 4000) }) });
  const after = await sp.evaluate(async () => { for (let i = 0; i < 50; i++) { const k = await caches.keys(); if (k.includes('younis-bumped') && !k.some(x => /^younis-[0-9a-f]{10}$/.test(x))) return k; await new Promise(r => setTimeout(r, 200)) } return caches.keys() });
  check('a new version replaces our cache but keeps the downloaded model', after.includes('transformers-cache') && after.includes('younis-bumped') && !after.some(k => before.includes(k) && /^younis-[0-9a-f]{10}$/.test(k)), before.join(',') + ' -> ' + after.join(','));
  check('no errors with the service worker in control', sErr.length === 0, sErr.slice(0, 2).join(' | '));
  await sctx.close();

  // 14. accessibility (axe) on landing and app views
  const actx = await b.newContext({ bypassCSP: true, viewport: { width: 1280, height: 900 } }); const a = await actx.newPage();
  await a.goto(URL0); await a.waitForTimeout(800); const axeOut = [];
  for (const v of ['welcome', 'today', 'chat', 'lens', 'plan', 'focus', 'tutor', 'review', 'stats', 'grades']) {
    if (v === 'today') await a.evaluate(() => { const s = JSON.parse(localStorage.getItem('studyplan.v1') || '{}'); s.onboarded = true; localStorage.setItem('studyplan.v1', JSON.stringify(s)) });
    await a.goto(URL0 + '#' + v); await a.waitForTimeout(500);
    const r = await a.evaluate(AXE + ';axe.run(document,{resultTypes:["violations"]}).then(r=>r.violations.filter(v=>v.impact==="serious"||v.impact==="critical").map(v=>v.id+"("+v.nodes.length+")"))');
    if (r.length) axeOut.push(v + ': ' + r.join(','));
  }
  await a.evaluate(() => { const s = JSON.parse(localStorage.getItem('studyplan.v1') || '{}'); s.onboarded = true; s.subjects = s.subjects || []; s.profile = { stage: 2 }; s.uni = {}; s.uniNudgeOff = false; localStorage.setItem('studyplan.v1', JSON.stringify(s)) });
  await a.goto(URL0 + '#today'); await a.reload(); await a.waitForTimeout(600); await a.click('[data-nudge="go"]'); await a.waitForTimeout(900);
  await a.fill('#oUniQ', 'ahliyya'); await a.waitForTimeout(500);
  const ro = await a.evaluate(AXE + ';axe.run(document.getElementById("onb"),{resultTypes:["violations"]}).then(r=>r.violations.filter(v=>v.impact==="serious"||v.impact==="critical").map(v=>v.id+"("+v.nodes.length+")"))');
  if (ro.length) axeOut.push('onboarding university step: ' + ro.join(','));
  check('no serious/critical accessibility issues', axeOut.length === 0, axeOut.join(' | '));
  await b.close(); srv.close();
  console.log(results.join('\n')); console.log('\n' + (results.length - failures) + '/' + results.length + ' passed');
})();
