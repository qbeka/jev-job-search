/** A list of states and provinces asked of someone who lives in neither: the form's own choice for that, or the job is let go. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { DumpedField } from "../src/forms/fields.js";
import { alternatesFor } from "../src/forms/mapForm.js";
import { asksRegion, noPlace, regionPlan } from "../src/forms/region.js";
import { ProfileSchema } from "../src/profile/schema.js";

const example = ProfileSchema.parse(JSON.parse(readFileSync(new URL("../data/profile.example.json", import.meta.url), "utf8")));
const from = (country: string) => ({ ...example, address: { ...example.address, country, countryCode: "" } });
const STATES = ["Alabama", "Alaska", "Arizona", "California", "Colorado", "Florida", "New York", "Texas", "Washington"];
const PROVINCES = ["Alberta", "British Columbia", "Ontario", "Quebec"];
const LABEL = "Which U.S. State or Canadian Province do you reside in?";
const list = (options: string[], label = LABEL, required = true): DumpedField => ({ id: "f0", widget: "", selector: "#x", kind: "combobox", name: "", label, hint: "", placeholder: "", required, value: "", options: options.map((o) => ({ value: o, label: o })), accept: "", maxLength: null, autocomplete: "", buttonGroup: false, section: "" });

describe("a list of states and provinces", () => {
  it("takes the form's own choice for someone living elsewhere", () => {
    expect(regionPlan(list([...STATES, ...PROVINCES, "Outside the U.S. and Canada"]), from("India"))).toMatchObject({ action: "fill", value: "Outside the U.S. and Canada" });
    expect(regionPlan(list([...STATES, "Other", "I am not located in the US"]), from("Ghana"))).toMatchObject({ action: "fill", value: "I am not located in the US" });
    expect(regionPlan(list([...STATES, "N/A"]), from("Canada"))).toMatchObject({ action: "fill", value: "N/A" });
  });
  it("lets the job go when no choice is true", () => {
    const p = regionPlan(list([...STATES, ...PROVINCES]), from("India"));
    expect(p).toMatchObject({ action: "review", value: null });
    expect(noPlace([p!])).toBe("This form only takes people living in the United States or Canada, and offers no other choice");
    expect(regionPlan(list([...STATES, ...PROVINCES], LABEL, false), from("India"))).toMatchObject({ action: "skip" });
  });
  it("says nothing for someone the list covers, whatever their state is called in it", () => {
    expect(regionPlan(list([...STATES, "Other"]), from("United States"))).toBeNull();
    expect(regionPlan(list([...STATES, ...PROVINCES, "Other"]), from("Canada"))).toBeNull();
    expect(regionPlan(list([...STATES, ...PROVINCES]), from(""))).toBeNull();
  });
  it("leaves other questions and a plain State box to the usual path", () => {
    expect(regionPlan(list(STATES, "State"), from("India"))).toBeNull();
    expect(regionPlan(list(["Yes", "No"], "Are you located in the United States?"), from("India"))).toBeNull();
    expect(asksRegion("Which state would you relocate to?")).toBe(false);
    expect(asksRegion("In which state is your school located?")).toBe(false);
    expect(asksRegion("State/Province")).toBe(true);
  });
});

describe("a gender list", () => {
  it("knows the list's other word for the same answer, and no other answer", () => {
    const p = { ...example, demographics: { ...example.demographics, gender: "Woman" } };
    expect(alternatesFor({ key: "gender", kind: "combobox" }, p)).toEqual({ alternates: ["Female"] });
    expect(alternatesFor({ key: "gender", kind: "combobox" }, { ...p, demographics: { ...p.demographics, gender: "Non-binary" } })).toEqual({});
  });
});
