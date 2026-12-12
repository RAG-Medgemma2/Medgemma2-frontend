import { NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET() {
  const backendUrl = getBackendUrl();
  try {
    const response = await fetch(`${backendUrl}/health`, {
      method: "GET",
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({
      status: response.ok ? "ok" : "error",
    }));

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to reach backend service";
    return NextResponse.json(
      {
        status: "error",
        database: "unreachable",
        detail: message,
      },
      { status: 503 }
    );
  }
}
