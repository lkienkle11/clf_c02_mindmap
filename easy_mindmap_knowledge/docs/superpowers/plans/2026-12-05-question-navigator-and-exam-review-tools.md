# Question list dialog, exam tools (highlight, draw, flag) and review page: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a searchable question list dialog (practice, checkpoint, Capstone) and, for checkpoint and Capstone only, a tool row (yellow highlight, freehand draw, flag), a "Xem lại" button that replaces "Nộp bài", and a review page with filter, search and filtered review passes, all persisted per question and without moving the v0.5.0 layout.

**Architecture:** Persistence gets three columns on `attempt_questions` (migration 0010) and three save methods. `PracticeSession` gains `toggleFlag`, `setHighlights`, `setStrokes` plus fields on `SessionQuestion`. Pure logic lives in small tested `.ts` modules under `src/features/practice/logic/` (search, highlight ranges, strokes, review gate and pass). New UI components in `src/features/practice/ui/` each own one widget (`QuestionListDialog`, `ExamToolRow`, `HighlightText`, `DrawLayer`, `ReviewPage`, `ReviewPassBar`); `PracticeSessionView.svelte` stays the one view for all modes and switches between the exam screen and the review page with screen-only state.

**Tech Stack:** Svelte 5 runes, TypeScript, Tailwind 4 tokens (`src/ui/tokens.css`, light + `:root[data-theme='dark']`), Phosphor icons via `unplugin-icons` (`~icons/ph/...`), Vitest + @testing-library/svelte + @testing-library/user-event, node `DatabaseSync` for migration tests, Tauri 2 SQL plugin.

**Spec:** `docs/superpowers/specs/2026-12-05-question-navigator-and-exam-review-tools-design.md` (approved 2026-12-05, "ok. Next plan"). **Mockup (binding for visuals):** `docs/superpowers/specs/2026-12-05-question-navigator-and-exam-review-tools-mockup.html` (+ `-mockup-notes.md`). Read both before any task. Where they disagree on behaviour the spec wins (including its "Builder-check answers" 1-11); raise it, do not guess.

## Global Constraints

- No new runtime dependency.
- Every colour through a token in `src/ui/tokens.css`, light and dark (`src/ui/no-hardcoded-colours.test.ts`, `tokens.test.ts` stay green). The highlight is ONE yellow in both themes with dark text on it (new tokens `--highlight` / `--highlight-foreground`, same value in both themes, ≥ 4.5:1).
- Every user-facing string through i18n, key in both `src/i18n/vi.json` and `src/i18n/en.json`; Vietnamese copy exactly as the spec's "Copy" section.
- Icon-only controls: `aria-label` + `IconTip`; toggles `aria-pressed`; list status shown by icons only (never the words "Đã làm / Chưa làm" visible), each icon with an accessible name.
- Scope by mode (spec table): list dialog in practice, checkpoint, capstone (flags only in checkpoint/capstone); tool row, "Xem lại", review page only in checkpoint/capstone; daily review unchanged.
- CLS: top band, strip band and bottom bar never move; the tool row is a fixed 48px sticky row ABOVE the question text with one constant y for every question and tool mode; "Xem lại" occupies exactly the "Nộp bài" slot.
- Esc leaves highlight/draw mode only when no dialog or menu is open (Modal/MenuButton handle it first).
- Saves never happen after submit or exit (same guard as `select`); a failed save shows the existing error toast and rolls the in-memory value back.
- Pointer tests use `userEvent`, never bare `element.click()`.
- Windows to check by hand: 1280x820 and 960x640.
- Commits: `type(scope): description`, body with **Scope:**, **What did:**, **Reviewed:**, **Tested:**; no AI attribution or co-author trailers.
- Verification: `npx vitest run <file>` per step; `npm test` and `npm run check` before every commit.

## Review Focus

