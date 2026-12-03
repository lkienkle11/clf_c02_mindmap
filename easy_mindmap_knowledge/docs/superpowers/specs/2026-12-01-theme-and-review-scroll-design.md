# Dark/light theme, dialog close button, review-dialog scroll, toast countdown

Date: 2026-12-01. Status: approved by the user on 2026-12-03 ("ok", after "chung plan và spec cũ luôn phải không ?"); builder check done 2026-12-03 (Codex `gpt-6.2-sol` high). Size: a project (four related parts in one UI layer).

## Intent and why

The learner studies for long stretches, often at night, and the app only has a light palette. They also hit friction in dialogs: the "Xem lại kiến thức" dialog (review knowledge) always reopens at the top, so after closing it to answer a question they must scroll to find their place again; dialogs close only through a labelled button; some action buttons scroll away with the content; and toasts disappear with no hint of how long they stay.

Success looks like: the app is comfortable in a dark room; reopening the review dialog puts the learner where they stopped; every dialog has one obvious, consistent way to close; footers stay in view; a toast shows how much time it has left.

## Goals

1. **Theme.** Light and dark palettes. Setting `Theo máy / Sáng / Tối` (System / Light / Dark) in Settings. First launch follows the operating system. The choice is saved with the other settings and applied before the first screen is shown.
2. **Close button (X).** One X in the top-right of the shared `Modal`, on every dialog except the exceptions below.
3. **Remove duplicate close buttons** where an X now exists (table below).
4. **Review knowledge dialog.**
   - Remember the scroll position when it closes and restore it when it opens again.
   - Footer holds two icon buttons on the far right: scroll to top, scroll to bottom. Icons with tooltips, 44px touch targets, working on narrow screens.
5. **Pinned footers.** Action buttons must not scroll with dialog content. The daily-review dialog ("Ôn tập") moves its buttons into the pinned footer.
6. **Toast countdown.** A thin bar at the bottom edge of each auto-closing toast shrinks from full width to zero, its right edge moving left, over the toast's lifetime. Colour by toast kind: info = dark silver, success = green, warning = yellow, error = red.
7. **Toast show and hide effects.** A toast animates in when it appears and animates out when it closes (after the countdown ends or when the learner presses Đóng).
8. **Settings layout that scales.** The settings screen stays short and easy to scan as options are added: grouped sections, one-line choice controls, release history folded. A later step to a category list with a detail pane is designed now but built only when needed.

## Non-goals and anti-goals

- No redesign of layouts, typography or the mind-map tree beyond colour.
- No new dialog library. shadcn, radix and bits-ui are not in the project and are not added.
- Not touching the Update dialogs (`UpdatePrompt`, the confirm dialog in `UpdateSection`): their content, buttons and behaviour stay exactly as they are, with no X. They still take the theme colours and the shared dark scrim through `Modal` and the tokens, like every other dialog, so a dark app never shows a light dialog (my call, from the builder check).
- Not touching the buttons "Để sau", "Đừng hỏi hôm nay" and the other buttons of the daily-review dialog, except moving them into the pinned footer.
- No pause-on-hover for toasts, no theme-switch animation.
- Not building the category list and detail pane of Settings now (section 8, stage 2): it is recorded for later.
- Anti-goal: a dark theme where any text, border or state falls below the contrast targets, or where the dialog backdrop turns light.

## Constraints

- Svelte 5, Tailwind 4 with semantic colour tokens in `src/ui/tokens.css` (`@theme`). Components already use token classes (`bg-surface`, `fill-leaf-done-soft`, ...). The palette is swapped; components should not need per-class `dark:` variants.
- Settings are stored through `services.repos.settings` (locale uses `SETTING_LOCALE`). Theme uses a new key in the same place.
- i18n: every new string exists in `en.json` and `vi.json`.
- Accessibility: text contrast at least 4.5:1 in both themes, non-text UI at least 3:1, visible focus rings, icon buttons have accessible names, `prefers-reduced-motion` respected (the global rule in `tokens.css` already disables animation).
- Tests are Vitest + Testing Library; existing tests must keep passing and each behaviour gets a test.
- Project commit rules apply (Conventional Commits, four body sections, no AI attribution).

## Approaches considered

**Theme mechanism**
- A. Semantic tokens redefined per theme: tokens live on `:root`, overridden under `:root[data-theme='dark']`; `color-scheme` set so native scrollbars and form controls follow. Components stay unchanged. *Chosen.* Fits the existing token architecture, one place to tune colours.
- B. Add `dark:` variants to every component class. Touches every file, easy to miss one.
- C. Follow the operating system only, no setting. Simplest but the learner cannot override it.

