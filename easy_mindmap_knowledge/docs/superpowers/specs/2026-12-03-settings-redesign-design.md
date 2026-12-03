# Settings redesign, icon set and icon-led notices: design

Date: 2026-12-03. Branch: `feat/settings-redesign`, cut from `feat/theme-and-review-scroll`.
Mockup (approved by the owner on 2026-12-03): [2026-12-03-settings-redesign-mockup.html](2026-12-03-settings-redesign-mockup.html). Open it in a browser; the dark bar at the top ("MOCKUP") only drives the demo and is not part of the design.

## Intent and why

The owner tested the theme work in the dev app and found the Settings page and the toast notices plain: every control is a text button, the toast has a large text "Đóng" button beside its message, and the app has no icon set, only a few hand-drawn SVGs. He wants the page to look creative and finished, with icons (or icon plus text) instead of text-only controls, and a close **X** where a close action belongs. The concept ("Study Window") came from a Codex design pass that read two design skills the owner likes (impeccable, taste-skill), then the orchestrator's mockup, which the owner iterated on and approved.

Success: the Settings page and the notices look like the mockup in light and dark, at the current page width and at 360px, with no loss of what works today (saving, failure recovery, keyboard use, update flow).

## Goals

1. **One icon system.** Adopt the Phosphor icon set through `unplugin-icons` (icons compiled into the bundle at build time; the app works offline). Replace the app's existing hand-drawn SVG icons with the same set so there is one icon style.
2. **Settings page redesign** following the mockup:
   - Page header: title "Cài đặt" plus a one-line subtitle.
   - **Theme** section: three preview cards (a miniature app window drawn in the light palette, the dark palette, and split half light / half dark for System), each with an icon and a label.
   - **Language** section: two cards, each with a monogram tile (VI / EN), the native name and a secondary name in the other language.
   - **About** card: the real app icon (full-bleed tile), app name, a one-line description, a version chip, the update status with an icon, the "check for updates" action, and the release history in a disclosure.
3. **Notices (toasts) redesign:** a leading icon by kind, the message, and an icon-only **X** close button at the top right with a tooltip; the countdown bar stays.
4. **Consistent feedback rule for settings:** changing a setting shows no toast on success; a failed save shows the existing inline error (icon plus text) under that section and reverts the choice. This already holds for both settings and must keep holding.

## Non-goals

- The top navigation bar and other screens. The mockup's nav bar with icons is a stand-in, not part of this design. Elsewhere only the existing inline SVG icons, the History close `✕` and the `🔒` lock are swapped to Phosphor (goal 1), with no layout change on those screens. The marks `✓`, `▶`, `✗`, `←`, `→` wait for a later icon pass.
- New settings, new update behaviour, or changes to how saving works (`choose`, `chooseTheme`, the update controller).
- The deferred minors of the theme work (save race, failed load showing System). They stay deferred.

## Anti-goals

- A page that looks like a generic AI template: purple gradients, glassmorphism, oversized cards, emoji icons, decorative motion.
- Losing accessibility to get the look: icon-only controls without names, focus rings removed, colour as the only sign of the selected choice, targets under 44px.
- Fetching anything at run time (no icon CDN, no `@iconify/svelte` runtime fetch).
- Hard-coded colours in components (the `no-hardcoded-colours` guard test from the theme work must keep passing).

## Constraints

- Svelte 5 runes, Tailwind 4 `@theme` tokens in `src/ui/tokens.css`, Tauri 2 webview (WebKit on macOS), Vitest with jsdom, `svelte-check` with 0 errors and 0 warnings.
- Settings content width stays `max-w-2xl` (672px), the current width; the page is one column. At 360px everything fits without horizontal scroll.
- New user-visible text goes into both `src/i18n/vi.json` and `src/i18n/en.json`.
- New packages: `unplugin-icons` and `@iconify-json/ph` as devDependencies (approved by the owner on 2026-12-03). Nothing else.
- Every colour comes from tokens. The theme preview cards need fixed colours that do not follow the app theme (a light preview stays light in dark mode), so they get their own tokens (below), defined once in `tokens.css` and not overridden by the dark block.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| Lucide (`@lucide/svelte`) | About 1,600 icons, one thin outline style. The owner found it too basic | Rejected by the owner |
| Tabler (`@tabler/icons-svelte-runes`) | Over 6,100 icons, but almost all one outline style, so it looks as flat as Lucide | Not chosen |
| **Phosphor through `unplugin-icons`** | 1,512 icons in 6 weights (Regular, Fill, Duotone and others). Duotone and Fill give depth and a clear selected state. The plugin compiles only the icons used, so the app stays offline and small, and another Iconify set can fill a gap later with the same import style. Costs one Vite plugin entry | **Chosen** (owner, 2026-12-03) |
| Hand-drawn SVGs | No dependency, but slow to grow and inconsistent | Rejected |

Layout: the first mockup used a 1,120px two-column page. The owner asked whether it fits the current narrow page; it was reworked to one 672px column, which he approved.

## The design (decided)

### Icons

