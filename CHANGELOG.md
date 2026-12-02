# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- openbnet-chat: a web chat client for openbnet-server and PvPGN, styled after Warcraft II: Battle.net Edition, for
  browsers and phones, with a WebSocket-to-TCP bridge for PvPGN's bot protocol.
- Workspace layout: one task contract (`mise run ci`), CI on every pull request, a release workflow, `VERSION`,
  and agent instructions, specs, plans and decisions under `.agents/docs/`.

### Changed

- **Breaking:** the packages moved to `src/<package>/` (`src/wc2bne-linux/`, `src/wc2bne-gui/`,
  `src/openbnet-server/`, `src/openbnet-chat/`). Existing checkouts must move their git-ignored `data/` folders along.
- Build output goes to `build/<package>/`: openbnet-server's binary is `build/openbnet-server/release/openbnet`
  and openbnet-chat's site is `build/openbnet-chat/`.
- wc2bne-linux's decisions and openbnet-server's ADRs are now numbered ADRs in `.agents/docs/adrs/`.
