export interface DocumentItem {
  id: string;
  filename: string;
  content_type?: string | null;
  file_size: number;
  chunk_count: number;
  created_at: string;
}

export interface Citation {
  document_id: string;
  filename: string;
  chunk_index: number;
  snippet: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  timestamp: string;
  isError?: boolean;
}

export interface HealthStatus {
  status: string;
  database?: string;
  chat_model?: string;
  embedding_model?: string;
  detail?: string;
}
