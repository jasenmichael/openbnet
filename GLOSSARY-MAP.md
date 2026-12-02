# Glossary Map

## Contexts

- [wc2bne-linux](./src/wc2bne-linux/GLOSSARY.md): installs and runs the original game on Linux
- wc2bne-gui: a desktop window for wc2bne-linux; uses the wc2bne-linux glossary
- [openbnet-server](./src/openbnet-server/GLOSSARY.md): a Battle.net-compatible server
- [openbnet-chat](./src/openbnet-chat/GLOSSARY.md): a web chat client; shares account, channel and chat-client terms with openbnet-server

## Relationships

- **wc2bne-linux → openbnet-server**: the game reaches an openbnet server as one of its gateways
- **openbnet-chat → openbnet-server**: a chat client over `/ws` and the HTTP API, normally served from the same origin
- **openbnet-chat → PvPGN**: a chat client over the bot protocol, through its bridge
