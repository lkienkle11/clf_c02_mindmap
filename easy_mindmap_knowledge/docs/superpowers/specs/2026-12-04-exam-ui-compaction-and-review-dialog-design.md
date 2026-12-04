# Compact question screen, question strip and lesson picker in the knowledge dialog: design

Date: 2026-12-04. Branch: to be cut from `main` (with the owner's permission) after the plan is approved.
Mockup (approved by the owner on 2026-12-04: "ok tốt hết rồi đó. Chốt đi"): [2026-12-04-exam-ui-compaction-mockup.html](2026-12-04-exam-ui-compaction-mockup.html). Made by Codex (gpt-6.2-sol high) with the impeccable and taste-skill skills over four rounds, reviewed by the orchestrator in a browser. Open it in a browser; the "MOCKUP" bar at the top only drives the demo and is not part of the design. The mockup is binding for visual details (layout, colours, tokens, icons, motion), this spec for behaviour. Note: the mockup places the question strip directly above the bottom bar (not under the title), which the owner accepted.

## Intent and why

Customer feedback on the question screen (practice, daily review, checkpoint exam, Capstone exam) and on the "Xem lại kiến thức" (review knowledge) dialog:

1. **Layout shift (CLS).** The question text and options differ in length from one question to the next, so the Previous/Next buttons, the question-number grid and the action row below them move on every question. The explanation shown after "show answer" and the reason lines under disabled buttons push them again.
2. **Too much on screen.** Each help ("Hiện đáp án đúng (3/3)", "Loại 2 đáp án sai (3/3)", "Hiển thị đáp án", "Xem lại kiến thức") is a full text button in the action row, and a disabled one adds a line of text under it. More helps would keep pushing the row sideways. The owner wants icon buttons with tooltips (the rule from the earlier settings work), not text, and one place for helps.
3. **Finding a lesson in the knowledge dialog** means scrolling through every lesson of the topic.
4. **The clock notice** in the knowledge dialog ("Đồng hồ vẫn chạy trong lúc bạn xem lại. 44:40" on a grey panel) is clumsy.

Success: on every question of every mode, nothing but the middle question area changes position; the action row is short (icons plus one primary button); a learner can jump to any lesson in the knowledge dialog in two clicks or by typing; the dialog's clock is a quiet bold time beside the close button.

The design below was decided in conversation with the owner on 2026-12-04 through text mockups; quoted choices are his.

## Goals

### G1. Question screen layout (all four modes)

One shared component renders all four modes today (`PracticeSessionView.svelte`); it stays the single place, so every change applies to practice, daily review, checkpoint and Capstone at once.

Three bands:

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Bài kiểm tra mốc 2                                              ⏱ 44:40  │  top band (pinned)
│ ▰▰▰▰▰▰▰▰▰▰ ▰▰▰▰▰▮▱▱▱▱ ▱▱▱▱▱▱▱▱▱▱ ▱▱▱▱▱▱▱▱▱▱ ▱▱▱▱▱▱▱▱▱▱ ▱▱▱▱▱▱▱▱▱▱ ▱▱▱▱▱  │
├──────────────────────────────────────────────────────────────────────────┤
│        question text, options, (explanation once revealed)               │  middle: the only part that scrolls
├──────────────────────────────────────────────────────────────────────────┤
│        ‹   6 / 26   ›                          ⋯    ⎋    [ Nộp bài ]     │  bottom bar (pinned, fixed height)
└──────────────────────────────────────────────────────────────────────────┘
```

- **Top band:** the title (mode or topic name, as today) on the left and the timer on the right (only when timed, as today), with a mode icon and accent (per the mockup). The **question strip** (G2) sits in its own pinned band directly above the bottom bar, with the answered count ("5 / 26 đã làm") and legend (mockup; supersedes the sketch above, which showed it under the title). The position "6 / 26" is in the bottom bar.
- **Middle:** the question panel as today (question, options, explanation after reveal), centred in a reading column of today's width (~720px, `max-w-3xl`). Only this band scrolls when the content is taller than the window.
- **Bottom bar:** pinned to the bottom of the window, fixed height, aligned to the same reading column. Left: previous `‹` icon button, the text `6 / 26` (plain text, not a button), next `›` icon button. Right, in this order: **Tùy chọn** `⋯` (G3), **Thoát** (exit icon), **Nộp bài** (primary button with text). Previous, next, options and exit are icon-only buttons with a tooltip (existing `IconTip`) and an `aria-label`. "Nộp bài" keeps its text because it is the main action.
- No text line ever appears under a button. A disabled control explains itself through its tooltip (and `aria-describedby` / accessible description), never through extra text in the layout.
- The bottom bar's height does not depend on the mode or on which helps exist; the top band's height does not depend on the question. Within one attempt, only the middle band's content changes.
- Alerts (the existing `role="alert"` error line) must not push the bands either: show them inside the middle band at its top, or as the existing toast. Builder's choice, as long as the bars do not move.
- Exit and submit confirmation modals stay as they are.
- **Messages are toasts, never inline (owner, 2026-12-04, mockup review).** "Chỉ chọn {n} đáp án." (too many picks on a multi-select question), a save failure and any other message of the question screen show as a toast that overlays the page without moving anything, placed clear of the bottom bar and the strip (phones included), with an icon, auto-dismiss, a close X, `role="status"` (`role="alert"` for failures) and reduced-motion support. A repeated trigger replaces the toast instead of stacking.
- **Single-choice questions can be cleared (owner, 2026-12-04).** Clicking, or pressing Space/Enter on, the option that is already selected clears the selection; the question becomes unanswered again (saved like any selection change; strip and answered count update; "Đã bỏ chọn" announced politely). Choosing another option still switches to it. Multi-select keeps checkbox toggling.

### G2. Question strip

A strip of segments, **one segment per question**, replacing the large two-row grid of numbered squares (`QuestionNav.svelte`).

- **Look:** thin horizontal bars, not squares and not boxed numbers: about 8px tall, sharing the row evenly with a small gap (~2px) between neighbours, and a slightly larger gap after every 10th question (a ruler cue: "where is question 30"). States: answered (filled), unanswered (faint), current (accent colour). The owner rejected large square tiles; keep the thin-bar look and only make it large enough to hit.
- **Width:** the strip spans the **full width of the window** (with page padding), not the 720px reading column, so that 65 questions (checkpoint and Capstone both have 65) fit on **one row**: about 16-17px per segment at the default 1280px window and about 12px at the 960px minimum window width (`tauri.conf.json`). Segments stretch to fill the row exactly (no empty space at the right end). Always one row; never an ellipsis; never a second row.
- **More than 65 questions (owner's choice, 2026-12-04):** topic practice with "all" can reach 114 questions (IAM & Security; also 85, 80, 79, 71, 70). The strip stays one row with all questions; segments simply get narrower (about 11px at 1280px, 8px at 960px). Hover magnification plus pointer-position targeting (see Builder-check answers) keep clicks accurate. The practice setup is not changed. Rejected: capping practice at 65 per attempt, and a sliding 65-question window that hides the rest.
- **Click = go to that question**, immediately. The strip is the only question jumper; no popover, no grid.
- **Hit area:** each segment's clickable area is taller than its visible bar (about 28px) and covers the gap up to its neighbours, so a click between two bars lands on one of them. The owner's requirement: "đủ chỗ trên 1 hàng, user không bấm hụt".
- **Hover magnification (Dock style):** while the pointer is over the strip, the segment under the pointer grows (about 1.8x) and the two neighbours on each side grow progressively less, following the pointer smoothly. A tooltip on the hovered segment reads "Câu 31 · chưa làm" / "Câu 31 · đã làm". Magnification uses `transform` only, so no other element moves (no layout shift). With `prefers-reduced-motion: reduce`, no magnification; the hovered segment is only highlighted, with the tooltip.
- **Keyboard and screen readers:** the strip is a navigation landmark labelled "Danh sách câu hỏi" (existing key). Each segment is a button (or a roving-tabindex item: Tab enters the strip at the current question, ← → move, Home/End, Enter/Space go) with the existing accessible labels ("Câu {n}, đã trả lời", "(đang xem)"). Focus shows the same highlight and tooltip as hover.
- After a jump, focus moves to the question legend and the polite announcement fires, as `go()` does today.

### G3. Options menu `⋯` (Tùy chọn)

One icon button in the bottom bar opens a small menu (a popup anchored to the button, opening upward). It holds every per-question help and the knowledge review, by mode:

| Mode | Menu items |
|---|---|
| Practice (topic) | Xem lại kiến thức; Hiển thị đáp án (only when the attempt was started with show-answer on) |
| Daily review | Xem lại kiến thức (opens the topic of the question on screen, as today); Hiển thị đáp án when enabled |
| Checkpoint exam with helps | Hiện đáp án đúng `3/3`; Loại 2 đáp án sai `3/3` (uses left shown at the right of the row) |
| Checkpoint without helps, Capstone | no `⋯` button at all |

- The `⋯` button is shown only when the menu would have at least one item.
- Each item has a Phosphor icon and its text. An item that cannot be used now (no uses left, already revealed, no wrong option to remove, review not allowed in this attempt, no lesson for this question's topic) is shown dimmed and not activatable; its reason (existing keys `practice.help.noneLeft`, `blockedRevealed`, `noWrong`, `practice.reviewDisabled`, `review.noLesson`) is shown in a tooltip on the item and exposed as its accessible description.
- Choosing an item closes the menu and does what the old button did (`useHelp('reveal' | 'eliminate')`, `session.openKnowledge()`), with the same announcements.
- Menu behaviour: Enter/Space/↓ on the button opens it with focus on the first enabled item; ↑ ↓ move; Enter activates; Esc or a click outside closes it and returns focus to `⋯`. ARIA menu button pattern (`aria-haspopup="menu"`, `aria-expanded`, `role="menu"` / `menuitem`).
- Motion: fade plus a 4px slide, about 150ms; none under reduced motion.
- The owner first asked for a "Trợ giúp" dialog; in conversation he accepted this anchored menu instead (one click, smaller). The label in tooltips and `aria-label` is "Tùy chọn".

### G4. Knowledge dialog header: the clock

In `KnowledgeOverlay.svelte` (the only knowledge dialog; used by practice and daily review; checkpoint and Capstone do not offer it):

- Remove the grey notice panel and the sentence `practice.reviewNotice`.
- When the attempt is timed, show the remaining time in the dialog's title row, at the right, **immediately left of the close X**, in the **same font size and weight as the title** ("Xem lại kiến thức"), tabular digits. When the attempt is untimed (daily review, untimed practice), show nothing there.
- Under 5 minutes left, the time uses the warning colour (no blinking). Same threshold as the question screen's timer, which also gets the warning colour.
- The time needs an accessible name (e.g. visually hidden "Thời gian còn lại:") and stays `aria-live="off"`, like `SessionTimer`.
- This needs a way for `Modal.svelte` to render something in its title row beside the X (for example an optional `headerExtra` snippet). The modal title keeps its `aria-labelledby` role.

### G5. Knowledge dialog: lesson picker

Directly under the title row, a full-width picker showing the lesson currently in view, e.g. `2. AWS Region và cách chọn Region ▾`.

- **Open:** a normal drop-down panel, anchored under the picker, overlaying the dialog content (not a new page, not a separate dialog). At its top a search field, focused on open ("Tìm bài học…"). Below it the list of the topic's lessons in order, numbered, the current one marked with a check. **At most 10 rows visible; more scroll inside the list** with its own scrollbar.
- **Search:** filters by **lesson title only** (not section headings), case- and diacritic-insensitive (typing "vung" matches "Vùng"), matched part shown bold. No match: "Không tìm thấy bài nào". A clear `✕` in the field when it has text.
- **Choose:** closes the panel and scrolls the dialog body to that lesson's start (smooth; instant under reduced motion). The scroll lands the lesson title at the top of the body, not hidden under anything.
- **Scroll-spy:** as the learner scrolls the dialog body, the picker's label changes to the lesson occupying the top part of the reading area. After a chosen jump, the label shows the chosen lesson (no flicker through the lessons passed on the way).
- **Keyboard and screen readers:** ARIA combobox with listbox (`role="combobox"` on the search input, `aria-controls`, `aria-activedescendant`, options as `role="option"` with `aria-selected`). ↑ ↓ move, Enter chooses, Esc closes the panel (first Esc closes the panel only, not the dialog), Tab leaves. Opening the panel does not steal the Modal's focus trap.
- Motion: same as G3 (fade plus slide, ~150ms; none under reduced motion).
- **Real-pointer selection must work (found in mockup review, 2026-12-04).** Pressing a row must not move focus out of the search field before the click lands (e.g. `preventDefault` on `pointerdown`/`mousedown` in the list, without blocking touch scrolling); otherwise a focus-out handler closes the panel on press and the click falls through to the content. Tests must drive the full pointer sequence (pointerdown, mousedown, pointerup, mouseup, click; `@testing-library/user-event`), never a bare `element.click()`. Rows carry no native `title` tooltip.
- A topic with no lessons shows the existing empty text and no picker. A topic with one lesson shows the picker (consistent position) or hides it: builder's call, mark it.
- The existing behaviours stay: scroll position remembered per topic for the run (`scrollMemory`), top/bottom buttons in the footer, read-only lesson bodies, report hooks (currently commented out).

## Non-goals

- Changing what helps do, how many uses there are, or when they are allowed (`logic/help.ts` rules stay).
- The setup screens, the result/review-after-submit screens, the lesson screen, the tree.
- Searching inside lesson bodies or section headings.
- New help kinds. The menu is built so new items can be added, but none are added now.

## Anti-goals (failure even if it "works")

- Any control in the top band or bottom bar moves between questions, on reveal, on eliminate, or when an alert shows.
- The strip wraps to a second row, truncates with an ellipsis, or becomes a grid of big squares.
- Text appears under buttons to explain a disabled state.
- Mis-clicks on the strip at 65 questions in a 960px window.
- Hover magnification shifts layout or ignores reduced motion.
- The dropdown's Esc closes the whole knowledge dialog.

## Constraints

- Svelte 5 (runes), Tailwind 4 with the app's theme tokens (light and dark), Phosphor icons through `unplugin-icons` (`~icons/ph/...`), existing `IconTip`, `Button`, `Modal`. No new runtime dependency.
- Tauri desktop app, window 1280x820 default, 960x640 minimum. Webviews: WKWebView (macOS) and WebView2 (Windows); do not rely on CSS anchor positioning or the Popover API unless both support it; plain positioned elements are fine.
- Vietnamese and English strings through i18n (`vi.json`, `en.json`); new keys in both.
- Existing tests for the session view, help, timer, knowledge overlay, Modal focus trap and scroll memory must keep passing or be updated with the same intent.
- WCAG 2.2 AA: target size at least 24x24 CSS px for every clickable control (strip segments included, through their hit areas), visible focus, contrast in both themes.

## Approaches considered

**Fixing the layout shift**
- **A. Pinned bands (chosen):** top band and bottom bar fixed, only the middle scrolls. Fixes the cause for any question length and for revealed explanations.
- B. Keep the layout and give the question area a fixed height with its own scroll: least change, but short questions leave a gap and long ones are read in a small box; on small windows the buttons still fall off-screen. Rejected.

**Question strip width (65 questions)**
- 1. One row inside the 720px column: ~9px segments, too small to hit. Rejected by the owner.
- 2. Wrap to two rows: rejected by the owner as not attractive.
- **3 + 4 (chosen):** full-window-width strip on one row, plus Dock-style hover magnification.

**Picker and menu**
- **(a) Own small components (chosen):** combobox and menu written for this app with Tailwind and the existing tokens; no new dependency.
- (b) A headless UI library (e.g. Bits UI): accessibility built in, but a large dependency for two widgets and restyling to the theme.
- Native `<select>`: no search field. Rejected.

**Hover magnification**
- **(a) JS from pointer position (chosen):** smooth falloff by distance, `transform` only.
- (b) CSS `:hover` plus sibling selectors: simpler but only 1-2 steps and visibly jumpy.

## Decided by the owner (2026-12-04)

- Option A layout; icon buttons with tooltips, "Nộp bài" with text; right-side order Tùy chọn, Thoát, Nộp bài.
- Strip: one bar per question, thin bars, slightly larger than the first sketch, small gap, all questions shown, click jumps directly, full window width, one row, Dock magnification, no mis-clicks.
- No question-grid popover.
- Options menu contents per mode as in G3.
- Knowledge dialog clock beside X, same size and weight as the title, hidden when untimed, notice text and grey panel removed.
- Lesson picker: drop-down panel with search by lesson title, max 10 rows then scroll, scroll-spy.
- Own components for picker and menu; JS magnification.

## Builder-check answers and orchestrator's calls (2026-12-04)

- **Mockup vs spec.** The approved mockup is binding for visual details (sizes, colours, spacing, icons, motion curves); this spec is binding for behaviour, accessibility and the no-shift rules. Where they disagree on behaviour, the spec wins and the difference is raised with the owner. The plan is written only after the mockup is approved and cites it.
- **Strip hit-testing (orchestrator's call).** The question a click or hover targets is computed from the pointer's x position over the strip's untransformed layout (index = floor of position / slot width), not from the browser's hit test on transformed bars. The highlighted, magnified bar with its tooltip is therefore always the one a click goes to, whatever the magnification overlaps. Visual layer (bars, transformed) and hit layer (one pointer surface over the strip, plus per-question buttons for keyboard and screen readers) are separate. Magnification grows height and width; neighbours may overlap or be shifted with `translateX`, as the mockup shows.
- **Target size (orchestrator's call).** At 65 questions the strip's slots are about 12-17px wide, below WCAG 2.2 SC 2.5.8's 24px. The strip relies on the SC's "equivalent" exception: previous/next buttons in the bottom bar and keyboard navigation (← → Home End) reach every question. Every other control meets 24x24.
- **Daily review screen (orchestrator's call).** `ReviewScreen.svelte` puts its batch line ("Đợt x/y") and its own alert above the shared view. The batch line moves into the top band next to the title (passed into the shared view), and its alert follows the same no-shift rule as G1. `AppHeader` stays as is; the bands are measured below it.
- **Esc in the picker (orchestrator's call).** `Modal.svelte` closes on any Escape at window level; it must ignore an Escape the picker already handled (e.g. `defaultPrevented`), so the first Esc closes only the panel.
- **Picker slot (orchestrator's call).** The picker sits pinned between the title row and the scrolling body, so `Modal` gets a second optional slot (below the title row) besides the one beside the X.
- **Daily review has no show-answer** (`helpMode: 'off'` in `startReview`). The G3 row "Hiển thị đáp án when enabled" for daily review never shows; no new setting is added.
- **Practice with review denied and show-answer off:** `⋯` stays with one dimmed "Xem lại kiến thức" item and its reason tooltip, matching today's disabled button.

## Left to the builder (mark each as a ruling)

- Exact token colours for the strip states and the warning clock, within the existing theme palette.
- Exact Phosphor icon names (suggested: `caret-left`, `caret-right`, `dots-three`, `sign-out`, `book-open`, `eye`, `scissors` or `x-circle`, `magnifying-glass`, `caret-down`, `check`).
- Whether the middle band scrolls as the window (sticky top band, fixed bottom bar with matching bottom padding) or as an inner scroll container; whichever keeps the Modal scroll lock and the "focus question legend" behaviour working.
- Where alerts render, under the no-shift rule.
- One-lesson topics: picker shown or hidden.
- Module structure for the new strip, menu and picker components (inside `features/practice/ui/` or `src/ui/` for the generic ones).