- Import style: `import IconSun from '~icons/ph/sun'` (component), sized with Tailwind (`size-4`, `size-5`), colour from `currentColor`.
- Weights by role:
  - **Duotone** for decorative tiles (section badges, "what's new"), the toast success icon and the update status icon.
  - **Regular** for controls; **Fill** for the icon of the currently selected card.
  - **Bold** for the small check in the selected tick and the toast **X**.
- Icon map (Phosphor names):

| Use | Icon |
|---|---|
| Theme section badge | `palette-duotone` |
| Language section badge | `translate-duotone` |
| System / Light / Dark card | `monitor` / `sun` / `moon` (Fill variant when selected) |
| Selected tick | `check-bold` |
| Up to date | `check-circle-duotone` |
| Checking / check button | `arrows-clockwise` (spins while checking; static under reduced motion) |
| What's new disclosure | `sparkle-duotone`, chevron `caret-right` |
| Error lines | `warning-circle` |
| Toast kinds | info `info`, success `check-circle` (or `check-bold` in a tinted circle, as in the mockup), warning `warning`, error `warning-circle` |
| Close X (toast, Modal) | `x-bold` |

- Existing inline SVGs swapped to Phosphor with the same size and meaning: `Modal.svelte` (X), `ChoiceGroup.svelte` (check; the component may be removed, see below), `WhatsNew.svelte` (chevron), `KnowledgeOverlay.svelte` (scroll top and bottom arrows). `ScoreChart.svelte` and `TreeCanvas.svelte` draw charts and the map, not icons; they stay as they are.
- Owner decision 2026-12-03 (after the builder check): also replace the text close mark `✕` in `src/features/history/ui/HistoryScreen.svelte:83` with `x-bold`, and the `🔒` emoji with `lock-simple` (Fill) where it marks a locked state: `src/ui/Badge.svelte:21`, `src/features/mindmap/ui/CheckpointNode.svelte:37`, `src/features/mindmap/ui/TopicBranch.svelte:66` and the text prefix at `TopicBranch.svelte:210` (rendered by `LeafNode.svelte`, whose label today carries the emoji inside its text; the lock becomes an icon next to the text, and the node's accessible name and size must not change). The other marks (`✓`, `▶`, `✗`, `←`, `→`) stay for a later icon pass.
- Decorative icons get `aria-hidden="true"`; icon-only buttons have an accessible name (`aria-label`) and the existing `IconTip` tooltip.

### Settings page

- Header: `h1` "Cài đặt" / "Settings" and a subtitle (new key `settings.subtitle`: "Chỉnh app theo cách bạn học thoải mái nhất." / "Make the app comfortable for how you study.").
- Each section is a surface panel (`bg-surface`, `border-border-subtle`, `rounded-xl`, padding 20px) with a heading row: a 34px tinted tile holding the Duotone icon, the section title, and a hint line under it.
- **Theme:** a native radio group (`fieldset`, same-name radios, visually hidden inputs) of three cards in one row at every width (at 360px the cards shrink, the secondary "Tự động" text hides, and the label may wrap). Card = preview (16:10, 4:3 at narrow widths) + icon + label; the System card shows a secondary "Tự động" / "Automatic". The hint `settings.themeHint` is linked to the group with `aria-describedby`.
- **Theme preview:** an inline SVG of a mini window (title bar with three dots, a small mind map with nodes and links, a lesson pane with text lines and a button) drawn only with preview tokens. System = the light drawing with the dark drawing clipped over its right half.
- **Language:** a radio group of two cards (two columns, stacked at 360px): monogram tile (40px, `bg-muted`, becomes `bg-primary` when selected), native name (`lang` set), secondary name. New keys: `settings.languageHint` ("Đổi ngay, không cần mở lại app." / "Changes right away, no restart needed."), and the secondary names (`settings.languageNameVi` / `settings.languageNameEn`: "Vietnamese" / "Tiếng Anh" shown under the other language's native name; exact wording as in the mockup).
- **Selected state** (both groups): `border-primary`, a soft primary ring (3px, primary at about 22% alpha, via a token or `color-mix` on a token), the round tick top right (primary fill, `check-bold`), label and icon in `text-primary` with the Fill icon. Hover: border `border-border` and, for theme cards, a 2px lift. Focus-visible: 2px `ring` outline with 2px offset on the card. Selection is never shown by colour alone (tick plus Fill icon).
- **About card:** replaces the "Về ứng dụng" section heading and the version row.
  - Top: a soft primary glow, then the identity row: the app icon as a 56px tile with a 14px radius, full-bleed (no transparent margin, see Assets); the name "Easy Mindmap Knowledge"; a description (new key `settings.appTagline`: "Ôn thi AWS Cloud Practitioner (CLF-C02)" / "Study for AWS Cloud Practitioner (CLF-C02)"); a version chip `v0.3.0` (tabular numbers) from `package.json`.
  - Update row (only when `services.updates` exists): a status box that grows to fill the row, beside a secondary "check for updates" button with the `arrows-clockwise` icon; stacked at 360px. Status styles: up to date = success soft background with the success icon; checking = muted background with the spinning icon; error = the existing stage message in `text-danger` with `warning-circle` and the existing retry button. Download, progress, ready and installing keep their current controls and behaviour, restyled with icons (`download-simple` for download, `package` for ready to install).
  - Update row by controller state (orchestrator's call, after the builder check):

    | State | Status box | Under or beside the box |
    |---|---|---|
    | `idle` | muted, `arrows-clockwise` static, new key `update.idle` ("Chưa kiểm tra bản mới." / "Not checked yet.") | check button |
    | `checking` | muted, spinning icon, `update.checking` | check button, disabled |
    | `upToDate` | success soft, `check-circle-duotone`, `update.upToDate` | check button |
    | `available` | primary soft, `download-simple`, `update.available` | no check button; release notes and the download button below the row, as today |
    | `downloading` | primary soft, `download-simple`, `update.available` | no check button; the existing progress below the row |
    | `ready` / `installing` | primary soft, `package` | no check button; the existing install button (and installing progress) below the row |
    | `error` | danger text with `warning-circle`, the existing stage message | no check button; the existing stage-specific Retry only (no duplicate action) |
  - Release history: the existing `WhatsNew` in its folded form, restyled as a row with `sparkle-duotone`, the label and a chevron that turns 90 degrees when open.
  - New key `update.checkNow` ("Kiểm tra cập nhật" / "Check for updates") for the button, which calls `services.updates.check()`.
- Without `services.updates` (for example in the browser preview), the card shows identity and version only.

### Notices (NoticeStack)

- Layout: leading icon in a 28px round tinted tile, the message, and the **X** button (36px, top right, `x-bold`) with `aria-label` from a new key `common.dismissNotice` ("Đóng thông báo" / "Dismiss notification") and the `IconTip` tooltip showing `common.close`. The text "Đóng" button is removed. Escape keeps its current behaviour.
- Kinds: the icon and the tile tint follow the notice kind (info, success, warning, error), using existing tokens (`toast-*` for the bar; `leaf-done-soft` / `leaf-done-ink` for success, and so on). A notice with no kind (the review and resume notices) is shown as `info`. The review notices `startFailed` and `hideFailed` are given kind `error`.
- Timed toasts pause their countdown and their dismissal timer while the pointer is over them or focus is inside them, and resume after (WCAG 2.2.1). Notices with no duration stay until closed, as now.
- Motion: enter fade plus 12px drop over 180ms ease-out, exit 120ms; none under reduced motion (current behaviour).

### Tokens (add to `tokens.css`)

- Preview tokens, fixed in both themes: `--color-preview-light-canvas #f9fafb`, `-chrome #ffffff`, `-line #e5e7eb`, `-ink #9ca3af`, `-node #1d4ed8`, `-done #16a34a`, `-soft #dbeafe`; `--color-preview-dark-canvas #111827`, `-chrome #1f2937`, `-line #374151`, `-ink #4b5563`, `-node #60a5fa`, `-done #22c55e`, `-soft #1e3a8a`; window dots `--color-preview-dot-close #ef4444`, `-min #f59e0b`, `-max #22c55e`.
- Any other new colour (for example the selected ring) is a token, not a literal.

### Assets

- `src/assets/app-mark.png`: a copy of `src-tauri/icons/128x128@2x.png` cropped to its opaque square (pixels 25 to 230 of 256, so 206 by 206; measured 2026-12-03) so the blue fills the tile without CSS scaling. Shown at 56px with `rounded-[14px]`.

### Behaviour kept as is

- `choose` and `chooseTheme` logic, the inline save-failure messages, `role="alert"`, the update controller, the install confirmation modal (`showClose={false}` stays), `WhatsNew` content and order.

## Accessibility

- Radio groups: native inputs, Tab enters the checked option, arrow keys move, visible focus on the card. Previews and decorative icons are hidden from assistive technology; each card's name is its label text.
- Targets at least 44px (cards are larger; the toast X is 36px visible with a 44px hit area, or 44px).
- Contrast: text 4.5:1, icons and boundaries 3:1. The Codex pass computed the existing token pairs (all pass, for example `primary` on `surface` 6.70 light and 5.77 dark); new pairs (success ink on success soft in the status box, primary text on surface for selected labels) are checked in the plan.
- Reduced motion: no lift, no spin, no fade; the state changes instantly.

## Left to the builder (plan)

- Component split: whether `SettingRow`, `SettingsSection` and `ChoiceGroup` are restyled, replaced by new parts (for example `ThemeCards`, `LanguageCards`, `AboutCard`, `ThemePreview`) or removed. They are only used by `SettingsScreen`.
- The exact Tailwind classes, as long as they use tokens and match the mockup.
- How the toast pause is wired (store method or component-local timer).
- Test strategy per part (unit tests for the radio groups, the toast pause, the kind icons and the update row states; the colour guard test keeps passing).

## Release

The owner decided on 2026-12-03 to ship this work and the theme work together in one release. Two stacked PRs: PR 1 `feat/theme-and-review-scroll` into `main`, PR 2 `feat/settings-redesign` with PR 1's branch as its base. PR 1 is merged with a merge commit (not squash), then PR 2, then one version is tagged by the release rule. Pushing, opening PRs, merging and tagging each need the owner's permission.