**Remembering review scroll**
- A. Keep the dialog mounted but hidden. Rejected: breaks the focus trap, tests and screen-reader behaviour, and keeps the lessons in the DOM.
- B. Save `scrollTop` when the dialog closes and restore it after it opens, held in memory by `KnowledgeOverlay`, keyed by topic id. *Chosen.* The overlay lives as long as one practice/review session, which gives exactly "remembered within one run".
- C. Persist to disk. Rejected: not asked for; stale positions after content changes.

**Where the X lives**
- A. In the shared `Modal` (one place, all dialogs consistent). *Chosen.* All 9 dialog usages already go through `Modal`.
- B. Per dialog. Duplicated and inconsistent.

## Design

### 1. Theme
- `tokens.css`: keep the light values as the default; add the dark values under `:root[data-theme='dark']`. Add `color-scheme: light|dark`. Dark values proposed and approved in the mockup (to be contrast-checked, tweak numbers if a pair fails):

| Token | Light | Dark |
|---|---|---|
| background | #f9fafb | #111827 |
| surface | #ffffff | #1f2937 |
| foreground | #111827 | #f3f4f6 |
| border / border-subtle | #6b7280 / #e5e7eb | #9ca3af / #374151 |
| muted / muted-foreground | #e5e7eb / #4b5563 | #374151 / #9ca3af |
| primary / foreground | #1d4ed8 / #ffffff | #60a5fa / #0b1220 |
| leaf-done / soft / ink | #16a34a / #dcfce7 / #166534 | #22c55e / #14532d / #bbf7d0 |
| leaf-next / soft / ink | #2563eb / #dbeafe / #1e40af | #3b82f6 / #1e3a8a / #bfdbfe |
| leaf-locked-soft / ink | #e5e7eb / #374151 | #374151 / #d1d5db |
| leaf-review soft / ink | #fef3c7 / #92400e | #78350f / #fde68a |
| water | #2563eb | #60a5fa |
| track | #e7d5c6 | #5b4636 |
| tier / foreground | #92400e / #ffffff | #b45309 / #ffffff |

  The remaining tokens (danger, report, ring, ...) get dark values chosen by the builder and contrast-checked. A new token `scrim` replaces `bg-foreground/50` in `Modal`, so the backdrop stays dark in both themes.
- Setting: `system | light | dark`, default `system`. Resolved to `light|dark` and written to `<html data-theme>` before mount (in `main.ts` after settings load) and re-resolved live when the OS changes while `system` is selected. The static loading screen before settings load follows the OS via `prefers-color-scheme` so a dark system never flashes white. To make the saved choice visible from the first paint (settings load after the loading screen appears, `startup.ts` / `main.ts`), the resolved setting is also mirrored to `localStorage` and a small inline script in `index.html` sets `<html data-theme>` from it before the first paint; the settings store stays the source of truth and overwrites the mirror after load (my call, from the builder check).
- Settings screen: a one-line choice control (section 8), labels Theo máy / Sáng / Tối (System / Light / Dark). On a failed save, revert and show a save-failed message next to the theme control. The current `settings.saveFailed` text names the language in both locales, so each setting gets its own wording (or one neutral wording); the builder picks which.
- Audit every `.svelte` and CSS file for hard-coded colours (hex, `white`, `black`, raw Tailwind palette classes like `bg-gray-*`) and replace them with tokens. SVG icons/emoji that carry colour are checked in both themes.

### 2. Modal close button
- `Modal` gets a top-right X button: accessible name "Đóng"/"Close" (existing `common.close`), tooltip, 44px target, calls `onclose`. The title gets right padding so it never runs under the X.
- Props: `showClose` (default `true`) and `closeDisabled` (default `false`).
- Exceptions (`showClose={false}`): both Update dialogs, and `ResumePrompt` (a forced choice, its `onclose` is a no-op). `ReportDialog` passes `closeDisabled` while submitting, matching its current disabled Đóng button; its X goes through the existing `requestClose` so the "discard what you typed?" confirmation still appears.
- Esc and backdrop behaviour are unchanged.

