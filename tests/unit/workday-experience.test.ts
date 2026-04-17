import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { classifyField } from "../../src/core/classifier";
import { extractFields } from "../../src/core/extractor";
import { defaultCache, defaultProfile } from "../../src/storage/defaults";

describe("Workday experience and education fields", () => {
  it("maps configured work and education defaults", () => {
    document.documentElement.innerHTML = readFileSync(resolve("tests/fixtures/workday-experience-redacted.html"), "utf-8");
    const profile = JSON.parse(JSON.stringify(defaultProfile)) as typeof defaultProfile;
    profile.workExperience.job_title = "Software Engineer";
    profile.workExperience.company_name = "Example Co";
    profile.workExperience.location = "Los Angeles, CA";
    profile.workExperience.start_month = "06";
    profile.workExperience.start_year = "2022";
    profile.workExperience.role_description = "Built internal training systems and backend services.";
    profile.education.school_name = "Example University";
    profile.education.degree = "Bachelor's Degree";

    const fields = extractFields(document);
    const byId = Object.fromEntries(fields.map((field) => [field.id ?? field.fieldId, classifyField(field, profile, defaultCache)]));

    expect(byId["workExperience-7--jobTitle"].proposedValue).toBe("Software Engineer");
    expect(byId["workExperience-7--companyName"].proposedValue).toBe("Example Co");
    expect(byId["workExperience-7--location"].proposedValue).toBe("Los Angeles, CA");
    expect(byId["workExperience-7--location"].status).toBe("approved");
    expect(byId["workExperience-7--startDate-dateSectionMonth-input"].proposedValue).toBe("06");
    expect(byId["workExperience-7--startDate-dateSectionYear-input"].proposedValue).toBe("2022");
    expect(byId["workExperience-7--roleDescription"].proposedValue).toBe("Built internal training systems and backend services.");
    expect(byId["workExperience-7--roleDescription"].status).toBe("approved");
    expect(byId["education-16--schoolName"].proposedValue).toBe("Example University");
    expect(byId["education-16--degree"].proposedValue).toBe("Bachelor's Degree");
  });
});
