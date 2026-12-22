import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appliedBefore, asksAppliedBefore, gateAnswer, planField } from "../src/forms/mapForm.js";
import type { DumpedField } from "../src/forms/fields.js";
import type { Job } from "../src/jobs/normalize.js";
import { ProfileSchema } from "../src/profile/schema.js";

const profile = { ...ProfileSchema.parse(JSON.parse(readFileSync(new URL("../data/profile.example.json", import.meta.url), "utf8"))), answers: [] };
const job: Job = { id: "j", source: "t", company: "Twitch", title: "Software Engineer", url: "https://x", ats: "greenhouse", locations: ["San Francisco, CA"], postedAt: null, terms: [], sponsorship: "unknown", degrees: [], category: null };
const field = (over: Partial<DumpedField>): DumpedField => ({ id: "f0", widget: "", selector: "#x", kind: "text", name: "", label: "", hint: "", placeholder: "", required: false, value: "", options: [], accept: "", maxLength: null, autocomplete: "", buttonGroup: false, section: "", ...over });

const q = "Have you previously applied to Amazon or any Amazon subsidiary?";
const yesNo = [{ value: "1", label: "Yes" }, { value: "2", label: "No" }];
const box = (over = {}) => field({ kind: "select", label: q, required: true, options: yesNo, ...over });
const no = { choice: "o1", confidence: 0.99 } as never;
const said = (question: string, answer: string) => ({ ...profile, answers: [{ question, answer }] });

describe("whether the candidate applied before", () => {
  it("knows the question from ones that only use the word", () => {
    for (const l of [q, "Have you ever applied to Stripe?", "Have you applied here before?", "Have you applied for a role with us in the past 12 months?"]) expect(asksAppliedBefore(l), l).toBe(true);
    for (const l of ["Describe a time you applied machine learning", "Have you ever applied machine learning in production?", "Which role are you applying for?", "Have you previously been employed by Amazon?"]) expect(asksAppliedBefore(l), l).toBe(false);
  });
  it("never assumes No", () => {
    expect(planField(box(), no, profile, job)).toMatchObject({ action: "review", value: null });
    expect(planField(box({ required: false }), no, profile, job)).toMatchObject({ action: "skip", value: null });
    expect(gateAnswer(box(), "No", profile, job)).toMatch(/only you know/);
  });
  it("answers from the standing answers", () => {
    const listed = said("Which companies have you applied to before?", "Amazon, Shopify");
    expect(planField(box(), no, listed, job)).toMatchObject({ action: "fill", optionLabel: "Yes" });
    expect(gateAnswer(box(), "No", listed, job)).toMatch(/which say Yes/);
    expect(appliedBefore(q, said("Which companies have you applied to before?", "Shopify"), job)).toBe("No");
    expect(appliedBefore(q, said("Some companies you have applied to before", "Shopify"), job)).toBeNull();
    expect(appliedBefore(q, said(q, "Yes, in 2026"), job)).toBe("Yes");
  });
  it("does not guess whether they use the product", () => {
    const uses = field({ kind: "radio", label: "How would you describe your experience with Twitch?", required: true, options: [{ value: "a", label: "Non-User" }, { value: "b", label: "Viewer" }] });
    expect(gateAnswer(uses, "Non-User", profile, job)).toMatch(/only you know/);
    expect(gateAnswer(uses, "Viewer", said("Do you use Twitch?", "I watch it weekly"), job)).toBeNull();
  });
});
