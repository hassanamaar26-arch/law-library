# law-library — notes for Claude
Unified study app «المكتبة القانونية — محمد الزمو»: 13 Iraqi law subjects (umada = القضاء الإداري منهج لجنة العمداء, added Dec 2026; old qada kept). Read SPEC.md and PLAN.md first.

Commands: `npm test` · `npm run typecheck` · `npm run build` (web/PWA → dist) · `npm run build:app` (APK web bundle → dist-app, no service worker) · `node e2e/shots.mjs <url> shots` (screenshots + print PDF; uses /usr/bin/google-chrome).

Rules:
- Talk to Hasan in Iraqi Arabic; keep English terms on their own lines/tables.
- Milestones in PLAN.md, one at a time; tests first; evidence before "done"; stop for approval after each.
- Content ids are stable (`subject:lesson[:i]`); never renumber.
- Never edit legal text silently; never push to the 12 source repos.
- Ask before new dependencies.
- Router is HashRouter (GitHub Pages sub-path + APK).
- Printing: web = window.print() / hidden iframe; APK = @capgo/capacitor-printer (printWebView / printHtml with embedded Amiri).
- Print screen (#/print, M11): a list of parts (subject · kind · lessons · chosen pages) in settings key `printBasket`. Pages are split *before* printing by `src/print/paginate.ts` (measured in a hidden shadow root, `src/print/layout.ts`) inside fixed A4 boxes (`src/print/book.ts`, @page margin 0), so preview = paper. paginate tests run in real Chrome (TypeScript transpile + Playwright, no jsdom). `window.__printSink` / `__pdfSink` are the e2e seams; e2e/print-studio.mjs checks PDF pages = chosen pages, no overflow, and that the app PDF matches the preview.
- APK printing never hands HTML to the printer add-on any more: its printHtml re-lays the page out in a hidden WebView with its own fonts/paper/margins (Hasan's bug, Dec 2026). Phone = pages split by the app → drawn as JPEG (SVG foreignObject → canvas, `src/print/raster.ts`) → our own PDF (`src/print/pdf.ts`) → Printer.printFile. Applies to the print screen and the in-lesson print sheet. «احفظ PDF» shares the same file.
- Print sizes (`src/print/density.ts`): normal / compact / dense — class `d-*` on `.pl-doc` (+ `.pg` margins); compact sizes run lessons on. Dense ≈ 440 words a page (booklet density); a whole subject is still bigger than its booklet because the app text is an expanded explanation. Text parts may leave out box kinds (`stripBoxes`, PrintItem.omit). Lesson pictures are `loading="lazy"`: the measuring copy must make them eager (`imagesReady`), or the layout of a subject with pictures never finishes. `e2e/print-density.mjs <url> <ids>` prints page counts per size.
- Essay questions (M12, Dec 2026 — the written exam is essay-style again): authored in `sources/essays/<id>.json` (keys e1… per lesson, never reused); `tools/import/essays.ts` rejects any quote not found verbatim (letters only, normalized) in the lesson and any answer/point whose content words are not in its quotes (function words ignored). `LINT=<id> npx vitest run tools/import/essays-lint.test.ts` lists every problem. Types: def/enum/explain/compare/discuss/blank (compare prompts start «قارن بين»); enum + blank auto-checked (`src/features/essays/check.ts`), the rest self-rated (عرفته / نصّه / ما عرفته); not «عرفته» → mistakes bank (attempt mode `essay`). Print kinds `essays` / `essays-answers` = exam sheet grouped by type. Done: ithbat (168), dawli (236), bahth (145), uqubat (175), mawarith (110), uqud (231), muhamat (167), sharikat (183), mahkama (168), usul (373), umada (224), qada (374), murafaat (409). Counts in verify.test ESSAYS. e2e/essays.mjs.
- Content: `npm run import` rebuilds content/ (committed) and public/img/ (generated, ignored) from sources/ + src/vendor/. Never hand-edit content/; CI fails if content/ differs from a fresh import. `tools/import/verify.test.ts` recounts everything from the sources.
- Source fixes made by the importer: empty or label-only trap/mnem cards (qada, murafaat, usul: 50) are refilled from the text after their box in the same lesson.
- uqubat: 6 tables in 3 lessons were raw «| a | b |» text in the source; `tools/import/fixups.ts` turns them into tables (layout only).
- Reader: a lesson counts as read at 95% scroll (`COMPLETE_AT`); quiz scores are separate (M4).
- DB versions: v1 (M2) → v2 (M5, fsrs lessonId/introduced) → v3 (M8, activity). Each bump has an upgrade test in src/data/db.test.ts.
- Backup = all Dexie tables as JSON (`src/features/settings/backup.ts`); import replaces everything in one transaction. APK export uses @capacitor/filesystem + @capacitor/share (approved M9).
- Fonts: Amiri is declared in src/styles/app.css with an Arabic-only unicode-range (its brackets do not mirror in RTL → «)405(»); never import @fontsource/amiri css. Same rule in print (printDoc.ts). Guarded by src/styles/fonts.test.ts.
- e2e scripts in e2e/ run against `vite preview` on :4173 with system Chrome; `e2e/overflow.mjs` fails if any screen is wider than 360 px.
- Security: lesson/extras HTML is shown with innerHTML, so `tools/import/guard.ts` makes the import fail on script-like markup; index.html has a strict CSP (no inline scripts). Keep it that way.
- Stemmer (`src/lib/arabic.ts`) repeats prefix removal until stable; the search screen splits the already-tokenized query only once. Changing it means `npm run import`.
- Exam submit, guided locks (`useGuided`, enforced in reader + quiz, not only the list), restore (confirm + undo) — see M10 tests in src/breakit/ and e2e/m10-fixes.mjs.
- e2e/breakit.mjs (bad routes, hostile search, offline), e2e/m10-fixes.mjs and e2e/print-studio.mjs must pass before a release.
