# The bridge (PvPGN)

Browsers can't open TCP connections, and PvPGN's chat for programs (the bot protocol) is TCP on port 6112. The bridge,
`bridge/bridge.ts`, relays a WebSocket to one allowed server:

```
wss://bridge.example.org/bridge/war2ru  →  the address named "war2ru" in the bridge's config
```

openbnet gateways don't need it: they have `/ws`.

## What the PvPGN server must allow

The account needs bot access. PvPGN: `"BNET\\auth\\botlogin"="true"` in the account (or in
`bnetd_default_user.plain` for everyone). openbnet-server: `[bots] enabled = true` and `accounts = ["*"]` or a list.
Without it the app says "This account can't use web chat on this server". Ask the server's operator; run a bridge
for someone else's server only with their agreement.

**Passwords cross the bridge → PvPGN hop as plain TCP.** The bot protocol has no encryption: name, password and chat
are readable by anyone on the network between the bridge and the server. Run the bridge on the same machine or private
network as the server, and put TLS (`wss://`) in front of it, so the browser → bridge hop is encrypted too. The app
refuses to save passwords for `ws://` gateways that aren't on the player's own machine, and the gateway editor warns
about them.

Every web user reaches the server from the bridge's address, so the server's per-address limits apply to all of them
together. That is another reason for the operator to run it.

## Run it

Node 22.18 or newer, and `npm ci --omit=dev` (it needs only `ws`).

```sh
cp bridge/bridge.example.json bridge/bridge.json   # edit targets and origins
node bridge/bridge.ts bridge/bridge.json
```

| Setting | Default | |
|---|---|---|
| `listen` | `127.0.0.1:6190` | Keep it local; a proxy adds TLS |
| `path` | `/bridge/` | |
| `origins` | (required) | Page origins allowed to connect, such as `https://chat.example.org`. The Android app is `https://chat.openbnet.app` (its `server.hostname`). `"*"` allows any |
| `targets` | (required) | Name → `host:port`. Nothing else is reachable |
| `maxPerAddress` | 4 | Open connections per client address; IPv6 addresses count per /64 |
| `maxTotal` | 500 | |
| `idleSeconds` | 900 | At least 180. PvPGN (`nullmsg = 120`) and openbnet (`ping_interval_secs = 120`) send a keepalive every 120 s, so a quiet chat stays open |
| `clientBytesPerSecond` | 512 | Averaged over 10 s; above it the connection is closed |
| `maxBufferedBytes` | 65536 | Bytes waiting for a slow client before the server side is paused |
| `slowClientSeconds` | 30 | How long a client may stay paused before it is closed |
| `behindProxy` | false | Believe `X-Forwarded-For` from a proxy on this machine |

The config is checked at start: wrong types, an `idleSeconds` under 180 or a bad `path` stop it with a message.

### What the Origin check does and doesn't do

Browsers send the page's origin and scripts can't change it, so the check stops *other web pages* from using your
bridge. It does nothing against programs, which can send any `Origin`; the target list and the limits are what
protect the server from those. Two origins are weaker than they look, and the bridge warns about them at start:

- `"*"`: any web page.
- `https://localhost`: the default origin of **every** Capacitor app. openbnet-chat's Android app sets
  `server.hostname` to `chat.openbnet.app` (`capacitor.config.json`), so allow `https://chat.openbnet.app` instead.

### Close codes

The bridge tells the browser why it closed: 4000 the server closed the connection (final: the app doesn't reconnect),
4001 the server is unreachable or the connection to it broke (a reset or restart), 4002 idle, 4003 the client sent too fast, 4004 the client read too slowly. The app
retries after 4001–4004 and dropped connections, at most 3 times.

`GET /bridge/health` answers `{"ok":true,"open":N}`.

As a service: [deploy/openbnet-chat-bridge.service](../deploy/openbnet-chat-bridge.service). Behind Caddy:

```
bridge.example.org {
    reverse_proxy /bridge/* 127.0.0.1:6190
}
```

Then add the gateway to `servers.json`:

```json
{ "id": "war2ru", "name": "war2.ru", "kind": "pvpgn-bot", "url": "wss://bridge.example.org/bridge/war2ru",
  "games": [{ "product": "W2BN", "name": "Warcraft II BNE", "channel": "War2BNE" }] }
```

## Tested

The bridge's own tests (`test/bridge.test.ts`) check refused targets, origins and limits. The PvPGN integration test
runs the app's bot transport through it against PvPGN 1.99 in Docker (see [TESTING.md](TESTING.md)). It has not been
run against a public server.
