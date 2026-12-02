# Status

Updated: 2026-12-01
Branch: `jasenmichael/workspace-adopt-skill-usage`
PR: none (v1 is added to the repo by change 0001)

## Now
- Open task: owner reviews and the open checks listed in plan.md
- Done: v1, built before the workspace layout. Status as written on 2026-12-01:
Done, with tests: T1–T5b (Checkpoint 1 met: unit, both integration suites, lint and build), T6–T11c, T12–T16, the
PWA manifest and service worker (T18), the deploy and bridge docs (T19), the Capacitor config and notes (T20).
Results: `npm test` 64 passed; `npm run e2e` 51 passed, 1 skipped (a phone-only test on desktop); integration 4 passed
against a local openbnet-server build and PvPGN in Docker; lint and build clean; JS 17 kB + CSS 5 kB gzip.

Open:
- T1: listing openbnet-chat in the root `README.md`, `AGENTS.md` and `GLOSSARY-MAP.md` (outside this project; left for the owner).
- Owner reviews at Checkpoints 2–4, and a by-hand two-browser run against a real local openbnet-server.
- T18: a Lighthouse installability check and an offline e2e test.
- T19: following the docs on a clean host. T20: building and running an APK (no Android SDK here).
- S1 and S2 in openbnet-server (owner's call).

Updated 2026-12-01 with the owner's answers (plan.md "Owner's answers"): plain TypeScript + Vite, our own bridge in
`bridge/`, same-origin "Local" gateway by default plus remote gateways, the wc2bne screen flow (plan decision 13),
opt-in password saving in the browser, Capacitor for Android.
- Tree: clean

## Next
1. Owner reviews at Checkpoints 2–4; by-hand two-browser run against a local openbnet-server
2. T18 Lighthouse and offline e2e; T19 docs on a clean host; T20 an APK
3. Blockers or human decisions: S1 and S2 in openbnet-server are the owner's call

## Do not redo
- The protocol work (T1–T5b) and the vendor findings in spec.md
