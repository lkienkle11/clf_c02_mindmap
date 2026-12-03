# Theme, dialog X, review-dialog scroll, toast countdown and settings layout — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a light/dark theme with a saved setting, an X button on shared dialogs, remembered scroll and scroll buttons in the review-knowledge dialog, pinned dialog footers, toast countdown bars with show/hide effects, and a grouped settings screen.

**Architecture:** Colours stay semantic Tailwind 4 tokens in `src/ui/tokens.css`; the dark palette overrides the same CSS variables under `:root[data-theme='dark']`, set by a small theme controller (saved in the settings table, mirrored to `localStorage`, applied before first paint by a classic script in `public/`). Dialog changes live in the shared `Modal`; per-dialog edits only remove duplicates or opt out. Toast kind and lifetime flow from `toast.svelte.ts` through `App.svelte` into `NoticeStack`, which draws the bar and runs Svelte `fly`/`animate:flip`.

**Tech Stack:** Svelte 5 (runes), Tailwind CSS 4 (`@theme`), TypeScript, Vitest + jsdom + Testing Library, Tauri 2 (CSP `script-src 'self'`: no inline scripts).

**Spec:** `easy_mindmap_knowledge/docs/superpowers/specs/2026-12-01-theme-and-review-scroll-design.md`

## Global Constraints

- All paths below are relative to `easy_mindmap_knowledge/`; run every command from that folder, prefixed with `rtk` when run by an agent of this project (e.g. `rtk npx vitest run <file>`).
- Text contrast ≥ 4.5:1 and non-text UI ≥ 3:1 in both themes; the `toast-*` bar colours are exempt (spec §6).
- Light values in `tokens.css` do not change, except adding new tokens. If a light pair fails the contrast test, stop and report it; do not retune light colours.
- No new dependency. No `dark:` variants on components. No inline `<script>` in `index.html` (Tauri CSP).
- Every new string exists in both `src/i18n/en.json` and `src/i18n/vi.json`; unused keys are removed from both.
- Icon-only buttons: `aria-label`, a tooltip on hover and keyboard focus, hit area ≥ 44×44px (`min-h-11 min-w-11`), visible focus ring.
- `prefers-reduced-motion: reduce`: no slide/fade/flip, no countdown bar, instant scroll.
- Update dialogs (`UpdatePrompt`, the confirm `Modal` in `UpdateSection`): content, buttons and behaviour untouched; only `showClose={false}` is added.
- Commits: Conventional Commits `type(scope): description`; body has the four sections **Scope:**, **What did:**, **Reviewed:**, **Tested:** in that order; no AI attribution or co-author trailer of any kind. Commit only on the branch the user allowed.

## Review Focus

1. Switching to Dark while the OS is Light, then restarting the app: the first paint must already be dark (the `localStorage` mirror and `public/theme-boot.js`), with no light flash. Pinned in Task 2 (`theme-boot` test).
2. `localStorage` unavailable or throwing (private mode, quota): theme still applies from the settings table and nothing crashes. Pinned in Task 2.
3. Opening the review-knowledge dialog for topic A, scrolling, switching to a question of topic B, then back to A, across a review batch boundary: A reopens where it was, B starts at top. Pinned in Task 6.
4. Pressing Đóng or Esc on a toast while its enter effect is still running: it must leave cleanly (no stuck element, no double dismiss). Pinned in Task 7+8.
5. The report dialog's X while text is typed and while submitting: asks before discarding; disabled while submitting. Pinned in Task 4+5.

---

### Task 1: Dark palette, scrim and toast tokens with a contrast test

**Files:**
- Modify: `src/ui/tokens.css`
- Create: `src/ui/contrast.ts`, `src/ui/contrast.test.ts`, `src/ui/tokens.test.ts`

**Interfaces:**
- Produces: `contrastRatio(a: string, b: string): number` (hex `#rrggbb`); `readThemeTokens(css: string): { light: Record<string, string>; dark: Record<string, string> }` (exported from `contrast.ts`; `dark` = light values overridden by the `:root[data-theme='dark']` block). Tokens `--color-scrim`, `--color-toast-info|success|warning|error` (usable as `bg-scrim`, `bg-toast-info`, …), and `--animate-toast-countdown` (utility `animate-toast-countdown`, used by Task 7+8).

