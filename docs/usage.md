# Using openbnet

Task-oriented pointers. Each package's own docs are the full reference.

## Play online from Linux

`./wc2bne play` in `src/wc2bne-linux` (or PLAY in wc2bne-gui). Gateways: `./wc2bne gateway list|add|select|reset`; see
[wc2bne-linux's README](../src/wc2bne-linux/README.md#using-it).

## Host a server for your friends

Run `openbnet setup` once, then `openbnet serve`, and add the server's address as a gateway in the game. Accounts and
roles: `openbnet create-account NAME --role admin`. See [openbnet-server's README](../src/openbnet-server/README.md)
and [CONFIGURATION](../src/openbnet-server/docs/CONFIGURATION.md).

## Chat without the game

Serve `build/openbnet-chat/` from the server's address ([DEPLOYMENT](../src/openbnet-chat/docs/DEPLOYMENT.md)) and open
it in a browser: pick a gateway, agree to the terms, log in. For PvPGN servers, run the bridge
([BRIDGE](../src/openbnet-chat/docs/BRIDGE.md)).

## Troubleshooting

- The game: `./wc2bne doctor`, and [wc2bne-linux's TESTING](../src/wc2bne-linux/docs/TESTING.md) for what was tried.
- The server: `openbnet health`, the log, and [DEPLOYMENT](../src/openbnet-server/docs/DEPLOYMENT.md).
