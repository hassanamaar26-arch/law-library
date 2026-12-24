# PLAN — law-library (no code yet)

## Structure
```
law-library/
  tools/import/            one importer per source format → normalized JSON
    shared-md.ts           9 apps (lessons md + quiz json + why json)
    penal.ts               penal-special content.js
    uqud.ts                uqud-study md + bank.json (reuses its parse.ts)
    mawarith.ts            mawarith-study md
    links.ts               link extraction + candidates
    search-index.ts        MiniSearch index per subject
    verify.ts              counts + invariants (runs in CI)
  sources/                 read-only snapshot of the 12 repos' content (git, for re-import)
  content/<subject>/       lessons.json, questions.json, cards.json, extras.json, index.json
  content/links.json       reviewed cross-subject links
  public/img/<subject>/    infographic images
  src/
    app/                   router, layout, bottom nav, theme tokens
    features/home | subject | reader | quiz | review | exam | search | mistakes | progress | print | backup | settings
    tools/mawarith | takyeef | which-contract | daily-case
    data/content.ts        lazy loader: loadSubject(id) → cached Promise
    data/db.ts             Dexie schema + migrations
    data/fsrs.ts           ts-fsrs wrapper
    lib/arabic.ts          normalise(), bidi helpers, Baghdad day key
  android/                 Capacitor project
  e2e/                     Playwright screenshots + flows
```

## Schema (IndexedDB, Dexie v1)
| table | key | indexes | constraints |
|---|---|---|---|
| progress | lessonId | subject, completedAt | readPct 0–100, quizBest 0–100 |
| attempts | ++id | questionId, subject, [mode+sessionId], at | unique [sessionId+questionId] → no double record |
| mistakes | questionId | subject, cleared | timesWrong ≥ 1 |
| fsrs | cardId | due, subject | one row per card |
| exams | sessionId | status, startedAt | status ∈ running/done; questions list frozen at start |
| settings | key | — | guided:<subject> bool, fontSize, lastLesson |
All ids come from content and are stable across releases. Every write that touches two
tables (answer → attempts + mistakes) is one Dexie transaction.

