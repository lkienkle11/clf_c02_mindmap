# Question list dialog, exam tools (highlight, draw, flag) and the review page: design

Date: 2026-12-05. Branch: to be cut from `main` (with the owner's permission) after the plan is approved.
Mockup (accepted by the owner on 2026-12-05: "chắc được rồi. next step"): [2026-12-05-question-navigator-and-exam-review-tools-mockup.html](2026-12-05-question-navigator-and-exam-review-tools-mockup.html), notes: [2026-12-05-question-navigator-and-exam-review-tools-mockup-notes.md](2026-12-05-question-navigator-and-exam-review-tools-mockup-notes.md). Made by Codex (gpt-6.2-sol high) with impeccable, taste-skill, frontend-ui-engineering and ui-ux-pro-max over four rounds; each round checked by the orchestrator in a browser at 1280 and 390, light and dark. Open it in a browser; the "MOCKUP" bar only drives the demo. **The mockup is binding for visual details (layout, colours, icons, motion, spacing); this spec is binding for behaviour.** Nobody has tried real pointer dragging for highlight or drawing in the mockup.

## Intent and why

The owner sat the real CLF-C02 exam at a Pearson VUE centre and wants the app's exams to feel like it, so practising here prepares for the real screen:

1. Finding a question in a 65-question attempt means stepping or scanning the strip; there is no list with the question text and no search.
2. The real exam lets you highlight keywords, take notes, flag doubtful questions and see a review screen before you submit; the app has none of these.

Success: from any question a learner opens a list of all questions, finds one by number or words, and jumps to it; in checkpoint and Capstone exams the learner highlights keywords in yellow, draws notes over the question and options, flags doubtful questions, and after answering everything reviews all / unanswered / flagged questions before submitting. None of it moves the existing layout (the v0.5.0 screen stays as it is).

## Scope by mode

| Feature | Topic practice | Daily review | Checkpoint exam | Capstone exam |
|---|---|---|---|---|
| G1 question list dialog | yes (no flag icons) | no | yes | yes |
| G2 tool row (highlight, draw, flag) | no | no | yes | yes |
| G3 "Xem lại" button replaces "Nộp bài" | no (keeps "Nộp bài") | no | yes | yes |
| G4 review page and filtered review pass | no | no | yes | yes |

"Bài kiểm tra session" in the owner's words is the checkpoint exam (Kiểm tra mốc). Daily review is out of scope because the owner named three modes (practice, session, Capstone). All new code lives inside the shared `PracticeSessionView.svelte` world, switched on by the existing `mode` value (`practice | review | checkpoint | capstone`).

## Goals

### G1. Question list dialog

- The existing "list icon + `x / y đã làm`" label at the left of the question strip header (`QuestionStrip.svelte`) becomes a button (same look, plus hover/focus states). It opens a dialog titled "Danh sách câu hỏi", built on the existing `Modal.svelte`.
- Top: a labelled search input "Tìm câu hỏi", placeholder "Số câu hoặc nội dung". Bottom line: "Hiển thị {shown} / {total} câu" (polite live region). Empty result: a short message in the list area.
- Body: every question of the attempt, in attempt order, vertically. Each item:
  - first line **"Câu N"** in bold (N = position + 1);
  - below it the question text in normal weight, **at most 2 lines with an ellipsis**, 1 line when short;
  - on the right, **icons only, no words** (owner: "bỏ cái chữ đã làm, chưa làm. Only icon"): answered = check-circle, unanswered = empty circle, plus a flag icon when flagged (checkpoint/Capstone only); each icon has an accessible name ("đã làm", "chưa làm", "đã gắn cờ");
  - the current question is marked (accent border and a small marker after "Câu N", per the mockup) and has `aria-current`.
- On open, the list scrolls so the current question is visible. Clicking an item (or Enter on it) goes to that question (the same `go()` path as the strip: announcement and focus to the legend) and closes the dialog. Esc, the X and the backdrop close it without moving.
- Search (shared helper with G4): trimmed, case- and accent-insensitive. A query of digits, or "câu 12" / "Câu 12", matches question number N exactly first; any query also matches the question text (substring). Number matches come first, then text matches, each in attempt order. The question text searched is the English text shown on screen.

### G2. Tool row (checkpoint and Capstone)

- A **fixed-height row (48px) directly ABOVE the question text**, at the top of the reading column, **sticky** at the top of the scrolling middle band. Its top edge is at the same y on every question, whatever the question's length, in every tool mode and at every width (owner: the problem is the row moving up or down with the content, i.e. CLS). The gap between the top band and the row is small (about 24px at 1280, per round 4 of the mockup).
- Normal mode: three toggle buttons "Tô sáng", "Vẽ", "Gắn cờ" (icon + label; icon-only at narrow widths, with tooltip and `aria-label`, per the mockup). "Gắn cờ" shows a pressed state "Đã gắn cờ" (`aria-pressed`).
- **Highlight mode** ("Tô sáng" pressed): the row shows a back button (left-arrow icon, tooltip and `aria-label` "Quay về"), the highlighter (active) and an eraser for this question's highlights, plus a one-line hint inside the row ("Bôi chọn để tô. Nhấn đoạn đã tô để bỏ."). Selecting text inside the question text or an option's text paints it **yellow, the same yellow in light and dark theme**, with dark text for contrast in both. Clicking a painted span removes that span; the eraser removes all highlights of the current question. Answering stays possible in highlight mode, but a text selection made inside an option must not toggle that option.
- **Draw mode** ("Vẽ" pressed): the row shows the back button, pen (active), eraser, "Xóa hết" (clear this question's strokes) and the hint "Đã khóa chọn đáp án. Kéo để vẽ." A drawing layer covers the question text and the option list; pointer drags draw freehand strokes (one colour, the accent ink per the mockup). **Answering is locked** while drawing: option cards get the subtle locked look from the mockup and a drawing cursor; clicks and keys on options do nothing. The eraser removes whole strokes it touches.
- Back button or Esc leaves highlight/draw mode and returns to normal answering. Changing question also returns to normal mode (orchestrator's call: a learner arriving at a new question expects to answer it).
- Highlights and strokes belong to one question of one attempt and are shown whenever that question is on screen in this attempt (including filtered review passes). They are not shown on the result page.
- **Flag** marks the current question "to review later". Flagged questions show: a small flag under their segment in the question strip, "Gắn cờ" in the strip legend (checkpoint/Capstone only), the flag icon in the G1 list and on the review page.
- Toggling any mode never changes the row height and never moves anything below it.

### G3. "Xem lại" button (checkpoint and Capstone)

- In the bottom bar, the "Nộp bài" button is replaced by **"Xem lại"** (list-check icon + label) in the same slot and the same size (no layout shift). Practice keeps "Nộp bài" and its existing submit dialog.
- **The review page opens only when every question is answered** (owner). While any question is unanswered, "Xem lại" is disabled and its tooltip (and accessible description) says how many remain ("Làm hết 65 câu để xem lại. Còn {n} câu."). Going past the last question with unanswered questions left does nothing (next stays disabled at the last question, as today).
- When every question is answered: "Xem lại" opens the review page, and "›" on the last question also opens it.
- The timeout path is unchanged: when time runs out the attempt submits automatically, review page or not.
- Exit (door icon) is unchanged.

### G4. Review page (checkpoint and Capstone)

- A view inside the same session screen (top band and timer stay; the timer keeps running). It replaces the middle band and the bottom bar; the question strip is hidden while it shows (mockup). Title "Xem lại bài làm", then counts with icons: "{a} Đã làm · {u} Chưa làm · {f} Đã gắn cờ".
- Controls: search input "Tìm câu hỏi" (G1 rules) and a filter dropdown "Lọc theo trạng thái": **Tất cả câu hỏi**, **Câu chưa làm**, **Câu gắn cờ** (each with its count). "Hiển thị {shown} / {total} câu".
- List: every question matching filter and search, in order, items as in G1 (bold "Câu N", 2-line text, icons only). Clicking an item opens that question in a single-question visit: the exam screen with a "Về trang xem lại" control (see the filtered pass bar below, with the label "Câu {N}").
- Bottom action bar (sticky, as on the result page): left "‹" back to the exam (returns to the question the learner came from), right **"Xem lại tất cả"** with the count of the current filter as a badge, and **"Nộp bài"** (primary). "Nộp bài" opens the existing submit confirmation dialog (all answered, so "Bạn đã trả lời tất cả câu hỏi.").
- **"Xem lại tất cả" follows the filter** (owner): flagged = go through only the flagged questions; unanswered = only the unanswered ones; all = every question. Disabled when the filter has 0 questions.
- **Filtered review pass:** a thin bar under the top band shows the filter icon and name and the position in the pass ("Câu gắn cờ 2 / 5") and a "Về trang xem lại" button. The bottom bar's counter shows the pass position ("2 / 5") and ‹ › move inside the pass. "›" on the last question of the pass, or "Về trang xem lại", returns to the review page. The pass's question list is fixed when the pass starts, so unflagging or changing an answer does not reorder it.
- Because the review page requires every question answered, "Câu chưa làm" is normally empty; it stays (owner's spec) and shows an empty state. If a learner clears an answer during a pass (single-choice clear exists since v0.5.0), returning to the review page is still allowed; "Câu chưa làm" then lists that question. (Builder: do not block the way back.)

## Data and persistence (approach A, chosen by the owner)

Migration `0010_attempt_annotations.sql` adds three columns to `attempt_questions`, following `0009_attempt_help.sql`:

- `flagged INTEGER NOT NULL DEFAULT 0 CHECK (flagged IN (0, 1))`
- `highlights TEXT NOT NULL DEFAULT '[]'`: JSON array of `{ part: 'stem' | <option key>, start: number, end: number }`, character offsets into the plain text of that part as displayed (option keys, not displayed letters, so the shuffled order does not matter). Overlapping or touching ranges are merged on save.
- `strokes TEXT NOT NULL DEFAULT '[]'`: JSON array of strokes `{ points: [x, y][] }` with x, y normalised to the drawing layer's width (0..1, y scaled by the same width so shapes keep their proportions when the window is resized). Points are thinned on save (builder's tolerance).

`records.ts` `AttemptQuestionRow` and `SessionQuestion` gain `flagged`, `highlights`, `strokes`. The attempts repository gains `saveFlag`, `saveHighlights`, `saveStrokes` (one UPDATE each, like `saveElimination`). `PracticeSession` gains `toggleFlag(position)`, `setHighlights(position, ranges)`, `setStrokes(position, strokes)`, saving through the repository with the same error handling as selections (toast on failure, state rolled back). Resume restores all three. Old rows get the defaults. Annotations are not used by scoring, stats, re-grade or reports.

Review-page state (open or not, current filter, pass list and position) is screen state only, not persisted: resuming an attempt opens the exam screen at question 1, exactly as today (the current position is not stored, and this feature does not add it).

New rows are inserted with `flagged = 0`, `highlights = '[]'`, `strokes = '[]'` (the INSERT in `attempts.ts` and every row literal in tests gain the three fields). Like `select`, the three save methods do nothing once the attempt is submitted or exited.

## Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | three columns on `attempt_questions` | same pattern as `eliminated`; resume keeps everything; one migration | **chosen by the owner** |
| B | new `attempt_annotations` table | cleaner separation, more code (table, repo, joins) | rejected |
| C | persist the flag only; highlights and strokes in memory | fastest; annotations lost on exit/resume | rejected |

Highlight rendering (orchestrator's call): wrap ranges in `<mark>` elements generated from the stored offsets (works in every WebView the app ships on). Rejected: the CSS Custom Highlight API (support differs across the macOS WebKit versions the app supports). Drawing (orchestrator's call): one `<canvas>` (or SVG) layer over the question panel, pointer events with pointer capture, redrawn from the stored strokes.

## Non-goals

- No strikethrough of options (Pearson VUE's other tool); the owner asked for drawing.
- No annotations on the result page, in history or in reports.
- No review page or tools in topic practice or daily review.
- No change to scoring, timing, pass marks, the strip's look (except the small flag marks under flagged segments and the "Gắn cờ" legend entry in checkpoint/Capstone, within the strip's existing height), the knowledge dialog or the help powers.
- No colour choice for the pen or highlighter.

## Anti-goals (a failure even if it works)

- Anything in the existing screen moves: top band, strip, bottom bar, reading column, or the tool row's y between questions (CLS).
- Words "Đã làm / Chưa làm" in list items.
- A drawing pass that selects an answer, or a highlight drag that toggles an option.
- Submitting a checkpoint/Capstone exam from anywhere but the review page (except timeout).

## Accessibility and responsive

- Every icon-only control has `aria-label` and the existing `IconTip`; toggles use `aria-pressed`; the dialog and the review page are keyboard-complete (Tab order, Esc, Enter); focus returns to the trigger when the dialog closes; the review page moves focus to its heading.
- Highlight and drawing need a pointer; keyboard users have flag, list and review (builder-check answer 4).
- `prefers-reduced-motion`: no animated transitions for the dialog, rows and page switch.
- Widths 1280, 960, 768, 390 as in the mockup (icon-only tools and compact action bar at 390).

## Copy (Vietnamese, new i18n keys in `vi.json` and `en.json`)

Dialog title "Danh sách câu hỏi"; "Tìm câu hỏi"; "Số câu hoặc nội dung"; "Hiển thị {shown} / {total} câu"; "Không có câu nào khớp."; "Tô sáng"; "Vẽ"; "Gắn cờ" / "Đã gắn cờ"; "Quay về"; "Bút"; "Tẩy"; "Xóa hết"; the two hints; "Xem lại"; "Làm hết {total} câu để xem lại. Còn {n} câu."; "Xem lại bài làm"; "Lọc theo trạng thái"; "Tất cả câu hỏi"; "Câu chưa làm"; "Câu gắn cờ"; "Xem lại tất cả"; "Về trang xem lại"; accessible names "đã làm", "chưa làm", "đã gắn cờ", "đang xem". English equivalents for `en.json`. Final wording follows the mockup.

## Builder-check answers (orchestrator's calls, 2026-12-05)

A reviewer read this spec as the builder (Sonnet 5.5 medium, chosen by the owner). Its questions, settled here:

1. **Strip and list during a filtered pass:** clicking a strip segment or a G1 list item ends the pass and goes to that question in the normal exam screen (pass bar disappears, the bottom bar shows "N / 65" and "Xem lại").
2. **Single-question visit** from the review page is a pass of length 1: bar "Câu {N}", counter "1 / 1", ‹ disabled, › returns to the review page.
3. **Exit on the review page:** the review action bar keeps the exit (door) icon next to ‹, same tooltip and confirmation as today.
4. **Keyboard highlighting is not offered:** highlight and draw need a pointer (the question is a `<legend>`, options are `<label>`s). Keyboard users have flag, list and review. Known limit; replaces the sentence in "Accessibility and responsive".
5. **Search helper:** a new pure helper for G1 and G4 (number first, then question text only; options not searched). The result page's `filterResultItems` (`logic/result-filter.ts`) stays as it is.
6. **Submitting after clearing an answer during a pass:** "Nộp bài" stays enabled on the review page; the existing submit confirmation already states how many questions are unanswered.
7. **Drawings after a resize or re-wrap** can drift from the text under them. Known limit; strokes are kept in layer-width units only.
8. **Next button:** today it is disabled at the last question. In checkpoint/Capstone it becomes enabled there when every question is answered (opens the review page), and inside a pass › on the last item returns to the review page. Practice and daily review keep today's behaviour; tests split by mode.
9. **Esc** leaves highlight/draw mode only when no dialog or menu is open (the `Modal`/`MenuButton` Esc handling wins).
10. **Help powers in draw mode:** checkpoint and Capstone have no help menu (⋯ is practice only), so nothing can change an answer while drawing.
11. **Question text moves down in exams:** in checkpoint/Capstone the 48px tool row sits above the question, so the question starts lower than in v0.5.0 by the row plus its gap, the same on every question. This was accepted by the owner in the mockup (rounds 3-4); practice and daily review keep today's position.

## Left to the builder

- Component split and file placement (for example `QuestionListDialog.svelte`, `ExamToolRow.svelte`, `ReviewPage.svelte`, a pure `question-search.ts`, `highlight-ranges.ts`, `strokes.ts` with unit tests), following `structure-codebase`.
- Exact stroke thinning, hit-testing for the eraser, and how `<mark>` wrapping coexists with the option buttons' markup.
- Tests: unit tests for search, range merging, stroke normalisation, the review gate (all answered), filter and pass navigation; component tests for each new component and for the CLS rules (tool row position independent of question length, "Xem lại" slot equal to "Nộp bài"); migration test for 0010.
