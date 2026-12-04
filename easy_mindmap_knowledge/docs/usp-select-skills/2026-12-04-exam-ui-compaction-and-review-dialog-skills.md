## CHOOSEN SKILLS FOR THIS TASK
- superpowers:using-superpowers --- Step 0, check which skills apply
- superpowers:brainstorming --- Step 1, clarify the 5 feedback items (answer-area CLS, review-dialog topic dropdown, timer placement, help dialog, options menu) and write the design
- superpowers:writing-plans --- Step 2, turn the approved spec and approved mockups into a task plan
- superpowers:using-git-worktrees --- Step 3, isolated branch/worktree for the work
- superpowers:subagent-driven-development --- Step 4, execution of plan tasks by subagents
- superpowers:executing-plans --- Step 4 alternative, if the user picks native execution
- superpowers:test-driven-development --- Step 4, failing test first for every task
- superpowers:verification-before-completion --- Step 5, run checks before any "done" claim
- superpowers:requesting-code-review --- Step 6, review of the whole branch
- superpowers:finishing-a-development-branch --- Step 7, decide how to integrate
- superpowers:systematic-debugging --- if a layout-shift, scroll-spy or timer bug shows up during work
- diff-type-subagents --- user typed the flag; the UI mockups go to Codex (model the user named: codex 6.2 "sol" high) with the impeccable and taste-skill skills given to it
- ui-ux-pro-max --- layout, icon, motion and dialog/menu patterns for the mockups and the review of Codex's mockups
- frontend-ui-engineering --- accessible menus/dialogs (focus, keyboard, ARIA), no layout shift, responsive footer
- design-system --- reuse the app's existing tokens (theme CSS variables) in the mockups and the final UI
- web-research --- check the impeccable and taste-skill repos, current practice for scroll-spy dropdowns, CLS-free answer areas, overflow/options menus
- svelte-core-bestpractices --- the app is Svelte; reactivity, events, styling for the new menu, dialog and scroll-spy
- svelte-code-writer --- required whenever a .svelte file is created or edited
- tailwind-guidelines --- Tailwind 4 tokens and utility classes for every UI task
- refactoring --- the review dialog and exam footer are repeated at several places (practice, checkpoint, capstone); collapse them, behavior preserved

## STEP 1:
- superpowers:brainstorming
- web-research
- ui-ux-pro-max
- frontend-ui-engineering
- design-system
- diff-type-subagents

## STEP 1b (UI mockup by Codex, after the spec; the user said to run steps 1-3 and stop at the mockup review):
- diff-type-subagents
- web-research
- ui-ux-pro-max
- design-system
- frontend-ui-engineering
- tailwind-guidelines

## STEP 2:
- superpowers:writing-plans
- svelte-core-bestpractices
- frontend-ui-engineering
- tailwind-guidelines
- design-system
- refactoring
- superpowers:test-driven-development

## STEP 3:
- superpowers:using-git-worktrees

## STEP 4:
- superpowers:subagent-driven-development
- superpowers:test-driven-development
- svelte-code-writer
- svelte-core-bestpractices
- frontend-ui-engineering
- tailwind-guidelines
- design-system
- refactoring
- superpowers:systematic-debugging

## STEP 4 (bổ sung 2026-12-04, owner: "vẫn thiếu ? bổ sung vào ?"):
- diff-type-subagents
- superpowers:verification-before-completion
- superpowers:requesting-code-review
- ui-ux-pro-max
- web-research

## CHOOSEN SKILLS FOR THIS TASK (bổ sung 2026-12-04, owner: "vẫn thiếu thế nhỉ ?")
- superpowers:dispatching-parallel-agents --- Step 4, rounds 1-2 run two tasks at the same time
- superpowers:receiving-code-review --- Step 4 and 6, check each review finding before fixing it, no blind agreement
- structure-codebase --- Step 4, where the new strip, menu, picker files and their logic modules go
- select-skills-usp --- every step, the per-step skill gate itself

## STEP 4 (bổ sung lần 2, 2026-12-04):
- superpowers:using-git-worktrees
- superpowers:dispatching-parallel-agents
- superpowers:receiving-code-review
- structure-codebase
- select-skills-usp
