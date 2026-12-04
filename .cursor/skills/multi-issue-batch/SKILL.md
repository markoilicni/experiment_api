---
name: multi-issue-batch
description: >-
  Implements multiple already-defined GitHub issues sequentially with one PR
  each, quality review, auto-merge, then the next issue. Use when the user says
  implement issues, batch implement, or implement these issues on API then WEB.
  Max 3 quality fix loops per issue; merge main on conflicts and continue.
---

# Multi-issue batch (API)

Run several **already defined** issues one at a time in this repo. Always use the auto-merge path (quality gate required).

Sibling UI repo: `experiment_web_react`. Do not write into that repo from here; hand off after API issues finish.

## Input contract

The user message must include:

- Explicit issue numbers for this API repo (and optionally WEB numbers for later).
- Order when cross-repo: **API first, then WEB** if they say so (default when they say “API then WEB”).

Do not invent issue scope. If numbers are missing, ask once and stop.

## Per-issue loop

For each API issue number in order:

1. Follow `.cursor/skills/issue-implement-pr/SKILL.md` through PR creation (treat as **implement and merge** for the merge gate).
2. If the PR is **CONFLICTING**, merge `origin/main` into the branch, resolve, push, continue. Conflicts do not count as a quality retry.
3. Follow `.cursor/skills/pr-quality-review/SKILL.md`:
   - APPROVE → merge (squash preferred) → cleanup (ff `main`, delete branch, ensure issue closed).
   - REQUEST_CHANGES → implement agent applies the comment → re-review.
   - Max **3** quality review cycles; then stop the whole batch, leave that PR open, report status.
4. Before merge, re-check mergeability; on conflict, merge `main` again and continue.
5. Proceed to the next issue only after the current one is merged (or batch stopped).

Never put multiple issues on one branch.

## After all API issues in the list

If the user also named WEB issues:

- Report API results (issue → PR → merged|blocked).
- Tell them (or the parent session) to continue in `web_react` with `multi-issue-batch` and the remaining WEB issue numbers.

If only API issues were listed, report the summary and stop.

## Final report

For each issue: number, PR URL, `merged` or `blocked` (reason), quality passes used.
