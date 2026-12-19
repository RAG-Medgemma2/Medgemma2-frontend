import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MedGemma 2 · วิเคราะห์อาการด้วยข้อความและเสียง (Symptom Checker & RAG)",
  description:
    "พิมพ์หรือพูดเพื่อบอกอาการเป็นภาษาไทยหรือภาษาอังกฤษ ให้ MedGemma 2 ช่วยวิเคราะห์แนวโน้มอาการ พร้อมรองรับคลังเอกสารอ้างอิงทางการแพทย์ (RAG)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-surface-canvas text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