- [ ] **Step 1: Write the failing tests**

`contrast.test.ts`: `contrastRatio('#000000', '#ffffff')` is `21` (±0.01); `contrastRatio('#ffffff', '#ffffff')` is `1`; argument order does not matter.

`tokens.test.ts` (reads `src/ui/tokens.css` with `node:fs`): for both `light` and `dark`, each text pair ≥ 4.5 and each UI pair ≥ 3, printing the failing pair names in the message:
- text: foreground/background, surface-foreground/surface, muted-foreground/surface, muted-foreground/background, primary/surface, primary-foreground/primary, danger/surface, danger-foreground/danger, report-foreground/report, leaf-done-ink/leaf-done-soft, leaf-next-ink/leaf-next-soft, leaf-locked-ink/leaf-locked-soft, leaf-review-ink/leaf-review-soft, tier-foreground/tier
- UI: border/surface, ring/surface, ring/background

Plus: `tokens.css` declares `@keyframes toast-countdown` (`scaleX(1)` → `scaleX(0)`) and `--animate-toast-countdown` inside `@theme`; `dark` has every key listed in the spec §1 table with exactly those values; `dark.scrim` and `light.scrim` exist; the four `toast-*` tokens exist in both with the spec §6 values.

- [ ] **Step 2: Run to see them fail**

Run: `npx vitest run src/ui/contrast.test.ts src/ui/tokens.test.ts`
Expected: FAIL (`contrast.ts` missing).

- [ ] **Step 3: Implement**

`contrast.ts`: WCAG relative luminance; `readThemeTokens` parses `--color-<name>: <value>;` inside `@theme { … }` (light) and inside `:root[data-theme='dark'] { … }` (overrides).

`tokens.css`:
- Add to `@theme`: `--color-scrim: rgb(3 7 18 / 0.6);` and `--color-toast-info: #6b7280; --color-toast-success: #16a34a; --color-toast-warning: #eab308; --color-toast-error: #b91c1c;`. Change the comment "light theme only" to "light defaults; dark overrides below".
- Add after `@theme`: `:root { color-scheme: light; }` and a `:root[data-theme='dark'] { color-scheme: dark; … }` block with the spec §1 dark values, and for the tokens the spec leaves to the builder: `leaf-next-hover #60a5fa`, `leaf-locked #6b7280`, `primary-hover #93c5fd`, `danger #f87171`, `danger-foreground #111827`, `ring #93c5fd`, `report #78350f`, `report-hover #92400e`, `report-foreground #fde68a`, `report-border #f59e0b`, `surface-foreground #f3f4f6`, toast `#9ca3af / #22c55e / #facc15 / #f87171`. Scrim keeps the same value in dark. Tune a dark value only if its pair fails; record the change as a `Ruling:`.
- Add to `@theme`: `--animate-toast-countdown: toast-countdown linear forwards;` with `@keyframes toast-countdown { from { transform: scaleX(1); } to { transform: scaleX(0); } }` (Tailwind 4 pattern: keyframes declared inside `@theme`). The duration is set per toast by Task 7+8.

