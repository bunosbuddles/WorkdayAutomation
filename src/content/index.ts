import { classifyField } from "../core/classifier";
import { extractFields } from "../core/extractor";
import { fillField } from "../core/filler";
import { extractJobContext } from "../core/jobContext";
import { generateAnswer } from "../llm/client";
import { buildAnswerCacheKey, buildAnswerRequest } from "../llm/prompt";
import { getCache, getProfile, saveCache } from "../storage/storage";
import type { AnalyzeResult, FieldState, FieldStatus } from "../types";
import { contentStyles } from "./styles";

let current: AnalyzeResult | null = null;

void bootstrap();

async function bootstrap() {
  injectStyles();
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    void handleMessage(message).then(sendResponse).catch((error) => sendResponse({ ok: false, error: String(error) }));
    return true;
  });
}

async function handleMessage(message: { type: string; fieldId?: string; value?: string; status?: FieldStatus }) {
  if (message.type === "WA_ANALYZE") {
    current = await analyze();
    renderPanel(current);
    return { ok: true, result: current };
  }
  if (message.type === "WA_FILL_APPROVED") {
    return { ok: true, result: await fillApproved() };
  }
  return { ok: false, error: "Unknown message type." };
}

async function analyze(): Promise<AnalyzeResult> {
  const [profile, cache] = await Promise.all([getProfile(), getCache()]);
  const jobContext = extractJobContext();
  const fields = extractFields().map<FieldState>((descriptor) => {
    const classification = classifyField(descriptor, profile, cache);
    return {
      descriptor,
      classification,
      value: classification.proposedValue ?? "",
      edited: false
    };
  });

  cache.jobContexts[jobContext.cacheKey] = jobContext;
  await saveCache(cache);
  paintHighlights(fields);
  return { jobContext, fields };
}

function renderPanel(result: AnalyzeResult) {
  document.getElementById("wa-panel")?.remove();
  const panel = document.createElement("aside");
  panel.id = "wa-panel";
  panel.innerHTML = `
    <div class="wa-header">
      <h2>Workday Autofill</h2>
      <p>${escapeHtml(result.jobContext.role)} · ${escapeHtml(result.jobContext.company)}</p>
    </div>
    <div class="wa-actions">
      <button class="wa-button" data-wa-action="fill">Fill Approved</button>
      <button class="wa-button secondary" data-wa-action="reanalyze">Re-analyze</button>
      <button class="wa-button secondary" data-wa-action="close">Close</button>
    </div>
    <div>${result.fields.map(renderField).join("")}</div>
  `;
  panel.addEventListener("click", (event) => void handlePanelClick(event));
  panel.addEventListener("input", handlePanelInput);
  document.body.append(panel);
}

function renderField(field: FieldState): string {
  const label = field.descriptor.labelText || field.descriptor.ariaLabel || field.descriptor.placeholder || field.descriptor.name || "Unlabeled field";
  const canGenerate = field.classification.status === "needs_ai" || field.classification.category === "free_text";
  return `
    <section class="wa-field" data-wa-field="${field.descriptor.fieldId}">
      <div class="wa-field-title">
        <span>${escapeHtml(label)}</span>
        <span class="wa-badge">${field.classification.status} · ${Math.round(field.classification.confidence * 100)}%</span>
      </div>
      <small>${escapeHtml(field.classification.reason)}</small>
      ${renderValueControl(field)}
      <div class="wa-field-row">
        <button class="wa-button secondary" data-wa-action="approve" data-wa-id="${field.descriptor.fieldId}">Approve</button>
        ${canGenerate ? `<button class="wa-button secondary" data-wa-action="generate" data-wa-id="${field.descriptor.fieldId}">Generate</button>` : ""}
        <button class="wa-button secondary" data-wa-action="skip" data-wa-id="${field.descriptor.fieldId}">Skip</button>
      </div>
    </section>
`;
}

