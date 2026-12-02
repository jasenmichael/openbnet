# openbnet

Projects for playing Warcraft II: Battle.net Edition online. One repository, four packages, each with its own README.

| Package | What it is |
|---|---|
| [wc2bne-linux](src/wc2bne-linux/README.md) | Play the original game on Linux, on PvPGN servers or Battle.net |
| [wc2bne-gui](src/wc2bne-gui/README.md) | A desktop window for wc2bne-linux |
| [openbnet-server](src/openbnet-server/README.md) | A Battle.net-compatible server, based on PvPGN |
| [openbnet-chat](src/openbnet-chat/README.md) | A web chat client for openbnet-server and PvPGN, for browsers and phones |

- **Use it:** [docs/install.md](docs/install.md) and [docs/usage.md](docs/usage.md) say which package to start with.
- **Work on it:** [docs/development.md](docs/development.md), and [AGENTS.md](AGENTS.md) for coding agents.
- **What it does / where it is going / what changed:** [SPEC.md](SPEC.md), [ROADMAP.md](ROADMAP.md),
  [CHANGELOG.md](CHANGELOG.md).

`.vendor/` is git-ignored and holds third-party files.

## License

GPL-3.0-or-later; see [LICENSE](LICENSE). Unofficial, and not connected with Blizzard Entertainment. This repository
contains no game files.
