# dan-land

Personal hub / mega-dashboard for my Unraid homelab. Next.js app, read-only, LAN/Tailscale-only (no login — never expose it publicly), deployed as a Docker container on the Unraid box itself.

## Dev

```bash
cp .env.example .env.local   # fill in values (see plan/01-plex-auth.md)
npm install
npm run dev
```

### Secret scanning (gitleaks)

This repo uses a tracked Git pre-commit hook (`.githooks/pre-commit`) to block accidental secret commits on Windows, macOS, and Linux, plus a CI check (`.github/workflows/gitleaks.yml`).

- Install `gitleaks`: `winget install Gitleaks.Gitleaks` (Windows), `brew install gitleaks` (macOS), or from [gitleaks releases](https://github.com/gitleaks/gitleaks/releases) (Linux).
- Enable hooks once per clone: `git config core.hooksPath .githooks` (also runs automatically on `npm install`).
- Emergency bypass: `SKIP_GITLEAKS=1 git commit ...`.

## Deploy

Pushed to `main` → GitHub Actions builds and publishes `ghcr.io/<owner>/dan-land:latest` → Unraid pulls it. Full flow in [plan/02-deployment.md](plan/02-deployment.md).

## Docs

- [plan/00-overview.md](plan/00-overview.md) — vision, architecture, roadmap
- [plan/01-plex-auth.md](plan/01-plex-auth.md) — Plex PIN auth design (parked, not being built)
- [plan/02-deployment.md](plan/02-deployment.md) — Docker / Actions / Unraid
- [plan/03-dashboard-ideas.md](plan/03-dashboard-ideas.md) — integration wishlist
