import type { ClassificationResult, ExtensionCache, FieldCategory, FieldDescriptor, UserProfile } from "../types";
import { compactKey, includesAny, normalizeText } from "./normalize";

interface Rule {
  category: FieldCategory;
  keys: string[];
  profilePath?: keyof UserProfile;
  profileKeys?: string[];
  sensitive?: boolean;
  optionalAutofill?: boolean;
}

const RULES: Rule[] = [
  { category: "identity", keys: ["first name", "given name"], profilePath: "identity", profileKeys: ["first_name"], optionalAutofill: true },
  { category: "identity", keys: ["last name", "family name", "surname"], profilePath: "identity", profileKeys: ["last_name"], optionalAutofill: true },
  { category: "identity", keys: ["full name", "legal name"], profilePath: "identity", profileKeys: ["full_name"], optionalAutofill: true },
  { category: "contact", keys: ["email", "e mail"], profilePath: "contact", profileKeys: ["email"], optionalAutofill: true },
  { category: "contact", keys: ["phone device type", "phone type", "device type"], profilePath: "contact", profileKeys: ["phone_device_type"], optionalAutofill: true },
  { category: "contact", keys: ["phone", "mobile", "telephone"], profilePath: "contact", profileKeys: ["phone"], optionalAutofill: true },
  { category: "links", keys: ["linkedin"], profilePath: "links", profileKeys: ["linkedin"] },
  { category: "links", keys: ["github"], profilePath: "links", profileKeys: ["github"] },
  { category: "links", keys: ["portfolio", "website", "personal site"] , profilePath: "links", profileKeys: ["portfolio"] },
  { category: "work_authorization", keys: ["authorized to work", "legally authorized", "work authorization"], profilePath: "workAuthorization", profileKeys: ["authorized_us"] },
  { category: "sponsorship", keys: ["sponsorship", "visa sponsorship", "require sponsorship"], profilePath: "workAuthorization", profileKeys: ["requires_sponsorship"], sensitive: true },
  { category: "compensation", keys: ["salary", "compensation", "desired pay", "pay expectation"], profilePath: "compensation", profileKeys: ["salary_expectation"] },
  { category: "location", keys: ["address line 1", "address 1", "street address", "address"], profilePath: "location", profileKeys: ["address_line_1"], optionalAutofill: true },
  { category: "location", keys: ["address line 2", "address 2", "apartment", "unit", "suite"], profilePath: "location", profileKeys: ["address_line_2"] },
  { category: "location", keys: ["city", "town", "town city", "city town"], profilePath: "location", profileKeys: ["city"], optionalAutofill: true },
  { category: "location", keys: ["state", "province", "region", "state province"], profilePath: "location", profileKeys: ["state"], optionalAutofill: true },
  { category: "location", keys: ["country"], profilePath: "location", profileKeys: ["country"], optionalAutofill: true },
  { category: "location", keys: ["postal code", "zip code", "zip postal", "postal zip"], profilePath: "location", profileKeys: ["postal_code"], optionalAutofill: true },
  { category: "availability", keys: ["start date", "available start", "notice period"], profilePath: "availability", profileKeys: ["start_date", "notice_period"] },
  { category: "source", keys: ["how did you hear", "source", "heard about us", "where did you hear", "how did you find"], profilePath: "availability", profileKeys: ["source"], optionalAutofill: true },
  { category: "work_experience", keys: ["job title"], profilePath: "workExperience", profileKeys: ["job_title"], optionalAutofill: true },
  { category: "work_experience", keys: ["company"], profilePath: "workExperience", profileKeys: ["company_name"], optionalAutofill: true },
  { category: "work_experience", keys: ["location"], profilePath: "workExperience", profileKeys: ["location"], optionalAutofill: true },
  { category: "work_experience", keys: ["i currently work here"], profilePath: "workExperience", profileKeys: ["currently_work_here"], optionalAutofill: true },
  { category: "work_experience", keys: ["role description"], profilePath: "workExperience", profileKeys: ["role_description"], optionalAutofill: true },
  { category: "education", keys: ["school or university", "school", "university"], profilePath: "education", profileKeys: ["school_name"], optionalAutofill: true },
  { category: "education", keys: ["degree"], profilePath: "education", profileKeys: ["degree"], optionalAutofill: true },
  { category: "education", keys: ["field of study"], profilePath: "education", profileKeys: ["field_of_study"] },
  { category: "resume_upload", keys: ["resume", "cv", "curriculum vitae"], profilePath: undefined, optionalAutofill: true },
  { category: "eeoc", keys: ["gender", "race", "ethnicity", "veteran", "disability"], profilePath: "eeocPolicy", profileKeys: ["gender", "race_ethnicity", "veteran_status", "disability"], sensitive: true }
];

