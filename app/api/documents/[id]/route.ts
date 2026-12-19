import { NextRequest, NextResponse } from "next/server";
import { forwardJsonError, getBackendUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

function authHeaders(request: NextRequest, includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;
  if (includeJson) headers["Content-Type"] = "application/json";
  return headers;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const backendUrl = getBackendUrl();
  const { id } = await context.params;
  try {
    const body = await request.json();
    const response = await fetch(`${backendUrl}/api/documents/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: authHeaders(request, true),
      body: JSON.stringify(body),
      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await forwardJsonError(response);
      return NextResponse.json(errorBody, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update document on backend";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const backendUrl = getBackendUrl();
  const { id } = await context.params;

  try {
    const response = await fetch(`${backendUrl}/api/documents/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: authHeaders(request),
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
