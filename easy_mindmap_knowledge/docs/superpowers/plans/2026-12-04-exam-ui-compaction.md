# Compact question screen, question strip, options menu and lesson picker: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the layout shift on the question screen of all four modes (practice, daily review, checkpoint, Capstone), replace the number grid with a one-row question strip, fold the helps into one options menu, and give the knowledge dialog a clock beside X and a searchable lesson picker with scroll-spy.

**Architecture:** `PracticeSessionView.svelte` stays the one view for all four modes and becomes three bands: pinned top band (title, timer), a middle band that is the only part that scrolls, and a pinned bottom area (question strip band above a fixed-height bottom bar). New focused components (`QuestionStrip`, `OptionsMenu`, `LessonPicker`) each own one widget; their pure maths (slot targeting, magnification, menu items, diacritic folding, scroll-spy) lives in small `.ts` modules tested without the DOM. `Modal.svelte` gains two optional snippets (beside X, under the title row) and ignores an Escape another handler already took.

**Tech Stack:** Svelte 5 runes, TypeScript, Tailwind 4 tokens (`src/ui/tokens.css`, light + `:root[data-theme='dark']`), Phosphor icons through `unplugin-icons` (`~icons/ph/...`), Vitest + @testing-library/svelte + @testing-library/user-event, Tauri 2 webview.

**Spec:** `docs/superpowers/specs/2026-12-04-exam-ui-compaction-and-review-dialog-design.md`. **Approved mockup (binding for visuals):** `docs/superpowers/specs/2026-12-04-exam-ui-compaction-mockup.html` (open in a browser; the "MOCKUP" bar only drives the demo). Read both before any task. Where they disagree on behaviour the spec wins; raise it, do not guess.

## Global Constraints

- No new runtime dependency. No CSS anchor positioning, no Popover API.
- Every colour through a token in `src/ui/tokens.css`, defined for light and dark (`src/ui/no-hardcoded-colours.test.ts` and `tokens.test.ts` must stay green). New text/background pairs reach 4.5:1 (3:1 for large text and non-text UI) in both themes.
- Every user-facing string through i18n with the key added to both `src/i18n/vi.json` and `src/i18n/en.json`.
- Icon buttons: `aria-label` plus the existing `IconTip` tooltip; no text line ever renders under a button.
- Motion: menu and picker fade plus 4px slide about 150ms; strip magnification with `transform` only; all of it off under `prefers-reduced-motion: reduce`.
- Within one attempt only the middle band's content may change position; top band, strip band and bottom bar never move (question length, reveal, eliminate, messages).
- Messages of the question screen are toasts (G1 "Messages are toasts"): icon, auto-dismiss, close X, `role="status"`, `role="alert"` for failures, a repeated trigger replaces instead of stacking.
- Pointer tests use `userEvent` (full pointerdown → click sequence), never a bare `element.click()` or `fireEvent.click` for picker rows, menu items or strip slots.
- Window sizes to check by hand: 1280x820 (default) and 960x640 (minimum, `src-tauri/tauri.conf.json`).
- Commits: `type(scope): description`, body with **Scope:**, **What did:**, **Reviewed:**, **Tested:**; no AI attribution or co-author trailers.
- Verification commands: `npx vitest run <file>` per task; `npm test` (full suite) and `npm run check` (svelte-check) before every commit.

## Review Focus

1. **Strip at 114 questions in a 960px window** (topic practice "all", IAM & Security): one row, no overflow, a click at any x lands on the highlighted slot. Test in Task 5 (`targets every slot across 114 questions at 960px`).
2. **Picker Esc inside the knowledge dialog**: first Esc closes the panel only, the dialog stays open; second Esc closes the dialog. Tests in Task 4 (Modal ignores a handled Escape) and Task 9 (picker).
3. **Real-pointer selection in the picker** (the mockup bug): `userEvent.click` on a row jumps and updates the label. Test in Task 9 (`chooses a lesson with a real pointer sequence`).
4. **Daily review question whose topic has no lesson**: `⋯` shows one dimmed "Xem lại kiến thức" item with the `review.noLesson` reason, not a missing button. Test in Task 6 (`menuItems` table) and Task 7.
5. **Failure while clearing a single-choice answer** (save rejects): the radio returns to checked, an error toast shows, nothing moves. Test in Task 3 (`restores the selection and shows an error toast when clearing fails`).

