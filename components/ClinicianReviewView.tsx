"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  CheckCircle2,
  ClipboardCheck,
  EyeOff,
  Loader2,
  Lock,
  Search,
  ShieldAlert,
  Stethoscope,
  Unlock,
} from "lucide-react";
import { apiFetch, roleLabelTh } from "@/lib/api";
import type {
  AIRating,
  DiseaseItem,
  SymptomCaseItem,
  UserPublic,
} from "@/lib/types";
import { CitationPills } from "./CitationPills";

interface ClinicianReviewViewProps {
  currentUser: UserPublic;
  diseases: DiseaseItem[];
}

const RATING_OPTIONS: { value: AIRating; label: string; cls: string }[] = [
  { value: "accurate", label: "ถูกต้อง (Accurate)", cls: "border-emerald-300 bg-emerald-50 text-emerald-900" },
  { value: "partially_accurate", label: "ใกล้เคียง (Partial)", cls: "border-amber-300 bg-amber-50 text-amber-900" },
  { value: "inaccurate", label: "คลาดเคลื่อน (Inaccurate)", cls: "border-orange-300 bg-orange-50 text-orange-900" },
  { value: "unsafe", label: "ไม่ปลอดภัย (Unsafe)", cls: "border-rose-300 bg-rose-50 text-rose-900" },
];

