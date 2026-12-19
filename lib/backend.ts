export function getBackendUrl(): string {
  const raw = (process.env.BACKEND_URL || "http://127.0.0.1:8000").trim();
  // On Windows with Node.js 18+/22, `localhost` often resolves to IPv6 `::1`,
  // while Uvicorn listens on IPv4 `127.0.0.1`, causing `fetch failed`.
  const normalized = raw.replace(/^http:\/\/localhost(?=[:/]|$)/i, "http://127.0.0.1");
  return normalized.replace(/\/+$/, "");
}

export async function forwardJsonError(response: Response): Promise<{ detail: string }> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") {
      return { detail: data.detail };
    }
    return { detail: JSON.stringify(data) };
  } catch {
    const text = await response.text().catch(() => "");
    return { detail: text || `Backend responded with status ${response.status}` };
  }
}
