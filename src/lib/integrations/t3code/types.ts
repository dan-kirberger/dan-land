export type T3CodeAccessMode = "remote" | "local" | "unknown";

export interface RawT3CodeSession {
  authenticated?: unknown;
  auth?: {
    policy?: unknown;
    sessionCookieName?: unknown;
  } | null;
}

export interface T3CodeStatus {
  accessMode: T3CodeAccessMode;
}
