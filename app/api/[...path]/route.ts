import { NextRequest, NextResponse } from "next/server";
import { forwardJsonError, getBackendUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const backendUrl = getBackendUrl();
  const { path } = await context.params;
  const subPath = path.map((segment) => encodeURIComponent(segment)).join("/");
  const search = request.nextUrl.search || "";
  const targetUrl = `${backendUrl}/api/${subPath}${search}`;

  const headers: Record<string, string> = {};
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;

  const contentType = request.headers.get("content-type");
  let body: BodyInit | undefined;

  if (!["GET", "HEAD"].includes(request.method)) {
    if (contentType && contentType.includes("application/json")) {
      headers["Content-Type"] = "application/json";
      body = await request.text();
    } else if (contentType && contentType.includes("multipart/form-data")) {
      body = await request.formData();
    } else {
      const raw = await request.text();
      if (raw) {
        if (contentType) headers["Content-Type"] = contentType;
        body = raw;
      }
    }
  }

  try {
    const response = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await forwardJsonError(response);
      return NextResponse.json(errorBody, { status: response.status });
    }

    const text = await response.text();
    if (!text) {
      return new NextResponse(null, { status: response.status });
    }
    try {
      return NextResponse.json(JSON.parse(text), { status: response.status });
    } catch {
      return new NextResponse(text, { status: response.status });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to reach backend service";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
