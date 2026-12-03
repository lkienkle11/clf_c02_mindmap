## CHOOSEN SKILLS FOR THIS TASK
- superpowers:using-superpowers --- Step 0, check which skills apply
- superpowers:brainstorming --- Step 1, clarify the dark/light theme and the review-dialog scroll feature, write the design
- superpowers:writing-plans --- Step 2, turn the approved spec into a task plan
- superpowers:using-git-worktrees --- Step 3, isolated branch/worktree for the work
- superpowers:subagent-driven-development --- Step 4, execution of plan tasks by subagents
- superpowers:executing-plans --- Step 4 alternative, if the user picks native execution
- superpowers:test-driven-development --- Step 4, failing test first for every task
- superpowers:verification-before-completion --- Step 5, run checks before any "done" claim
- superpowers:requesting-code-review --- Step 6, review of the whole branch
- superpowers:finishing-a-development-branch --- Step 7, decide how to integrate
- superpowers:systematic-debugging --- if a scroll-restore or theme bug shows up during work
- diff-type-subagents --- delegate tasks to subagents of other vendors (user typed the flag)
- svelte-core-bestpractices --- the app is Svelte; reactivity, events, styling for the theme and dialog code
- svelte-code-writer --- required whenever a .svelte file is created or edited
- frontend-ui-engineering --- responsive, accessible UI for the scroll buttons and the theme toggle
- ui-ux-pro-max --- colour palettes, contrast and icon/tooltip choices for both themes
- design-system --- design tokens (CSS variables) for a light and a dark theme
- web-research --- check current practice for dark/light theme (prefers-color-scheme, no-flash loading) and scroll restoration
- refactoring --- tidy the repeated review-dialog code found at several places, behavior preserved

## STEP 1:
- superpowers:brainstorming
- web-research
- ui-ux-pro-max
- design-system
- diff-type-subagents

## STEP 1 (added 2026-12-03: settings screen layout research, requested by the user)
- ui-ux-pro-max
- frontend-ui-engineering
- web-research
- diff-type-subagents

## STEP 2:
- superpowers:writing-plans
- svelte-core-bestpractices
- frontend-ui-engineering
- ui-ux-pro-max
- test-driven-development

## STEP 3:
- superpowers:using-git-worktrees
- diff-type-subagents

## STEP 4:
- superpowers:subagent-driven-development
- diff-type-subagents
- superpowers:test-driven-development
- svelte-core-bestpractices
- svelte-code-writer
- frontend-ui-engineering
- ui-ux-pro-max
- superpowers:systematic-debugging

## CHOOSEN SKILLS FOR THIS TASK (added 2026-12-03)
- tailwind-guidelines --- Tailwind 4 tokens in @theme, utility classes and cn composition for every UI task

## STEP 4 (added 2026-12-03, the user asked whether step 4 was complete):
- design-system
- refactoring
- superpowers:verification-before-completion
- superpowers:requesting-code-review
- tailwind-guidelines