---

### Task 1: Tokens for the bands, mode accents, strip and warning clock

**Files:**
- Modify: `src/ui/tokens.css` (light `@theme` block and `:root[data-theme='dark']`)
- Test: `src/ui/tokens.test.ts`

**Interfaces:**
- Produces (Tailwind utilities through `--color-*`): `header` / `header-foreground` / `header-muted` / `header-inset` (top band), `mode-practice`, `mode-review`, `mode-checkpoint`, `mode-capstone` (accent on the header), `reading` (middle band surface), `rail` (strip band surface), `strip-pending` (unanswered bar), `row-selected` (current lesson row / active menu item), `clock-warning` (timer under 5 minutes).
- Values: take them from the mockup's `:root` and `[data-theme=dark]` blocks (`--header-surface`, `--header-inset`, `--header-ink`, `--header-muted`, `--mode-*`, `--reading-surface`, `--rail-surface`, `--color-question-pending`, `--row-selected`). `clock-warning`: builder's ruling within the palette (e.g. the existing `leaf-review-ink` hue), contrast ≥ 4.5:1 on `header` and on `surface` in both themes.

- [ ] **Step 1: Write the failing test** in `tokens.test.ts`: every new token name above exists in the light block and in the dark block; contrast pairs `header-foreground`/`header` ≥ 4.5, `header-muted`/`header` ≥ 4.5, `clock-warning`/`header` ≥ 4.5, `clock-warning`/`surface` ≥ 4.5, `strip-pending`/`rail` ≥ 3, `primary`/`rail` ≥ 3 (use the existing contrast helper of `src/ui/contrast.ts`).
- [ ] **Step 2: Run** `npx vitest run src/ui/tokens.test.ts` — Expected: FAIL, tokens missing.
- [ ] **Step 3: Add the tokens** to both theme blocks with a one-line comment per group.
- [ ] **Step 4: Run** the same command — Expected: PASS; then `npm test` green.
- [ ] **Step 5: Commit** `feat(ui): add tokens for the question screen bands and strip`.

### Task 2: Toasts carry parameters and replace instead of stacking

**Files:**
- Modify: `src/ui/toast.svelte.ts`, `src/app/App.svelte:62-70`
- Test: `src/ui/toast.test.ts`

**Interfaces:**
- Produces: `toasts.show(key: string, kind?: ToastKind, params?: Record<string, string | number>): void`; `Toast` gains `params?: Record<string, string | number>`. Showing a key that is already on screen dismisses the old one first (one toast per key). `App.svelte` renders `i18n.t(t.key, t.params)`.
- Kind `error` maps to `role="alert"` in `NoticeStack` if it does not already; check and add a test there only if missing.

- [ ] **Step 1: Write the failing tests**
  - `shows the params with the toast`: `toasts.show('practice.pickLimit', 'warning', { count: 2 })` → `toasts.items[0].params` equals `{ count: 2 }`.
  - `replaces a toast with the same key`: show `'a'` twice → `toasts.items.length === 1` and its id is the second one; its timer restarts (advance `TOAST_MS - 1` after the second show → still present).