1. **Submit only from the review page:** in checkpoint/capstone there is no path to `session.submit('manual')` except the review page's "Nộp bài" (timeout still auto-submits). Test in Task 9 (`exam modes render no submit button on the exam screen`) and Task 10.
2. **Drawing never answers:** pointer drags across an option in draw mode leave `selected` unchanged; a text selection drag in highlight mode does not toggle an option. Tests in Task 7 and Task 6.
3. **Resume keeps annotations:** an attempt resumed from the DB shows its flags, highlights and strokes. Test in Task 2 (`resume restores flagged, highlights and strokes`).
4. **Review pass is frozen:** unflagging question 3 during a "Câu gắn cờ" pass does not shorten or reorder the pass; › on the last item returns to the review page. Test in Task 4 (pure) and Task 10.
5. **Tool row y is constant:** the row's top does not depend on question length or tool mode (component test asserts the row is rendered before the legend in DOM order and has fixed `h-12` and `sticky top-0`; the hand check at 1280 and 960 measures y on a 1-line and a 5-line question). Task 5 and Task 9.

---

### Task 1: Migration 0010 and repository save methods

**Files:**
- Create: `src-tauri/migrations/0010_attempt_annotations.sql`
- Modify: `src-tauri/src/lib.rs` (register version 10, description `"attempt_annotations"`)
- Modify: `src/persistence/records.ts` (`AttemptQuestionRow`), `src/persistence/repositories/attempts.ts` (`QuestionDb`, `toQuestion`, INSERT, three methods)
- Test: `src/persistence/migrations.test.ts`, `src/persistence/repositories/repositories.test.ts`; update row literals in other tests the type check flags.

**Interfaces:**
- Produces: `AttemptQuestionRow` gains `flagged: boolean; highlights: HighlightRange[]; strokes: Stroke[]` where (exported from `src/persistence/records.ts`):
  - `type HighlightPart = 'stem' | string /* option key */;`
  - `interface HighlightRange { part: HighlightPart; start: number; end: number }`
  - `interface Stroke { points: [number, number][] }`
- Produces on the attempts repo: `saveFlag(attemptId: string, position: number, flagged: boolean): Promise<void>`, `saveHighlights(attemptId: string, position: number, ranges: HighlightRange[]): Promise<void>`, `saveStrokes(attemptId: string, position: number, strokes: Stroke[]): Promise<void>` — one UPDATE each, like `saveElimination`.

- [ ] **Step 1: Write failing migration tests** in a `describe('0010 attempt annotations')` block mirroring 0009: `is the tenth migration file` (`files[9] === '0010_attempt_annotations.sql'`); `is registered with version 10 in lib.rs` (regex as for 9 with `"attempt_annotations"`); `keeps version-9 rows and defaults flagged, highlights and strokes` (expect `{ flagged: 0, highlights: '[]', strokes: '[]' }`); `rejects flagged = 2` (`/CHECK/i`).
- [ ] **Step 2: Run** `npx vitest run src/persistence/migrations.test.ts` — Expected: FAIL (file missing).
- [ ] **Step 3: Write the SQL** (three `ALTER TABLE attempt_questions ADD COLUMN`: `flagged INTEGER NOT NULL DEFAULT 0 CHECK (flagged IN (0, 1))`, `highlights TEXT NOT NULL DEFAULT '[]'`, `strokes TEXT NOT NULL DEFAULT '[]'`) and register it in `lib.rs`. Run — Expected: PASS.
- [ ] **Step 4: Write failing repo tests:** `saveFlag stores and loads flagged`, `saveHighlights round-trips ranges`, `saveStrokes round-trips strokes`, `new rows load with flagged false and empty arrays`.
- [ ] **Step 5: Run** `npx vitest run src/persistence/repositories/repositories.test.ts` — FAIL. **Implement** the type fields, `toQuestion` parsing, INSERT writing the three columns (`0`, `'[]'`, `'[]'` from the row or defaults) and the three methods. Run — PASS. Run `npm run check`; fix every row literal it flags in tests by adding the three default fields.
- [ ] **Step 6: Commit** `feat(persistence): store flags, highlights and strokes per attempt question`.

### Task 2: Session model: flag, highlights, strokes

**Files:**
- Modify: `src/features/practice/session.svelte.ts`
- Test: `src/features/practice/session-exam.test.ts`

