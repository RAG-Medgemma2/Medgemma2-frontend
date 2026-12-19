"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FastForward,
  HelpCircle,
  Loader2,
  MessageCircleQuestion,
  Mic,
  MicOff,
  SendHorizontal,
  Sparkles,
  Square,
  Stethoscope,
  User,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { apiFetch, roleLabelTh } from "@/lib/api";
import type { SymptomCaseItem, UserPublic } from "@/lib/types";
import { useVoiceInput, type VoiceLang } from "@/lib/useVoiceInput";
import { CitationPills } from "./CitationPills";

interface PatientSymptomViewProps {
  currentUser: UserPublic | null;
  onEnsureDemoPatient: () => Promise<UserPublic | null>;
}

const SYMPTOM_EXAMPLES = [
  {
    tag: "ลองระบบถามกลับ",
    label: "เจ็บคอมากครับ (อาการสั้น — AI จะซักประวัติเพิ่ม)",
    query: "เจ็บคอมากครับ",
  },
  {
    tag: "ไข้ / ทางเดินหายใจ",
    label: "มีไข้สูง หนาวสั่น ปวดเมื่อยตามตัว และไอแห้งมา 2 วัน",
    query: "มีไข้สูง หนาวสั่น ปวดเมื่อยตามตัว และไอแห้งมา 2 วัน อาการแบบนี้น่าจะเป็นอะไรครับ",
  },
  {
    tag: "ทางเดินอาหาร",
    label: "ปวดแสบท้องลิ้นปี่ เรอเปรี้ยว แน่นท้องหลังกินมื้อเย็น",
    query: "ปวดแสบท้องบริเวณลิ้นปี่ เรอเปรี้ยว และแน่นท้องหลังกินอาหารเย็นมา 1 สัปดาห์",
  },
  {
    tag: "ฉุกเฉิน Red Flag",
    label: "เจ็บแน่นหน้าอกตรงกลาง ร้าวไปแขนซ้าย เหงื่อออกตัวเย็น",
    query: "เจ็บแน่นหน้าอกตรงกลางเหมือนของหนักกดทับ นาน 20 นาที ร้าวไปแขนซ้ายและเหงื่อออกตัวเย็น",
  },
];

function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_#>-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectSpeechLang(text: string): VoiceLang {
  return /[\u0E00-\u0E7F]/.test(text) ? "th-TH" : "en-US";
}

