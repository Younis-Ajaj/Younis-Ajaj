# Security policy: Younis (يونس)

## How the site is protected

- **No server, no database, no accounts.** The site is static files on GitHub Pages. There is no login, no admin panel and no database for an attacker to break into.
- **Student data stays on the student's device.** Plans, cards, results and profile live in the browser's `localStorage` and are never sent anywhere. Backups are files the student downloads.
- **Content Security Policy.** Every page sets a strict CSP: scripts load only from the site itself (`script-src 'self'`, no inline scripts, no `eval`), no plugins (`object-src 'none'`), no form submissions to other sites, `base-uri 'none'`, and insecure requests are upgraded to HTTPS. `'wasm-unsafe-eval'` is allowed so the on-device model's WebAssembly can compile; it does not allow JavaScript `eval`.
- **No third-party code.** pdf.js 3.11.174, JSZip 3.10.1, the official Anthropic TypeScript SDK 1.12.0, and the AI runtime (Transformers.js 4.3.2 bundled into `docs/js/ai-worker.js`, ONNX Runtime Web in `docs/vendor/ort`) are self-hosted with their licences, and the fonts are self-hosted in `docs/fonts`. pdf.js runs with `isEvalSupported: false`. `connect-src` allows only two outside destinations: huggingface.co and its CDN (`*.hf.co`) to download the open model's weight files, pinned to a fixed commit, and api.anthropic.com, used only if a student adds their own key.
- **Free AI runs on the device.** By default every AI feature uses an open model (Qwen3.5, Apache-2.0) inside a Web Worker in the student's browser. Questions, files and photos are processed locally and sent nowhere. The model is downloaded once from Hugging Face (on mobile data the student is asked first) and kept in the browser's Cache Storage. Site updates never delete it, and the student can remove it from the Tutor page. The service worker sets cross-origin isolation headers (COOP/COEP) so the CPU path can use several threads; every resource is same-origin or fetched with CORS.
- **Optional Claude key.** A student may add their own Claude key for deeper answers. It is kept only in that browser (session storage, or local storage if the student ticks "remember"), is sent only to api.anthropic.com, is never written into backups, and is removed by "Erase all my data". Only with a key do course text, mistakes and progress numbers leave the device, and only to Anthropic.
- **No tracking.** No analytics, ads or cookies. `referrer` is set to `no-referrer`.
- **Clickjacking.** The site breaks out of frames that try to embed it.
- **Safe rendering.** Everything a user types or imports, and everything an AI model returns, is escaped before it is shown (the Markdown renderer escapes first, then adds formatting). Uploaded files are capped at 25 MB and backups at 5 MB; file reading happens in the browser.
- **Camera and photos (Lens).** The camera starts only when the student presses "Open camera", and stops when they leave the page or hide the tab. Photos and translated files stay in the page's memory and are never written to storage. With the free model they are analysed on the device; with the optional key they go straight to Anthropic when the student presses Analyse or Translate. Limits: 5 photos, 40 scanned pages, 200,000 characters per translation.
- **University data.** The university list (`docs/data/unis/`, Hipo dataset, MIT licence) and the verified study plans (`docs/data/catalog/`, scraped from the universities' official websites with `younis-study/tools/fetch_aau.py`) are static files served from the site itself.
- **AI web search.** "Search the university's site" runs Anthropic's server-side web search restricted to that university's own domain (`allowed_domains`). The returned JSON is validated (lengths, numbers, `https`-only links), shown as escaped text with its sources, and labelled for the student to check. Content from web pages can never run code or trigger actions.
- **HTTPS.** GitHub Pages serves the site over HTTPS.

## Owner checklist

1. Turn on two-factor authentication for the GitHub account.
2. In the repository's Settings → Pages, keep **Enforce HTTPS** ticked.
3. Protect the publishing branch (Settings → Branches) so only reviewed changes go live.
4. Change the site only through `younis-study/` and rebuild with `python3 younis-study/build_web.py`.
5. Before publishing a change, run the checks: `cd younis-study && npm install && node tools/build_ai.mjs && python3 build_web.py && node tests/e2e.js` (111 checks, including CSP, accessibility, phone layout, time zones, camera-photo analysis, translation, university selection in onboarding, returning students, the free AI and service-worker updates), and `node tests/local-model.js` to run the real model.

## Reporting a problem

Open a private security advisory in this repository (Security → Advisories → Report a vulnerability). Please do not post security issues publicly.
