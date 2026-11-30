window.IS_WEB_SITE=true;
T.ar.feats=T.ar.feats.slice(); T.ar.feats[3]=["اسأل يونس","مساعد محادثة يعرف خطتك وامتحاناتك ويجيب عن أسئلتك الدراسية بذكاء اصطناعي مجاني يعمل على جهازك، بلا مفتاح ولا اشتراك."]; T.ar.feats[4]=["اختبار من ملفك","أسئلة إكمال فراغ تُولَّد من ملفك، تُصحَّح فوراً وتذهب أخطاؤك إلى دفترك."];
T.en.feats=T.en.feats.slice(); T.en.feats[3]=["Ask Younis","A chat assistant that knows your plan and exams and answers your study questions with free AI that runs on your device: no key, no subscription."]; T.en.feats[4]=["Quizzes from your file","Fill-in-the-blank questions built from your file, graded instantly, with mistakes sent to your notebook."];
Object.assign(T.ar,{l_sub:"خطة مذاكرة يوماً بيوم تُبنى على موادك أنت، غرفة تركيز بأصوات هادئة، ملخصات واختبارات من ملفاتك، ومراجعة تثبّت المعلومة حتى يوم الامتحان.",tutorLede:"ارفع ملفات مادتك أو اكتب الموضوع، واختر طريقة الدراسة: شرح، تلخيص، خريطة ذهنية، اختبار بتوقيت، بطاقات، أو طريقة فاينمان. المعلّم الذكي مفعّل مجاناً ويعمل داخل متصفحك، فلا تغادر ملفاتك جهازك."});
Object.assign(T.en,{l_sub:"A day-by-day study plan built on your own courses, a calm focus room, summaries and quizzes from your files, and review that makes it stick until exam day.",tutorLede:"Upload your course files or type a topic, then pick how to study: explanation, summary, mind map, timed exam, flashcards or the Feynman check. The AI tutor is on for free and runs inside your browser, so your files never leave your device."});
Object.assign(T.ar,{
 title:"يونس | منصة المذاكرة الذكية",
 l_t4:"يعمل بدون إنترنت بعد أول زيارة",
 webAI:"جرّب المعلّم الذكي الكامل على نسخة Claude",
 tutorOff:"المعلّم في هذا الموقع يعمل بخوارزمية تحليل نصوص داخل متصفحك، بلا إرسال ملفاتك إلى أي خادم: ارفع ملف مادتك لتحصل على أهم جمله واختبار منه.",
 faqs:[["هل الموقع مجاني؟","نعم، بالكامل وبلا إعلانات ولا تسجيل، والذكاء الاصطناعي مجاني أيضاً: لا مفتاح ولا اشتراك."],["كيف يعمل الذكاء الاصطناعي مجاناً؟","يشغّل يونس نموذج Qwen3.5 المفتوح المصدر من Hugging Face داخل متصفحك. يُحمَّل مرة واحدة (نحو 700 م.ب) ثم يعمل فوراً وحتى بدون إنترنت، وعلى الأجهزة الحديثة يستخدم كرت الشاشة فيكون أسرع. ولإجابات أعمق تستطيع إضافة مفتاح Claude الخاص بك من صفحة «المعلّم» (اختياري)."],["أين تُحفظ بياناتي؟ وهل يراها غيري؟","تُحفظ في متصفحك على جهازك فقط، ولا يراها أحد غيرك، ولا تُرسل إلى أي خادم: حتى الذكاء الاصطناعي يعمل على جهازك. فقط إن أضفت مفتاح Claude الاختياري يُرسل ما تطلب تحليله إلى Anthropic مباشرة. نزّل نسخة احتياطية من صفحة «إنجازي» لتنقلها إلى جهاز آخر."],["هل يعمل بدون إنترنت؟","نعم، بعد أول زيارة يعمل الموقع بدون اتصال، ويمكنك تثبيته على شاشة جوالك كتطبيق."],["هل يناسب طلاب المدارس؟","نعم، فيه مسار للمدرسة وللتوجيهي والثانوية العامة، ومسار للجامعة."],["هل مواقيت الصلاة دقيقة؟","هي حسابات فلكية تقريبية قد تختلف دقائق عن التقويم الرسمي في بلدك، وتستطيع إيقافها في أي وقت."],["هل تُحفظ صوري وملفاتي التي أترجمها؟","لا. تُقرأ وتُحلَّل داخل متصفحك بالنموذج المجاني، ولا تُرسل إلى أي خادم إلا إن فعّلت مفتاح Claude الاختياري. أما خطط الجامعات الموثّقة فمأخوذة من المواقع الرسمية، وقائمة الجامعات من قاعدة بيانات مفتوحة."]]
});
Object.assign(T.en,{
 title:"Younis | Smart study platform",
 l_t4:"Works offline after your first visit",
 webAI:"Try the full AI tutor on the Claude version",
 tutorOff:"The tutor on this site runs a text-analysis algorithm inside your browser, without sending your files to any server: upload your course file to get its key sentences and a quiz from it.",
 faqs:[["Is it free?","Yes, completely, with no ads and no sign-up, and the AI is free too: no key, no subscription."],["How can the AI be free?","Younis runs the open-source Qwen3.5 model from Hugging Face inside your browser. It downloads once (about 700 MB), then starts instantly and works even offline; on recent devices it uses your graphics card and is faster. For deeper answers you can add your own Claude key on the Tutor page (optional)."],["Where is my data kept? Can others see it?","Only in your browser on your device, and nobody else can see it. Nothing is sent to a server: even the AI runs on your device. Only if you add the optional Claude key does what you ask it to analyse go straight to Anthropic. Download a backup from Progress to move it to another device."],["Does it work offline?","Yes. After your first visit it works without a connection, and you can install it on your phone's home screen."],["Does it work for school students?","Yes. There's a track for school and the final school year, and one for university."],["Are prayer times exact?","They're approximate astronomical calculations that can differ by a few minutes from your country's official calendar, and you can turn them off any time."],["Are the photos and files I translate kept?","No. They're read and analysed inside your browser by the free model, and sent nowhere unless you turn on the optional Claude key. Verified university plans come from the official websites, and the university list from an open dataset."]]
});
T.ar.feats=T.ar.feats.concat([
 ["عدسة يونس","صوّر مسألة أو صفحة أو مخططاً، فيحلّها خطوة بخطوة أو يشرحها أو يستخرج نصها، ويحوّلها إلى بطاقات مراجعة."],
 ["ترجمة دقيقة لملفاتك","ارفع PDF أو Word أو عرضاً أو صورة، فيُترجم كاملاً مع الحفاظ على العناوين والجداول، وتنزّله ملف Word."],
 ["جامعتك وتخصصك من أول خطوة","عند «ابدأ الآن» تختار جامعتك من أكثر من 10 آلاف جامعة وتخصصك، فتظهر لك مواد خطتك الرسمية لتختار منها مواد فصلك."],
 ["طريقك إلى التخرج","في «إنجازي» علّم ما نجحت فيه، فتعرف ساعاتك المتبقية والمواد المتاحة لك في الفصل القادم."]
]);
T.en.feats=T.en.feats.concat([
 ["Younis Lens","Snap a problem, page or diagram: it solves it step by step, explains it, transcribes it, or turns it into flashcards."],
 ["Accurate file translation","Upload a PDF, Word file, slides or a photo; it is translated in full, headings and tables kept, and you can download it as Word."],
 ["Your university and major from step one","When you start, pick your university from over 10,000 and your major, and the courses of your official plan appear for you to choose this semester's."],
 ["Your road to graduation","In Progress, mark what you've passed to see the hours you have left and which courses you can take next semester."]
]);
