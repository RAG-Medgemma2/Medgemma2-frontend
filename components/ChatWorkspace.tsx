"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  AlertTriangle,
  BookOpenCheck,
  Loader2,
  Menu,
  Mic,
  MicOff,
  PanelLeft,
  SendHorizontal,
  Sparkles,
  Square,
  Stethoscope,
  Trash,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { ChatMessage } from "@/lib/types";
import { useVoiceInput, type VoiceLang } from "@/lib/useVoiceInput";
import { CitationPills } from "./CitationPills";

interface ChatWorkspaceProps {
  messages: ChatMessage[];
  isThinking: boolean;
  documentCount: number;
  topK: number;
  desktopSidebarOpen: boolean;
  onTopKChange: (value: number) => void;
  onSendQuestion: (question: string) => Promise<void>;
  onClearChat: () => void;
  onOpenMobileSidebar: () => void;
  onToggleDesktopSidebar: () => void;
}

const SYMPTOM_EXAMPLES = [
  {
    tag: "ไข้ / ทางเดินหายใจ",
    label: "มีไข้สูง หนาวสั่น ปวดเมื่อยตามตัว และไอแห้งมา 2 วัน",
    query:
      "มีไข้สูง หนาวสั่น ปวดเมื่อยตามตัว และไอแห้งมา 2 วัน อาการแบบนี้น่าจะเป็นอะไรครับ",
  },
  {
    tag: "ทางเดินอาหาร",
    label: "ปวดแสบท้องบริเวณลิ้นปี่ เรอเปรี้ยว และแน่นท้องหลังกินอาหาร",
    query:
      "ปวดแสบท้องบริเวณลิ้นปี่ เรอเปรี้ยว และแน่นท้องหลังกินอาหาร เป็นอาการของอะไรได้บ้าง",
  },
  {
    tag: "ระบบประสาท",
    label: "ปวดศีรษะข้างเดียวตุ้บๆ แพ้แสง และมีอาการคลื่นไส้ร่วมด้วย",
    query:
      "ปวดศีรษะข้างเดียวตุ้บๆ แพ้แสง และมีอาการคลื่นไส้ร่วมด้วย อาจเป็นอาการของโรคอะไร",
  },
  {
    tag: "English",
    label: "Sore throat, runny nose, mild fever, and fatigue for 3 days",
    query:
      "I have had a sore throat, runny nose, mild fever, and fatigue for 3 days. What conditions could these symptoms indicate?",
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

export function ChatWorkspace({
  messages,
  isThinking,
  documentCount,
  topK,
  desktopSidebarOpen,
  onTopKChange,
  onSendQuestion,
  onClearChat,
  onOpenMobileSidebar,
  onToggleDesktopSidebar,
}: ChatWorkspaceProps) {
  const [input, setInput] = useState("");
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [ttsSupported, setTtsSupported] = useState(false);

  const endOfMessagesRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, []);

  const handleVoiceTranscript = useCallback((transcript: string) => {
    setInput((prev) => {
      const separator = prev.trim().length > 0 ? " " : "";
      return `${prev.trim()}${separator}${transcript}`.trim();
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
    resizeTextarea();
  }, [input, resizeTextarea]);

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

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  const handleSpeakAnswer = (msg: ChatMessage) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (speakingMessageId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const spokenText = stripMarkdownForSpeech(msg.content);
    if (!spokenText) return;

    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = detectSpeechLang(spokenText);
    utterance.rate = 1.0;
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);

    setSpeakingMessageId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (isListening) {
      stopListening();
    }

    const combined = `${input.trim()} ${interimTranscript.trim()}`.trim();
    if (!combined || isThinking) return;

    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    await onSendQuestion(combined);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit();
    }
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
  };

  const canSubmit =
    Boolean((input.trim() || interimTranscript.trim()).length > 0) && !isThinking;

  return (
    <main className="flex flex-col flex-1 min-w-0 h-full bg-surface-canvas">
      {/* Top Bar */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-white/90 backdrop-blur border-b border-slate-200/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open knowledge base sidebar"
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            title={desktopSidebarOpen ? "ซ่อนคลังเอกสาร" : "เปิดคลังเอกสารอ้างอิง"}
            aria-label="Toggle reference documents sidebar"
            className={`hidden lg:inline-flex items-center justify-center p-2 rounded-lg transition-colors ${
              desktopSidebarOpen
                ? "text-clinical-700 bg-clinical-50 hover:bg-clinical-100"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              MedGemma 2 Symptom Checker · วิเคราะห์อาการด้วยข้อความและเสียง
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              {documentCount > 0
                ? `พร้อมใช้เอกสารอ้างอิงในคลังความรู้ ${documentCount} ไฟล์ร่วมวิเคราะห์`
                : "พิมพ์หรือพูดบอกอาการได้ทันที · อัปโหลดเอกสารแพทย์เสริมทางแถบด้านซ้ายได้"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {documentCount > 0 && (
            <>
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
            </>
          )}

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined" && "speechSynthesis" in window) {
                  window.speechSynthesis.cancel();
                }
                setSpeakingMessageId(null);
                onClearChat();
              }}
              disabled={isThinking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50/60 transition-colors disabled:opacity-50"
            >
              <Trash className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">เริ่มใหม่</span>
            </button>
          )}
        </div>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-3xl mx-auto">
          {messages.length === 0 ? (
            <section className="py-6 sm:py-10">
              <div className="max-w-xl mx-auto text-center">
                <div className="w-14 h-14 rounded-2xl bg-clinical-700 text-white flex items-center justify-center mx-auto shadow-sm">
                  <Stethoscope className="w-7 h-7" />
                </div>

                <h3 className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  บอกอาการของคุณให้ MedGemma 2 ช่วยประเมิน
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  พิมพ์เล่าอาการด้านล่าง หรือกดปุ่มไมโครโฟนเพื่อ{" "}
                  <strong className="font-semibold text-slate-800">
                    พูดบอกอาการเป็นภาษาไทยหรือภาษาอังกฤษ
                  </strong>{" "}
                  แล้วให้ MedGemma 2 วิเคราะห์ว่าอาจเกี่ยวข้องกับภาวะหรือโรคใด
                  พร้อมสัญญาณอันตรายที่ควรพบแพทย์
                </p>

                {/* Primary Voice CTA inside Hero */}
                <div className="mt-6 flex flex-col items-center gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      id="hero-voice-button"
                      type="button"
                      disabled={isThinking}
                      onClick={toggleListening}
                      className={`inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl text-sm font-semibold shadow-sm transition-all ${
                        isListening
                          ? "bg-rose-600 hover:bg-rose-700 text-white ring-4 ring-rose-500/20"
                          : "bg-clinical-700 hover:bg-clinical-800 text-white"
                      } disabled:opacity-50`}
                    >
                      {isListening ? (
                        <>
                          <Square className="w-4 h-4 fill-current" />
                          <span>กำลังฟังเสียงอาการ... (กดเพื่อหยุด)</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4" />
                          <span>
                            พูดเพื่อบอกอาการ ({voiceLang === "th-TH" ? "ภาษาไทย" : "English"})
                          </span>
                        </>
                      )}
                    </button>

                    <div
                      className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-medium shadow-xs"
                      role="group"
                      aria-label="Voice dictation language"
                    >
                      <button
                        type="button"
                        onClick={() => setVoiceLang("th-TH")}
                        className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                          voiceLang === "th-TH"
                            ? "bg-clinical-700 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        ไทย
                      </button>
                      <button
                        type="button"
                        onClick={() => setVoiceLang("en-US")}
                        className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                          voiceLang === "en-US"
                            ? "bg-clinical-700 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        EN
                      </button>
                    </div>
                  </div>

                  {!voiceSupported && (
                    <p className="text-[11px] text-slate-500">
                      หมายเหตุ: เบราว์เซอร์นี้อาจไม่รองรับการรับเสียง แนะนำ Chrome / Edge หรือพิมพ์อาการด้านล่างได้เลย
                    </p>
                  )}

                  {documentCount > 0 && (
                    <div className="inline-flex items-center gap-2 rounded-full bg-clinical-50 border border-clinical-200 px-3.5 py-1.5 text-xs text-clinical-900">
                      <BookOpenCheck className="w-3.5 h-3.5 text-clinical-700 shrink-0" />
                      <span>
                        เชื่อมโยงคลังเอกสารแพทย์แล้ว {documentCount} ไฟล์ (RAG + อ้างอิงแหล่งที่มา)
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Starter Symptom Examples */}
              <div className="mt-9">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  <Sparkles className="w-3.5 h-3.5 text-clinical-700" />
                  <span>ตัวอย่างอาการที่ลองถามได้ / Example Symptoms</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SYMPTOM_EXAMPLES.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={isThinking}
                      onClick={() => void onSendQuestion(item.query)}
                      className="text-left rounded-xl bg-white border border-slate-200/90 hover:border-clinical-600/50 hover:shadow-sm p-4 transition-all group disabled:opacity-50"
                    >
                      <span className="inline-block text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded bg-clinical-50 text-clinical-800 border border-clinical-200/70 mb-2">
                        {item.tag}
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

                const isSpeaking = speakingMessageId === msg.id;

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
                          MedGemma 2 · ผลการประเมินอาการเบื้องต้น
                        </span>
                        <div className="flex items-center gap-2">
                          {ttsSupported && !msg.isError && (
                            <button
                              type="button"
                              onClick={() => handleSpeakAnswer(msg)}
                              aria-label={isSpeaking ? "Stop reading answer" : "Read answer aloud"}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                                isSpeaking
                                  ? "bg-clinical-700 text-white"
                                  : "text-slate-500 hover:text-clinical-800 hover:bg-clinical-50"
                              }`}
                            >
                              {isSpeaking ? (
                                <>
                                  <VolumeX className="w-3.5 h-3.5" />
                                  <span>หยุดฟัง</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>ฟังเสียง</span>
                                </>
                              )}
                            </button>
                          )}
                          <span className="text-[11px] text-slate-400">
                            {msg.timestamp}
                          </span>
                        </div>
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
                      กำลังประเมินอาการที่เป็นไปได้และตรวจสอบสัญญาณเตือนทางการแพทย์
                    </p>
                  </div>
                </div>
              )}

              <div ref={endOfMessagesRef} />
            </div>
          )}
        </div>
      </div>

      {/* Composer with Voice + Text Input */}
      <div className="border-t border-slate-200/80 bg-white px-4 sm:px-6 py-3.5">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="max-w-3xl mx-auto"
        >
          {/* Voice Error Notice */}
          {voiceError && (
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{voiceError}</span>
              </div>
              <button
                type="button"
                onClick={clearVoiceError}
                aria-label="Dismiss voice error"
                className="text-rose-500 hover:text-rose-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Live Recording Banner */}
          {isListening && (
            <div
              className="mb-2.5 flex items-center justify-between gap-3 rounded-xl bg-rose-50 border border-rose-200/90 px-3.5 py-2 text-xs text-rose-900"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600" />
                </span>
                <span className="font-semibold shrink-0">
                  กำลังรับเสียง ({voiceLang === "th-TH" ? "ไทย" : "EN"}):
                </span>
                <span className="truncate text-rose-800/90 italic">
                  {interimTranscript || "พูดเล่าอาการของคุณได้เลย..."}
                </span>
              </div>
              <button
                type="button"
                onClick={stopListening}
                className="shrink-0 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-[11px] font-semibold transition-colors"
              >
                หยุดฟัง
              </button>
            </div>
          )}

          <div
            className={`flex items-end gap-2 rounded-2xl border px-3 py-2.5 transition-all ${
              isListening
                ? "border-rose-400 bg-white ring-2 ring-rose-500/20"
                : "border-slate-300 bg-surface-canvas focus-within:border-clinical-600 focus-within:ring-2 focus-within:ring-clinical-600/20 focus-within:bg-white"
            }`}
          >
            {/* Voice Controls */}
            <div className="flex items-center gap-1 shrink-0 pb-0.5">
              <button
                id="voice-mic-button"
                type="button"
                disabled={isThinking}
                onClick={toggleListening}
                title={
                  isListening
                    ? "หยุดรับเสียง"
                    : `กดเพื่อพูดบอกอาการ (${voiceLang === "th-TH" ? "ภาษาไทย" : "English"})`
                }
                aria-label={isListening ? "Stop voice input" : "Start voice input"}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-xl transition-all ${
                  isListening
                    ? "bg-rose-600 text-white shadow-sm animate-pulse"
                    : "bg-white border border-slate-200 text-slate-700 hover:border-clinical-500 hover:text-clinical-700 hover:bg-clinical-50"
                } disabled:opacity-45`}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <button
                id="voice-lang-toggle"
                type="button"
                disabled={isThinking}
                onClick={() => setVoiceLang(voiceLang === "th-TH" ? "en-US" : "th-TH")}
                title="สลับภาษาเสียงพูด (ไทย / English)"
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-clinical-800 hover:bg-clinical-50 border border-transparent hover:border-clinical-200 transition-colors"
              >
                {voiceLang === "th-TH" ? "TH" : "EN"}
              </button>
            </div>

            <textarea
              ref={textareaRef}
              id="chat-question-input"
              rows={1}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              disabled={isThinking}
              placeholder="พิมพ์หรือกดปุ่มไมค์เพื่อพูดเล่าอาการ เช่น มีไข้ ปวดหัว ไอแห้งมา 2 วัน..."
              className="flex-1 resize-none bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none py-1.5 max-h-40"
            />

            <button
              id="chat-send-button"
              type="submit"
              disabled={!canSubmit}
              aria-label="Send symptoms for analysis"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-clinical-700 hover:bg-clinical-800 text-white px-3.5 py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
            >
              {isThinking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <SendHorizontal className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">วิเคราะห์อาการ</span>
            </button>
          </div>

          <p className="mt-2 text-center text-[11px] text-slate-400">
            ผลการวิเคราะห์จาก MedGemma 2 เป็นเพียงข้อมูลประเมินอาการเบื้องต้น ไม่ใช่การวินิจฉัยโรคแทนแพทย์ · หากมีอาการฉุกเฉินรุนแรง โทร 1669
          </p>
        </form>
      </div>
    </main>
  );
}
