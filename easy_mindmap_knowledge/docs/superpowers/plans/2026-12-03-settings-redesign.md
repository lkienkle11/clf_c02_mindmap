# Settings Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Settings page as the approved "Study Window" mockup, add the Phosphor icon set, and make notices icon-led with an X close button.

**Architecture:** `unplugin-icons` compiles Phosphor icons (`~icons/ph/<name>`) into Svelte components at build time. The Settings page becomes one 672px column of three panels (Theme, Language, About) built from a restyled `ChoiceGroup` (radio cards with a content snippet), a new `ThemePreview`, a new `SettingsPanel` and a new `AboutCard` that hosts the restyled `UpdateSection` and `WhatsNew`. `NoticeStack` gains kind icons, an icon X and hover/focus pause backed by new `toasts.pause/resume`.

**Tech Stack:** Svelte 5 runes, Tailwind 4 tokens (`src/ui/tokens.css`), Vite 8, Vitest + jsdom + Testing Library, Tauri 2.

**Spec:** `docs/superpowers/specs/2026-12-03-settings-redesign-design.md` (mockup: `docs/superpowers/specs/2026-12-03-settings-redesign-mockup.html`).

## Global Constraints

- New packages: `unplugin-icons` and `@iconify-json/ph`, devDependencies only. No `@iconify/svelte`, no runtime fetch.
- Icons: Duotone for decorative tiles, Regular for controls, Fill for the selected card's icon, Bold for the tick and the X. Decorative icons `aria-hidden="true"`; icon-only buttons have `aria-label` and `IconTip`.
- No colour literals in `.svelte` or `.css` outside `src/ui/tokens.css` (`src/ui/no-hardcoded-colours.test.ts` must pass).
- Settings content width stays `max-w-2xl`; one column; no horizontal scroll at 360px.
- Every new string in both `src/i18n/vi.json` and `src/i18n/en.json`.
- Settings changes show no toast on success; failures keep the existing inline `role="alert"` message, now with a `warning-circle` icon.
- Targets at least 44px (`min-h-11`); focus-visible `outline-2 outline-offset-2 outline-ring`; motion only under `motion-safe:`.
- Each task ends with `npm test` and `npm run check` green (0 errors, 0 warnings).
- Commits: `type(scope): description` with the four body sections Scope / What did / Reviewed / Tested; no AI attribution.

## Review Focus

1. Switching the language while Settings is open must re-translate every card label, hint and the secondary language names at once (test in Task 4).
2. A toast that is paused (hovered) and then closed or removed must leave no timer behind that later dismisses another toast (test in Task 6).
3. Reduced motion: no card lift, no icon spin, no chevron turn animation (class checks in Tasks 3 and 5).
4. A locked practice leaf keeps its accessible name and its pill width after the emoji becomes an icon (test in Task 7).
5. Long Vietnamese text at 360px (labels, error lines, update messages) wraps inside its panel; the reviewer checks this visually in the dev app, as jsdom has no layout.

---

### Task 1: Icon toolchain and existing icon swap

**Files:**
- Modify: `package.json`, `package-lock.json` (via npm), `vite.config.ts`, `tsconfig.json`
- Modify: `src/ui/Modal.svelte:155-158`, `src/features/update/ui/WhatsNew.svelte` (chevron svg), `src/features/practice/ui/KnowledgeOverlay.svelte:103-115`, `src/features/history/ui/HistoryScreen.svelte:83`
- Create: `src/ui/icons.test.ts`
- Test: `src/ui/Modal.test.ts`, `src/features/update/ui/WhatsNew.test.ts`, `src/features/practice/ui/KnowledgeOverlay.test.ts`, `src/features/history/ui/HistoryScreen.test.ts` (add one assertion each)

**Interfaces:**
- Produces: icon components imported as `import IconX from '~icons/ph/x-bold'`; each renders `<svg viewBox="0 0 256 256" ...props>`, so `class`, `aria-hidden` and `data-*` pass through. Later tasks rely on this import style and on `svg[viewBox="0 0 256 256"]` as the test hook for "a Phosphor icon".