function renderValueControl(field: FieldState): string {
  const options = field.descriptor.options;
  if (options?.length) {
    return `
      <select>
        <option value=""></option>
        ${options.map((option) => `<option value="${escapeHtml(option)}" ${option === field.value ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}
      </select>
    `;
  }
  return `<textarea rows="3">${escapeHtml(field.value)}</textarea>`;
}

async function handlePanelClick(event: Event) {
  const target = event.target as HTMLElement;
  const action = target.getAttribute("data-wa-action");
  if (!action) return;

  if (action === "fill") {
    const results = await fillApproved();
    toast(results.map((result) => result.message).join(" "));
  } else if (action === "reanalyze") {
    current = await analyze();
    renderPanel(current);
  } else if (action === "close") {
    document.getElementById("wa-panel")?.remove();
  } else if (action === "approve" || action === "skip") {
    updateStatus(target.getAttribute("data-wa-id") ?? "", action === "approve" ? "approved" : "ignored");
  } else if (action === "generate") {
    await generateForField(target.getAttribute("data-wa-id") ?? "");
  }
}

function handlePanelInput(event: Event) {
  const control = event.target as HTMLTextAreaElement | HTMLSelectElement;
  const section = control.closest<HTMLElement>("[data-wa-field]");
  const fieldId = section?.getAttribute("data-wa-field");
  const field = current?.fields.find((candidate) => candidate.descriptor.fieldId === fieldId);
  if (!field) return;
  field.value = control.value;
  field.edited = true;
  field.classification.source = "manual";
  field.classification.status = "needs_review";
  paintHighlights(current?.fields ?? []);
}

function updateStatus(fieldId: string, status: FieldStatus) {
  const field = current?.fields.find((candidate) => candidate.descriptor.fieldId === fieldId);
  if (!field || !current) return;
  field.classification.status = status;
  renderPanel(current);
  paintHighlights(current.fields);
}

async function generateForField(fieldId: string) {
  if (!current) return;
  const field = current.fields.find((candidate) => candidate.descriptor.fieldId === fieldId);
  if (!field) return;
  const [profile, cache] = await Promise.all([getProfile(), getCache()]);
  const question = field.descriptor.labelText || field.descriptor.nearbyText || field.descriptor.placeholder || "Application question";
  const request = buildAnswerRequest(fieldId, question, current.jobContext, profile);
  const cacheKey = buildAnswerCacheKey(request, profile);
  const answer = cache.generatedAnswers[cacheKey] ?? await generateAnswer(request, profile);
  cache.generatedAnswers[cacheKey] = answer;
  await saveCache(cache);
  field.value = answer;
  field.classification = {
    ...field.classification,
    proposedValue: answer,
    source: "llm",
    status: "needs_review",
    reason: "Generated answer requires approval before filling"
  };
  renderPanel(current);
  paintHighlights(current.fields);
}

async function fillApproved() {
  if (!current) current = await analyze();
  const profile = await getProfile();
  const results = [];
  for (const field of current.fields.filter((candidate) => candidate.classification.status === "approved")) {
    const result = await fillField(field, profile);
    if (!result.ok) {
      field.classification.status = "failed";
      field.classification.reason = result.message;
    }
    results.push({ fieldId: field.descriptor.fieldId, ...result });
  }
  renderPanel(current);
  paintHighlights(current.fields);
  return results;
}

function paintHighlights(fields: FieldState[]) {
  document.querySelectorAll(".wa-highlight").forEach((element) => {
    element.classList.remove("wa-highlight");
    element.removeAttribute("data-wa-status");
  });
  for (const field of fields) {
    const element = document.querySelector<HTMLElement>(field.descriptor.domPath);
    if (!element) continue;
    element.classList.add("wa-highlight");
    element.setAttribute("data-wa-status", field.classification.status);
    element.title = `Workday Autofill: ${field.classification.status} (${Math.round(field.classification.confidence * 100)}%)`;
  }
}

function injectStyles() {
  if (document.getElementById("wa-styles")) return;
  const style = document.createElement("style");
  style.id = "wa-styles";
  style.textContent = contentStyles;
  document.documentElement.append(style);
}

function toast(message: string) {
  const node = document.createElement("div");
  node.className = "wa-toast";
  node.textContent = message || "No approved fields to fill.";
  document.body.append(node);
  setTimeout(() => node.remove(), 4500);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
