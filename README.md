<div align="center">

# Younis Ajaj

**Data Science & AI student · I build real AI products that people use**

Al-Ahliyya Amman University · Amman, Jordan

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![Java](https://img.shields.io/badge/Java-ED8B00?style=flat-square&logo=openjdk&logoColor=white)
![SQL](https://img.shields.io/badge/SQL-336791?style=flat-square&logo=postgresql&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![Git](https://img.shields.io/badge/Git-F05032?style=flat-square&logo=git&logoColor=white)
![Claude API](https://img.shields.io/badge/Claude_API-191919?style=flat-square&logo=anthropic&logoColor=white)
![Hugging Face](https://img.shields.io/badge/Hugging_Face-FFD21E?style=flat-square&logo=huggingface&logoColor=black)

</div>

---

## About me

I'm a second-year **Data Science & Artificial Intelligence** student. I learn by shipping: I turn what I study in machine learning, data and software engineering into products that solve a real problem, then test them like production software.

**Focus:** machine learning · LLM-powered applications · data analysis · clean, tested code

---

## Featured project

### [Younis (يونس): smart study platform](younis-study/)

**Live:** https://younis-ajaj.github.io/Younis-Ajaj/

A free, Arabic-first exam-preparation platform for school and university students, with **free AI for every student**: an open model runs inside the browser, so there is no API key, no subscription and no server cost. Each student picks their university and major, builds their own plan, then studies with an AI assistant, a focus room and spaced review.

<img src="younis-study/assets/landing.png" alt="Younis study platform" width="100%">

- **Personal study plan:** a scheduling algorithm spreads study hours by difficulty and exam date, reschedules missed work, and exports to Google Calendar.
- **Free on-device AI:** every AI feature runs on Qwen3.5 (Apache-2.0) from Hugging Face inside the browser, with Transformers.js in a Web Worker: WebGPU when there is a graphics card, multi-threaded WebAssembly otherwise (cross-origin isolation set by the service worker). One cached download, then offline. A 2B "better" model on GPUs, and the student's own Claude key as an optional upgrade.
- **Ask Younis:** a chat assistant that knows the student's plan, exams and university, with tutoring instructions for clear, step-by-step answers.
- **AI tutor:** explanations, mind maps, timed quizzes, auto flashcards and Feynman-style grading, plus a weekly AI report and mistake analysis.
- **Younis Lens:** snap a problem, page or diagram and get a step-by-step solution, an explanation, an exact transcription or flashcards, with the free vision model (or Claude vision, with images resized to its exact resolution budget).
- **File translation:** PDF, Word, PowerPoint, photos and scanned PDFs translated part by part into 18 languages, with a Word download built from scratch (Office Open XML).
- **University and major inside onboarding + graduation tracker:** 10,000+ universities from an open dataset, 53 official degree plans scraped from Al-Ahliyya Amman University's website (Python, BeautifulSoup); students pick this semester's courses straight from their official plan, and a prerequisite-aware tracker in Progress suggests next semester's courses.
- **Smart insights:** a readiness index per course and recommendations drawn from the student's real activity.
- **Engineering:** no backend, and data stays in the browser, including the AI. Strict Content Security Policy, self-hosted libraries, fonts and AI runtime, model weights pinned to a fixed revision, and offline support as an installable PWA. 122 automated end-to-end checks (Playwright, axe) with a mocked Claude API and a stand-in model worker, plus a real-model test that downloads and runs the actual model in Chromium (12/12 on the live site, including photo reading and offline use). Lighthouse on the live site: desktop 100 in all four categories, mobile 96 performance and 100 in the rest.

**Stack:** JavaScript · HTML/CSS · Transformers.js · ONNX Runtime Web (WebGPU / WebAssembly) · Qwen3.5 · Anthropic TypeScript SDK (optional) · Python (BeautifulSoup) · pdf.js · JSZip · esbuild · Playwright · GitHub Pages

📘 [How each feature was built (practical guide, Arabic)](younis-study/GUIDE.md)

---

## Skills

| Area | Tools |
|---|---|
| Languages | Python, Java, SQL, JavaScript, HTML/CSS |
| AI & data | On-device inference (Transformers.js, ONNX Runtime Web, WebGPU, quantized models), LLM and vision integration (Claude API), prompt design, tool use (web search), web scraping and data pipelines, data analysis (learning), machine learning (learning) |
| Engineering | Git & GitHub, GitHub Pages, automated testing (Playwright), accessibility (axe), web security (CSP) |

## Currently learning

Machine learning foundations · data analysis with Python · algorithms · object-oriented programming

## Open to

Internships and student roles in **data science, machine learning and AI engineering**.

---

<div align="center">

يونس أبو عجاج · طالب علم البيانات والذكاء الاصطناعي · أبني منتجات ذكاء اصطناعي حقيقية

</div>
