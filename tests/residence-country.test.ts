import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ProfileSchema, type Profile } from "../src/profile/schema.js";
import { categoryOf, countryOf, gateAnswer, planField, residenceOf, valueForJob } from "../src/forms/mapForm.js";
import type { DumpedField } from "../src/forms/fields.js";
import type { Job } from "../src/jobs/normalize.js";

const example = ProfileSchema.parse(JSON.parse(readFileSync(new URL("../data/profile.example.json", import.meta.url), "utf8")));
/** The example candidate lives in Canada and is authorized there only. */
const inCanada = example;
/** A student who lives in the United States and may work there now (on OPT, say) but will need sponsorship later. */
const inUs: Profile = {
  ...example,
  address: { ...example.address, city: "Boston", region: "Massachusetts", regionCode: "MA", postalCode: "02115", country: "United States", countryCode: "US" },
  workAuthorization: { ...example.workAuthorization, citizenships: ["India"], authorizedCountries: [], authorizedWithSponsorshipLater: ["United States"] },
};

const job = (locations: string[]): Job => ({ id: "j", source: "t", company: "Acme", title: "Software Engineer Intern", url: "https://x", ats: "ashby", locations, postedAt: null, terms: [], sponsorship: "unknown", degrees: [], category: null });
const field = (over: Partial<DumpedField>): DumpedField => ({ id: "f0", widget: "", selector: "#x", kind: "text", name: "", label: "", hint: "", placeholder: "", required: false, value: "", options: [], accept: "", maxLength: null, autocomplete: "", buttonGroup: false, section: "", ...over });
const yesNo = [{ value: "1", label: "Yes" }, { value: "0", label: "No" }];
const pick = (choice: string) => ({ type: "choice", choice, confidence: 0.95, probabilities: {} }) as never;

/** A posting listed in Canada and the United States: either may be meant. */
const canadaAndUs = job(["Toronto, ON", "San Francisco, CA"]);
const usOnly = job(["New York, NY"]);
const authQ = field({ kind: "radio", label: "Are you authorized to work in the country you currently reside in?", options: yesNo, required: true });
const sponsorQ = field({ kind: "radio", label: "Do you, now or in the future, require sponsorship to work in the country you currently reside in?", options: yesNo, required: true });

