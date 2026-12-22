import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

// The only gate in the app: one password for /settings. Everything else is
// anonymous. Callers only use the exports below, so swapping this for a real
// sign-in (issue #16) shouldn't touch the settings code.

const COOKIE = "dan-land-admin";
const SESSION_MS = 12 * 60 * 60 * 1000;
const MAX_FAILURES = 10;
const FAILURE_WINDOW_MS = 5 * 60 * 1000;

// In memory: restarting the app signs everyone out. On globalThis because Next
// can load this module more than once (page, actions, dev reloads).
interface AuthState {
  /** sha256(token) → expiry */
  sessions: Map<string, number>;
  failures: number[];
}
const holder = globalThis as { danLandAuth?: AuthState };
const state = (holder.danLandAuth ??= { sessions: new Map(), failures: [] });

const sha256 = (text: string) => createHash("sha256").update(text).digest();
const tokenId = (token: string) => sha256(token).toString("hex");

export const adminEnabled = () => Boolean(process.env.ADMIN_PASSWORD?.trim());

export async function isAdmin(): Promise<boolean> {
  if (!adminEnabled()) return false;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const expires = state.sessions.get(tokenId(token));
  return expires !== undefined && expires > Date.now();
}

/** Returns an error to show, or null once signed in. */
export async function signIn(password: string): Promise<string | null> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected?.trim()) return "Settings are turned off.";

  // Counted across all clients: behind Docker and Tailscale, client IPs are
  // either shared or spoofable.
  const now = Date.now();
  state.failures = state.failures.filter((t) => now - t < FAILURE_WINDOW_MS);
  if (state.failures.length >= MAX_FAILURES) {
    return "Too many wrong passwords. Try again in a few minutes.";
  }
  if (!timingSafeEqual(sha256(password), sha256(expected))) {
    state.failures.push(now);
    return "Wrong password.";
  }
  state.failures = [];

  for (const [id, expires] of state.sessions) {
    if (expires <= now) state.sessions.delete(id);
  }
  const token = randomBytes(32).toString("base64url");
  state.sessions.set(tokenId(token), now + SESSION_MS);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    // The plain-http LAN address has to work too
    secure: await isHttps(),
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
  return null;
}

export async function signOut(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) state.sessions.delete(tokenId(token));
  store.delete(COOKIE);
}

/** True behind Tailscale Serve, false on the plain LAN port. */
export async function isHttps(): Promise<boolean> {
  return (await headers()).get("x-forwarded-proto") === "https";
}
