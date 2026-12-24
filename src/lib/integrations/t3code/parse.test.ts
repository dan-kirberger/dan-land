import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseT3CodeSession } from "./parse.ts";

describe("T3 Code session parser", () => {
  it("parses remote-reachable session payloads", () => {
    const result = parseT3CodeSession({
      authenticated: false,
      auth: {
        policy: "remote-reachable",
        bootstrapMethods: ["desktop-bootstrap", "one-time-token"],
        sessionMethods: ["browser-session-cookie"],
        sessionCookieName: "t3_session",
      },
    });
    assert.deepEqual(result, { accessMode: "remote" });
  });

  it("parses local/loopback session payloads", () => {
    assert.deepEqual(
      parseT3CodeSession({
        authenticated: false,
        auth: { policy: "desktop-managed-local" },
      }),
      { accessMode: "local" },
    );
    assert.deepEqual(
      parseT3CodeSession({
        authenticated: true,
        auth: { policy: "loopback-browser" },
      }),
      { accessMode: "local" },
    );
  });

  it("accepts unknown non-empty auth policy strings", () => {
    assert.deepEqual(
      parseT3CodeSession({
        authenticated: false,
        auth: { policy: "custom-policy" },
      }),
      { accessMode: "unknown" },
    );
  });

  it("rejects payloads that do not match T3 Code's session shape", () => {
    assert.equal(parseT3CodeSession(null), null);
    assert.equal(parseT3CodeSession("ok"), null);
    assert.equal(parseT3CodeSession({}), null);
    assert.equal(parseT3CodeSession({ authenticated: "false", auth: { policy: "remote-reachable" } }), null);
    assert.equal(parseT3CodeSession({ authenticated: false, auth: null }), null);
    assert.equal(parseT3CodeSession({ authenticated: false, auth: { policy: "   " } }), null);
    assert.equal(parseT3CodeSession({ authenticated: false, auth: {} }), null);
  });
});