describe("a question about the country the candidate lives in", () => {
  it("is still a question about authorization or sponsorship", () => {
    expect(categoryOf(authQ)).toBe("authorization");
    expect(categoryOf(sponsorQ)).toBe("sponsorship");
  });

  it("means the candidate's country of residence, not the posting's", () => {
    expect(countryOf(authQ.label, canadaAndUs, inUs)).toBe("United States");
    expect(countryOf(sponsorQ.label, canadaAndUs, inUs)).toBe("United States");
    expect(countryOf(authQ.label, usOnly, inCanada)).toBe("Canada");
    for (const label of [
      "Are you legally authorized to work in your country of residence?",
      "Are you authorized to work in the country where you currently live?",
      "Are you authorized to work in the country you live in?",
      "Will you require sponsorship to work in your current country of residence?",
    ]) {
      expect(countryOf(label, canadaAndUs, inUs), label).toBe("United States");
    }
  });

  it("lets the true answers through for a candidate in the United States on a Canadian posting", () => {
    expect(gateAnswer(authQ, "Yes", inUs, canadaAndUs)).toBeNull();
    expect(gateAnswer(sponsorQ, "Yes", inUs, canadaAndUs)).toBeNull();
    expect(gateAnswer(authQ, "No", inUs, canadaAndUs)).toMatch(/which says Yes for United States/);
    expect(gateAnswer(sponsorQ, "No", inUs, canadaAndUs)).toMatch(/which says Yes for United States/);
    expect(planField(authQ, pick("o0"), inUs, canadaAndUs)).toMatchObject({ action: "fill", optionLabel: "Yes" });
    expect(planField(sponsorQ, pick("o0"), inUs, canadaAndUs)).toMatchObject({ action: "fill", optionLabel: "Yes" });
    expect(valueForJob(inUs, canadaAndUs, "authorized_to_work", authQ.label)).toBe("Yes");
    expect(valueForJob(inUs, canadaAndUs, "requires_sponsorship", sponsorQ.label)).toBe("Yes");
  });

  it("lets the true answers through for a candidate in Canada on a US posting", () => {
    expect(gateAnswer(authQ, "Yes", inCanada, usOnly)).toBeNull();
    expect(gateAnswer(sponsorQ, "No", inCanada, usOnly)).toBeNull();
    expect(gateAnswer(sponsorQ, "Yes", inCanada, usOnly)).toMatch(/which says No for Canada/);
  });

  it("gives way to a country the question names", () => {
    const named = "Are you authorized to work in Canada? We ask because you may not reside there.";
    expect(countryOf(named, usOnly, inUs)).toBe("Canada");
    expect(gateAnswer(field({ kind: "radio", label: named, options: yesNo }), "Yes", inUs, usOnly)).toMatch(/which says No for Canada/);
    expect(countryOf("Do you reside in the United States and are you authorized to work there?", canadaAndUs, inCanada)).toBe("United States");
  });

  it("does not read a permanent resident status as a place", () => {
    expect(countryOf("Are you a citizen or permanent resident of the country of this job?", job(["Toronto, ON"]), inUs)).toBe("Canada");
    expect(countryOf("Do you hold permanent residence in the country of this job?", job(["Toronto, ON"]), inUs)).toBe("Canada");
    expect(countryOf("Are you authorized to work in the country of this job?", canadaAndUs, inUs)).toBeNull();
  });

  it("names the country of residence from the address, by name or by code", () => {
    expect(residenceOf(inUs)).toBe("United States");
    expect(residenceOf(inCanada)).toBe("Canada");
    expect(residenceOf({ ...inUs, address: { ...inUs.address, country: "USA" } })).toBe("United States");
    expect(residenceOf({ ...inUs, address: { ...inUs.address, country: "Germany", countryCode: "DE" } })).toBe("Germany");
  });
});

describe("a question about the right to work whose country cannot be told", () => {
  const unclear = field({ kind: "radio", label: "Are you legally authorized to work in the country in which this job is posted?", options: yesNo, required: true });
  const nowhere = job([]);
  it("takes the person's own answer to it, and only that answer", () => {
    const said = (answer: string): Profile => ({ ...inCanada, answers: [...inCanada.answers, { question: unclear.label, answer }] });
    expect(gateAnswer(unclear, "Yes", inCanada, nowhere)).toMatch(/the answer is yours/);
    expect(gateAnswer(unclear, "Yes", said("Yes"), nowhere)).toBeNull();
    expect(gateAnswer(unclear, "No", said("Yes"), nowhere)).toMatch(/the answer is yours/);
    expect(gateAnswer(unclear, "No", said("No"), nowhere)).toBeNull();
  });
  it("never lets an answer overrule the profile when the country is known", () => {
    const said: Profile = { ...inCanada, answers: [...inCanada.answers, { question: unclear.label, answer: "Yes" }] };
    expect(gateAnswer(unclear, "Yes", said, usOnly)).toMatch(/does not match the profile/);
  });
});

