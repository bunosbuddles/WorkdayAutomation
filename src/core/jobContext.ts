import type { JobContext } from "../types";
import { compactKey, normalizeText } from "./normalize";

export function extractJobContext(doc: Document = document): JobContext {
  const title = doc.title || "";
  const h1 = doc.querySelector("h1")?.textContent ?? "";
  const h2 = doc.querySelector("h2")?.textContent ?? "";
  const metaTitle = doc.querySelector("meta[property='og:title']")?.getAttribute("content") ?? "";
  const visibleHeader = [h1, h2, metaTitle, title].map(cleanup).find(Boolean) ?? "Unknown Role";
  const company = extractCompany(doc, title);
  const role = cleanup(visibleHeader.replace(company, "").replace(/\s+-\s+$/, "")) || visibleHeader;
  const keywords = extractKeywords(doc.body?.textContent ?? "");
  const summary = `${role}${company !== "Unknown Company" ? ` at ${company}` : ""}. ${keywords.slice(0, 5).join(", ")}`;
  const cacheKey = compactKey(`${location.hostname}:${company}:${role}`);

  return {
    cacheKey,
    company,
    role,
    summary,
    keywords,
    source: "deterministic"
  };
}

function extractCompany(doc: Document, title: string): string {
  const host = location.hostname.split(".")[0];
  const companyFromHost = host && !["www", "wd1", "wd3", "wd5"].includes(host) ? host : "";
  const footerCompany = doc.querySelector("[data-automation-id='footer']")?.textContent ?? "";
  const fromTitle = title.split(/[-|]/).map(cleanup).find((part) => /careers|jobs|workday/i.test(part) === false);
  return cleanup(companyFromHost || fromTitle || footerCompany) || "Unknown Company";
}

function extractKeywords(text: string): string[] {
  const candidates = [
    "python",
    "javascript",
    "typescript",
    "react",
    "node",
    "sql",
    "ai",
    "llm",
    "machine learning",
    "data",
    "api",
    "cloud",
    "aws",
    "gcp",
    "azure",
    "customer",
    "remote",
    "hybrid"
  ];
  const normalized = normalizeText(text);
  return candidates.filter((keyword) => normalized.includes(keyword));
}

function cleanup(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}
