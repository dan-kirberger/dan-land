# dan-land — Overview & Roadmap

## Vision

A personal hub for the Unraid homelab: one place to see what's happening across the box, with links out to the "real" tools for making changes. Think "mega dashboard" — not just links (Heimdall/Homepage already do that) but live read-only data: what's playing on Plex, download queue status, disk/array health, container states, etc.

## Security model (decided 2026-07-02)

**No login for the dashboard.** The app is read-only and reachable only on the LAN / Dan's tailnet — the network is the auth boundary. Hard constraint that follows: **never expose this app to the public internet** (no port-forward, no public reverse-proxy vhost) — it holds service API keys server-side and shows household activity. If remote-without-Tailscale access or write actions are ever wanted, revisit auth first: [01-plex-auth.md](01-plex-auth.md) has a fully designed (parked) Plex PIN flow.

**Settings (added 2026-12-21).** `/settings` edits dan-land's own config, so it needs `ADMIN_PASSWORD`. Saved API keys sit in plaintext in `/data/config/settings.json`, readable only by the app's user, like Radarr's own `config.xml`. Encrypting them would mean storing the decryption key beside them. Anyone who can read appdata (or its backups) can read the keys. Replacing the password with Google sign-in is [#16](https://github.com/dan-kirberger/dan-land/issues/16).

## Shape of the system

```
Browser, TV app (LAN/Tailscale only) ──> dan-land (Next.js container on Unraid)
                                    │  server-side only
                                    ├──> Tautulli   (Plex activity/library data — see note below)
                                    ├──> SABnzbd, Radarr, Sonarr, Seerr
                                    ├──> Workhorse (GPU status), Studio (3D printer status), House Watcher, T3 Code
                                    ├──> National Weather Service (api.weather.gov — current, hourly, 7-day, alerts)
                                    └──> Unraid host APIs     (system stats, docker)
```

**Plex itself is not a direct integration.** Plex Media Server isn't reachable over Tailscale — client access goes through plex.tv's relay/handoff to the local server, which a homelab-LAN app can't ride along on. Tautulli (which talks to the local Plex server directly) stands in for Plex activity/library data instead.

Key rule: the browser only ever talks to dan-land. All service credentials and LAN URLs live server-side (saved settings or env vars). Integrations are server components / route handlers that proxy or aggregate.

## Milestones

### M0 — Skeleton (current)
- [x] Next.js app scaffolded (App Router, TS, Tailwind v4, `src/` dir)
- [x] Standalone output for Docker
- [x] Dockerfile + docker-compose example
- [x] GitHub Actions: CI (lint/build) + image publish to GHCR
- [ ] First deploy to Unraid, reachable on LAN

### M1 — App shell
- [x] Shell layout: header, dashboard landing page, mobile-first, dark-only
- ~~Plex auth~~ — cut 2026-07-02; design parked in [01-plex-auth.md](01-plex-auth.md)

### M2 — First integrations (in progress, current focus)
- [x] Integration module pattern under `src/lib/integrations/` (`IntegrationResult`: disabled / unreachable / ok)
- ~~Plex direct integration~~ — cut 2026-07-02, not tailnet-reachable (see note above); Tautulli replaces it
- [x] Client/fetcher layer for SABnzbd, Seerr, Tautulli, Radarr, Sonarr
- [x] Card components for all five
- [x] Dashboard grid wired up to the five cards
- [x] `.env.example` updated for the five services
- [x] Settings page with connection tests; saved config instead of ten env vars
- [ ] Verified against live data in a local Docker run
- See [plan/04-todo.md](04-todo.md) for the concrete task list (tracked as GitHub issues).

### Homelab management (beside the app, not in it)
- [ ] Private `homelab-state` repo for config records (Dan creating it, 2026-12-20). Secrets never in git, see [05-arr-management.md](05-arr-management.md)
- [ ] Snapshot/management tooling on Unraid (mechanism TBD)
- [ ] Evaluate Recyclarr; first goal: block Dolby Vision without HDR fallback (Profile 5)
- [ ] Frigate config rework, see [06-frigate.md](06-frigate.md)

### M3 — Mega dashboard
- [x] Unraid host status card via Unraid's native GraphQL API (hostname, CPU/RAM, GPU info/temps, array/cache usage, parity check, per-disk view in Large tile)
- [x] Internal (LAN) vs external (Tailscale) browser links per service with a per-device LAN / Tailscale toggle on the dashboard
- [x] Compact Workhorse (GPU) and Studio (3D printer) status panels (Studio owns the MQTT connection to the printer; Workhorse exposes read-only `/health`)
- [x] House Watcher link card, showing whether its devices are demo or live. Real device data waits on Home Assistant ([#11](https://github.com/dan-kirberger/dan-land/issues/11))
- [x] T3 Code quick-launch card with live reachability and LAN / Tailscale link support ([#23](https://github.com/dan-kirberger/dan-land/issues/23))
- [x] Weather forecast via the National Weather Service (`api.weather.gov`): compact dashboard tile, dedicated `/weather` page (current, 24h hourly, 7-day + NWS alerts), and Android TV multi-screen Weather view
- [x] Configurable card layout (edit mode, drag/arrow reorder, Small/Large tile sizes, saved per device in localStorage)
- [ ] Android TV app for the Shield ([#12](https://github.com/dan-kirberger/dan-land/issues/12)): first sketch in `android-tv/`, not yet tried on a real one. See [07-android-tv.md](07-android-tv.md)
- [ ] More integrations
- [x] Health/status strip (which services are up)
- [ ] Mobile-friendly (this will get used from the couch)

## Docs in this folder

| File | Topic |
|---|---|
| [01-plex-auth.md](01-plex-auth.md) | **Parked** — Plex PIN auth design, kept for if auth is ever needed |
| [02-deployment.md](02-deployment.md) | Docker image, GitHub Actions, Unraid deploy/update flow |
| [03-dashboard-ideas.md](03-dashboard-ideas.md) | Integration wishlist and ideas parking lot |
| [04-todo.md](04-todo.md) | Map of open GitHub issues (status lives on the issues) |
| [05-arr-management.md](05-arr-management.md) | Managing *arr config safely: private `homelab-state` repo, change protocol, Recyclarr, Dolby Vision P5 avoidance |
| [06-frigate.md](06-frigate.md) | Getting Frigate camera monitoring working again; overlap with house-watcher |
| [07-android-tv.md](07-android-tv.md) | Android TV app: decisions and next steps |

Update the checkboxes above as work lands; add new numbered docs for new topics.
