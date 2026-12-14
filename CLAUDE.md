# law-library — notes for Claude
Unified study app «المكتبة القانونية — محمد الزمو»: 12 Iraqi law subjects. Read SPEC.md and PLAN.md first.

Commands: `npm test` · `npm run typecheck` · `npm run build` (web/PWA → dist) · `npm run build:app` (APK web bundle → dist-app, no service worker) · `node e2e/shots.mjs <url> shots` (screenshots + print PDF; uses /usr/bin/google-chrome).

Rules:
- Talk to Hasan in Iraqi Arabic; keep English terms on their own lines/tables.
- Milestones in PLAN.md, one at a time; tests first; evidence before "done"; stop for approval after each.
- Content ids are stable (`subject:lesson[:i]`); never renumber.
- Never edit legal text silently; never push to the 12 source repos.
- Ask before new dependencies.
- Router is HashRouter (GitHub Pages sub-path + APK).
- Printing: web = window.print() / hidden iframe; APK = @capgo/capacitor-printer (printWebView / printHtml with embedded Amiri).
