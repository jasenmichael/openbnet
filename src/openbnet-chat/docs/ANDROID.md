# Android

Decided (decision 7 in [the spec](../../../.agents/docs/changes/0003-openbnet-chat/spec.md)): **Capacitor**, wrapping the same build (`build/openbnet-chat/`). No separate app code.

```sh
npm i -D @capacitor/cli @capacitor/core @capacitor/android
npm run build
npx cap add android          # makes android/ (git-ignored until the owner decides to keep it)
npx cap sync android
npx cap open android         # or: cd android && ./gradlew assembleDebug
```

`capacitor.config.json` sets `webDir: ../../build/openbnet-chat`, the app id `org.openbnet.chat`, and `server.hostname: chat.openbnet.app`,
so the app's origin is `https://chat.openbnet.app` instead of the `https://localhost` every Capacitor app shares.

## What differs inside the app

- The page's origin is `https://chat.openbnet.app` (served from inside the app), so the "Local" gateway (`/ws`) means
  nothing there. Ship a `servers.json` with absolute `wss://` URLs in the app build, and allow
  `https://chat.openbnet.app` in the bridge's `origins`. Any program can claim that origin; see BRIDGE.md.
- openbnet's HTTP API (New Account, Change Password, the channel list) needs CORS for `https://chat.openbnet.app` (S2).
- Android stops sockets in the background. The app already reconnects when it comes back (online and visibility
  events), at most 3 times, and never after a server-side close.
- The service worker isn't registered inside the app.
- `src/storage.ts` uses `localStorage`, which the WebView keeps. Swapping it for `@capacitor/preferences` is a
  one-file change if needed.
- Later, a native TCP plugin could talk to PvPGN directly (a new `Transport`), so the app wouldn't need a bridge.

## Tested

Not yet. This machine has no Android SDK, so no APK was built or run. The phone layout is tested in Playwright at
390×844 (portrait and landscape) with touch emulation.
