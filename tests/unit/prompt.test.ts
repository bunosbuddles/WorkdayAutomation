import { describe, expect, it } from "vitest";
import { buildAnswerRequest, buildChatMessages } from "../../src/llm/prompt";
import { defaultProfile } from "../../src/storage/defaults";
import type { JobContext } from "../../src/types";

describe("LLM prompt builder", () => {
  it("builds a minimal request without sensitive contact fields", () => {
    const profile = JSON.parse(JSON.stringify(defaultProfile)) as typeof defaultProfile;
    profile.contact.phone = "555-111-2222";
    profile.proofPoints = ["Built workflow automation for operations teams."];
    const job: JobContext = {
      cacheKey: "acme-ai-engineer",
      company: "Acme",
      role: "AI Engineer",
      summary: "Build LLM workflows.",
      keywords: ["LLM", "workflow"],
      source: "deterministic"
    };
    const request = buildAnswerRequest("field-1", "Why this role?", job, profile);
    const messages = buildChatMessages(request);
    const payload = JSON.stringify(messages);
    expect(payload).toContain("Why this role?");
    expect(payload).toContain("Built workflow automation");
    expect(payload).not.toContain("555-111-2222");
  });
});
