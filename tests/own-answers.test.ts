import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { choiceFor, neverAsked, OWN_REASON, ownReason, placeOwn, type OwnAnswer } from "../src/answers/own.js";
import { rightAlready } from "../src/browser/fill.js";
import { blockedReport, showsPlanned, splitFailures, type FillReport } from "../src/browser/report.js";
import type { DumpedField, FieldsDump, FillPlan, PlannedField } from "../src/forms/fields.js";
import type { Job } from "../src/jobs/normalize.js";
import { ProfileSchema } from "../src/profile/schema.js";
import { outcomeOf } from "../src/run/outcome.js";
import { askAgain } from "../src/run/pipeline.js";
import { sameText } from "../src/util/dates.js";

// Authorized in Canada only.
const profile = ProfileSchema.parse(JSON.parse(readFileSync(new URL("../data/profile.example.json", import.meta.url), "utf8")));
const job = { id: "j", source: "t", company: "Acme", title: "Intern", url: "https://x", ats: "greenhouse", locations: ["Toronto, ON"], postedAt: null, terms: [], sponsorship: "unknown", degrees: [], category: null } as unknown as Job;
const opts = (...labels: string[]) => labels.map((label, i) => ({ value: String(i + 1), label }));

type Spec = Partial<DumpedField> & { plan?: Partial<PlannedField> };
/** A form as it was read, and the plan the mapper made of it: each box planned as given, "from the mapper" by default. */
function form(...specs: Spec[]): { dump: FieldsDump; plan: FillPlan } {
  const fields = specs.map(({ plan: _plan, ...f }, i): DumpedField => ({ id: `f${i}`, widget: "", selector: `#f${i}`, kind: "text", name: "", label: "", hint: "", placeholder: "", required: false, value: "", options: [], accept: "", maxLength: null, autocomplete: "", buttonGroup: false, section: "", ...f }));
  const planned = fields.map((f, i): PlannedField => ({ id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required, action: "fill", key: "x", value: "from the mapper", optionLabel: null, confidence: 1, note: null, ...specs[i]?.plan }));
  const open = (action: string) => planned.filter((p) => p.action === action);
  return {
    dump: { url: "https://x", title: "", context: "", fields, submitSelectors: [], frames: [], hasPassword: false, takeHome: [] },
    plan: {
      jobId: "j", url: "https://x", fields: planned, uploads: [], submitSelectors: [], jevCostUsd: 0,
      fills: open("fill").map((p) => ({ selector: p.selector, kind: p.kind, value: p.value ?? "" })),
      drafts: open("draft").map((p) => ({ id: p.id, selector: p.selector, label: p.label, hint: "", maxLength: null, intent: "why" })),
      reviews: open("review").map((p) => ({ id: p.id, selector: p.selector, kind: p.kind, label: p.label, options: [], why: "unsure" })),
    },
  };
}
const put = (f: ReturnType<typeof form>, ...own: OwnAnswer[]) => placeOwn(f.plan, f.dump, own, profile, job);
const one = (spec: Spec, question: string, answer: string) => put(form(spec), { question, answer }).fields[0] as PlannedField;

