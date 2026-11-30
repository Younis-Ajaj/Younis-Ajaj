// Stand-in for docs/js/ai-worker.js in the end-to-end tests: same message protocol, canned answers,
// so the suite checks the whole app side (download bar, streaming, stop, JSON) without a 700 MB download.
// The real model is exercised separately by tests/local-model.js.
let current = 0, stopped = false;
const wait = ms => new Promise(r => setTimeout(r, ms));
function textOf(messages) {
  return messages.map(m => typeof m.content === "string" ? m.content : m.content.map(p => p.text || "[image]").join(" ")).join("\n");
}
function answer(messages, images, prefill) {
  const all = textOf(messages);
  if (all.includes("mind map")) return JSON.stringify({ center: "الفرضيات", branches: [{ title: "فرضية العدم", children: ["H0", "رفض"] }, { title: "الدلالة", children: ["alpha"] }, { title: "القيمة الاحتمالية", children: ["p-value"] }, { title: "الأخطاء", children: ["النوع الأول", "النوع الثاني"] }] });
  if (all.includes("ترجم إلى العربية الفصحى")) return "فرضية العدم: الادعاء الذي يفترض عدم وجود فرق أو أثر ويختبر إحصائياً\n**الفرضية البديلة**: الادعاء الذي يقترح وجود فرق أو أثر حقيقي في المجتمع\n- مستوى الدلالة: أقصى احتمال مقبول لرفض فرضية العدم وهي صحيحة\nالقيمة الاحتمالية: احتمال الحصول على نتائج بهذا التطرف بافتراض صحة فرضية العدم\nالخطأ من النوع الأول: رفض فرضية العدم وهي صحيحة في الواقع\nالخطأ من النوع الثاني: قبول فرضية العدم وهي خاطئة في الواقع\nالمصطلح: تعريفه الدقيق في جملة واحدة\nالخطوات:\n1. صياغة فرضية العدم والفرضية البديلة\n2. اختيار مستوى الدلالة\n3. حساب إحصاءة الاختبار والقيمة الاحتمالية\n4. اتخاذ القرار برفض فرضية العدم أو عدم رفضها";
  if (all.includes("Translate this study course and topic to English")) return "Statistics | Hypothesis testing";
  if (all.includes("6 most important terms") && prefill && /\n5\. $/.test(prefill)) return "Type I error: rejecting a true null hypothesis\n6. Type II error: keeping a false null hypothesis\nSTEPS\n1. Other";
  if (all.includes("6 most important terms")) return "# Statistics - Topic: Hypothesis testing\n**Terms:**\n*   **Null hypothesis ($H_0$):** the claim of no effect that is tested; it is the default.\nAlternative hypothesis: the claim of a real effect\nSignificance level: the accepted probability of a type I error\nP-value: the probability of results this extreme if the null is true\nSTEPS\n1. State the hypotheses\n2. Choose the significance level\n3. Compute the test statistic\n4. Decide";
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
    const text = answer(data.messages, (data.images || []).length, data.prefill);
    const parts = [text.slice(0, Math.ceil(text.length / 3)), text.slice(Math.ceil(text.length / 3), Math.ceil(2 * text.length / 3)), text.slice(Math.ceil(2 * text.length / 3))];
    let out = "";
    for (const t of parts) { if (stopped) break; await wait(60); out += t; self.postMessage({ type: "tok", id: data.id, text: t }); }
    self.postMessage({ type: "done", id: data.id, text: out, truncated: false });
    current = 0;
  } else if (data.type === "stop") { if (data.id === current) stopped = true; }
};