describe("a question that names a country outside North America", () => {
  const uk = job(["London, UK", "Glasgow, UK"]);
  const right = field({ kind: "radio", label: "Do you have the permanent and unrestricted right to work in the UK for a minimum of 3 years?", options: yesNo, required: true });
  const visa = field({ kind: "radio", label: "Will you now, or in the future, require visa or immigration sponsorship to maintain employment in the UK?", options: yesNo, required: true });
  const listed = (authorizedCountries: string[]): Profile => ({ ...example, workAuthorization: { ...example.workAuthorization, authorizedCountries, authorizedWithSponsorshipLater: [] } });

  it("is answered from the profile, and never with what the profile does not say", () => {
    expect(gateAnswer(right, "No", inCanada, uk)).toBeNull();
    expect(gateAnswer(visa, "Yes", inCanada, uk)).toBeNull();
    expect(gateAnswer(right, "Yes", inCanada, uk)).toMatch(/says No for United Kingdom/);
    // A right to work there is not said to be a permanent one, unless it comes with the passport.
    expect(gateAnswer(right, "Yes", listed(["UK"]), uk)).toMatch(/yours/);
    const british = listed(["UK"]);
    expect(gateAnswer(right, "Yes", { ...british, workAuthorization: { ...british.workAuthorization, citizenships: ["UK"] } }, uk)).toBeNull();
    expect(gateAnswer({ ...right, label: "Do you have the right to work in the UK?" }, "Yes", listed(["UK"]), uk)).toBeNull();
    expect(gateAnswer(visa, "No", listed(["UK"]), uk)).toBeNull();
  });

  it("does not read the word us as a country", () => {
    const ask = "Will you now or in the future need us to sponsor you?";
    expect(countryOf(ask, uk, inCanada)).toBe("United Kingdom");
    expect(countryOf(ask, job(["Toronto, ON"]), inUs)).toBe("Canada");
    expect(countryOf("Are you authorized to work in the US?", uk, inCanada)).toBe("United States");
  });

  it("is left to the person when free movement or an unclear entry may settle it", () => {
    const germany = field({ kind: "radio", label: "Are you legally authorized to work in Germany?", options: yesNo, required: true });
    for (const p of [listed(["Poland"]), listed(["European Union"])]) expect(gateAnswer(germany, "No", p, job(["Berlin"]))).toMatch(/yours/);
    expect(gateAnswer(right, "No", listed(["Ireland"]), uk)).toMatch(/yours/);
    expect(valueForJob(listed(["Poland"]), job(["Berlin"]), "authorized_to_work", germany.label)).toBeNull();
    expect(valueForJob(inCanada, uk, "requires_sponsorship", visa.label)).toBe("Yes");
  });
});

describe("a posting whose country is written another way", () => {
  const visa = field({ kind: "radio", label: "Will you now or in the future require sponsorship for employment visa status?", options: yesNo, required: true });
  const h1b = field({ kind: "radio", label: "Will you now, or in the future, require sponsorship for employment visa status (e.g. H-1B visa status)?", options: yesNo, required: true });

  it("reads states and provinces written out", () => {
    for (const where of ["North Carolina", "Fort Worth, Texas", "Northern Virginia", "Albuquerque, New Mexico"]) expect(countryOf(visa.label, job([where]), inCanada)).toBe("United States");
    for (const where of ["London, Ontario", "Nova Scotia"]) expect(countryOf(visa.label, job([where]), inUs)).toBe("Canada");
    expect(countryOf(visa.label, job(["Mexico City"]), inUs)).toBe("Mexico");
    expect(gateAnswer(visa, "Yes", inCanada, job(["North Carolina"]))).toBeNull();
  });

  it("reads the visa a question names, and what the posting says, when the location is only Remote", () => {
    const remote = (description: string) => ({ ...job(["Remote"]), description });
    expect(countryOf(h1b.label, job(["Remote"]), inCanada)).toBe("United States");
    expect(countryOf(visa.label, remote("Benefits: medical, dental and a 401(k) match."), inCanada)).toBe("United States");
    expect(countryOf(visa.label, remote("You must be located in Germany."), inCanada)).toBe("Germany");
    // Only mentioned, or placed in two countries: still the person's to say.
    expect(countryOf(visa.label, remote("Our customers are banks in Germany."), inCanada)).toBeNull();
    expect(countryOf(visa.label, remote("Candidates must be based in Canada. We offer a 401(k)."), inCanada)).toBeNull();
    expect(countryOf(visa.label, job(["Remote"]), inCanada)).toBeNull();
  });

  it("is settled when every country it lists gives the same answer", () => {
    expect(gateAnswer(visa, "Yes", inCanada, job(["Berlin", "Singapore"]))).toBeNull();
    expect(gateAnswer(visa, "No", inCanada, job(["Berlin", "Singapore"]))).not.toBeNull();
  });
});
