import { afterEach, describe, expect, it, vi } from "vitest";
import { DISCOVER } from "../src/config.js";
import { homeCountries, keepBest, oldestFor, titledElsewhere, worthKeeping, type Decided } from "../src/discover.js";
import { workRightsReason } from "../src/jobs/countries.js";
import { isEarlyByText, isSeniorTitle, saysNoYears, yearsAsked } from "../src/jobs/early.js";
import { preFilter } from "../src/jobs/hardFilters.js";
import type { Job } from "../src/jobs/normalize.js";
import type { FitResult } from "../src/jobs/rate.js";
import { promise } from "../src/jobs/shortlist.js";
import { placeMultiplier, type Wants } from "../src/jobs/wants.js";
import { jobsWithPayUrl } from "../src/sources/jobswithpay.js";
import { getText } from "../src/util/http.js";

const now = new Date("2026-12-22T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString().slice(0, 10);
const job = (over: Partial<Job> = {}): Job => ({ id: "j", source: "t", company: "Acme", title: "Software Engineer", url: "https://job-boards.greenhouse.io/acme/jobs/1", ats: "greenhouse", locations: ["Bengaluru, India"], postedAt: daysAgo(3), terms: [], sponsorship: "unknown", degrees: [], category: null, ...over });
const india = { authorizedCountries: ["India"] } as never;

describe("reading how much experience a posting asks for", () => {
  it("takes the fewest years asked of the candidate", () => {
    expect(yearsAsked("0-2 years of experience in backend development")).toBe(0);
    expect(yearsAsked("You have 3+ years of professional experience. 1 year working with Kafka is a plus.")).toBe(1);
    expect(yearsAsked("Minimum 5 yrs hands-on experience")).toBe(5);
    expect(yearsAsked("2 to 4 years building web services")).toBe(2);
  });
  it("does not take the company's age for the candidate's", () => {
    expect(yearsAsked("Our company has 10 years of experience in payments.")).toBeNull();
    expect(yearsAsked("For over 12 years we have been working with banks.")).toBeNull();
    expect(yearsAsked("A 4 year degree")).toBeNull();
    expect(yearsAsked(undefined)).toBeNull();
  });
  it("counts a plain software title as early only when the text says so", () => {
    expect(isEarlyByText("Software Engineer", "0-2 years of experience", 2)).toBe(true);
    expect(isEarlyByText("Software Engineer", "5+ years of experience", 2)).toBe(false);
    expect(isEarlyByText("Software Engineer", "We ship fast.", 2)).toBe(false);
    expect(isEarlyByText("Software Engineer II", "2 years of experience", 2)).toBe(false);
    expect(isEarlyByText("Account Manager", "1 year of experience", 2)).toBe(false);
    expect(isEarlyByText("Security Analyst", "0-1 years of experience", 2)).toBe(true);
    expect(isEarlyByText("Technical Support Engineer", "1 year of experience", 2)).toBe(true);
    expect(isEarlyByText("Manager Site Reliability Engineer", "2 years of experience", 2)).toBe(false);
  });
});

describe("senior titles", () => {
  it("are told from entry-level ones that share a number or a word", () => {
    for (const t of ["Principal Software Engineer 1", "Senior Software Engineer I", "Staff Engineer", "Software Engineer III", "Lead Backend Engineer", "Engineering Manager - I", "SDE-2"]) expect(isSeniorTitle(t), t).toBe(true);
    for (const t of ["Software Engineer I", "SDE-1", "Lead Generation Intern", "Senior Year Software Intern", "Junior Developer", "Software Engineer 2027", "Software Engineer, 2027 Grads", "Technical Staff Intern"]) expect(isSeniorTitle(t), t).toBe(false);
  });
  it("and other work never reach the rating", () => {
    expect(preFilter(job({ title: "Senior Software Engineer I" }), now, () => false)).toBe("a senior role");
    for (const title of ["Intern - Talent Acquisition", "Customer Support Engineer I", "Junior B2B Activation Manager", "Business Development Representative, Entry Level"]) expect(preFilter(job({ title }), now, () => false), title).toMatch(/not a software role/);
    expect(preFilter(job({ title: "Software Engineer I, Customer Support Tools" }), now, () => false)).toBeNull();
  });
});

describe("looking harder where the lists hold little", () => {
  it("is for people who may work in neither the United States nor Canada", () => {
    expect(homeCountries({ authorizedCountries: ["india", "Atlantis"] })).toEqual(["India"]);
    expect(homeCountries({ authorizedCountries: ["India", "USA"] })).toEqual([]);
    expect(homeCountries({ authorizedCountries: ["Canada"] })).toEqual([]);
  });
  it("keeps a plain title there, and nowhere else", () => {
    const j = job({ description: "1+ years of experience" });
    expect(worthKeeping(j, 2026, ["India"])).toBe(true);
    expect(worthKeeping(j, 2026, [])).toBe(false);
    expect(worthKeeping({ ...j, locations: ["Austin, TX"] }, 2026, ["India"])).toBe(false);
    expect(worthKeeping(job({ title: "Software Engineer Intern" }), 2026, [])).toBe(true);
  });
  it("allows an older posting only when the company's own board still shows it, and longest close to home", () => {
    const onBoard = { source: "simplify+greenhouse:acme" };
    expect(oldestFor(job(onBoard), ["India"])).toBe(DISCOVER.home.maxAgeDays);
    expect(oldestFor(job(onBoard), [])).toBe(DISCOVER.ownBoardMaxAgeDays);
    expect(oldestFor(job({ ...onBoard, locations: ["Remote"] }), ["India"])).toBe(DISCOVER.ownBoardMaxAgeDays);
    // A list's link to a board does not say the posting is still up.
    expect(oldestFor(job({ source: "simplify" }), ["India"])).toBe(DISCOVER.maxAgeDays);
    expect(oldestFor(job({ ats: "other" }), ["India"])).toBe(DISCOVER.maxAgeDays);
    expect(oldestFor(job(onBoard), ["India"], 7)).toBe(7);
  });
  it("asks JobsWithPay for one country by its code", () => {
    expect(jobsWithPayUrl(null, "IN")).toMatch(/country=in/);
    expect(jobsWithPayUrl(null)).not.toMatch(/country/);
  });
});

describe("jobs in the wrong place", () => {
  it("are out when only the title says where", () => {
    expect(titledElsewhere({ title: "Associate Engineer (Remote in the US)", locations: ["Remote"], sponsorship: "unknown" }, india)).toMatch(/United States/);
    expect(titledElsewhere({ title: "Engineer (India)", locations: ["Remote"], sponsorship: "unknown" }, india)).toBeNull();
    expect(titledElsewhere({ title: "Join us as an Associate Engineer", locations: ["Remote"], sponsorship: "unknown" }, india)).toBeNull();
  });
  it("a town no country is known for does not count as the person's own country", () => {
    const w: Wants = { levels: [], places: ["Pune"], remote: "open", relocate: false, areas: [] };
    expect(placeMultiplier({ locations: ["Smalltown"] }, "international", w)).toBeLessThan(placeMultiplier({ locations: ["Chennai, India"] }, "international", w));
  });
});

describe("what goes first and how much is kept", () => {
  const wants: Wants = { levels: [], places: ["India"], remote: "open", relocate: true, areas: [] };
  it("rates postings that ask for less experience first", () => {
    const at = (description: string) => promise(job({ description }), wants, now);
    expect(at("0-1 years of experience")).toBeGreaterThan(at("2 years of experience"));
    expect(at("2 years of experience")).toBeGreaterThan(at("4 years of experience"));
  });
  const d = (id: string, company: string, score: number): Decided => ({ job: job({ id, company }), fit: { score, decision: "apply", skipReason: null, reasons: [], components: {}, locationTier: "remote", answers: {} } as FitResult, reason: null });
  it("adds the best new matches, a few from one employer, and leaves the rest for later", () => {
    const all = [d("a1", "Acme", 0.5), d("a2", "Acme, Inc.", 0.6), d("a3", "ACME", 0.4), d("b", "Bolt", 0.3), d("c", "Cord", 0.2)];
    expect(keepBest(all, new Set(), 3, 2)).toBe(2);
    expect(all.filter((x) => x.fit!.decision === "apply").map((x) => x.job.id)).toEqual(["a1", "a2", "b"]);
    expect(all[2]!.reason).toBe(DISCOVER.laterReason);
  });
  it("never takes away a match already in the queue", () => {
    const all = [d("old", "Acme", 0.31), d("new", "Acme", 0.9)];
    expect(keepBest(all, new Set(["old"]), 5, 1)).toBe(1);
    expect(all[0]!.fit!.decision).toBe("apply");
    expect(all[1]!.fit!.decision).toBe("below_threshold");
  });
});

describe("a request that never settles", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("ends at the timeout even when aborting it does nothing", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    await expect(getText("https://stalled.test/", { timeoutMs: 20 })).rejects.toThrow(/timed out/);
  });
});