function statusBadge(status: string) {
  switch (status) {
    case "gathering_info":
      return {
        text: "AI กำลังซักประวัติเพิ่ม",
        cls: "bg-teal-50 text-teal-900 border-teal-200",
      };
    case "finalized":
      return { text: "สรุปผลแล้ว", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" };
    case "reviewed":
      return { text: "แพทย์ตรวจแล้ว", cls: "bg-sky-50 text-sky-800 border-sky-200" };
    default:
      return { text: "รอแพทย์ตรวจ", cls: "bg-amber-50 text-amber-800 border-amber-200" };
  }
}

export function PatientSymptomView({
  currentUser,
  onEnsureDemoPatient,
}: PatientSymptomViewProps) {
  const [cases, setCases] = useState<SymptomCaseItem[]>([]);
  const [selectedCase, setSelectedCase] = useState<SymptomCaseItem | null>(null);
  const [loadingCases, setLoadingCases] = useState(false);

  // New case intake state
  const [symptomText, setSymptomText] = useState("");
  const [inputMode, setInputMode] = useState<"text" | "voice">("text");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("");
  const [durationDays, setDurationDays] = useState("");
  const [underlying, setUnderlying] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Follow-up reply state
  const [replyText, setReplyText] = useState("");
  const [replyMode, setReplyMode] = useState<"text" | "voice">("text");
  const [replying, setReplying] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsSupported, setTtsSupported] = useState(false);
  const replyEndRef = useRef<HTMLDivElement | null>(null);

  // Voice dictation for NEW case
  const handleNewCaseVoice = useCallback((transcript: string) => {
    setInputMode("voice");
    setSymptomText((prev) => {
      const sep = prev.trim().length > 0 ? " " : "";
      return `${prev.trim()}${sep}${transcript}`.trim();
    });
  }, []);

  const newCaseVoice = useVoiceInput({
    initialLang: "th-TH",
    onFinalTranscript: handleNewCaseVoice,
  });

  // Voice dictation for FOLLOW-UP reply
  const handleReplyVoice = useCallback((transcript: string) => {
    setReplyMode("voice");
    setReplyText((prev) => {
      const sep = prev.trim().length > 0 ? " " : "";
      return `${prev.trim()}${sep}${transcript}`.trim();
    });
  }, []);

  const replyVoice = useVoiceInput({
    initialLang: "th-TH",
    onFinalTranscript: handleReplyVoice,
  });

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      setTtsSupported(true);
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const fetchMyCases = useCallback(async () => {
    if (!currentUser) {
      setCases([]);
      return;
    }
    setLoadingCases(true);
    try {
      const data = await apiFetch<SymptomCaseItem[]>("/api/cases");
      setCases(data);
      setSelectedCase((prev) => {
        if (!prev) return data[0] || null;
        return data.find((c) => c.id === prev.id) || data[0] || null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดประวัติเคสไม่สำเร็จ");
    } finally {
      setLoadingCases(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void fetchMyCases();
  }, [fetchMyCases]);

  useEffect(() => {
    if (selectedCase?.needs_followup) {
      replyEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [selectedCase?.messages?.length, selectedCase?.needs_followup]);

  const handleSpeak = (id: string, markdown: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const text = stripMarkdownForSpeech(markdown);
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = detectSpeechLang(text);
    u.onend = () => setSpeakingId(null);
    u.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(u);
  };

  const submitSymptom = async (overrideText?: string, overrideMode?: "text" | "voice") => {
    if (newCaseVoice.isListening) newCaseVoice.stopListening();

    const textToSend = (
      overrideText ?? `${symptomText.trim()} ${newCaseVoice.interimTranscript.trim()}`
    ).trim();
    if (!textToSend || submitting) return;

    setSubmitting(true);
    setError(null);

    if (!currentUser) {
      await onEnsureDemoPatient();
    }

    const patientContext: Record<string, string | number> = {};
    if (age.trim()) patientContext.age = Number(age) || age.trim();
    if (sex.trim()) patientContext.sex = sex.trim();
    if (durationDays.trim()) patientContext.duration_days = Number(durationDays) || durationDays.trim();
    if (underlying.trim()) patientContext.underlying = underlying.trim();

    try {
      const created = await apiFetch<SymptomCaseItem>("/api/cases", {
        method: "POST",
        body: JSON.stringify({
          symptom_text: textToSend,
          input_mode: overrideMode || inputMode,
          patient_context: Object.keys(patientContext).length > 0 ? patientContext : null,
        }),
      });
      setSymptomText("");
      setInputMode("text");
      setCases((prev) => [created, ...prev]);
      setSelectedCase(created);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "ไม่สามารถส่งอาการเพื่อวิเคราะห์ได้";
      setError(
        msg.includes("fetch failed")
          ? "เชื่อมต่อ Backend (พอร์ต 8000) ไม่ได้ กรุณาตรวจสอบว่า Backend และ PostgreSQL กำลังรันอยู่"
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitFollowupReply = async (
    overrideReply?: string,
    overrideMode?: "text" | "voice",
    forceFinalize = false
  ) => {
    if (!selectedCase || replying) return;
    if (replyVoice.isListening) replyVoice.stopListening();

    const textToSend = (
      overrideReply ?? `${replyText.trim()} ${replyVoice.interimTranscript.trim()}`
    ).trim();
    if (!textToSend) return;

    setReplying(true);
    setError(null);
    try {
      const updated = await apiFetch<SymptomCaseItem>(
        `/api/cases/${selectedCase.id}/messages`,
        {
          method: "POST",
          body: JSON.stringify({
            content: textToSend,
            input_mode: overrideMode || replyMode,
            force_finalize: forceFinalize,
          }),
        }
      );
      setReplyText("");
      setReplyMode("text");
      setCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelectedCase(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ส่งคำตอบเพิ่มเติมไม่สำเร็จ");
    } finally {
      setReplying(false);
    }
  };

  const handleForceFinalize = async () => {
    if (!selectedCase || replying) return;
    setReplying(true);
    setError(null);
    try {
      const updated = await apiFetch<SymptomCaseItem>(
        `/api/cases/${selectedCase.id}/finalize-interview`,
        { method: "POST" }
      );
      setCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelectedCase(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถสรุปผลได้");
    } finally {
      setReplying(false);
    }
  };

  const latestFollowupMessage = selectedCase?.messages
    .slice()
    .reverse()
    .find((m) => m.sender_role === "assistant" && m.is_followup_question);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 max-w-7xl mx-auto w-full px-4 sm:px-6 py-5">
      {/* Left: My Symptom Cases History */}
      <section className="lg:col-span-4 flex flex-col bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden max-h-[calc(100vh-110px)]">
        <div className="px-4 py-3.5 border-b border-slate-200/80 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">ประวัติเคสอาการ</h2>
            <p className="text-[11px] text-slate-500">
              {currentUser?.role === "patient"
                ? "เคสของคุณ การซักประวัติ และคำวินิจฉัยแพทย์"
                : `แสดงเคสทั้งหมดในระบบ (${cases.length})`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedCase(null)}
            className="px-2.5 py-1.5 rounded-lg bg-clinical-700 hover:bg-clinical-800 text-white text-xs font-semibold transition-colors"
          >
            + บอกอาการใหม่
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loadingCases && cases.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-clinical-700" />
              <span>กำลังโหลดประวัติ...</span>
            </div>
          ) : cases.length === 0 ? (
            <div className="rounded-xl bg-surface-canvas border border-slate-200/80 p-5 text-center text-xs text-slate-500">
              ยังไม่มีประวัติเคส ลองพิมพ์หรือพูดเล่าอาการด้านขวาได้เลย
            </div>
          ) : (
            cases.map((c) => {
              const badge = statusBadge(c.status);
              const isSelected = selectedCase?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCase(c);
                    setError(null);
                  }}
                  className={`w-full text-left rounded-xl border p-3 transition-all ${
                    isSelected
                      ? "border-clinical-600 bg-clinical-50/50 shadow-xs"
                      : "border-slate-200/80 bg-white hover:border-clinical-500/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${badge.cls}`}
                    >
                      {c.needs_followup && (
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-pulse" />
                      )}
                      {badge.text}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {c.input_mode === "voice" ? "🎙️ เสียง" : "⌨️ ข้อความ"}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-800 line-clamp-2 leading-relaxed">
                    {c.symptom_text}
                  </p>
                  {c.needs_followup ? (
                    <p className="mt-1.5 text-[11px] text-teal-800 font-semibold">
                      รอคุณตอบคำถามเพิ่มเติมจาก MedGemma 2...
                    </p>
                  ) : c.latest_ai_prediction?.predicted_disease ? (
                    <p className="mt-1.5 text-[11px] text-clinical-800 font-semibold truncate">
                      AI: {c.latest_ai_prediction.predicted_disease}
                      {c.latest_ai_prediction.predicted_icd10
                        ? ` (${c.latest_ai_prediction.predicted_icd10})`
                        : ""}
                    </p>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right: Symptom Intake + Multi-Turn Follow-up Interview + Assessment */}
      <section className="lg:col-span-8 flex flex-col gap-5">
        {/* New Case Intake Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-clinical-700 text-white flex items-center justify-center">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  บอกอาการของคุณให้ MedGemma 2 ช่วยวิเคราะห์
                </h2>
                <p className="text-xs text-slate-500">
                  หากข้อมูลเบื้องต้นยังไม่เพียงพอ MedGemma 2 จะถามคำถามซักประวัติเพิ่มเติมจนกว่าจะมั่นใจก่อนสรุปโรค
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={submitting}
                onClick={newCaseVoice.toggleListening}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                  newCaseVoice.isListening
                    ? "bg-rose-600 text-white ring-4 ring-rose-500/20"
                    : "bg-clinical-50 text-clinical-800 border border-clinical-200 hover:bg-clinical-100"
                }`}
              >
                {newCaseVoice.isListening ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>หยุดรับเสียง</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span>พูดบอกอาการ ({newCaseVoice.voiceLang === "th-TH" ? "ไทย" : "EN"})</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  newCaseVoice.setVoiceLang(
                    newCaseVoice.voiceLang === "th-TH" ? "en-US" : "th-TH"
                  )
                }
                className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                {newCaseVoice.voiceLang === "th-TH" ? "TH" : "EN"}
              </button>
            </div>
          </div>

          {newCaseVoice.error && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {newCaseVoice.error}
              </span>
              <button type="button" onClick={newCaseVoice.clearError}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {newCaseVoice.isListening && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-900">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600 animate-ping shrink-0" />
                <span className="font-semibold shrink-0">กำลังรับเสียง:</span>
                <span className="truncate italic">
                  {newCaseVoice.interimTranscript || "พูดเล่าอาการของคุณได้เลย..."}
                </span>
              </div>
              <button
                type="button"
                onClick={newCaseVoice.stopListening}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
              >
                หยุด
              </button>
            </div>
          )}

          {error && (
            <div className="mb-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          {/* Optional Patient Context */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3">
            <input
              type="number"
              min={0}
              max={120}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="อายุ (ปี)"
              className="rounded-xl border border-slate-200 bg-surface-canvas px-3 py-1.5 text-xs focus:bg-white focus:outline-none focus:border-clinical-600"
            />
            <select
              value={sex}
              onChange={(e) => setSex(e.target.value)}
              className="rounded-xl border border-slate-200 bg-surface-canvas px-3 py-1.5 text-xs focus:bg-white focus:outline-none focus:border-clinical-600"
            >
              <option value="">เพศ (ไม่ระบุ)</option>
              <option value="female">หญิง</option>
              <option value="male">ชาย</option>
              <option value="other">อื่นๆ</option>
            </select>
            <input
              type="number"
              min={0}
              max={365}
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              placeholder="เป็นมากี่วัน"
              className="rounded-xl border border-slate-200 bg-surface-canvas px-3 py-1.5 text-xs focus:bg-white focus:outline-none focus:border-clinical-600"
            />
            <input
              type="text"
              value={underlying}
              onChange={(e) => setUnderlying(e.target.value)}
              placeholder="โรคประจำตัว (ถ้ามี)"
              className="rounded-xl border border-slate-200 bg-surface-canvas px-3 py-1.5 text-xs focus:bg-white focus:outline-none focus:border-clinical-600"
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitSymptom();
            }}
          >
            <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-surface-canvas px-3 py-2.5 focus-within:border-clinical-600 focus-within:bg-white transition-all">
              <button
                type="button"
                onClick={newCaseVoice.toggleListening}
                disabled={submitting}
                aria-label={newCaseVoice.isListening ? "Stop dictation" : "Start dictation"}
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  newCaseVoice.isListening
                    ? "bg-rose-600 text-white animate-pulse"
                    : "bg-white border border-slate-200 text-slate-700 hover:text-clinical-700"
                }`}
              >
                {newCaseVoice.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <textarea
                rows={2}
                value={symptomText}
                onChange={(e) => setSymptomText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void submitSymptom();
                  }
                }}
                disabled={submitting}
                placeholder="พิมพ์หรือกดไมค์พูดเล่าอาการ เช่น เจ็บคอ, ปวดหัว หรือเล่าอาการละเอียด..."
                className="flex-1 resize-none bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none py-1"
              />

              <button
                type="submit"
                disabled={submitting || !(symptomText.trim() || newCaseVoice.interimTranscript.trim())}
                className="inline-flex items-center gap-1.5 rounded-xl bg-clinical-700 hover:bg-clinical-800 text-white px-4 py-2.5 text-xs font-semibold shadow-sm transition-colors disabled:opacity-45 shrink-0"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <SendHorizontal className="w-4 h-4" />
                )}
                <span>ส่งอาการ</span>
              </button>
            </div>
          </form>

          {!newCaseVoice.isSupported && (
            <p className="mt-2 text-[11px] text-slate-400">
              หมายเหตุ: หากใช้ไมโครโฟน แนะนำเปิดผ่าน Google Chrome หรือ Microsoft Edge
            </p>
          )}

          {/* Quick Example Symptoms */}
          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-clinical-700" />
              <span>ตัวอย่างอาการทดลองส่งด่วน:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {SYMPTOM_EXAMPLES.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitSymptom(ex.query, "text")}
                  className="text-left text-xs px-3 py-1.5 rounded-full bg-surface-subtle hover:bg-clinical-50 border border-slate-200 hover:border-clinical-300 text-slate-700 hover:text-clinical-900 transition-colors"
                >
                  <span className="font-semibold text-clinical-800 mr-1">[{ex.tag}]</span>
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Loading State */}
        {(submitting || replying) && (
          <div className="rounded-2xl bg-white border border-clinical-200 p-5 shadow-xs flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-clinical-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-clinical-900">
                MedGemma 2 กำลังวิเคราะห์ข้อมูล...
              </p>
              <p className="text-xs text-slate-500">
                กำลังประเมินความเพียงพอของอาการและเปรียบเทียบกับแนวทางเวชปฏิบัติ (RAG)
              </p>
            </div>
          </div>
        )}

        {/* Selected Case Detail: Multi-Turn Follow-up Interview + Final Assessment */}
        {selectedCase && (
          <div className="space-y-4">
            {/* Active Follow-Up Interview Card OR Multi-turn History */}
            {(selectedCase.needs_followup || selectedCase.messages.length > 2) && (
              <div className="rounded-2xl bg-white border border-teal-200/90 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 bg-teal-50/70 border-b border-teal-200/70 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageCircleQuestion className="w-4 h-4 text-teal-800" />
                    <h3 className="text-sm font-bold text-teal-950">
                      {selectedCase.needs_followup
                        ? "ซักประวัติอาการเพิ่มเติมกับ MedGemma 2"
                        : `ประวัติการซักถามอาการ (${selectedCase.messages.length} ข้อความ)`}
                    </h3>
                  </div>

                  {selectedCase.needs_followup && latestFollowupMessage?.confidence !== null && latestFollowupMessage?.confidence !== undefined && (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-teal-900 font-medium">
                        ความมั่นใจปัจจุบัน:{" "}
                        <strong>{Math.round(latestFollowupMessage.confidence * 100)}%</strong>
                      </span>
                      <div className="w-20 h-2 rounded-full bg-teal-200/70 overflow-hidden">
                        <div
                          className="h-full bg-teal-700 rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, Math.round(latestFollowupMessage.confidence * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Conversation Thread */}
                <div className="p-5 space-y-4 max-h-[420px] overflow-y-auto bg-surface-canvas/50">
                  {selectedCase.messages.map((msg) => {
                    if (msg.sender_role === "patient") {
                      return (
                        <div key={msg.id} className="flex justify-end gap-2.5">
                          <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-clinical-700 text-white px-4 py-2.5 shadow-xs">
                            <p className="text-sm whitespace-pre-wrap leading-relaxed">
                              {msg.content}
                            </p>
                            <p className="mt-1 text-[10px] text-clinical-100 text-right">
                              {msg.input_mode === "voice" ? "🎙️ พูดตอบ" : "⌨️ พิมพ์ตอบ"}
                            </p>
                          </div>
                          <div className="w-7 h-7 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                            <User className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      );
                    }

                    // In completed state, skip rendering duplicate final diagnosis inside thread if already shown in Final Assessment Card below
                    if (!selectedCase.needs_followup && !msg.is_followup_question) {
                      return null;
                    }

                    return (
                      <div key={msg.id} className="flex items-start gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0 mt-0.5">
                          <HelpCircle className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm bg-white border border-slate-200 px-4 py-3 shadow-xs">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[11px] font-bold text-teal-900">
                              MedGemma 2 · คำถามซักประวัติเพิ่มเติม
                            </span>
                            {ttsSupported && (
                              <button
                                type="button"
                                onClick={() => handleSpeak(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-clinical-800"
                              >
                                {speakingId === msg.id ? (
                                  <VolumeX className="w-3.5 h-3.5" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" />
                                )}
                                <span>{speakingId === msg.id ? "หยุด" : "ฟังคำถาม"}</span>
                              </button>
                            )}
                          </div>
                          <div className="clinical-prose text-xs">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {msg.content}
                            </ReactMarkdown>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={replyEndRef} />
                </div>

                {/* Inline Reply Composer when AI needs more info */}
                {selectedCase.needs_followup && (
                  <div className="p-4 bg-white border-t border-slate-200 space-y-3">
                    {latestFollowupMessage &&
                      latestFollowupMessage.quick_replies.length > 0 && (
                        <div>
                          <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                            ตัวเลือกตอบด่วน (คลิกเพื่อส่งทันที หรือพิมพ์/พูดตอบเองด้านล่าง):
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {latestFollowupMessage.quick_replies.map((qr, idx) => (
                              <button
                                key={idx}
                                type="button"
                                disabled={replying}
                                onClick={() => void submitFollowupReply(qr, "text")}
                                className="text-xs px-3 py-1.5 rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-950 font-medium transition-colors disabled:opacity-50"
                              >
                                {qr}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                    {replyVoice.isListening && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-900">
                        <span className="truncate">
                          🎙️ กำลังฟังคำตอบ:{" "}
                          <em className="italic">
                            {replyVoice.interimTranscript || "พูดตอบคำถามได้เลย..."}
                          </em>
                        </span>
                        <button
                          type="button"
                          onClick={replyVoice.stopListening}
                          className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-semibold shrink-0"
                        >
                          หยุด
                        </button>
                      </div>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void submitFollowupReply();
                      }}
                      className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2"
                    >
                      <div className="flex-1 flex items-end gap-2 rounded-xl border border-slate-300 bg-surface-canvas px-3 py-2 focus-within:border-clinical-600 focus-within:bg-white">
                        <button
                          type="button"
                          onClick={replyVoice.toggleListening}
                          disabled={replying}
                          aria-label="Speak follow-up reply"
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            replyVoice.isListening
                              ? "bg-rose-600 text-white animate-pulse"
                              : "bg-white border border-slate-200 text-slate-700 hover:text-clinical-700"
                          }`}
                        >
                          {replyVoice.isListening ? (
                            <MicOff className="w-4 h-4" />
                          ) : (
                            <Mic className="w-4 h-4" />
                          )}
                        </button>

                        <textarea
                          rows={2}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void submitFollowupReply();
                            }
                          }}
                          disabled={replying}
                          placeholder="พิมพ์หรือพูดตอบคำถามของ MedGemma 2 เช่น เป็นมา 2 วัน มีไข้สูง ปวดตัว..."
                          className="flex-1 resize-none bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none py-0.5"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="submit"
                          disabled={
                            replying ||
                            !(replyText.trim() || replyVoice.interimTranscript.trim())
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-clinical-700 hover:bg-clinical-800 text-white px-4 py-2.5 text-xs font-semibold shadow-sm disabled:opacity-45"
                        >
                          {replying ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <SendHorizontal className="w-4 h-4" />
                          )}
                          <span>ตอบกลับ</span>
                        </button>

                        <button
                          type="button"
                          disabled={replying}
                          onClick={() => void handleForceFinalize()}
                          title="ข้ามคำถามเพิ่มเติมและให้ AI สรุปผลจากข้อมูลที่มีอยู่ทันที"
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2.5 text-xs font-semibold disabled:opacity-45"
                        >
                          <FastForward className="w-3.5 h-3.5" />
                          <span>สรุปผลเลย</span>
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* Patient Initial Symptom Summary (when single-turn case) */}
            {!selectedCase.needs_followup && selectedCase.messages.length <= 2 && (
              <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    อาการที่แจ้งไว้ ·{" "}
                    {selectedCase.input_mode === "voice" ? "บันทึกด้วยเสียง" : "พิมพ์ข้อความ"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(selectedCase.created_at).toLocaleString("th-TH")}
                  </span>
                </div>
                <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">
                  {selectedCase.symptom_text}
                </p>
              </div>
            )}

            {/* Final MedGemma 2 Assessment (once confident) */}
            {selectedCase.latest_ai_prediction && (
              <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
                {selectedCase.latest_ai_prediction.red_flags_detected && (
                  <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-900">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">ตรวจพบสัญญาณเตือนอันตราย (Red Flag)</p>
                      <p className="mt-0.5">
                        หากมีอาการรุนแรง เจ็บแน่นหน้าอก หายใจลำบาก หรือซึม กรุณาโทร 1669 หรือไปห้องฉุกเฉินทันที
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-clinical-800">
                        ผลการวิเคราะห์สรุปโดย MedGemma 2
                      </span>
                      {selectedCase.latest_ai_prediction.confidence_score !== null &&
                        selectedCase.latest_ai_prediction.confidence_score !== undefined && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-900">
                            ความมั่นใจ {Math.round(selectedCase.latest_ai_prediction.confidence_score * 100)}%
                          </span>
                        )}
                      {selectedCase.latest_ai_prediction.rag_version_name && (
                        <span className="px-2 py-0.5 rounded-md bg-clinical-50 border border-clinical-200 text-[10px] font-semibold text-clinical-900">
                          RAG: {selectedCase.latest_ai_prediction.rag_version_name}
                        </span>
                      )}
                    </div>
                    {selectedCase.latest_ai_prediction.predicted_disease && (
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        โรค/ภาวะที่คาดการณ์อันดับ 1: {selectedCase.latest_ai_prediction.predicted_disease}
                        {selectedCase.latest_ai_prediction.predicted_icd10 && (
                          <span className="ml-2 px-2 py-0.5 rounded bg-slate-100 text-xs font-mono text-slate-700">
                            {selectedCase.latest_ai_prediction.predicted_icd10}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  {ttsSupported && (
                    <button
                      type="button"
                      onClick={() =>
                        handleSpeak(
                          selectedCase.latest_ai_prediction!.id,
                          selectedCase.latest_ai_prediction!.raw_answer_markdown
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        speakingId === selectedCase.latest_ai_prediction.id
                          ? "bg-clinical-700 text-white border-clinical-700"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-clinical-50"
                      }`}
                    >
                      {speakingId === selectedCase.latest_ai_prediction.id ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" />
                          <span>หยุดฟัง</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>ฟังเสียงคำตอบ</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="clinical-prose">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {selectedCase.latest_ai_prediction.raw_answer_markdown}
                  </ReactMarkdown>
                </div>

                <CitationPills citations={selectedCase.latest_ai_prediction.citations} />
              </div>
            )}

            {/* Clinician Diagnoses Feedback */}
            {!selectedCase.needs_followup && (
              <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
                <div className="flex items-center gap-2 mb-3">
                  <UserCheck className="w-4 h-4 text-sky-700" />
                  <h3 className="text-sm font-bold text-slate-900">
                    คำวินิจฉัยจากแพทย์ / เจ้าหน้าที่สาธารณสุข ({selectedCase.clinician_diagnoses.length})
                  </h3>
                </div>

                {selectedCase.clinician_diagnoses.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    เคสนี้อยู่ในคิวรอแพทย์หรือเจ้าหน้าที่สาธารณสุขตรวจสอบ สามารถสลับบทบาทเป็น “แพทย์” หรือ “สาธารณสุข” ที่แถบด้านบนเพื่อทดลองตรวจเคสนี้ได้เลยครับ
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selectedCase.clinician_diagnoses.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-xl bg-sky-50/60 border border-sky-200/80 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-slate-900">
                            {d.clinician_name}{" "}
                            <span className="font-normal text-slate-500">
                              ({roleLabelTh(d.clinician_role_snapshot)})
                            </span>
                          </span>
                          <span className="text-[11px] font-semibold text-sky-900 bg-white px-2 py-0.5 rounded-md border border-sky-200">
                            ความมั่นใจ {d.confidence_level}/5
                          </span>
                        </div>
                        <p className="text-sm font-bold text-sky-950">
                          {d.primary_disease}
                          {d.icd10_code && (
                            <span className="ml-2 text-xs font-mono px-1.5 py-0.5 rounded bg-white text-slate-700 border border-sky-200">
                              {d.icd10_code}
                            </span>
                          )}
                        </p>
                        {d.clinical_notes && (
                          <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                            {d.clinical_notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {selectedCase.ground_truth && (
                  <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold text-emerald-950">
                        ผลวินิจฉัยสรุปสุดท้าย (Ground Truth):{" "}
                        {selectedCase.ground_truth.final_disease}{" "}
                        {selectedCase.ground_truth.final_icd10 &&
                          `(${selectedCase.ground_truth.final_icd10})`}
                      </p>
                      {selectedCase.ground_truth.notes && (
                        <p className="text-emerald-800 mt-0.5">
                          {selectedCase.ground_truth.notes}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
