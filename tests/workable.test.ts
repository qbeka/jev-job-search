import { describe, expect, it } from "vitest";
import { oldestFor } from "../src/discover.js";
import { DISCOVER } from "../src/config.js";
import { workableListings } from "../src/sources/companies.js";
import { parseWorkable, workableUrl } from "../src/sources/workable.js";

const posting = (over: object = {}) => ({
  id: "1", title: " Junior Software Developer ", state: "published", url: "https://jobs.workable.com/view/abc123/junior-software-developer-in-pune-at-acme?utm_source=x",
  created: "2026-12-21T09:06:01.919Z", locations: ["Pune, Maharashtra, India"], description: "<p>Build <strong>web apps</strong> &amp; APIs.</p>",
  requirementsSection: "<ul><li>Java</li><li>SQL</li></ul>", company: { title: "Acme" }, ...over,
});

describe("Workable's listing", () => {
  it("reads a posting, its words without the markup, and the next page", () => {
    const { jobs, next } = parseWorkable({ jobs: [posting()], nextPageToken: "t" }, "India");
    expect(next).toBe("t");
    expect(jobs[0]).toMatchObject({ company: "Acme", title: "Junior Software Developer", source: "workable:India", ats: "other", postedAt: "2026-12-21", locations: ["Pune, Maharashtra, India"], descriptionSource: "api" });
    expect(jobs[0]!.description).toBe("Build web apps & APIs.\nJava\nSQL");
    expect(jobs[0]!.url).not.toContain("utm_source");
  });
  it("leaves out what is closed or cannot be read", () => {
    expect(parseWorkable({ jobs: [posting({ state: "closed" }), { id: "x" }] }, "India")).toEqual({ jobs: [], next: null });
  });
  it("asks by country and by page", () => {
    expect(workableUrl("data engineer", "India", "tok")).toBe("https://jobs.workable.com/api/v1/jobs?query=data+engineer&location=India&pageToken=tok");
  });
  it("is read only for the countries it covers, and what it lists is open", () => {
    expect(workableListings(["India", "Romania"]).map((b) => b.slug)).toEqual(["India"]);
    expect(workableListings([])).toEqual([]);
    const job = parseWorkable({ jobs: [posting()] }, "India").jobs[0]!;
    expect(oldestFor(job, ["India"])).toBe(DISCOVER.home.maxAgeDays);
  });
});