- [ ] **Step 2: Run** `npx vitest run src/ui/toast.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** in `toast.svelte.ts`; pass params in `App.svelte`.
- [ ] **Step 4: Run** the test file, then `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): let toasts take parameters and replace same-key toasts`.

### Task 3: Answer rules on the question panel: clear a single choice, pick limit, errors as toasts

**Files:**
- Modify: `src/features/practice/ui/QuestionPanel.svelte`
- Modify: `src/i18n/vi.json`, `src/i18n/en.json`
- Test: `src/features/practice/ui/QuestionPanel.test.ts`

**Interfaces:**
- Consumes: `toasts.show` (Task 2); existing `session.select(position, keys)` (an empty array clears and saves).
- Produces: `QuestionPanel` props unchanged except `onfailed` is removed; the panel shows its own error toast `practice.selectFailed` (kind `error`). New props: `onannounce: (text: string) => void` (the view's polite live region).
- New i18n keys: `practice.pickLimit` = "Chỉ chọn {count} đáp án." / "Choose only {count} answers."; `practice.cleared` = "Đã bỏ chọn." / "Selection cleared.".
- Single choice: clicking (or Space on) the checked radio clears it. Radios do not fire `change` when already checked, so handle `onclick` on the radio: if it was checked before the click, `preventDefault`, call `choose([])`, announce `practice.cleared`.
- Multi choice: a pick beyond `question.correct.length` is refused (checkbox stays unchecked) and shows the toast `practice.pickLimit` with `{ count }`, kind `warning`. The owner accepted this behaviour in the mockup review (it is what the mockup does; he only asked that the message be a toast). Mark it as a Ruling in the ledger.

- [ ] **Step 1: Write the failing tests** (use `userEvent.setup()`; mount as the existing tests do)
  - `clears a single-choice answer when the selected option is clicked again`: click option A, click A again → no radio checked, `session.questions[pos].selected` is `[]`, `onannounce` called with "Đã bỏ chọn.".
  - `switches a single-choice answer to another option`: click A then B → only B checked.
  - `refuses a pick beyond the number of correct answers`: on a multi question with 2 correct, check three boxes → third unchecked, `selected.length === 2`, `toasts.items` has key `practice.pickLimit` with `{ count: 2 }`.
  - `restores the selection and shows an error toast when clearing fails`: make `services.repos.attempts.saveAnswer` reject once, click the checked radio → it is checked again and `toasts.items` has `practice.selectFailed` with kind `error`.
- [ ] **Step 2: Run** `npx vitest run src/features/practice/ui/QuestionPanel.test.ts` — Expected: the four new tests FAIL.
- [ ] **Step 3: Implement** in `QuestionPanel.svelte`; add the keys; update the one caller (`PracticeSessionView`) to pass `onannounce` and drop `onfailed`.
- [ ] **Step 4: Run** the file, then `npm test` — Expected: PASS (update existing `onfailed` assertions in `PracticeSessionView.test.ts` to expect the toast; same intent).
- [ ] **Step 5: Commit** `feat(practice): clear a single answer, limit multi picks, report failures as toasts`.

### Task 4: Modal slots beside X and under the title; Escape already handled is ignored

**Files:**
- Modify: `src/ui/Modal.svelte`
- Test: `src/ui/Modal.test.ts`

**Interfaces:**
- Produces: `Modal` props `headerExtra?: Snippet` (rendered in the title row, immediately left of the close button, vertically centred with the title) and `subheader?: Snippet` (pinned between the title row and the scrolling body, does not scroll). `onWindowKeydown` returns early when `e.defaultPrevented` for Escape.
- The title row becomes a flex row (`h2` grows, extra, close button), replacing the absolute close button, so the extra never overlaps the title. Keep `data-modal-close`, the 44px close target and focus order (extra before close).

- [ ] **Step 1: Write the failing tests**
  - `renders headerExtra in the title row before the close button`: the extra's node and the close button share a parent; `extra.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING`.
  - `renders subheader outside the scrolling body`: subheader node is not inside the element bound to `body`.
  - `ignores an Escape that another handler prevented`: inside the dialog an element with `onkeydown={(e) => e.key === 'Escape' && e.preventDefault()}`; `await user.keyboard('{Escape}')` with focus there → `onclose` not called; Escape from another focused element → called once.
- [ ] **Step 2: Run** `npx vitest run src/ui/Modal.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the file and `npm test` — Expected: PASS (existing focus-trap and title tests unchanged).
- [ ] **Step 5: Commit** `feat(ui): add header and subheader slots to Modal, respect a handled Escape`.

### Task 5: Question strip

**Files:**
- Create: `src/features/practice/ui/strip-math.ts`, `src/features/practice/ui/strip-math.test.ts`
- Create: `src/features/practice/ui/QuestionStrip.svelte`, `src/features/practice/ui/QuestionStrip.test.ts`
- Delete: `src/features/practice/ui/QuestionNav.svelte`, `QuestionNav.test.ts` (their behaviour tests move into `QuestionStrip.test.ts` with the same intent: labels, `aria-current`, go on activate)
- Modify: `src/i18n/vi.json`, `src/i18n/en.json`

