import type { FieldState, UserProfile } from "../types";
import { cssEscape } from "./cssEscape";
import { queryByDomPath } from "./domPath";
import { normalizeText } from "./normalize";

export type FillResult = { ok: boolean; message: string };

export async function fillField(state: FieldState, profile: UserProfile): Promise<FillResult> {
  const element = queryByDomPath(state.descriptor.domPath);
  if (!element) return { ok: false, message: "Field is no longer visible on the page." };

  try {
    if (state.descriptor.inputType === "file") {
      return fillFile(element, profile);
    }
    if (element instanceof HTMLInputElement) {
      if (element.type === "checkbox" || element.type === "radio") return fillCheckable(element, state.value);
      element.value = state.value;
      dispatchInput(element);
      return { ok: true, message: "Filled input." };
    }
    if (element instanceof HTMLTextAreaElement) {
      element.value = state.value;
      dispatchInput(element);
      return { ok: true, message: "Filled textarea." };
    }
    if (element instanceof HTMLSelectElement) {
      return fillSelect(element, state.value);
    }
    if (isWorkdayDropdownButton(element)) {
      return await fillWorkdayDropdown(element, state.value);
    }
    return { ok: false, message: "Unsupported custom control; left unchanged." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Unknown fill error." };
  }
}

async function fillWorkdayDropdown(button: HTMLElement, value: string): Promise<FillResult> {
  if (!value) return { ok: false, message: "No dropdown value configured." };
  button.dispatchEvent(mouseEvent(button, "mousedown"));
  button.dispatchEvent(mouseEvent(button, "mouseup"));
  button.click();
  const listbox = await waitForListbox(button);
  if (!listbox) return { ok: false, message: "Opened dropdown, but no Workday option list was found." };

  const option = findMatchingOption(listbox, value);
  if (!option) return { ok: false, message: `No Workday dropdown option matched "${value}".` };

  dispatchActivationSequence(option);
  dispatchInput(button);
  return { ok: true, message: `Selected "${option.textContent?.trim() || value}".` };
}

function isWorkdayDropdownButton(element: HTMLElement): boolean {
  return element instanceof HTMLButtonElement && element.getAttribute("aria-haspopup") === "listbox";
}

async function waitForListbox(button: HTMLElement): Promise<HTMLElement | null> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const controlledId = button.getAttribute("aria-controls");
    const controlled = controlledId ? document.getElementById(controlledId) ?? document.querySelector<HTMLElement>(`#${cssEscape(controlledId)}`) : null;
    const directListbox = controlled?.matches("[role='listbox']") ? controlled : controlled?.querySelector<HTMLElement>("[role='listbox']");
    const anyListbox = directListbox ?? findVisibleListbox();
    if (anyListbox) return anyListbox;
    await sleep(100);
  }
  return null;
}

function findVisibleListbox(): HTMLElement | null {
  return Array.from(document.querySelectorAll<HTMLElement>("[role='listbox'], [data-automation-id='menu']")).find((candidate) => {
    const rect = candidate.getBoundingClientRect();
    const style = window.getComputedStyle(candidate);
    return style.display !== "none"
      && style.visibility !== "hidden"
      && (rect.width > 0 && rect.height > 0 || navigator.userAgent.includes("jsdom"));
  }) ?? null;
}

function findMatchingOption(listbox: HTMLElement, value: string): HTMLElement | null {
  const options = Array.from(listbox.querySelectorAll<HTMLElement>("[role='option'], [data-automation-id='promptOption'], [data-automation-id='menuItem']"));
  const normalizedValue = normalizeText(value);
  const matched = options.find((option) => {
    const label = option.getAttribute("data-automation-label")
      || option.getAttribute("aria-label")
      || option.textContent
      || "";
    const normalizedLabel = normalizeText(label);
    return normalizedLabel === normalizedValue
      || normalizedLabel.includes(normalizedValue)
      || normalizedValue.includes(normalizedLabel);
  });
  return matched?.closest<HTMLElement>("[role='option'], [data-automation-id='menuItem']") ?? matched ?? null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mouseEvent(element: HTMLElement, type: string): MouseEvent {
  const view = element.ownerDocument.defaultView ?? window;
  return new view.MouseEvent(type, { bubbles: true, cancelable: true });
}

function dispatchActivationSequence(element: HTMLElement) {
  element.focus();
  dispatchPointerEvent(element, "pointerover");
  element.dispatchEvent(mouseEvent(element, "mouseover"));
  dispatchPointerEvent(element, "pointermove");
  element.dispatchEvent(mouseEvent(element, "mousemove"));
  dispatchPointerEvent(element, "pointerdown");
  element.dispatchEvent(mouseEvent(element, "mousedown"));
  dispatchPointerEvent(element, "pointerup");
  element.dispatchEvent(mouseEvent(element, "mouseup"));
  element.click();
}

function dispatchPointerEvent(element: HTMLElement, type: string) {
  const view = element.ownerDocument.defaultView ?? window;
  if (!("PointerEvent" in view)) return;
  element.dispatchEvent(new view.PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerType: "mouse",
    isPrimary: true
  }));
}

function fillSelect(element: HTMLSelectElement, value: string) {
  const option = Array.from(element.options).find((candidate) => {
    const text = candidate.textContent?.trim().toLowerCase();
    return text === value.toLowerCase() || candidate.value.toLowerCase() === value.toLowerCase();
  });
  if (!option) return { ok: false, message: `No select option matched "${value}".` };
  element.value = option.value;
  dispatchInput(element);
  return { ok: true, message: "Selected option." };
}

function fillCheckable(element: HTMLInputElement, value: string) {
  const normalized = value.toLowerCase();
  element.checked = ["yes", "true", "checked", "1"].includes(normalized);
  dispatchInput(element);
  return { ok: true, message: "Updated checkbox/radio." };
}

function fillFile(element: HTMLElement, profile: UserProfile) {
  if (!(element instanceof HTMLInputElement) || element.type !== "file") {
    return { ok: false, message: "Resume upload target is not a file input." };
  }
  if (!profile.resumeDataUrl || !profile.resumeFileName) {
    return { ok: false, message: "No resume file is configured in Options." };
  }
  const file = dataUrlToFile(profile.resumeDataUrl, profile.resumeFileName);
  const transfer = new DataTransfer();
  transfer.items.add(file);
  element.files = transfer.files;
  dispatchInput(element);
  return { ok: true, message: "Attached configured resume." };
}

function dataUrlToFile(dataUrl: string, fileName: string): File {
  const [header, base64] = dataUrl.split(",");
  const mime = header.match(/data:(.*);base64/)?.[1] ?? "application/octet-stream";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], fileName, { type: mime });
}

function dispatchInput(element: HTMLElement) {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}
