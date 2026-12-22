# Integrations

One directory per Unraid service. Each integration exposes server-only fetchers and stays independently removable.

```
<name>/client.ts  — server-only fetchers + a probe; throws nothing to the client
<name>/types.ts   — the slice of the service's API responses we actually use
```

Rules (see plan/03-dashboard-ideas.md):
- Not configured → integration is disabled and its card hidden.
- Service unreachable → card shows the error text; never break the page. Error text is public, so no URLs or keys in it.
- LAN URLs and API keys never reach the browser.

To add one: list it in `services.ts`, write `<name>/client.ts` with a `probe<Name>()` that makes an *authenticated* call, and register the probe in `status.ts`. If the service has no API key, set `keyHint: null`; its probe then only proves that it's the right app. The settings form, status strip, and env var support come for free.