describe("the person's own answer for one posting", () => {
  it("replaces the mapper's value, and takes the box away from the writer and the memory", () => {
    const f = form({ label: "Notice period" }, { label: "Why us?", kind: "textarea", plan: { action: "draft", value: null } }, { label: "Team", plan: { action: "review", value: null } }, { label: "Other" });
    const p = put(f, { question: "Notice period", answer: "Two weeks" }, { question: "Why us?", answer: "I use it daily" }, { question: "Team", answer: "Platform" });
    expect(p.fills.map((x) => x.value)).toEqual(["Two weeks", "I use it daily", "Platform", "from the mapper"]);
    expect([p.drafts, p.reviews]).toEqual([[], []]);
    expect(p.fields[0]).toMatchObject({ action: "fill", own: "Notice period", value: "Two weeks" });
    // The plan the mapper keeps for the next fill of this form is not the one with the person's answers in it.
    expect(f.plan.fills).toHaveLength(2);
    expect(f.plan.fields[0]?.own).toBeUndefined();
  });

  it("finds the question however the form writes it", () => {
    for (const question of ["Notice period", "Notice period *", "  notice   PERIOD ", "Notice period (required)", "Notice period:", "Availability / Notice period", "Availability: Notice period", "Availability Notice period"]) {
      expect(one({ label: "Notice period*", section: "Availability" }, question, "Two weeks").value, question).toBe("Two weeks");
    }
    expect(one({ label: "Notice period" }, "Notice", "x").own).toBeUndefined();
  });

  it("tells labels apart that differ only in their signs, and a section from another", () => {
    const signs = put(form({ label: "Years of C" }, { label: "Years of C++" }, { label: "Years of C#" }), { question: "Years of C++", answer: "3" });
    expect(signs.fields.map((f) => f.value)).toEqual(["from the mapper", "3", "from the mapper"]);
    const parts = put(form({ label: "Start", section: "Job 1" }, { label: "Start", section: "Job 2" }), { question: "Job 2: Start", answer: "May" });
    expect(parts.fields.map((f) => f.value)).toEqual(["from the mapper", "May"]);
  });

  it("holds an answer to a question the form asks twice, unless both are open", () => {
    const twice = put(form({ label: "Please explain" }, { label: "Please explain" }), { question: "Please explain", answer: "x" });
    expect(twice.fields[0]).toMatchObject({ action: "review", value: null, note: expect.stringMatching(/more than once/) });
    const open = { action: "review" as const, value: null };
    expect(put(form({ label: "Please explain", plan: open }, { label: "Please explain", plan: open }), { question: "Please explain", answer: "x" }).fields.map((f) => f.value)).toEqual(["x", "x"]);
  });

  it("picks the matching option of a select, a radio group and a list", () => {
    expect(one({ kind: "select", label: "Office", options: opts("Toronto", "New York") }, "Office", "new york")).toMatchObject({ value: "2", optionLabel: "New York" });
    expect(one({ kind: "radio", label: "Hybrid?", options: opts("Yes, three days", "No") }, "Hybrid?", "Yes")).toMatchObject({ value: "Yes, three days", optionLabel: "Yes, three days" });
    expect(one({ kind: "combobox", label: "Source", options: [] }, "Source", "A friend")).toMatchObject({ action: "fill", value: "A friend" });
    expect(choiceFor(opts("Select", "Toronto"), "Select")).toBeUndefined();
    expect(choiceFor(opts("Yes, now", "Yes, later", "No"), "Yes")).toBeUndefined();
    expect(choiceFor(opts("Not a veteran", "Veteran"), "Veteran")?.label).toBe("Veteran");
  });

  it("holds the form when the answer is not a choice, and leaves the old value off it", () => {
    const f = form({ kind: "select", label: "Office", options: opts("Toronto", "New York") });
    const p = put(f, { question: "Office", answer: "Paris" });
    expect(p.fields[0]).toMatchObject({ action: "review", value: null, note: '"Paris" is not one of its choices, which are "Toronto", "New York"' });
    expect(p.fills).toEqual([]);
  });

  it("holds an answer the box cannot take: too long, not a number, not a date, not a yes or no, a file", () => {
    expect(one({ label: "Pitch", maxLength: 5 }, "Pitch", "far too long").note).toMatch(/at most 5 characters and your answer has 12/);
    expect(one({ label: "Pay", kind: "number" }, "Pay", "negotiable").note).toMatch(/only a number/);
    expect(one({ label: "Pay", kind: "number" }, "Pay", "$25,000 a year").value).toBe("25000");
    expect(one({ label: "Pay", kind: "number" }, "Pay", "25 to 30").note).toMatch(/only a number/);
    expect(one({ label: "Start", kind: "date" }, "Start", "soon").note).toMatch(/needs a date/);
    expect(one({ label: "Start", kind: "date" }, "Start", "May 3, 2027").value).toBe("2027-05-03");
    expect(one({ label: "Text me", kind: "checkbox" }, "Text me", "maybe").note).toMatch(/yes or no/);
    expect(one({ label: "Portfolio", kind: "file" }, "Portfolio", "here").note).toMatch(/file/);
  });

  it("ticks, unticks, and answers a group of boxes whole", () => {
    expect(one({ label: "Text me", kind: "checkbox" }, "Text me", "No").value).toBe("false");
    expect(one({ label: "Text me", kind: "checkbox", plan: { action: "skip", value: null } }, "Text me", "I agree").value).toBe("true");
    const boxes = () => form(...["Python", "Go", "C++, C"].map((label) => ({ kind: "checkbox" as const, label, section: "Languages you know *", name: "lang" })));
    expect(put(boxes(), { question: "Languages you know", answer: "Go; C++, C" }).fields.map((f) => f.value)).toEqual(["false", "true", "true"]);
    expect(put(boxes(), { question: "Languages you know", answer: "Python, Go" }).fields.map((f) => f.value)).toEqual(["true", "true", "false"]);
    const wrong = put(boxes(), { question: "Languages you know", answer: "Go; Rust" });
    expect(wrong.fills).toEqual([]);
    expect(wrong.fields.every((f) => f.action === "review")).toBe(true);
  });

  it("never overrules the profile: the right to work, a fact, a signature", () => {
    const right: Spec = { kind: "radio", label: "Are you authorized to work in Canada?", options: opts("Yes", "No"), plan: { value: "Yes", optionLabel: "Yes" } };
    expect(one(right, "Are you authorized to work in Canada?", "No").note).toMatch(/does not match the profile, which says Yes for Canada/);
    expect(one(right, "Are you authorized to work in Canada?", "Yes")).toMatchObject({ action: "fill", value: "Yes" });
    expect(one({ ...right, label: "Will you require sponsorship to work in the United States?", plan: { value: "Yes" } }, "Will you require sponsorship to work in the United States?", "No").note).toMatch(/does not match the profile/);
    expect(one({ label: "Are you authorized to work in Canada?", plan: { value: "Yes" } }, "Are you authorized to work in Canada?", "On a permit").note).toMatch(/cannot be checked/);
    expect(one({ kind: "checkbox", label: "I am authorized to work in the United States", plan: { action: "skip", value: null } }, "I am authorized to work in the United States", "Yes").note).toMatch(/right to work|does not match the profile/);
    for (const label of ["First Name *", "Email address", "Phone", "City", "Address", "School"]) expect(one({ label }, label, "Another").note, label).toMatch(/comes from your profile/);
    expect(one({ label: "Citizenship" }, "Citizenship", "Another").note).toMatch(/comes from your profile/);
    // Where the profile's own value found no place, the person's word is what there is.
    expect(one({ label: "School", plan: { action: "review", value: null } }, "School", "Other").value).toBe("Other");
    expect(one({ label: "E-signature: type your full name" }, "E-signature: type your full name", "Ada Lovelace").note).toMatch(/signing is yours/);
  });

  it("puts the person's word about this employer above a standing one", () => {
    const label = "Have you applied to Acme before?";
    const f = form({ kind: "radio", label, options: opts("Yes", "No"), plan: { value: "No", optionLabel: "No" } });
    const standing = { ...profile, answers: [...profile.answers, { question: label, answer: "No" }] };
    expect(placeOwn(f.plan, f.dump, [{ question: label, answer: "Yes" }], standing, job).fields[0]).toMatchObject({ action: "fill", value: "Yes" });
  });

  it("notices a question the form no longer asks, but not one a later answer took off it", () => {
    const own = [{ question: "If yes, explain", answer: "x", at: 1 }, { question: "Worked here before?", answer: "No", at: 2 }];
    expect(neverAsked(own, ["Worked here before?"])).toEqual([]);
    expect(neverAsked(own, []).map((o) => o.question)).toEqual(["If yes, explain", "Worked here before?"]);
    expect(neverAsked([{ question: "office", answer: "Toronto" }, { question: "Office *", answer: "Montreal" }], ["Office *"])).toEqual([]);
    expect(neverAsked([{ question: "A", answer: "x" }, { question: "B", answer: "x" }], ["A"]).map((o) => o.question)).toEqual(["B"]);
  });
});

