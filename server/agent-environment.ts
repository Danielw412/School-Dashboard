export const TOKEN_PROXY_KEY_ENV = "SCHOOL_DASHBOARD_TOKEN_PROXY_API_KEY";

export type TokenProxyConfig = { url: string; apiKey: string };

// Read on the machine executing the turn. Neither value is part of a worker job or a workspace.
export function tokenProxyConfig(): TokenProxyConfig | null {
  const value = process.env.SCHOOL_DASHBOARD_TOKEN_PROXY_URL?.trim();
  const apiKey = process.env[TOKEN_PROXY_KEY_ENV]?.trim();
  if (!value && !apiKey) return null;
  if (!value || !apiKey) {
    throw new Error(`Set both SCHOOL_DASHBOARD_TOKEN_PROXY_URL and ${TOKEN_PROXY_KEY_ENV} to use Token Proxy Router.`);
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("SCHOOL_DASHBOARD_TOKEN_PROXY_URL must be an HTTP or HTTPS hub URL.");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("SCHOOL_DASHBOARD_TOKEN_PROXY_URL must be an HTTP or HTTPS hub URL without credentials, a query, or a fragment.");
  }
  return { url: url.href.replace(/\/+$/u, ""), apiKey };
}

// The same authenticated endpoint TPR uses to validate a client connection, without a model turn.
export async function checkTokenProxy(proxy: TokenProxyConfig, timeoutMs = 5_000): Promise<{ ready: boolean; detail: string }> {
  try {
    const response = await fetch(`${proxy.url}/v1/models`, {
      headers: { Authorization: `Bearer ${proxy.apiKey}` },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    });
    await response.body?.cancel();
    if (response.ok) return { ready: true, detail: "Connected to Token Proxy Router" };
    const detail = [401, 403].includes(response.status)
      ? "Token Proxy Router rejected the configured client API key."
      : `Token Proxy Router returned HTTP ${response.status} when listing models.`;
    return { ready: false, detail };
  } catch {
    return { ready: false, detail: "Could not reach Token Proxy Router at the configured hub URL." };
  }
}

// Add only the credentials needed for the selected transport after filtering the parent env.
export function sanitizedEnvironment(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(process.env)
      .filter((entry): entry is [string, string] => entry[1] !== undefined)
      .filter(([key]) => !/(CANVAS|GOOGLE|GEMINI|TOKEN|SECRET|PASSWORD|COOKIE|API_KEY)/i.test(key)),
  );
}
