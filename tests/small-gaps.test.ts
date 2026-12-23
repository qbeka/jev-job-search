import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSystem } from "../src/answers/resolve.js";
import { allowsGaps, smallGap } from "../src/forms/mapForm.js";
import { ProfileSchema } from "../src/profile/schema.js";

const base = ProfileSchema.parse(JSON.parse(readFileSync(new URL("../data/profile.example.json", import.meta.url), "utf8")));
const said = (answer: string) => ({ ...base, answers: [...base.answers, { question: "May small gaps on forms be worked out from what the profile says?", answer }] });
const f = (label: string) => ({ label, section: "", hint: "", options: [] });

describe("small gaps", () => {
  it("are worked out only for someone who said yes", () => {
    expect(allowsGaps(base)).toBe(false);
    expect(allowsGaps(said("No"))).toBe(false);
    expect(allowsGaps(said("Yes"))).toBe(true);
    expect(buildSystem(base)).not.toContain("small gaps to be worked out.\n");
    expect(buildSystem(said("Yes"))).toContain("The candidate allows small gaps to be worked out.");
  });
  it("are preferences and interests", () => {
    for (const q of ["mthree is now appointed to a UK Government Framework. Would you be interested in working for the British Government?", "Which office location would you prefer?", "Which team interests you most?", "Which best describes your preferred work style?", "What industry excites you?", "Which product area would you like to join?"]) expect(smallGap(f(q)), q).toBe(true);
  });
  it("are never a fact, a promise, a consent or anything the law turns on", () => {
    for (const q of [
      "Are you legally authorized to work in Canada?", "Will you require visa sponsorship?", "Do you hold a security clearance?", "What is your nationality?", "Are you a Canadian citizen?",
      "What was your GPA?", "When do you graduate?", "Which university did you attend?", "Do you have a driver's license?",
      "What are your salary expectations?", "What hourly rate would you prefer?", "How many years of Python experience do you have?", "How would you rate your proficiency with Python?",
      "Have you previously worked for Acme?", "Are you related to anyone at Acme?", "Who referred you?", "Do you know anyone here?", "Are you a government official?",
      "Are you willing to relocate?", "Can you commute to the office?", "Are you able to work weekends?", "When can you start?", "Do you have other offers?",
      "I agree to the arbitration agreement", "Do you consent to a background check?", "I certify that this is true", "Please confirm you have read our privacy policy", "Are you bound by a non-compete?",
      "What is your gender?", "Are you a veteran?", "Do you need an accommodation?", "Are you 18 or older?", "Have you ever been convicted of a crime?", "What is your home address?",
    ]) expect(smallGap(f(q)), q).toBe(false);
  });
});
