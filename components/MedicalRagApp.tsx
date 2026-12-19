"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChatMessage, Citation, DocumentItem, HealthStatus } from "@/lib/types";
import { DocumentSidebar } from "./DocumentSidebar";
import { ChatWorkspace } from "./ChatWorkspace";

const ALLOWED_EXTENSIONS = [".pdf", ".txt", ".md"];

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function MedicalRagApp() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [topK, setTopK] = useState(4);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data: HealthStatus = await res.json();
      setHealth(data);
    } catch {
      setHealth({ status: "error", database: "unreachable" });
    }
  }, []);

  const fetchDocuments = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const res = await fetch("/api/documents", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Failed to load documents" }));
        throw new Error(err.detail || "Failed to load documents");
      }
      const data: DocumentItem[] = await res.json();
      setDocuments(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load documents";
      setUploadError(message);
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchHealth(), fetchDocuments()]);
  }, [fetchHealth, fetchDocuments]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handleUpload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadError(null);
    setUploadSuccess(null);

    const invalidFiles = files.filter((file) => {
      const lower = file.name.toLowerCase();
      return !ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    });

    if (invalidFiles.length > 0) {
      setUploadError(
        `รองรับเฉพาะไฟล์ .pdf, .txt, .md เท่านั้น (Unsupported: ${invalidFiles
          .map((f) => f.name)
          .join(", ")})`
      );
      return;
    }

    setUploading(true);
    let uploadedCount = 0;

    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/documents", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ detail: `Upload failed for ${file.name}` }));
          throw new Error(err.detail || `Upload failed for ${file.name}`);
        }
        uploadedCount += 1;
      }

      setUploadSuccess(
        uploadedCount === 1
          ? `อัปโหลด "${files[0].name}" สำเร็จแล้ว`
          : `อัปโหลดเอกสาร ${uploadedCount} ไฟล์สำเร็จแล้ว`
      );
      await fetchDocuments();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed";
      setUploadError(message);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (doc: DocumentItem) => {
    setDeletingId(doc.id);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Delete failed" }));
        throw new Error(err.detail || "Delete failed");
      }
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      setUploadSuccess(`ลบเอกสาร "${doc.filename}" เรียบร้อยแล้ว`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete document";
      setUploadError(message);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSendQuestion = async (question: string) => {
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: question,
      timestamp: formatTime(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsThinking(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question, top_k: topK }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "ไม่สามารถติดต่อระบบวิเคราะห์ข้อมูลได้" }));
        throw new Error(err.detail || "Failed to get response from MedGemma 2");
      }

      const data: { answer: string; citations: Citation[] } = await res.json();
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: data.answer,
        citations: data.citations || [],
        timestamp: formatTime(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "เกิดข้อผิดพลาดระหว่างการวิเคราะห์ข้อมูล กรุณาลองใหม่อีกครั้ง";
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: `**เกิดข้อผิดพลาด / Error:** ${message}`,
          timestamp: formatTime(),
          isError: true,
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-surface-canvas">
      {/* Desktop Sidebar */}
      {desktopSidebarOpen && (
        <div className="hidden lg:block w-[330px] shrink-0 h-full">
          <DocumentSidebar
            documents={documents}
            loadingDocs={loadingDocs}
            uploading={uploading}
            deletingId={deletingId}
            uploadError={uploadError}
            uploadSuccess={uploadSuccess}
            health={health}
            onUpload={handleUpload}
            onDelete={handleDelete}
            onRefresh={refreshAll}
            onDismissBanner={() => {
              setUploadError(null);
              setUploadSuccess(null);
            }}
          />
        </div>
      )}

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative z-50 w-[85vw] max-w-[340px] h-full shadow-xl">
            <DocumentSidebar
              documents={documents}
              loadingDocs={loadingDocs}
              uploading={uploading}
              deletingId={deletingId}
              uploadError={uploadError}
              uploadSuccess={uploadSuccess}
              health={health}
              onUpload={handleUpload}
              onDelete={handleDelete}
              onRefresh={refreshAll}
              onDismissBanner={() => {
                setUploadError(null);
                setUploadSuccess(null);
              }}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Chat Panel */}
      <ChatWorkspace
        messages={messages}
        isThinking={isThinking}
        documentCount={documents.length}
        topK={topK}
        desktopSidebarOpen={desktopSidebarOpen}
        onTopKChange={setTopK}
        onSendQuestion={handleSendQuestion}
        onClearChat={() => setMessages([])}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        onToggleDesktopSidebar={() => setDesktopSidebarOpen((prev) => !prev)}
      />
    </div>
  );
}
