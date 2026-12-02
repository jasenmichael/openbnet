# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

This is a multi-context repo: each package is one context.

- **`GLOSSARY-MAP.md`** at the repo root points at one `GLOSSARY.md` per package (`src/<package>/GLOSSARY.md`). Read
  each one relevant to the topic.
- **`.agents/docs/adrs/`**: every decision, repo-wide and per package. Package ADRs carry the package in the title
  (`0003-openbnet-server-rust.md`, `0024-wc2bne-linux-gui-design.md`). `src/wc2bne-linux/docs/DECISIONS.md` maps
  wc2bne-linux's old decision numbers to these ADRs.
- **`.agents/docs/changes/`**: the spec and plan of each change in flight, and shipped ones under `archive/`.

If any of these don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The
`/domain-modeling` skill creates them lazily when terms or decisions actually get resolved.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (operator-supplied files), but worth reopening because…_

New ADRs: `node scripts/workspace/change.mjs adr "<package>: <title>"`.
