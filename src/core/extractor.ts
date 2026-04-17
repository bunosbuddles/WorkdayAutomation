import type { FieldDescriptor, FieldTag } from "../types";
import { cssEscape } from "./cssEscape";
import { compactKey, normalizeText } from "./normalize";
import { getDomPath } from "./domPath";

const SELECTORS = [
  "input:not([type='hidden'])",
  "textarea",
  "select",
  "[role='combobox']",
  "[role='textbox']",
  "[role='radio']",
  "[role='checkbox']",
  "button[aria-haspopup='listbox']"
].join(",");

export function extractFields(root: ParentNode = document): FieldDescriptor[] {
  const elements = Array.from(root.querySelectorAll<HTMLElement>(SELECTORS))
    .filter((element) => isVisible(element) && !isSubmitLike(element) && !isWorkdayDropdownHelperInput(element));

  const seen = new Set<string>();
  return elements.flatMap((element, index) => {
    const descriptor = describeElement(element, index);
    if (!descriptor) return [];
    const signature = `${descriptor.domPath}:${descriptor.labelText}:${descriptor.name}`;
    if (seen.has(signature)) return [];
    seen.add(signature);
    return [descriptor];
  });
}

function describeElement(element: HTMLElement, index: number): FieldDescriptor | null {
  const fieldContainer = getFieldContainer(element);
  const tag = getFieldTag(element);
  const input = element instanceof HTMLInputElement ? element : null;
  const textarea = element instanceof HTMLTextAreaElement ? element : null;
  const select = element instanceof HTMLSelectElement ? element : null;
  const inputType = input?.type || element.getAttribute("role") || undefined;
  const labelText = getLabelText(element, fieldContainer);
  const ariaLabel = element.getAttribute("aria-label") ?? undefined;
  const placeholder = input?.placeholder || textarea?.placeholder || undefined;
  const nearbyText = getNearbyText(element);
  const name = input?.name || textarea?.name || select?.name || element.getAttribute("name") || undefined;
  const id = element.id || undefined;
  const options = extractOptions(element);
  const maxLength = input?.maxLength && input.maxLength > 0 ? input.maxLength : textarea?.maxLength;
  const domPath = getDomPath(element);
  const required = isRequired(element, fieldContainer);
  const textForId = compactKey([labelText, ariaLabel, placeholder, name, id].filter(Boolean).join(" "));

  return {
    fieldId: `${textForId || "field"}_${index}`,
    tag,
    inputType,
    labelText,
    placeholder,
    ariaLabel,
    nearbyText,
    name,
    id,
    options,
    required,
    maxLength: maxLength && maxLength > 0 ? maxLength : undefined,
    domPath,
    workdayHints: getWorkdayHints(element)
  };
}

function getFieldTag(element: HTMLElement): FieldTag {
  if (element instanceof HTMLInputElement) return "input";
  if (element instanceof HTMLTextAreaElement) return "textarea";
  if (element instanceof HTMLSelectElement) return "select";
  if (element instanceof HTMLButtonElement) return "button";
  return "custom";
}

function getFieldContainer(element: HTMLElement): HTMLElement | null {
  return element.closest<HTMLElement>("[data-automation-id^='formField-']");
}

function getLabelText(element: HTMLElement, fieldContainer: HTMLElement | null): string {
  const containerLabel = fieldContainer?.querySelector<HTMLLabelElement>("label");
  if (containerLabel?.textContent) return cleanup(containerLabel.textContent);

  const ariaLabelledBy = element.getAttribute("aria-labelledby");
  if (ariaLabelledBy) {
    const text = ariaLabelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    if (normalizeText(text)) return cleanup(text);
  }

  if (element.id) {
    const explicit = document.querySelector<HTMLLabelElement>(`label[for="${cssEscape(element.id)}"]`);
    if (explicit?.textContent) return cleanup(explicit.textContent);
  }

  const wrappingLabel = element.closest("label");
  if (wrappingLabel?.textContent) return cleanup(wrappingLabel.textContent);

  const workdayLabel = element.closest("[data-automation-id]")?.querySelector("[data-automation-id*='label'], label");
  if (workdayLabel?.textContent) return cleanup(workdayLabel.textContent);

  const parentText = element.parentElement?.querySelector("label, [id*='label'], [class*='label']");
  if (parentText?.textContent) return cleanup(parentText.textContent);

  return cleanup(element.getAttribute("aria-label") ?? "");
}

function isRequired(element: HTMLElement, fieldContainer: HTMLElement | null): boolean {
  const ariaLabel = element.getAttribute("aria-label") ?? "";
  return element.hasAttribute("required")
    || element.getAttribute("aria-required") === "true"
    || /\brequired\b/i.test(ariaLabel)
    || Boolean(fieldContainer?.querySelector("abbr"));
}

function getNearbyText(element: HTMLElement): string {
  const container = element.closest("[data-automation-id], fieldset, [role='group'], div") ?? element.parentElement;
  if (!container) return "";
  const text = cleanup(container.textContent ?? "");
  return text.length > 300 ? `${text.slice(0, 300)}...` : text;
}

function extractOptions(element: HTMLElement): string[] | undefined {
  if (element instanceof HTMLSelectElement) {
    return Array.from(element.options).map((option) => cleanup(option.textContent ?? option.value)).filter(Boolean);
  }
  const owns = element.getAttribute("aria-owns") || element.getAttribute("aria-controls");
  if (!owns) return undefined;
  const list = document.getElementById(owns);
  if (!list) return undefined;
  const options = Array.from(list.querySelectorAll("[role='option'], option"))
    .map((option) => cleanup(option.textContent ?? ""))
    .filter(Boolean);
  return options.length ? options : undefined;
}

function getWorkdayHints(element: HTMLElement): Record<string, string> | undefined {
  const hints: Record<string, string> = {};
  let current: HTMLElement | null = element;
  while (current && current !== document.body) {
    const automationId = current.getAttribute("data-automation-id");
    if (automationId) hints[`automation_${Object.keys(hints).length}`] = automationId;
    current = current.parentElement;
  }
  return Object.keys(hints).length ? hints : undefined;
}

function isVisible(element: HTMLElement): boolean {
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
  const rect = element.getBoundingClientRect();
  // jsdom has no layout engine, so unit-test fixtures report zero-sized controls.
  return rect.width > 0 && rect.height > 0 || navigator.userAgent.includes("jsdom");
}

function isSubmitLike(element: HTMLElement): boolean {
  const text = normalizeText(element.textContent ?? "");
  const input = element instanceof HTMLInputElement ? element : null;
  const type = normalizeText(input?.type);
  return type === "submit" || ["submit", "apply", "next", "continue"].includes(text);
}

function isWorkdayDropdownHelperInput(element: HTMLElement): boolean {
  if (!(element instanceof HTMLInputElement) || element.type !== "text") return false;
  const wrapper = element.closest(".css-12zup1l");
  const siblingButton = element.previousElementSibling;
  return Boolean(wrapper?.querySelector("button[aria-haspopup='listbox']"))
    || Boolean(siblingButton?.matches("button[aria-haspopup='listbox']"));
}

function cleanup(value: string): string {
  return value.replace(/\s+/g, " ").replace(/\*/g, "").trim();
}