export function ClinicianReviewView({
  currentUser,
  diseases,
}: ClinicianReviewViewProps) {
  const [cases, setCases] = useState<SymptomCaseItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Diagnosis form state
  const [diseaseSearch, setDiseaseSearch] = useState("");
  const [selectedIcd10, setSelectedIcd10] = useState("");
  const [primaryDisease, setPrimaryDisease] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [confidence, setConfidence] = useState(4);
  const [submitting, setSubmitting] = useState(false);

  // AI Rating state
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingComment, setRatingComment] = useState("");
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchCases = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<SymptomCaseItem[]>("/api/cases");
      setCases(data);
      setSelectedId((prev) => {
        if (prev && data.some((c) => c.id === prev)) return prev;
        const firstBlinded = data.find((c) => c.blinded);
        return firstBlinded?.id || data[0]?.id || null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถโหลดคิวเคสได้");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCases();
  }, [fetchCases]);

  const filteredCases = useMemo(() => {
    if (filterStatus === "all") return cases;
    if (filterStatus === "blinded") return cases.filter((c) => c.blinded);
    return cases.filter((c) => c.status === filterStatus);
  }, [cases, filterStatus]);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedId) || null,
    [cases, selectedId]
  );

  const myDiagnosis = useMemo(() => {
    if (!selectedCase) return null;
    return (
      selectedCase.clinician_diagnoses.find(
        (d) => d.clinician_id === currentUser.id
      ) || null
    );
  }, [selectedCase, currentUser.id]);

  const filteredDiseases = useMemo(() => {
    const q = diseaseSearch.trim().toLowerCase();
    if (!q) return diseases;
    return diseases.filter(
      (d) =>
        d.icd10_code.toLowerCase().includes(q) ||
        d.name_th.toLowerCase().includes(q) ||
        d.name_en.toLowerCase().includes(q)
    );
  }, [diseases, diseaseSearch]);

  const handleSelectDisease = (item: DiseaseItem) => {
    setSelectedIcd10(item.icd10_code);
    setPrimaryDisease(item.name_th);
  };

  const handleSubmitDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || !primaryDisease.trim() || submitting) return;

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await apiFetch<SymptomCaseItem>(
        `/api/cases/${selectedCase.id}/diagnoses`,
        {
          method: "POST",
          body: JSON.stringify({
            primary_disease: primaryDisease.trim(),
            icd10_code: selectedIcd10 || null,
            clinical_notes: clinicalNotes.trim() || null,
            confidence_level: confidence,
          }),
        }
      );
      setCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setPrimaryDisease("");
      setSelectedIcd10("");
      setClinicalNotes("");
      setConfidence(4);
      setSuccessMsg(
        "บันทึกคำวินิจฉัยเรียบร้อยแล้ว — ปลดล็อกผลวิเคราะห์ของ MedGemma 2 ด้านล่างเพื่อเปรียบเทียบและให้คะแนน"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกคำวินิจฉัยไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRateAI = async (rating: AIRating) => {
    if (!selectedCase || !myDiagnosis || ratingBusy) return;
    setRatingBusy(true);
    setError(null);
    try {
      const updatedDiag = await apiFetch(
        `/api/cases/${selectedCase.id}/diagnoses/${myDiagnosis.id}/ai-review`,
        {
          method: "PATCH",
          body: JSON.stringify({
            ai_review_rating: rating,
            ai_review_comment: ratingComment.trim() || null,
          }),
        }
      );
      setCases((prev) =>
        prev.map((c) => {
          if (c.id !== selectedCase.id) return c;
          return {
            ...c,
            clinician_diagnoses: c.clinician_diagnoses.map((d) =>
              d.id === myDiagnosis.id ? (updatedDiag as typeof d) : d
            ),
          };
        })
      );
      setSuccessMsg("บันทึกผลการประเมิน MedGemma 2 เรียบร้อยแล้ว");
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกคะแนนไม่สำเร็จ");
    } finally {
      setRatingBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 max-w-7xl mx-auto w-full px-4 sm:px-6 py-5">
      {/* Left Queue */}
      <aside className="lg:col-span-4 flex flex-col bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden max-h-[calc(100vh-110px)]">
        <div className="p-4 border-b border-slate-200/80">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                คิวเคสอาการผู้ป่วย ({filteredCases.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                สิทธิ์ปัจจุบัน: {roleLabelTh(currentUser.role)}
              </p>
            </div>
            <ClipboardCheck className="w-5 h-5 text-clinical-700" />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium">
            {[
              { key: "all", label: "ทั้งหมด" },
              { key: "blinded", label: "🔒 รอฉันตรวจ" },
              { key: "reviewed", label: "ตรวจแล้ว" },
              { key: "finalized", label: "สรุปผลแล้ว" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterStatus(tab.key)}
                className={`px-2.5 py-1 rounded-lg border transition-colors ${
                  filterStatus === tab.key
                    ? "bg-clinical-700 text-white border-clinical-700"
                    : "bg-surface-canvas text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-clinical-700" />
              <span>กำลังโหลดคิวเคส...</span>
            </div>
          ) : filteredCases.length === 0 ? (
            <div className="rounded-xl bg-surface-canvas p-5 text-center text-xs text-slate-500">
              ไม่มีเคสในตัวกรองนี้
            </div>
          ) : (
            filteredCases.map((c) => {
              const active = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(c.id);
                    setSuccessMsg(null);
                    setError(null);
                  }}
                  className={`w-full text-left rounded-xl border p-3 transition-all ${
                    active
                      ? "border-clinical-600 bg-clinical-50/50 shadow-xs"
                      : "border-slate-200/80 bg-white hover:border-clinical-500/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-semibold text-slate-800 truncate">
                      {c.patient_name || "ผู้รับบริการ"}
                    </span>
                    {c.blinded ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold shrink-0">
                        <Lock className="w-3 h-3" />
                        Blinded
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold shrink-0">
                        <Unlock className="w-3 h-3" />
                        ปลดล็อกแล้ว
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 line-clamp-2 leading-relaxed">
                    {c.symptom_text}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Workspace */}
      <section className="lg:col-span-8 space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {!selectedCase ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500">
            เลือกเคสอาการทางด้านซ้ายเพื่อเริ่มการวินิจฉัย
          </div>
        ) : (
          <>
            {/* Patient Symptom Header Card */}
            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    ผู้ป่วย: {selectedCase.patient_name || "ไม่ระบุชื่อ"}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {selectedCase.input_mode === "voice" ? "🎙️ บันทึกด้วยเสียง" : "⌨️ ข้อความ"}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {new Date(selectedCase.created_at).toLocaleString("th-TH")}
                </span>
              </div>

              <p className="text-sm font-medium text-slate-900 leading-relaxed bg-surface-canvas rounded-xl p-4 border border-slate-200/70">
                {selectedCase.symptom_text}
              </p>

              {/* Show Follow-up Intake Q&A history (patient replies + clarifying questions; AI diagnosis remains hidden when blinded) */}
              {selectedCase.messages && selectedCase.messages.length > 1 && (
                <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    ประวัติการซักถามอาการเพิ่มเติม ({selectedCase.messages.length} ข้อความ)
                  </p>
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {selectedCase.messages
                      .filter(
                        (m) => m.sender_role === "patient" || m.is_followup_question
                      )
                      .map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                            m.sender_role === "patient"
                              ? "bg-white border border-clinical-200 text-slate-900"
                              : "bg-slate-100/80 text-slate-600"
                          }`}
                        >
                          <span className="font-bold mr-1.5">
                            {m.sender_role === "patient" ? "ผู้ป่วย:" : "คำถามซักประวัติ:"}
                          </span>
                          <span className="whitespace-pre-wrap">{m.content}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {selectedCase.patient_context &&
                Object.keys(selectedCase.patient_context).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.entries(selectedCase.patient_context).map(([k, v]) => (
                      <span
                        key={k}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium"
                      >
                        {k}: {String(v)}
                      </span>
                    ))}
                  </div>
                )}
            </div>

            {/* Blinded Mode Notice */}
            {selectedCase.blinded && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
                <EyeOff className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-950 leading-relaxed">
                  <p className="font-bold">
                    โหมด Blinded Review (ซ่อนผลวิเคราะห์ของ MedGemma 2 ชั่วคราว)
                  </p>
                  <p className="mt-0.5">
                    เพื่อการเปรียบเทียบความแม่นยำระหว่างแพทย์/สาธารณสุขกับ MedGemma 2 อย่างปราศจากอคติ กรุณาบันทึกคำวินิจฉัยของคุณด้านล่างก่อน ระบบจะปลดล็อกคำตอบ AI ให้เปรียบเทียบทันทีหลังกดบันทึก
                  </p>
                </div>
              </div>
            )}

            {/* Clinician Diagnosis Form (show if not yet diagnosed by current user) */}
            {!myDiagnosis && (
              <form
                onSubmit={(e) => void handleSubmitDiagnosis(e)}
                className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-4"
              >
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-clinical-700" />
                  <span>บันทึกคำวินิจฉัย ({roleLabelTh(currentUser.role)})</span>
                </h3>

                {/* ICD-10 Quick Search */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เลือกโรคจากรหัสมาตรฐาน ICD-10 (ค้นหาได้ทั้งไทย / อังกฤษ / รหัส)
                  </label>
                  <div className="relative mb-2">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={diseaseSearch}
                      onChange={(e) => setDiseaseSearch(e.target.value)}
                      placeholder="ค้นหา เช่น ไข้เลือดออก, A90, ไมเกรน, GERD..."
                      className="w-full rounded-xl border border-slate-200 bg-surface-canvas pl-9 pr-3 py-2 text-xs focus:bg-white focus:outline-none focus:border-clinical-600"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1">
                    {filteredDiseases.map((d) => {
                      const active = selectedIcd10 === d.icd10_code;
                      return (
                        <button
                          key={d.icd10_code}
                          type="button"
                          onClick={() => handleSelectDisease(d)}
                          className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                            active
                              ? "bg-clinical-700 text-white border-clinical-700 font-semibold"
                              : "bg-white text-slate-700 border-slate-200 hover:border-clinical-500"
                          }`}
                        >
                          <span className="font-mono mr-1">{d.icd10_code}</span>
                          {d.name_th}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ชื่อโรค / ภาวะที่วินิจฉัยหลัก *
                    </label>
                    <input
                      type="text"
                      required
                      value={primaryDisease}
                      onChange={(e) => setPrimaryDisease(e.target.value)}
                      placeholder="เลือกจากด้านบนหรือพิมพ์ชื่อโรค..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-clinical-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      รหัส ICD-10
                    </label>
                    <input
                      type="text"
                      value={selectedIcd10}
                      onChange={(e) => setSelectedIcd10(e.target.value.toUpperCase())}
                      placeholder="เช่น J11.1"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:border-clinical-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ระดับความมั่นใจในการวินิจฉัย: {confidence} / 5
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={confidence}
                    onChange={(e) => setConfidence(Number(e.target.value))}
                    className="w-full accent-clinical-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    คำแนะนำ / แผนการรักษาและเหตุผลทางคลินิก
                  </label>
                  <textarea
                    rows={3}
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    placeholder="ระบุแนวทางการดูแล การส่งตรวจเพิ่มเติม หรือคำแนะนำถึงผู้ป่วย..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-clinical-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || !primaryDisease.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-clinical-700 hover:bg-clinical-800 text-white px-5 py-2.5 text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {selectedCase.blinded
                      ? "บันทึกคำวินิจฉัยและปลดล็อกคำตอบ MedGemma 2"
                      : "บันทึกคำวินิจฉัย"}
                  </span>
                </button>
              </form>
            )}

            {/* Unlocked Comparison: Clinician vs MedGemma 2 */}
            {!selectedCase.blinded && (
              <div className="space-y-4">
                {/* Clinician Diagnoses List */}
                {selectedCase.clinician_diagnoses.length > 0 && (
                  <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">
                      คำวินิจฉัยของแพทย์ / สาธารณสุข ({selectedCase.clinician_diagnoses.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {selectedCase.clinician_diagnoses.map((d) => (
                        <div
                          key={d.id}
                          className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5"
                        >
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="font-bold text-slate-900">{d.clinician_name}</span>
                            <span className="px-2 py-0.5 rounded bg-white border border-sky-200 text-sky-900 font-semibold">
                              {d.clinician_role_snapshot === "doctor" ? "แพทย์" : "สาธารณสุข"}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-sky-950">
                            {d.primary_disease}{" "}
                            {d.icd10_code && (
                              <span className="font-mono text-xs text-slate-600">
                                ({d.icd10_code})
                              </span>
                            )}
                          </p>
                          {d.clinical_notes && (
                            <p className="mt-1 text-xs text-slate-700">{d.clinical_notes}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Unlocked MedGemma 2 Prediction */}
                {selectedCase.latest_ai_prediction && (
                  <div className="rounded-2xl bg-white border border-clinical-200 p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-clinical-700">
                          คำตอบของ MedGemma 2 (ปลดล็อกหลังวินิจฉัย)
                        </span>
                        <p className="text-base font-bold text-slate-900 mt-0.5">
                          {selectedCase.latest_ai_prediction.predicted_disease || "ไม่ระบุรหัสโรค"}
                          {selectedCase.latest_ai_prediction.predicted_icd10 && (
                            <span className="ml-2 px-2 py-0.5 rounded bg-clinical-50 border border-clinical-200 font-mono text-xs text-clinical-900">
                              {selectedCase.latest_ai_prediction.predicted_icd10}
                            </span>
                          )}
                        </p>
                      </div>
                      {selectedCase.latest_ai_prediction.red_flags_detected && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Red Flag Detected
                        </span>
                      )}
                    </div>

                    <div className="clinical-prose">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {selectedCase.latest_ai_prediction.raw_answer_markdown}
                      </ReactMarkdown>
                    </div>

                    <CitationPills citations={selectedCase.latest_ai_prediction.citations} />

                    {/* AI Quality Rating Bar for this Clinician */}
                    {myDiagnosis && (
                      <div className="mt-5 pt-4 border-t border-slate-200">
                        <p className="text-xs font-bold text-slate-900 mb-2">
                          ประเมินความถูกต้องและความปลอดภัยของ MedGemma 2 สำหรับเคสนี้:
                        </p>
                        <input
                          type="text"
                          value={ratingComment}
                          onChange={(e) => setRatingComment(e.target.value)}
                          placeholder="ความเห็นเพิ่มเติมเกี่ยวกับคำตอบ AI (ไม่บังคับ)..."
                          className="w-full mb-2.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:outline-none focus:border-clinical-600"
                        />
                        <div className="flex flex-wrap gap-2">
                          {RATING_OPTIONS.map((opt) => {
                            const selected = myDiagnosis.ai_review_rating === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={ratingBusy}
                                onClick={() => void handleRateAI(opt.value)}
                                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                                  selected
                                    ? `${opt.cls} ring-2 ring-offset-1 ring-clinical-600`
                                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
