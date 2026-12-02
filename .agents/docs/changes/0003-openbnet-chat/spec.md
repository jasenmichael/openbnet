# openbnet-chat v1

- Change: `0003-openbnet-chat` · Issue: — (local id) · Type: feat
- Status: Approved <!-- Draft → Approved → Built → Shipped -->
- Created: 2026-12-01 (as `openbnet-chat/tasks/plan.md`)

This was the implementation plan written before the workspace layout. It holds the design, the numbered decisions
("decision 13") and the owner's answers. The tasks are in [plan.md](plan.md).

## Overview

`openbnet-chat` is a web chat client for Battle.net-compatible servers: openbnet-server and public PvPGN servers
(such as war2.ru). It walks the player through the same screens as the Warcraft II: Battle.net Edition client
(decision 13): **gateway select** (game on the left, gateways on the right) → **Connecting to Battle.net…** →
**Terms of Use** (Agree/Disagree) → **Battle.net Login** (Name, Password, New Account, Change Password, Profile) or
**New Account** → the **chat room** (Channel/Create/Join/Ladder/Quit, chat log, channel header and user list, input,
Send/Whisper). Sign-in and account creation always go to the real server. It works on a phone or a desktop browser. A
chat client can't join or host games. To play, the player logs out of chat and starts the real game with the same
account (decision 9).

Official Blizzard Battle.net is out of scope: it has no text chat login to bridge (see Findings). The default theme
looks like the chat screens of Warcraft II: Battle.net Edition (wc2bne), redrawn in CSS and SVG. A theme system leaves
room for StarCraft and others later. The app is a static single-page app in plain TypeScript, served by default from
the same origin as openbnet-server, and wrapped for Android with Capacitor from the same build (decision 7).

In this repo's vocabulary (`openbnet-server/GLOSSARY.md`), the app is a **chat client**, never a "game client". Its
users have **accounts**.

## Findings: the vendor packages

### `.vendor/pvpgn-websockify`

- 15 lines around `@maximegris/node-websockify`. It listens on `localhost:${PORT||6110}` and relays to
  `TARGET||localhost:6112` (the PvPGN game port). `web: ./public` doesn't exist. No TLS (cert/key commented out).
- **Works:** it is a plain WebSocket→TCP byte relay with a fixed target, which is everything the old client needed.
- **Broken or risky:** `ws://` only, so an `https` page can't use it (mixed content). No Origin check, no limits per
  address. Stray dependencies (`npm`, `i`). It was deployed on Heroku (`*-websockify.herokuapp.com`), and Heroku's free
  dynos stopped in 2022, so those bridges are almost certainly gone.
- `.vendor/pvpgn-docker/web/backend/websockify.js` is another copy of the same node-websockify relay, and
  `web/frontend` is a 55-line Vue 3 + Vite + Tailwind stub with no chat in it.

### `.vendor/pvpgn-websocket-chat` ("battleclub")

