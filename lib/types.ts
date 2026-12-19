export type UserRole = "patient" | "doctor" | "public_health" | "admin";
export type AIRating = "accurate" | "partially_accurate" | "inaccurate" | "unsafe";
export type GroundTruthSource = "lab_confirmed" | "specialist_consensus" | "hospital_followup";

export interface UserPublic {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  specialty?: string | null;
  license_no?: string | null;
  consent_accepted: boolean;
  is_active: boolean;
  created_at: string;
}

export interface DemoAccountInfo {
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
  specialty?: string | null;
}

export interface DiseaseItem {
  icd10_code: string;
  name_th: string;
  name_en: string;
  category: string;
}

export interface DocumentItem {
  id: string;
  filename: string;
  title?: string | null;
  category?: string | null;
  content_type?: string | null;
  file_size: number;
  is_active: boolean;
  chunk_count: number;
  created_at: string;
}

export interface RagConfigItem {
  id: string;
  version_name: string;
  description?: string | null;
  system_prompt: string;
  chat_model: string;
  embedding_model: string;
  top_k: number;
  temperature: number;
  score_threshold: number;
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
}

export interface Citation {
  document_id?: string | null;
  filename: string;
  chunk_index: number;
  snippet: string;
  score: number;
}

export interface DifferentialItem {
  disease: string;
  icd10_code?: string | null;
  confidence?: number | null;
  rationale?: string | null;
}

export interface CaseMessageItem {
  id: string;
  case_id: string;
  sender_role: "patient" | "assistant" | string;
  input_mode: "text" | "voice" | string;
  content: string;
  is_followup_question: boolean;
  followup_questions: string[];
  quick_replies: string[];
  confidence?: number | null;
  created_at: string;
}

export interface AIPredictionItem {
  id: string;
  case_id: string;
  rag_config_id?: string | null;
  rag_version_name?: string | null;
  model_name: string;
  predicted_disease?: string | null;
  predicted_icd10?: string | null;
  confidence_score?: number | null;
  differential_diagnoses: DifferentialItem[];
  raw_answer_markdown: string;
  red_flags_detected: boolean;
  latency_ms: number;
  citations: Citation[];
  created_at: string;
}

export interface ClinicianDiagnosisItem {
  id: string;
  case_id: string;
  clinician_id: string;
  clinician_name: string;
  clinician_role_snapshot: "doctor" | "public_health";
  clinician_specialty?: string | null;
  was_blinded: boolean;
  primary_disease: string;
  icd10_code?: string | null;
  differential_diagnoses: DifferentialItem[];
  clinical_notes?: string | null;
  confidence_level: number;
  ai_review_rating?: AIRating | null;
  ai_review_comment?: string | null;
  created_at: string;
}

export interface GroundTruthItem {
  id: string;
  case_id: string;
  final_disease: string;
  final_icd10?: string | null;
  source: GroundTruthSource;
  adjudicated_by?: string | null;
  adjudicator_name?: string | null;
  notes?: string | null;
  finalized_at: string;
}

export interface SymptomCaseItem {
  id: string;
  patient_id?: string | null;
  patient_name?: string | null;
  input_mode: "text" | "voice";
  symptom_text: string;
  patient_context?: Record<string, string | number | null> | null;
  status: "gathering_info" | "pending_review" | "reviewed" | "finalized";
  needs_followup: boolean;
  blinded: boolean;
  messages: CaseMessageItem[];
  latest_ai_prediction?: AIPredictionItem | null;
  ai_predictions: AIPredictionItem[];
  clinician_diagnoses: ClinicianDiagnosisItem[];
  ground_truth?: GroundTruthItem | null;
  created_at: string;
}

export interface GroupAccuracyMetric {
  group_key: string;
  label: string;
  evaluated_cases: number;
  correct_top1: number;
  top1_accuracy: number;
  correct_top3?: number | null;
  top3_accuracy?: number | null;
}

export interface RagVersionMetric {
  rag_config_id?: string | null;
  version_name: string;
  is_active: boolean;
  evaluated_cases: number;
  correct_top1: number;
  top1_accuracy: number;
  correct_top3: number;
  top3_accuracy: number;
}

export interface DiseaseAccuracyMetric {
  icd10_code: string;
  disease_name: string;
  total_cases: number;
  ai_correct: number;
  doctor_correct: number;
  public_health_correct: number;
}

export interface CaseComparisonRow {
  case_id: string;
  symptom_excerpt: string;
  patient_name?: string | null;
  status: string;
  final_disease?: string | null;
  final_icd10?: string | null;
  ground_truth_source?: string | null;
  ai_disease?: string | null;
  ai_icd10?: string | null;
  ai_rag_version?: string | null;
  ai_top1_match?: boolean | null;
  ai_top3_match?: boolean | null;
  ai_red_flag: boolean;
  doctor_disease?: string | null;
  doctor_icd10?: string | null;
  doctor_match?: boolean | null;
  public_health_disease?: string | null;
  public_health_icd10?: string | null;
  public_health_match?: boolean | null;
  created_at: string;
}

export interface EvaluationSummary {
  total_cases: number;
  pending_review_cases: number;
  reviewed_cases: number;
  finalized_cases: number;
  active_rag_version?: string | null;
  active_documents_count: number;
  group_metrics: GroupAccuracyMetric[];
  rag_version_metrics: RagVersionMetric[];
  ai_vs_doctor_agreement_rate?: number | null;
  ai_vs_doctor_compared: number;
  red_flag_cases_detected: number;
  ai_rating_breakdown: Record<string, number>;
  disease_metrics: DiseaseAccuracyMetric[];
  case_comparisons: CaseComparisonRow[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  timestamp: string;
  isError?: boolean;
  predicted_disease?: string | null;
  predicted_icd10?: string | null;
  red_flags_detected?: boolean;
  case_id?: string | null;
}

export interface HealthStatus {
  status: string;
  database?: string;
  chat_model?: string;
  embedding_model?: string;
  detail?: string;
}