- [ ] **Step 4: Run to see them pass**, then the full suite: `npx vitest run src/ui` then `npm test`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(theme): add dark palette, scrim and toast tokens`

---

### Task 2: Theme controller, boot script and startup wiring

**Files:**
- Create: `src/features/settings/theme.svelte.ts`, `src/features/settings/theme.test.ts`, `public/theme-boot.js`, `src/features/settings/theme-boot.test.ts`
- Modify: `index.html`, `src/main.ts`, `src/features/settings/index.ts` (re-export the controller)

**Interfaces:**
- Produces (from `theme.svelte.ts`):
  - `type ThemeSetting = 'system' | 'light' | 'dark'`; `const SETTING_THEME = 'theme'`; `const THEME_MIRROR_KEY = 'theme'`
  - `resolveTheme(setting: ThemeSetting, prefersDark: boolean): 'light' | 'dark'`
  - `interface ThemeEnv { root: HTMLElement; media: MediaQueryList | null; storage: Pick<Storage, 'getItem' | 'setItem'> | null }`
  - `class ThemeController { setting: ThemeSetting /* $state */; constructor(env: ThemeEnv); load(repo: SettingsRepo): Promise<void>; choose(value: ThemeSetting, repo: SettingsRepo): Promise<boolean> /* false = save failed and reverted */; }`
  - `const theme: ThemeController` — the app instance built from `document.documentElement`, `window.matchMedia?.('(prefers-color-scheme: dark)') ?? null`, `localStorage` (null if access throws).
- Consumes: `SettingsRepo` from `@/persistence` (`get(key)`, `set(key, value)`).

- [ ] **Step 1: Write the failing tests** (`theme.test.ts`, each with a fresh `document.createElement('html')` as root, a fake `MediaQueryList` whose `matches` and `change` listeners the test controls, and an in-memory storage)
  - `resolveTheme`: `system`+dark→`dark`, `system`+light→`light`, `light`/`dark` ignore the OS.
  - `load` with nothing saved: `setting` is `system`, `root.dataset.theme` follows `media.matches`.
  - `load` with `'dark'` saved and OS light: `data-theme="dark"`, mirror holds `dark`.
  - An unknown saved value counts as `system`.
  - While `system`, an OS `change` event flips `data-theme`; after `choose('light')` it no longer does.
  - `choose('dark')` saves `theme=dark`, applies at once, returns `true`.
  - `choose` when `repo.set` rejects: returns `false`, `setting` and `data-theme` back to the previous value, mirror back too.
  - `storage` whose `setItem` throws, and `storage: null`, `media: null`: no throw; `media: null` means OS light.

  `theme-boot.test.ts`: evaluate the text of `public/theme-boot.js` (read with `node:fs`, run with `new Function(text)()`) after stubbing `localStorage` and `window.matchMedia`: mirror `dark` → `<html data-theme="dark">`; mirror `system` or missing with OS dark → `dark`; with OS light → `light`; `localStorage.getItem` throwing → falls back to OS.

- [ ] **Step 2: Run to see them fail**: `npx vitest run src/features/settings/theme.test.ts src/features/settings/theme-boot.test.ts` → FAIL (modules missing).

- [ ] **Step 3: Implement**
  - `theme.svelte.ts` as above. Apply = set `root.dataset.theme` and write the mirror (the stored setting, not the resolved value, so `system` keeps following the OS on next boot). Subscribe once to `media` `change`; the handler re-applies only while `setting === 'system'`. A newer `choose` wins over an older failing one (same sequence guard as `SettingsScreen.choose`).
  - `public/theme-boot.js`: a plain ES5 IIFE in a `try`, no imports, ≤ 20 lines, doing exactly what the boot test asserts.
  - `index.html`: in `<head>`, before any stylesheet, `<script src="/theme-boot.js"></script>` (classic, blocking).
  - `main.ts`: in `boot()`, `await theme.load(services.repos.settings)` right after `createServices()` and before `mount`. A failed load logs and keeps the boot-script value (catch inside `load`, never block the app).

- [ ] **Step 4: Run to see them pass**, then `npm test` and `npm run check`. Expected: PASS, 0 errors.

- [ ] **Step 5: Commit** `feat(theme): apply the saved theme before first paint`

---

### Task 3: Settings layout pieces and the grouped settings screen with the theme choice

**Files:**
- Create: `src/features/settings/ui/SettingsSection.svelte`, `src/features/settings/ui/SettingRow.svelte`, `src/features/settings/ui/ChoiceGroup.svelte`, `src/features/settings/ui/ChoiceGroup.test.ts`
- Modify: `src/features/settings/ui/SettingsScreen.svelte`, `src/features/settings/ui/SettingsScreen.test.ts`, `src/features/update/ui/WhatsNew.svelte` (`UpdateSection`'s `h2`→`h3` is done in Task 4+5), `src/i18n/en.json`, `src/i18n/vi.json`

**Interfaces:**
- Consumes: `theme`, `ThemeSetting` (Task 2).
- Produces:
  - `SettingsSection` props `{ title: string; children: Snippet }` → `<section aria-labelledby>` with an `h2` (small uppercase muted, divider below) and a card (`bg-surface border border-border-subtle rounded-lg`, rows divided by `border-border-subtle`).
  - `SettingRow` props `{ label: string; labelId?: string; hint?: string; children: Snippet }` → label (+ hint) left, control right, `flex-wrap` so the control drops below at narrow widths, `min-h-14`.
  - `ChoiceGroup<T extends string>` props `{ name: string; label: string; options: { value: T; label: string; lang?: string }[]; value: T; onchange: (value: T) => void }` → `fieldset role="radiogroup"` with `aria-label={label}`; each option a `label` wrapping a visually hidden native radio; checked option filled `bg-primary text-primary-foreground` with a leading check-mark SVG (`aria-hidden`); `min-h-11`; focus ring on the label when its radio has `:focus-visible`; options wrap.
  - `WhatsNew` gains `folded?: boolean` (default `false`): when `true`, the list sits inside a native `<details>` (closed) whose `<summary>` contains the `h3` heading; nothing renders when there are no entries (as today). Its own heading becomes `h3` in both modes.
- i18n (en / vi): `settings.groupGeneral` General / Chung; `settings.groupAbout` About this app / Về ứng dụng; `settings.theme` Theme / Giao diện; `settings.themeSystem` System / Theo máy; `settings.themeLight` Light / Sáng; `settings.themeDark` Dark / Tối; `settings.themeHint` "System follows your computer's light or dark mode." / "Theo máy: tự đổi khi máy đổi sáng/tối"; replace `settings.saveFailed` with `settings.languageSaveFailed` (existing text) and add `settings.themeSaveFailed` "Could not save the theme. It was changed back." / "Không thể lưu giao diện. Đã đổi lại như cũ."

- [ ] **Step 1: Write the failing tests**
  - `ChoiceGroup.test.ts`: radiogroup has the accessible name; the checked radio matches `value`; clicking another option calls `onchange` with its value; ArrowRight from the checked radio moves the check (native radio keyboard, via `userEvent.keyboard`); the checked option contains an element with `data-testid="choice-check"`; an option with `lang` puts it on its text.
  - `SettingsScreen.test.ts` (keep every existing test; adjust only what the layout moves, keeping their intent):
    - headings: one `h1` "Settings"; `h2` "General" before `h2` "About this app".
    - radiogroup "Theme" with System checked by default; choosing Dark calls `theme.choose('dark', …)` and checks Dark (spy on the exported `theme`).
    - theme save failure shows `role="alert"` with the theme message next to the Theme row and reverts the check; the language failure test now expects the language message.
    - release history (with an updater): the `details` element is not `open` on entry, its `summary` contains heading "Release history", clicking the summary opens it and shows the newest version's notes.
    - existing: version line, update check on entry (`fake.calls` = `['check']`), no update section without an updater.

- [ ] **Step 2: Run to see them fail**: `npx vitest run src/features/settings` → FAIL.

- [ ] **Step 3: Implement** the three components and rebuild `SettingsScreen` in the spec §8 stage 1 order: `h1`; `SettingsSection` General with `SettingRow` Language (`ChoiceGroup` of the two native names, `lang` set) and `SettingRow` Theme (hint `settings.themeHint`); each save-failure alert directly under its own row; `SettingsSection` About with the version row, then `UpdateSection` (if `services.updates`), then `WhatsNew folded` (if `services.updates`). Theme choice calls `theme.choose(value, services.repos.settings)` and shows the alert when it returns `false`. Language logic unchanged apart from the key rename.

- [ ] **Step 4: Run to see them pass**: `npx vitest run src/features/settings src/features/update`, then `npm test`, `npm run check`.

- [ ] **Step 5: Commit** `feat(settings): group settings and add the theme choice`

---

### Task 4+5: The dialog X in `Modal` and its use in every dialog (one task, one commit)

One task because the X is named "Close"/"Đóng" like the old footer buttons: part 4 alone makes the dialog tests outside `src/ui` find two buttons and fail; part 5 removes the duplicates. The full suite runs only at the end of part 5.

#### Part 4: X button, opt-outs and scroll-body access in `Modal`

**Files:**
- Modify: `src/ui/Modal.svelte` (also the backdrop `bg-foreground/50` → `bg-scrim`, token from Task 1), `src/ui/Modal.test.ts`

**Interfaces:**
- Consumes: `bg-scrim` (Task 1).
- Produces: new `Modal` props `showClose?: boolean` (default `true`), `closeDisabled?: boolean` (default `false`), `body?: HTMLElement` (`$bindable`, the scrolling content element, `undefined` while closed). The X is a `button` with `data-modal-close`, `aria-label={i18n.t('common.close')}`, `title` tooltip with the same text, `min-h-11 min-w-11`, X icon SVG `aria-hidden`, placed in a header row with the title (`h2` gets `pr-12`-style room so long titles never run under it), and calls `onclose`. Disabled when `closeDisabled`.

- [ ] **Step 1: Write the failing tests** (add to `Modal.test.ts`)
  - X is shown by default with name "Close"; clicking it calls `onclose` once.
  - `showClose: false` → no button named "Close" from the Modal.
  - `closeDisabled: true` → the X is disabled; Escape still calls `onclose` (the caller decides; `ReportDialog` handles it in part 5).
  - The backdrop element has class `bg-scrim`.
  - Initial focus skips the X: the first focused element is "First".
  - `bind:body` (render through a tiny test harness component or `$bindable` callback) gives the element that has the `overflow-auto` class.
  - Update the two existing wrap tests deliberately: the X is now the first focusable, so Tab from "Last" lands on the X and Shift+Tab from the X lands on "Last" (record as `Ruling:` — order now matches the visual order, X first).

- [ ] **Step 2: Run**: `npx vitest run src/ui/Modal.test.ts` → FAIL.

- [ ] **Step 3: Implement**: the focus-on-open query excludes `[data-modal-close]` and falls back to it only when nothing else is focusable; the Tab trap still includes it. `Modal` uses `getI18n()` for the label.

- [ ] **Step 4: Run** `npx vitest run src/ui` → PASS. Do not run the full suite yet; the dialog tests outside `src/ui` that now find two "Close" buttons are fixed in part 5.

#### Part 5: Apply the X across dialogs, remove duplicates, pin the daily-review footer

**Files:**
- Modify: `src/features/update/ui/UpdatePrompt.svelte`, `src/features/update/ui/UpdateSection.svelte` (also its heading `h2`→`h3`, so it sits under Settings' "About this app" `h2`), `src/features/practice/ui/ResumePrompt.svelte` (each: add `showClose={false}` only), `src/features/history/ui/AttemptDetail.svelte`, `src/features/history/ui/MissedQuestionsDialog.svelte`, `src/features/report/ui/ReportDialog.svelte`, `src/features/review/ui/DailyReviewModal.svelte`, their `*.test.ts`, `src/i18n/en.json`, `src/i18n/vi.json`

**Interfaces:**
- Consumes: `showClose`, `closeDisabled` (part 4).

- [ ] **Step 1: Write the failing tests**
  - Update prompt, update confirm, resume prompt: no button named "Close"/"Đóng" from the X (the UpdatePrompt error state still has its own "Close" button: assert exactly one there).
  - AttemptDetail: exactly one "Close" button (the X), it closes; no footer element rendered.
  - MissedQuestionsDialog: exactly one "Close" (the X); "Previous"/"Next" still there.
  - ReportDialog: exactly one "Close"; X while text is typed opens the "discard?" confirmation; X is disabled while submitting; the confirmation dialog shows its own X, which keeps writing (same as "Keep writing").
  - DailyReviewModal: "Later", "Start" and (daily) "Not today" are inside the Modal footer container (outside the element with `overflow-auto`); the dialog has the X, which calls `onlater`.

- [ ] **Step 2: Run** the five test files → FAIL.

- [ ] **Step 3: Implement**: remove the `common.close` buttons in AttemptDetail (drop its footer), MissedQuestionsDialog and ReportDialog footers; ReportDialog passes `closeDisabled={submitting}`; DailyReviewModal moves its button row into `{#snippet footer()}` unchanged. Remove i18n keys no longer referenced (grep both JSON files against `src/`).

- [ ] **Step 4: Run** the five files, then `npm test`, `npm run check`.

- [ ] **Step 5: Commit** (one commit for parts 4 and 5) `feat(dialogs): add the shared close button and pin the review footer`

---

### Task 6: Review-knowledge dialog: remembered scroll per topic and scroll buttons

**Files:**
- Modify: `src/features/practice/ui/KnowledgeOverlay.svelte`, `src/features/practice/ui/PracticeSessionView.svelte`, `src/features/review/ui/ReviewScreen.svelte`, tests `src/features/practice/ui/KnowledgeOverlay.test.ts` (new; `KnowledgeOverlay.report.test.ts` stays as is), `src/features/review/ui/ReviewScreen.test.ts`, `src/i18n/en.json`, `src/i18n/vi.json`

**Interfaces:**
- Consumes: `Modal` `bind:body` (Task 4+5).
- Produces: `KnowledgeOverlay` prop `scrollMemory: Map<string, number>`; `PracticeSessionView` prop `scrollMemory?: Map<string, number>` (default: a new `Map` per view, i.e. per practice session) passed to the overlay; `ReviewScreen` creates one `Map` for its lifetime (one review run) and passes it to every batch's `PracticeSessionView`.
- i18n: `practice.scrollTop` "Scroll to top" / "Lên đầu"; `practice.scrollBottom` "Scroll to bottom" / "Xuống cuối"; remove `practice.reviewClose`.

- [ ] **Step 1: Write the failing tests** (jsdom has no layout: set `scrollTop`/`scrollHeight`/`clientHeight` on the body element with `Object.defineProperty`, and stub `scrollTo` on it to record calls)
  - Closing records the body's `scrollTop` under the topic id; reopening the same topic sets it back (clamped to `scrollHeight - clientHeight`).
  - Another topic opens at `0`.
  - A `ReviewScreen` test: open topic A's dialog, scroll to 300, close, finish the batch, start the next batch with a question of topic A, open: position 300.
  - Footer has buttons named "Scroll to top" and "Scroll to bottom", each with a `title`, at the end of the footer; clicking calls `scrollTo({ top: 0 })` / `scrollTo({ top: scrollHeight })` with `behavior: 'smooth'`, or `'auto'` when `matchMedia('(prefers-reduced-motion: reduce)')` matches (stub `window.matchMedia`).
  - No button named "Back to the questions".

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Implement**: record on close (in `onclose` before calling the parent's) and restore after open with `tick()`; icons arrow-up-to-line / arrow-down-to-line as inline SVG `aria-hidden`; buttons `variant="ghost"`, `min-h-11 min-w-11`, `ml-auto` group with `gap-2`.

- [ ] **Step 4: Run** practice and review test folders, then `npm test`, `npm run check`.

- [ ] **Step 5: Commit** `feat(practice): remember the review dialog position and add scroll buttons`

---

### Task 7+8: Toast kinds, the countdown bar and show/hide effects (one task, one commit)

One task because both parts write `NoticeStack.svelte` and its test.

#### Part 7: Toast kinds and the countdown bar

**Files:**
- Modify: `src/ui/toast.svelte.ts`, `src/ui/toast.test.ts`, `src/app/NoticeStack.svelte`, `src/app/NoticeStack.test.ts`, `src/app/App.svelte`

**Interfaces:**
- Consumes: `animate-toast-countdown` (Task 1).
- Produces: `type ToastKind = 'info' | 'success' | 'warning' | 'error'`; `Toast { id; key; kind: ToastKind }`; `toasts.show(key: string, kind: ToastKind = 'success')`; `Notice` gains `kind?: ToastKind` and `durationMs?: number`. `App.svelte` maps toasts with `kind: t.kind, durationMs: TOAST_MS`; the review and resume notices get neither.

- [ ] **Step 1: Write the failing tests**
  - `toast.test.ts`: `show('a')` has kind `success`; `show('a', 'error')` has `error`; removal after `TOAST_MS` unchanged.
  - `NoticeStack.test.ts`: a notice with `durationMs: 4000, kind: 'warning'` renders an `aria-hidden` element `data-testid="notice-countdown"` with class `bg-toast-warning`, anchored at the bottom (`absolute bottom-0 left-0`), whose style sets the animation duration to `4000ms`; each kind maps to its token class; a notice without `durationMs` has no bar; with `matchMedia('(prefers-reduced-motion: reduce)')` matching, no bar.

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Implement**: the bar is a full-width element with class `animate-toast-countdown origin-left` (keyframe from Task 1; this task does not edit `tokens.css`), duration from `style:animation-duration`; the notice card gets `relative overflow-hidden`. Reduced motion is read once per render via `matchMedia` (null-safe).

- [ ] **Step 4: Run** `npx vitest run src/ui src/app` → PASS.

#### Part 8: Toast show and hide effects

**Files:**
- Modify: `src/app/NoticeStack.svelte`, `src/app/NoticeStack.test.ts`
- Create: `src/testing/fake-animate.ts`

**Interfaces:**
- Produces: `installFakeAnimate(): { finishAll(): void; restore(): void }` — replaces `Element.prototype.animate` with a fake returning `{ onfinish, cancel(), play(), pause(), finished }` and records animations so `finishAll()` calls each `onfinish` (Svelte 5 transitions use `element.animate(...)` and `animation.onfinish`, see `node_modules/svelte/src/internal/client/dom/elements/transitions.js`).

- [ ] **Step 1: Write the failing tests** (with `installFakeAnimate()`)
  - After a notice is removed from `notices`, its text is still in the document (exit running); after `finishAll()`, it is gone.
  - A new notice creates an animation on entry (the fake recorded ≥ 1 call with an opacity keyframe).
  - Removing a notice while its entry is still running, then `finishAll()`: no element left, `onclose` called at most once.
  - With reduced motion matching, adding and removing a notice records no animation with a non-zero duration and the removed notice is gone after one `tick()`.

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Implement**: `in:fly={{ y: -12, duration: 200, easing: cubicOut }}`, `out:fly={{ y: -8, duration: 150, easing: cubicIn }}`, `animate:flip={{ duration: 200 }}` on each keyed notice; all durations `0` when reduced motion matches. The countdown bar starts on mount (with the enter effect).

- [ ] **Step 4: Run** `npx vitest run src/app`, then `npm test`, `npm run check`.

- [ ] **Step 5: Commit** (one commit for parts 7 and 8) `feat(toast): show a countdown bar by kind and animate notices`

---

### Task 9: Colour audit and visual check in both themes

**Files:**
- Create: `src/ui/no-hardcoded-colours.test.ts`
- Modify: any file the test flags

- [ ] **Step 1: Write the test**: scan every `src/**/*.svelte` and `src/**/*.css` except `src/ui/tokens.css` for `#[0-9a-fA-F]{3,8}\b` (ignoring HTML entities `&#…;`), the words `white`/`black` in class or style values, and raw Tailwind palette classes `(bg|text|border|fill|stroke|ring|outline|from|to|via)-(white|black|gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(-\d+)?`. Expected matches: none; the message lists file:line.
- [ ] **Step 2: Run** `npx vitest run src/ui/no-hardcoded-colours.test.ts`. If it passes at once (a recon on 2026-12-03 found no match), record that as the audit result in the ledger; if it fails, replace each hit with a token, then re-run.
- [ ] **Step 3: Visual check**: `npm run dev`, then in a browser at 1280px and 320px, in Light and Dark (Settings → Theme): tree, lesson, practice (open the review dialog, scroll, close, reopen), results, history (attempt detail, missed questions), settings (fold/unfold release history), the daily-review dialog, a toast of each kind (temporary call from the console is fine, not committed). Note any contrast or layout issue; fix with a failing test first where testable.
- [ ] **Step 4: Verify**: `npm test`, `npm run check`, `npm run build` — all pass; paste the summary lines in the ledger.
- [ ] **Step 5: Commit** `test(theme): guard against hard-coded colours`
