# dan-land

Personal hub / mega-dashboard for my Unraid homelab. Next.js app, read-only, LAN/Tailscale-only (the dashboard has no login — never expose it publicly), deployed as a Docker container on the Unraid box itself.

## Run it on Unraid

1. **Install the template** — in the Unraid terminal:

   ```sh
   wget -O /boot/config/plugins/dockerMan/templates-user/my-dan-land.xml \
     https://raw.githubusercontent.com/dan-kirberger/dan-land/main/unraid/dan-land.xml
   ```

   Then open **Docker → Add Container → Template: `dan-land`**.

2. **Set an admin password** — this protects the Settings page. Click **Apply**.

3. **First start only (Tailscale)** — the template enables Unraid 7's **Use Tailscale** with **Serve** (`https://dan-land.<tailnet>.ts.net`). Open the container log and follow the login URL to add the `dan-land` device to your tailnet, then enable **Disable key expiry** in the Tailscale admin console.

4. **Open it** — visit `https://dan-land.<tailnet>.ts.net` (the container's WebUI link) or `http://<unraid-lan-ip>:8795` on the LAN.

5. **Add your services** — open **Settings**, sign in, and enter the URL and API key for any of Unraid (host stats via its built-in GraphQL API), Tautulli, SABnzbd, Radarr, Sonarr, and Seerr. Workhorse (GPU status), Studio (3D printer status), and House Watcher only need a URL. Optionally add separate **Internal (LAN)** and **External (Tailscale)** browser links per service and flip between them using the **LAN / Tailscale** toggle on the dashboard. **Test** tells you what's wrong before you save. Changes apply immediately.

> **Already running an older version?** Existing URL / API key variables keep working and take priority. To use Settings, add an `ADMIN_PASSWORD` variable to the container. To move a service over, clear both of its variables and enter it in Settings.

> Full deployment details (updates, Docker networks, Compose alternative) live in [plan/02-deployment.md](plan/02-deployment.md).

## Dev

```bash
cp .env.example .env.local   # set ADMIN_PASSWORD, then add services at /settings
npm install
npm run dev
```

Endpoints: `GET /api/health` (is dan-land up: build version and which integrations are configured), `GET /api/status` (live check of each configured service), `GET /api/v1/dashboard` (the dashboard feed as JSON, for the TV app), and `GET /api/v1/weather` (full NWS current, hourly, 7-day, and alert forecast).

### Secret scanning (gitleaks)

This repo uses a tracked Git pre-commit hook (`.githooks/pre-commit`) to block accidental secret commits on Windows, macOS, and Linux, plus a CI check (`.github/workflows/gitleaks.yml`).

- Install `gitleaks`: `winget install Gitleaks.Gitleaks` (Windows), `brew install gitleaks` (macOS), or from [gitleaks releases](https://github.com/gitleaks/gitleaks/releases) (Linux).
- Enable hooks once per clone: `git config core.hooksPath .githooks` (also runs automatically on `npm install`).
- Emergency bypass: `SKIP_GITLEAKS=1 git commit ...`.

## Android TV app

A sideloaded app for the Nvidia Shield lives in [android-tv/](android-tv/README.md).

## Docs

- [plan/00-overview.md](plan/00-overview.md) — vision, architecture, roadmap
- [plan/01-plex-auth.md](plan/01-plex-auth.md) — Plex PIN auth design (parked, not being built)
- [plan/02-deployment.md](plan/02-deployment.md) — Docker / Actions / Unraid
- [plan/03-dashboard-ideas.md](plan/03-dashboard-ideas.md) — integration wishlist
- [plan/04-todo.md](plan/04-todo.md) — GitHub issue map
- [plan/05-arr-management.md](plan/05-arr-management.md) — safe *arr config management
- [plan/06-frigate.md](plan/06-frigate.md) — Frigate camera monitoring rework
- [plan/07-android-tv.md](plan/07-android-tv.md) — Android TV app
