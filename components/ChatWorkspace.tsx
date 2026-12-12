"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertTriangle,
  BookOpenCheck,
  Loader2,
  Menu,
  SendHorizontal,
  Sparkles,
  Stethoscope,
  Trash,
  User,
} from "lucide-react";
import type { ChatMessage } from "@/lib/types";
import { CitationPills } from "./CitationPills";

interface ChatWorkspaceProps {
  messages: ChatMessage[];
  isThinking: boolean;
  documentCount: number;
  topK: number;
  onTopKChange: (value: number) => void;
  onSendQuestion: (question: string) => Promise<void>;
  onClearChat: () => void;
  onOpenMobileSidebar: () => void;
}

const STARTER_QUESTIONS = [
  {
    lang: "TH",
    label: "สรุปแนวทางการรักษาและขนาดยาเริ่มต้นจากเอกสารที่อัปโหลด",
    query: "สรุปแนวทางการรักษาและขนาดยาเริ่มต้นที่แนะนำตามเอกสารที่อัปโหลด พร้อมระบุแหล่งอ้างอิง",
  },
  {
    lang: "TH",
    label: "ข้อควรระวัง อาการไม่พึงประสงค์ และเกณฑ์การติดตามผลมีอะไรบ้าง?",
    query: "ข้อควรระวัง อาการไม่พึงประสงค์ และเกณฑ์การติดตามผลการรักษาที่ระบุในเอกสารมีอะไรบ้าง?",
  },
  {
    lang: "EN",
    label: "Summarize diagnostic criteria & clinical thresholds",
    query: "Summarize the key diagnostic criteria and clinical target thresholds described in the uploaded documents.",
  },
  {
    lang: "EN",
    label: "List contraindications and follow-up monitoring steps",
    query: "What contraindications, red-flag symptoms, and follow-up monitoring intervals are mentioned in the documents?",
  },
];