- Nuxt 2 + Vuetify 2, Express server mode, Heroku Procfile. The chat logic isn't Vue. It is reillychase's
  `pvpgn_html5_chat_client` (`static/js/websockify/wspvpgn.js`, with noVNC's `websock.js`/`util.js`), loaded as global
  `<script>`s along with jQuery and Materialize. `pages/index.vue` polls every 3 s until `window.PVPGN` exists.
- **How it reaches the server:** browser → `ws://<websockify>` → TCP to PvPGN port 6112 → **telnet** text protocol.
  Sending `"\r\n"` first makes the first byte 0x0d, which PvPGN (`CLIENT_INITCONN_CLASS_TELNET`) and openbnet
  (`protocol::TELNET`) both read as "telnet". It doesn't use the bot protocol (0x03) or binary BNCS.
- **Login flow:** right after `ws.open()` it sends `\r\n`, the username, `\r\n`, the password, `\r\n`,
  `/join <channel>`, without waiting for the `Username:`/`Password:` prompts or for the socket to open. It also slips
  blank lines in between, so a login that succeeds does so through timing and buffering. Success means seeing
  `Your unique name`. Failure means seeing `Login failed` or `Account has no bot access`, and then it disconnects.
- **Parsing:** it runs about 20 global regexes over each telnet line: `<to X>`, `<from X>`, `<X> text`,
  `[X is here|enters|leaves|quit|has been kicked|has been banned]`, `Joining channel:`, `ERROR:`, `Broadcast:`, plus
  octal `\NNN` decoding. Anything else shows in yellow.
- **Channel join/list:** it joins `server.settings.last_channel || 'war2bne'` once. There is no channel list and no
  `/join` UI (typed commands do go through). **User list:** it builds an array from is-here/enters/leaves and passes it
  to Vuex as a comma-joined string. **Whispers:** typed `/w`, shown in colour. There is no reply and no whisper view.
- **Broken:**
  - XSS: `unescape(escapeHtml(text))` decodes `%3Cscript%3E` back to markup after escaping, and the result goes into
    `innerHTML`.
  - Emotes (`<Name text>`) are misparsed as talk or not handled.
  - The `Joining channel: "X"` quotes are kept.
  - Each new message re-renders the whole log (O(n²)), and it scrolls `window`, not the chat box.
  - It uses DOM ids from inside the library.
  - There's no reconnect. The password stays in the Vuex store.
  - `ws://` is hard-coded.
  - `clientTag` is unused.
  - CSS points at `/themes/images/*.png` files that aren't in the repo.
  - The `server/` socket.io chat is commented out. `pvpgn_hash.js` is unused, since telnet sends plain passwords.
  - Nuxt 2 and Vuetify 2 are end-of-life.
- **What's worth reusing (as ideas, not code):** the list of telnet message kinds and their colours (own name cyan,
  others yellow, text white, whisper-from yellow, join green, error/broadcast red). The layout plan in its README
  (top nav, left panel, right panel, ad, login, messages, settings). The `wc2.css` inventory of 9-slice
  `border-image` frames (main frame, ad frame, input box, button, profile frame). The shape of a server entry (`name`,
  `host`, `port`, bridge URL, client tags, last channel). The code itself has no clear license
  (reillychase's/noVNC's files are MPL/unknown), and its look comes from ripped game images, so **copy nothing**.

### One account, one session (checked in the source)

- **PvPGN refuses a second login.** If the account is already online (in chat, say), the game's login is refused with
  "This account is already logged in." (`handle_bnet.cpp:1745`), and so is a bot or telnet login (`handle_telnet.cpp:173`).
- **openbnet lets the newest login win.** `hub.rs` `log_in` disconnects the account's older session. If the game logs
  in while chat is open, the chat is disconnected. If chat logs in (or *reconnects*) while the game is online, **the
  game is disconnected**.
- When openbnet displaces the `/ws` session, it only cancels it (`http.rs`, `close.cancelled()`) and sends no reason,
  so the browser can't tell "logged in elsewhere" from a network drop.

### Official Blizzard Battle.net

Not supported. The text chat logins (bot, telnet) are gone there. The only way in is the binary game protocol with a
CD key and version check, which would mean imitating the game. Blizzard's 2017 "Classic Chat API" (WebSocket) was for
channel bots registered in-game, not for players. It wasn't checked whether it still runs.

### This repo

- **openbnet-server already has a browser chat API** (`openbnet-server/docs/API.md`, `src/http.rs`): `/ws` with JSON
  messages (`login`, `join`, `say` → `logged_in`, `problem`, `channel`, `user`, `entered`, `join`, `leave`, `flags`,
  `talk`, `emote`, `whisper`, `whisper_sent`, `info`, `error`, `broadcast`). Messages are at most 4096 bytes, the server
  pings, and your own talk isn't echoed back. HTTP serves `GET /api/channels`, `GET /api/status` and
  `POST /api/accounts` (sign-up). `src/http.rs` has no CORS headers.
- openbnet's bot/telnet chat (`src/text.rs`) matches PvPGN's: bot style sends numeric EID lines (`1001 USER name
  0010 [W2BN]`, `1005 TALK name 0000 "text"`, `2010 NAME`…), and telnet sends the human-readable lines listed above.
  **Both are off by default** (`[bots] enabled = false`, `accounts = []`). In PvPGN each account needs the
  `BNET\auth\botlogin` flag, which is false by default (`handle_telnet.cpp:263`).
- Repo conventions: each project is self-contained with its own `AGENTS.md`, README, `GLOSSARY.md`, tests and
  `docs/adr`. It is licensed GPL-3.0-or-later. Never commit game files. wc2bne-gui says "no Blizzard artwork, fonts or
  sounds". Work test-first, and tests never touch the real network. Specs and tickets go in `.scratch/<feature>/`.
  There's no JS project in the repo yet, and no root build: each project has its own commands.

