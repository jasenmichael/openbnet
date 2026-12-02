# Glossary

Shared terms (account, chat client, channel, product, bot) are in [openbnet-server's glossary](../openbnet-server/GLOSSARY.md).

- **Gateway**: one server entry on the first screen: a name, a kind, a WebSocket URL, its games. As in the game's
  gateway list. From `servers.json` (the operator's) or added by the player.
- **Kind**: how the app talks to a gateway: `openbnet` (JSON over `/ws`) or `pvpgn-bot` (the bot protocol through a bridge).
- **Bridge**: `bridge/bridge.ts`, which relays a WebSocket to one allowed `host:port`, so a browser can reach a PvPGN
  server's bot chat.
- **Transport**: the code for one kind; turns the wire into `ChatEvent`s.
- **Bot access**: permission for an account to log in with the bot protocol. PvPGN: `BNET\auth\botlogin`. openbnet:
  `[bots] enabled` and `accounts`.
- **Log out to play**: closing chat on purpose so the game can log in with the same account.