**Interfaces:**
- `strip-math.ts`:
  - `slotAt(x: number, width: number, count: number): number` — index from pointer x over the untransformed strip, `Math.floor(x / (width / count))` clamped to `[0, count - 1]`. Decade gaps are visual only and are inside the slots (slot width is uniform), so targeting stays uniform.
  - `magnifyScale(distance: number): number` — distance in slots from the hovered slot; `1.8` at 0, falling smoothly to `1` at distance ≥ 3 (e.g. `1 + 0.8 * max(0, 1 - (d/3))²`; exact curve per mockup).
- `QuestionStrip.svelte` props: `questions: readonly SessionQuestion[]`, `index: number`, `ongo: (index: number) => void`. Renders `<nav aria-label={practice.navLabel}>`, a header line with the answered count (`practice.stripAnswered` = "{done} / {total} đã làm" / "{done} / {total} answered") and the legend (`practice.stripLegendDone` "Đã làm"/"Answered", `practice.stripLegendTodo` "Chưa làm"/"Not answered"), then one row:
  - Visual layer: one bar per question (8px tall, 2px gap, extra gap after every 10th), states answered / unanswered / current from Task 1 tokens; `transform` magnification driven by `magnifyScale` from the pointer slot; none under reduced motion.
  - Hit layer: one pointer surface over the row, 28px tall; `pointermove` sets the hovered slot via `slotAt`, `click` calls `ongo(slotAt(...))`. Tooltip on the hovered slot: `practice.stripTip` = "Câu {n} · {state}" with `practice.stripDone` "đã làm"/"answered" and `practice.stripTodo` "chưa làm"/"not answered".
  - Keyboard layer: one `button` per question in a roving-tabindex group (only the current question has `tabindex=0`); ← → move focus, Home/End, Enter/Space call `ongo`; labels from the existing `practice.navAnswered` / `navUnanswered` / `navCurrent`; `aria-current="step"` on the current one. Focus shows the same highlight and tooltip.
  - Full window width with page padding (the parent places it; the component fills its container).