const FREE_TEXT_HINTS = [
  "why",
  "tell us",
  "describe",
  "cover letter",
  "additional information",
  "anything else",
  "experience with",
  "interest in"
];

export function classifyField(
  field: FieldDescriptor,
  profile: UserProfile,
  cache: ExtensionCache
): ClassificationResult {
  const primaryBlob = [
    field.labelText,
    field.ariaLabel,
    field.placeholder,
    field.name,
    field.id,
    Object.values(field.workdayHints ?? {}).join(" ")
  ].filter(Boolean).join(" ");
  const labelBlob = [primaryBlob, field.nearbyText].filter(Boolean).join(" ");
  const primaryNormalized = normalizeText(primaryBlob);
  const normalized = normalizeText(labelBlob);
  const hasUsableLabel = Boolean(normalizeText([field.labelText, field.ariaLabel, field.placeholder].filter(Boolean).join(" ")));

  if (includesAny(primaryNormalized, ["phone extension", "extension"])) {
    return {
      fieldId: field.fieldId,
      category: "contact",
      confidence: 1,
      source: "none",
      status: "ignored",
      reason: "Phone extension is intentionally left blank"
    };
  }

  const dateClassification = classifyWorkdayDatePart(field, profile, primaryNormalized);
  if (dateClassification) return dateClassification;

  if (!hasUsableLabel && field.inputType !== "file") {
    return {
      fieldId: field.fieldId,
      category: "unknown",
      confidence: 0,
      source: "none",
      status: "ignored",
      reason: "Skipped unlabeled field by default"
    };
  }

  const mappingKey = compactKey(labelBlob);
  const cached = cache.fieldMappings[mappingKey];

  if (cached) {
    return {
      ...cached,
      fieldId: field.fieldId,
      confidence: Math.min(1, cached.confidence + 0.1),
      reason: `Cached approved mapping: ${cached.reason}`
    };
  }

  const matchingRules = rankRules(
    RULES.filter((rule) => includesAny(primaryNormalized, rule.keys) || includesAny(normalized, rule.keys)),
    field,
    primaryNormalized,
    normalized
  );
  const workdayBoost = field.workdayHints ? 0.18 : 0;
  const freeText = isFreeText(field, normalized);

  if (freeText && matchingRules.length === 0) {
    return {
      fieldId: field.fieldId,
      category: "free_text",
      confidence: 0.45,
      source: "none",
      status: field.required ? "needs_ai" : "ignored",
      reason: field.required
        ? "Open-ended required text field needs user-approved generation"
        : "Skipped optional open-ended field by default"
    };
  }

  const rule = matchingRules[0];
  if (!rule) {
    return {
      fieldId: field.fieldId,
      category: "unknown",
      confidence: 0.2,
      source: "none",
      status: "failed",
      reason: "No deterministic rule matched this field"
    };
  }

  const value = getProfileValue(rule, profile, field);
  let confidence = 0.45 + workdayBoost;
  const exact = rule.keys.some((key) => normalizeText(field.labelText) === normalizeText(key));
  if (exact) confidence += 0.3;
  if (includesAny(field.labelText, rule.keys)) confidence += 0.2;
  if (includesAny(field.placeholder ?? "", rule.keys)) confidence += 0.1;
  if (isCompatibleType(field, rule.category)) confidence += 0.15;
  if (field.options?.length && value && optionMatches(field.options, value)) confidence += 0.15;
  if (!value && rule.category !== "resume_upload") confidence -= 0.35;
  if (rule.sensitive) confidence -= 0.2;
  if (freeText) confidence -= 0.25;

  confidence = Math.max(0, Math.min(1, confidence));
  const status = toStatus(confidence, rule.category, Boolean(value), Boolean(rule.sensitive));
  const finalStatus = !field.required && !rule.optionalAutofill && status !== "failed" ? "ignored" : status;

  return {
    fieldId: field.fieldId,
    category: rule.category,
    confidence,
    proposedValue: value,
    source: rule.category === "resume_upload" ? "profile" : value ? "profile" : "none",
    status: finalStatus,
    reason: finalStatus === "ignored"
      ? "Skipped optional field by default"
      : rule.sensitive
      ? "Sensitive field requires explicit review"
      : `Matched ${rule.category} using label/Workday signals`
  };
}