- [ ] **Step 1: Install** `npm install -D unplugin-icons @iconify-json/ph` (approved by the owner 2026-12-03).
- [ ] **Step 2: Write the failing test** `src/ui/icons.test.ts`: `it('compiles a Phosphor icon into an svg component')` renders `~icons/ph/x-bold` with `{ 'aria-hidden': 'true', class: 'size-5' }` and expects `container.querySelector('svg[viewBox="0 0 256 256"]')` to exist with `aria-hidden="true"` and class `size-5`.
- [ ] **Step 3: Run** `npx vitest run src/ui/icons.test.ts`. Expected: FAIL (cannot resolve `~icons/ph/x-bold`).
- [ ] **Step 4: Configure** `vite.config.ts`: add `Icons({ compiler: 'svelte' })` from `unplugin-icons/vite` after `svelte()`. Add `"unplugin-icons/types/svelte"` to `compilerOptions.types` in `tsconfig.json`.
- [ ] **Step 5: Run** the test. Expected: PASS.
- [ ] **Step 6: Add failing assertions** (one per file), each `expect(<element>.querySelector('svg[viewBox="0 0 256 256"]')).not.toBeNull()`: Modal close button (`[data-modal-close]`); WhatsNew folded summary; KnowledgeOverlay both scroll buttons; HistoryScreen filter remove button (and `queryByText('✕')` is null). Run them; expected FAIL.
- [ ] **Step 7: Swap** the hand-drawn SVGs: Modal X → `ph/x-bold` (`size-5`); WhatsNew chevron → `ph/caret-right` keeping `group-open:rotate-90 motion-safe:transition-transform`; KnowledgeOverlay → `ph/arrow-line-up` and `ph/arrow-line-down` (`size-5`); HistoryScreen `✕` span → `ph/x-bold` (`size-4`, `aria-hidden`).
- [ ] **Step 8: Run** `npm test && npm run check`. Expected: all pass, 0 errors, 0 warnings.
- [ ] **Step 9: Commit** `feat(ui): add the Phosphor icon set and use it for the existing icons`.

### Task 2: Preview tokens, app mark and ThemePreview

**Files:**
- Modify: `src/ui/tokens.css` (`@theme` block only), `src/ui/tokens.test.ts`
- Create: `src/assets/app-mark.png`, `src/features/settings/ui/ThemePreview.svelte`, `src/features/settings/ui/ThemePreview.test.ts`

**Interfaces:**
- Produces: `ThemePreview.svelte` with props `{ variant: 'light' | 'dark' | 'system'; class?: string }`; renders one `aria-hidden="true"` wrapper with `data-preview={variant}`. Tailwind utilities `fill-preview-light-*` / `fill-preview-dark-*` / `fill-preview-dot-*`. Asset `src/assets/app-mark.png` (206×206). Token `--color-primary-ring-soft` (utility `ring-primary-ring-soft`), used by Task 3.