describe("the read-back of an own answer", () => {
  it("asks for that very text, not one that merely holds it", () => {
    const own = { kind: "text", value: "Python and Go", own: "Skills" };
    expect(showsPlanned(own, "Python and Go")).toBe(true);
    expect(showsPlanned(own, "Five years of Python and Go")).toBe(false);
    expect(rightAlready({ selector: "#a", kind: "text", value: "Python and Go", own: true }, "Five years of Python and Go")).toBe(false);
    expect([sameText("5555550123", "(555) 555-0123"), sameText("25000", "25,000.00"), sameText("May 3, 2027", "05/03/2027"), sameText("2.5", "25"), sameText("No", "None")]).toEqual([true, true, true, false, false]);
  });

  it("holds the form even for an optional box, says why, and asks no writer", () => {
    const plan = { fields: [{ selector: "#a", label: "Team", required: false, kind: "text", action: "fill", own: "Team" }] } as unknown as FillPlan;
    expect(splitFailures(plan, [{ selector: "#a", why: "did not keep the value" }], [""]).holds).toHaveLength(1);
    const reason = ownReason("Team", '"Paris" is not one of its choices');
    const r: FillReport = { ...blockedReport({ id: "j", company: "Acme", title: "Intern", ats: "x", url: "https://x" }, ""), state: "filled", reason, failed: [{ selector: "#a", label: "Team", why: "x", own: "refused" }] };
    expect(reason).toBe('Your answer to "Team" could not go on the form: "Paris" is not one of its choices.');
    expect(reason.startsWith(OWN_REASON)).toBe(true);
    expect(outcomeOf(r, 5)).toMatchObject({ action: "needs_review", reason });
    expect(askAgain(r, new Set())).toBe(false);
  });
});