function classifyWorkdayDatePart(
  field: FieldDescriptor,
  profile: UserProfile,
  primaryNormalized: string
): ClassificationResult | null {
  const automation = normalizeText(Object.values(field.workdayHints ?? {}).join(" "));
  const isMonth = includesAny(primaryNormalized, ["month"]) || automation.includes("month");
  const isYear = includesAny(primaryNormalized, ["year"]) || automation.includes("year");
  if (!isMonth && !isYear) return null;

  const workStart = automation.includes("startdate");
  const workEnd = automation.includes("enddate");
  const educationFirst = automation.includes("firstyearattended");
  let value = "";
  let category: FieldCategory = "unknown";

  if (workStart) {
    category = "work_experience";
    value = isMonth ? profile.workExperience.start_month : profile.workExperience.start_year;
  } else if (workEnd) {
    category = "work_experience";
    value = isMonth ? profile.workExperience.end_month : profile.workExperience.end_year;
  } else if (educationFirst && isYear) {
    category = "education";
    value = profile.education.first_year_attended;
  } else {
    return null;
  }

  return {
    fieldId: field.fieldId,
    category,
    confidence: value ? 0.92 : 0.2,
    proposedValue: value || undefined,
    source: value ? "profile" : "none",
    status: value ? "approved" : "failed",
    reason: value ? "Matched Workday split date input" : "No default value configured for Workday date input"
  };
}

function rankRules(rules: Rule[], field: FieldDescriptor, primaryNormalized: string, normalized: string): Rule[] {
  return [...rules].sort((a, b) => ruleScore(b, field, primaryNormalized, normalized) - ruleScore(a, field, primaryNormalized, normalized));
}

function ruleScore(rule: Rule, field: FieldDescriptor, primaryNormalized: string, normalized: string): number {
  const label = normalizeText(field.labelText);
  const automation = normalizeText(Object.values(field.workdayHints ?? {}).join(" "));
  let score = 0;
  for (const key of rule.keys) {
    const normalizedKey = normalizeText(key);
    if (label === normalizedKey) score += 100;
    if (primaryNormalized.includes(normalizedKey)) score += 40;
    if (automation.includes(normalizedKey.replace(/\s/g, ""))) score += 30;
    if (normalized.includes(normalizedKey)) score += 5;
  }
  return score;
}

function getProfileValue(rule: Rule, profile: UserProfile, field: FieldDescriptor): string | undefined {
  if (rule.category === "resume_upload") return profile.resumeFileName;
  if (!rule.profilePath || !rule.profileKeys) return undefined;
  const group = profile[rule.profilePath];
  if (!group || Array.isArray(group) || typeof group !== "object") return undefined;

  if (rule.category === "eeoc") {
    const key = rule.profileKeys.find((profileKey) => includesAny(field.labelText, [profileKey.replace(/_/g, " ")]));
    return (group as Record<string, string>)[key ?? rule.profileKeys[0]];
  }

  return rule.profileKeys.map((key) => (group as Record<string, string>)[key]).find(Boolean);
}

function toStatus(confidence: number, category: FieldCategory, hasValue: boolean, sensitive: boolean) {
  if (!hasValue && category !== "resume_upload") return category === "free_text" ? "needs_ai" : "failed";
  if (sensitive) return "needs_review";
  if (confidence >= 0.85) return "approved";
  if (confidence >= 0.6) return "needs_review";
  return category === "free_text" ? "needs_ai" : "failed";
}

function isFreeText(field: FieldDescriptor, normalized: string): boolean {
  return field.tag === "textarea" || (field.inputType === "text" && FREE_TEXT_HINTS.some((hint) => normalized.includes(hint)));
}

function isCompatibleType(field: FieldDescriptor, category: FieldCategory): boolean {
  if (category === "resume_upload") return field.inputType === "file";
  if (field.tag === "select" || field.inputType === "radio" || field.inputType === "checkbox") return true;
  if (category === "contact" && includesAny(field.inputType ?? "", ["email", "tel"])) return true;
  return ["text", "search", "", undefined].includes(field.inputType);
}

function optionMatches(options: string[], value: string): boolean {
  const normalizedValue = normalizeText(value);
  return options.some((option) => {
    const normalizedOption = normalizeText(option);
    return normalizedOption === normalizedValue
      || normalizedValue.includes(normalizedOption)
      || normalizedOption.includes(normalizedValue);
  });
}
