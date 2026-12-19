"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  SlidersHorizontal,
  ToggleLeft,
  ToggleRight,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { DocumentItem, RagConfigItem } from "@/lib/types";

export function AdminRagStudio() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [configs, setConfigs] = useState<RagConfigItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Upload state
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState("Clinical Guideline");
  const [uploading, setUploading] = useState(false);

  // New RAG Config form state
  const [versionName, setVersionName] = useState("");
  const [description, setDescription] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [topK, setTopK] = useState(4);
  const [temperature, setTemperature] = useState(0.15);
  const [scoreThreshold, setScoreThreshold] = useState(0.0);
  const [creatingConfig, setCreatingConfig] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docs, cfgs] = await Promise.all([
        apiFetch<DocumentItem[]>("/api/documents"),
        apiFetch<RagConfigItem[]>("/api/admin/rag-configs"),
      ]);
      setDocuments(docs);
      setConfigs(cfgs);
      const active = cfgs.find((c) => c.is_active) || cfgs[0];
      if (active && !systemPrompt) {
        setSystemPrompt(active.system_prompt);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูล RAG ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [systemPrompt]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        if (docTitle.trim()) fd.append("title", docTitle.trim());
        if (docCategory.trim()) fd.append("category", docCategory.trim());
        await apiFetch<DocumentItem>("/api/documents", {
          method: "POST",
          body: fd,
        });
      }
      setDocTitle("");
      setNotice("อัปโหลดและสร้างเวกเตอร์ใน pgvector เรียบร้อยแล้ว");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "อัปโหลดเอกสารไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  };

  const handleToggleDoc = async (doc: DocumentItem) => {
    setError(null);
    try {
      const updated = await apiFetch<DocumentItem>(`/api/documents/${doc.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !doc.is_active }),
      });
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
      setNotice(
        `${updated.is_active ? "เปิดใช้งาน" : "ปิดการใช้งานชั่วคราว"}เอกสาร "${updated.filename}" แล้ว`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "ปรับสถานะเอกสารไม่สำเร็จ");
    }
  };

  const handleDeleteDoc = async (doc: DocumentItem) => {
    setError(null);
    try {
      await apiFetch(`/api/documents/${doc.id}`, { method: "DELETE" });
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setNotice(`ลบเอกสาร "${doc.filename}" เรียบร้อยแล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ลบเอกสารไม่สำเร็จ");
    }
  };

  const handleActivateConfig = async (cfg: RagConfigItem) => {
    setError(null);
    try {
      await apiFetch<RagConfigItem>(`/api/admin/rag-configs/${cfg.id}/activate`, {
        method: "POST",
      });
      setNotice(`สลับไปใช้ RAG Config "${cfg.version_name}" เป็นเวอร์ชันหลักแล้ว`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "เปิดใช้งาน RAG Config ไม่สำเร็จ");
    }
  };

  const handleCreateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!versionName.trim() || !systemPrompt.trim()) return;
    setCreatingConfig(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch<RagConfigItem>("/api/admin/rag-configs", {
        method: "POST",
        body: JSON.stringify({
          version_name: versionName.trim(),
          description: description.trim() || null,
          system_prompt: systemPrompt.trim(),
          top_k: topK,
          temperature,
          score_threshold: scoreThreshold,
          activate: true,
        }),
      });
      setVersionName("");
      setDescription("");
      setNotice("สร้างและเปิดใช้งาน RAG Config เวอร์ชันใหม่แล้ว สามารถไปทดสอบ Re-run AI ที่หน้าสรุปผลได้ทันที");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "สร้าง RAG Config ไม่สำเร็จ");
    } finally {
      setCreatingConfig(false);
    }
  };

  if (loading && documents.length === 0 && configs.length === 0) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-clinical-700" />
        <span>กำลังโหลด Admin RAG Studio...</span>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-5 space-y-5">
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Knowledge Base Documents (Admin) */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              1. คลังเอกสาร RAG Knowledge Base (Admin Only)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              อัปโหลดแนวทางเวชปฏิบัติ (.pdf, .txt, .md) และเปิด/ปิดเอกสารแต่ละไฟล์เพื่อปรับจูนความแม่นยำของ MedGemma 2
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="ชื่อเอกสาร (ไม่บังคับ)"
              className="rounded-xl border border-slate-200 bg-surface-canvas px-3 py-2 text-xs focus:bg-white focus:outline-none focus:border-clinical-600"
            />
            <input
              type="text"
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
              placeholder="หมวดหมู่ เช่น Infectious, Primary Care"
              className="rounded-xl border border-slate-200 bg-surface-canvas px-3 py-2 text-xs focus:bg-white focus:outline-none focus:border-clinical-600"
            />
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => !uploading && fileRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleUploadFiles(e.dataTransfer.files);
            }}
            className="rounded-xl border-2 border-dashed border-slate-300 hover:border-clinical-600 bg-surface-canvas/80 hover:bg-clinical-50/40 p-5 text-center cursor-pointer transition-all"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.txt,.md"
              multiple
              onChange={(e) => {
                void handleUploadFiles(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
            {uploading ? (
              <Loader2 className="w-7 h-7 text-clinical-700 animate-spin mx-auto mb-1.5" />
            ) : (
              <UploadCloud className="w-7 h-7 text-clinical-700 mx-auto mb-1.5" />
            )}
            <p className="text-xs font-semibold text-slate-800">
              {uploading ? "กำลังแปลงไฟล์และสร้างเวกเตอร์ bge-m3..." : "ลากไฟล์มาวาง หรือคลิกเพื่ออัปโหลดเอกสารแพทย์"}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">รองรับ .pdf, .txt, .md</p>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className={`flex items-start justify-between gap-3 rounded-xl border p-3 transition-all ${
                  doc.is_active
                    ? "bg-white border-slate-200"
                    : "bg-slate-50 border-slate-200/70 opacity-70"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-clinical-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {doc.title || doc.filename}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{doc.filename}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="px-1.5 py-0.5 rounded bg-clinical-50 text-clinical-900 font-semibold border border-clinical-200">
                        {doc.chunk_count} chunks
                      </span>
                      {doc.category && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                          {doc.category}
                        </span>
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded font-semibold ${
                          doc.is_active
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {doc.is_active ? "ใช้งานใน RAG" : "ปิดชั่วคราว"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleDoc(doc)}
                    title={doc.is_active ? "ปิดใช้งานใน RAG ชั่วคราว" : "เปิดใช้งานใน RAG"}
                    className="p-1.5 rounded-lg text-clinical-700 hover:bg-clinical-50"
                  >
                    {doc.is_active ? (
                      <ToggleRight className="w-5 h-5" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-slate-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteDoc(doc)}
                    title="ลบเอกสาร"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* RAG Config Versioning & Prompt Tuning */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-clinical-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                2. เวอร์ชันการปรับจูน RAG & Prompt (RAG Configs)
              </h2>
              <p className="text-xs text-slate-500">
                สร้างและสลับเวอร์ชัน Prompt / Top-K / Temperature เพื่อวัดผลก่อน-หลังการปรับจูนบนหน้า Benchmark
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {configs.map((cfg) => (
              <div
                key={cfg.id}
                className={`rounded-xl border p-3.5 transition-all ${
                  cfg.is_active
                    ? "border-clinical-600 bg-clinical-50/40"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {cfg.version_name}
                      </span>
                      {cfg.is_active && (
                        <span className="px-2 py-0.5 rounded-full bg-clinical-700 text-white text-[10px] font-semibold">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    {cfg.description && (
                      <p className="text-[11px] text-slate-600 mt-0.5">{cfg.description}</p>
                    )}
                    <p className="text-[11px] text-slate-500 mt-1 font-mono">
                      top_k={cfg.top_k} · temp={cfg.temperature} · threshold={cfg.score_threshold}
                    </p>
                  </div>
                  {!cfg.is_active && (
                    <button
                      type="button"
                      onClick={() => void handleActivateConfig(cfg)}
                      className="px-3 py-1.5 rounded-lg border border-clinical-600 text-clinical-800 hover:bg-clinical-700 hover:text-white text-xs font-semibold transition-colors shrink-0"
                    >
                      เปิดใช้งาน
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Create New Version Form */}
          <form
            onSubmit={(e) => void handleCreateConfig(e)}
            className="pt-4 border-t border-slate-200 space-y-3"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-clinical-700" />
              <span>สร้างเวอร์ชัน RAG ใหม่เพื่อทดลองปรับจูน</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                placeholder="ชื่อเวอร์ชัน เช่น v3-dengue-focused"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-clinical-600"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="คำอธิบายสิ่งที่ปรับจูน"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-clinical-600"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Top-K Chunks
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Temperature
                </label>
                <input
                  type="number"
                  step={0.05}
                  min={0}
                  max={1.5}
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Score Threshold
                </label>
                <input
                  type="number"
                  step={0.05}
                  min={0}
                  max={1}
                  value={scoreThreshold}
                  onChange={(e) => setScoreThreshold(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                System Prompt สำหรับ MedGemma 2
              </label>
              <textarea
                rows={5}
                required
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono leading-relaxed focus:outline-none focus:border-clinical-600"
              />
            </div>

            <button
              type="submit"
              disabled={creatingConfig}
              className="inline-flex items-center gap-2 rounded-xl bg-clinical-700 hover:bg-clinical-800 text-white px-4 py-2 text-xs font-semibold shadow-sm disabled:opacity-50"
            >
              {creatingConfig && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>บันทึกและเปิดใช้งานเวอร์ชันใหม่</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
