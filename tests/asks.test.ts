import { describe, expect, it } from "vitest";
import { asksFor } from "../src/browser/report.js";
import type { DumpedField, FieldsDump, FillPlan } from "../src/forms/fields.js";

const field = (selector: string, over: Partial<DumpedField>): DumpedField => ({ id: selector, widget: "", selector, kind: "text", name: "", label: "", hint: "", placeholder: "", required: true, value: "", options: [], accept: "", maxLength: null, autocomplete: "", section: "", buttonGroup: false, ...over });
const opts = (...labels: string[]) => labels.map((label, i) => ({ value: String(i), label }));
const asks = (...fields: DumpedField[]) => asksFor({ url: "", title: "", context: "", fields, submitSelectors: [], frames: [], hasPassword: false, takeHome: [] } as FieldsDump, fields as unknown as FillPlan["fields"]);

describe("open questions as a person is asked them", () => {
  it("keeps the choices and drops the empty one", () => {
    expect(asks(field("#a", { kind: "select", label: "Which province?", options: opts("Select...", "Alberta", "Ontario") }))).toEqual([{ question: "Which province?", kind: "one", options: ["Alberta", "Ontario"] }]);
  });
  it("makes a group of boxes the one question it is", () => {
    const box = (id: string, label: string) => field(id, { kind: "checkbox", name: `n${id}`, label, section: "Which terms are you free?" });
    expect(asks(box("#1", "Spring 2027"), box("#2", "Summer 2027"))).toEqual([{ question: "Which terms are you free?", kind: "many", options: ["Spring 2027", "Summer 2027"] }]);
  });
  it("asks a lone box to be ticked, a long answer as long, and a list too long to show as text", () => {
    expect(asks(field("#t", { kind: "checkbox", label: "I acknowledge" }), field("#l", { kind: "textarea", label: "Why us?" }), field("#s", { kind: "combobox", label: "School", options: opts(...Array.from({ length: 200 }, (_, i) => `School ${i}`)) })).map((a) => a.kind)).toEqual(["tick", "long", "text"]);
  });
});