**Interfaces:**
- Consumes: Task 1 repo methods and types.
- Produces: `SessionQuestion` gains `flagged: boolean; highlights: HighlightRange[]; strokes: Stroke[]` (filled from rows on start and resume; defaults on fresh start). Methods: `toggleFlag(position: number): Promise<void>`, `setHighlights(position: number, ranges: HighlightRange[]): Promise<void>`, `setStrokes(position: number, strokes: Stroke[]): Promise<void>`. Each: no-op when closed/exited or position missing; optimistic update with `this.#questions.with(...)`; on save failure roll back only if still the same object (as `select`) and rethrow. `setHighlights` stores `mergeRanges(ranges)` (Task 3).

- [ ] **Step 1: Failing tests:** `toggleFlag flips flagged and saves it`; `toggleFlag rolls back when the save fails`; `setHighlights saves merged ranges`; `setStrokes saves strokes`; `does nothing after submit`; `resume restores flagged, highlights and strokes`.
- [ ] **Step 2: Run** `npx vitest run src/features/practice/session-exam.test.ts` — FAIL.
- [ ] **Step 3: Implement**; run — PASS. `npm test`, `npm run check`.
- [ ] **Step 4: Commit** `feat(practice): keep flags, highlights and strokes on the session`.

(Depends on `mergeRanges` from Task 3; run Task 3 first, see Execution order.)

### Task 3: Pure logic: search, highlight ranges, strokes

**Files:**
- Create: `src/features/practice/logic/question-search.ts` + `.test.ts`
- Create: `src/features/practice/logic/highlight-ranges.ts` + `.test.ts`
- Create: `src/features/practice/logic/strokes.ts` + `.test.ts`

**Interfaces:**
- `searchQuestions(items: readonly { position: number; text: string }[], query: string): number[]` — returns positions. Trim; fold case and diacritics with the existing `fold` from `ui/lesson-picker.ts` (move `fold` to `logic/text-fold.ts` and re-export from `lesson-picker.ts` so callers keep working). A query matching `/^(câu\s*)?(\d+)$/` after folding (`cau` folded) matches position `n-1` first; then every item whose folded text contains the folded query, in order, without duplicates. Empty query → all positions in order.
- `mergeRanges(ranges: readonly HighlightRange[]): HighlightRange[]` — per part, sort by start, merge overlapping or touching (`next.start <= cur.end`), drop empty (`start >= end`); output sorted by part then start.
- `removeRangeAt(ranges, part, offset): HighlightRange[]` — removes the range of that part containing `offset`.
- `splitByRanges(text: string, ranges: readonly HighlightRange[], part: string): { text: string; marked: boolean; start: number }[]` — segments for rendering.
- `normalisePoint(x: number, y: number, width: number): [number, number]` (both divided by width, rounded to 4 decimals); `thinStroke(points, minDist = 0.004): [number, number][]` (keep first, last, and points ≥ minDist from the last kept); `strokeHit(stroke, point, radius): boolean` (any segment within radius).

- [ ] **Step 1: Failing tests:**
  - search: `'12'` and `'Câu 12'` and `'cau 12'` put position 11 first; `'s3'` matches text "Amazon S3 bucket"; `'BUCKET'` matches case-insensitively; `'phan quyen'` matches "phân quyền"; empty query returns all; number not in range returns text matches only; no duplicates when number and text both match.
  - ranges: overlapping `[2,5]+[4,8]` → `[2,8]`; touching `[2,5]+[5,7]` → `[2,7]`; different parts never merge; empty dropped; `removeRangeAt` at offset 3 removes `[2,8]`; `splitByRanges('abcdef', [{part:'stem',start:1,end:3}], 'stem')` → `a | bc(marked) | def`.
  - strokes: `normalisePoint(200, 100, 400)` → `[0.5, 0.25]`; `thinStroke` keeps first and last; `strokeHit` true on a point on the segment, false 0.1 away with radius 0.01.
- [ ] **Step 2: Run** the three test files — FAIL.
- [ ] **Step 3: Implement** (move `fold`), run — PASS; `npx vitest run src/features/practice/ui/lesson-picker.test.ts` still PASS.
- [ ] **Step 4: Commit** `feat(practice): add question search, highlight range and stroke helpers`.

### Task 4: Pure logic: review gate, filter and pass

**Files:**
- Create: `src/features/practice/logic/review-flow.ts` + `.test.ts`

