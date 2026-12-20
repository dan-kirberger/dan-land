# Frigate — get camera monitoring working again

Frigate (NVR with object detection) runs on Unraid but needs its config reworked to get home camera monitoring working again. Noted 2026-12-20; not started.

## Notes

- **Config lives in `homelab-state`** (private), same as the *arr records in [05-arr-management.md](05-arr-management.md): camera names, IPs and layout are private even without passwords.
- **Credentials stay out of the file:** Frigate substitutes env vars prefixed `FRIGATE_` into its config (e.g. `rtsp://user:{FRIGATE_RTSP_PASSWORD}@...`). Set them in the Unraid container template, keep only the placeholders in git.
- Same change protocol as the *arr stack: snapshot `config.yml` → diff → apply → restart container → verify streams → commit.

## Overlap with house-watcher

[house-watcher](https://github.com/dan-kirberger/house-watcher) is still an empty repo. Decide the boundary before building either:
- Frigate = detection and recording engine (config only, no code).
- house-watcher = whatever sits on top (alerts, summaries, custom logic on Frigate events/MQTT)?
- dan-land = a read-only card: Frigate's HTTP API exposes recent events and `/api/stats` (camera FPS, detector health), which makes a good "are the cameras actually up" status card.

## First steps when we pick this up

1. Pull the current `config.yml` off the box into `homelab-state` (sanitized) to see what's broken.
2. Inventory cameras: model, stream URLs, resolution; detector hardware.
3. Get one camera recording + detecting, then expand.
