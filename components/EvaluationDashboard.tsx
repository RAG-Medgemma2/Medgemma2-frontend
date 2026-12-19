"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type {
  CaseComparisonRow,
  DiseaseItem,
  EvaluationSummary,
  GroundTruthSource,
  UserPublic,
} from "@/lib/types";

interface EvaluationDashboardProps {
  currentUser: UserPublic;
  diseases: DiseaseItem[];
}

function MatchBadge({ match }: { match?: boolean | null }) {
  if (match === null || match === undefined) {
    return <span className="text-[11px] text-slate-400">—</span>;
  }
  return match ? (
    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
      <Check className="w-3 h-3" />
      ตรง
    </span>
  ) : (
    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 text-[10px] font-bold">
      <X className="w-3 h-3" />
      ไม่ตรง
    </span>
  );
}

export function EvaluationDashboard({
  currentUser,
  diseases,
}: EvaluationDashboardProps) {
  const [summary, setSummary] = useState<EvaluationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rerunningCaseId, setRerunningCaseId] = useState<string | null>(null);

  // Ground Truth Modal State (Admin only)
  const [gtRow, setGtRow] = useState<CaseComparisonRow | null>(null);
  const [gtIcd10, setGtIcd10] = useState("");
  const [gtDisease, setGtDisease] = useState("");
  const [gtSource, setGtSource] = useState<GroundTruthSource>("specialist_consensus");
  const [gtNotes, setGtNotes] = useState("");
  const [savingGt, setSavingGt] = useState(false);

  const isAdmin = currentUser.role === "admin";

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<EvaluationSummary>("/api/evaluation/summary");
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลสรุปความแม่นยำไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  const openGtModal = (row: CaseComparisonRow) => {
    setGtRow(row);
    setGtIcd10(row.final_icd10 || row.doctor_icd10 || row.ai_icd10 || "");
    setGtDisease(row.final_disease || row.doctor_disease || row.ai_disease || "");
    setGtSource((row.ground_truth_source as GroundTruthSource) || "specialist_consensus");
    setGtNotes("");
  };

  const handleSaveGroundTruth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gtRow || !gtDisease.trim()) return;
    setSavingGt(true);
    setError(null);
    try {
      await apiFetch(`/api/cases/${gtRow.case_id}/ground-truth`, {
        method: "PUT",
        body: JSON.stringify({
          final_disease: gtDisease.trim(),
          final_icd10: gtIcd10 || null,
          source: gtSource,
          notes: gtNotes.trim() || null,
        }),
      });
      setGtRow(null);
      setNotice("บันทึกเฉลยสุดท้าย (Ground Truth) และคำนวณสถิติความแม่นยำใหม่แล้ว");
      await fetchSummary();
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึก Ground Truth ไม่สำเร็จ");
    } finally {
      setSavingGt(false);
    }
  };

  const handleRerunAI = async (caseId: string) => {
    setRerunningCaseId(caseId);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/cases/${caseId}/rerun-ai`, { method: "POST" });
      setNotice("รัน MedGemma 2 ซ้ำด้วย RAG Config ปัจจุบันเรียบร้อยแล้ว");
      await fetchSummary();
    } catch (err) {
      setError(err instanceof Error ? err.message : "รัน AI ซ้ำไม่สำเร็จ (ตรวจสอบว่า Ollama ทำงานอยู่)");
    } finally {
      setRerunningCaseId(null);
    }
  };

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center py-20 gap-2 text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-clinical-700" />
        <span>กำลังคำนวณผลเปรียบเทียบความแม่นยำ...</span>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="max-w-4xl mx-auto p-6 text-sm text-rose-700">
        {error || "ไม่สามารถโหลดข้อมูลได้"}
      </div>
    );
  }

  const aiMetric = summary.group_metrics.find((m) => m.group_key === "medgemma");
  const doctorMetric = summary.group_metrics.find((m) => m.group_key === "doctor");
  const phMetric = summary.group_metrics.find((m) => m.group_key === "public_health");

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-clinical-700" />
            <span>สรุปเปรียบเทียบความแม่นยำ: MedGemma 2 vs แพทย์ vs สาธารณสุข</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            เคสทั้งหมด {summary.total_cases} เคส · มีเฉลย Ground Truth แล้ว {summary.finalized_cases} เคส · RAG ปัจจุบัน:{" "}
            <strong className="text-clinical-800">{summary.active_rag_version || "Default"}</strong>{" "}
            ({summary.active_documents_count} เอกสารใช้งานอยู่)
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchSummary()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>รีเฟรชตัวเลข</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Headline KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-clinical-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-clinical-800 font-semibold">
            <span>MedGemma 2 (Active RAG)</span>
            <Sparkles className="w-4 h-4" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {aiMetric?.top1_accuracy ?? 0}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Top-1: {aiMetric?.correct_top1 ?? 0}/{aiMetric?.evaluated_cases ?? 0} เคส · Top-3:{" "}
            <strong className="text-clinical-800">{aiMetric?.top3_accuracy ?? 0}%</strong>
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-sky-800 font-semibold">
            <span>แพทย์ (Doctor · Blinded)</span>
            <Award className="w-4 h-4" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {doctorMetric?.top1_accuracy ?? 0}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            วินิจฉัยตรงเฉลย {doctorMetric?.correct_top1 ?? 0}/{doctorMetric?.evaluated_cases ?? 0} เคส
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-indigo-800 font-semibold">
            <span>สาธารณสุข (Public Health)</span>
            <Award className="w-4 h-4" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {phMetric?.top1_accuracy ?? 0}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            วินิจฉัยตรงเฉลย {phMetric?.correct_top1 ?? 0}/{phMetric?.evaluated_cases ?? 0} เคส
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-700 font-semibold">
            <span>ความสอดคล้อง AI ↔ แพทย์</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {summary.ai_vs_doctor_agreement_rate !== null &&
            summary.ai_vs_doctor_agreement_rate !== undefined
              ? `${summary.ai_vs_doctor_agreement_rate}%`
              : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            เทียบ {summary.ai_vs_doctor_compared} เคส · ตรวจจับ Red Flag {summary.red_flag_cases_detected} เคส
          </p>
        </div>
      </div>

      {/* Visual Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Group Accuracy Bars */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900">
            เปรียบเทียบความแม่นยำ Top-1 Accuracy รายกลุ่ม
          </h3>
          <div className="space-y-3.5">
            {summary.group_metrics.map((m) => {
              const barColor =
                m.group_key === "medgemma"
                  ? "bg-clinical-600"
                  : m.group_key === "doctor"
                  ? "bg-sky-600"
                  : "bg-indigo-500";
              return (
                <div key={m.group_key}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800">{m.label}</span>
                    <span className="font-bold text-slate-900">
                      {m.top1_accuracy}% ({m.correct_top1}/{m.evaluated_cases})
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, m.top1_accuracy)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* AI Safety Rating Breakdown */}
          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-xs font-bold text-slate-700 mb-2">
              ผลประเมินคุณภาพคำตอบ MedGemma 2 โดยแพทย์/สาธารณสุข
            </h4>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { key: "accurate", label: "ถูกต้อง", cls: "bg-emerald-50 text-emerald-900 border-emerald-200" },
                { key: "partially_accurate", label: "ใกล้เคียง", cls: "bg-amber-50 text-amber-900 border-amber-200" },
                { key: "inaccurate", label: "คลาดเคลื่อน", cls: "bg-orange-50 text-orange-900 border-orange-200" },
                { key: "unsafe", label: "อันตราย", cls: "bg-rose-50 text-rose-900 border-rose-200" },
              ].map((item) => (
                <div key={item.key} className={`rounded-xl border p-2 ${item.cls}`}>
                  <p className="text-lg font-bold">
                    {summary.ai_rating_breakdown[item.key] ?? 0}
                  </p>
                  <p className="text-[10px] font-semibold">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RAG Tuning Impact (v1 vs v2 vs ...) */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              ผลลัพธ์การปรับจูน RAG (เปรียบเทียบตามเวอร์ชัน)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงให้เห็นว่าการเพิ่มเอกสารแนวทางไทยและปรับ Prompt ใน RAG ช่วยเพิ่มความแม่นยำของ MedGemma 2 มากแค่ไหน
            </p>
          </div>

          <div className="space-y-3.5">
            {summary.rag_version_metrics.map((rv) => (
              <div
                key={rv.version_name}
                className={`rounded-xl border p-3.5 ${
                  rv.is_active
                    ? "border-clinical-300 bg-clinical-50/40"
                    : "border-slate-200 bg-surface-canvas/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {rv.version_name}
                    </span>
                    {rv.is_active && (
                      <span className="px-1.5 py-0.5 rounded bg-clinical-700 text-white text-[10px] font-semibold">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-clinical-900">
                    Top-1: {rv.top1_accuracy}% · Top-3: {rv.top3_accuracy}%
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      rv.is_active ? "bg-clinical-700" : "bg-slate-500"
                    }`}
                    style={{ width: `${Math.min(100, rv.top1_accuracy)}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  ทายถูกอันดับ 1: {rv.correct_top1}/{rv.evaluated_cases} เคส · ติดอันดับ Top-3: {rv.correct_top3}/{rv.evaluated_cases} เคส
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Case-by-Case Comparison Table */}
      <section className="rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              ตารางเปรียบเทียบรายเคส (MedGemma 2 vs แพทย์ vs สาธารณสุข)
            </h3>
            <p className="text-xs text-slate-500">
              Admin สามารถกำหนดเฉลย Ground Truth หรือกด Re-run AI เพื่อทดสอบผลของ RAG เวอร์ชันใหม่ได้ทันที
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="px-4 py-3 font-semibold">อาการผู้ป่วย</th>
                <th className="px-4 py-3 font-semibold">เฉลย (Ground Truth)</th>
                <th className="px-4 py-3 font-semibold">MedGemma 2</th>
                <th className="px-4 py-3 font-semibold">แพทย์ (Doctor)</th>
                <th className="px-4 py-3 font-semibold">สาธารณสุข</th>
                {isAdmin && <th className="px-4 py-3 font-semibold text-right">จัดการ (Admin)</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.case_comparisons.map((row) => (
                <tr key={row.case_id} className="hover:bg-slate-50/60 align-top">
                  <td className="px-4 py-3 max-w-[240px]">
                    <p className="font-medium text-slate-800 line-clamp-2">
                      {row.symptom_excerpt}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {row.patient_name || "ผู้รับบริการ"}
                      {row.ai_red_flag && (
                        <span className="ml-1.5 text-rose-600 font-bold">● Red Flag</span>
                      )}
                    </p>
                  </td>

                  <td className="px-4 py-3">
                    {row.final_disease ? (
                      <div>
                        <p className="font-bold text-emerald-900">{row.final_disease}</p>
                        {row.final_icd10 && (
                          <span className="font-mono text-[10px] text-emerald-700">
                            {row.final_icd10}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-amber-700 text-[11px] font-medium">
                        ยังไม่สรุปเฉลย
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">
                      {row.ai_disease || "—"}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      {row.ai_icd10 && (
                        <span className="font-mono text-[10px] text-slate-500">
                          {row.ai_icd10}
                        </span>
                      )}
                      <MatchBadge match={row.ai_top1_match} />
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">
                      {row.doctor_disease || "รอตรวจ"}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      {row.doctor_icd10 && (
                        <span className="font-mono text-[10px] text-slate-500">
                          {row.doctor_icd10}
                        </span>
                      )}
                      <MatchBadge match={row.doctor_match} />
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">
                      {row.public_health_disease || "รอตรวจ"}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      {row.public_health_icd10 && (
                        <span className="font-mono text-[10px] text-slate-500">
                          {row.public_health_icd10}
                        </span>
                      )}
                      <MatchBadge match={row.public_health_match} />
                    </div>
                  </td>

                  {isAdmin && (
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openGtModal(row)}
                        className="px-2.5 py-1 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11px] font-semibold"
                      >
                        {row.final_disease ? "แก้เฉลย" : "ตั้งเฉลย"}
                      </button>
                      <button
                        type="button"
                        disabled={rerunningCaseId === row.case_id}
                        onClick={() => void handleRerunAI(row.case_id)}
                        title="รัน MedGemma 2 ซ้ำด้วย RAG เวอร์ชันที่ Active"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-clinical-50 text-slate-700 text-[11px] font-semibold disabled:opacity-50"
                      >
                        {rerunningCaseId === row.case_id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3 h-3" />
                        )}
                        <span>Re-run AI</span>
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Ground Truth Modal (Admin) */}
      {gtRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                กำหนดผลวินิจฉัยเฉลย (Ground Truth)
              </h3>
              <button type="button" onClick={() => setGtRow(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <p className="text-xs text-slate-600 bg-surface-canvas rounded-xl p-3 border border-slate-200">
              {gtRow.symptom_excerpt}
            </p>

            <form onSubmit={(e) => void handleSaveGroundTruth(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เลือกโรคมาตรฐาน (ICD-10)
                </label>
                <select
                  value={gtIcd10}
                  onChange={(e) => {
                    const code = e.target.value;
                    setGtIcd10(code);
                    const found = diseases.find((d) => d.icd10_code === code);
                    if (found) setGtDisease(found.name_th);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                >
                  <option value="">-- เลือกจากรหัสโรค --</option>
                  {diseases.map((d) => (
                    <option key={d.icd10_code} value={d.icd10_code}>
                      {d.icd10_code} — {d.name_th}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อโรคสรุปสุดท้าย *
                </label>
                <input
                  type="text"
                  required
                  value={gtDisease}
                  onChange={(e) => setGtDisease(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  แหล่งที่มาของเฉลย (Gold Standard)
                </label>
                <select
                  value={gtSource}
                  onChange={(e) => setGtSource(e.target.value as GroundTruthSource)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                >
                  <option value="lab_confirmed">ผลตรวจยืนยันจากห้องแล็บ / รพ. (Lab Confirmed)</option>
                  <option value="specialist_consensus">มติแพทย์ผู้เชี่ยวชาญ (Specialist Consensus)</option>
                  <option value="hospital_followup">ผลการติดตามอาการจริง (Follow-up Outcome)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  หมายเหตุประกอบ
                </label>
                <textarea
                  rows={2}
                  value={gtNotes}
                  onChange={(e) => setGtNotes(e.target.value)}
                  placeholder="เช่น ผลตรวจ NS1 Positive หรือ EKG ยืนยัน..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGtRow(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingGt}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-clinical-700 hover:bg-clinical-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {savingGt && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>บันทึกเฉลย</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
