"use client";

import { useState } from "react";
import { Loader2, LogIn, ShieldCheck, UserPlus, X } from "lucide-react";
import { apiFetch, DEFAULT_DEMO_ACCOUNTS, roleBadgeClass, roleLabelTh } from "@/lib/api";
import type { DemoAccountInfo, UserPublic, UserRole } from "@/lib/types";

interface AuthModalProps {
  isOpen: boolean;
  demoAccounts: DemoAccountInfo[];
  onClose: () => void;
  onAuthenticated: (token: string, user: UserPublic) => void;
}

export function AuthModal({
  isOpen,
  demoAccounts,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<UserRole>("patient");
  const [specialty, setSpecialty] = useState("");
  const [consent, setConsent] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const visibleDemoAccounts =
    demoAccounts.length > 0 ? demoAccounts : DEFAULT_DEMO_ACCOUNTS;

  const handleDemoLogin = async (acc: DemoAccountInfo) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ access_token: string; user: UserPublic }>(
        "/api/auth/demo-login",
        {
          method: "POST",
          body: JSON.stringify({ role: acc.role, email: acc.email }),
        },
        null
      );
      onAuthenticated(res.access_token, res.user);
      onClose();
    } catch {
      // Fallback to classic password login if backend is on an older branch
      await handleLogin(acc.email, acc.password);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (targetEmail: string, targetPassword: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ access_token: string; user: UserPublic }>(
        "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email: targetEmail, password: targetPassword }),
        },
        null
      );
      onAuthenticated(res.access_token, res.user);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "เข้าสู่ระบบไม่สำเร็จ";
      setError(
        msg.includes("fetch failed")
          ? "เชื่อมต่อ Backend (พอร์ต 8000) ไม่ได้ กรุณาตรวจสอบว่า Backend กำลังรันอยู่"
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") {
      await handleLogin(email, password);
      return;
    }

    if (!consent) {
      setError("กรุณายอมรับเงื่อนไขการคุ้มครองข้อมูลสุขภาพ (PDPA) ก่อนลงทะเบียน");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ access_token: string; user: UserPublic }>(
        "/api/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            email,
            password,
            full_name: fullName,
            role,
            specialty: specialty.trim() || null,
            consent_accepted: consent,
          }),
        },
        null
      );
      onAuthenticated(res.access_token, res.user);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "ลงทะเบียนไม่สำเร็จ";
      setError(
        msg.includes("fetch failed")
          ? "เชื่อมต่อ Backend (พอร์ต 8000) ไม่ได้ กรุณาตรวจสอบว่า Backend กำลังรันอยู่"
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-clinical-700" />
            <h2 className="text-base font-bold text-slate-900">
              {mode === "login" ? "เข้าสู่ระบบ / สลับบทบาททดลอง" : "ลงทะเบียนบัญชีใหม่"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close auth modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Quick 1-Click Demo Role Switcher — ALWAYS visible */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              บัญชีทดลองคลิกเดียว (รหัสผ่าน: demo1234 — กดเลือกเพื่อใช้งานทันที)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visibleDemoAccounts.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleDemoLogin(acc)}
                  className="flex flex-col items-start rounded-xl border border-slate-200 hover:border-clinical-600/60 hover:bg-clinical-50/40 px-3 py-2.5 text-left transition-all disabled:opacity-50"
                >
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold mb-1 ${roleBadgeClass(
                      acc.role
                    )}`}
                  >
                    {roleLabelTh(acc.role)}
                  </span>
                  <span className="text-xs font-semibold text-slate-900 truncate w-full">
                    {acc.full_name}
                  </span>
                  <span className="text-[11px] text-slate-500 truncate w-full">
                    {acc.email}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`flex-1 py-2 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 ${
                mode === "login"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>เข้าสู่ระบบด้วยอีเมล</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`flex-1 py-2 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 ${
                mode === "register"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>สมัครสมาชิกใหม่</span>
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            {mode === "register" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ชื่อ-นามสกุล
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="เช่น นพ. วิชัย ใจดี หรือ คุณสมหญิง"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-clinical-600/20 focus:border-clinical-600"
                  />
                </div>

                <div className={role === "patient" ? "" : "grid grid-cols-1 sm:grid-cols-2 gap-3"}>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      บทบาท (Role)
                    </label>
                    <select
                      value={role}
                      onChange={(e) => {
                        const nextRole = e.target.value as UserRole;
                        setRole(nextRole);
                        if (nextRole === "patient") {
                          setSpecialty("");
                        }
                      }}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-clinical-600/20 focus:border-clinical-600"
                    >
                      <option value="patient">คนไข้ / ผู้รับบริการ</option>
                      <option value="doctor">แพทย์ (Doctor)</option>
                      <option value="public_health">สาธารณสุข (Public Health)</option>
                      <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                    </select>
                  </div>
                  {role !== "patient" && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        สาขา / หน่วยงาน (ถ้ามี)
                      </label>
                      <input
                        type="text"
                        value={specialty}
                        onChange={(e) => setSpecialty(e.target.value)}
                        placeholder={
                          role === "doctor"
                            ? "เช่น อายุรศาสตร์, เวชศาสตร์ครอบครัว"
                            : role === "public_health"
                            ? "เช่น รพ.สต., สสจ."
                            : "เช่น ฝ่ายวิจัย / ผู้ดูแลระบบ"
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-clinical-600/20 focus:border-clinical-600"
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                อีเมล
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@medgemma.local"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-clinical-600/20 focus:border-clinical-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                รหัสผ่าน
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-clinical-600/20 focus:border-clinical-600"
              />
            </div>

            {mode === "register" && (
              <label className="flex items-start gap-2 text-xs text-slate-600 pt-1">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-clinical-700 focus:ring-clinical-600"
                />
                <span>
                  ยินยอมให้บันทึกข้อมูลอาการเพื่อการประเมินเบื้องต้นและการวิจัยเปรียบเทียบความแม่นยำทางการแพทย์ (PDPA ม.26)
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-clinical-700 hover:bg-clinical-800 text-white py-2.5 text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === "login" ? "เข้าสู่ระบบ" : "สร้างบัญชีและเข้าใช้งาน"}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
