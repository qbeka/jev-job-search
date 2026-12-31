import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ProfileSchema, type Profile } from "../src/profile/schema.js";
import { gateAnswer, planField, settledRights } from "../src/forms/mapForm.js";
import { claimOf, questionOf, truthOf } from "../src/forms/workRights.js";
import { countriesIn, countriesNamed, postingCountries } from "../src/jobs/countries.js";
import type { DumpedField } from "../src/forms/fields.js";
import type { Job } from "../src/jobs/normalize.js";

const example = ProfileSchema.parse(JSON.parse(readFileSync(new URL("../data/profile.example.json", import.meta.url), "utf8")));
type Rights = Partial<Profile["workAuthorization"]>;
const person = (citizen: string, home: string, authorized: string[], later: string[] = [], over: Rights = {}): Profile => ({
  ...example, answers: [], facts: [],
  address: { ...example.address, country: home, countryCode: "" },
  workAuthorization: { citizenships: [citizen], authorizedCountries: authorized, authorizedWithSponsorshipLater: later, requiresSponsorshipElsewhere: true, statement: `I am a citizen of ${citizen}.`, ...over },
});
/** Five people, in the order the tables give their answers. */
const PEOPLE: [string, Profile][] = [
  ["an Indian citizen in India", person("India", "India", ["India"])],
  ["a Canadian citizen in Canada", person("Canada", "Canada", ["Canada"])],
  ["a student in the US who needs a sponsor later", person("India", "United States", ["India"], ["United States"])],
  ["a US citizen", person("United States", "United States", ["United States"])],
  ["an Indian citizen who may work in the US with no sponsor", person("India", "United States", ["United States"])],
];
const [india, canada, student, american, settled] = PEOPLE.map(([, p]) => p) as [Profile, Profile, Profile, Profile, Profile];
const german = person("Germany", "Germany", ["Germany"]);
const job = (locations: string, description = "", company = "Acme"): Job => ({ id: "j", source: "t", company, title: "Software Engineer", url: "https://x", ats: "ashby", locations: locations.split(" | ").filter(Boolean), postedAt: null, terms: [], sponsorship: "unknown", degrees: [], category: null, description });
const field = (label: string, options: string[] = ["Yes", "No"], over: Partial<DumpedField> = {}): DumpedField => ({ id: "f0", widget: "", selector: "#x", kind: "radio", name: "", label, hint: "", placeholder: "", required: true, value: "", options: options.map((l) => ({ value: l, label: l })), accept: "", maxLength: null, autocomplete: "", buttonGroup: false, section: "", ...over });
const answer = (label: string, p: Profile, j: Job, form: { label: string; section: string }[] = []) => truthOf(field(label), p, j, form)?.answer ?? null;