**Interfaces:**
- `type ReviewFilter = 'all' | 'unanswered' | 'flagged'`
- `canOpenReview(questions: readonly { selected: string[] }[]): boolean` — every question answered.
- `remainingCount(questions): number`
- `filterPositions(questions: readonly { selected: string[]; flagged: boolean }[], filter: ReviewFilter): number[]`
- `interface ReviewPass { filter: ReviewFilter | 'single'; positions: number[]; at: number }`
- `startPass(positions: number[], filter, startAt = 0): ReviewPass | null` — null for empty positions; positions copied (frozen).
- `stepPass(pass, delta: 1 | -1): ReviewPass | 'back-to-review'` — past the last returns `'back-to-review'`; before the first stays at 0.
- `hasExamTools(mode: 'practice' | 'review' | 'checkpoint' | 'capstone'): boolean` — true for checkpoint/capstone; `hasQuestionList(mode)` — false only for review.

- [ ] **Step 1: Failing tests:** gate false with one unanswered, true with all answered; `filterPositions` for each filter; `startPass([], 'flagged')` → null; `stepPass` at the last → `'back-to-review'`; a pass started on `[2,5,9]` keeps `[2,5,9]` after the source changes (copy); `hasExamTools` table for 4 modes; `hasQuestionList('review') === false`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement**, run — PASS.
- [ ] **Step 4: Commit** `feat(practice): add review gate, filter and pass logic`.

### Task 5: Tokens, i18n and the exam tool row

**Files:**
- Modify: `src/ui/tokens.css` (`--highlight`, `--highlight-foreground`, mapped in `@theme inline` as `bg-highlight` / `text-highlight-foreground`; yellow ≈ `#fde047` with `#1c1917`, identical in light and dark), `src/ui/tokens.test.ts` if it enumerates tokens.
- Modify: `src/i18n/vi.json`, `src/i18n/en.json` — all keys of the spec's Copy section under `practice.list.*`, `practice.tools.*`, `practice.reviewPage.*` (names chosen here and used by later tasks: `practice.list.title`, `.search`, `.searchPlaceholder`, `.shown`, `.empty`, `.answered`, `.unanswered`, `.flagged`, `.current`; `practice.tools.highlight`, `.draw`, `.flag`, `.flagged`, `.back`, `.pen`, `.eraser`, `.clearAll`, `.hintHighlight`, `.hintDraw`; `practice.reviewPage.open`, `.locked`, `.title`, `.filterLabel`, `.filterAll`, `.filterUnanswered`, `.filterFlagged`, `.reviewAll`, `.backToReview`, `.passPosition`, `.single`).
- Create: `src/features/practice/ui/ExamToolRow.svelte` + `ExamToolRow.test.ts`

**Interfaces:**
- `type ToolMode = 'answer' | 'highlight' | 'draw'`; `type DrawTool = 'pen' | 'eraser'`.
- Props: `mode: ToolMode`, `drawTool: DrawTool`, `flagged: boolean`, `onmode: (m: ToolMode) => void`, `ondrawtool: (t: DrawTool) => void`, `onflag: () => void`, `onclearhighlights: () => void`, `onclearstrokes: () => void`.
- Root: `<div data-testid="exam-tool-row" class="sticky top-0 z-10 flex h-12 items-center ...">` (background = reading band so content scrolls under it). Answer mode: three toggle buttons (icon + label at ≥ 640px, icon-only below with `IconTip`), "Gắn cờ"/"Đã gắn cờ" with `aria-pressed`. Highlight mode: back (`IconArrowLeft`, label `practice.tools.back`), highlighter pressed, eraser (`onclearhighlights`), one-line hint. Draw mode: back, pen, eraser (`ondrawtool`), "Xóa hết" (`onclearstrokes`), hint `practice.tools.hintDraw`. Hint truncates to one line, never wraps the row.

- [ ] **Step 1: Failing tests** (`userEvent`): answer mode shows three buttons with labels; clicking "Tô sáng" calls `onmode('highlight')`; highlight mode shows "Quay về" which calls `onmode('answer')`; flag button `aria-pressed` follows `flagged`; draw mode "Xóa hết" calls `onclearstrokes`; the root has classes `h-12`, `sticky`, `top-0` in all three modes.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** tokens, keys, component; run — PASS; `npm test`, `npm run check`.
- [ ] **Step 4: Commit** `feat(practice): add the exam tool row and highlight tokens`.

