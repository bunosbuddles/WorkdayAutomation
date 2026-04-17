import type { LlmAnswerRequest, UserProfile } from "../types";
import { buildChatMessages } from "./prompt";

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

export async function generateAnswer(request: LlmAnswerRequest, profile: UserProfile): Promise<string> {
  if (!profile.llm.apiKey) throw new Error("Add an API key in Options before generating answers.");
  const endpoint = `${profile.llm.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${profile.llm.apiKey}`
    },
    body: JSON.stringify({
      model: profile.llm.model,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: buildChatMessages(request)
    })
  });

  if (!response.ok) {
    throw new Error(`LLM request failed with HTTP ${response.status}.`);
  }
  const json = (await response.json()) as ChatCompletionResponse;
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLM response did not include content.");
  const parsed = JSON.parse(content) as { answer?: string };
  if (!parsed.answer) throw new Error("LLM response did not include an answer.");
  return parsed.answer.trim();
}