- [ ] **Step 1: Write the failing pure tests** (`strip-math.test.ts`): `slotAt(0, 1000, 65) === 0`; `slotAt(999.9, 1000, 65) === 64`; `slotAt(-5, 1000, 65) === 0`; `slotAt(1200, 1000, 65) === 64`; `targets every slot across 114 questions at 960px` (for each i, `slotAt((i + 0.5) * 896 / 114, 896, 114) === i`, 896 = 960 minus page padding); `magnifyScale(0) === 1.8`, `magnifyScale(3) === 1`, strictly decreasing for 0 < d < 3.
- [ ] **Step 2: Run** `npx vitest run src/features/practice/ui/strip-math.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `strip-math.ts`; run — Expected: PASS.
- [ ] **Step 4: Write the failing component tests** (`QuestionStrip.test.ts`, `userEvent`):
  - one button per question with the existing labels; current has `aria-current="step"`; only it is tabbable.
  - `ArrowRight` then `Enter` calls `ongo(index + 1)`; `End` focuses the last.
  - a pointer click on the hit surface at x for slot 30 calls `ongo(30)` (stub `getBoundingClientRect` to width 1000; use `user.pointer` with coords).
  - answered count text "1 / 3 đã làm" after one answer.
- [ ] **Step 5: Run** the file — Expected: FAIL. **Implement** `QuestionStrip.svelte`. Run — Expected: PASS.
- [ ] **Step 6: Commit** `feat(practice): add the one-row question strip`.

### Task 6: Options menu

**Files:**
- Create: `src/features/practice/logic/options-menu.ts`, `src/features/practice/logic/options-menu.test.ts`
- Create: `src/ui/MenuButton.svelte`, `src/ui/MenuButton.test.ts` (generic ARIA menu button; no practice knowledge)
- Modify: `src/i18n/vi.json`, `src/i18n/en.json`

**Interfaces:**
- `options-menu.ts`:
  ```ts
  export type MenuItemId = 'knowledge' | 'reveal' | 'eliminate';
  export interface OptionsMenuItem { id: MenuItemId; labelKey: string; labelParams?: Record<string, number>; uses?: string; disabledReasonKey: string | null }
  export function optionsMenuItems(input: {
    hideKnowledge: boolean; allowReview: boolean; isReview: boolean; knowledgeTopicId: string | null;
    helpMode: HelpMode; revealRefusal: HelpRefusal | null; eliminateRefusal: HelpRefusal | null;
    helpLeft: { reveal: number; eliminate: number };
  }): OptionsMenuItem[];
  ```
  Rules from spec G3: knowledge item unless `hideKnowledge` (reason `practice.reviewDisabled` when `!allowReview`, `review.noLesson` when review has no topic); `helpMode === 'reveal'` → item `practice.help.reveal` (no uses); `helpMode === 'powers'` → `practice.help.revealShort` and `practice.help.eliminateShort` with `uses = "{left}/{max}"`; refusal reasons map `noneLeft` → `practice.help.noneLeft`, `revealed` → `practice.help.blockedRevealed`, `noWrong` → `practice.help.noWrong`, `already` → `practice.help.alreadyRevealed` (new key, "Câu này đã hiện đáp án." / "The answer is already shown."). `HelpMode` comes from `@/persistence/records`, `HelpRefusal = 'off' | 'noneLeft' | 'revealed' | 'noWrong' | 'already'` from `logic/help.ts`; `revealCheck`/`eliminateCheck` return `null | HelpRefusal` (null = usable).
- New i18n keys: `practice.options` = "Tùy chọn" / "Options"; `practice.help.revealShort` = "Hiện đáp án đúng" / "Show the correct answer"; `practice.help.eliminateShort` = "Loại 2 đáp án sai" / "Remove 2 wrong answers".
- `MenuButton.svelte` props: `label: string`, `items: { id: string; label: string; meta?: string; icon?: Component; disabledReason?: string | null }[]`, `onselect: (id: string) => void`, `trigger?: Snippet` (icon content). Behaviour: `aria-haspopup="menu"`, `aria-expanded`; Enter/Space/↓ open with focus on the first enabled item; ↑ ↓ move (skip nothing: disabled items are focusable but not activatable, `aria-disabled="true"`, reason as `aria-describedby` and tooltip); Enter activates; Esc (with `preventDefault`, so a Modal ignores it) or a pointer press outside closes and returns focus to the button; opens upward, anchored to the button, `position: absolute`; fade + 4px slide 150ms, none under reduced motion.

- [ ] **Step 1: Write the failing table test** `optionsMenuItems` for: practice with show-answer (knowledge + reveal); practice, review denied, show-answer off (one knowledge item, reason `practice.reviewDisabled`); daily review, topic with no lesson (knowledge, reason `review.noLesson`); checkpoint powers 3/3 (reveal + eliminate, uses "3/3", knowledge absent because `hideKnowledge`); checkpoint powers after reveal on this question (eliminate reason `practice.help.blockedRevealed`); Capstone / checkpoint without helps (`[]`).
- [ ] **Step 2: Run** `npx vitest run src/features/practice/logic/options-menu.test.ts` — FAIL; **implement**; run — PASS.
- [ ] **Step 3: Write the failing `MenuButton` tests** (`userEvent`): opens on click with focus on the first enabled item; ↓ moves; Enter on an enabled item calls `onselect(id)` and closes, focus back on the button; a disabled item does not call `onselect` and exposes its reason as accessible description; Esc closes and returns focus; a click outside closes.
- [ ] **Step 4: Run** `npx vitest run src/ui/MenuButton.test.ts` — FAIL; **implement**; run — PASS; `npm test` green.
- [ ] **Step 5: Commit** `feat(practice): add the options menu and its item rules`.

### Task 7: Question screen in three bands

**Files:**
- Modify: `src/features/practice/ui/PracticeSessionView.svelte`, `src/features/practice/ui/SessionTimer.svelte`
- Modify: `src/features/review/ui/ReviewScreen.svelte`
- Modify: `src/i18n/vi.json`, `src/i18n/en.json` (only if a new label is needed; reuse `practice.previous`, `practice.next`, `practice.exit`, `practice.submit`, `practice.options`)
- Test: `src/features/practice/ui/PracticeSessionView.test.ts`, `src/features/review/ui/ReviewScreen.test.ts`, `src/features/exam/ui/ExamScreen.test.ts`

**Interfaces:**
- Consumes: `QuestionStrip` (Task 5), `MenuButton` + `optionsMenuItems` (Task 6), `toasts` (Task 2), tokens (Task 1).
- Produces: `PracticeSessionView` new optional prop `subtitle?: Snippet` (rendered in the top band beside the title; `ReviewScreen` passes its "Đợt x/y" line). `SessionTimer` gains the warning colour (`text-clock-warning`) when `remainingMs <= 5 * 60_000`, and a `variant: 'band' | 'dialog'` prop is not needed here (Task 8 renders its own clock).
- Layout (ruling: window scroll vs inner container is the builder's choice; record it). Top band: header surface, mode icon + accent, title, subtitle, timer right. Middle: `max-w-3xl` reading column, `QuestionPanel`, the only part that scrolls. Strip band (full window width) directly above the bottom bar. Bottom bar (fixed height, reading column): left `‹` (IconTip `practice.previous`), `6 / 26` text, `›` (IconTip `practice.next`); right in order `MenuButton` (`⋯`, label `practice.options`, only when `optionsMenuItems(...)` is non-empty), exit icon (IconTip `practice.exit`), "Nộp bài" primary with text. Icons: `caret-left`, `caret-right`, `dots-three`, `sign-out`, `book-open-text`, `eye`, `scissors` (ruling, per mockup).
- Every former `alert = ...` (help failure, submit failure, exit failure, timer errors) becomes `toasts.show(key, 'error')`; the inline alert paragraph and the reason `<p>`s are removed. `ReviewScreen`'s own alert becomes a toast too.
- Menu `onselect`: `'knowledge'` → `session.openKnowledge()`; `'reveal'` / `'eliminate'` → existing `useHelp`.
- Mode identity (header icon and accent): practice `mode-practice`, review `mode-review`, checkpoint `mode-checkpoint`, Capstone `mode-capstone` (`session.kind` is `'practice' | 'review' | 'checkpoint'`; Capstone is `kind === 'checkpoint' && groupIndex === null`, as the title logic already assumes).

- [ ] **Step 1: Write the failing tests** (`PracticeSessionView.test.ts`, `userEvent`):
  - `keeps the bottom bar order: options, exit, submit`: buttons in the bottom bar by accessible name in DOM order are `Câu trước`, `Câu kế tiếp`, `Tùy chọn`, `Thoát`, `Nộp bài`.
  - `hides the options button when the menu would be empty` (checkpoint without helps; Capstone in `ExamScreen.test.ts`).
  - `reveals through the options menu`: open `Tùy chọn`, choose "Hiện đáp án đúng" → explanation shown, uses become `2/3`.
  - `shows no text under buttons`: no element with id `review-reason`, `reveal-reason`, `eliminate-reason`; the disabled knowledge item has the reason as accessible description.
  - `reports a failed help as a toast`: reject `session.reveal` → `toasts.items` has `practice.selectFailed`, no `role="alert"` paragraph inside the view.
  - `shows the timer in the warning colour under five minutes` (`SessionTimer`): `remainingMs = 299_000` → timer element has class `text-clock-warning`; `301_000` → not.
  - Strip replaces the grid: navigating with the strip moves focus to the legend and announces, as `go()` does today (port the existing grid test).
  - `ReviewScreen.test.ts`: the batch line "Đợt 1/2" is inside the top band (`within(screen.getByRole('banner'))` or the band's test id).
- [ ] **Step 2: Run** `npx vitest run src/features/practice/ui/PracticeSessionView.test.ts src/features/practice/ui/SessionTimer.test.ts src/features/review/ui/ReviewScreen.test.ts src/features/exam/ui/ExamScreen.test.ts` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** the layout per the mockup; keep `KnowledgeOverlay`, submit and exit modals unchanged in behaviour. Update old tests that asserted the removed text buttons or grid to the same intent through the new controls.
- [ ] **Step 4: Run** the same files, then `npm test` and `npm run check` — Expected: PASS, 0 svelte-check errors.
- [ ] **Step 5: No-shift check by hand** (`npm run dev`, browser at 1280x820 and 960x640, and `npm run tauri dev` once): for a short and a long question, after reveal, after eliminate, with a toast showing, record `getBoundingClientRect().top` of the bottom bar, the strip and the `⋯` button; values must be equal across all cases. Write the numbers in the ledger.
- [ ] **Step 6: Commit** `feat(practice): pin the question screen bands and move helps into the options menu`.

### Task 8: Knowledge dialog clock beside X

**Files:**
- Modify: `src/features/practice/ui/KnowledgeOverlay.svelte`, `src/features/practice/ui/PracticeSessionView.svelte` (props passed)
- Modify: `src/i18n/vi.json`, `src/i18n/en.json` (remove `practice.reviewNotice` if no longer used anywhere)
- Test: `src/features/practice/ui/KnowledgeOverlay.test.ts`

**Interfaces:**
- Consumes: `Modal` `headerExtra` (Task 4), token `clock-warning` (Task 1).
- Produces: `KnowledgeOverlay` props: `timeLeft: string | null` stays; `showClockNotice` is removed; new `warning: boolean` (caller passes `session.remainingMs !== null && session.remainingMs <= 300_000`). The clock renders in `headerExtra`: same classes as the Modal title (`text-xl font-semibold`), `tabular-nums`, a stopwatch icon (`timer`), `<span class="sr-only">{practice.timerLabel}: </span>`, `aria-live="off"`, `text-clock-warning` when `warning`. Nothing renders when `timeLeft === null`.

- [ ] **Step 1: Write the failing tests**: `shows the time beside the close button when timed` (text "44:40" inside the title row, before the close button, accessible text includes the timer label); `shows no clock when untimed`; `drops the clock notice panel` (no text "Đồng hồ vẫn chạy"); `uses the warning colour under five minutes`.
- [ ] **Step 2: Run** `npx vitest run src/features/practice/ui/KnowledgeOverlay.test.ts` — FAIL.
- [ ] **Step 3: Implement**; update `PracticeSessionView` props.
- [ ] **Step 4: Run** the file, `npm test`, `npm run check` — PASS.
- [ ] **Step 5: Commit** `feat(practice): show the remaining time beside the knowledge dialog's close button`.