### Task 6: Highlight rendering and selection

**Files:**
- Create: `src/features/practice/ui/HighlightText.svelte` + `HighlightText.test.ts`
- Modify: `src/features/practice/ui/QuestionPanel.svelte` (+ `QuestionPanel.test.ts`)

**Interfaces:**
- `HighlightText` props: `text: string`, `part: string`, `ranges: HighlightRange[]`, `active: boolean`, `onadd: (r: HighlightRange) => void`, `onremove: (part: string, offset: number) => void`. Renders `splitByRanges` segments; marked ones as `<mark class="bg-highlight text-highlight-foreground rounded-sm" data-start={start}>`. When `active`: on `pointerup`, read `window.getSelection()`; if the range lies inside this element, convert to character offsets (walk text nodes, sum lengths), call `onadd`, then `removeAllRanges()`. Click on a `<mark>` while active calls `onremove(part, start)`.
- `QuestionPanel` new optional props: `toolMode?: ToolMode` (default `'answer'`), `onhighlight?: (ranges: HighlightRange[]) => void`. Stem and each option text render through `HighlightText` (part `'stem'` / option key). In `'highlight'` mode a pointerup that produced a non-empty selection inside an option calls `e.preventDefault()` on the following click so the option does not toggle. In `'draw'` mode the inputs are `inert`-like: the fieldset gets `data-locked`, option labels get the locked look from the mockup, and `choose`/`toggle`/`clickRadio` return early.

- [ ] **Step 1: Failing tests:** `renders stored ranges as marks`; `selecting text in highlight mode calls onadd with offsets` (set a DOM selection with `document.createRange()` over the text node, fire `pointerup`); `clicking a mark in highlight mode removes it`; `marks render but are inert when not active`; QuestionPanel: `a text selection inside an option in highlight mode does not change the answer`; `options cannot be chosen in draw mode` (userEvent click → `session.select` not called).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement**; run — PASS; `npm test`, `npm run check`.
- [ ] **Step 4: Commit** `feat(practice): highlight question and option text`.

### Task 7: Draw layer

**Files:**
- Create: `src/features/practice/ui/DrawLayer.svelte` + `DrawLayer.test.ts`

**Interfaces:**
- Props: `strokes: Stroke[]`, `active: boolean`, `tool: DrawTool`, `onchange: (strokes: Stroke[]) => void`.
- An absolutely positioned `<canvas>` covering its positioned parent (the question panel wrapper), sized to the parent with a `ResizeObserver` via `{@attach}`, DPR-aware; redraws all strokes from normalised points (× width) on every change or resize; ink colour from a CSS token read with `getComputedStyle`. `pointer-events: none` unless `active`. Pen: `pointerdown` + `setPointerCapture`, collect normalised points, on `pointerup` push `thinStroke(points)` and call `onchange`. Eraser: on pointerdown/move remove strokes where `strokeHit(stroke, p, 0.01)`, call `onchange` once on pointerup if changed. `touch-action: none` while active.

- [ ] **Step 1: Failing tests** (stub `getBoundingClientRect` width 400 and `HTMLCanvasElement.prototype.getContext`): `a pen drag adds one normalised stroke`; `an eraser drag over a stroke removes it`; `inactive layer ignores pointer events` (`pointer-events-none` class, no `onchange`); `a pen drag over an option does not answer it` (render inside a QuestionPanel in draw mode; `session.select` not called).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement**; run — PASS.
- [ ] **Step 4: Commit** `feat(practice): draw notes over the question`.

### Task 8: Question list dialog and strip trigger

**Files:**
- Create: `src/features/practice/ui/QuestionListDialog.svelte` + `QuestionListDialog.test.ts`
- Create: `src/features/practice/ui/QuestionListItem.svelte` (shared with Task 10)
- Modify: `src/features/practice/ui/QuestionStrip.svelte` (+ test): header count becomes a `<button>` when `onopenlist` is given; flag marks under flagged segments and a "Gắn cờ" legend entry when `showFlags`.

