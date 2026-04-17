import { describe, expect, it } from "vitest";
import { classifyField } from "../../src/core/classifier";
import { defaultCache, defaultProfile } from "../../src/storage/defaults";
import type { FieldDescriptor } from "../../src/types";

const baseField: FieldDescriptor = {
  fieldId: "field",
  tag: "input",
  inputType: "text",
  labelText: "",
  required: false,
  domPath: "input"
};

function cloneProfile() {
  return JSON.parse(JSON.stringify(defaultProfile)) as typeof defaultProfile;
}

describe("classifyField", () => {
  it("approves exact non-sensitive matches with profile values", () => {
    const profile = cloneProfile();
    profile.identity.first_name = "Jane";
    const result = classifyField({ ...baseField, labelText: "First Name" }, profile, defaultCache);
    expect(result.category).toBe("identity");
    expect(result.status).toBe("approved");
    expect(result.proposedValue).toBe("Jane");
  });

  it("requires review for sponsorship even with configured value", () => {
    const profile = cloneProfile();
    profile.workAuthorization.requires_sponsorship = "No";
    const result = classifyField({ ...baseField, labelText: "Will you require visa sponsorship?", required: true }, profile, defaultCache);
    expect(result.category).toBe("sponsorship");
    expect(result.status).toBe("needs_review");
  });

  it("routes open-ended textareas to AI", () => {
    const result = classifyField(
      { ...baseField, tag: "textarea", labelText: "Why are you interested in this role?", required: true },
      defaultProfile,
      defaultCache
    );
    expect(result.category).toBe("free_text");
    expect(result.status).toBe("needs_ai");
  });

  it("skips unlabeled non-file fields", () => {
    const result = classifyField(
      { ...baseField, labelText: "", name: "mystery" },
      defaultProfile,
      defaultCache
    );
    expect(result.status).toBe("ignored");
  });

  it("defaults source fields to Career Site", () => {
    const profile = cloneProfile();
    const result = classifyField(
      { ...baseField, labelText: "How did you hear about us?", tag: "select", options: ["Career Site", "LinkedIn"] },
      profile,
      defaultCache
    );
    expect(result.category).toBe("source");
    expect(result.proposedValue).toBe("Career Site");
    expect(result.status).toBe("approved");
  });

  it("skips optional non-allowlisted fields", () => {
    const profile = cloneProfile();
    profile.links.linkedin = "https://linkedin.com/in/example";
    const result = classifyField(
      { ...baseField, labelText: "LinkedIn Profile", required: false },
      profile,
      defaultCache
    );
    expect(result.category).toBe("links");
    expect(result.status).toBe("ignored");
  });
});
