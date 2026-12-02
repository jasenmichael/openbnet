# Roadmap

Where openbnet is going. In-flight work has a change folder in `.agents/docs/changes/`. Shipped work moves to
[CHANGELOG.md](CHANGELOG.md). Package detail: [wc2bne-linux](src/wc2bne-linux/docs/ROADMAP.md),
[openbnet-server](src/openbnet-server/docs/ROADMAP.md).

## Now

- openbnet-chat v1: owner reviews, a PWA offline test, deploy docs on a clean host, an Android build
  ([0003](.agents/docs/changes/0003-openbnet-chat/plan.md))
- wc2bne-gui: try it on a real desktop

## Next

- openbnet-server: Warcraft III (with a loader): SRP logins, matchmaking, clans
- openbnet-server: tell a displaced chat session why it was closed (openbnet-chat's S1)
- wc2bne-linux: a `.deb` package

## Later

- openbnet-server: Diablo II closed realms with an external D2GS; before a public launch, an internet test with real
  games, a security review and packet fuzzing, metrics, account deletion and a data-retention rule
- wc2bne-linux: AppImage, then Flatpak
- openbnet-chat: StarCraft and other themes

## Not planned

- Relaying matches through openbnet-server, and server-side scripting (events should allow it later).