### Task 9: Lesson picker with search and scroll-spy

**Files:**
- Create: `src/features/practice/ui/lesson-picker.ts`, `src/features/practice/ui/lesson-picker.test.ts`
- Create: `src/features/practice/ui/LessonPicker.svelte`, `src/features/practice/ui/LessonPicker.test.ts`
- Modify: `src/features/practice/ui/KnowledgeOverlay.svelte`
- Modify: `src/i18n/vi.json`, `src/i18n/en.json`
- Test also: `src/features/practice/ui/KnowledgeOverlay.test.ts`

**Interfaces:**
- `lesson-picker.ts`:
  - `fold(text: string): string` — lower case, NFD, strip combining marks, `đ`→`d`.
  - `filterLessons<T extends { title: string }>(lessons: readonly T[], query: string): T[]` — keeps order; matches `fold(title).includes(fold(query.trim()))`.
  - `matchRange(title: string, query: string): [start: number, end: number] | null` — range in the original title for bold highlighting.
  - `spyLesson(tops: readonly number[], scrollTop: number, viewport: number): number` — index of the lesson whose start is the last one at or above `scrollTop + viewport * 0.25` (the "top part of the reading area"); `0` when none.
- `LessonPicker.svelte` props: `lessons: readonly { id: string; title: string }[]`, `current: number`, `onchoose: (index: number) => void`. Trigger shows `{n}. {title}` and a caret; panel anchored under it, overlaying the body; search input `role="combobox"` (`aria-controls`, `aria-expanded`, `aria-activedescendant`), focused on open, placeholder `practice.lessonSearch` = "Tìm bài học…" / "Search lessons…", clear button (`practice.lessonSearchClear` "Xóa tìm kiếm" / "Clear search") when not empty; list `role="listbox"` (label `practice.lessonList` "Bài học" / "Lessons"), rows `role="option"`, `aria-selected` on the current, a check icon on the current, matched part bold, max 10 rows visible then scroll; empty text `practice.lessonNone` = "Không tìm thấy bài nào" / "No lesson found". ↑ ↓ move the active option, Enter chooses, Esc closes the panel with `preventDefault` (Modal must not close), Tab leaves and closes. Rows call `preventDefault` on `mousedown` so focus stays in the search field (do not block touch scrolling: no `preventDefault` on `touchstart`/`pointerdown` for touch). Rows have no `title` attribute. Pointer press outside the picker closes it. Motion as the menu.
- `KnowledgeOverlay`: renders `LessonPicker` in Modal `subheader` when there is at least one lesson (ruling: shown also for a one-lesson topic, for a stable position); records each lesson `article`'s `offsetTop` relative to the body; on body `scroll` sets `current = spyLesson(...)` unless a chosen jump is in progress; `onchoose(i)` sets `current = i`, sets the jump flag, scrolls the body so the lesson title is at the top (`behavior` smooth, `auto` under reduced motion), clears the flag on `scrollend` or after 600 ms, whichever first. `scrollMemory` and the footer top/bottom buttons stay.

