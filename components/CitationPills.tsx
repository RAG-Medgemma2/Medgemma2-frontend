"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, FileText, Quote } from "lucide-react";
import type { Citation } from "@/lib/types";

interface CitationPillsProps {
  citations: Citation[];
}

export function CitationPills({ citations }: CitationPillsProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  if (!citations || citations.length === 0) {
    return null;
  }

  const activeCitation = expandedIndex !== null ? citations[expandedIndex] : null;

  return (
    <div className="mt-4 pt-3 border-t border-slate-200/80">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
        <Quote className="w-3.5 h-3.5 text-clinical-700" />
        <span>Source Citations / แหล่งอ้างอิง ({citations.length})</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {citations.map((citation, idx) => {
          const isOpen = expandedIndex === idx;
          const matchPercent = Math.round(citation.score * 100);
          return (
            <button
              key={`${citation.document_id}-${citation.chunk_index}-${idx}`}
              type="button"
              onClick={() => setExpandedIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                isOpen
                  ? "bg-clinical-700 text-white border-clinical-700 shadow-sm"
                  : "bg-clinical-50/80 text-clinical-900 border-clinical-200 hover:bg-clinical-100 hover:border-clinical-500/40"
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0 opacity-85" />
              <span className="max-w-[180px] truncate">{citation.filename}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                  isOpen
                    ? "bg-white/20 text-white"
                    : "bg-white text-clinical-800 border border-clinical-200/80"
                }`}
              >
                chunk {citation.chunk_index}
              </span>
              <span
                className={`text-[10px] ${
                  isOpen ? "text-clinical-100" : "text-slate-500"
                }`}
              >
                {matchPercent}%
              </span>
              {isOpen ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {activeCitation && (
        <div
          className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 shadow-sm"
          role="region"
          aria-label={`Citation snippet from ${activeCitation.filename}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-200/80">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <FileText className="w-4 h-4 text-clinical-700 shrink-0" />
              <span className="break-all">{activeCitation.filename}</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-clinical-100 text-clinical-900 text-[11px] font-medium">
                Chunk #{activeCitation.chunk_index}
              </span>
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              Relevance: {Math.round(activeCitation.score * 100)}%
            </span>
          </div>
          <p className="whitespace-pre-wrap leading-relaxed text-slate-700 font-normal">
            {activeCitation.snippet}
          </p>
        </div>
      )}
    </div>
  );
}
