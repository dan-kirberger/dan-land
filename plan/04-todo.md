# Todo

Near-term work is tracked as **[GitHub issues](https://github.com/dan-kirberger/dan-land/issues)** (since 2026-12-20). This doc is just the map; status lives on the issues. Higher-level milestones live in [00-overview.md](00-overview.md).

## Dashboard app

- [#1](https://github.com/dan-kirberger/dan-land/issues/1) Verify M2 media cards against live data in local Docker
- [#3](https://github.com/dan-kirberger/dan-land/issues/3) Unraid system integration (array, disks, CPU, containers)
- [#16](https://github.com/dan-kirberger/dan-land/issues/16) Sign in with Google for admin features
- [#2](https://github.com/dan-kirberger/dan-land/issues/2) First deploy to Unraid (deferred until the app is more mature)

## Homelab management ([05-arr-management.md](05-arr-management.md), [06-frigate.md](06-frigate.md))

Rough order: safety nets and the state repo come before any tooling that writes.

- [#8](https://github.com/dan-kirberger/dan-land/issues/8) Verify safety nets on Unraid: *arr recycling bin and appdata backups
- [#4](https://github.com/dan-kirberger/dan-land/issues/4) Bootstrap the private `homelab-state` repo
- [#10](https://github.com/dan-kirberger/dan-land/issues/10) Add gitleaks pre-commit to all repos
- [#5](https://github.com/dan-kirberger/dan-land/issues/5) *arr snapshot tooling on Unraid (read-only first)
- [#6](https://github.com/dan-kirberger/dan-land/issues/6) Evaluate Recyclarr; block Dolby Vision without HDR fallback
- [#7](https://github.com/dan-kirberger/dan-land/issues/7) Audit existing library for DV-only (Profile 5) files
- [#9](https://github.com/dan-kirberger/dan-land/issues/9) Get Frigate camera monitoring working again
