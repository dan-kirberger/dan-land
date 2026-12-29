# Android TV app

A read-only dashboard for the Nvidia Shield, in [`android-tv/`](../android-tv/README.md). Tracked in [#12](https://github.com/dan-kirberger/dan-land/issues/12).

**Status (2026-12-25):** first sketch. It builds, and its tests run in a simulated TV. It hasn't been on a real Shield yet.

## Decisions

- **The server decides what to show, the app only draws it.** The app is sideloaded, so updating it is a chore, while the server updates itself. `GET /api/v1/dashboard` therefore sends generic rows of cards (title, subtitle, progress, artwork, tone) instead of Radarr or Unraid data. A new integration is a few lines in `src/lib/feed/build.ts` and appears on the TV without a new APK.
- **v1 only grows.** Fields can be added but not removed or renamed, and the app ignores what it doesn't know. The contract is `src/lib/feed/types.ts`. The server's tests write the fixture the app's tests read, so the two can't drift apart unnoticed.
- **Kotlin and Compose for TV**, not a WebView. Remote-control focus and scrolling come built in, and the web dashboard is made for a mouse or a finger.
- **Sideloaded, no Play Store.** Google's new developer verification still [allows installs over adb](https://developer.android.com/developer-verification/guides).
- **No login**, same as the web dashboard: the network is the boundary. The server address is typed in on the TV and never committed.
- **Branching out into subsequent screens.** Summary cards stay scannable on the dashboard row; cards with a known optional `destination` (starting with `"weather"` backed by `GET /api/v1/weather`) open a full TV-optimized detail screen when pressed, and Back returns to the dashboard. Older APKs ignore unknown destinations and keep showing the summary card.

## Next: controls

Dan's picks (2026-12-25), after trying the app on a Shield (text size, scrolling, launcher banner):

- [ ] **View and approve Seerr requests.** Pending requests already show on the TV, without artwork or a description. Approving needs a dan-land endpoint that calls Seerr, and a confirm step on the TV.
- [ ] **Smart home controls through House Watcher.** Its devices are demo data until Home Assistant is set up ([#11](https://github.com/dan-kirberger/dan-land/issues/11)).

**Decide first: who may change things?** Both would be dan-land's first write actions towards other services, and today it's read-only with no login. As it stands, anyone on the network could approve requests or switch devices. Options: accept that for a short list of low-risk actions, or pair each TV once (it shows a code, you approve it in Settings) and only accept actions from paired TVs. Pairing looks like the better fit: it's one-time, needs no typing on the TV, and covers both features.

The feed can carry this without a v2: an optional list of actions on a card, which older apps ignore.

## Other ideas

- [ ] Press a "Now playing" or "Recently added" card to open it in Plex on the Shield
- [ ] Screensaver mode, so the dashboard shows when the TV is idle (Android TV screensavers are a small extra class)
- [ ] Find dan-land on the network instead of typing its address
- [ ] Signed release APK built by CI, so any computer (or the Shield itself) can install updates. Needs a signing key in GitHub secrets
- [ ] Cameras, once Frigate is back ([06-frigate.md](06-frigate.md))
