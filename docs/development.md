# Developing Openbnet

## Set up

1. Install [mise](https://mise.jdx.dev/getting-started.html).
2. In the repo: `mise install` (pinned tools) and `mise run setup` (agent skills).
3. Check everything: `mise run ci`.

| Task | What it does |
|---|---|
| `mise run lint` / `test` / `build` | Per package; build output goes to `build/<package>/` |
| `mise run doctor` | Checks the layout and conventions |
| `mise run version:sync` | Writes `VERSION` into every package manifest |
| `mise run setup` | Installs and links the agent skills listed in `.agents/workspace.json` |

## Layout

See [AGENTS.md](../AGENTS.md#layout). In short: code in `src/<package>/`, human docs in `docs/`, agent docs in `.agents/docs/`, and nothing new at the root.

## From idea to release

1. **Idea:** add it to `.agents/docs/backlog.md` or open an issue.
2. **Spec:** `node scripts/workspace/change.mjs new <slug> --issue <n>` creates `.agents/docs/changes/<n>-<slug>/spec.md`. Write what and why, with testable requirements.
3. **Plan:** fill `plan.md` with phases of small tasks. Each task has tags and the skills to use.
4. **Build:** branch `feat/<n>-<slug>`, open a draft PR, then one commit per task with its changelog line. Tick the task in `plan.md`.
5. **Review:** run the review skills each task lists, then mark the PR ready.
6. **Ship:** squash-merge. Merge the spec into `SPEC.md`, archive the change folder.
7. **Release:** run the **Release** workflow (Actions → Release → Run workflow). It opens a release PR; merging it tags and publishes.

### Hotfixes

Urgent and small: branch `hotfix/<slug>` from `main`, fix with a test, add a `Fixed` or `Security` changelog line, PR to `main`. After it merges, update every open PR from `main`.

## Conventions

- Commits and PR titles: [Conventional Commits](https://www.conventionalcommits.org).
- Changelog: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), updated in the same commit as the change.
- Versions: [SemVer](https://semver.org). `VERSION` is the only source.
- Decisions with lasting consequences: an ADR in `.agents/docs/adrs/`.