- [ ] **Step 1: Write failing tests.** `tokens.test.ts`: `it('defines fixed preview colours that dark mode does not override')`: each of the 17 names below appears in the `@theme` block with its value, and none appears inside the `:root[data-theme='dark']` block. Values: `--color-preview-light-canvas #f9fafb`, `-chrome #ffffff`, `-line #e5e7eb`, `-ink #9ca3af`, `-node #1d4ed8`, `-done #16a34a`, `-soft #dbeafe`; `--color-preview-dark-canvas #111827`, `-chrome #1f2937`, `-line #374151`, `-ink #4b5563`, `-node #60a5fa`, `-done #22c55e`, `-soft #1e3a8a`; `--color-preview-dot-close #ef4444`, `-min #f59e0b`, `-max #22c55e`. Also `it('defines a soft primary ring for both themes')`: `--color-primary-ring-soft` is `rgb(29 78 216 / 0.22)` in the `@theme` block and `rgb(96 165 250 / 0.22)` in the dark block. `ThemePreview.test.ts`: `it('is hidden from assistive technology')`; `it('draws the light palette for light')` (some element has class `fill-preview-light-canvas`, none has `fill-preview-dark-canvas`); `it('draws both palettes for system, the dark one clipped to the right half')` (both classes present; the dark drawing sits inside an element with a `clip-path`).
- [ ] **Step 2: Run** `npx vitest run src/ui/tokens.test.ts src/features/settings/ui/ThemePreview.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Add the tokens (the 17 preview colours and `--color-primary-ring-soft`). Write `ThemePreview` as one inline SVG, `viewBox="0 0 160 100"` and `preserveAspectRatio="xMidYMid slice"`, drawn like the mockup's `#mini` symbol: title bar with three dots, a mind map of five nodes, a lesson pane with four lines and a button. Use only preview utilities. For `system`, draw light, then dark clipped with `clipPath` to `x >= 80`.
- [ ] **Step 4: Create the asset** with `sips -c 206 206 src-tauri/icons/128x128@2x.png --out src/assets/app-mark.png` (centre crop to the opaque square, pixels 25 to 230). Check it with `sips -g pixelWidth -g pixelHeight src/assets/app-mark.png`; expected 206 and 206.
- [ ] **Step 5: Run** the tests, then `npm test && npm run check`. Expected: PASS, 0 errors.
- [ ] **Step 6: Commit** `feat(settings): add the theme preview drawing and its fixed colours`.

### Task 3: ChoiceGroup as radio cards

**Files:**
- Modify: `src/features/settings/ui/ChoiceGroup.svelte`, `src/features/settings/ui/ChoiceGroup.test.ts`

**Interfaces:**
- Consumes: Task 1 icons.
- Produces: `ChoiceGroup<T extends string>` props `{ name: string; label: string; describedby?: string; options: { value: T; label: string; lang?: string }[]; value: T; onchange: (value: T) => void; columns?: 2 | 3; option?: Snippet<[opt: { value: T; label: string; lang?: string }, checked: boolean]> }`. Without `option`, a card shows the label text as today. The tick keeps `data-testid="choice-check"` and is shown only on the checked card.

- [ ] **Step 1: Write failing tests** (the six existing tests stay unchanged):
  - `it('links the hint with aria-describedby')`: with `describedby: 'h1'`, the radiogroup has `aria-describedby="h1"`.
  - `it('renders the option snippet with the checked flag')`: a test host passes a snippet that prints `"<label>:<checked>"`; expect `English:false` and `Tiếng Việt:true`.
  - `it('lays out the given number of columns')`: `columns: 3` gives the grid class `grid-cols-3`.
  - `it('lifts cards only when motion is allowed')`: card classes contain `motion-safe:hover:-translate-y-0.5` and no bare `hover:-translate-y`.
  - `it('draws the tick as a Phosphor icon')`: the `choice-check` element contains `svg[viewBox="0 0 256 256"]`.
