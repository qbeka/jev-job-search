import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { isWalled, rememberWalledHost } from "../src/jobs/walled.js";
import { loadKnowledge, signInHosts } from "../src/knowledge/sites.js";

const dir = mkdtempSync(path.join(tmpdir(), "awj-walled-"));
const notes = path.join(dir, "knowledge.json");
const known = () => signInHosts(loadKnowledge(path.join(dir, "shipped.json"), notes));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("walled careers sites", () => {
  it("knows the configured ones and nothing else by default", () => {
    expect(isWalled("https://acme.eightfold.ai/careers/job/1", [])).toBe(true);
    expect(isWalled("https://careers.example.com/jobs/1", [])).toBe(false);
    expect(isWalled("not a url", [])).toBe(false);
  });
  it("knows Y Combinator and UKG ask for an account before the form", () => {
    expect(isWalled("https://www.ycombinator.com/companies/acme/jobs/abc-software-engineer-intern", [])).toBe(true);
    expect(isWalled("https://www.workatastartup.com/jobs/123", [])).toBe(true);
    expect(isWalled("https://recruiting.ultipro.com/ACM1000/JobBoard/x/OpportunityDetail?opportunityId=1", [])).toBe(true);
    expect(isWalled("https://jobs.ashbyhq.com/acme/1", [])).toBe(false);
  });
  it("remembers a site an apply run found behind a sign-in, once", () => {
    expect(known()).toEqual([]);
    rememberWalledHost("https://careers.example.com/jobs/1?x=1", notes);
    rememberWalledHost("https://careers.example.com/jobs/2", notes);
    expect(known()).toEqual(["careers.example.com"]);
    expect(isWalled("https://careers.example.com/jobs/3", known())).toBe(true);
  });
  it("never blames a shared job board for one company's page", () => {
    rememberWalledHost("https://job-boards.greenhouse.io/acme/jobs/1", notes);
    rememberWalledHost("https://jobs.ashbyhq.com/acme/134c282c-2837-44a8-9f7c-74ca39486490", notes);
    expect(known()).toEqual(["careers.example.com"]);
  });
  it("skips jobs on sites whose forms cannot be filled yet, with that reason", async () => {
    const { preFilter } = await import("../src/jobs/hardFilters.js");
    const job = (url: string) => ({ id: "w", source: "t", company: "Acme", title: "Software Engineer Intern", url, ats: "other", locations: ["Remote"], postedAt: null, terms: [], sponsorship: "unknown", degrees: [], category: null }) as never;
    expect(preFilter(job("https://apply.workable.com/acme/j/ABC123/apply"), new Date(), () => false)).toBe("workable.com (its form cannot be filled yet)");
    expect(preFilter(job("https://jobs.ashbyhq.com/acme/1"), new Date(), () => false)).toBeNull();
  });
});