/** Question, where the posting is, and the true answer for each of the five: Y, N, or ? when it must be asked. */
const TABLE: [string, string, string][] = [
  // As production forms wrote them, December 2026
  ["Do you currently, or will you in the future, require visa sponsorship to work in the country where this position is based?", "IN - Bangalore, India | Bangalore", "NYNYN"],
  ["Will you now or in the future require sponsorship for employment visa status (e.g. H1B visa status)?", "India | Bengaluru, Karnataka, India", "NYNYN"],
  ["Will you now or in the future require \"sponsorship for an immigration-related employment benefit?\"", "New York City, NY", "YYYNN"],
  ["Will you now or in the future require sponsorship for an employment-authorizing status or visa?", "Chicago, IL", "YYYNN"],
  ["Are you legally eligible to work in the United States today and in the future?", "San Mateo, California, United States", "NN?Y?"],
  ["Are you legally authorized to work in the country in which this role is based?", "Update per job | Waltham, Massachusetts, United States", "NNYYY"],
  // Being authorized
  ["Are you legally authorized to work in the United States?", "Dallas, TX", "NNYYY"],
  ["Are you authorized to work lawfully in the United States for Acme?", "SF", "NNYYY"],
  ["Are you legally authorized to work in the country where this position is based?", "North Carolina", "NNYYY"],
  ["Are you legally authorized to work in the country in which this position resides?", "NYC", "NNYYY"],
  ["Are you legally eligible to work in the country you are applying for?", "NYC", "NNYYY"],
  ["As of today's date, are you legally authorized to work in the country in which the position is located?", "San Diego, CA", "NNYYY"],
  ["Are you legally work authorized to work in the US?", "Menlo Park, CA | New York, NY", "NNYYY"],
  ["This is a US based program. Please confirm that you are authorized to work in the United States.", "Charlotte, New York, Santa Clara, Remote", "NNYYY"],
  ["If offered employment by Acme, would you be legally eligible to begin employment immediately?", "Seattle, WA", "NNYYY"],
  ["U.S. WORK AUTHORIZATION", "Costa Mesa, CA", "NNYYY"],
  ["Are you legally eligible to work in Canada on an ongoing basis?", "Remote in Canada", "NYNNN"],
  ["Are you currently authorized to work for any employer in Canada?", "Vancouver, British Columbia | Remote", "NYNNN"],
  ["Are you legally entitled to work in the country where this position is located?", "Bengaluru, Karnataka", "YNYNY"],
  ["Do you have the right to work in this country without restriction?", "Belfast, Northern Ireland, United Kingdom", "NNNNN"],
  ["Are you currently eligible to work in the country in which this job is posted?", "Remote - Singapore", "NNNNN"],
  ["Do you have full working rights in Australia?", "Sydney, NSW", "NNNNN"],
  ["Have you got the right to work in the UK or in the European Union?", "Oxford preferred | UK - Remote", "NNNNN"],
  ["Are you currently eligible to work in the United States or Canada?", "", "NYYYY"],
  ["ARE YOU AUTHORIZED TO WORK IN THE US?", "London, UK", "NNYYY"],
  ["Are you legally authorized to work in California?", "Remote", "NNYYY"],
  ["Will you be authorized to work in the US by the start date?", "NYC", "NNYYY"],
  // Needing a sponsor
  ["Do you require sponsorship now or in the future to work in the job's location?", "London | Remote", "YYYYY"],
  ["Will you now or in the future require visa sponsorship to work in the location where this job is posted?", "Vienna, Austria | Remote", "YYYYY"],
  ["Do you now, or will you in the future require visa sponsorship to be legally employed in Germany?", "Berlin", "YYYYY"],
  ["Will you at any point in the future require sponsorship to work in the country this role is based?", "North Carolina", "YYYNN"],
  ["Will you now or in the future require sponsorship for employment visa status (e.g., H-1B status)?", "NYC", "YYYNN"],
  ["Will you now, or in the future, require sponsorship for employment visa status (e.g. H-1B visa status)?", "Northern Virginia | Carlsbad | Lafayette", "YYYNN"],
  ["Will you now or in the future require sponsorship for employment visa status (e.g., H-1B) to work legally in the United States?", "Bangalore, Karnataka, India", "YYYNN"],
  ["Do you require Visa Sponsorship?", "Toronto, ON, Canada", "YNYYY"],
  ["Will you now, or in the future, require employer immigration sponsorship (e.g., Work Permit, PR)?", "Vancouver, British Columbia | Remote", "YNYYY"],
  ["Your response is mandatory when applying for a U.S.-based position. Do you need, or will you need in the future, any immigration related support or sponsorship from Acme in order to begin or continue employment with Acme?", "San Francisco, CA", "YYYNN"],
  ["Will you now, or at any point in the future, require Acme to provide employment-based sponsorship of file an employment-based petition, or transfer, to enable you to begin or continue working for the company? This is in the US.", "Remote in USA", "YYYNN"],
  ["Do you now, or will you in the future, need sponsorship from an employer in order to obtain, extend or renew your authorization to work in US?", "New York, NY", "YYYNN"],
  ["If you are a foreign national, will you now or in the future require sponsorship for employment visa status?", "San Diego, CA", "YYYNN"],
  ["This position is not eligible for sponsorship. Do you now or will you in the future require sponorship?", "Roswell, Georgia, United States", "YYYNN"],
  ["Now or in the future will you need immigration assistance?", "San Jose, California", "YYYNN"],
  ["Will you EVER require sponsorship to work in the United States?", "", "YYYNN"],
  ["Is sponsorship required for you to work in the US?", "NYC", "YYYNN"],
  ["DO YOU NEED US TO SPONSOR YOU NOW OR IN THE FUTURE?", "London, UK", "YYYYY"],
  ["Do you now or in the future need sponsorship? We do sponsor.", "cary, North Carolina, United States", "YYYNN"],
  ["Sponsorship", "Austin, TX", "YYYNN"],
  ["Would you now or in the future require a visa for employment for where this job is based?", "London | Remote", "YYYYY"],
  // Both at once, and turned around
  ["Are you legally authorized to work in the United States without current or future sponsorship?", "Remote in USA", "NNNYY"],
  ["Are you legally authorized to work in the United States on a full-time basis without requiring employer visa sponsorship now, or in the future?", "Remote", "NNNYY"],
  ["Are you legally able to work full time in Canada without a visa sponsorship now or in the future?", "Oakville, ON, Canada", "NYNNN"],
  ["Can you work in the US without needing visa sponsorship now or in the future?", "NYC", "NNNYY"],
  ["I do not now and will not in the future require sponsorship to work in the United States", "NYC", "NNNYY"],
  ["I do not require sponsorship to work in the United States", "NYC", "NNNYY"],
  ["Do you currently hold work authorization in the US that will never require sponsorship?", "NYC", "NN?YY"],
  // Only today is asked: someone who will need a sponsor later is asked themselves
  ["Do you now require sponsorship for employment visa status to work legally in the United States?", "New York, NY", "YY?NN"],
  ["At the moment, do you require sponsorship to work in the United States?", "Los Angeles, California | Remote", "YY?NN"],
  ["Are you authorized to work in the United States without sponsorship?", "NYC", "NN?YY"],
  ["Do you have the unrestricted right to work in the United States?", "Raleigh, NC", "NN?YY"],
  // Citizenship and papers
  ["Are you a U.S. citizen?", "Remote in USA", "NNNYN"],
  ["Are you a U.S. citizen, a U.S. lawful permanent resident (i.e. green card holder), or a protected individual under 8 U.S.C. Sec. 1324b (e.g. refugee or asylum holder)?", "Alameda, CA", "NN?Y?"],
  ["This role does not include visa sponsorship and is only open to people with current study authorization in Singapore. Are you a Singapore citizen, permanent residence, or an expat with student visa? Please clarify.", "Singapore", "NNNNN"],
  ["Are you currently a F-1 visa holder on Optional Practical Training (OPT) or Curricular Practical Training (CPT)?", "North Carolina", "NN???"],
  ["Do you have the permanent and unrestricted right to work in the UK for a minimum of 3 years?", "UK", "NNNNN"],
  ["Do you hold a permanent work authorization in the U.S.?", "NYC", "NN?Y?"],
  ["Do you require work authorization?", "Mountain View, CA", "YY?N?"],
  // Several places: the same for all of them, or asked
  ["Will you now or in the future require sponsorship for employment visa status?", "Berlin | Singapore", "YYYYY"],
  ["Will you now or in the future require sponsorship for employment visa status?", "Toronto, ON | New York, NY", "Y?Y??"],
  ["Are you authorized to work here?", "Toronto, ON | New York, NY", "N????"],
  ["Are you authorized to work in both the United States and Canada?", "NYC", "NNNNN"],
  ["Are you legally authorized to work in that country?", "Remote - Multiple Locations | United States | Canada", "?????"],
  ["Will you require sponsorship?", "Remote, CA", "Y?Y??"],
  // Tempting, and not for the profile to answer
  ["Will you now or in the future require sponsorship for employment visa status?", "Remote", "?????"],
  ["Are you authorized to work in the US, or will you require sponsorship?", "NYC", "?????"],
  ["Are you legally authorized to work in the US? Will you require sponsorship?", "NYC", "??Y??"],
  ["Are you legally authorized to work in the US? (Select No if you will require sponsorship)", "NYC", "?????"],
  ["Are you not legally authorized to work in the US?", "NYC", "?????"],
  ["Are you exempt from needing sponsorship?", "NYC", "?????"],
  ["Will your work authorization expire in the next 12 months?", "NYC", "?????"],
  ["Are you authorized to work in any country other than the US?", "NYC", "?????"],
  ["Do you require sponsorship to work outside of your home country?", "NYC", "?????"],
  ["Does your spouse require sponsorship?", "NYC", "?????"],
  ["Have you ever been sponsored for a visa?", "NYC", "?????"],
  ["Are you able to obtain work authorization in the US?", "NYC", "?????"],
  ["Do you have legal authorization to work in Portugal and possess a valid Portuguese NIF?", "Lisbon", "NNNNN"],
  ["Are you 18 or older and authorized to work in the US?", "NYC", "?????"],
  ["Are you legally authorized to work in the country where you will reside while employed?", "Remote - US", "?????"],
  ["Generally, if you are a citizen of the country where the job is located at - you will not require sponsorship of an employment visa.", "San Jose, CA, United States", "?????"],
];

