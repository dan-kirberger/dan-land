# dan-land

Personal hub / mega-dashboard for my Unraid homelab. Next.js app, read-only, LAN/Tailscale-only (no login — never expose it publicly), deployed as a Docker container on the Unraid box itself.

## Run it on Unraid

1. **Install the template** — in the Unraid terminal:

   ```sh
   wget -O /boot/config/plugins/dockerMan/templates-user/my-dan-land.xml \
     https://raw.githubusercontent.com/dan-kirberger/dan-land/main/unraid/dan-land.xml
   ```

   Then open **Docker → Add Container → Template: `dan-land`**.

2. **Integrations (optional)** — leave all URL / API key fields blank to start with the dashboard shell, or fill in any combination of Tautulli, SABnzbd, Radarr, Sonarr, and Seerr. Click **Apply**.

3. **First start only (Tailscale)** — the template enables Unraid 7's **Use Tailscale** with **Serve** (`https://dan-land.<tailnet>.ts.net`). Open the container log and follow the login URL to add the `dan-land` device to your tailnet, then enable **Disable key expiry** in the Tailscale admin console.

4. **Open it** — visit `https://dan-land.<tailnet>.ts.net` (the container's WebUI link) or `http://<unraid-lan-ip>:8795` on the LAN.

> Full deployment details (updates, Docker networks, Compose alternative) live in [plan/02-deployment.md](plan/02-deployment.md).

## Dev

```bash
cp .env.example .env.local   # fill in any integrations you want to test (all optional)
npm install
npm run dev
```

Health check endpoint: `GET /api/health` (returns running build version and boolean configured flags for each integration).

### Secret scanning (gitleaks)

This repo uses a tracked Git pre-commit hook (`.githooks/pre-commit`) to block accidental secret commits on Windows, macOS, and Linux, plus a CI check (`.github/workflows/gitleaks.yml`).

- Install `gitleaks`: `winget install Gitleaks.Gitleaks` (Windows), `brew install gitleaks` (macOS), or from [gitleaks releases](https://github.com/gitleaks/gitleaks/releases) (Linux).
- Enable hooks once per clone: `git config core.hooksPath .githooks` (also runs automatically on `npm install`).
- Emergency bypass: `SKIP_GITLEAKS=1 git commit ...`.

## Docs

- [plan/00-overview.md](plan/00-overview.md) — vision, architecture, roadmap
- [plan/01-plex-auth.md](plan/01-plex-auth.md) — Plex PIN auth design (parked, not being built)
- [plan/02-deployment.md](plan/02-deployment.md) — Docker / Actions / Unraid
- [plan/03-dashboard-ideas.md](plan/03-dashboard-ideas.md) — integration wishlist
- [plan/04-todo.md](plan/04-todo.md) — GitHub issue map
- [plan/05-arr-management.md](plan/05-arr-management.md) — safe *arr config management
- [plan/06-frigate.md](plan/06-frigate.md) — Frigate camera monitoring rework