export function ChatWorkspace({
  messages,
  isThinking,
  documentCount,
  topK,
  onTopKChange,
  onSendQuestion,
  onClearChat,
  onOpenMobileSidebar,
}: ChatWorkspaceProps) {
  const [input, setInput] = useState("");
  const endOfMessagesRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isThinking) return;
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    await onSendQuestion(trimmed);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit();
    }
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
    const el = event.target;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  return (
    <main className="flex flex-col flex-1 min-w-0 h-full bg-surface-canvas">
      {/* Top Bar */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-white/90 backdrop-blur border-b border-slate-200/80">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open knowledge base sidebar"
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              Medical RAG Consultation · ถาม-ตอบเอกสารทางการแพทย์
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              Grounded strictly in uploaded documents ({documentCount} active{" "}
              {documentCount === 1 ? "file" : "files"})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label
            htmlFor="top-k-select"
            className="hidden sm:inline text-xs text-slate-500 font-medium"
          >
            Context:
          </label>
          <select
            id="top-k-select"
            value={topK}
            onChange={(e) => onTopKChange(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-surface-canvas px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-clinical-600/30 focus:border-clinical-600"
          >
            <option value={3}>Top 3 chunks</option>
            <option value={4}>Top 4 chunks</option>
            <option value={6}>Top 6 chunks</option>
            <option value={8}>Top 8 chunks</option>
          </select>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              disabled={isThinking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50/60 transition-colors disabled:opacity-50"
            >
              <Trash className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ล้างประวัติ</span>
            </button>
          )}
        </div>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-3xl mx-auto">
          {messages.length === 0 ? (
            <section className="py-8 sm:py-12">
              <div className="max-w-xl mx-auto text-center">
                <div className="w-12 h-12 rounded-2xl bg-clinical-700 text-white flex items-center justify-center mx-auto shadow-sm">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <h3 className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  ผู้ช่วยวิเคราะห์เอกสารทางการแพทย์ MedGemma 2
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  ถามคำถามเป็นภาษาไทยหรือภาษาอังกฤษ ระบบจะค้นหาข้อมูลจากเอกสารที่อัปโหลดในคลังความรู้
                  และตอบโดยอ้างอิงแหล่งที่มาแบบชัดเจน{" "}
                  <code className="bg-clinical-50 text-clinical-800 px-1.5 py-0.5 rounded text-xs font-medium">
                    [filename, chunk N]
                  </code>
                </p>

                {documentCount === 0 && (
                  <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-2 text-xs text-amber-900">
                    <BookOpenCheck className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      เริ่มต้นโดยอัปโหลดไฟล์ <strong>.pdf, .txt, .md</strong>{" "}
                      ทางแถบด้านซ้ายก่อนเริ่มถามคำถาม
                    </span>
                  </div>
                )}
              </div>

              {/* Starter Sample Questions */}
              <div className="mt-8">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  <Sparkles className="w-3.5 h-3.5 text-clinical-700" />
                  <span>คำถามตัวอย่าง / Starter Questions</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STARTER_QUESTIONS.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={isThinking}
                      onClick={() => void onSendQuestion(item.query)}
                      className="text-left rounded-xl bg-white border border-slate-200/90 hover:border-clinical-600/50 hover:shadow-sm p-4 transition-all group disabled:opacity-50"
                    >
                      <span className="inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-clinical-50 text-clinical-800 border border-clinical-200/70 mb-2">
                        {item.lang}
                      </span>
                      <p className="text-xs sm:text-sm font-medium text-slate-800 group-hover:text-clinical-800 leading-snug">
                        {item.label}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          ) : (
            <div className="space-y-6">
              {messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end gap-3">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-clinical-700 text-white px-4 py-3 shadow-sm">
                        <p className="text-sm whitespace-pre-wrap leading-relaxed">
                          {msg.content}
                        </p>
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-sm ${
                        msg.isError
                          ? "bg-rose-100 text-rose-700"
                          : "bg-clinical-700 text-white"
                      }`}
                    >
                      {msg.isError ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <Stethoscope className="w-4 h-4" />
                      )}
                    </div>

                    <div
                      className={`flex-1 min-w-0 rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm border ${
                        msg.isError
                          ? "bg-rose-50/90 border-rose-200 text-rose-900"
                          : "bg-white border-slate-200/90 text-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-semibold text-slate-900">
                          MedGemma 2
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {msg.timestamp}
                        </span>
                      </div>

                      <div className="clinical-prose">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      </div>

                      {msg.citations && msg.citations.length > 0 && (
                        <CitationPills citations={msg.citations} />
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Required Thai Loading State */}
              {isThinking && (
                <div className="flex items-start gap-3" role="status" aria-live="polite">
                  <div className="w-8 h-8 rounded-xl bg-clinical-700 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </div>
                  <div className="rounded-2xl rounded-tl-sm bg-white border border-slate-200/90 px-5 py-4 shadow-sm">
                    <div className="flex items-center gap-2.5 text-sm font-medium text-clinical-800">
                      <span className="inline-flex h-2.5 w-2.5 rounded-full bg-clinical-600 animate-ping" />
                      <span>MedGemma 2 กำลังวิเคราะห์ข้อมูล...</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      Searching pgvector embeddings &amp; generating cited clinical
                      response
                    </p>
                  </div>
                </div>
              )}

              <div ref={endOfMessagesRef} />
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-slate-200/80 bg-white px-4 sm:px-6 py-3.5">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="max-w-3xl mx-auto"
        >
          <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-surface-canvas px-3.5 py-2.5 focus-within:border-clinical-600 focus-within:ring-2 focus-within:ring-clinical-600/20 focus-within:bg-white transition-all">
            <textarea
              ref={textareaRef}
              id="chat-question-input"
              rows={1}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              disabled={isThinking}
              placeholder="พิมพ์คำถามทางการแพทย์ (ภาษาไทย หรือ English)... กด Enter เพื่อส่ง"
              className="flex-1 resize-none bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none py-1 max-h-40"
            />

            <button
              id="chat-send-button"
              type="submit"
              disabled={!input.trim() || isThinking}
              aria-label="Send question"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-clinical-700 hover:bg-clinical-800 text-white px-3.5 py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
            >
              {isThinking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <SendHorizontal className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">ส่งคำถาม</span>
            </button>
          </div>

          <p className="mt-2 text-center text-[11px] text-slate-400">
            MedGemma 2 ตอบคำถามจากเอกสารที่อัปโหลดเท่านั้น · For clinical decision
            support reference only; always verify with primary guidelines.
          </p>
        </form>
      </div>
    </main>
  );
}