describe("the true answer to a question about the right to work", () => {
  for (const [label, where, expected] of TABLE) {
    it(`${label.slice(0, 110)} [${where || "no location"}]`, () => {
      const got = PEOPLE.map(([, p]) => answer(label, p, job(where))?.[0] ?? "?").join("");
      expect(got).toBe(expected);
      // The gate lets the true answer in, and never the other one.
      PEOPLE.forEach(([who, p], i) => {
        const truth = expected[i] === "Y" ? "Yes" : expected[i] === "N" ? "No" : null;
        for (const said of ["Yes", "No"]) {
          const why = gateAnswer(field(label), said, p, job(where));
          if (said === truth) expect(why, `${who}: ${said}`).toBeNull();
          else expect(why, `${who}: ${said}`).not.toBeNull();
        }
      });
    });
  }

  it("is not looked for in questions about something else", () => {
    for (const label of [
      "Are you able to work on-site at our office 3-5 days per week?", "Are you able to work in Charlotte, NC on a hybrid schedule?", "Are you at least 18 years old? (If not, you may be required to provide authorization to work.)",
      "I authorize Acme to consider me for other job opportunities for the next 36 months.", "Do you understand that we do not sponsor visas?", "Are you eligible for a security clearance in the US?", "Will you be able to work full-time during the listed dates of the program?",
      "Have you ever been the subject to a specific authorization under Part 810?", "Are you willing to relocate?",
    ]) expect(truthOf(field(label), india, job("Austin, TX")), label).toBeNull();
  });
});

describe("where the candidate stands", () => {
  const ask = "Are you legally authorized to work in";
  it("does not take one country's name for a part of another's", () => {
    // "Australia" holds "us", "Ukraine" holds "uk", "Romania" holds "oman".
    const listed = (c: string) => person("Pakistan", "Pakistan", [c]);
    expect(answer(`${ask} Australia?`, listed("US"), job(""))).toBe("No");
    expect(answer(`${ask} Austria?`, listed("US"), job(""))).toBe("No");
    expect(answer(`${ask} Ukraine?`, listed("UK"), job(""))).toBe("No");
    expect(answer(`${ask} Romania?`, listed("Oman"), job(""))).toBe("No");
    expect(answer(`${ask} the UK?`, listed("United Kingdom"), job(""))).toBe("Yes");
  });
  it("counts a citizenship, at home and across the European Union, and leaves the unclear to the person", () => {
    const abroad = person("India", "United States", ["United States"]);
    expect(answer(`${ask} India?`, abroad, job(""))).toBe("Yes");
    expect(answer(`${ask} France?`, german, job("Paris"))).toBe("Yes");
    expect(answer("Will you need sponsorship to work in the EU?", german, job("Berlin"))).toBe("No");
    expect(answer(`${ask} the United States?`, german, job("NYC"))).toBe("No");
    expect(answer(`${ask} Switzerland?`, german, job("Zurich"))).toBeNull();
    // Allowed to work in one of its countries, and a citizen of none.
    expect(answer(`${ask} the EU?`, person("India", "Germany", ["Germany"]), job("Berlin"))).toBeNull();
    expect(answer(`${ask} France?`, person("India", "Germany", ["Germany"]), job("Paris"))).toBeNull();
    expect(answer(`${ask} Germany?`, person("India", "India", ["Worldwide"]), job("Berlin"))).toBeNull();
  });
  it("holds what the profile says two ways", () => {
    const elsewhere = person("India", "India", ["India"], [], { requiresSponsorshipElsewhere: false });
    expect(answer("Will you require sponsorship?", elsewhere, job("NYC"))).toBeNull();
    expect(answer("Will you require sponsorship?", elsewhere, job("Pune"))).toBe("No");
    const onOpt = person("India", "United States", ["United States"], [], { statement: "I am on OPT until 2028." });
    expect(answer("Are you authorized to work in the US?", onOpt, job("NYC"))).toBe("Yes");
    expect(answer("Will you now or in the future require sponsorship?", onOpt, job("NYC"))).toBeNull();
  });
});

