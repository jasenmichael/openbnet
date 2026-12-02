# Status

Updated: 2026-12-01
Branch: `jasenmichael/workspace-adopt-skill-usage`
PR: see the PR for this branch (chore: adopt workspace layout)

## Now
- Open task: none. All tasks T1–T19 are done; the PR waits for the owner's review and merge
- Done: openbnet-chat v1 added, with the review fixes and follow-ups; phases 1–4; doctor clean; `mise run ci` green locally (wc2bne-linux 105 bats, wc2bne-gui 71, openbnet-server all suites + clippy + fmt + release build + docker build, openbnet-chat 90 unit + 53 e2e + lint + build)
- Works: every package from `src/<package>/`, build output in `build/<package>/`
- Broken / unknown: GitHub CI runs for the first time on this PR
- Tree: clean

## Next
1. Owner merges. Then, in the main checkout: remove the untracked `openbnet-chat/` before pulling; afterwards move git-ignored `wc2bne-linux/data` → `src/wc2bne-linux/data` and `openbnet-server/data` → `src/openbnet-server/data`, and re-add wc2bne-gui's menu entry
2. After merge: set ADR 0026 to Accepted, spec to Shipped, archive this change
3. Blockers or human decisions: none

## Do not redo
- The audit: plan.md is the report. The ADR split of wc2bne-linux's DECISIONS.md (index kept)
