"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  ClipboardCheck,
  Loader2,
  LogOut,
  SlidersHorizontal,
  Stethoscope,
  Users,
} from "lucide-react";
import {
  apiFetch,
  DEFAULT_DEMO_ACCOUNTS,
  getStoredToken,
  roleBadgeClass,
  roleLabelTh,
  setStoredToken,
} from "@/lib/api";
import type {
  DemoAccountInfo,
  DiseaseItem,
  HealthStatus,
  UserPublic,
} from "@/lib/types";
import { AuthModal } from "./AuthModal";
import { PatientSymptomView } from "./PatientSymptomView";
import { ClinicianReviewView } from "./ClinicianReviewView";
import { AdminRagStudio } from "./AdminRagStudio";
import { EvaluationDashboard } from "./EvaluationDashboard";

type AppTab = "patient" | "clinician" | "rag" | "evaluation";

function defaultTabForRole(role: string): AppTab {
  if (role === "admin") return "evaluation";
  if (role === "doctor" || role === "public_health") return "clinician";
  return "patient";
}

export function MedicalRagApp() {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>(DEFAULT_DEMO_ACCOUNTS);
  const demoAccountsRef = useRef<DemoAccountInfo[]>(DEFAULT_DEMO_ACCOUNTS);
  const [diseases, setDiseases] = useState<DiseaseItem[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>("patient");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [booting, setBooting] = useState(true);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const loginWithDemoRole = useCallback(
    async (role: string): Promise<UserPublic | null> => {
      try {
        const res = await apiFetch<{ access_token: string; user: UserPublic }>(
          "/api/auth/demo-login",
          {
            method: "POST",
            body: JSON.stringify({ role }),
          },
          null
        );
        setStoredToken(res.access_token);
        setUser(res.user);
        setSwitchError(null);
        return res.user;
      } catch {
        // Fallback to classic password login if backend is on an older commit
        const account =
          demoAccountsRef.current.find((a) => a.role === role) ||
          DEFAULT_DEMO_ACCOUNTS.find((a) => a.role === role);
        if (!account) return null;
        try {
          const res = await apiFetch<{ access_token: string; user: UserPublic }>(
            "/api/auth/login",
            {
              method: "POST",
              body: JSON.stringify({ email: account.email, password: account.password }),
            },
            null
          );
          setStoredToken(res.access_token);
          setUser(res.user);
          setSwitchError(null);
          return res.user;
        } catch (err) {
          const msg = err instanceof Error ? err.message : "เชื่อมต่อ Backend ไม่สำเร็จ";
          setSwitchError(
            msg.includes("fetch failed")
              ? "เชื่อมต่อ Backend (พอร์ต 8000) ไม่ได้ กรุณาตรวจสอบว่า uvicorn และ PostgreSQL กำลังรันอยู่"
              : msg
          );
          return null;
        }
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    const runBootstrap = async () => {
      setBooting(true);
      try {
        const [healthRes, demosRes, diseasesRes] = await Promise.allSettled([
          fetch("/api/health", { cache: "no-store" }).then((r) => r.json()),
          apiFetch<DemoAccountInfo[]>("/api/auth/demo-accounts", {}, null),
          apiFetch<DiseaseItem[]>("/api/diseases", {}, null),
        ]);

        if (cancelled) return;
        if (healthRes.status === "fulfilled") setHealth(healthRes.value);
        if (demosRes.status === "fulfilled" && demosRes.value.length > 0) {
          demoAccountsRef.current = demosRes.value;
          setDemoAccounts(demosRes.value);
        }
        if (diseasesRes.status === "fulfilled") setDiseases(diseasesRes.value);

        const existingToken = getStoredToken();
        if (existingToken) {
          try {
            const me = await apiFetch<UserPublic>("/api/auth/me", {}, existingToken);
            if (!cancelled) {
              setUser(me);
              setActiveTab(defaultTabForRole(me.role));
            }
            return;
          } catch {
            setStoredToken(null);
          }
        }

        // Auto-login as demo patient on first visit so user can immediately ask symptoms
        const demoUser = await loginWithDemoRole("patient");
        if (!cancelled && demoUser) {
          setActiveTab(defaultTabForRole(demoUser.role));
        }
      } finally {
        if (!cancelled) {
          setBooting(false);
        }
      }
    };

    void runBootstrap();
    return () => {
      cancelled = true;
    };
  }, [loginWithDemoRole]);

  const handleAuthenticated = (token: string, nextUser: UserPublic) => {
    setStoredToken(token);
    setUser(nextUser);
    setSwitchError(null);
    setActiveTab(defaultTabForRole(nextUser.role));
  };

  const handleQuickSwitch = async (role: string) => {
    setSwitchingRole(true);
    setSwitchError(null);
    try {
      const loggedIn = await loginWithDemoRole(role);
      if (loggedIn) {
        setActiveTab(defaultTabForRole(loggedIn.role));
        // Refresh health & diseases if backend came back online
        const [hRes, dRes] = await Promise.allSettled([
          fetch("/api/health", { cache: "no-store" }).then((r) => r.json()),
          apiFetch<DiseaseItem[]>("/api/diseases", {}, null),
        ]);
        if (hRes.status === "fulfilled") setHealth(hRes.value);
        if (dRes.status === "fulfilled") setDiseases(dRes.value);
      }
    } finally {
      setSwitchingRole(false);
    }
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setActiveTab("patient");
    setAuthModalOpen(true);
  };

  const canClinician =
    user?.role === "doctor" || user?.role === "public_health" || user?.role === "admin";
  const canAdmin = user?.role === "admin";
  const isHealthy = health?.status === "ok";

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas">
      {/* Top Clinical Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-clinical-700 text-white flex items-center justify-center shadow-xs shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold tracking-tight text-slate-900 truncate">
                MedGemma 2 Clinical RAG
              </h1>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isHealthy ? "bg-emerald-500" : "bg-amber-400"
                  }`}
                />
                <span className="truncate">
                  {isHealthy
                    ? `${health?.chat_model || "medgemma2:e4b"} · ${health?.embedding_model || "bge-m3"}`
                    : "Backend offline — กดสลับบทบาทหลังเปิดพอร์ต 8000"}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Role Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab("patient")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === "patient"
                  ? "bg-white text-clinical-800 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>บอกอาการ</span>
            </button>

            {canClinician && (
              <button
                type="button"
                onClick={() => setActiveTab("clinician")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                  activeTab === "clinician"
                    ? "bg-white text-clinical-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>คิวตรวจแพทย์ / สธ.</span>
              </button>
            )}

            {canAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab("rag")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                  activeTab === "rag"
                    ? "bg-white text-clinical-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>ปรับจูน RAG</span>
              </button>
            )}

            {canClinician && (
              <button
                type="button"
                onClick={() => setActiveTab("evaluation")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                  activeTab === "evaluation"
                    ? "bg-white text-clinical-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>สรุปผลความแม่นยำ</span>
              </button>
            )}
          </nav>

          {/* User Profile & Quick Demo Switch */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 hover:border-clinical-500 bg-white px-2.5 py-1.5 text-left transition-colors"
                >
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${roleBadgeClass(
                      user.role
                    )}`}
                  >
                    {user.role === "admin"
                      ? "Admin"
                      : user.role === "doctor"
                      ? "แพทย์"
                      : user.role === "public_health"
                      ? "สาธารณสุข"
                      : "คนไข้"}
                  </span>
                  <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[140px] truncate">
                    {user.full_name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="ออกจากระบบ"
                  className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-clinical-700 text-white text-xs font-semibold"
              >
                เข้าสู่ระบบ / บัญชีทดลอง
              </button>
            )}
          </div>
        </div>

        {/* Demo Quick Role Switcher Bar + Mobile Nav */}
        <div className="border-t border-slate-100 bg-surface-canvas/90 px-4 sm:px-6 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-slate-500 font-semibold mr-1">
                <Users className="w-3.5 h-3.5" />
                สลับบทบาททดลอง (รหัส: demo1234):
              </span>
              {[
                { role: "patient", label: "คนไข้ (บอกอาการ)" },
                { role: "doctor", label: "แพทย์ (Blinded Review)" },
                { role: "public_health", label: "สาธารณสุข (Blinded Review)" },
                { role: "admin", label: "Admin (จูน RAG & สรุปผล)" },
              ].map((item) => {
                const isCurrent = user?.role === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    disabled={switchingRole}
                    onClick={() => void handleQuickSwitch(item.role)}
                    className={`px-2.5 py-1 rounded-full font-semibold border transition-all ${
                      isCurrent
                        ? "bg-clinical-700 text-white border-clinical-700"
                        : "bg-white text-slate-700 border-slate-200 hover:border-clinical-500"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Mobile Nav Tabs */}
            <div className="flex md:hidden items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("patient")}
                className={`px-2.5 py-1 rounded-lg font-semibold ${
                  activeTab === "patient" ? "bg-clinical-700 text-white" : "bg-white text-slate-600"
                }`}
              >
                บอกอาการ
              </button>
              {canClinician && (
                <button
                  type="button"
                  onClick={() => setActiveTab("clinician")}
                  className={`px-2.5 py-1 rounded-lg font-semibold ${
                    activeTab === "clinician" ? "bg-clinical-700 text-white" : "bg-white text-slate-600"
                  }`}
                >
                  คิวตรวจ
                </button>
              )}
              {canAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab("rag")}
                  className={`px-2.5 py-1 rounded-lg font-semibold ${
                    activeTab === "rag" ? "bg-clinical-700 text-white" : "bg-white text-slate-600"
                  }`}
                >
                  RAG
                </button>
              )}
              {canClinician && (
                <button
                  type="button"
                  onClick={() => setActiveTab("evaluation")}
                  className={`px-2.5 py-1 rounded-lg font-semibold ${
                    activeTab === "evaluation" ? "bg-clinical-700 text-white" : "bg-white text-slate-600"
                  }`}
                >
                  สรุปผล
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Connection error banner if backend is unreachable */}
      {switchError && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{switchError}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {booting ? (
          <div className="flex items-center justify-center py-24 gap-2 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-clinical-700" />
            <span>กำลังเชื่อมต่อระบบ MedGemma 2 Clinical Platform...</span>
          </div>
        ) : activeTab === "clinician" && user && canClinician ? (
          <ClinicianReviewView currentUser={user} diseases={diseases} />
        ) : activeTab === "rag" && user && canAdmin ? (
          <AdminRagStudio />
        ) : activeTab === "evaluation" && user && canClinician ? (
          <EvaluationDashboard currentUser={user} diseases={diseases} />
        ) : (
          <PatientSymptomView
            currentUser={user}
            onEnsureDemoPatient={() => loginWithDemoRole("patient")}
          />
        )}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        demoAccounts={demoAccounts}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {/* Footer Disclaimer */}
      <footer className="border-t border-slate-200/80 bg-white px-4 py-3 text-center text-[11px] text-slate-400">
        {user ? `เข้าสู่ระบบในฐานะ ${user.full_name} (${roleLabelTh(user.role)}) · ` : ""}
        MedGemma 2 ใช้เพื่อช่วยประเมินอาการเบื้องต้นและวิจัยเปรียบเทียบความแม่นยำทางการแพทย์เท่านั้น หากมีอาการฉุกเฉินโทร 1669
      </footer>
    </div>
  );
}
