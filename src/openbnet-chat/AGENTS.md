# AGENTS.md

Instructions for coding agents working on openbnet-chat. Paths are relative to this directory. Spec, plan and
status (change 0003): [spec.md](../../.agents/docs/changes/0003-openbnet-chat/spec.md),
[plan.md](../../.agents/docs/changes/0003-openbnet-chat/plan.md),
[status.md](../../.agents/docs/changes/0003-openbnet-chat/status.md); the repo-wide workflow is in the root
[AGENTS.md](../../AGENTS.md). Terms: [GLOSSARY.md](GLOSSARY.md), and
[openbnet-server's](../openbnet-server/GLOSSARY.md) for the shared ones.

A web chat client for openbnet-server (`/ws`) and PvPGN (bot protocol through `bridge/`). Plain TypeScript and Vite, no
UI framework. The screens follow the Warcraft II: Battle.net Edition client (decision 13 in the spec).

## Layout

| Path | What |
|---|---|
| `src/protocol/` | No DOM. `ChatEvent`, the `Transport` interface, `openbnet-ws.ts`, `pvpgn-bot.ts`, `bot-parse.ts`, `lines.ts` |
| `src/store/` | No DOM. Chat state, input commands, the session and its reconnect rules, gateways, saved credentials |
| `src/api/http.ts` | openbnet's HTTP API: sign-up, password change, channel list |
| `src/ui/` | `dom.ts` (the only way to build DOM), `widgets.ts`, `app.ts`, `chat-log.ts`, `screens/` |
| `src/styles/base.css` | Layout only: no colours or fonts, only theme tokens (a test checks) |
| `src/themes/*.css` | Themes: tokens under `[data-theme]`. `wc2bne` is the default, `plain` the high-contrast fallback |
| `bridge/bridge.ts` | The WebSocket ↔ TCP bridge for PvPGN. Runs in production and in the tests |
| `public/servers.json` | The operator's gateways |
| `test/` | Vitest. `test/fakes/` holds a fake openbnet, a fake PvPGN bot server and `serve.ts` (both behind one port) |
| `test/integration/` | Opt-in: a real local openbnet-server, a real PvPGN in Docker |
| `e2e/` | Playwright, desktop and phone, against `test/fakes/serve.ts` |

## Commands

```sh
npm ci
npm test                 # unit and fake-server tests, about 1 s
npm run lint             # tsc and eslint
npm run build            # ../../build/openbnet-chat/
npm run e2e              # Playwright, desktop and phone, about 45 s; builds first
OPENBNET_BIN=../../build/openbnet-server/debug/openbnet OPENBNET_PVPGN_IMAGE=wc2bne-pvpgn-test npm run test:integration
npm run build && npm run fakes    # try the UI on http://127.0.0.1:4173 against the fakes
```

## Rules

1. Never build DOM from strings: no `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write` (ESLint errors).
   Server text goes in through `h()` as text. Keep the XSS tests passing.
2. Tests never touch a live server. Use the fakes, a locally built openbnet-server with a throwaway `--data`, or PvPGN
   on an internal Docker network (openbnet-server's rule 10).
3. Never reconnect after a clean logout or a server-side close: on openbnet the newest login wins, so a reconnect
   would log the player's game out. Only network failures retry, at most 3 times.
4. No Blizzard art, logos, fonts or sounds. Textures are CSS and SVG drawn here; operators may point `servers.json` at
   their own images.
5. Passwords stay in memory for the session. They are written to `localStorage` only when the player ticks "Save
   password in this browser", and are deleted after a wrong-password reply.
6. Colours and fonts live in `src/themes/`. Layout CSS uses tokens only.
7. Test-first. Each screen and rule has a unit or e2e test; the phone layout is tested at 390×844 and in landscape.
8. Don't change openbnet-server from here; list what it needs in the plan (S1, S2: tasks T27, T26).

## Workflow

The repo-wide workflow is in the root [AGENTS.md](../../AGENTS.md): a change folder in `.agents/docs/changes/` (spec,
plan, status) for each piece of work, one commit per task, a CHANGELOG.md line for user-facing changes, and ADRs in
`.agents/docs/adrs/` named `NNNN-openbnet-chat-<title>.md`. `mise run lint:openbnet-chat`, `test:openbnet-chat` and `build:openbnet-chat` from the
root run this package's checks; the site goes to `build/openbnet-chat/`.
