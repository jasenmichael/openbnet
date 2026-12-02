# Deployment

`npm ci && npm run build` (in `src/openbnet-chat/`) makes `build/openbnet-chat/` at the repo root: static files with
relative paths. Serve them from anywhere, for example after copying them:
`sudo rsync -a --delete ../../build/openbnet-chat/ /srv/openbnet-chat/`.

## Recommended: the same address as openbnet-server

Then the "Local" gateway (`/ws`) needs no settings, and sign-up, password changes and the channel list (`/api/*`) work
without CORS. With Caddy, next to openbnet-server's proxy (its [DEPLOYMENT.md](../../openbnet-server/docs/DEPLOYMENT.md)):

```
chat.example.org {
    handle /ws {
        reverse_proxy 127.0.0.1:6180
    }
    handle /api/admin/* {
        respond 404
    }
    handle /api/* {
        reverse_proxy 127.0.0.1:6180
    }
    handle /bridge/* {
        reverse_proxy 127.0.0.1:6190     # only if you run a bridge for PvPGN
    }
    handle {
        root * /srv/openbnet-chat
        file_server
    }
    header {
        Content-Security-Policy "default-src 'self'; connect-src 'self' wss:; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'"
        X-Content-Type-Options nosniff
        Referrer-Policy no-referrer
    }
}
```

The `Content-Security-Policy` header matters: `frame-ancestors 'none'` (stops other sites framing the login screen)
only works as a header, not in the page's `<meta>` tag. `connect-src` lists `wss:` for remote gateways; add `ws:` only
if you list unencrypted ones, and add `https://other.example` if a remote openbnet's HTTP API should be reachable.
`index.html` carries a looser `<meta>` policy as a fallback for hosts that can't set headers.

Set `http.behind_proxy = true` in openbnet-server, so its limits see players' addresses.

nginx: the same routes; `/ws` and `/bridge/` need `proxy_http_version 1.1`, `Upgrade` and `Connection` headers.

## Gateways: servers.json

`build/openbnet-chat/servers.json` lists the gateways players see first. Edit it after building; it is read on every start.

| Field | |
|---|---|
| `id` | Stable; remembered per player (terms agreed, name, last channel) |
| `name` | Shown in the list and the banner |
| `kind` | `openbnet` or `pvpgn-bot` |
| `url` | `/ws` for the same address, `wss://host/ws` for another openbnet, `wss://host/bridge/<target>` for PvPGN |
| `games` | `[{ "product": "W2BN", "name": "Warcraft II BNE", "channel": "War2BNE" }]`; the first is preselected |
| `terms` | Text for the Terms of Use screen. Asked again when it changes |
| `ladder` | A web page for the Ladder button |
| `note` | A line under the list |
| `enabled` | `false` shows it greyed out, with its note |
| `theme` | `{ "background": "https://…", "banner": "https://…" }`: your own images. Never commit game art |

## Another openbnet, or the app on its own host

Chat works across addresses (`wss://other.example.org/ws`). The HTTP features (New Account, Change Password, the
channel list) need openbnet-server to allow the app's origin (CORS), which it doesn't yet (plan task S2); until then
those buttons say the server can't be reached, and the channel list falls back to recent channels.

## Not verified

These snippets follow openbnet-server's own deployment notes, but haven't been run on a real host from this project.