- [ ] **Step 2: Run** `npx vitest run src/features/settings/ui/ChoiceGroup.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Layout `grid gap-3.5`, `grid-cols-2` or `grid-cols-3`. Card: `relative cursor-pointer rounded-xl border-[1.5px] border-border-subtle bg-surface p-2 hover:border-border`. Checked: `border-primary` plus a 3px soft ring `ring-3 ring-primary-ring-soft` (the token comes from Task 2; Task 3 does not edit `tokens.css`). Focus: `has-[:focus-visible]:outline-2 outline-offset-2 outline-ring`. Tick: 22px round `bg-primary text-primary-foreground` at top 14px and right 14px, `ph/check-bold` `size-3.5`, `z-10`. Inputs stay visually hidden native radios.
- [ ] **Step 4: Run** the file, then `npm test && npm run check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(settings): turn the choice group into radio cards`.

### Task 4: Settings page: header, Theme and Language panels

**Files:**
- Create: `src/features/settings/ui/SettingsPanel.svelte`
- Modify: `src/features/settings/ui/SettingsScreen.svelte`, `src/features/settings/ui/SettingsScreen.test.ts`, `src/i18n/vi.json`, `src/i18n/en.json`
- Delete: `src/features/settings/ui/SettingRow.svelte` (no other user, no test)

**Interfaces:**
- Consumes: `ChoiceGroup` (Task 3), `ThemePreview` (Task 2), icons (Task 1).
- Produces: `SettingsPanel` props `{ title: string; hint?: string; icon: Component; children: Snippet; titleId?: string; hintId?: string }`. It renders `<section aria-labelledby>` with an `h2`, a 34px tile (`bg-leaf-next-soft text-leaf-next-ink`, the icon at `size-5`) and the hint `p`. New keys:

| key | vi | en |
|---|---|---|
| `settings.subtitle` | Chỉnh app theo cách bạn học thoải mái nhất. | Make the app comfortable for how you study. |
| `settings.languageHint` | Đổi ngay, không cần mở lại app. | Changes right away, no restart needed. |
| `settings.languageNameVi` | Tiếng Việt | Vietnamese |
| `settings.languageNameEn` | Tiếng Anh | English |
| `settings.themeSystemAuto` | Tự động | Automatic |

- [ ] **Step 1: Write failing tests** in `SettingsScreen.test.ts`:
  - Replace `has one h1 and the General group before the About group` with `has one h1, a subtitle, then the Theme and Language panels`: h1 is `['Settings']`; the text `Make the app comfortable for how you study.` is present; the first two h2 are `['Theme', 'Language']`. The About heading comes in Task 5, which extends this list.
  - `it('shows a preview in each theme card and the filled icon on the chosen one')`: three `[data-preview]` with `system`, `light`, `dark` in that order; the checked card's label is `text-primary`.
  - `it('shows each language with a monogram and its name in the other language')`: cards contain `VI` with `Tiếng Việt` and `Vietnamese`, and `EN` with `English` and `Tiếng Anh` (en locale); `lang` stays on the native names.
  - Review Focus 1: `it('re-translates the cards when the language changes')`: choose Tiếng Việt; expect `Theo máy`, `Tự động`, `Đổi ngay, không cần mở lại app.` and the secondary name `Tiếng Anh` under `English`.
  - `it('shows no toast when a setting is saved')`: after choosing Dark, `toasts.items` is empty.
  - The two save-failure tests stay. Add to each: the alert contains `svg[viewBox="0 0 256 256"]`.
- [ ] **Step 2: Run** `npx vitest run src/features/settings/ui/SettingsScreen.test.ts`. Expected: the new and changed tests FAIL.
- [ ] **Step 3: Implement.** Page `mx-auto flex max-w-2xl flex-col gap-6 p-4`; header `h1 text-[28px] font-semibold` and the subtitle `text-sm text-muted-foreground`.
  - Theme panel: `ph/palette-duotone`, `ChoiceGroup columns={3}`, the hint linked with `describedby`. The option snippet is `ThemePreview` plus a label row with `ph/monitor`, `ph/sun` or `ph/moon` (the `-fill` variant when checked) and, for System, `settings.themeSystemAuto`, hidden below `sm:`.
  - Language panel: `ph/translate-duotone`, `ChoiceGroup columns={2}` (one column below `sm:`). The option snippet is a 40px monogram tile (`bg-muted text-muted-foreground`, or `bg-primary text-primary-foreground` when checked), the native name with `lang`, and the secondary name.
  - Error lines: `flex items-center gap-2` with `ph/warning-circle`.
  - The About part stays inside the old `SettingsSection` until Task 5.
- [ ] **Step 4: Run** the file, then `npm test && npm run check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(settings): redesign the theme and language settings as cards`.

### Task 5: About card with the update row and release history

**Files:**
- Create: `src/features/settings/ui/AboutCard.svelte`, `src/features/settings/ui/AboutCard.test.ts`
- Modify: `src/features/update/ui/UpdateSection.svelte`, `src/features/update/ui/UpdateSection.test.ts`, `src/features/update/ui/WhatsNew.svelte`, `src/features/update/ui/WhatsNew.test.ts`, `src/features/settings/ui/SettingsScreen.svelte`, `src/features/settings/ui/SettingsScreen.test.ts`, `src/i18n/vi.json`, `src/i18n/en.json`
- Delete: `src/features/settings/ui/SettingsSection.svelte` (no other user after this task)

**Interfaces:**
- Consumes: `UpdateController` (`status: 'idle' | 'checking' | 'upToDate' | 'available' | 'downloading' | 'ready' | 'installing' | 'error'`, `check()`), `WhatsNew` with `folded`, the asset `src/assets/app-mark.png`.
- Produces: `AboutCard` props `{ version: string; updates?: UpdateController }`. New keys:

| key | vi | en |
|---|---|---|
| `settings.appName` | Easy Mindmap Knowledge | Easy Mindmap Knowledge |
| `settings.appTagline` | Ôn thi AWS Cloud Practitioner (CLF-C02) | Study for AWS Cloud Practitioner (CLF-C02) |
| `update.idle` | Chưa kiểm tra bản mới. | Not checked yet. |
| `update.checkNow` | Kiểm tra cập nhật | Check for updates |

- [ ] **Step 1: Write failing tests.**
  - `AboutCard.test.ts`:
    - `it('shows the app mark, name, tagline and version chip')`: the image `src` ends with `app-mark.png` and has `alt=""`; the h2 is `Easy Mindmap Knowledge`; the chip text is `v1.2.3` for `version: '1.2.3'`.
    - `it('shows identity and version only without an updater')`.
    - `it('renders the release history in its folded form')`: a closed `details` whose summary holds `ph/sparkle-duotone` (a Phosphor svg) and the heading.
  - `UpdateSection.test.ts`: one test per row of the spec's update-row table, using the fake updater from `src/testing/fake-updater.ts`:
    - `idle`: `Not checked yet.` and an enabled `Check for updates` button.
    - `checking`: the button is disabled; the status icon has class `motion-safe:animate-spin`.
    - `upToDate`: the message, a check-circle icon and the button.
    - `available`, `downloading`, `ready`, `installing`: no `Check for updates` button.
    - `error`: no `Check for updates` button, exactly one `Retry` button.
    - Clicking `Check for updates` calls `check()`.
    - The heading `Updates` is still in the accessibility tree; it is visually hidden with `sr-only`.
    - All existing tests stay.
  - `SettingsScreen.test.ts`: extend the h2 list to `['Theme', 'Language', 'Easy Mindmap Knowledge']`. The existing update and release-history tests stay.
- [ ] **Step 2: Run** `npx vitest run src/features/settings src/features/update`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
  - **AboutCard:** a panel with a soft top glow from a new token `--color-primary-glow` (light `rgb(29 78 216 / 0.14)`, dark `rgb(96 165 250 / 0.18)`) used in a `bg-radial` utility. Identity row: the `img` at 56px with `rounded-[14px]`, then the name, the tagline (`text-xs text-muted-foreground`) and the chip (`rounded-full bg-muted px-2 text-xs font-semibold tabular-nums`). Below it, `UpdateSection`, then `WhatsNew folded`, separated by `border-t border-border-subtle`.
  - **UpdateSection status row:** `flex gap-2` with the status box `flex-1 rounded-lg p-3 text-sm font-medium`, stacked below `sm:`. Colours per the spec table:
    - success box: `bg-leaf-done-soft text-leaf-done-ink`;
    - muted box: `bg-muted text-foreground`;
    - primary box: `bg-leaf-next-soft text-leaf-next-ink`;
    - error: `text-danger`.
  - **Icons per state:** `ph/arrows-clockwise`, `ph/check-circle-duotone`, `ph/download-simple`, `ph/package`, `ph/warning-circle`.
  - **Rest of the update section:** the check button is `Button variant="secondary"` with `ph/arrows-clockwise`. Notes, download, progress, install and confirmation keep their current code, placed below the row. The `h3` becomes `sr-only`.
  - **WhatsNew folded summary:** `ph/sparkle-duotone` + heading + `ph/caret-right` on the right.
  - **SettingsScreen:** replace the old About `SettingsSection` with `<AboutCard {version} updates={services.updates} />`.
- [ ] **Step 4: Run** the folders, then `npm test && npm run check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(settings): add the about card with the update row and release history`.

### Task 6: Icon-led notices with pause on hover and focus

**Files:**
- Modify: `src/ui/toast.svelte.ts`, `src/ui/toast.test.ts`, `src/app/NoticeStack.svelte`, `src/app/NoticeStack.test.ts`, `src/app/App.svelte:51-63`, `src/i18n/vi.json`, `src/i18n/en.json`

**Interfaces:**
- Produces:
  - `toasts.pause(id: number): void` and `toasts.resume(id: number): void`. While paused, a toast is not dismissed. On resume it is dismissed after the remaining time. `dismiss` and `clear` cancel its timer.
  - `Notice` gains `onpause?: () => void` and `onresume?: () => void`.
  - New key `common.dismissNotice`: vi `Đóng thông báo`, en `Dismiss notification`.

- [ ] **Step 1: Write failing tests.**
  - `toast.test.ts` (fake timers):
    - `it('does not dismiss a paused toast and resumes with the remaining time')`: show; advance 1,000; pause; advance `TOAST_MS`; still present; resume; advance `TOAST_MS - 1001`; present; advance 1; gone.
    - Review Focus 2: `it('leaves no timer behind when a paused toast is dismissed')`: show A; pause A; dismiss A; show B; advance `TOAST_MS - 1`; B is still present.
  - `NoticeStack.test.ts`:
    - `it('closes with an icon X named "Dismiss notification" and a "Close" tooltip')`: the button `{ name: 'Dismiss notification' }` contains a Phosphor svg and `[data-tooltip]` with the text `Close`; there is no button named `Close`.
    - `it('shows an icon for each kind and treats a notice without a kind as info')`: each card has `[data-kind]` equal to `info`, `success`, `warning` or `error`, and the leading tile contains a Phosphor svg.
    - `it('pauses on pointer enter and focus, and resumes on leave and blur')`: `onpause` is called on `pointerenter` and on `focusin`. `onresume` is called on `pointerleave` and on `focusout` when focus leaves the card. The countdown bar gets `[animation-play-state:paused]` while paused.
    - Update the existing close tests to use the new name.
- [ ] **Step 2: Run** `npx vitest run src/ui/toast.test.ts src/app/NoticeStack.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Store:** keep `Map<number, { timer?: ReturnType<typeof setTimeout>; due: number; remaining: number }>`, using `Date.now()`.
  - **Card:** `relative flex items-start gap-3 rounded-xl border border-border-subtle bg-surface p-3.5 pr-12 shadow-lg`.
  - **Kind tile:** a 28px round tile.
    - info: `ph/info`, `bg-muted text-muted-foreground`
    - success: `ph/check-bold`, `bg-leaf-done-soft text-leaf-done-ink`
    - warning: `ph/warning`, `bg-leaf-review-soft text-leaf-review-ink`
    - error: `ph/warning-circle`, `text-danger` on `bg-muted`
  - **X button:** `absolute top-1.5 right-1.5 size-11 group`, holding `ph/x-bold` and `IconTip` with `common.close`. Its `aria-label` is `common.dismissNotice`. Keep the existing Escape handler.
  - **App.svelte:** pass `onpause` and `onresume` for toasts. Give review notices kinds: `empty` gets `info`; `startFailed` and `hideFailed` get `error`. The resume notice gets `info`.
