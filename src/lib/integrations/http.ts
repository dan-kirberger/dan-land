import "server-only";

// Shared fetch helper for integration clients.

const TIMEOUT_MS = 5000;

/**
 * A failure with display-ready text. `label` and `message` reach the browser
 * (the dashboard is anonymous), so never put a URL, host or key in them.
 */
export class IntegrationError extends Error {
  constructor(
    readonly label: string,
    message: string,
  ) {
    super(message);
    this.name = "IntegrationError";
  }
}

export const wrongApp = () =>
  new IntegrationError(
    "unexpected reply",
    "Something answered, but it isn't this service's API. Check the port, and any URL base such as /radarr.",
  );

export const badKey = () =>
  new IntegrationError(
    "API key rejected",
    "Reached the service, but it rejected the API key.",
  );

export async function fetchJson<T>(
  url: string,
  headers: Record<string, string> = {},
): Promise<T> {
  return requestJson<T>(url, {
    headers: { Accept: "application/json", ...headers },
  });
}

export async function postJson<T>(
  url: string,
  payload: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  return requestJson<T>(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(payload),
  });
}

async function requestJson<T>(url: string, init: RequestInit): Promise<T> {
  if (!URL.canParse(url)) {
    throw new IntegrationError("invalid URL", "The URL isn't valid.");
  }

  let res: Response;
  let body: string;
  try {
    res = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await res.text();
  } catch (err) {
    throw networkError(err);
  }

  if (!res.ok) throw httpError(res.status, body);
  try {
    return JSON.parse(body) as T;
  } catch {
    throw wrongApp();
  }
}

function httpError(status: number, body: string): IntegrationError {
  // SABnzbd answers 403 for names missing from its whitelist, which otherwise
  // looks exactly like a bad key.
  if (status === 403 && /hostname verification/i.test(body)) {
    return new IntegrationError(
      "hostname not allowed",
      "SABnzbd doesn't recognise the hostname in this URL. Add it to host_whitelist under Config → Special in SABnzbd, or use an IP address.",
    );
  }
  if (status === 403 && /access denied/i.test(body)) {
    return new IntegrationError(
      "access denied",
      "Reached the service, but it doesn't allow connections from dan-land.",
    );
  }
  if (status === 401 || status === 403) return badKey();
  if (status === 404) return wrongApp();
  return new IntegrationError(
    `HTTP ${status}`,
    `The service answered with an error (HTTP ${status}).`,
  );
}

function networkError(err: unknown): IntegrationError {
  if (err instanceof Error && err.name === "TimeoutError") {
    return new IntegrationError(
      "timed out",
      `No answer within ${TIMEOUT_MS / 1000} seconds. Check the address, and that it's reachable from the server.`,
    );
  }

  const code = errorCode(err);
  switch (code) {
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return new IntegrationError(
        "host not found",
        "Couldn't find that hostname. Container names only work when both containers share a custom Docker network.",
      );
    case "ECONNREFUSED":
      return new IntegrationError(
        "connection refused",
        "Nothing is listening at that address. Check the port, and that the service is running.",
      );
    case "EHOSTUNREACH":
    case "ENETUNREACH":
      return new IntegrationError(
        "no route",
        "The server can't reach that address over the network.",
      );
    case "ETIMEDOUT":
    case "UND_ERR_CONNECT_TIMEOUT":
      return new IntegrationError(
        "timed out",
        "The connection timed out. Check the address, and that it's reachable from the server.",
      );
  }
  if (/CERT|SSL|TLS|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code)) {
    return new IntegrationError(
      "HTTPS problem",
      "Couldn't make a secure connection. If the service doesn't use HTTPS, start the URL with http:// instead.",
    );
  }
  return new IntegrationError(
    "connection failed",
    "The connection failed before the service answered. Check http:// vs https:// and the port.",
  );
}

/** Node's fetch hides the useful error code on `cause` (sometimes nested). */
function errorCode(err: unknown): string {
  const cause = err instanceof Error ? err.cause : undefined;
  const { code, errors } = (cause ?? {}) as {
    code?: unknown;
    errors?: { code?: unknown }[];
  };
  return String(code ?? errors?.[0]?.code ?? "");
}

/** Anything that isn't already display-ready means the reply had an unexpected shape. */
export function asIntegrationError(err: unknown): IntegrationError {
  return err instanceof IntegrationError ? err : wrongApp();
}

export function asUnreachable(err: unknown): {
  status: "unreachable";
  error: string;
} {
  return { status: "unreachable", error: asIntegrationError(err).message };
}
