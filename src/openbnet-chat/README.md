# openbnet-chat

Chat on Battle.net-compatible servers from a browser or a phone: [openbnet-server](../openbnet-server/README.md) and
PvPGN servers. It looks and flows like the Warcraft II: Battle.net Edition client: pick a gateway, connect, agree to
the terms, log in (or make a new account), and chat. It can't join or host games: to play, log out of chat and start the
game with the same account.

![Chat room, desktop](docs/screenshots/desktop-5-chat.png)

## Use it

Served from the same address as openbnet-server, it works with no settings: the "Local" gateway is that server's `/ws`.
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). For PvPGN servers, someone has to run a bridge:
[docs/BRIDGE.md](docs/BRIDGE.md). Gateways are listed in `servers.json` next to `index.html`; players can add their own.

Passwords are typed in each time unless you tick "Save password in this browser". New accounts and password changes go
to the real server (openbnet only; on PvPGN, use the game).

## Develop

Node 22.18 or newer.

```sh
npm ci
npm test && npm run lint && npm run build
npm run e2e                      # Playwright, desktop and phone
npm run build && npm run fakes   # the app with fake servers on http://127.0.0.1:4173 (Jaina/secret)
npm run dev                      # Vite, proxying /ws and /api to openbnet-server on 127.0.0.1:6180
```

[AGENTS.md](AGENTS.md) has the layout and the rules; [docs/TESTING.md](docs/TESTING.md) what was tested for real.
Android: [docs/ANDROID.md](docs/ANDROID.md). Themes: [docs/THEMES.md](docs/THEMES.md).

## License

GPL-3.0-or-later; see [LICENSE](LICENSE). Unofficial, and not connected with Blizzard Entertainment. Contains no game
files, art or fonts.
