import { describe, expect, it } from "vitest";
import { promise, shortlist } from "../src/jobs/shortlist.js";
import type { Job } from "../src/jobs/normalize.js";
import type { Wants } from "../src/jobs/wants.js";

const now = new Date("2026-11-30T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString().slice(0, 10);
const job = (id: string, locations: string[], postedAt: string | null, title = "Software Engineer Intern"): Job =>
  ({ id, source: "t", company: "Acme", title, url: `https://x/${id}`, ats: "ashby", locations, postedAt, terms: [], sponsorship: "unknown", degrees: [], category: null }) as Job;
const wants: Wants = { levels: ["internship"], places: ["Toronto"], remote: "open", relocate: false, areas: ["Backend"] };

describe("which postings a search rates first", () => {
  it("prefers the person's places, then fresher postings, then their areas", () => {
    expect(promise(job("a", ["Toronto, ON"], daysAgo(1)), wants, now)).toBeGreaterThan(promise(job("b", ["Austin, TX"], daysAgo(1)), wants, now));
    expect(promise(job("c", ["Toronto, ON"], daysAgo(1)), wants, now)).toBeGreaterThan(promise(job("d", ["Toronto, ON"], daysAgo(12)), wants, now));
    expect(promise(job("e", ["Toronto, ON"], daysAgo(1), "Backend Engineer Intern"), wants, now)).toBeGreaterThan(promise(job("f", ["Toronto, ON"], daysAgo(1)), wants, now));
  });

  it("rates at most the cap, best first, and leaves the rest for later", () => {
    const jobs = [job("far", ["Austin, TX"], daysAgo(1)), job("near-old", ["Toronto, ON"], daysAgo(13)), job("near-new", ["Toronto, ON"], daysAgo(0))];
    const { now: picked, later } = shortlist(jobs, wants, 2, now);
    expect(picked.map((j) => j.id)).toEqual(["near-new", "near-old"]);
    expect(later.map((j) => j.id)).toEqual(["far"]);
  });

  it("does not count postings rated before against the cap", () => {
    const jobs = [job("seen", ["Austin, TX"], daysAgo(3)), job("a", ["Toronto, ON"], daysAgo(0)), job("b", ["Toronto, ON"], daysAgo(1))];
    const { now: picked, later } = shortlist(jobs, wants, 1, now, (j) => j.id === "seen");
    expect(picked.map((j) => j.id).sort()).toEqual(["a", "seen"]);
    expect(later.map((j) => j.id)).toEqual(["b"]);
  });

  it("knows the usual spellings of an area", () => {
    const ml: Wants = { ...wants, areas: ["Machine learning"] };
    const back: Wants = { ...wants, areas: ["Back end"] };
    expect(promise(job("m", ["Toronto, ON"], daysAgo(1), "ML Engineer Intern"), ml, now)).toBeGreaterThan(promise(job("n", ["Toronto, ON"], daysAgo(1), "Frontend Engineer Intern"), ml, now));
    expect(promise(job("b", ["Toronto, ON"], daysAgo(1), "Software Engineer Intern, Backend"), back, now)).toBeGreaterThan(promise(job("f", ["Toronto, ON"], daysAgo(1), "Software Engineer Intern, iOS"), back, now));
  });

  it("takes everything with no cap or under it", () => {
    const jobs = [job("a", ["Toronto, ON"], null), job("b", ["Austin, TX"], null)];
    expect(shortlist(jobs, wants, 0, now).now).toHaveLength(2);
    expect(shortlist(jobs, wants, 5, now).later).toHaveLength(0);
  });
});
