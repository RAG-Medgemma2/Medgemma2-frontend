"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceLang = "th-TH" | "en-US";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onresult:
    | ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEventLike) => void)
    | null;
  onerror:
    | ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEventLike) => void)
    | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

interface UseVoiceInputOptions {
  initialLang?: VoiceLang;
  onFinalTranscript: (transcript: string) => void;
}

function mapSpeechError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "ไม่ได้รับอนุญาตให้ใช้ไมโครโฟน กรุณาเปิดสิทธิ์ไมโครโฟนในเบราว์เซอร์แล้วลองอีกครั้ง";
    case "no-speech":
      return "ไม่ได้ยินเสียงพูด กรุณาลองกดไมโครโฟนและพูดใกล้ไมค์อีกครั้ง";
    case "audio-capture":
      return "ไม่พบอุปกรณ์ไมโครโฟน กรุณาตรวจสอบการเชื่อมต่อไมโครโฟน";
    case "network":
      return "ไม่สามารถเชื่อมต่อบริการแปลงเสียงเป็นข้อความได้ กรุณาตรวจสอบอินเทอร์เน็ต";
    default:
      return `เกิดข้อผิดพลาดในการรับเสียง (${code}) กรุณาลองใหม่อีกครั้งหรือพิมพ์อาการแทน`;
  }
}

export function useVoiceInput({
  initialLang = "th-TH",
  onFinalTranscript,
}: UseVoiceInputOptions) {
  const [isSupported, setIsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>(initialLang);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onFinalRef = useRef(onFinalTranscript);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as WindowWithSpeech;
    setIsSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));

    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors on unmount
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore if already stopped
    }
    setIsListening(false);
    setInterimTranscript("");
  }, []);

  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;
    const w = window as WindowWithSpeech;
    const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setError(
        "เบราว์เซอร์นี้ยังไม่รองรับการพูดเป็นข้อความ (แนะนำ Google Chrome หรือ Microsoft Edge)"
      );
      return;
    }

    setError(null);
    setInterimTranscript("");

    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore previous session abort error
    }

    const recognition = new RecognitionCtor();
    recognition.lang = voiceLang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let finalChunk = "";
      let interimChunk = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";
        if (result.isFinal) {
          finalChunk += text;
        } else {
          interimChunk += text;
        }
      }

      setInterimTranscript(interimChunk.trim());

      const cleanedFinal = finalChunk.trim();
      if (cleanedFinal) {
        onFinalRef.current(cleanedFinal);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error !== "aborted") {
        setError(mapSpeechError(event.error));
      }
      setIsListening(false);
      setInterimTranscript("");
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript("");
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      setError("ไม่สามารถเริ่มการรับเสียงได้ กรุณาลองกดปุ่มไมโครโฟนอีกครั้ง");
      setIsListening(false);
    }
  }, [voiceLang]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const changeVoiceLang = useCallback(
    (nextLang: VoiceLang) => {
      setVoiceLang(nextLang);
      if (isListening) {
        stopListening();
      }
    },
    [isListening, stopListening]
  );

  return {
    isSupported,
    isListening,
    voiceLang,
    interimTranscript,
    error,
    startListening,
    stopListening,
    toggleListening,
    setVoiceLang: changeVoiceLang,
    clearError: () => setError(null),
  };
}
