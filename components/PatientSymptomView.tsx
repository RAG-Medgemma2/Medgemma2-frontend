"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Mic,
  MicOff,
  SendHorizontal,
  Sparkles,
  Square,
  Stethoscope,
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
  onRequireLogin: () => void;
}

const SYMPTOM_EXAMPLES = [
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
  {
    tag: "English",
    label: "Throbbing one-sided headache with nausea and light sensitivity",
    query: "I have a throbbing headache on one side with nausea and sensitivity to light for 6 hours. What could it be?",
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
  onRequireLogin,
}: PatientSymptomViewProps) {
  const [cases, setCases] = useState<SymptomCaseItem[]>([]);
  const [selectedCase, setSelectedCase] = useState<SymptomCaseItem | null>(null);
  const [loadingCases, setLoadingCases] = useState(false);

  const [symptomText, setSymptomText] = useState("");
  const [inputMode, setInputMode] = useState<"text" | "voice">("text");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("");
  const [durationDays, setDurationDays] = useState("");
  const [underlying, setUnderlying] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsSupported, setTtsSupported] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleVoiceTranscript = useCallback((transcript: string) => {
    setInputMode("voice");
    setSymptomText((prev) => {
      const sep = prev.trim().length > 0 ? " " : "";
      return `${prev.trim()}${sep}${transcript}`.trim();
    });
  }, []);

  const {
    isSupported: voiceSupported,
    isListening,
    voiceLang,
    interimTranscript,
    error: voiceError,
    toggleListening,
    stopListening,
    setVoiceLang,
    clearError: clearVoiceError,
  } = useVoiceInput({
    initialLang: "th-TH",
    onFinalTranscript: handleVoiceTranscript,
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
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (isListening) stopListening();

    const textToSend = (
      overrideText ?? `${symptomText.trim()} ${interimTranscript.trim()}`
    ).trim();
    if (!textToSend || submitting) return;

    setSubmitting(true);
    setError(null);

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
      setError(err instanceof Error ? err.message : "ไม่สามารถส่งอาการเพื่อวิเคราะห์ได้");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 max-w-7xl mx-auto w-full px-4 sm:px-6 py-5">
      {/* Left: My Symptom Cases History */}
      <section className="lg:col-span-4 flex flex-col bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden max-h-[calc(100vh-110px)]">
        <div className="px-4 py-3.5 border-b border-slate-200/80 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">ประวัติเคสอาการ</h2>
            <p className="text-[11px] text-slate-500">
              {currentUser?.role === "patient"
                ? "เคสของคุณและคำวินิจฉัยจากแพทย์/สธ."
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
                  onClick={() => setSelectedCase(c)}
                  className={`w-full text-left rounded-xl border p-3 transition-all ${
                    isSelected
                      ? "border-clinical-600 bg-clinical-50/50 shadow-xs"
                      : "border-slate-200/80 bg-white hover:border-clinical-500/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${badge.cls}`}
                    >
                      {badge.text}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {c.input_mode === "voice" ? "🎙️ เสียง" : "⌨️ ข้อความ"}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-800 line-clamp-2 leading-relaxed">
                    {c.symptom_text}
                  </p>
                  {c.latest_ai_prediction?.predicted_disease && (
                    <p className="mt-1.5 text-[11px] text-clinical-800 font-semibold truncate">
                      AI: {c.latest_ai_prediction.predicted_disease}
                      {c.latest_ai_prediction.predicted_icd10
                        ? ` (${c.latest_ai_prediction.predicted_icd10})`
                        : ""}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right: Symptom Intake + Assessment Detail */}
      <section className="lg:col-span-8 flex flex-col gap-5">
        {/* Intake Form Card */}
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
                  พิมพ์หรือพูดบอกอาการ ระบบจะส่งวิเคราะห์ด้วย MedGemma 2 + RAG และส่งต่อเข้าคิวให้แพทย์/สาธารณสุขตรวจวินิจฉัย
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={submitting}
                onClick={toggleListening}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isListening
                    ? "bg-rose-600 text-white ring-4 ring-rose-500/20"
                    : "bg-clinical-50 text-clinical-800 border border-clinical-200 hover:bg-clinical-100"
                }`}
              >
                {isListening ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>หยุดรับเสียง</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span>พูดบอกอาการ ({voiceLang === "th-TH" ? "ไทย" : "EN"})</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setVoiceLang(voiceLang === "th-TH" ? "en-US" : "th-TH")}
                className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                {voiceLang === "th-TH" ? "TH" : "EN"}
              </button>
            </div>
          </div>

          {voiceError && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {voiceError}
              </span>
              <button type="button" onClick={clearVoiceError}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isListening && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-900">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600 animate-ping shrink-0" />
                <span className="font-semibold shrink-0">กำลังรับเสียง:</span>
                <span className="truncate italic">
                  {interimTranscript || "พูดเล่าอาการของคุณได้เลย..."}
                </span>
              </div>
              <button
                type="button"
                onClick={stopListening}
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
                onClick={toggleListening}
                disabled={submitting}
                aria-label={isListening ? "Stop dictation" : "Start dictation"}
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  isListening
                    ? "bg-rose-600 text-white animate-pulse"
                    : "bg-white border border-slate-200 text-slate-700 hover:text-clinical-700"
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <textarea
                ref={textareaRef}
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
                placeholder="พิมพ์หรือกดไมค์พูดเล่าอาการ เช่น มีไข้สูง ปวดกระบอกตา คลื่นไส้มา 3 วัน..."
                className="flex-1 resize-none bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none py-1"
              />

              <button
                type="submit"
                disabled={submitting || !(symptomText.trim() || interimTranscript.trim())}
                className="inline-flex items-center gap-1.5 rounded-xl bg-clinical-700 hover:bg-clinical-800 text-white px-4 py-2.5 text-xs font-semibold shadow-sm transition-colors disabled:opacity-45 shrink-0"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <SendHorizontal className="w-4 h-4" />
                )}
                <span>วิเคราะห์อาการ</span>
              </button>
            </div>
          </form>

          {!voiceSupported && (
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
        {submitting && (
          <div className="rounded-2xl bg-white border border-clinical-200 p-5 shadow-xs flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-clinical-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-clinical-900">
                MedGemma 2 กำลังวิเคราะห์ข้อมูล...
              </p>
              <p className="text-xs text-slate-500">
                กำลังค้นหาคลังแนวทางเวชปฏิบัติ (RAG) และบันทึกเคสเข้าคิวแพทย์
              </p>
            </div>
          </div>
        )}

        {/* Selected Case Assessment & Clinician Feedback */}
        {selectedCase && (
          <div className="space-y-4">
            {/* Patient Symptom Card */}
            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  อาการที่แจ้งไว้ · {selectedCase.input_mode === "voice" ? "บันทึกด้วยเสียง" : "พิมพ์ข้อความ"}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(selectedCase.created_at).toLocaleString("th-TH")}
                </span>
              </div>
              <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">
                {selectedCase.symptom_text}
              </p>
              {selectedCase.patient_context &&
                Object.keys(selectedCase.patient_context).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.entries(selectedCase.patient_context).map(([k, v]) => (
                      <span
                        key={k}
                        className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium"
                      >
                        {k}: {String(v)}
                      </span>
                    ))}
                  </div>
                )}
            </div>

            {/* MedGemma 2 Assessment */}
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
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-clinical-800">
                        ผลการวิเคราะห์เบื้องต้นโดย MedGemma 2
                      </span>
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
            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
              <div className="flex items-center gap-2 mb-3">
                <UserCheck className="w-4 h-4 text-sky-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  คำวินิจฉัยจากแพทย์ / เจ้าหน้าที่สาธารณสุข ({selectedCase.clinician_diagnoses.length})
                </h3>
              </div>

              {selectedCase.clinician_diagnoses.length === 0 ? (
                <p className="text-xs text-slate-500">
                  เคสนี้อยู่ในคิวรอแพทย์หรือเจ้าหน้าที่สาธารณสุขตรวจสอบ หากต้องการทดลองตรวจเคสนี้ สามารถสลับบทบาทเป็น “แพทย์” หรือ “สาธารณสุข” ที่มุมขวาบนได้เลยครับ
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
          </div>
        )}
      </section>
    </div>
  );
}
