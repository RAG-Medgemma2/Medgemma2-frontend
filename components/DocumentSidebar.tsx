"use client";

import { useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  FileCode2,
  FileText,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type { DocumentItem, HealthStatus } from "@/lib/types";

interface DocumentSidebarProps {
  documents: DocumentItem[];
  loadingDocs: boolean;
  uploading: boolean;
  deletingId: string | null;
  uploadError: string | null;
  uploadSuccess: string | null;
  health: HealthStatus | null;
  onUpload: (files: FileList | File[]) => Promise<void>;
  onDelete: (doc: DocumentItem) => Promise<void>;
  onRefresh: () => Promise<void>;
  onDismissBanner: () => void;
  onCloseMobile?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentSidebar({
  documents,
  loadingDocs,
  uploading,
  deletingId,
  uploadError,
  uploadSuccess,
  health,
  onUpload,
  onDelete,
  onRefresh,
  onDismissBanner,
  onCloseMobile,
}: DocumentSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const totalChunks = documents.reduce((acc, doc) => acc + doc.chunk_count, 0);
  const isHealthy = health?.status === "ok";

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!uploading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (uploading) return;
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      await onUpload(event.dataTransfer.files);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      await onUpload(files);
    }
    event.target.value = "";
  };

  return (
    <aside className="flex flex-col h-full bg-white border-r border-slate-200/90">
      {/* Brand & Status Header */}
      <div className="px-5 py-4 border-b border-slate-200/80">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-clinical-700 text-white flex items-center justify-center shadow-sm">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-900">
                MedGemma 2 RAG
              </h1>
              <p className="text-[11px] text-slate-500">
                Clinical Knowledge Base
              </p>
            </div>
          </div>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Live Backend Health Strip */}
        <div className="mt-3 flex items-center justify-between rounded-lg bg-surface-subtle px-3 py-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                health === null
                  ? "bg-amber-400 animate-pulse"
                  : isHealthy
                  ? "bg-emerald-500"
                  : "bg-rose-500"
              }`}
            />
            <span className="font-medium text-slate-700 truncate">
              {health === null
                ? "Checking backend..."
                : isHealthy
                ? `${health.chat_model || "medgemma2:e4b"} · ${
                    health.embedding_model || "bge-m3"
                  }`
                : "Backend unavailable"}
            </span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh documents and status"
            className="p-1 rounded text-slate-500 hover:text-clinical-700 hover:bg-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDocs ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div className="p-4 border-b border-slate-200/80">
        <div
          id="document-upload-dropzone"
          role="button"
          tabIndex={0}
          onClick={() => !uploading && fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !uploading) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-all ${
            isDragging
              ? "border-clinical-600 bg-clinical-50/90"
              : "border-slate-300 bg-surface-canvas/70 hover:border-clinical-500 hover:bg-clinical-50/40"
          } ${uploading ? "opacity-75 pointer-events-none" : ""}`}
        >
          <input
            ref={fileInputRef}
            id="document-file-input"
            type="file"
            accept=".pdf,.txt,.md"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-col items-center gap-1.5">
            {uploading ? (
              <Loader2 className="w-7 h-7 text-clinical-700 animate-spin" />
            ) : (
              <UploadCloud className="w-7 h-7 text-clinical-700" />
            )}
            <p className="text-xs font-semibold text-slate-800">
              {uploading
                ? "กำลังประมวลผลและสร้างเวกเตอร์..."
                : "ลากไฟล์มาวาง หรือคลิกเพื่ออัปโหลด"}
            </p>
            <p className="text-[11px] text-slate-500">
              Drop or select <span className="font-medium text-slate-700">.pdf, .txt, .md</span>
            </p>
          </div>
        </div>

        {uploadError && (
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span className="flex-1 break-words">{uploadError}</span>
            <button
              type="button"
              onClick={onDismissBanner}
              aria-label="Dismiss error"
              className="text-rose-500 hover:text-rose-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {uploadSuccess && (
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span className="flex-1 break-words">{uploadSuccess}</span>
            <button
              type="button"
              onClick={onDismissBanner}
              aria-label="Dismiss notice"
              className="text-emerald-500 hover:text-emerald-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Document List Header */}
      <div className="px-5 pt-4 pb-2 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          คลังเอกสาร ({documents.length})
        </h2>
        <span className="text-[11px] text-slate-500 font-medium">
          {totalChunks} chunks
        </span>
      </div>

      {/* Document List */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5">
        {loadingDocs && documents.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-clinical-700" />
            <span>Loading documents...</span>
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-xl border border-slate-200/80 bg-surface-canvas px-4 py-6 text-center">
            <FileText className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-medium text-slate-700">
              ยังไม่มีเอกสารในระบบ
            </p>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Upload clinical guidelines, patient notes, or protocols to begin
              grounded Q&amp;A.
            </p>
          </div>
        ) : (
          documents.map((doc) => {
            const isDeleting = deletingId === doc.id;
            const isMarkdown = doc.filename.toLowerCase().endsWith(".md");
            return (
              <div
                key={doc.id}
                className="group flex items-start gap-2.5 rounded-xl border border-slate-200/75 bg-white hover:border-clinical-500/40 hover:bg-clinical-50/30 px-3 py-2.5 transition-all"
              >
                <div className="mt-0.5 w-8 h-8 rounded-lg bg-slate-100 text-clinical-700 flex items-center justify-center shrink-0">
                  {isMarkdown ? (
                    <FileCode2 className="w-4 h-4" />
                  ) : (
                    <FileText className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className="text-xs font-semibold text-slate-800 truncate"
                    title={doc.filename}
                  >
                    {doc.filename}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-clinical-50 text-clinical-800 font-medium border border-clinical-200/70">
                      {doc.chunk_count} chunks
                    </span>
                    <span>{formatBytes(doc.file_size)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => onDelete(doc)}
                  aria-label={`Delete ${doc.filename}`}
                  title="Delete document"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
                >
                  {isDeleting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Footer note */}
      <div className="px-5 py-3 border-t border-slate-200/80 bg-surface-canvas/70 text-[11px] text-slate-500">
        Vector store: <span className="font-medium text-slate-700">pgvector (1024-dim)</span>
      </div>
    </aside>
  );
}