## Architecture Decisions

1. **The client speaks one internal event model, and transports turn the wire into it.** `src/protocol/` has no
   framework and no DOM. It contains a `ChatEvent` union (modelled on openbnet's `/ws` types, since that is the
   cleanest), a `Transport` interface (`connect`, `login`, `join`, `say`, `close`, `onEvent`, `onState`), and
   adapters. The UI only sees `ChatEvent`s. *Why:* the protocol is the riskiest part, so it has to be testable alone,
   and Android may later replace the WebSocket with a native TCP socket.

2. **Transport A, first-class: openbnet `/ws` JSON.** It needs no bridge, uses `wss://` through the operator's proxy or
   Cloudflare Tunnel, and the server already logs it as product `WEBC`. *Why:* it already exists, is tested in
   openbnet-server, needs no bot access, and keeps passwords off plain TCP.

3. **Transport B, for PvPGN: the bot protocol (0x03) through a WebSocket→TCP bridge.** Use bot style, not telnet. Its
   numeric `1001–1023`/`2010` lines name each event with flags and product, so there's no regex guessing and emotes,
   user flags and products all come through. Telnet stays a possible fallback parser if a server allows only telnet
   (this is unlikely: PvPGN gates both behind the same `botlogin` flag). The adapter waits for each prompt
   (`Username:`, `Password:`) instead of sending everything blindly.
   **The bridge (decided 2026-12-01, owner: "whatever Forge recommends"):** a small bridge of our own in
   `openbnet-chat/bridge/` (plain TypeScript on Node, `ws` plus `net`, ~200 lines, no other dependencies). The URL
   path names a target (`wss://host/bridge/war2ru`), and only targets in its config file are reachable, so it is never
   an open proxy. It checks `Origin` against an allowlist, caps connections per address and in total, caps bytes per
   second, and closes idle sockets. TLS is terminated at the proxy in front (or by the bridge itself when given a cert).
   The same file is the relay the tests run, so the code that ships is the code that is tested.
   *Why not upstream websockify?* It would add Python to a project that is otherwise TypeScript, it has no Origin
   allowlist or per-address limits, and the tests would still need their own relay. The old bridge died because it
   lived on a free host nobody owned, not because of its code; `docs/BRIDGE.md` and a systemd unit fix that.

4. **Stack (decided 2026-12-01): plain TypeScript + Vite, Vitest, Playwright. No UI framework.** The owner likes plain
   TypeScript, and the app is a handful of screens. The DOM is built by one helper (`src/ui/dom.ts`, `h(tag, attrs,
   ...children)`) that only ever sets `textContent` and attributes, so server text can't become markup; ESLint forbids
   `innerHTML`, `outerHTML`, `insertAdjacentHTML` and `document.write`. State is plain classes with a tiny
   subscribe/notify (`src/store/`), tested without a DOM. The output is static with relative paths (`base: './'`), runs
   on any static host and drops into Capacitor's `webDir` unchanged.

5. **Theming uses CSS custom properties plus theme folders.** Components use only semantic tokens (`--surface-frame`,
   `--text-name-self`, `--msg-whisper-in`, `--frame-image`, `--font-display`…) and a few slot classes (`.frame`,
   `.panel`, `.btn`, `.input`, `.chatlog`). Each theme lives in `src/themes/<id>/` with `theme.css` (tokens under
   `[data-theme="<id>"]`), `manifest.ts` (name, fonts, optional assets, colour scheme) and `assets/`. Switching sets
   `data-theme` on `<html>`, saves the choice in `localStorage`, and loads the theme CSS lazily. Frames are 9-slice
   `border-image`s whose source comes from a token, so a theme can use CSS gradients or images. A `plain` theme
   (system font, high contrast) is always there and is the accessibility fallback. *Why:* adding StarCraft means adding
   a folder, with no component changes.

6. **The wc2bne theme is built from original CSS and SVG that evoke the look; no Blizzard artwork, logos or fonts.**
   From the owner's reference screenshots: dark blue marble panels (CSS gradients plus an SVG turbulence filter), gold
   bevelled borders, blue bevelled buttons with gold rims, black inset boxes for inputs, chat and the user list,
   bright yellow titles, white text, a green "Joining channel:" line and yellow user names. The gateway screen is
   parchment with dark red rows. Titles use the system sans-serif (bold), as the screenshots do; no font files are
   bundled. The header shows the server's name in text, never a game logo. *Why:* the repo rules forbid game files,
   and the old images and fonts have no clear license. Operators may supply their own images through `servers.json`
   (`theme.background`, `theme.banner`), loaded at runtime and never committed.

