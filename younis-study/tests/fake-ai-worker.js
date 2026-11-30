// Stand-in for docs/js/ai-worker.js in the end-to-end tests: same message protocol, canned answers,
// so the suite checks the whole app side (download bar, streaming, stop, JSON) without a 700 MB download.
// The real model is exercised separately by tests/local-model.js.
let current = 0, stopped = false;
const wait = ms => new Promise(r => setTimeout(r, ms));
function textOf(messages) {
  return messages.map(m => typeof m.content === "string" ? m.content : m.content.map(p => p.text || "[image]").join(" ")).join("\n");
}
function answer(messages, images) {
  const all = textOf(messages);
  if (all.includes("mind map")) return JSON.stringify({ center: "الفرضيات", branches: [{ title: "فرضية العدم", children: ["H0", "رفض"] }, { title: "الدلالة", children: ["alpha"] }, { title: "القيمة الاحتمالية", children: ["p-value"] }, { title: "الأخطاء", children: ["النوع الأول", "النوع الثاني"] }] });
  if (all.includes("varied quiz") || all.includes('"type":"mcq"')) return "```json\n" + JSON.stringify({ questions: [
      { type: 'mcq', q: 'ما مستوى الدلالة الشائع؟', options: ['0.05', '0.5', '5', '50'], answer: 0, why: 'الأكثر استخداماً' },
      { type: 'mcq', q: 'ماذا تعني H0؟', options: ['البديلة', 'فرضية العدم', 'العينة', 'المجتمع'], answer: 1, why: 'تعريف' },
      { type: 'tf', q: 'نرفض فرضية العدم إذا كانت القيمة الاحتمالية أصغر من مستوى الدلالة.', answer: true, why: 'قاعدة القرار' },
      { type: 'fill', q: 'احتمال رفض فرضية عدم صحيحة يسمى خطأ من النوع ____.', answer: 'الأول', why: 'تعريف' },
      { type: 'match', q: 'صِل كل رمز بمعناه', pairs: [['H0', 'فرضية العدم'], ['H1', 'الفرضية البديلة'], ['α', 'مستوى الدلالة']], why: '' },
      { type: 'order', q: 'رتّب خطوات اختبار الفرضيات', items: ['صياغة الفرضيات', 'اختيار مستوى الدلالة', 'حساب الإحصاءة', 'اتخاذ القرار'], why: '' },
      { type: 'short', q: 'ما الفرق بين الخطأ من النوع الأول والثاني؟', answer: 'الأول رفض فرضية صحيحة والثاني قبول فرضية خاطئة', keys: ['رفض', 'قبول'], why: '' }] }) + "\n```";
  if (all.includes("Create up to 12 flashcards")) return JSON.stringify({ cards: [{ q: "ما ناتج 6×7؟", a: "42" }] });
  if (all.includes("professional academic translator")) return "ترجمة مجانية على الجهاز";
  return "شرح من النموذج المجاني على جهازك." + (images ? " [صور: " + images + "]" : "");
}
self.onmessage = async ({ data }) => {
  if (data.type === "load") {
    const total = 700 * 1048576;
    for (let i = 1; i <= 5; i++) { await wait(120); self.postMessage({ type: "progress", loaded: total * i / 5, total }); }
    self.postMessage({ type: "ready", device: "wasm", dtype: "q4", threads: self.crossOriginIsolated ? 4 : 1 });
  } else if (data.type === "gen") {
    current = data.id; stopped = false;
    const text = answer(data.messages, (data.images || []).length);
    const parts = [text.slice(0, Math.ceil(text.length / 3)), text.slice(Math.ceil(text.length / 3), Math.ceil(2 * text.length / 3)), text.slice(Math.ceil(2 * text.length / 3))];
    let out = "";
    for (const t of parts) { if (stopped) break; await wait(60); out += t; self.postMessage({ type: "tok", id: data.id, text: t }); }
    self.postMessage({ type: "done", id: data.id, text: out, truncated: false });
    current = 0;
  } else if (data.type === "stop") { if (data.id === current) stopped = true; }
};
