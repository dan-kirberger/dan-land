# Deployment — Docker, GitHub Actions, Unraid

## Pipeline

```
push to main ──> GitHub Actions ──> build image ──> push ghcr.io/dan-kirberger/dan-land:latest + :<date> + :sha
                                                        │
Unraid ── pulls new image (manual "force update" or auto-updater) ──> container restarts
```

## Docker image

- Multi-stage `Dockerfile` (repo root): deps → build → slim runner using Next's **standalone output** (`output: "standalone"` in `next.config.ts`). Final image is `node:24-alpine` + `.next/standalone` + static assets on port `3000`.
- Installs `bash`, `wget`, `ca-certificates`, and `su-exec` so Unraid 7's native **Use Tailscale** hook can initialize as root (writing state to `/data/.tailscale_state`) before `docker/start.sh` makes `/data/config` writable and drops the Next.js server process to the non-root `node` user.
- Includes a `HEALTHCHECK` against `GET /api/health`.
- `.dockerignore` keeps `node_modules`, `.next`, `.git`, plans etc. out of the build context.
- Unraid is x86-64 — the workflow builds `linux/amd64` only. Add `linux/arm64` to the workflow's `platforms:` if that ever changes; it roughly doubles build time.

## GitHub Actions

- `ci.yml` — every PR and push to main: install, lint, build. Fast feedback, no Docker.
- `docker-publish.yml` — push to main (and version tags `v*`): buildx → push to GHCR with tags `latest`, UTC date-time (`YYYY.MM.DD-HHMM`), `sha-<short>`, and the git tag when present. Passes `APP_VERSION` and `APP_COMMIT` build args so the UI and `/api/health` display the running build. Uses the built-in `GITHUB_TOKEN` (`packages: write`) — no PAT required.

### GHCR visibility

**Public** (`ghcr.io/dan-kirberger/dan-land:latest` is publicly pullable without credentials).

## Unraid setup

**Option A — Unraid 7 Docker template (recommended):**

1. Pull the template into Unraid's user templates directory:

   ```sh
   wget -O /boot/config/plugins/dockerMan/templates-user/my-dan-land.xml \
     https://raw.githubusercontent.com/dan-kirberger/dan-land/main/unraid/dan-land.xml
   ```

2. Open **Docker → Add Container → Template: `dan-land`**.
3. The template configures:
   - Image `ghcr.io/dan-kirberger/dan-land:latest`
   - **Use Tailscale** + **Serve** (`https://dan-land.<tailnet>.ts.net`, state persisted in `/mnt/user/appdata/dan-land/.tailscale_state`)
   - LAN fallback port `8795 → 3000`
   - `ADMIN_PASSWORD`, which turns on the Settings page for adding services
4. On first start, open the container log and authenticate the `dan-land` Tailscale device, then disable key expiry in the Tailscale admin panel.

**Option B — Compose Manager plugin:** paste/adapt `docker-compose.example.yml`.

### Updates

- Simplest: Unraid UI → container → **Force Update** (or **Check for Updates**) after CI pushes to `main`.
- Automatic: Watchtower or the **Auto Update Applications** plugin watching `:latest`.

## HTTPS / access

- Tailscale Serve provides HTTPS automatically at `https://dan-land.<tailnet>.ts.net` (requires MagicDNS + HTTPS certificates enabled for the tailnet).
- Plain HTTP fallback on LAN: `http://<unraid-lan-ip>:8795`.
- **Never expose this app to the public internet** — the dashboard has no login by design, and the app holds service API keys server-side.

## Reaching services: dev vs prod

Service base URLs are entered in Settings (or env vars), and the value differs by where the app runs — the code never knows the difference:

| | Where the app runs | Service URLs look like |
|---|---|---|
| **Dev** | Dev PC (`localhost`) | Tailscale or LAN address of Unraid: `http://<unraid-host>:7878` |
| **Prod** | Container on Unraid | Container names on a shared custom Docker network (`http://radarr:7878`) or the Unraid LAN IP (`http://192.168.x.x:7878`) |

## Settings and env vars

Services are normally added on the **Settings** page and saved to `/data/config/settings.json` (plaintext, owner-only permissions; treat appdata backups as containing secrets). Changes apply without a restart. If `<SERVICE>_URL` or `<SERVICE>_API_KEY` is set, env vars take over that service and its form is locked. Forgot the password? Change `ADMIN_PASSWORD` and restart; saved services are kept.

SABnzbd rejects hostnames it doesn't know: to use `http://sabnzbd:8080`, add `sabnzbd` to `host_whitelist` under Config → Special.

Everything in `.env.example`, injected via the Unraid template / compose `environment:` block. **Never bake env values into the image** — same image runs anywhere.