7. **Mobile first, Android in mind.**
   - Desktop gets three panes like the wc2 chat screen: channel and info, chat, users.
   - Phones get a full-height chat with the user list and channel switcher in drawers, `100dvh`, safe-area insets,
     `visualViewport` handling for the soft keyboard, and tap targets of at least 44 px.
   - No hover-only controls.
   - Hash routing, or a single screen with no router, since Capacitor serves from `capacitor://` or `https://localhost`.
   - Reconnect on `visibilitychange` or online, with backoff, because Android kills WebSockets in the background.
   - Saved servers live in `localStorage` behind a small `storage.ts` seam, so Capacitor Preferences can replace it.
   - Passwords aren't saved by default. A "Save password in this browser" checkbox on the login screen (off by default)
     keeps it in `localStorage` for that gateway and name only; it never leaves the browser except to log in. Unticking
     it, or a failed login, deletes it.
   - Later, a PWA manifest and a service worker for the app shell (never for traffic).
   - **Android (decided 2026-12-01): Capacitor**, with `webDir: dist`, so the phone app is the same web build. It is the
     most direct way to reuse plain web code (Cordova is older; Tauri mobile is less mature). Inside Capacitor the page
     origin is `https://chat.openbnet.app` (its `server.hostname`; the default `https://localhost` is shared by every Capacitor app), so same-origin gateways need absolute URLs there; `servers.json` handles it. Later,
     a native TCP plugin (a `Transport` that talks to PvPGN directly) could drop the bridge on Android.

8. **Rendering is safe by construction.** Chat text only goes in through `textContent` (the `h()` helper), never HTML. A
   test sends `<img onerror>` and `%3Cscript%3E` and checks that both show as text. The log keeps a fixed number of
   lines (say 1000) and scrolls itself only when the reader is already at the bottom.

