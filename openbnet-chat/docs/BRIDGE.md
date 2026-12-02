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

**Passwords cross the bridge → server hop unencrypted** (the bot protocol has no encryption). Run the bridge on the
same machine or private network as the server, and put TLS (`wss://`) in front of it.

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
| `origins` | (required) | Page origins allowed to connect, such as `https://chat.example.org`. The Android app is `https://localhost`. `"*"` allows any |
| `targets` | (required) | Name → `host:port`. Nothing else is reachable |
| `maxPerAddress` | 4 | Open connections per client address |
| `maxTotal` | 500 | |
| `idleSeconds` | 900 | |
| `clientBytesPerSecond` | 512 | Averaged over 10 s; above it the connection is closed |
| `behindProxy` | false | Believe `X-Forwarded-For` from a proxy on this machine |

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
