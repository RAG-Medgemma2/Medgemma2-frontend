import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MedGemma 2 · Medical RAG Clinical Assistant",
  description:
    "Evidence-based Thai & English Medical RAG Assistant powered by MedGemma 2 (e4b), BGE-M3 embeddings, and PostgreSQL pgvector.",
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
