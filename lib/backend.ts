export function getBackendUrl(): string {
  const raw = process.env.BACKEND_URL || "http://localhost:8000";
  return raw.replace(/\/+$/, "");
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