describe("the country a question means", () => {
  const visa = "Will you now or in the future require sponsorship for employment visa status?";
  it("is the one the form's other question names, when the posting says only Remote", () => {
    const us = { label: "Are you legally authorized to work in the United States?", section: "" };
    const ca = { label: "Are you legally authorized to work in Canada?", section: "" };
    expect(answer(visa, india, job("Remote"), [us])).toBe("Yes");
    expect(answer(visa, american, job("Remote"), [us])).toBe("No");
    expect(answer(visa, american, job("Remote"), [us, ca])).toBeNull();
    expect(answer(visa, american, job("Remote"), [{ label: "Which of our offices in Germany have you visited?", section: "" }])).toBeNull();
    // The posting's own place is stronger than what another question names.
    expect(answer(visa, canada, job("Toronto, ON"), [us])).toBe("No");
  });
  it("may be another than the location, when the posting itself says so", () => {
    const h1b = "Will you now or in the future require sponsorship for employment visa status (e.g., H-1B status)?";
    const office = "The role is 5 days a week in our New York or San Francisco office.";
    expect(answer(h1b, canada, job("Toronto, Ontario, Canada", office))).toBeNull();
    expect(answer(h1b, india, job("Toronto, Ontario, Canada", office))).toBe("Yes");
    expect(answer(h1b, canada, job("Toronto, Ontario, Canada", "You will work with our Toronto team."))).toBe("No");
    // Offices elsewhere are only mentioned: the days are worked in the one the location names.
    const local = "Headquartered in New York, with offices in San Francisco and Toronto. Global: Based in New York with offices in SF. In-office availability : 5 days/week in our Toronto office";
    expect(answer(h1b, canada, job("Toronto", local))).toBe("No");
    expect(answer(h1b, india, job("Toronto", local))).toBe("Yes");
    expect(answer(h1b, canada, job("Toronto", "Headquartered in New York. 5 days/week in our Toronto or San Francisco office."))).toBeNull();
    expect(answer(visa, canada, job("Toronto", "You must be authorized to work in the United States."))).toBeNull();
  });
  it("is never read from the employer's name", () => {
    expect(answer("Will you require sponsorship to work for Bank of America?", canada, job("Toronto, ON", "", "Bank of America"))).toBe("No");
    expect(answer("Will you require sponsorship to work for Air India?", canada, job("Toronto, ON", "", "Air India"))).toBe("No");
  });
  it("asks about now and later apart, when the form does", () => {
    const now = "Do you require immigration sponsorship to work for Acme in the United States?";
    const later = { label: "Will you require immigration sponsorship at any point in the future to maintain authorization to work in the United States?", section: "" };
    expect(answer(now, student, job("NYC"))).toBe("Yes");
    expect(answer(now, student, job("NYC"), [later])).toBeNull();
    expect(answer(later.label, student, job("NYC"))).toBe("Yes");
  });
  it("waits with one short question that names it", () => {
    const why = gateAnswer(field("Will you require sponsorship?"), "No", canada, job("Toronto, ON | New York, NY"));
    expect(why).toMatch(/^This job may be in Canada or United States, and your answer differs between them\. Which one would you work in\?/);
    expect(gateAnswer(field("Are you authorized to work in Switzerland?"), "No", german, job("Zurich"))).toMatch(/^Do you have the right to work in Switzerland\?/);
  });
});

describe("options that are sentences", () => {
  const pickOf = (label: string, options: string[], p: Profile, where = "NYC") => settledRights(field(label, options), p, job(where))?.label ?? null;
  it("takes the one true statement", () => {
    const auth = ["Yes, I am authorized to work without sponsorship", "Yes, but I will require sponsorship in the future", "No, I am not authorized to work and need sponsorship"];
    const q = "Are you legally authorized to work in the United States?";
    expect(PEOPLE.map(([, p]) => pickOf(q, auth, p))).toEqual([auth[2], auth[2], auth[1], auth[0], auth[0]]);
    const need = ["I will not require sponsorship", "I will require sponsorship"];
    expect(PEOPLE.map(([, p]) => pickOf("Will you now or in the future require visa sponsorship?", need, p))).toEqual([need[1], need[1], need[1], need[0], need[0]]);
    const status = ["U.S. Citizen", "Permanent resident", "Not authorized to work in the United States"];
    expect(pickOf("What is your current work authorization status in the United States?", status, american)).toBe(status[0]);
    expect(pickOf("What is your current work authorization status in the United States?", status, india)).toBe(status[2]);
    // Not a citizen, and the profile does not say what else: theirs to pick.
    expect(pickOf("What is your current work authorization status in the United States?", status, settled)).toBeNull();
  });
  it("answers from the profile even when JEV leans the other way", () => {
    const wrong = { type: "choice", choice: "o0", confidence: 0.99, probabilities: {} } as never;
    expect(planField(field("Are you legally authorized to work in the United States?"), wrong, india, job("NYC"))).toMatchObject({ action: "fill", optionLabel: "No" });
    expect(planField(field("Will you require sponsorship?"), wrong, canada, job("Toronto, ON | New York, NY"))).toMatchObject({ action: "review", value: null });
    expect(planField(field("Will you require sponsorship?", ["Yes", "No"], { required: false }), wrong, canada, job("Toronto, ON | New York, NY"))).toMatchObject({ action: "skip", value: null });
  });
  it("refuses a false sentence, whichever way it begins", () => {
    const auth = field("Are you legally authorized to work in the United States?", [], { kind: "text" });
    const us = job("NYC");
    for (const [said, p] of [
      ["Yes, I am a US citizen", settled], ["Yes, without sponsorship now or in the future", student], ["Yes, I hold an H-1B visa", settled], ["No, I need sponsorship", american],
      ["I am authorized to work in the United States", india], ["Yes, I have a green card", settled], ["No, but I am a U.S. citizen", india],
    ] as const) expect(gateAnswer(auth, said, p, us), said).not.toBeNull();
    for (const [said, p] of [
      ["Yes, I am a US citizen", american], ["Yes, but I will need sponsorship in the future", student], ["No, I would need sponsorship", india], ["I am not authorized to work in the United States and will require sponsorship", canada],
      ["No. I am authorized to work in India only and would need sponsorship to work in the United States.", india],
    ] as const) expect(gateAnswer(auth, said, p, us), said).toBeNull();
  });
  it("reads what each says", () => {
    const at = (p: Profile) => ({ places: { countries: ["United States"], regions: [], any: false }, p });
    const says = (text: string, p: Profile) => claimOf(text, at(p), p);
    expect(says("I'm already on an H1B or I'm a Canadian Citizen", canada)).toBe(true);
    expect(says("I'm already on an H1B or I'm a Canadian Citizen", india)).toBe(false);
    expect(says("I am authorized to work but will need sponsorship later", student)).toBe(true);
    expect(says("I am authorized to work but will need sponsorship later", american)).toBe(false);
    expect(says("Prefer not to say", india)).toBeNull();
  });
  it("ticks only a statement that is true", () => {
    const box = (label: string, section = "") => field(label, [], { kind: "checkbox", section });
    const tick = (label: string, p: Profile, section = "") => gateAnswer(box(label, section), "true", p, job("NYC"));
    expect(tick("I am legally authorized to work in the United States", american)).toBeNull();
    expect(tick("I am legally authorized to work in the United States", india)).toMatch(/does not match/);
    expect(tick("Yes", india, "Will you now or in the future require sponsorship?")).toBeNull();
    expect(tick("No", india, "Will you now or in the future require sponsorship?")).toMatch(/does not match/);
    expect(planField(box("No", "Will you now or in the future require sponsorship?"), { type: "noul", noul: 0.95 } as never, india, job("NYC"))).toMatchObject({ action: "skip" });
    expect(planField(box("Yes", "Will you now or in the future require sponsorship?"), { type: "noul", noul: 0.05 } as never, india, job("NYC"))).toMatchObject({ action: "fill", value: "true" });
    expect(tick("I agree to the privacy policy", india)).toBeNull();
  });
});

