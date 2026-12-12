import { NextRequest, NextResponse } from "next/server";
import { forwardJsonError, getBackendUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const backendUrl = getBackendUrl();
  const { id } = await context.params;

  try {
    const response = await fetch(`${backendUrl}/api/documents/${encodeURIComponent(id)}`, {
      method: "DELETE",
      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await forwardJsonError(response);
      return NextResponse.json(errorBody, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete document on backend";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}
