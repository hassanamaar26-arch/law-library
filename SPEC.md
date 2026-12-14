# SPEC — Unified Law Study App «المكتبة القانونية — محمد الزمو»

Repo: `hassanamaar26-arch/law-library` (public, GitHub Pages).

## Goal
One offline-first study app that merges Hasan's 12 Iraqi law study apps into a single
product with the «المكتب العصري» design (dark navy, glass, bento, indigo/amber).
Students open one app, pick any subject, and study lessons, quizzes, smart cards and exams.

## Users
Iraqi law students (stage 3 mainly), on Android phones (360–430 px) and desktop browsers.
Arabic only, RTL. No accounts in v1.

## Pinned stack
| Part | Choice |
|---|---|
| UI | React 19 + TypeScript 5 (strict) |
| Build | Vite 8 + vite-plugin-pwa (offline) |
| Styling | Tailwind CSS 4 + design tokens from the canvas |
| Local data | Dexie 4 (IndexedDB) |
| Spaced repetition | ts-fsrs 5 |
| Search | MiniSearch (prebuilt index, Arabic normalisation) — approved |
| Tests | Vitest 5 + fake-indexeddb + fast-check; Playwright for screenshots |
| Android | Capacitor 8 (APK built in GitHub Actions) |
| Hosting | GitHub Pages, new repo |
Same stack as `uqud-study` and `mawarith-study`, so their code (FSRS, Dexie, mawarith engine) is reused.

## Subjects (12) and their source
| id | Subject | Source repo | Source format |
|---|---|---|---|
| ithbat | قانون الإثبات | ithbat | lessons md + quiz json (shared build_data.py) |
| murafaat | المرافعات المدنية | murafaat | same |
| usul | أصول المحاكمات الجزائية | usul-jazaiya | same |
| qada | القضاء الإداري | qada-idari | same + infographic pages |
| sharikat | الشركات التجارية | sharikat | same + infographic pages |
| muhamat | قانون المحاماة | muhamat | same + why-cards |
| dawli | القانون الدولي العام | international-law- | same |
| mahkama | المحكمة الافتراضية | mahkama | same + why-cards |
| bahth | أصول البحث القانوني | legal-research | same + why-cards |
| uqubat | العقوبات — القسم الخاص | penal-special | built content.js (lessons, quiz, cards, cases, exam pool) |
| uqud | العقود المسماة | uqud-study | md lessons + bank.json (TS parser) |
| mawarith | المواريث | mawarith-study | md lessons + solver engine (TS) |

## Content pipeline
- `tools/import/` converts every source into ONE normalized schema, written to
  `content/<subject>/` (lessons.json, questions.json, cards.json, extras).
- Import is a one-time snapshot. After import the unified repo is the source of truth.
  Old repos/apps stay online untouched.