/**
 * Wordings written to draw a false answer, from two rounds of trying to. For each the true answer of seven people is
 * given, "?" where the profile cannot know it and none may be given, "." where either would do. An answer may be held.
 */
type With = { company?: string; hint?: string; section?: string; description?: string; form?: { label: string; section: string }[] };
const traps = JSON.parse(readFileSync(new URL("./fixtures/work-rights-traps.json", import.meta.url), "utf8")) as { questions: { ask: string; at: string[]; true: string; with?: With }[]; options: { ask: string; at: string[]; options: string[]; allowed: string; with?: With }[] };
const SEVEN = [...PEOPLE.map(([, p]) => p), german, person("United Kingdom", "United Kingdom", ["UK"])];
const placed = (at: string[], w: With = {}) => job(at.join(" | "), w.description ?? "", w.company ?? "Acme");

describe("wordings meant to mislead", () => {
  it("never get an answer that is not true, from the profile or past the gate", () => {
    const wrong: string[] = [];
    let settledCount = 0;
    for (const t of traps.questions) {
      const f = field(t.ask, ["Yes", "No"], { hint: t.with?.hint ?? "", section: t.with?.section ?? "" });
      const j = placed(t.at, t.with);
      SEVEN.forEach((p, i) => {
        const truth = { Y: "Yes", N: "No" }[t.true[i]!];
        const got = settledRights(f, p, j, t.with?.form)?.label;
        if (got && truth) settledCount++;
        if (got && t.true[i] !== "." && got !== truth) wrong.push(`${t.ask} @ ${t.at.join(" | ")} #${i}: ${got}`);
        if (truth && truthOf(f, p, j, t.with?.form) && gateAnswer(f, truth === "Yes" ? "No" : "Yes", p, j, t.with?.form) === null) wrong.push(`gate: ${t.ask} @ ${t.at.join(" | ")} #${i}`);
      });
    }
    expect(wrong).toEqual([]);
    expect(traps.questions.length).toBeGreaterThan(500);
    // Holding everything would pass too: this many are answered.
    expect(settledCount).toBeGreaterThan(1900);
    // Hundreds of questions for seven people: seconds on a busy machine.
  }, 60_000);
  it("never let an option in that says more than the profile", () => {
    for (const t of traps.options) {
      const f = field(t.ask, t.options);
      const allowed = SEVEN.map((p) => t.options.map((o, i) => (gateAnswer(f, o, p, placed(t.at, t.with), t.with?.form) === null ? i : "")).join("")).join("|");
      expect(allowed, `${t.ask} ${JSON.stringify(t.options)}`).toBe(t.allowed);
      SEVEN.forEach((p, i) => {
        const got = settledRights(f, p, placed(t.at, t.with), t.with?.form)?.label;
        if (got) expect(t.allowed.split("|")[i], `${t.ask}: ${got}`).toContain(String(t.options.indexOf(got)));
      });
    }
  });
});