9. **Gateway, login, chat; and log out to play.**
    - **The login flow is decision 13.** Gateways come from `servers.json` next to `index.html` (the operator's) plus
      gateways the user adds. Each has a kind, a WebSocket URL, its games and their default channels. The game picked
      on the gateway screen sets the default channel (or the last one used).
    - **The chat client never offers to join or host a game.** A **"Log out to play"** action logs out cleanly, turns
      off auto-reconnect and says "Start your game and log in with <name>". A "log in to chat again" button stays
      there for after.
    - **Reconnecting must never kick the player's game.** On openbnet a reconnect would disconnect the game (newest
      login wins), so:
      - (a) Never reconnect after a clean logout or a server close, only after network failures. Reconnect at most
        3 times, then ask.
      - (b) Proposed openbnet-server change (owner's call, a separate server task): before closing a displaced `/ws`
        session, send `{"type":"problem","code":"logged_in_elsewhere"}` (and its equivalent for bot/telnet). The
        client then says "You logged in elsewhere (your game?)" and doesn't reconnect.
    - On PvPGN, "already logged in" when *chat* logs in means the game is probably running. The client says so and
      doesn't retry.

10. **Hosting (decided 2026-12-01): same origin as openbnet-server by default, remote gateways configurable.** The
    built-in "Local" gateway is `{"kind": "openbnet", "url": "/ws"}`, resolved against the page, so the app served
    behind the same proxy as openbnet-server needs no CORS and `/api/*` (channels, sign-up, password change) just
    works. Remote openbnet gateways work for chat over `/ws`; their HTTP features need CORS on that server (a separate
    openbnet-server task, listed as S2) and are hidden when unreachable. PvPGN gateways such as war2.ru go through a
    bridge URL. In development, Vite proxies `/ws` and `/api` to a local openbnet-server.

11. **PvPGN is in v1, so a bridge must be hosted.** Every PvPGN entry needs a bridge URL. One bridge makes every web
    user reach the PvPGN server **from the bridge's IP**, so PvPGN's per-address limits, flood rules and bans hit
    everyone at once. The PvPGN operator should run (or approve) the bridge, ideally on their own host, where it can
    also stay on a private network for the plain-text password. List only servers whose operator agreed. The server
    select shows each entry's state (reachable, needs bot access).

12. **Tests never touch a live server.** The levels are:
   - (a) Unit tests of the parsers against fixture lines taken from `openbnet-server/src/text.rs` and PvPGN's
     `handle_bot.cpp`.
   - (b) Adapter tests against fake servers: a fake `/ws` JSON server, and a fake bot TCP server behind the test relay.
   - (c) Opt-in integration tests against a locally built openbnet-server with a throwaway `--data` directory
     (following openbnet-server's AGENTS rules), covering both `/ws` and bot-through-relay, and against a local PvPGN
     (`.vendor/pvpgn-docker`) on an isolated network with `botlogin` set.
   - (d) Playwright end to end, at desktop and phone sizes, against the fakes.

13. **The screen flow follows the owner's wc2bne screenshots (decided 2026-12-01).**
    - **Gateway select:** parchment screen. Left: "Select game" list (Warcraft II BNE, StarCraft…, from the chosen
      gateway's games). Right: the gateway list (red rows; the chosen one is outlined in yellow), a small gateway
      note, **Connect** and **Settings** (add/edit gateways; replaces "Previous Menu").
    - **Connecting to Battle.net…:** a modal panel with a status line ("Connecting", "Checking the gateway") and
      **Cancel**. It opens the transport and waits until the server can take a login.
    - **Terms of Use:** the gateway's `terms` text from `servers.json` (or a built-in default) in a black scrolling
      box, **Agree**/**Disagree**. Agreement is remembered per gateway and asked again when the text changes.
    - **Battle.net Login:** Name, Password, the opt-in "Save password in this browser", **New Account**, **Change
      Password**, a Profile panel (Ladder Games / Normal Games; "No information available" until the server offers
      profiles over the web API), **Ok**/**Cancel**. Ok logs in on the real server.
    - **New Account:** Name, Password, Repeat Password, a notice box, **Ok** (disabled until the passwords match) and
      **Cancel**. openbnet: `POST /api/accounts`, then log in. PvPGN has no way to create an account over the bot
      protocol, so New Account there says to create it in the game. **Change Password** works the same way
      (`POST /api/password`, openbnet only).
    - **Chat room:** left buttons **Channel** (channel list), **Create**/**Join** (join by name; on Battle.net both
      are `/join`), **Ladder** (opens the server's ladder page if it has one, else hidden), **Quit** (log out, back to
      the gateway screen) and **Log out to play**. Middle: black chat log and the input. Right: the channel name and
      count, the user list (product badge + yellow name), **Send** and **Whisper** (whisper to the selected user).
    - **Phones:** the same screens stacked in one column. In chat, the left buttons and the user list become drawers
      opened from a top bar, the log fills the screen, and the input sits at the bottom above the keyboard.

## Task List

Details, acceptance criteria and verification are in [todo.md](todo.md). Protocol work comes first.

- **Phase 0, Scaffold:** T1 (plain TypeScript + Vite)
- **Phase 1, Connection and protocol (highest risk):** T2 openbnet `/ws` transport · T3 bot-line parser · T4 bridge
  (`bridge/`) and PvPGN bot transport · T5 integration against local openbnet-server · T5b integration against local
  PvPGN → **Checkpoint 1**
- **Phase 2, Chat slices:** T6 the screen flow (gateway → connecting → terms → login → chat room) · T6b New Account and
  Change Password on the real server · T7 talk and the log · T8 user list · T9 whispers and commands · T10 channels ·
  T11 connection lifecycle (never kicks the game) · T11b log out to play · T11c opt-in saved password → **Checkpoint 2**
- **Phase 3, Themes and layout:** T12 theme system and `plain` · T13 responsive and mobile layout · T14 wc2bne theme ·
  T15 accessibility pass → **Checkpoint 3**
- **Phase 4, Ship:** T16 gateways and settings (local default, remote openbnet, war2.ru-style PvPGN) · T18 PWA · T19
  deploy and bridge docs · T20 Capacitor Android → **Checkpoint 4**
- **Server-side, separate and the owner's call:** S1 openbnet tells a displaced chat session `logged_in_elsewhere`;
  S2 CORS on `/api/*` for web clients served from another origin (both live in openbnet-server, under its own rules)

T3 can be done alongside T2. T12 alongside T7 to T10, once T6 is done.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Public PvPGN servers don't grant `botlogin`, and openbnet has `[bots]` off, so Transport B can't log in | High | openbnet `/ws` is the main path. Show "no bot access" clearly. Ask the owner which PvPGN servers matter, and ask their operators. Document the server-side switches |
| The bridge needs hosting and TLS, and if it dies the client is dead (this happened before) | High | Our own small bridge in `bridge/` (decision 3), `docs/BRIDGE.md`, a systemd unit, and a health check. openbnet users don't need it |
| On openbnet, a chat reconnect kicks the player's running game (newest login wins) | High | Decision 9: no reconnect after a server close, a reconnect cap, "Log out to play", and the proposed S1 server change |
| All bridge users share one IP at the PvPGN server, so one flooder gets everyone banned | High | The operator runs or approves the bridge (decision 11), and the client keeps its own flood limits |
| Passwords between the bridge and PvPGN travel as plain TCP | Med | Put the bridge on the same host or network as the server. Warn in the UI and docs |
| No CORS on openbnet's HTTP API, so `/api/channels` and sign-up fail when the app is hosted elsewhere | Med | Serve the app from the same origin behind the same proxy (recommended), or add CORS to openbnet-server as a separate server task (owner's call). The channel list can fall back to the `/channels` command |
| The wc2bne look without Blizzard art falls short | Med | Owner reference screenshots, original CSS and SVG art, and operator-supplied asset override |
| Android background kills sockets; the mobile keyboard covers the input | Med | Reconnect with backoff on resume, rejoin the last channel, `visualViewport` handling, and Playwright mobile tests |
| Text encoding: PvPGN sends bytes, often Latin-1 or CP-1252 | Low | Decode as UTF-8 with a Windows-1252 fallback per line, tested with fixtures |
| openbnet `/ws` may change | Low | It's in the same repo. Keep a contract test in T5 against the real server |

## Owner's answers (2026-12-01)

1. **Servers:** both openbnet and public PvPGN servers (e.g. war2.ru). `servers.json` ships "Local" (same-origin
   openbnet) and an example war2.ru entry that is off until an operator fills in a bridge URL.
2. **Bridge:** Forge's call → our own small TypeScript bridge (decision 3).
3. **Hosting:** both; same origin as openbnet-server by default (decision 10).
4. **Stack:** Forge's call; the owner likes plain TypeScript → plain TypeScript + Vite (decision 4).
5. **Look:** follow the previous chat apps and the owner's WC2 BNE screenshots (decisions 6 and 13). No Blizzard art,
   logos or fonts in the repo; operator-supplied images are allowed through config.
6. **v1:** yes to sign-up and the rest. Save the password only in the browser, and only when the player opts in.
   Sign-in and New Account go through the real server, typed in as in the WC2 client unless saved.
7. **Android:** whatever is best, reusing the web code in a wrapper → Capacitor (decision 7).

Still open (not blocking): which PvPGN operators will allow bot logins and run or approve a bridge (1); whether
openbnet-server may send `logged_in_elsewhere` (S1) and add CORS for remote web clients (S2).

## Superseded questions (kept for the record)

1. **Answered: PvPGN servers are in v1.** Still open: *which* ones go in the built-in list, do their operators allow
   bot logins (`botlogin`), and will they run or approve a bridge (decision 11)?
1b. **"Enter game":** is this plan's reading right? It reads it as: pick the game (W2BN, StarCraft…) after the server,
   which sets the default channel and theme; to actually play a match, log out of chat and start the real game.
1c. **Server change S1:** may openbnet-server tell a displaced chat session `logged_in_elsewhere`, so the web client
   can say why and never reconnect over the game?
2. **Bridge hosting:** is upstream websockify (Python, behind your proxy) fine, or do you want a small Node bridge in
   this package with Origin checks and limits?
3. **Hosting the app:** same origin as openbnet-server's proxy (simplest, so `/api/*` works), or a separate static
   host? If separate, should openbnet-server get CORS (a change to the server project)?
4. **Stack:** is Vue 3 + Vite + TS fine (familiar from both earlier attempts), or would you rather have something
   lighter such as Svelte or plain TS?
5. **wc2bne look:** can you share reference screenshots of the wc2bne chat room? Do you agree to no Blizzard art or
   fonts in the repo, with optional operator-supplied images?
6. **Features in v1:** sign-up through `/api/accounts`? Remember the password? Channel list? Show games (`/api/games`)?
   Several servers at once?
7. Should the Android wrapper eventually use a native TCP plugin (no bridge for PvPGN), or always go through
   WebSockets?