- [ ] **Step 1: Write the failing pure tests**: `fold('Vùng Đông')` = `'vung dong'`; `filterLessons` with "vung" keeps "Vùng và AZ" and drops "Edge"; `filterLessons(list, '  ')` returns all; `matchRange('Vùng và AZ', 'vung')` = `[0, 4]`; `spyLesson([0, 500, 1200], 0, 800) === 0`, `spyLesson([0, 500, 1200], 400, 800) === 1` (400 + 200 ≥ 500), `spyLesson([0, 500, 1200], 2000, 800) === 2`.
- [ ] **Step 2: Run** `npx vitest run src/features/practice/ui/lesson-picker.test.ts` — FAIL; **implement**; run — PASS.
- [ ] **Step 3: Write the failing component tests** (`LessonPicker.test.ts` and `KnowledgeOverlay.test.ts`, `userEvent` only):
  - `opens with focus in the search field`.
  - `chooses a lesson with a real pointer sequence`: `await user.click(option 3)` → `onchoose(2)` called, panel closed, trigger label shows lesson 3.
  - `filters by title without diacritics` ("vung") and shows "Không tìm thấy bài nào" for "zzz".
  - `moves with arrows and chooses with Enter`.
  - In `KnowledgeOverlay.test.ts`: `first Escape closes the picker, the second closes the dialog` (`onclose` count 0 then 1); `rows have no title attribute`; `the label follows the scrolled lesson` (stub `offsetTop`s and `scrollTop`, fire `scroll` → label changes); `a chosen jump sets body scrollTop to the lesson start`.
