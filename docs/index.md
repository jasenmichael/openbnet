# openbnet documentation

Play Warcraft II: Battle.net Edition online: a Linux launcher and its window, a Battle.net-compatible server, and a web
chat client. Each package keeps its detailed docs in `src/<package>/docs/`; these pages say where to start.

## For users

- [Install](install.md): which package you need, and how to get it running
- [Usage](usage.md): the common jobs, with links to each package's own guide

## For contributors

- [Development](development.md): set up, the workflow from idea to release, conventions
- [docs/agents/](agents/): conventions the agent skills read (issue tracker, triage labels, domain docs)

## Package docs

| Package | Docs |
|---|---|
| wc2bne-linux | [README](../src/wc2bne-linux/README.md), [SPEC](../src/wc2bne-linux/docs/SPEC.md), [TESTING](../src/wc2bne-linux/docs/TESTING.md), [REVERSE_ENGINEERING](../src/wc2bne-linux/docs/REVERSE_ENGINEERING.md), [ROADMAP](../src/wc2bne-linux/docs/ROADMAP.md) |
| wc2bne-gui | [README](../src/wc2bne-gui/README.md) |
| openbnet-server | [README](../src/openbnet-server/README.md), [API](../src/openbnet-server/docs/API.md), [CONFIGURATION](../src/openbnet-server/docs/CONFIGURATION.md), [DEPLOYMENT](../src/openbnet-server/docs/DEPLOYMENT.md), [VPS](../src/openbnet-server/docs/VPS.md), [TESTING](../src/openbnet-server/docs/TESTING.md), [ROADMAP](../src/openbnet-server/docs/ROADMAP.md) |
| openbnet-chat | [README](../src/openbnet-chat/README.md), [DEPLOYMENT](../src/openbnet-chat/docs/DEPLOYMENT.md), [BRIDGE](../src/openbnet-chat/docs/BRIDGE.md), [THEMES](../src/openbnet-chat/docs/THEMES.md), [ANDROID](../src/openbnet-chat/docs/ANDROID.md), [TESTING](../src/openbnet-chat/docs/TESTING.md) |

## Reference

- [SPEC.md](../SPEC.md): what the product does today
- [CHANGELOG.md](../CHANGELOG.md): what changed, by version
- [ROADMAP.md](../ROADMAP.md): what is next
- [Decisions](../.agents/docs/adrs/): architecture decision records for every package
