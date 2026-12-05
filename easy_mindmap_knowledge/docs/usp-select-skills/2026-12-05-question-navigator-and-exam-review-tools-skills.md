## CHOOSEN SKILLS FOR THIS TASK
- select-skills-usp --- every step, the per-step skill gate itself
- superpowers:brainstorming --- Step 1, shape the question-list dialog, highlight, stroke, flag for review and the review page into an approved spec
- business-analyst --- Step 1, pin down the exam-review rules (what counts as answered/unanswered/flagged, which test types get which tool, edge cases like time running out on the review page)
- workflow-mapping --- Step 1, map the exam flow: answering -> last question -> review page -> "Review all" by filter -> back to review page -> submit; state transitions and recovery paths
- web-research --- Step 1, check how the Pearson VUE exam UI (highlight, strikethrough/stroke, flag for review, review screen) actually behaves, and proven ways to build text highlighting and freehand drawing in a web view
- global-memory --- Step 1, recall earlier decisions on the exam screen (v0.5.0 compaction, review dialog, help features) so the new design fits them
- diff-type-subagents --- every step the user wants handed out (console mockup, UI mockup, spec check, plan, implementation, review), asking the user which agent or model does it
- ui-ux-pro-max --- Step 1 and 4, layout, spacing, accessibility and interaction of the dialog, toolbar, review page and filter dropdown
- frontend-ui-engineering --- Step 1 and 4, production-quality, accessible components (keyboard, focus, screen readers) for dialog, toolbar and review page
- design-system --- Step 1 and 4, reuse the existing tokens for the new dialog, flag icon, toolbar and review page; the fixed yellow highlight in both themes
- ui-styling --- Step 1 and 4, mockup visuals and the canvas-based drawing layer for the stroke tool
- tailwind-guidelines --- Step 4, Tailwind-first styling of the new components, 2-line clamp with ellipsis
- svelte-code-writer --- Step 4, write and check every new or changed .svelte / .svelte.ts file
- svelte-core-bestpractices --- Step 4, runes, state for flags/highlights/strokes per question, event handling
- structure-codebase --- Step 2 and 4, where the question-list dialog, exam tools (highlight, stroke, flag) and review page files and their logic modules go
- superpowers:writing-plans --- Step 2, the implementation plan with test-first tasks
- superpowers:using-git-worktrees --- Step 3, isolated branch or worktree (with permission)
- superpowers:subagent-driven-development --- Step 4, run plan tasks with subagents if the user picks that
- superpowers:executing-plans --- Step 4, run the plan inline if the user picks that
- superpowers:dispatching-parallel-agents --- Step 4, run disjoint-file tasks at the same time
- superpowers:test-driven-development --- Step 4, a failing test first for every task
- superpowers:systematic-debugging --- Step 4, any bug or failing test met during the work
- refactoring --- Step 4, tidy the exam screen code after green without changing behavior
- run --- Step 5, launch the app and see the dialog, tools and review page working
- superpowers:verification-before-completion --- Step 5, run the checks and read the output before claiming done
- superpowers:requesting-code-review --- Step 6, one fresh reviewer over the whole branch
- superpowers:receiving-code-review --- Step 4 and 6, check each review finding before fixing it, no blind agreement
- superpowers:finishing-a-development-branch --- Step 7, merge/PR/release decision, delete the remote branch at the end

## STEP 1:
- superpowers:brainstorming
- business-analyst
- workflow-mapping
- web-research
- global-memory
- diff-type-subagents
- ui-ux-pro-max
- frontend-ui-engineering
- design-system
- ui-styling
- select-skills-usp

## CHOOSEN SKILLS FOR THIS TASK (bổ sung 2026-12-05, owner: "skills sử dụng cho mockup thiết kế (cả console lẫn UI): Bổ sung thêm 2 cái skills nữa")
- impeccable --- Step 1, mockup console and UI: design critique, polish and anti-patterns (github.com/pbakaus/impeccable, cloned into the topic's sources/)
- taste-skill --- Step 1, mockup console and UI: visual taste and fresh, non-generic look (github.com/Leonxlnx/taste-skill, cloned into the topic's sources/)

## STEP 1 (bổ sung 2026-12-05):
- impeccable
- taste-skill

## STEP 2:
- superpowers:writing-plans
- structure-codebase
- svelte-core-bestpractices
- diff-type-subagents

## STEP 2 (bổ sung, owner: "4 skill vẫn thiếu"):
- superpowers:test-driven-development
- svelte-code-writer
- frontend-ui-engineering
- ui-ux-pro-max
- tailwind-guidelines
- workflow-mapping
- business-analyst
- global-memory
- select-skills-usp

## STEP 3:
- superpowers:using-git-worktrees

## STEP 4:
- superpowers:subagent-driven-development
- superpowers:test-driven-development
- diff-type-subagents
- svelte-code-writer
- svelte-core-bestpractices
- tailwind-guidelines
- frontend-ui-engineering
- ui-ux-pro-max
- structure-codebase
- superpowers:systematic-debugging
- superpowers:receiving-code-review
- refactoring
- impeccable
- taste-skill