- [ ] **Step 4: Run** the files, then `npm test && npm run check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): show notices with a kind icon, an X button and pause on hover`.

### Task 7: Lock icon instead of the lock emoji

**Files:**
- Modify: `src/ui/Badge.svelte:21`, `src/ui/Badge.test.ts`, `src/features/mindmap/ui/CheckpointNode.svelte:37,77`, `src/features/mindmap/ui/TopicBranch.svelte:66,151,210`, `src/features/mindmap/ui/LeafNode.svelte`, `src/features/mindmap/ui/TreeScreen.test.ts:100`
- Test: `src/features/mindmap/ui/LeafNode.test.ts` (create if absent)

**Interfaces:**
- Produces: `LeafNode` gains `locked?: boolean`. When it is true, the pill draws `ph/lock-simple-fill` (12px, `data-icon="lock"`, `aria-hidden`) before the text. The pill width is computed as if the old `🔒 ` prefix were present: `shown.length + 2` characters. Every lock icon carries `data-icon="lock"`.

- [ ] **Step 1: Write failing tests.**
  - `Badge.test.ts`: the `locked` case expects `[data-icon="lock"]` inside `[data-symbol]` and no `🔒` text. `done` and `next` are unchanged.
  - `TreeScreen.test.ts:100`: `within(locked).getByText('🔒')` becomes `expect(locked.querySelector('[data-icon="lock"]')).not.toBeNull()`.
  - `LeafNode.test.ts`, Review Focus 4: `it('draws a lock icon for a locked leaf and keeps its name and width')`. With `label: 'Practice'` and `locked: true`:
    - the `rect` width equals the width rendered for `label: '🔒 Practice'` before this task, which is `Math.min(120, Math.max(64, 10 * 6.3 + 20))` = 83;
    - the button's accessible name equals `ariaLabel`;
    - `[data-icon="lock"]` exists;
    - there is no `🔒` text.
  - A checkpoint test (`src/features/mindmap/ui/checkpoint-node-size.test.ts`): a locked checkpoint shows `[data-icon="lock"]`.
