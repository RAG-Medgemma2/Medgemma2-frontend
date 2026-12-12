import { NextRequest, NextResponse } from "next/server";
import { forwardJsonError, getBackendUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const backendUrl = getBackendUrl();
  try {
    const body = await request.json();

    const response = await fetch(`${backendUrl}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await forwardJsonError(response);
      return NextResponse.json(errorBody, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to reach RAG chat backend";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}