describe("a posting that names no years", () => {
  const text = "You will build features with the team, write tests and ship them. ".repeat(12);
  it("is read when the title is plain and nothing asks for a veteran", () => {
    expect(saysNoYears("Software Engineer", text)).toBe(true);
    expect(saysNoYears("Software Engineer", `${text} Our company has served customers for 25 years.`)).toBe(true);
  });
  it("is left out when it asks for one, names years, or says next to nothing", () => {
    for (const more of ["Proven experience shipping software.", "Several years in a similar role.", "You bring 5+ yrs of Java.", "Minimum of 4 years as a developer.", "You will mentor junior engineers."]) expect(saysNoYears("Software Engineer", `${text} ${more}`)).toBe(false);
    expect(saysNoYears("Software Engineer", "We ship fast.")).toBe(false);
    expect(saysNoYears("Senior Software Engineer", text)).toBe(false);
    expect(saysNoYears("Growth Marketer", text)).toBe(false);
  });
  it("counts close to home only", () => {
    const j = job({ title: "Software Engineer", description: text, locations: ["Pune, India"] });
    expect(worthKeeping(j, 2026, ["India"])).toBe(true);
    expect(worthKeeping(j, 2026, [])).toBe(false);
    expect(worthKeeping({ ...j, locations: ["Austin, TX"] }, 2026, ["India"])).toBe(false);
  });
});

describe("Indiana is not India", () => {
  const india = { authorizedCountries: ["India"] };
  it("reads IN beside other places in the United States as Indiana", () => {
    expect(workRightsReason({ locations: ["Jasper, IN", "Owensboro, KY"] }, india)).toMatch(/United States/);
    expect(workRightsReason({ locations: ["Jasper, IN", "Evansville, IN"] }, india)).toMatch(/United States/);
  });
  it("keeps a posting that is in India too", () => {
    expect(workRightsReason({ locations: ["Pune, IN", "Austin, TX"] }, india)).toBeNull();
    expect(workRightsReason({ locations: ["Remote, India", "Austin, TX"] }, india)).toBeNull();
    expect(workRightsReason({ locations: ["Bengaluru, IN"] }, india)).toBeNull();
  });
});