### 3. Duplicate buttons removed
| Dialog | Change |
|---|---|
| Xem lại kiến thức | remove "Quay lại câu hỏi" (`practice.reviewClose`) |
| Chi tiết bài làm (`AttemptDetail`) | remove "Đóng"; no footer left |
| Câu hỏi sai nhiều (`MissedQuestionsDialog`) | remove "Đóng"; keep Trang trước / Trang sau |
| Gửi báo cáo (`ReportDialog`) | remove "Đóng"; keep "Gửi" |
Kept on purpose: Hủy (Nộp bài, Thoát lượt) and "Tiếp tục viết" in the report-discard confirmation, because they answer a question rather than just close; all Update buttons; all daily-review buttons. Unused i18n keys are removed. `NoticeStack` is a notice, not a dialog; its "Đóng" is unchanged.

### 4. Review knowledge dialog
- `Modal` exposes its scrolling body element to the caller (builder's call: a bindable prop or a callback).
- `KnowledgeOverlay` keeps `Map<topicId, scrollTop>` in memory. On close it records the body's `scrollTop`; after the next open it restores it (clamped to the content height). The map belongs to the run, not to the overlay: in review, `ReviewScreen` wraps each batch in `{#key session.attemptId}`, so the overlay is unmounted between batches; the map is therefore owned by the screen that owns the run (`ReviewScreen` for a review run, the practice screen for a practice session) and passed down to the overlay, so a topic that comes back in a later batch of the same run reopens at its saved position. It is not saved to disk and is dropped when the run ends (from the builder check; this follows the decision "per run"). A review run that moves to another topic uses that topic's own saved position.
- Footer: right-aligned scroll-to-top and scroll-to-bottom icon buttons (arrow-up-to-line / arrow-down-to-line), `aria-label` and a tooltip on hover and keyboard focus, smooth scroll unless reduced motion. They wrap or shrink gracefully at narrow widths and never cover content.
- Used by practice, review (ôn tập) and, through `hideKnowledge`, hidden in exams; one component, so the fix covers all.

### 5. Pinned footers
`Modal` already pins a `footer` snippet below the scrolling area. `DailyReviewModal` currently puts its buttons inside the scrolling content; they move into `footer`. Short dialogs with no scrollable content are unchanged.

### 6. Toast countdown
- `toasts.show(key, kind = 'success')`, `Toast` gets `kind: 'info' | 'success' | 'warning' | 'error'`. The three existing callers are all success and keep working unchanged.
- `Notice` (in `NoticeStack`) gets optional `kind` and `durationMs`. When `durationMs` is set the notice renders a bar anchored to the bottom edge of the toast, `aria-hidden`, whose width animates from 100% to 0 (right edge moving left) over `durationMs`, matching `TOAST_MS` (4000 ms). Notices with no `durationMs` (the persistent ones) show no bar and no colour change.
- Colours (new tokens `toast-info|success|warning|error`): info dark silver (#6b7280 light / #9ca3af dark), success green (#16a34a / #22c55e), warning yellow (#eab308 / #facc15), error red (#b91c1c / #f87171).
- The bar is supplementary (`aria-hidden`; the toast's text and its Đóng button carry the meaning), so it is exempt from the 3:1 non-text contrast target; the light-theme yellow #eab308 on the white notice (about 1.9:1) stays as the user asked for "vàng" (my call, from the builder check). Every other token pair still meets the targets.
- Under `prefers-reduced-motion` the bar is hidden rather than left frozen full (my call; the toast still closes on time).
- The timer and the bar come from one duration constant so they cannot drift apart.
- **Show and hide effects.** Enter: the toast fades in while sliding down about 12px from the top edge, over about 200 ms, ease-out. Exit: it fades out while sliding up about 8px, over about 150 ms (shorter than the enter, so closing feels quick), ease-in. The countdown bar starts when the enter effect starts; the exit effect starts when the countdown ends or Đóng is pressed, and the toast leaves the DOM only after the exit effect finishes. The stack closes the gap smoothly when a toast leaves (the toasts below slide up instead of jumping). The effects apply to every notice in `NoticeStack`, persistent ones included, so the stack behaves the same everywhere (my call). Under `prefers-reduced-motion` the toast appears and disappears instantly with no slide, fade or gap animation. Use Svelte's built-in transitions (`fly`/`fade` with `animate:flip`) rather than a new dependency; exact durations and distances are the builder's to tune.

### 8. Settings layout

Approved by the user on 2026-12-03 from the mockup `.superpowers/brainstorm/35253-1796256088/content/settings-layout.html` ("Còn lại oke rồi đó. Phê duyệt"), with the "(thu gọn mặc định)" label removed. Research: a Codex `gpt-6.2-sol` high run with the ui-ux-pro-max and frontend-ui-engineering skills, revised by the orchestrator against official guidance (Windows app settings: one page with section headers and "About" last; Android: about 10-15 items per screen; Material/Android list-detail: two panes only from about 840px wide).

**Stage 1 (built in this work).** One page, `max-w` as today, in this order:

```
Cài đặt
CHUNG
  [card] Ngôn ngữ   [ Tiếng Việt | English ]
         Giao diện  [ Theo máy | Sáng | Tối ]   (helper: "Theo máy: tự đổi khi máy đổi sáng/tối")
VỀ ỨNG DỤNG
  [card] Phiên bản x.y.z  + the existing update status and actions (UpdateSection)
  [card] ▸ Lịch sử phiên bản   (folded; opening it shows the existing WhatsNew list, newest entry open)
```

- Group heading: small uppercase muted text with a divider under it (`h2`); the page title stays the one `h1`.
- Each group is a card of **setting rows**: label (and optional helper text) on the left, control on the right; the row wraps so the control drops under the label on narrow widths. No horizontal scroll at 320px.
- Ngôn ngữ and Giao diện use a **segmented choice control**: native radio inputs inside a `fieldset`/radiogroup with a visible or accessible name, so Tab enters the group and arrow keys move between choices; each option is at least 44px high; the chosen option shows a check mark as well as the fill colour (not colour alone); visible focus ring; options wrap at narrow widths. The language names stay native and untranslated, with their `lang` attribute.
- Release history is a native `<details>` folded by default; inside, the existing `WhatsNew` behaviour stays (newest entry open). The heading text is the existing `update.whatsNew.heading`.
- The update check on entering Settings, the update dot in the header, `UpdateSection` behaviour and its confirm dialog are unchanged; only their placement changes. Builds without the updater still show the version row.
- Two small reusable pieces: **settings section** (heading + card) and **setting row** (label, helper, control). New options are added as one row.

**Stage 2 (designed, not built now).** When Settings passes about 12 items or reaches 4 or more groups: a category list and a detail pane. From about 840px wide, the list stays on the left (current category marked with `aria-current` and a side bar, not colour alone) and the detail on the right; narrower, the list shows first, a category opens its detail full width with a "‹ Cài đặt" back button that returns focus to the row that opened it. A pending update shows as a "Mới" badge on the "Về ứng dụng" entry. The stage 1 section and row pieces are reused unchanged.

## Acceptance (what the builder proves)
- Contrast of every foreground/background token pair in both themes is at least 4.5:1 (text) or 3:1 (UI), checked by a test over `tokens.css` (the `toast-*` bar colours are excluded, see section 6).
- Theme: default follows the OS; each setting value applies; the choice survives a restart; a failed save reverts; no flash of the wrong theme on boot.
- Every dialog except the three exceptions shows the X and it closes the dialog; Esc and backdrop still work; the report dialog still asks before discarding.
- Reopening the review-knowledge dialog restores the scroll position per topic; both scroll buttons work, have names and tooltips, and fit a 320px-wide screen.
- Daily-review buttons stay visible while its list scrolls.
- A toast shows the bar in the right colour and it empties in 4 s; reduced motion hides it.
- A toast animates in and out; it is removed from the page only after the exit effect ends; the toasts below move up smoothly; reduced motion gives instant show and hide. Tests cover that a closed toast is still present during the exit effect and gone after it.
- Settings (stage 1): groups and rows as in section 8; Ngôn ngữ and Giao diện work with mouse and keyboard (Tab into the group, arrows between choices) and show the choice by more than colour; release history is folded on entry and opens; the update check on entry and the update tests keep passing; no horizontal scroll at 320px in both languages; each save failure names the right setting.
- Both themes checked visually (tree, practice, results, history, settings, every dialog) and the existing suite stays green.

## Decisions I made (marked as my calls)
- Scroll memory keyed by topic id, in memory, per run.
- `showClose` / `closeDisabled` prop names, token names, the exact dark values for tokens the user did not see.
- Hiding the toast bar under reduced motion.
- Toast effect style (fade plus a short slide, exit quicker than enter) and applying it to all notices, not only toasts.
- Removing now-unused i18n keys.
- Settings: stage 2 threshold (about 12 items or 4 groups) and the 840px two-pane width are proposals to revisit when stage 2 is planned.
- From the builder check (2026-12-03): mirroring the theme to `localStorage` for the first paint; scroll memory owned by the run so it survives review batches; the toast bar exempt from the 3:1 target so the light yellow stays; the Update dialogs follow the theme colours while their content stays untouched.

## Left to the builder
Exact prop and token names, tooltip implementation, how the theme module is split, the order of tasks, and the hard-coded colour audit findings.
