import type { JobContext, LlmAnswerRequest, UserProfile } from "../types";
import { profileHashSeed, compactKey } from "../core/normalize";

export function buildAnswerRequest(
  fieldId: string,
  question: string,
  job: JobContext,
  profile: UserProfile
): LlmAnswerRequest {
  return {
    question,
    fieldId,
    company: job.company,
    role: job.role,
    jobSummary: job.summary,
    keywords: job.keywords.slice(0, 8),
    candidateProofPoints: profile.proofPoints.filter(Boolean).slice(0, 5),
    constraints: {
      maxWords: 120,
      tone: "direct_specific_confident",
      doNotInvent: true
    }
  };
}

export function buildAnswerCacheKey(request: LlmAnswerRequest, profile: UserProfile): string {
  return compactKey(`${request.company}:${request.role}:${request.question}:${profileHashSeed(profile.proofPoints)}`);
}

export function buildChatMessages(request: LlmAnswerRequest) {
  return [
    {
      role: "system",
      content: [
        "You write concise job application answers.",
        "Use only the facts provided.",
        "Do not invent experience, metrics, credentials, addresses, phone numbers, or demographic information.",
        "Tone: direct, specific, confident, no fluff.",
        "Return JSON only: {\"answer\":\"...\"}."
      ].join(" ")
    },
    {
      role: "user",
      content: JSON.stringify(request)
    }
  ];
}
