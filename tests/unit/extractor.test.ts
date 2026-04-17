import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { extractFields } from "../../src/core/extractor";

describe("extractFields", () => {
  it("extracts visible Workday-like fields", () => {
    document.documentElement.innerHTML = readFileSync(resolve("tests/fixtures/workday-basic.html"), "utf-8");
    const fields = extractFields(document);
    expect(fields.map((field) => field.labelText)).toContain("First Name");
    expect(fields.map((field) => field.labelText)).toContain("Resume/CV");
    expect(fields.some((field) => field.tag === "textarea")).toBe(true);
  });
});
