# Install openbnet

There is no packaged release yet: everything runs from a source checkout.

```sh
git clone https://github.com/jasenmichael/openbnet.git
cd openbnet
```

## Pick what you need

| You want to | Install | Guide |
|---|---|---|
| Play Warcraft II on Linux | `src/wc2bne-linux` (Wine with 32-bit support, bubblewrap; `./wc2bne doctor` checks) | [README](../src/wc2bne-linux/README.md#install-from-source) |
| …from a window instead of a terminal | also `src/wc2bne-gui` (Python 3, GTK 3) | [README](../src/wc2bne-gui/README.md) |
| Run a server | `src/openbnet-server` (Rust, or Docker) | [README](../src/openbnet-server/README.md#run-it), [DEPLOYMENT](../src/openbnet-server/docs/DEPLOYMENT.md), [VPS](../src/openbnet-server/docs/VPS.md) |
| Chat from a browser or phone | `src/openbnet-chat` (Node 22.18+), served next to the server | [DEPLOYMENT](../src/openbnet-chat/docs/DEPLOYMENT.md) |

The quickest paths:

```sh
# Play
cd src/wc2bne-linux && ./wc2bne doctor && ./wc2bne install && ./wc2bne play

# Serve
cd src/openbnet-server && cargo build --release && ../../build/openbnet-server/release/openbnet serve

# Chat client (static files in build/openbnet-chat/)
cd src/openbnet-chat && npm ci && npm run build
```

## Verify

- `./wc2bne status` lists the installed editions.
- `openbnet health` exits 0 while the server runs.
- The chat client's gateway screen lists "Local" when served from the server's address.

## Uninstall

`./wc2bne uninstall` removes an edition and keeps maps and settings. For the rest, remove the checkout and, if you
moved it, the data folder (`./wc2bne status` shows where it is).
