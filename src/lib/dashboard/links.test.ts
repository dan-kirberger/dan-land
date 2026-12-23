import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  defaultLinkModeForHost,
  extractHostname,
  isTailscaleHost,
  parseStoredLinkMode,
  resolveServiceLink,
} from "./links.ts";

describe("dashboard link mode helpers", () => {
  it("extracts hostnames from Host headers including ports and IPv6", () => {
    assert.equal(extractHostname("dan-land.example.ts.net"), "dan-land.example.ts.net");
    assert.equal(extractHostname("192.168.1.10:8795"), "192.168.1.10");
    assert.equal(extractHostname("Localhost:3000"), "localhost");
    assert.equal(extractHostname("[::1]:3000"), "::1");
    assert.equal(extractHostname(""), "");
  });

  it("detects Tailscale MagicDNS and CGNAT hosts", () => {
    assert.equal(isTailscaleHost("dan-land.tail1234.ts.net"), true);
    assert.equal(isTailscaleHost("dan-land.tail1234.ts.net:443"), true);
    assert.equal(isTailscaleHost("100.64.0.1"), true);
    assert.equal(isTailscaleHost("100.101.202.5:8795"), true);
    assert.equal(isTailscaleHost("100.127.255.254"), true);

    assert.equal(isTailscaleHost("100.63.255.254"), false);
    assert.equal(isTailscaleHost("100.128.0.1"), false);
    assert.equal(isTailscaleHost("192.168.1.10:8795"), false);
    assert.equal(isTailscaleHost("localhost:3000"), false);
    assert.equal(isTailscaleHost("unraid.local"), false);
  });

  it("defaults link mode from request host", () => {
    assert.equal(defaultLinkModeForHost("dan-land.example.ts.net"), "external");
    assert.equal(defaultLinkModeForHost("100.80.12.34:3000"), "external");
    assert.equal(defaultLinkModeForHost("192.168.1.10:8795"), "internal");
    assert.equal(defaultLinkModeForHost("localhost:3000"), "internal");
    assert.equal(defaultLinkModeForHost(null), "internal");
  });

  it("parses stored link modes safely", () => {
    assert.equal(parseStoredLinkMode("internal"), "internal");
    assert.equal(parseStoredLinkMode("external"), "external");
    assert.equal(parseStoredLinkMode("tailscale"), null);
    assert.equal(parseStoredLinkMode(null), null);
  });

  it("resolves internal and external links with fallback", () => {
    const both = {
      internal: "http://192.168.1.10:7878",
      external: "https://radarr.example.ts.net",
    };
    assert.equal(resolveServiceLink(both, "internal"), both.internal);
    assert.equal(resolveServiceLink(both, "external"), both.external);

    const internalOnly = { internal: "http://192.168.1.10:7878" };
    assert.equal(resolveServiceLink(internalOnly, "external"), internalOnly.internal);

    const externalOnly = { external: "https://radarr.example.ts.net" };
    assert.equal(resolveServiceLink(externalOnly, "internal"), externalOnly.external);

    assert.equal(resolveServiceLink(undefined, "internal"), undefined);
  });
});
