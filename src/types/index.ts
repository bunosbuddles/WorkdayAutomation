export type FieldStatus =
  | "approved"
  | "needs_review"
  | "needs_ai"
  | "failed"
  | "ignored";

export type FieldCategory =
  | "identity"
  | "contact"
  | "links"
  | "work_authorization"
  | "sponsorship"
  | "location"
  | "compensation"
  | "availability"
  | "work_experience"
  | "education"
  | "source"
  | "resume_upload"
  | "eeoc"
  | "free_text"
  | "unknown";

export type FieldTag = "input" | "textarea" | "select" | "button" | "custom";

export interface FieldDescriptor {
  fieldId: string;
  tag: FieldTag;
  inputType?: string;
  labelText: string;
  placeholder?: string;
  ariaLabel?: string;
  nearbyText?: string;
  name?: string;
  id?: string;
  options?: string[];
  required: boolean;
  maxLength?: number;
  domPath: string;
  workdayHints?: Record<string, string>;
}

export interface ClassificationResult {
  fieldId: string;
  category: FieldCategory;
  confidence: number;
  proposedValue?: string;
  source: "profile" | "workday_rule" | "cache" | "llm" | "manual" | "none";
  status: FieldStatus;
  reason: string;
}

export interface UserProfile {
  identity: Record<string, string>;
  contact: Record<string, string>;
  links: Record<string, string>;
  workAuthorization: Record<string, string>;
  compensation: Record<string, string>;
  location: Record<string, string>;
  availability: Record<string, string>;
  workExperience: Record<string, string>;
  education: Record<string, string>;
  eeocPolicy: Record<string, string>;
  proofPoints: string[];
  resumeFileName?: string;
  resumeDataUrl?: string;
  llm: {
    baseUrl: string;
    apiKey: string;
    model: string;
  };
}

export interface JobContext {
  cacheKey: string;
  company: string;
  role: string;
  summary: string;
  keywords: string[];
  source: "deterministic" | "llm_summary" | "manual";
}

export interface LlmAnswerRequest {
  question: string;
  fieldId: string;
  company: string;
  role: string;
  jobSummary: string;
  keywords: string[];
  candidateProofPoints: string[];
  constraints: {
    maxWords?: number;
    maxChars?: number;
    tone: "direct_specific_confident";
    doNotInvent: true;
  };
}

export interface FieldState {
  descriptor: FieldDescriptor;
  classification: ClassificationResult;
  value: string;
  edited: boolean;
}

export interface ExtensionCache {
  fieldMappings: Record<string, ClassificationResult>;
  jobContexts: Record<string, JobContext>;
  generatedAnswers: Record<string, string>;
}

export interface AnalyzeResult {
  jobContext: JobContext;
  fields: FieldState[];
}

export type ContentMessage =
  | { type: "WA_ANALYZE" }
  | { type: "WA_FILL_APPROVED" }
  | { type: "WA_GENERATE_FIELD"; fieldId: string }
  | { type: "WA_UPDATE_FIELD"; fieldId: string; value: string; status: FieldStatus }
  | { type: "WA_DELETE_DATA" };
