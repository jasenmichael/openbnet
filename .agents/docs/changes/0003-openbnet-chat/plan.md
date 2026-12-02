# Plan: openbnet-chat v1

Spec: [spec.md](spec.md) · Issue: — (local id) · Branch: `jasenmichael/workspace-adopt-skill-usage` (v1 was built before the workspace layout) · PR: —

See [spec.md](spec.md) for the design and its numbered decisions ("decision 13" means spec.md's). Paths are relative to `src/openbnet-chat/`. Commands assume T1's scripts:
`npm test` (Vitest), `npm run e2e` (Playwright), `npm run build`, `npm run lint` (eslint and `tsc --noEmit`).
No task connects to a live server.

Definition of done for every task: tests written first and passing, lint and build clean, no game files or Blizzard art,
and no HTML from strings (`innerHTML` and friends are lint errors).

## Tasks

Ticked when every acceptance check in its section below is ticked. Run commands from `src/openbnet-chat/`.

- [x] T1 Package skeleton — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T2 `ChatEvent` model and openbnet `/ws` transport — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T3 Bot protocol line parser (PvPGN 0x03) — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T4 The bridge and the PvPGN bot transport — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T5 Integration against a local openbnet-server — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T22 Integration against a local PvPGN (section T5b below) — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T6 [ui] The screen flow: gateway → connecting → terms → login → chat room — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T23 [ui] New Account and Change Password on the real server (section T6b below) — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T7 [ui] Talk and the message log — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T8 [ui] User list — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T9 [ui] Whispers and commands — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T10 [ui] Change channels — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T11 Connection lifecycle — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T24 Log out to play (section T11b below) — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T25 Opt-in saved password (section T11c below) — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T12 [ui] Theme system and the `plain` theme — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T13 [ui] Responsive and mobile layout — skills: test-driven-development — verify: npm test && npm run e2e
- [ ] T14 [ui] The wc2bne default theme (1 open check below) — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T15 [ui] Accessibility pass — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T16 [ui] Gateways and settings — skills: test-driven-development — verify: npm test && npm run e2e
- [ ] T18 PWA (2 open checks below) — skills: test-driven-development — verify: npm test && npm run e2e
- [ ] T19 [docs] Deploy and bridge documentation (1 open check below) — skills: test-driven-development — verify: npm test && npm run e2e
- [ ] T20 Capacitor Android (1 open check below) — skills: test-driven-development — verify: npm test && npm run e2e
- [x] T26 [api] CORS for web clients on another origin (section S2 below) — skills: test-driven-development — verify: cd src/openbnet-server && cargo test
- [ ] T27 [api] Tell a displaced chat session why it was closed (2 open checks below) (section S1 below) — skills: test-driven-development — verify: cd src/openbnet-server && cargo test

## Close-out

- [ ] T21 [docs] Merge the spec into SPEC.md, archive this change — skills: workspace-changes

## Task details

The original task breakdown, kept whole.

## Phase 0: Scaffold

### T1: Package skeleton [S]

**Description:** Create the Vite + plain TypeScript project with Vitest, Playwright, ESLint and a static relative-base
build. Add `AGENTS.md`, `README.md`, `GLOSSARY.md` (pointing at openbnet-server's for shared terms), and a
GPL-3.0-or-later `LICENSE`. List the project in the root `README.md`, `AGENTS.md` and `GLOSSARY-MAP.md` (outside this
project: left to the owner, see the report).

**Acceptance criteria:**
- [x] `npm ci && npm test && npm run build && npm run lint` pass. `dist/` opens from `file://`/any subpath (`base: './'`)
- [x] `AGENTS.md` states the layout, commands and rules (no live servers in tests, no HTML from strings, no Blizzard art)
- [x] The root index files list `openbnet-chat` (done in change 0001, adopting the workspace layout)

**Verification:** run the four commands. `npx vite preview` shows a placeholder page.

**Dependencies:** None
**Files:** `package.json`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `index.html`, `src/main.ts`, `src/ui/dom.ts`, `AGENTS.md`, `README.md`, `GLOSSARY.md`
**Scope:** M

---

## Phase 1: Connection and protocol (highest risk first)

### T2: `ChatEvent` model and openbnet `/ws` transport [M]

**Description:** Define `ChatEvent` and the `Transport` interface in `src/protocol/`, with no DOM and no Vue. Implement
`OpenbnetWsTransport`: open, send `login`, map every `/ws` message type in `openbnet-server/docs/API.md` to
`ChatEvent`, and handle `join` and `say` (255-byte limit). Report connection states: `connecting`, `authenticating`,
`ready`, `closed(reason)`.

**Acceptance criteria:**
- [x] Every message type in API.md maps to a typed event, and an unknown type becomes an `unknown` event rather than
  an exception
- [x] `problem` codes such as `wrong_name_or_password` reach the caller as typed errors
- [x] Your own talk is added locally (the server doesn't echo it), but your own emotes aren't, since they are echoed

**Verification:** `npm test -- protocol/openbnet` against a fake `ws` server in the test, which scripts the exchanges
from API.md.

**Dependencies:** T1
**Files:** `src/protocol/events.ts`, `src/protocol/transport.ts`, `src/protocol/openbnet-ws.ts`, `test/protocol/openbnet-ws.test.ts`, `test/fakes/openbnet-ws-server.ts`
**Scope:** M

### T3: Bot protocol line parser (PvPGN 0x03) [S]

**Description:** Write a pure `parseBotLine(bytes) → ChatEvent | null` for the EID lines (`1001 USER`, `1002 JOIN`,
`1003 LEAVE`, `1004/1010 WHISPER`, `1005 TALK`, `1006 BROADCAST`, `1007 CHANNEL`, `1009 USER` flags, `1018 INFO`,
`1019 ERROR`, `1023 EMOTE`, `2000 NULL`, `2010 NAME`) plus the `Username:`/`Password:`/`Login failed.`/`Account has
no bot access.` prompts. Decode text as UTF-8, falling back to Windows-1252.

**Acceptance criteria:**
- [x] Fixtures copied from `openbnet-server/src/text.rs` `bot_line` and PvPGN `handle_bot.cpp` formats all parse,
  including quoted text, flags as hex, and `[PROD]`
- [x] Malformed lines, lines over 512 bytes and control characters never throw. The text keeps no control characters
- [x] `2000 NULL` keepalives are dropped

**Verification:** `npm test -- protocol/bot-parse`.

**Dependencies:** T1 (it can be done alongside T2)
**Files:** `src/protocol/bot-parse.ts`, `test/protocol/bot-parse.test.ts`, `test/fixtures/bot-lines.txt`
**Scope:** S

### T4: The bridge and the PvPGN bot transport [M]

**Description:** Write the bridge, `bridge/bridge.ts` (Node, `ws` plus `net`): `/bridge/<target>` → the `host:port` in
its JSON config, Origin allowlist, per-address and total connection caps, idle timeout, binary frames both ways. The
tests use this same bridge. Then build `PvpgnBotTransport` over it. It sends the 0x03 byte, waits for `Username:`,
sends the name, waits for `Password:`, sends the password, waits for `2010 NAME` or a failure, then sends
`/join <channel>`. Lines are framed on `\r\n` across WebSocket frame boundaries (binary frames). Also write a test-only
fake bot TCP server.

**Acceptance criteria:**
- [x] Nothing is sent before its prompt, and login failure or no bot access becomes a typed error with the socket
  closed
- [x] A line split across two frames, or two lines in one frame, parse correctly
- [x] `say` goes through `net`-safe single lines: newlines are stripped, and text is cut to 255 bytes
- [x] The bridge refuses unknown targets and Origins, and closes both sides when either closes

**Verification:** `npm test -- protocol/pvpgn-bot` (fake server → relay → transport).

**Dependencies:** T2 (interface), T3
**Files:** `bridge/bridge.ts`, `bridge/bridge.example.json`, `src/protocol/pvpgn-bot.ts`, `src/protocol/lines.ts`, `test/fakes/bot-server.ts`, `test/bridge.test.ts`, `test/protocol/pvpgn-bot.test.ts`
**Scope:** M

### T5: Integration against a local openbnet-server [S]

**Description:** Write an opt-in test (`npm run test:integration`). It starts `../openbnet-server`'s binary
(`cargo run`/a built path from an environment variable) with a throwaway `--data` directory, HTTP on a random local
port, `[bots] enabled = true, accounts = ["*"]`, and a test account. It runs both transports through login, join, talk
between two clients, whisper and leave, then stops the process by its PID.

**Acceptance criteria:**
- [x] Both transports see the same `ChatEvent` sequence for the same scenario
- [x] The test is skipped, with a clear message, when no server binary is configured, and never touches `openbnet-server/data/`

**Verification:** `OPENBNET_BIN=../openbnet-server/target/debug/openbnet npm run test:integration`.

**Dependencies:** T2, T4
**Files:** `test/integration/openbnet.test.ts`, `test/integration/server.ts`, `package.json`
**Scope:** S

### T5b: Integration against a local PvPGN [S]

**Description:** Write an opt-in test that starts PvPGN from `.vendor/pvpgn-docker` on an isolated Docker network
(no tracking, no public gateways, per openbnet-server's rule 10). It creates two accounts with `BNET\auth\botlogin=true`
and one without, runs the bot transport through the test relay through the same scenario as T5, and checks the "no
bot access" and "already logged in" paths.

**Acceptance criteria:**
- [x] The same `ChatEvent` sequence as T5's bot run. The two refusal paths become typed errors (`no_bot_access`,
  `already_logged_in`)
- [x] The container and network are removed afterwards. The test is skipped when Docker isn't available

**Verification:** `npm run test:integration:pvpgn`.

**Dependencies:** T4
**Files:** `test/integration/pvpgn.test.ts`, `test/integration/pvpgn-compose.yaml`
**Scope:** S

### Checkpoint 1: The protocol is proven
- [x] `npm test` and both integration tests pass, and lint and build are clean
- [x] **Owner review:** answers to plan.md questions 1, 1b, 1c, 2 and 3 (which PvPGN servers, bridges, S1,
  hosting). Adjust T16 and T19

---

## Phase 2: Chat slices (plain, unstyled theme)

### T6: The screen flow: gateway → connecting → terms → login → chat room [M]

**Description:** Build the wc2bne flow (plan decision 13) with real transports against the fakes.
- **Gateway select** from `public/servers.json` plus user gateways. Each entry has `id`, `name`, `kind` (`openbnet`
  or `pvpgn-bot`), `url` (relative `/ws` = same origin, or absolute `wss://`), `games: [{product, name, channel}]`,
  optional `terms`, `ladder`. Left list: games; right list: gateways; **Connect**.
- **Connecting to Battle.net…** opens the transport and waits until it can log in; **Cancel** closes it. Failure
  shows the reason and returns to the gateway screen.
- **Terms of Use**, Agree/Disagree, remembered per gateway and text.
- **Battle.net Login**: Name, Password, Ok/Cancel, the Profile panel. Ok logs in, then joins the game's channel.
- **Chat room** shows the channel. The transport is chosen by `kind`. `src/store/` holds the state; screens only use
  the store.

**Acceptance criteria:**
- [x] The same flow works for both kinds against their fakes. Picking StarCraft joins that game's channel
- [x] Wrong password, no bot access and already logged in each get their own message. The form keeps the name
- [x] It works with Enter, and Ok is disabled while a login is in progress

**Verification:** `npm run e2e -- flow` (Playwright against the fake `/ws` and the fake bot server behind the bridge).

**Dependencies:** T2, T4
**Files:** `src/main.ts`, `src/ui/screens/*.ts`, `src/store/session.ts`, `src/store/servers.ts`, `public/servers.json`, `e2e/flow.spec.ts`
**Scope:** M

### T6b: New Account and Change Password on the real server [S]

**Description:** (Was T17.) **New Account** screen: Name, Password, Repeat Password, a notice box, Ok (disabled until the
passwords match) and Cancel. openbnet: `POST /api/accounts`, then back to Login with the name filled in. **Change
Password**: Name, old, new, repeat → `POST /api/password`. Both handle 400, 401, 403, 409 and network errors with clear
messages. For PvPGN (no web API) both buttons explain that accounts are made in the game.

**Acceptance criteria:**
- [x] Each error code shows its own message, and success returns to Login with the name filled in
- [x] Mismatched passwords never reach the server

**Verification:** `npm test -- api` (fake fetch) and `npm run e2e -- account`.

**Dependencies:** T6
**Files:** `src/api/http.ts`, `src/ui/screens/new-account.ts`, `src/ui/screens/change-password.ts`, `test/api/http.test.ts`
**Scope:** S

---

### T7: Talk and the message log [M]

**Description:** Show talk, emotes, info, error and broadcast lines, each with its own semantic class. Add the input box
with send-on-Enter and your own lines. The log is capped at 1000 lines. It sticks to the bottom only if the reader was
already there, and otherwise shows a "new messages" button.

**Acceptance criteria:**
- [x] `<img src=x onerror=alert(1)>` and `%3Cscript%3E` show as literal text (XSS regression test)
- [x] 5000 incoming lines keep at most 1000 in the DOM
- [x] Each message kind gets its own class (`msg-talk`, `msg-self`, `msg-emote`, `msg-info`, `msg-error`,
  `msg-broadcast`)

**Verification:** `npm test -- store` and `npm run e2e -- chat`.

**Dependencies:** T6
**Files:** `src/ui/chat-log.ts`, `src/store/chat.ts`, `test/store/chat.test.ts`, `e2e/chat.spec.ts`
**Scope:** M

### T8: User list [S]

**Description:** Show the users in the current channel, built from `user`, `join`, `leave` and `flags`. The list is
cleared on a new `channel`. It shows the product (W2BN/STAR/CHAT/WEBC…) and the operator or administrator flags, and
sorts operators first.

**Acceptance criteria:**
- [x] The list matches the server after join, leave and flag changes, and a channel switch clears it
- [x] Tapping a user selects it; **Whisper** sends the input to the selected user (`/w <name> text`)

**Verification:** `npm test -- store/users` and `npm run e2e -- users`.

**Dependencies:** T6
**Files:** `src/ui/screens/chat.ts`, `src/store/chat.ts`, `test/store/chat.test.ts`
**Scope:** S

### T9: Whispers and commands [S]

**Description:** Show incoming and outgoing whispers. `/r` replies to the last whisperer. `/w`, `/m`, `/msg`, `/me`
and `/join` go to the server unchanged (the server handles them). `/clear` is handled locally. `/help` lists the local
commands.

**Acceptance criteria:**
- [x] `whisper` and `whisper_sent` look different ("From:" and "To:") and use their own classes
- [x] `/r hi` with no prior whisper shows a local error and sends nothing

**Verification:** `npm test -- commands` and `npm run e2e -- whisper`.

**Dependencies:** T7
**Files:** `src/store/commands.ts`, `test/store/commands.test.ts`, `e2e/whisper.spec.ts`
**Scope:** S

### T10: Change channels [S]

**Description:** The chat room's **Channel** button lists channels (`GET /api/channels` on a same-origin openbnet,
otherwise recent channels); **Create** and **Join** ask for a name. Both send a join. It sends a join and rejoins the last
channel on the next login.

**Acceptance criteria:**
- [x] Joining updates the header and the user list. `bad_channel` shows inline
- [x] When `/api/channels` is unreachable (CORS or PvPGN), the switcher still works with free text

**Verification:** `npm run e2e -- channels`.

**Dependencies:** T8
**Files:** `src/ui/screens/chat.ts` (Channel/Create/Join dialogs), `src/api/http.ts`, `e2e/channels.spec.ts`
**Scope:** S

### T11: Connection lifecycle [M]

**Description:** Reconnect with backoff (1 s to 30 s, with jitter), **only after a network failure** (no clean close,
abnormal code 1006, `offline`), at most 3 times, then ask. Also reconnect on `online` or `visibilitychange`, within
the same cap. Rejoin the last channel. **Never reconnect** after a clean logout, a server close, `logged_in_elsewhere`
(S1) or `already_logged_in`: on openbnet, a reconnect would kick the player's running game. Show a status bar. The
password is kept only in memory for the session.

**Acceptance criteria:**
- [x] A dropped network brings the client back into the same channel, and after 3 failures it stops and asks
- [x] A server-side close, `logged_in_elsewhere` or `already_logged_in` never triggers a reconnect, and shows "You
  logged in elsewhere (your game?)"
- [x] Logging out closes the socket, wipes the password and stops all timers

**Verification:** `npm test -- lifecycle` (fake timers) and `npm run e2e -- reconnect`.

**Dependencies:** T6
**Files:** `src/store/session.ts`, `test/store/session.test.ts`
**Scope:** M

### T11b: Log out to play [S]

**Description:** The chat never offers to join or host a game. Typed game commands are sent to the server, which
refuses them for chat clients. A "Log out to play" button logs out cleanly, turns off reconnect, and shows "Start
<game> and log in as <name>", with a "Back to chat" button that logs in again only when pressed.

**Acceptance criteria:**
- [x] After "Log out to play", the account is offline on the fake server, and nothing reconnects (checked with fake
  timers over 5 minutes)
- [x] "Back to chat" logs in again. If the game is still online, it shows the right message (PvPGN: already logged
  in; openbnet: a warning **before** logging in that this will disconnect the game)

**Verification:** `npm run e2e -- play`.

**Dependencies:** T11
**Files:** `src/ui/screens/play.ts`, `src/store/session.ts`, `test/store/session.test.ts`
**Scope:** S

### T11c: Opt-in saved password [S]

**Description:** The Login screen has "Save password in this browser", off by default. When ticked and the login
succeeds, the password is kept in `localStorage` under that gateway and name, and filled in next time. Unticking it, a
failed login, or **Quit → Forget** deletes it. Never sent anywhere but the login. The name is always remembered.

**Acceptance criteria:**
- [x] Nothing is stored unless the box is ticked; a wrong-password reply deletes the stored one
- [x] The saved password is per gateway and name

**Verification:** `npm test -- credentials`.

**Dependencies:** T6
**Files:** `src/store/credentials.ts`, `test/store/credentials.test.ts`
**Scope:** S

### Checkpoint 2: The chat works end to end
- [x] All unit and e2e tests pass. Integration T5 still passes
- [ ] By hand, against a local openbnet-server: two browsers chat, whisper and switch channels
- [ ] **Owner review** of the plain UI flow before theming

---

## Phase 3: Themes and layout

### T12: Theme system and the `plain` theme [M]

**Description:** Write the token contract (`src/themes/tokens.md` plus a typed list), `[data-theme]` theme CSS loaded
lazily, `manifest.ts` for each theme, a theme picker in settings, and a saved choice with a `localStorage` wrapper in
`src/storage.ts`. Convert every component to use only tokens and slot classes.

**Acceptance criteria:**
- [x] A test fails if a component's `<style>` has a literal colour or font, outside `src/themes/`
- [x] The choice survives a reload, and an unknown saved theme falls back to `plain`
- [x] Adding a theme means adding a folder plus one registry line, as `docs/THEMES.md` describes

**Verification:** `npm test -- themes` and `npm run e2e -- theme-switch`.

**Dependencies:** T7 (components exist)
**Files:** `src/themes/registry.ts`, `src/themes/plain.css`, `src/storage.ts`, `docs/THEMES.md`
**Scope:** M

### T13: Responsive and mobile layout [M]

**Description:** Desktop (900 px and up) gets three panes. Phones get chat at full height with the user and channel
drawers, `100dvh`, `env(safe-area-inset-*)`, and the input kept above the soft keyboard through `visualViewport`.
Nothing is hover-only, and tap targets are at least 44 px.

**Acceptance criteria:**
- [x] Playwright at 390×844 (phone) and 1280×800 (desktop): no horizontal scroll, input visible, drawers open and
  close
- [x] The same screen works in portrait and landscape

**Verification:** `npm run e2e -- layout` (with projects for both viewports), plus screenshots in the test report.

**Dependencies:** T8, T10, T12
**Files:** `src/styles/base.css`, `src/ui/screens/chat.ts`, `e2e/layout.spec.ts`
**Scope:** M

### T14: The wc2bne default theme [M]

**Description:** Make an original look from the owner's screenshots: dark blue marble panels (CSS gradients and an SVG
noise filter), gold bevelled borders, blue bevelled buttons with gold rims, black inset boxes, bright yellow titles,
white text, the parchment-and-red gateway screen, and the classic message colours (self cyan, others' names yellow,
text white, whisper-in yellow, joins green, errors red). System fonts only. Make it the default. Allow
operator-supplied images through `servers.json` (`theme.background`, `theme.banner`).

**Acceptance criteria:**
- [x] No file comes from a game; no font files are bundled
- [x] Text contrast is at least 4.5:1 for chat text against its background (checked by a test)
- [ ] It works on phone and desktop layouts, and the owner signs it off against reference screenshots

**Verification:** `npm test -- themes/contrast`, Playwright screenshots at both sizes, and the owner's review.

**Dependencies:** T12, T13
**Files:** `src/themes/wc2bne.css`, `test/themes/contrast.test.ts`
**Scope:** M

### T15: Accessibility pass [S]

**Description:** The chat log is `role="log"` with polite announcements. Focus order and labels are in place, drawers
trap and return focus, motion respects `prefers-reduced-motion`, and the `plain` theme is the high-contrast option.

**Acceptance criteria:**
- [x] axe (`@axe-core/playwright`) reports no serious or critical issues on login and chat, in both themes
- [x] The whole flow works with the keyboard alone

**Verification:** `npm run e2e -- a11y`.

**Dependencies:** T13, T14
**Files:** components touched for attributes, `e2e/a11y.spec.ts`
**Scope:** S

### Checkpoint 3: It looks right
- [x] Tests, lint and build are clean. The bundle is under 200 kB gzip before fonts
- [ ] **Owner review** of the wc2bne theme on a real phone and a desktop

---

## Phase 4: Ship

### T16: Gateways and settings [S]

**Description:** The user can add, edit and remove gateways: name, kind (`openbnet` or `pvpgn-bot`), WebSocket URL, and
default channel. Operators ship `servers.json` next to `index.html`: the default is "Local" (same-origin `/ws`), plus a
disabled example PvPGN entry for war2.ru that needs a bridge URL. Remote openbnet servers use their `wss://…/ws`.

**Acceptance criteria:**
- [x] `servers.json` defaults load, and user entries persist and override them
- [x] Invalid URLs are refused. A `ws://` URL on an `https` page gets a warning about mixed content

**Verification:** `npm test -- servers` and `npm run e2e -- servers`.

**Dependencies:** T11, T12
**Files:** `src/store/servers.ts`, `src/ui/screens/gateway-editor.ts`, `public/servers.json`, `test/store/servers.test.ts`
**Scope:** S

### T17: (moved to T6b)

### T18: PWA [S]

**Description:** Add a web app manifest (name, icons from original art, `display: standalone`, theme colour) and a
service worker that caches the app shell only. WebSocket and `/api` traffic are never cached.

**Acceptance criteria:**
- [ ] Lighthouse says it's installable, and the app shell loads offline with a "you're offline" status
- [ ] A new deploy updates the app on the next launch, with no stale-forever cache

**Verification:** `npm run build && npx vite preview`, Lighthouse PWA check, and `e2e/offline.spec.ts`.

**Dependencies:** T13
**Files:** `public/manifest.webmanifest`, `public/icons/*`, `src/sw.ts` (or `vite-plugin-pwa`), `vite.config.ts`
**Scope:** S

### T19: Deploy and bridge documentation [S]

**Description:** Write `docs/DEPLOYMENT.md` (serve `dist/` from the same origin as openbnet's proxy, as the recommended
setup; a Caddy or nginx snippet routing `/ws` and `/api` to openbnet and `/bridge/` to the bridge) and `docs/BRIDGE.md`
(our bridge, its target allowlist, TLS at the proxy, a systemd unit, the bot access the PvPGN account or openbnet
`[bots]` needs, and the warning that passwords cross the bridge→server hop in plain text).

**Acceptance criteria:**
- [ ] Following the docs on a clean VM-like container gives a working `wss` chat against a local openbnet
- [x] The bridge refuses any target that isn't in its config

**Verification:** a scripted check in `test/deploy/` (a container, by hand), with the results written into the doc's
"Verified" section.

**Dependencies:** T5, T16
**Files:** `docs/DEPLOYMENT.md`, `docs/BRIDGE.md`, `deploy/openbnet-chat-bridge.service`, `bridge/bridge.example.json`
**Scope:** S

### T20: Capacitor Android [S]

**Description:** Decided: Capacitor, `webDir: dist`. Add `capacitor.config.ts` and prove that `dist/` runs in the
Android shell. Write down what changes: storage → Preferences,
background and resume behaviour, the status bar and safe areas, and whether a native TCP plugin could replace the
bridge. `android/` is generated by `npx cap add android` and isn't committed until the owner decides.

**Acceptance criteria:**
- [ ] `docs/ANDROID.md` lists the build steps, what worked on an emulator, and the gaps
- [x] No web-code changes are needed beyond the `storage.ts` and `Transport` seams (any that are needed are listed
  as follow-up tasks)

**Verification:** a debug APK runs on an emulator against a local openbnet. Report what was really tested.

**Dependencies:** T11, T18
**Files:** `docs/ANDROID.md`, `capacitor.config.ts` (if kept)
**Scope:** S

### Checkpoint 4: Ready to release
- [ ] All tests pass. The docs have been followed from scratch
- [x] The README says which servers and browsers were really tested
- [ ] **Owner review** and a decision on the Android follow-up

---

## Server-side (openbnet-server; the owner's call, done under openbnet-server's AGENTS.md)

### S2: CORS for web clients on another origin [S]

**Description:** Optional `http.cors_origins = []` in openbnet-server: when set, `/api/channels`, `/api/status`,
`/api/accounts` and `/api/password` answer those origins. Only needed for gateways the app reaches across origins
(remote openbnet, the Android app at `https://chat.openbnet.app`). `/ws` needs no CORS but could check `Origin` the same way.

### S1: Tell a displaced chat session why it was closed [S]

**Description:** When `hub.log_in` displaces an older session, send it a reason before closing: `/ws` gets
`{"type":"problem","code":"logged_in_elsewhere"}`, telnet gets an info line, bot gets `1019 ERROR "..."` (check what
PvPGN would send; rule 1). Document it in `docs/API.md`.

**Acceptance criteria:**
- [ ] A simulated-client test: `/ws` is logged in, then a game logs in with the same account, and `/ws` receives
  `logged_in_elsewhere` and then the close
- [ ] `cargo test`, clippy and fmt are clean

**Verification:** `cargo test` in `openbnet-server/`.

**Dependencies:** None (T11 works without it, but can't tell the reason apart from a network drop)
**Files:** `openbnet-server/src/hub.rs`, `src/http.rs`, `src/text.rs`, `docs/API.md`, `tests/`
**Scope:** S
