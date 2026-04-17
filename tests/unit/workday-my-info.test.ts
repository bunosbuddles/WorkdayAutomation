import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { classifyField } from "../../src/core/classifier";
import { extractFields } from "../../src/core/extractor";
import { defaultCache, defaultProfile } from "../../src/storage/defaults";

function profileWithLocation() {
  const profile = JSON.parse(JSON.stringify(defaultProfile)) as typeof defaultProfile;
  profile.location.address_line_1 = "123 Main St";
  profile.location.city = "Los Angeles";
  profile.location.state = "California";
  profile.location.postal_code = "90001";
  profile.contact.phone_device_type = "Mobile";
  return profile;
}

describe("Workday My Information fields", () => {
  it("extracts Workday container labels and classifies address fields from direct labels", () => {
    document.documentElement.innerHTML = readFileSync(resolve("tests/fixtures/workday-my-info-redacted.html"), "utf-8");
    const profile = profileWithLocation();
    const fields = extractFields(document);
    const byLabel = Object.fromEntries(fields.map((field) => [field.labelText, classifyField(field, profile, defaultCache)]));

    expect(byLabel["Address Line 1"].proposedValue).toBe("123 Main St");
    expect(byLabel["Address Line 1"].status).toBe("approved");
    expect(byLabel.City.proposedValue).toBe("Los Angeles");
    expect(byLabel.City.status).toBe("approved");
    expect(byLabel["Postal Code"].proposedValue).toBe("90001");
    expect(byLabel["Postal Code"].status).toBe("approved");
    expect(byLabel["Phone Device Type"].proposedValue).toBe("Mobile");
    expect(byLabel["Phone Device Type"].status).toBe("approved");
    expect(byLabel["Phone Extension"].status).toBe("ignored");
    expect(fields.filter((field) => field.labelText === "Phone Device Type")).toHaveLength(1);
  });
});
