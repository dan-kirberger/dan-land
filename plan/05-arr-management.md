# *arr Management — config-as-records, safe changes

Goal: Claude can tweak the *arr stack (Radarr, Sonarr, and friends) on request, with every change recorded, reviewable, and reversible. Separate from the dashboard app: **dan-land the web app stays read-only** (see AGENTS.md). Management is a CLI/skill run on demand, never buttons in the UI.

## Decisions (2026-12-20)

- **Three-way split of where things live:**

  | What | Where |
  |---|---|
  | Tooling, skills, shared conventions | this repo (public): how to change things, never what the setup is |
  | Config records/snapshots, Recyclarr YAML, other service configs | private repo `homelab-state` (Dan is creating it) |
  | Secrets (API keys, passwords, RTSP creds) | **never in git, private repo included**: stay on the Unraid box |

- **Snapshot/management tooling runs on Unraid**, not the dev PC. Upside: *arr API keys can be read in place from each app's `config.xml` in appdata, so no second copy of any secret exists anywhere.
- Even sanitized config is private: it reveals IPs, tailnet names, indexers, paths. All five of Dan's repos are public, so the "private stuff goes off-repo" rule 3d-printing already follows (Unraid `studio` share) applies everywhere.

## Change protocol (every write)

1. Trigger the app's built-in backup: `POST /api/v3/command {"name":"Backup"}` (restorable zip, free).
2. Snapshot current settings into `homelab-state`.
3. Compute the change, show a diff (dry run).
4. Apply only after explicit confirmation.
5. Snapshot again and commit, so git log becomes the change history.

Rollback = re-apply the earlier snapshot, or restore the backup zip.

## Guardrails

- Endpoint allowlist in the tooling: settings changes OK. **Movie/series DELETE refused; never send `deleteFiles=true`** (deletes actual media, the biggest risk here).
- Claude Code permission deny rules for raw `curl -X DELETE` against *arr hosts, so the tooling can't be bypassed.
- Snapshot exporter strips sensitive fields before writing (the API mostly masks them already; don't rely on it). gitleaks pre-commit in every repo.
- On the box (verify these exist): *arr **Recycling Bin** (Settings → Media Management), **Appdata Backup** plugin on a schedule with a copy off the array. Parity ≠ backup.
- Caveat: *arr API keys can't be limited to read-only, so the dashboard's keys are full-power too. Another reason the app must never be public.

## Open: how the tooling runs on Unraid

Not decided yet. Candidates: a small ops container (git + scripts, `homelab-state` cloned into appdata), or User Scripts plugin + SSH from Claude sessions. Needs a **deploy key with write access** to `homelab-state` on the box so snapshots can push.

## To evaluate: Recyclarr

[Recyclarr](https://recyclarr.dev) syncs quality profiles and custom formats from the TRaSH Guides via YAML. Prefer it over building our own declarative layer: our tooling then only covers what Recyclarr doesn't, plus snapshots. Would run as a container on Unraid; its YAML lives in `homelab-state`, secrets via its `!secret` / `!env_var` tags.

### First concrete use: avoid Dolby Vision without HDR fallback

**Problem:** many web (streaming) releases are DV **Profile 5**: single-layer DV, no HDR10 base layer. Devices without DV support play it with a purple/green tint or not at all. Profile 8.1 (DV + HDR10 base layer) falls back to HDR10 fine; Profile 7 (UHD Blu-ray remux) also has an HDR10 base.

**Want:** reject DV-only releases; DV+HDR10 and plain HDR/SDR are fine. Mainly matters for WEB-DL/WEBRip.

**Plan:**
- TRaSH Guides has a custom format for exactly this, **"DV (w/o HDR fallback)"**, for both Radarr and Sonarr. Sync it via Recyclarr with a large negative score (or as a hard block) in the profiles used.
- Caveat: custom formats match on **release names**. P5 releases are usually tagged plain `DV`, while fallback-capable ones are tagged `DV HDR10` / `DoVi HDR`, but mislabels happen. Expect occasional misses.
- Follow-up: audit the **existing library** for DV-only files. Radarr/Sonarr record each file's video dynamic range type in its media info (e.g. `DV` vs `DV HDR10`), so a read-only report should be possible, then flag those for re-download. (Verify the field on the live API before building on it.)