- [ ] **Step 4: Run** both files — FAIL; **implement**; run — PASS; `npm test` and `npm run check` green.
- [ ] **Step 5: Check by hand** in the browser (`npm run dev`) with a real mouse: open the dialog, choose lesson 3 and lesson 5 after typing "edge"; scroll and watch the label; Esc twice. Record results in the ledger.
- [ ] **Step 6: Commit** `feat(practice): add the lesson picker with search and scroll-spy to the knowledge dialog`.

### Task 10: Whole-feature check and cleanup

**Files:**
- Modify only what the checks below show is wrong; remove now-unused i18n keys (`practice.reviewNotice`, `practice.progress` if unused) from both locale files, and any dead code from the old action row.

- [ ] **Step 1: Run** `npm test` and `npm run check` (there is no lint script) — Expected: all green; paste the summary lines in the ledger.
- [ ] **Step 2: Run** an i18n key parity check: every key in `vi.json` exists in `en.json` and the reverse (`src/i18n/i18n.test.ts` if it covers parity; otherwise add that test there first) — Expected: no difference.
- [ ] **Step 3: Check by hand in the real app** (`npm run tauri dev`), light and dark theme, 1280x820 and 960x640, each mode: practice (with and without show-answer, review denied), daily review, checkpoint with helps, Capstone, and a 114-question practice ("IAM & Security", all). Check: no band moves; strip one row with no overflow; hover magnification and tooltip; clicks on the strip land on the highlighted bar; `⋯` contents per spec G3 table; toasts clear of the bars; clock and picker in the knowledge dialog; reduced motion (macOS setting) turns motion off. Record each check with pass/fail in the ledger.
- [ ] **Step 4: Commit** any fixes found, each with its own failing test first, as `fix(practice): ...`.
