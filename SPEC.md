# openbnet: specification

> The current desired state of the product: what it does, for whom, and the rules it must keep.
> Changes are specified in `.agents/docs/changes/<id>-<slug>/spec.md` and merged into this file (or into the package
> spec it links to) when they ship. If the code and the spec disagree, one of them is a bug.

## Purpose

Play Warcraft II: Battle.net Edition online, with the original, unmodified game: run it on Linux, host a
Battle.net-compatible server for it, and chat on that server (or a PvPGN one) from a browser or a phone.

## Users and their jobs

- **Players on Linux:** install the game, start it, and choose which servers (gateways) it uses, from a terminal or a window.
- **Server operators:** run a server that unmodified Blizzard games log in to, chat and play on, and administer it.
- **Players away from the game:** chat on a server from a browser or phone, then log out and play with the same account.

## Capabilities

Each package's spec is the authority for its behaviour.

### Run the game on Linux (wc2bne-linux)
Behaviour, data folder and command contract: [src/wc2bne-linux/docs/SPEC.md](src/wc2bne-linux/docs/SPEC.md).
Rules: unmodified game files, pinned installer checksum, always sandboxed (bubblewrap), one portable data folder.

### A window for the launcher (wc2bne-gui)
Everything the `wc2bne` command does for a player, in a GTK window that only runs `wc2bne` commands.
Spec: [.agents/docs/changes/archive/0002-wc2bne-gui/spec.md](.agents/docs/changes/archive/0002-wc2bne-gui/spec.md).

### A Battle.net-compatible server (openbnet-server)
Accounts, chat, games and ladders for Warcraft II and other classic games; bot, telnet, IRC and WebSocket chat; an
HTTP API. What works and what is protocol-tested only: [src/openbnet-server/README.md](src/openbnet-server/README.md),
the API: [src/openbnet-server/docs/API.md](src/openbnet-server/docs/API.md), settings:
[src/openbnet-server/docs/CONFIGURATION.md](src/openbnet-server/docs/CONFIGURATION.md).

### Web chat (openbnet-chat)
The Warcraft II: Battle.net Edition chat flow (gateway → terms → login or new account → chat room) in a browser, over
openbnet-server's `/ws` or a bridge to PvPGN's bot protocol. Spec: [.agents/docs/changes/0003-openbnet-chat/spec.md](.agents/docs/changes/0003-openbnet-chat/spec.md).

## Non-goals

- A native engine port, or patched or decompiled game code.
- Distributing game files, Blizzard art, logos, fonts or sounds; CD-key or no-CD tools.
- Joining or hosting games from the chat client.

## Constraints

- GPL-3.0-or-later. Unofficial, and not connected with Blizzard Entertainment.
- Tests never touch a live public server or the owner's real data folders.
- Linux first (Pop!_OS 24.04 is what is tested by hand).

## Interfaces

- `wc2bne` commands and `--porcelain` output: [src/wc2bne-linux/docs/SPEC.md](src/wc2bne-linux/docs/SPEC.md)
- openbnet-server: the game protocols, `openbnet` commands, [API.md](src/openbnet-server/docs/API.md), `openbnet.toml`
- openbnet-chat: `servers.json` (gateways), the bridge ([BRIDGE.md](src/openbnet-chat/docs/BRIDGE.md))

## Glossary

[GLOSSARY-MAP.md](GLOSSARY-MAP.md) points at each package's glossary.
