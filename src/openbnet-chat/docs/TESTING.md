# Testing

Last updated 2026-12-01.

| Command | What | Result on 2026-12-01 |
|---|---|---|
| `npm test` | Parsers, transports against fake servers through the real bridge, stores, reconnect rules (fake timers), API, themes | pass |
| `npm run e2e` | Every screen, desktop 1280×800 and phone 390×844 (and landscape), axe in both themes, keyboard only | pass |
| `OPENBNET_BIN=… npm run test:integration` | Both transports against a real openbnet-server (built from `../openbnet-server`, throwaway data folder) | pass |
| `OPENBNET_PVPGN_IMAGE=wc2bne-pvpgn-test npm run test:integration` | The bot transport through the bridge against PvPGN 1.99 in Docker, on an internal network; also no bot access, a second login | pass |

The integration tests are skipped, with a message, when the variables aren't set. The PvPGN image is the one from
`../wc2bne-linux/docs/TESTING.md`.

## Verified for real

- openbnet-server (local build): log in over `/ws` and over bot chat through the bridge, join, talk between two
  clients, whisper, leave, wrong password. Accounts made with `POST /api/accounts`.
- PvPGN in Docker: the same, plus "Account has no bot access." and PvPGN's refusal of a second login.
- Chromium (Playwright's) only.

## Not verified

- Any public server (deliberately: tests never touch one), Firefox, Safari, a real phone, the Android app (no SDK
  here), the deployment snippets on a real host.
