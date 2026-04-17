import { describe, expect, it } from "vitest";
import { fillField } from "../../src/core/filler";
import { defaultProfile } from "../../src/storage/defaults";
import type { FieldState } from "../../src/types";

describe("fillField", () => {
  it("selects a matching custom Workday dropdown option", async () => {
    document.body.innerHTML = `
      <button aria-haspopup="listbox" aria-controls="source-options" id="source--source">Select One</button>
      <div id="source-options" role="listbox" style="display:block;width:100px;height:100px">
        <div role="option" data-automation-label="Referral">Referral</div>
        <div role="option" data-automation-label="Career Site">Career Site</div>
      </div>
    `;
    const option = document.querySelector<HTMLElement>("[data-automation-label='Career Site']")!;
    let clicked = false;
    option.addEventListener("click", () => { clicked = true; });

    const state: FieldState = {
      descriptor: {
        fieldId: "source",
        tag: "button",
        inputType: "button",
        labelText: "How Did You Hear About Us?",
        required: true,
        domPath: "button#source--source"
      },
      classification: {
        fieldId: "source",
        category: "source",
        confidence: 1,
        proposedValue: "Career Site",
        source: "profile",
        status: "approved",
        reason: "test"
      },
      value: "Career Site",
      edited: false
    };

    const result = await fillField(state, defaultProfile);
    expect(result.ok).toBe(true);
    expect(clicked).toBe(true);
  });

  it("matches the real Workday phone device type listbox shape", async () => {
    document.body.innerHTML = `
      <button aria-haspopup="listbox" aria-controls="tw6c6" id="phoneNumber--phoneType">Select One</button>
      <div data-popper-placement="bottom">
        <div visibility="opened" width="344">
          <ul role="listbox" tabindex="-1" aria-activedescendant="select-one" aria-required="true" id="tw6c6">
            <li data-value="" role="option" aria-disabled="true" aria-selected="true" id="select-one"><div>Select One</div></li>
            <li data-value="fax" role="option" id="fax"><div>Fax</div></li>
            <li data-value="mobile" role="option" id="mobile"><div>Mobile</div></li>
            <li data-value="pager" role="option" id="pager"><div>Pager</div></li>
          </ul>
        </div>
      </div>
    `;
    const mobile = document.getElementById("mobile")!;
    let selected = false;
    mobile.addEventListener("click", () => { selected = true; });

    const state: FieldState = {
      descriptor: {
        fieldId: "phone-type",
        tag: "button",
        inputType: "button",
        labelText: "Phone Device Type",
        required: true,
        domPath: "button#phoneNumber--phoneType"
      },
      classification: {
        fieldId: "phone-type",
        category: "contact",
        confidence: 1,
        proposedValue: "Mobile",
        source: "profile",
        status: "approved",
        reason: "test"
      },
      value: "Mobile",
      edited: false
    };

    const result = await fillField(state, defaultProfile);
    expect(result.ok).toBe(true);
    expect(selected).toBe(true);
  });
});
