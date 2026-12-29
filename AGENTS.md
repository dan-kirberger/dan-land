<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# dan-land

A personal hub / mega-dashboard for Dan's Unraid homelab: read-only live data from the services on the Unraid box, with links out to the "real" tools for changes.

## Stack & deployment shape

- **Next.js** (App Router, `src/` layout, TypeScript, Tailwind v4). `next.config.ts` sets `output: "standalone"` — required by the Dockerfile; don't remove it.
- **Anonymous dashboard, one password for Settings.** The app is read-only towards the services it shows, and reachable only on the LAN/tailnet — the network is the auth boundary, and it must **never be exposed to the public internet**. The single exception is `/settings`, which edits dan-land's own config and is gated by `ADMIN_PASSWORD` via `src/lib/auth/admin.ts`. Every server action there must check `isAdmin()` itself. Google sign-in is tracked in #16. Don't add other login features or write actions; if a task seems to need them, stop and surface it.
- **Runs as a Docker container on Unraid.** Built by GitHub Actions, pushed to GHCR, pulled onto the Unraid server. Assume the app runs on the *same LAN* as the services it talks to — internal service URLs (e.g. `http://192.168.x.x:port` or Docker network hostnames) come from Settings or env vars, never hardcoded.
- **Node 24 / npm.** Dev on Windows, deploy on Linux — avoid platform-specific scripts; keep npm scripts cross-platform.

## Commands

- `npm run dev` — dev server
- `npm run build` — production build (also what the Docker image runs)
- `npm run lint` — eslint
- `npm test` — unit tests
- Android TV app: see `android-tv/README.md`

## Conventions

- Planning docs live in `plan/` — one markdown file per topic, numbered for ordering. Check `plan/00-overview.md` for current status/roadmap and update it as work lands.
- **This repo is public.** Never commit details of Dan's actual setup (IPs, tailnet names, indexers, camera layouts, smart-home device inventories / entity lists / hub hardware, config exports). Those go in the private `homelab-state` repo, and secrets go in neither (see `plan/05-arr-management.md`). In this repo, stick to generic integration contracts/APIs (e.g. Home Assistant REST/WebSocket shape or `house-watcher`'s basic API), never the real devices behind them.
- Service URLs and API keys come from `/settings` (saved to `CONFIG_DIR/settings.json`) or env vars, which take priority. Read them only through `serviceConfig()` in `src/lib/config/services.ts`. A saved key is never sent to the browser, and is only sent to the server it was saved for. Document every new env var in `.env.example` with a comment.
- Server-side code talks to Unraid services; the browser talks only to this app. Don't leak internal LAN URLs or service tokens to the client — integration calls go through route handlers / server components.
- `GET /api/v1/dashboard` (`src/lib/feed/`) feeds the sideloaded Android TV app in `android-tv/`, which is often older than the server. Only add to its shape, never remove or rename. To put a new integration on the TV, add it to `src/lib/feed/build.ts`.
- Each Unraid service integration is its own module under `src/lib/integrations/` so they can be added/removed independently. See `plan/03-dashboard-ideas.md` for the integration wishlist.

## Deployment notes

- CI: `.github/workflows/` — lint/test/build on PR, build+push multi-arch image to GHCR on main.
- Image is deployed on Unraid via the Docker template / compose; `plan/02-deployment.md` has the full flow including how updates get pulled.
- **Android TV sideloading:** Private local device details (Shield LAN/ADB address, local SDK/`adb` paths, and push commands) live in `homelab-local.md` on the `studio` share (`\\VAULT\studio`, e.g. `S:\homelab-local.md` on Windows) — never commit them here. When changing `android-tv/`, check that file and build + push the updated debug APK to the Shield if reachable.
