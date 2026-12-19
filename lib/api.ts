import type { DemoAccountInfo } from "./types";

const TOKEN_STORAGE_KEY = "medgemma2_access_token";

export const DEFAULT_DEMO_ACCOUNTS: DemoAccountInfo[] = [
  {
    email: "patient@medgemma.local",
    password: "demo1234",
    full_name: "คุณกานดา รักสุขภาพ",
    role: "patient",
    specialty: null,
  },
  {
    email: "doctor@medgemma.local",
    password: "demo1234",
    full_name: "พญ. ศิริพร สุขสวัสดิ์",
    role: "doctor",
    specialty: "อายุรศาสตร์ทั่วไป (Internal Medicine)",
  },
  {
    email: "publichealth@medgemma.local",
    password: "demo1234",
    full_name: "คุณสมชาย ใจดี",
    role: "public_health",
    specialty: "นักวิชาการสาธารณสุขปฏิบัติการ (รพ.สต.)",
  },
  {
    email: "admin@medgemma.local",
    password: "demo1234",
    full_name: "ผศ.นพ. ธนกร พิทักษ์เวช (Admin)",
    role: "admin",
    specialty: "Clinical AI & Medical Informatics",
  },
];

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  tokenOverride?: string | null
): Promise<T> {
  const token = tokenOverride !== undefined ? tokenOverride : getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (typeof errBody?.detail === "string") {
        detail = errBody.detail;
      }
    } catch {
      // ignore parse error
    }
    throw new Error(detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function roleLabelTh(role: string): string {
  switch (role) {
    case "admin":
      return "ผู้ดูแลระบบ (Admin)";
    case "doctor":
      return "แพทย์ (Doctor)";
    case "public_health":
      return "สาธารณสุข (Public Health)";
    case "patient":
      return "คนไข้ / ผู้รับบริการ";
    default:
      return role;
  }
}

export function roleBadgeClass(role: string): string {
  switch (role) {
    case "admin":
      return "bg-slate-900 text-white";
    case "doctor":
      return "bg-clinical-700 text-white";
    case "public_health":
      return "bg-sky-700 text-white";
    default:
      return "bg-emerald-100 text-emerald-900";
  }
}
