import { deleteAllLocalData, getProfile, saveProfile } from "../storage/storage";
import type { UserProfile } from "../types";
import "./style.css";

void render();

async function render() {
  const profile = await getProfile();
  document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
    <main class="options">
      <header>
        <h1>Workday Autofill Options</h1>
        <p>Defaults stay in Chrome local storage. The extension never submits applications.</p>
      </header>
      <form id="profile-form">
        ${section("Identity", "identity", profile.identity)}
        ${section("Contact", "contact", profile.contact)}
        ${section("Links", "links", profile.links)}
        ${section("Work Authorization", "workAuthorization", profile.workAuthorization)}
        ${section("Compensation", "compensation", profile.compensation)}
        ${section("Location", "location", profile.location)}
        ${section("Availability", "availability", profile.availability)}
        ${section("Work Experience", "workExperience", profile.workExperience)}
        ${section("Education", "education", profile.education)}
        ${section("EEOC Policy", "eeocPolicy", profile.eeocPolicy)}
        <section>
          <h2>Proof Points</h2>
          <label>One per line<textarea name="proofPoints" rows="6">${escapeHtml(profile.proofPoints.join("\n"))}</textarea></label>
        </section>
        <section>
          <h2>Resume</h2>
          <p>Choose the default resume to attach after you approve a resume upload field.</p>
          <input id="resume" type="file" accept=".pdf,.doc,.docx" />
          <p id="resume-name">${profile.resumeFileName ? `Current: ${escapeHtml(profile.resumeFileName)}` : "No resume saved."}</p>
        </section>
        <section>
          <h2>OpenAI-Compatible LLM</h2>
          <label>Base URL<input name="llm.baseUrl" value="${escapeHtml(profile.llm.baseUrl)}" /></label>
          <label>Model<input name="llm.model" value="${escapeHtml(profile.llm.model)}" /></label>
          <label>API Key<input name="llm.apiKey" type="password" value="${escapeHtml(profile.llm.apiKey)}" /></label>
        </section>
        <div class="actions">
          <button type="submit">Save options</button>
          <button type="button" id="delete">Delete all local data</button>
        </div>
      </form>
      <p id="status" role="status"></p>
    </main>
  `;

  const form = document.querySelector<HTMLFormElement>("#profile-form")!;
  document.getElementById("resume")?.addEventListener("change", (event) => void handleResume(event, profile));
  form.addEventListener("submit", (event) => void handleSubmit(event, profile));
  document.getElementById("delete")?.addEventListener("click", () => void handleDelete());
}

function section(title: string, groupName: keyof UserProfile, values: Record<string, string>) {
  return `
    <section>
      <h2>${title}</h2>
      ${Object.entries(values).map(([key, value]) => `
        <label>${humanize(key)}
          ${renderProfileControl(String(groupName), key, value)}
        </label>
      `).join("")}
    </section>
  `;
}

function renderProfileControl(groupName: string, key: string, value: string) {
  const name = `${groupName}.${key}`;
  const options = getDefaultOptions(groupName, key);
  if (!options) return `<input name="${name}" value="${escapeHtml(value)}" />`;
  return `
    <select name="${name}">
      ${options.map((option) => `<option value="${escapeHtml(option)}" ${option === value ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}
    </select>
  `;
}

function getDefaultOptions(groupName: string, key: string): string[] | undefined {
  const fullKey = `${groupName}.${key}`;
  const optionMap: Record<string, string[]> = {
    "contact.phone_device_type": ["Mobile", "Home", "Work", "Other"],
    "workAuthorization.authorized_us": ["Yes", "No"],
    "workAuthorization.requires_sponsorship": ["No", "Yes"],
    "availability.source": ["Career Site", "Company Website", "LinkedIn", "Indeed", "Referral", "Recruiter", "Other"],
    "workExperience.currently_work_here": ["No", "Yes"],
    "workExperience.start_month": ["", "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"],
    "workExperience.end_month": ["", "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"],
    "eeocPolicy.gender": ["Prefer not to answer", "Female", "Male", "Non-binary", "Other"],
    "eeocPolicy.race_ethnicity": ["Prefer not to answer", "Hispanic or Latino", "White", "Black or African American", "Asian", "Two or more races", "Other"],
    "eeocPolicy.veteran_status": ["Prefer not to answer", "I am not a protected veteran", "I identify as one or more classifications of protected veteran"],
    "eeocPolicy.disability": ["Prefer not to answer", "No, I do not have a disability", "Yes, I have a disability"]
  };
  return optionMap[fullKey];
}

async function handleSubmit(event: Event, existing: UserProfile) {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const formData = new FormData(form);
  const next = JSON.parse(JSON.stringify(existing)) as UserProfile;

  for (const [name, raw] of formData.entries()) {
    const value = String(raw);
    if (name === "proofPoints") {
      next.proofPoints = value.split("\n").map((line) => line.trim()).filter(Boolean);
      continue;
    }
    const [group, key] = name.split(".");
    if (!group || !key) continue;
    const record = (next as unknown as Record<string, Record<string, string>>)[group];
    if (record) record[key] = value;
  }

  await saveProfile(next);
  document.getElementById("status")!.textContent = "Saved.";
}

async function handleResume(event: Event, profile: UserProfile) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  profile.resumeFileName = file.name;
  profile.resumeDataUrl = await readFileDataUrl(file);
  await saveProfile(profile);
  document.getElementById("resume-name")!.textContent = `Current: ${file.name}`;
}

async function handleDelete() {
  await deleteAllLocalData();
  document.getElementById("status")!.textContent = "Deleted local profile and cache.";
  await render();
}

function readFileDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function humanize(key: string) {
  return key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