- [ ] **Step 2: Run** `npx vitest run src/ui/Badge.test.ts src/features/mindmap`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Badge:** render `ph/lock-simple-fill` (`size-3.5`, `data-icon="lock"`) for `locked`.
  - **SVG nodes** (CheckpointNode, TopicBranch): replace the `🔒` `<text>` with the icon component at `x`, `y`, `width="14" height="14"`, centred where the glyph was. That is `x = textX - 7` and `y = centreY - 7`; the `text` `y` was the baseline, about 5 below the centre. Use the same fill class as the text. `▶` and `✓` stay as text.
  - **TopicBranch:210:** pass `label={practiceName}` and `locked={practiceReason !== undefined}`.
  - **LeafNode:** offset the text by 7px to the right when `locked`.
- [ ] **Step 4: Run** the folders, then `npm test && npm run check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(mindmap): draw the lock as an icon instead of an emoji`.

## Task order

Files decide the order. `tokens.css` is edited by Tasks 2 and 5; the i18n files by Tasks 4, 5 and 6; `SettingsScreen` by Tasks 4 and 5; `WhatsNew` by Tasks 1 and 5. Tasks running in the same round touch no common file and each runs in its own worktree.

1. Round 1: Task 1 (every later task uses its icons).
2. Round 2, in parallel: Task 2, Task 3, Task 6 (no shared files; Task 3 only uses the ring token's class name, which Task 2 defines, and the merge brings them together).
3. Round 3, in parallel: Task 4 (after Tasks 2, 3 and 6), Task 7 (after Task 1; mind map files only).
4. Round 4: Task 5 (after Task 4).
