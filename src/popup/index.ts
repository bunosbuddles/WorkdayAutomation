import type { ContentMessage } from "../types";
import "./style.css";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
  <main class="popup">
    <h1>Workday Autofill</h1>
    <p>Analyze the current Workday application, review detected fields, then fill only what you approve.</p>
    <button id="analyze">Analyze form</button>
    <button id="fill">Fill approved</button>
    <button id="options">Options</button>
    <p id="status" role="status"></p>
  </main>
`;

document.getElementById("analyze")?.addEventListener("click", () => sendToActiveTab({ type: "WA_ANALYZE" }));
document.getElementById("fill")?.addEventListener("click", () => sendToActiveTab({ type: "WA_FILL_APPROVED" }));
document.getElementById("options")?.addEventListener("click", () => chrome.runtime.openOptionsPage());

async function sendToActiveTab(message: ContentMessage) {
  const status = document.getElementById("status")!;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab.id) {
    status.textContent = "No active tab found.";
    return;
  }
  try {
    await chrome.tabs.sendMessage(tab.id, message);
    status.textContent = "Sent to page.";
  } catch {
    status.textContent = "Open a Workday application page, then try again.";
  }
}
