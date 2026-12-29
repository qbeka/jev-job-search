import { describe, expect, it } from "vitest";
import { BELOW_BAR, promoteClosest, reasonGroup, topReasons, type Decided } from "../src/discover.js";
import { DISCOVER } from "../src/config.js";
import type { FitResult } from "../src/jobs/rate.js";
import type { Job } from "../src/jobs/normalize.js";

const job = (id: string, company = `Company ${id}`): Job => ({ id, source: "t", company, title: "Junior Developer", url: `https://job-boards.greenhouse.io/acme/jobs/${id}`, ats: "greenhouse", locations: ["Remote"], postedAt: null, terms: [], sponsorship: "unknown", degrees: [], category: null });
const fit = (score: number, decision: FitResult["decision"], skipReason: string | null = null): FitResult => ({ score, decision, skipReason, reasons: ["stack partial"], components: {}, locationTier: "remote", answers: {} });
const d = (id: string, f: FitResult | null, reason: string | null = null): Decided => ({ job: job(id), fit: f, reason });

describe("promoteClosest", () => {
  it("queues the closest below-the-bar jobs, marked, when nothing cleared the bar", () => {
    const decided = [d("a", fit(0.27, "below_threshold")), d("b", fit(0.2, "below_threshold")), d("c", fit(0.1, "below_threshold")), d("x", fit(0.5, "skip", "not a software role")), d("p", null, "posted 40 days ago")];
    expect(promoteClosest(decided, new Set())).toBe(2);
    expect(decided[0]!.fit!.decision).toBe("apply");
    expect(decided[0]!.fit!.reasons[0]).toBe(BELOW_BAR);
    expect(decided[2]!.fit!.decision).toBe("below_threshold"); // under fallbackMinScore
    expect(decided[3]!.fit!.decision).toBe("skip"); // a hard skip is never promoted
  });
  it("tops a short list up, and leaves a long one alone", () => {
    const short = [d("a", fit(0.4, "apply")), d("b", fit(0.25, "below_threshold"))];
    expect(promoteClosest(short, new Set())).toBe(1);
    const long = [...Array.from({ length: DISCOVER.enough }, (_, i) => d(`a${i}`, fit(0.4, "apply"))), d("b", fit(0.25, "below_threshold"))];
    expect(promoteClosest(long, new Set())).toBe(0);
    expect(long.at(-1)!.fit!.decision).toBe("below_threshold");
    // Jobs already waiting count too.
    expect(promoteClosest([d("b", fit(0.25, "below_threshold"))], new Set(Array.from({ length: DISCOVER.enough }, (_, i) => `w${i}`)))).toBe(0);
  });
  it("takes matches left for later first, and does not call them below the bar", () => {
    const later = d("l", fit(0.45, "below_threshold"), DISCOVER.laterReason);
    promoteClosest([d("b", fit(0.2, "below_threshold")), later], new Set());
    expect(later.fit!.decision).toBe("apply");
    expect(later.fit!.reasons).not.toContain(BELOW_BAR);
    expect(later.reason).toBeNull();
  });
  it("queues at most what is missing, and only a few from one employer", () => {
    const many = Array.from({ length: DISCOVER.enough + 5 }, (_, i) => d(String(i), fit(0.2 + i / 1000, "below_threshold")));
    expect(promoteClosest(many, new Set())).toBe(DISCOVER.enough);
    const one = Array.from({ length: DISCOVER.enough }, (_, i) => ({ ...d(String(i), fit(0.2, "below_threshold")), job: job(String(i), "Acme") }));
    expect(promoteClosest(one, new Set())).toBe(DISCOVER.enoughPerCompany);
  });
});

describe("topReasons", () => {
  it("groups reasons of a kind and counts the most common first", () => {
    expect(reasonGroup("posted 16 days ago")).toBe("posted too long ago");
    expect(reasonGroup("workday (needs an account per company)")).toBe("needs an account on the employer's site");
    const decided = [d("1", null, "posted 16 days ago"), d("2", null, "posted 40 days ago"), d("3", fit(0.1, "skip", "not a software role")), d("4", fit(0.1, "below_threshold")), d("5", fit(0.5, "apply"))];
    expect(topReasons(decided)).toEqual([{ reason: "posted too long ago", count: 2 }, { reason: "not a software role", count: 1 }, { reason: "a weak fit for your profile", count: 1 }]);
  });
});