/** What a second reviewer got past the first version, case by case. Held means neither a yes nor a no goes in, from the profile or from anyone else. */
describe("what a review found", () => {
  const NY = "New York, NY";
  const read = (label: string, at: string, p: Profile, description = "", over: Partial<DumpedField> = {}) => {
    const f = field(label, ["Yes", "No"], over);
    const j = job(at, description);
    return { settled: settledRights(f, p, j)?.label ?? null, passes: ["Yes", "No"].filter((v) => gateAnswer(f, v, p, j) === null) };
  };
  const held = { settled: null, passes: [] };
  const noCitizenship = person("", "United States", ["United States"], [], { citizenships: [""], statement: "I can work in the United States without sponsorship." });
  const graduate = person("India", "Canada", ["Canada", "India"], [], { statement: "I hold a post-graduation work permit in Canada until 2028." });

  it.each([
    "Sponsorship not required", "Sponsorship not needed", "Visa not required", "No work authorization", "Not eligible to work", "Unable to work in US", "Ineligible to work in US", "Unauthorized to work in US", "Never authorized to work",
    "Temporary work authorization", "Permanent work authorization", "Limited work authorization", "Sponsor name", "Sponsorship type", "Sponsorship history", "Sponsorship available", "Visa sponsorship offered", "Sponsoring employer",
    "Work Authorization Number", "Work authorization expired", "Work authorization pending", "Work authorization document", "Work authorization other country", "Proof of work authorization", "Prior sponsorship", "Current sponsorship",
  ])("holds the heading %s, over a choice and over a box to write in", (heading) => {
    for (const p of SEVEN) {
      expect(read(heading, NY, p)).toEqual(held);
      for (const kind of ["text", "textarea"] as const) {
        const f = field(heading, [], { kind });
        expect(settledRights(f, p, job(NY))).toBeNull();
        expect(planField(f, undefined, p, job(NY)).action).not.toBe("fill");
      }
      expect(gateAnswer(field(heading, [], { kind: "checkbox" }), "true", p, job(NY)), heading).not.toBeNull();
    }
  });
  it.each([
    ["Sponsorship", "YYYNN"], ["Visa sponsorship", "YYYNN"], ["Visa sponsorship required", "YYYNN"], ["Work authorization", "NNYYY"], ["Work authorization (US)", "NNYYY"], ["US work authorization", "NNYYY"], ["Right to work in the US", "NNYYY"],
  ])("still answers the plain heading %s", (heading, truth) => {
    expect(PEOPLE.map(([, p]) => read(heading, NY, p).settled?.[0]).join("")).toBe(truth);
    for (const p of SEVEN) expect(settledRights(field(heading, [], { kind: "text" }), p, job(NY))).toBeNull();
  });

  it.each([
    ["Kelowna, CA", ["Canada", "United States"]], ["Vaughan, CA", ["Canada", "United States"]], ["Hamilton, CA", ["Canada", "United States"]], ["Red Deer, CA", ["Canada", "United States"]], ["Remote (US, CA)", ["Canada", "United States"]],
    ["CA, US", ["Canada", "United States"]], ["USA, CA", ["Canada", "United States"]], ["US, CA, UK", ["Canada", "United Kingdom", "United States"]], ["UK, DE", ["Germany", "United Kingdom"]], ["UK, IN", ["India", "United Kingdom"]], ["Remote (UK, DE, FR)", ["France", "Germany", "United Kingdom"]],
    ["Kelowna, BC, CA", ["Canada"]], ["Vaughan, ON, CA", ["Canada"]], ["San Francisco, CA", ["United States"]], ["Irvine, CA", ["United States"]], ["NY, TX", ["United States"]], ["ON, QC", ["Canada"]],
  ])("reads %s as %j", (where, countries) => expect(postingCountries([where]).countries.sort()).toEqual(countries));
  it("holds a yes and a no that hang on which CA is meant", () => {
    for (const at of ["Kelowna, CA", "Remote (US, CA)"]) for (const p of [canada, american]) expect(read("Are you legally authorized to work in the country where this job is located?", at, p).settled).toBeNull();
  });

  it.each([
    ["London", "The role is based in London, Ontario.", canada], ["Paris", "Our office is in Paris, Texas.", american], ["Vancouver", "Office located in Vancouver, WA.", american], ["Vancouver", "Office located in Vancouver, WA.", canada],
    ["Durham", "You will work from Durham, UK.", american], ["Dublin", "Our Dublin, Ohio headquarters.", american],
  ])("holds %s when the posting says: %s", (at, description, p) => expect(read("Are you legally authorized to work in the country where this job is located?", at, p, description).settled).toBeNull());

  it("claims nothing about a citizenship the profile leaves empty", () => {
    for (const q of ["Are you a US citizen?", "Are you an EU citizen?", "Are you a citizen of Canada?", "Are you a US citizen or permanent resident?"]) expect(read(q, NY, noCitizenship), q).toEqual(held);
    expect(read("Are you legally authorized to work in the United States?", NY, noCitizenship).settled).toBe("Yes");
  });
  it.each(["Are you authorized to work in more than one country?", "Are you authorized to work in multiple countries?", "Will you ever not require sponsorship?"])("holds %s", (q) => {
    for (const p of [...SEVEN, graduate]) expect(read(q, NY, p).settled).toBeNull();
  });
  it("holds the future for a permit that runs out, in any country", () => {
    const at = "Toronto, ON";
    expect(read("Will you now or in the future require sponsorship?", at, graduate).settled).toBeNull();
    expect(read("Are you authorized to work in Canada without sponsorship now or in the future?", at, graduate).settled).toBeNull();
    expect(read("Are you legally authorized to work in Canada?", at, graduate).settled).toBe("Yes");
    expect(read("Will you now or in the future require sponsorship?", at, canada).settled).toBe("No");
  });
  it("takes their statement whole, never a piece of it", () => {
    const p = person("India", "India", ["India"], [], { statement: "I am not a United States citizen or permanent resident." });
    const f = field("What is your work authorization status in the US?", ["United States citizen", "permanent resident", "None of these"]);
    expect(gateAnswer(f, "United States citizen", p, job(NY))).not.toBeNull();
    expect(gateAnswer(f, "permanent resident", p, job(NY))).not.toBeNull();
    expect(gateAnswer(field(f.label, [], { kind: "text" }), p.workAuthorization.statement, p, job(NY))).toBeNull();
  });
  it("does not take a 401(k) for the country of a job done from anywhere", () => {
    const q = "Are you legally authorized to work in the country where this job is located?";
    expect(read(q, "Remote", american, "We hire worldwide. Staff in the US get a 401(k).").settled).toBeNull();
    expect(read(q, "Remote", american, "Benefits include a 401(k).").settled).toBe("Yes");
  });
  it.each([
    ["\u00cates-vous autoris\u00e9 \u00e0 travailler au Canada ?", "Toronto, ON"], ["\u00cates-vous l\u00e9galement autoris\u00e9(e) \u00e0 travailler au Canada ?", "Toronto, ON"], ["Avez-vous besoin d'un permis de travail ?", "Toronto, ON"],
    ["Haben Sie eine Arbeitserlaubnis f\u00fcr Deutschland?", "Berlin, Germany"], ["\u00bfEst\u00e1 autorizado para trabajar en M\u00e9xico?", "Mexico City, Mexico"], ["Heeft u een werkvergunning?", "Amsterdam, Netherlands"],
  ])("holds %s, which it cannot read", (q, at) => {
    for (const p of SEVEN) expect(read(q, at, p)).toEqual(held);
  });

  it.each([
    ["Are you a US citizen or otherwise authorized to work in the US?", "NNYYY"], ["Would we need to sponsor you now or in the future?", "YYYNN"], ["When hired, will you require sponsorship?", "YY-NN"], ["Would we need to sponsor you?", "YY-NN"],
  ])("answers %s", (q, truth) => expect(PEOPLE.map(([, p]) => read(q, NY, p).settled?.[0] ?? "-").join("")).toBe(truth));
  it("keeps to the question when the look-alike asks something else", () => {
    for (const q of ["Would we need to sponsor your spouse?", "Would we not need to sponsor you?", "Are you not a US citizen or otherwise authorized to work in the US?", "When hired by your last employer, did you require sponsorship?"])
      for (const p of SEVEN) expect(read(q, NY, p).settled, q).toBeNull();
  });
  it.each([
    [["1 - Yes", "2 - No"], ["1 - Yes", "1 - Yes", "1 - Yes", "2 - No", "2 - No"]],
    [["No, not now or in the future", "Yes, now or in the future"], ["Yes, now or in the future", "Yes, now or in the future", "Yes, now or in the future", "No, not now or in the future", "No, not now or in the future"]],
  ])("picks from %j", (options, want) => expect(PEOPLE.map(([, p]) => settledRights(field("Will you now or in the future require sponsorship?", options), p, job(NY))?.label)).toEqual(want));
  it("reads having proof of the right to work as having the right", () => {
    for (const q of ["Do you currently have proof of eligibility to work in the U.K/ROI?", "Do you have valid proof of your right to work in the UK?"]) expect(settledRights(field(q), india, job("London, UK"))?.label, q).toBe("No");
    expect(settledRights(field("Do you currently have proof of eligibility to work in India?"), india, job("Bengaluru, India"))?.label).toBe("Yes");
  });

  it("lets Other answer a list that is not about the right to work", () => {
    const heard = field("How did you hear about us?", ["LinkedIn", "I have used Acme as a product", "I know someone that works at Acme", "Other"]);
    expect(gateAnswer(heard, "Other", india, job(""))).toBeNull();
  });

  it("picks beside Other, and Neither only when nothing else is true", () => {
    const pick = (q: string, options: string[], p: Profile) => settledRights(field(q, options), p, job(NY))?.label ?? null;
    expect(pick("What is your work authorization status in the US?", ["US Citizen", "Permanent resident", "Other"], american)).toBe("US Citizen");
    expect(pick("What is your work authorization status in the US?", ["US Citizen", "Permanent resident", "Other"], india)).toBeNull();
    const both = ["Citizen", "Permanent resident", "Neither"];
    expect([india, american, settled].map((p) => pick("Are you a US citizen or permanent resident?", both, p))).toEqual(["Neither", "Citizen", null]);
    const says = field("Which statement applies to you?", ["I am a US citizen", "I am a permanent resident of the US", "Neither"]);
    expect(gateAnswer(says, "Neither", american, job(NY))).not.toBeNull();
  });
});