**Interfaces:**
- `QuestionListItem` props: `n: number`, `text: string`, `answered: boolean`, `flagged: boolean`, `showFlag: boolean`, `current: boolean`, `onpick: () => void`. Bold "Câu N", text `line-clamp-2`, right side icons only (`IconCheckCircle` / `IconCircle` + `IconFlag` when `showFlag && flagged`) each with an `sr-only` name from `practice.list.*`; `aria-current="true"` when current.
- `QuestionListDialog` props: `open: boolean`, `questions: readonly SessionQuestion[]`, `textOf: (questionId: string) => string`, `index: number`, `showFlags: boolean`, `onpick: (index: number) => void`, `onclose: () => void`. Built on `Modal` with title `practice.list.title`; labelled search input; `searchQuestions`; live line `practice.list.shown`; empty message; scrolls the current item into view on open; picking calls `onpick` then `onclose`.
- `QuestionStrip` new optional props: `onopenlist?: () => void`, `showFlags?: boolean`.

- [ ] **Step 1: Failing tests:** list shows "Câu 1".."Câu N" with question text; no visible "Đã làm"/"Chưa làm" text (`queryByText` null) but accessible names present; flag icon only when `showFlags`; typing "12" puts Câu 12 first; "zzz" shows the empty message and "Hiển thị 0 / 65 câu"; clicking an item calls `onpick(i)` and `onclose`; strip header button calls `onopenlist`; strip renders flag marks only with `showFlags`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement**; run — PASS; `npm test`, `npm run check`.
- [ ] **Step 4: Commit** `feat(practice): add the searchable question list dialog`.

### Task 9: Wire tools, list and "Xem lại" into the exam screen

**Files:**
- Modify: `src/features/practice/ui/PracticeSessionView.svelte` (+ `PracticeSessionView.test.ts`)

**Interfaces:**
- Consumes: Tasks 2-8.
- Screen state (local `$state`): `toolMode: ToolMode = 'answer'`, `drawTool: DrawTool = 'pen'`, `listOpen = false`, `view: 'exam' | 'review' = 'exam'`, `pass: ReviewPass | null = null`, `returnIndex = 0`. `go()` resets `toolMode` to `'answer'`.
- Exam modes (`hasExamTools(mode)`): middle band wrapper becomes `pt-6` and renders `ExamToolRow` first, then a `relative` wrapper containing `QuestionPanel` (with `toolMode`, `onhighlight`) and `DrawLayer`. Other modes keep `pt-10` and today's markup.
- `QuestionStrip` gets `onopenlist` when `hasQuestionList(mode)` and `showFlags` when exam mode; `QuestionListDialog` mounted likewise.
- Bottom bar in exam modes: "Nộp bài" replaced by a `Button` "Xem lại" (`IconListChecks`) in the same slot; disabled while `!canOpenReview`, with `IconTip`/`aria-describedby` text `practice.reviewPage.locked` ({total}, {n}); enabled → `view = 'review'`, `returnIndex = session.index`. "›" at the last question: enabled in exam modes when `canOpenReview` and opens the review page; otherwise as today.
- Esc via `<svelte:window onkeydown>`: if `toolMode !== 'answer'` and `!e.defaultPrevented` and no open dialog (`listOpen`, `submitOpen`, `exitOpen`, `session.knowledgeOpen` all false) → `toolMode = 'answer'`.
- Flag/highlight/stroke save failures → a new key `practice.tools.saveFailed` ("Không lưu được. Thử lại." / "Could not save. Try again."), shown with `toasts.show(..., 'error')` like `practice.selectFailed`.

- [ ] **Step 1: Failing tests:** `exam modes render no submit button on the exam screen`; `practice keeps Nộp bài and has no tool row`; `daily review has no list trigger`; `Xem lại is disabled with N remaining and its description says so`; `Xem lại opens the review page when all answered`; `next on the last question opens review in capstone when all answered`; `the tool row comes before the question legend in DOM order` ; `changing question returns to answer mode`; `Escape leaves draw mode but not while the list dialog is open`; `flag toggles and shows on the strip`; `a failed flag save shows an error toast`.
- [ ] **Step 2: Run** `npx vitest run src/features/practice/ui/PracticeSessionView.test.ts` — FAIL.
- [ ] **Step 3: Implement** (review page itself is Task 10; render a placeholder `<section data-testid="review-page">` for now). Run — PASS; `npm test`, `npm run check`.
- [ ] **Step 4: Commit** `feat(practice): add exam tools, the question list and the review button`.