## Data flow
open app → shell renders (no content) → home reads subjects.json (tiny) + user stats from Dexie
→ tap subject → loadSubject(id) fetches content/<id>/*.json (service-worker cached)
→ reader/quiz write to Dexie → stats recomputed from Dexie (no duplicated counters).
Search: first tap loads the 12 per-subject indexes in the background, merges results.

## Milestones (each ends green: tests + typecheck + build, with evidence)
| # | Milestone | Proves |
|---|---|---|
| M0 | Repo, skeleton, CI, Pages deploy of an empty shell; **print spike** (one lesson printed from web + APK on a real phone) | toolchain + riskiest platform feature |
| M1 | Importers for all 12 subjects + verify.ts (counts match sources) | content is complete and valid |
| M2 | Design tokens + Home + Subject page (real data, lazy loading) | look matches canvas, perf budget |
| M3 | Reader (boxes, tables, images, outline, font size, focus, resume position) | reading quality |
| M4 | Lesson quiz + mistakes bank + guided mode | core learning loop, double-tap safety |
| M5 | FSRS review + comprehensive exam (resume after kill) | retention features |
| M6 | Global search + reviewed cross-subject links | discovery |
| M7 | Subject tools (mawarith solver, takyeef, which-contract, daily case) | reuse of existing code |
| M8 | Progress page + backup export/import | user data safety |
| M9 | Print (all scopes) + APK release pipeline | deliverables |
| M12 | Essay questions (written exam): 6 types incl. «قارن بين», grounded answers, self-rating + auto-check, mistakes, print sheet | engine; done: ithbat 168, dawli 236, bahth 145, uqubat 175, mawarith 110, uqud 231, muhamat 167, sharikat 183, mahkama 168, usul 373, umada 224, qada 374, murafaat 409; all subjects written |
| M11 | Print screen: parts from any subject, real A4 pages chosen from–to, one numbered file | done (Hasan's request, Dec 2026) |
| M10 | Break-it tests, security pass, pre-launch audit | release readiness — done: 25 findings fixed (5 blockers), 366 unit tests + e2e |

## Top 5 production risks
| Risk | Prevention in the design |
|---|---|
| Content lost or altered during import (12 formats) | snapshot sources in git; verify.ts compares counts and fails CI; diff-able JSON output; no hand edits in content/ |
| Slow start on mid Android phones | per-subject lazy content, background search index, bundle budget checked in CI |
| Progress lost (OS clears storage, phone change) | stable ids, backup export/import with round-trip test, `navigator.storage.persist()` request |
| Printing broken in the APK / Arabic shaping in print | M0 spike on a real phone before building on it; fallback = share lesson as PDF from the web version |
| Duplicate or corrupt answers (double tap, app killed mid-exam) | unique [sessionId+questionId], single transaction per answer, exam state saved after every answer |

## Dependencies (beyond the uqud-study stack)
| Package | Why | Status |
|---|---|---|
| minisearch | fast Arabic-normalised full-text search, small (~20 KB) | approved |
| react-router | 10+ screens with back button + deep links | needs approval |
| Capacitor print plugin (chosen in M0 spike) | printing inside the APK | needs approval after spike |
| @playwright/test | phone/desktop screenshots and e2e flows | needs approval (dev only) |

## Open decisions
1. Daily case source: mahkama lessons' stories rotated by date (no new content) — recommended; or new hand-written cases (later).
2. Infographic pages (qada, sharikat): keep as images inside their own «ملخص بالصور» chapter (as now) — recommended.
3. Credit line: «إعداد: محمد الزمو» on every subject page and in print headers — recommended.

## M13 — exam-night summary (Dec 2026)
Hasan: «خانة الملخص … حتى يقوم الطالب بتدرستها في ليلة الامتحان». His choices: a summary per lesson; definitions + legal articles, periods and numbers, comparison tables, exam traps; a card on the subject page and in printing; all 13 subjects at once.
Done: extracted verbatim from the lessons (tools/import/summary.ts), screen #/s/:id/summary with part chips, print kind «الملخص». Tests: summary.test.ts, content.test.ts, e2e/summary.mjs.

## M14 — essays by lesson + ministerial MCQs (Dec 2026)
Hasan: «ترتيب الاسئلة مقالية حسب دروس … في خانة درس تابع لها» and «اسئلة العقود المسماة والعقوبات … غالبية اسئلة اختيارات لان هذا مواد تقويمية وزارية واجعلها بنمط اسئلة وزارية».
Done: essays screen opens on a by-lesson list (mixed test kept as a second tab); essay print grouped by lesson. Ministerial-style bank (stem ending «:», five options أ–هـ, «جميع ما ذكر»/«غير ما تم ذكره» last — format of the ministry's model papers) for uqud (294) and uqubat (264), every right answer grounded in a verbatim lesson quote; by-lesson practice, mock exam, lesson-end card, print paper with key. Existing essays of those subjects kept. Tests: wizari.test.ts, verify.test.ts, quiz.test.ts, content.test.ts, e2e/wizari.mjs, e2e/essays.mjs.

## M15 — many more ministerial MCQs, every subject (Dec 2026 →)
Hasan: «زيادة عدد اسئلة الاختيارات لكل مواد ولكل دروس بشرط ان يستوفي جميع متطلبات الدرس … كلما زاد عدد كان احسن». His choices: ministerial style (5 options) for all subjects; uqud and uqubat first; at least 20 new questions per lesson covering all its information. Same sources/wizari pipeline and checker; working batches in /home/claude/wz (build.py merges b/<id>_*.json in file order, so existing keys never move).
Progress: uqud 294 → 1291 (26–28 per lesson); uqubat 264 → 788 (32–40 per lesson); ithbat 0 → 710 (20–30 per lesson); murafaat 0 → 1211 (22–40 per lesson); usul 0 → 1109 (24–34 per lesson); qada 0 → 978 (24–32 per lesson in lessons 1–35; picture lessons 36–41 have no text); umada 0 → 567 (20–31 per lesson in lessons 1–24; picture lessons 25–26 have no text); sharikat 0 → 541 (20–23 per lesson, all 26 lessons); muhamat 0 → 614 (20–25 per lesson, all 28 lessons); dawli 0 → 767 (20–22 per lesson, all 36 lessons); mahkama 0 → 491 (21–25 per lesson, all 22 lessons); bahth 0 → 488 (20–25 per lesson, all 23 lessons); mawarith 0 → 467 (21–30 per lesson, all 20 lessons). M15 done: all 13 subjects.
