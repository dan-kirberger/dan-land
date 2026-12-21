export interface BuildInfo {
  version: string;
  commit: string | null;
}

export function getBuildInfo(): BuildInfo {
  const version = process.env.APP_VERSION?.trim() || "dev";
  const commit = process.env.APP_COMMIT?.trim() || null;
  return { version, commit };
}