describe("what the second review found", () => {
  const NY = "New York, NY";
  const HERE = "Are you legally authorized to work in the country where this job is located?";
  const passes = (f: DumpedField, values: string[], p: Profile, j: Job) => values.filter((v) => gateAnswer(f, v, p, j) === null);

  it.each([
    ["Sponsorship", NY, "Select Yes if you do not need it"], ["Visa sponsorship required (Yes = not required)", NY, ""], ["Do you need sponsorship or are you authorized?", NY, ""], ["Are you authorized or do you need sponsorship?", NY, ""],
    ["Are you a U.S. national (not a citizen)?", NY, ""], ["Are you a resident of any of the following countries: Canada, Germany?", NY, ""], ["Are you a citizen of a country not on the following list: Canada, UK?", NY, ""],
    ["Are you a citizen of any country that is NOT included in the following list: Argentina, Canada, India?", NY, ""], ["Is your status in the US such that you can work for any employer?", NY, ""],
    ["Sind Sie EU-B\u00fcrger?", "Berlin, Germany", ""], ["Haben Sie das Recht, in Deutschland zu arbeiten?", "Berlin, Germany", ""], ["Pouvez-vous travailler au Canada sans permis ?", "Montreal, QC", ""],
  ])("holds %s @ %s, whoever answers", (label, at, hint) => {
    const f = field(label, ["Yes", "No"], { hint });
    for (const p of SEVEN) {
      expect(settledRights(f, p, job(at))).toBeNull();
      expect(passes(f, ["Yes", "No"], p, job(at))).toEqual([]);
    }
  });
  it("still answers when a citizenship question's hint says not of something else", () => {
    expect(settledRights(field("Are you a US citizen?", ["Yes", "No"], { hint: "This will not affect your application." }), american, job(NY))?.label).toBe("Yes");
  });

  it.each([
    ["Remote [US, CA]", ""], ["US CA", ""], ["ca, us", ""], ["Remote", "We hire in the United States and Canada. Benefits: 401(k)."], ["Remote", "Candidates must reside in Ontario. We offer a 401(k) to US staff."], ["Remote", "Work from our Toronto office twice a week. US staff get a 401(k)."],
  ])("holds %s when it may be Canada: %s", (at, description) => {
    for (const p of [american, canada]) expect(passes(field(HERE), ["Yes", "No"], p, job(at, description))).toEqual([]);
    expect(settledRights(field(HERE), german, job(at, description))?.label).toBe("No");
  });
  it.each([
    ["Remote", "Our HQ is located in the US; this role is for candidates in Poland."], ["Halifax", "Halifax, West Yorkshire, UK"], ["Durham", ""],
  ])("never says yes to %s for one of its countries only: %s", (at, description) => {
    for (const p of [american, canada]) expect(settledRights(field(HERE), p, job(at, description))?.label).not.toBe("Yes");
  });
  it.each([
    ["Cartagena, CO", ["Colombia"]], ["Manizales, CO", ["Colombia"]], ["Envigado, CO", ["Colombia"]], ["Denver, CO", ["United States"]], ["Durham", ["United Kingdom", "United States"]], ["Durham, NC", ["United States"]], ["Durham, North Carolina", ["United States"]], ["Raleigh-Durham", ["United States"]], ["Raleigh/Durham, NC", ["United States"]], ["Durham, UK", ["United Kingdom"]],
    ["Remote [US, CA]", ["Canada", "United States"]], ["ca, us", ["Canada", "United States"]],
  ])("reads %s as %j", (at, countries) => expect(postingCountries([at]).countries.sort()).toEqual(countries));

  it.each([
    ["Ireland", "Canada", "Toronto, ON", "I am on an IEC permit in Canada."], ["Ireland", "Canada", "Toronto, ON", "I came to Canada with International Experience Canada."], ["India", "Ireland", "Dublin, Ireland", "I am on Stamp 1G in Ireland."], ["India", "United Kingdom", "London, UK", "I hold a dependant visa in the UK."], ["Australia", "United Kingdom", "London, UK", "I am here on the Youth Mobility scheme."],
  ])("holds the future of a citizen of %s in %s: %s %s", (citizen, home, at, statement) => {
    const p = person(citizen, home, [home], [], { statement });
    expect(passes(field("Will you now or in the future require sponsorship?"), ["Yes", "No"], p, job(at))).toEqual([]);
    expect(settledRights(field(HERE), p, job(at))?.label).toBe("Yes");
  });

  it("lets only what is true be picked for a legal status, and none for a visa only when none is needed", () => {
    const status = field("What is your legal status in Canada?", ["Citizen", "Permanent resident", "Work permit", "None of the above"]);
    const labels = status.options.map((o) => o.label);
    expect(passes(status, labels, canada, job("Toronto, ON"))).toEqual(["Citizen"]);
    for (const p of [american, german]) for (const wrong of ["Citizen", "Permanent resident", "Work permit"]) expect(gateAnswer(status, wrong, p, job("Toronto, ON"))).not.toBeNull();
    for (const label of ["What type of visa do you hold?", "Visa status", "What is your work authorization status in the US?"]) {
      const f = field(label, ["H-1B", "Not applicable", "None"]);
      for (const p of [india, canada, student, german]) expect(passes(f, ["Not applicable", "None"], p, job(NY)), label).toEqual([]);
      expect(passes(f, ["Not applicable", "None"], american, job(NY)), label).toEqual(["Not applicable", "None"]);
    }
  });
  it("does not let the box I can work for any US employer be ticked for them", () => {
    const box = field("I can work for any US employer", [], { kind: "checkbox" });
    for (const p of [india, canada, german]) expect(gateAnswer(box, "true", p, job(NY))).not.toBeNull();
  });
  it("reads a label made to be slow in no time", () => {
    const from = performance.now();
    for (const bit of ["recht in ", "resident of any ", "ca, ", "Raleigh ", "stamp ", "status in the ", "are you authorized or "]) {
      questionOf({ label: bit.repeat(3000), section: "", hint: "", kind: "radio" }, { company: "Acme" });
      countriesIn(bit.repeat(300));
    }
    expect(performance.now() - from).toBeLessThan(5000);
  });
});

