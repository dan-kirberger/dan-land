import type {
  RawT3CodeSession,
  T3CodeAccessMode,
  T3CodeStatus,
} from "./types";

/**
 * Parse T3 Code's unauthenticated `/api/auth/session` JSON.
 * Returns null when the payload doesn't match a T3 Code server.
 */
export function parseT3CodeSession(raw: unknown): T3CodeStatus | null {
  if (!raw || typeof raw !== "object") return null;
  const session = raw as RawT3CodeSession;
  if (typeof session.authenticated !== "boolean") return null;
  if (!session.auth || typeof session.auth !== "object") return null;
  if (typeof session.auth.policy !== "string" || !session.auth.policy.trim()) {
    return null;
  }

  return {
    accessMode: classifyPolicy(session.auth.policy),
  };
}

function classifyPolicy(policy: string): T3CodeAccessMode {
  const normalized = policy.trim().toLowerCase();
  if (normalized.includes("remote")) return "remote";
  if (normalized.includes("local") || normalized.includes("loopback")) {
    return "local";
  }
  return "unknown";
}