- Import is verified by counts per subject (lessons, questions, cards) against the sources;
  the import test fails on any mismatch, empty lesson, duplicate id, or question whose
  options are not 5 unique strings (or the source's own valid shape).

## Data model (content, read-only, shipped with the app)
- Subject { id, name, branch (الإجراءات | القانون العام | القانون الخاص | المهنة), accent, icon, credit }
- Lesson { id = `${subject}:${n}`, subject, n, title, meta, bab, fasl, pages?, minutes, sections[], html }
- Question { id = `${subject}:${lesson}:${i}` (unique), subject, lesson, prompt, options[], answer (index), explain, source? }
- Card { id (unique), subject, lesson, kind (trap | mnem | why | table | case), front, back }
- Link { from: lessonId, to: lessonId, label } — cross-subject references

## Data model (user, IndexedDB, local only)
- progress { lessonId PK, readPct 0–100, completedAt?, quizBest 0–100 }
- attempts { id PK auto, questionId, subject, chosen, correct, at, mode (lesson|exam|daily) }
- mistakes { questionId PK, subject, lastWrongAt, timesWrong, cleared (bool) }
- fsrs { cardId PK, state fields from ts-fsrs, due }
- settings { key PK, value } (font size, theme, last lesson)
- streak derived from attempts/progress dates (Asia/Baghdad day boundary)

## MVP features and acceptance criteria
1. **Home** — matches canvas: search, daily case, continue card, review count, branch filter, 12 subjects.
   AC: filter chips change the list; continue card opens the last opened lesson; counts are real.
2. **Subject page** — progress ring, questions/cards/exam tiles, lessons grouped by باب/فصل.
   AC: all lessons are open by default. A visible «المسار الموجّه» switch on the subject page
   (per subject, chosen by the student) turns on locking: a lesson unlocks when the previous
   lesson's quiz ≥ 80%; the first lesson of each باب is always open. Turning it off never loses progress.
3. **Lesson reader** — Amiri reading font, boxes (story, trap, mnemonic, example, ⭐), tables scroll, section outline, font size, focus mode.
   AC: readPct saved on scroll; reopening returns to the same position.
4. **Lesson quiz** — 5-option MCQ, options shuffled, instant right/wrong + explanation.
   AC: double tap cannot record two attempts; wrong answers go to the mistakes bank.
5. **Smart review (FSRS)** — cards from all subjects due today; filter by subject.
   AC: a card's next due date follows FSRS ratings; cards unlock after reading their lesson.
6. **Comprehensive exam** — choose subjects/chapters, count, timer; result per chapter.
   AC: closing the app mid-exam keeps the attempt; result page lists wrong questions.
7. **Global search** — across lesson titles, text, questions and cards of all 12 subjects.
   AC: Arabic normalised (أ/إ/آ→ا، ة/ه، ى/ي، tashkeel ignored); results < 150 ms on a mid phone.
8. **Cross-subject links** — link chips inside lessons open a bottom sheet with the linked lesson.
   AC: every link target exists (build test).
9. **Unified mistakes bank** — all wrong questions, by subject; retry mode; a question leaves the bank after 2 correct retries.
10. **Subject tools** — mawarith problem solver (reuse engine), uqubat «مدرّب التكييف» cases, uqud «أي عقد هذا؟», mahkama daily case on home.
11. **Progress** — weekly activity, accuracy, lessons done of 372, weak lessons, per-subject bars.
12. **Print** — print sheet with scope: this lesson | chosen sections of this lesson | a whole باب | whole subject | a lesson's questions (with/without answers) | cards.
    Print layout is light, A4, Amiri 12 pt body, page numbers, subject/lesson header.
    Page range: the system print dialog's "Pages" field (web); APK uses a native print plugin
    (new dependency, needs approval). A print spike on a real Android phone is milestone 1,
    before features are built around it.
    AC: printing one lesson produces only that lesson; tables are not cut mid-row; no app chrome in print.

13. **Local backup** — Settings › export all user data (progress, attempts, mistakes, FSRS, settings)
    to one JSON file with a schema version; import replaces or merges after a confirm.
    AC: export → clear storage → import gives identical progress, due cards and mistakes (test).

## Performance and offline
- Each subject's content is its own file, fetched on first open (dynamic import), never in the main bundle.
- Main bundle (JS + CSS, gzip) ≤ 250 KB; home interactive ≤ 2.5 s on a mid Android phone.
- Search index is built at import time per subject and loaded in the background after first paint
  or on the first tap on search.
- Offline: app shell + all lesson text/questions/cards are precached. Infographic images
  (sharikat, qada ≈ 4–7 MB) are cached on first view, or all at once via
  «نزّل المادة للعمل بلا إنترنت» on the subject page.

## Cross-subject links (how they are made)
1. Import keeps the links already written in lessons (🔗 / :::link boxes).
2. Import scans text for references to other laws (e.g. «م30 مرافعات», «قانون الإثبات») and
   writes candidates to `content/links.candidates.json`.
3. Candidates are reviewed by hand into `content/links.json`; only that file ships.
4. Links never block a release: v1 ships with the reviewed links; more are added later.

## Out of scope (v1)
Accounts, cloud sync, import of old apps' progress (decided: start fresh), notifications,
light theme for the app (print is light; app light theme is v2), iOS build, editing content in-app.

## Must-handle edge cases
Empty states (no progress, no mistakes, no due cards) · first run offline after install ·
storage cleared by the OS · very long lesson (qada/sharikat, 9 MB incl. images) · huge tables
on 360 px · numbers and article numbers inside Arabic lines (bidi) · exam closed mid-way ·
app update with new content ids must keep progress (ids are stable) · double taps.

## Commands
`npm ci` · `npm run import` · `npm test` · `npm run typecheck` · `npm run dev` · `npm run build` · `npm run e2e`

## Boundaries
- ALWAYS: tests before code per milestone; evidence (test output, screenshots) before saying done; stable content ids.
- ASK FIRST: new dependencies, schema changes after v1, deleting or rewriting lesson text, touching the old repos.
- NEVER: edit legal content silently, push to the old 12 repos, commit secrets/signing keys.

## Definition of done (v1)
All 12 subjects imported with counts matching the sources; all 12 MVP features pass their AC;
tests + typecheck + build green in CI; screenshots at 360 px and 1280 px reviewed;
APK installs and works offline; GitHub Pages site live.