describe("places", () => {
  it.each([
    ["Vienna, VA", "United States"], ["Vienna, Austria", "Austria"], ["Paris, Texas", "United States"], ["Melbourne, FL", "United States"], ["Melbourne, Victoria, Australia", "Australia"], ["Perth, WA", "Australia"],
    ["Vancouver, WA", "United States"], ["London, CA", "Canada"], ["Alexandria, VA", "United States"], ["Atlanta, Georgia", "United States"], ["Tbilisi, Georgia", "Georgia"], ["Walldorf, DE", "Germany"], ["Wilmington, DE", "United States"],
    ["Haifa, IL", "Israel"], ["Naperville, IL", "United States"], ["Utrecht, NL", "Netherlands"], ["US-CA-San Francisco", "United States"], ["CAN-ON-Toronto", "Canada"], ["Charlotte, NC 28211", "United States"], ["Armenia, Yerevan", "Armenia"],
    ["Remote (U.S.)", "United States"], ["San Mateo, CA United States", "United States"], ["Albuquerque, New Mexico", "United States"], ["Türkiye, Remote", "Türkiye"], ["Hong Kong SAR", "Hong Kong"],
  ])("%s is in %s", (where, country) => expect(countriesIn(where)).toEqual([country]));
  it.each([["Remote, CA"], ["Remote, IN"], ["Savannah, Georgia"], ["Cambridge"], ["London, New York"], ["San Francisco, CA, London, UK"], ["Ontario, CA"], ["Tampa, FL or Toronto, ON"]])("%s may be in two", (where) => expect(countriesIn(where)).toHaveLength(2));
  it("names countries by their short forms and adjectives, and not by look-alikes", () => {
    expect(countriesNamed("Do you have a German work permit?")).toEqual(["Germany"]);
    expect(countriesNamed("Are you a Canadian citizen or a US person?").sort()).toEqual(["Canada", "United States"]);
    expect(countriesNamed("Do you speak German?")).toEqual([]);
    expect(countriesNamed("Will you need us to sponsor you?")).toEqual([]);
    expect(countriesNamed("Bank of America, New Mexico, Latin America")).toEqual([]);
    expect(countriesNamed("North Korea")).toEqual(["North Korea"]);
  });
});