### Task 10: Review page and filtered review pass

**Files:**
- Create: `src/features/practice/ui/ReviewPage.svelte` + `ReviewPage.test.ts`
- Create: `src/features/practice/ui/ReviewPassBar.svelte`
- Modify: `src/features/practice/ui/PracticeSessionView.svelte` (+ test)

**Interfaces:**
- `ReviewPage` props: `questions`, `textOf`, `onopen: (position: number) => void`, `onreviewall: (filter: ReviewFilter, positions: number[]) => void`, `onback: () => void`, `onexit: () => void`, `onsubmit: () => void`, `busy: boolean`. Heading `h2` "Xem lại bài làm" focused on mount; counts with icons; search (`searchQuestions`) + `<select>` filter with counts; "Hiển thị {shown} / {total} câu"; list of `QuestionListItem` (showFlag true); sticky action bar: ‹ back, exit (door icon), "Xem lại tất cả" with count badge (disabled at 0), primary "Nộp bài".
- `ReviewPassBar` props: `pass: ReviewPass`, `onback: () => void` — thin bar under the top band: filter icon + name + `practice.reviewPage.passPosition` ("{name} {at} / {count}") or `practice.reviewPage.single` ("Câu {n}"), and "Về trang xem lại".
- In `PracticeSessionView`: `view === 'review'` replaces middle band + footer with `ReviewPage`. `onopen(p)` → `pass = startPass([p], 'single')`, `view = 'exam'`, `goTo(p)`. `onreviewall` → `pass = startPass(positions, filter)`, go to first. While `pass`: `ReviewPassBar` shows, bottom counter shows `at + 1 / positions.length`, ‹ › use `stepPass` (`'back-to-review'` → `pass = null; view = 'review'`), strip click or list pick ends the pass (`pass = null`) and goes. `onback` → `view = 'exam'`, `goTo(returnIndex)`. `onsubmit` opens the existing submit Modal (text from `unanswered` as today). Exit as today. The timer keeps running (no change to `SessionTimer`).

- [ ] **Step 1: Failing tests:** page lists 65 items with icons only; filter "Câu gắn cờ" shows only flagged and "Xem lại tất cả 5"; "Câu chưa làm" empty state; search "12" puts Câu 12 first; "Nộp bài" opens the submit dialog and confirming calls `session.submit('manual')`; "Xem lại tất cả" on flagged starts a pass: bar reads "Câu gắn cờ 1 / 5", counter "1 / 5"; › on the last returns to the review page; unflagging during a pass keeps "/ 5"; clicking a strip segment during a pass removes the pass bar; opening one item shows "Câu N" and counter "1 / 1"; back returns to the question we came from.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement**; run — PASS; `npm test`, `npm run check`.
- [ ] **Step 4: Commit** `feat(practice): add the review page and filtered review passes`.

### Task 11: Hand check and whole-suite verification

- [ ] **Step 1:** `npm test` and `npm run check` — all green; read the output.
- [ ] **Step 2:** Run the app (`npm run tauri dev`), Capstone and a checkpoint at 1280x820 and 960x640, light and dark: tool row y equal on a 1-line and a 5-line question (devtools), highlight yellow in both themes, drawing never answers, flag on strip/list/review, "Xem lại" locked until 65/65, review filter + pass + submit, exit and resume keep annotations, timeout still submits. Practice: list dialog works, "Nộp bài" unchanged. Daily review unchanged.
- [ ] **Step 3:** Record results (and any deviation as `Ruling:`) in the execution ledger. No commit if nothing changed.

## Execution order

Task 1 → Task 3 → Task 2 → Task 4 → Task 5 → Task 6 → Task 7 → Task 8 → Task 9 → Task 10 → Task 11. Tasks 3 and 4 touch disjoint new files and may run in parallel; 6, 7 and 8 likewise after Task 5.
