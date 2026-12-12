import { NextRequest, NextResponse } from "next/server";
import { forwardJsonError, getBackendUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET() {
  const backendUrl = getBackendUrl();
  try {
    const response = await fetch(`${backendUrl}/api/documents`, {
      method: "GET",
      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await forwardJsonError(response);
      return NextResponse.json(errorBody, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch documents from backend";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const backendUrl = getBackendUrl();
  try {
    const incomingFormData = await request.formData();
    const file = incomingFormData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ detail: "A file upload field named 'file' is required." }, { status: 400 });
    }

    const outgoingFormData = new FormData();
    const filename = "name" in file && typeof file.name === "string" ? file.name : "document.txt";
    outgoingFormData.append("file", file, filename);

    const response = await fetch(`${backendUrl}/api/documents`, {
      method: "POST",
      body: outgoingFormData,
      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await forwardJsonError(response);
      return NextResponse.json(errorBody, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to upload document to backend";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}
