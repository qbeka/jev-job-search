/** A pasted link: which posting it is, whatever shape the link came in, and where its form is. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPosting, realLink } from "../src/jobs/addJob.js";
import { applyUrlFor, leftPosting } from "../src/jobs/normalize.js";
import { boardNames, boardsInPage, findGreenhousePosting } from "../src/sources/ats/greenhouse.js";
import { leverEu, leverJobId, leverSlug } from "../src/sources/ats/lever.js";
import { gateBefore, isWall } from "../src/forms/pageState.js";

const http = vi.hoisted(() => ({ asked: [] as string[], answers: {} as Record<string, unknown> }));
vi.mock("../src/util/http.js", async (real) => ({
  ...(await real<typeof import("../src/util/http.js")>()),
  getJson: async (url: string) => {
    http.asked.push(url);
    if (!(url in http.answers)) throw new Error("404");
    return http.answers[url];
  },
}));
afterEach(() => {
  http.asked = [];
  http.answers = {};
});

const api = (slug: string, id: string) => `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs/${id}`;

describe("a Greenhouse job linked on the company's own site", () => {
  it("tries the names the site's address suggests", () => {
    expect(boardNames("https://careers.acme.com/x?gh_jid=1")[0]).toBe("acme");
    expect(boardNames("https://www.withacme.com/x")).toContain("acme");
    expect(boardNames("https://acmecareers.com/x")).toContain("acme");
    expect(boardNames("https://acme.ai/x")).toContain("acmeai");
    expect(boardNames("https://www.big-corp.co.uk/x").slice(0, 2)).toEqual(["big-corp", "bigcorp"]);
    expect(boardNames("https://www.optiver.com/x")[0]).toBe("optiverus");
    expect(boardNames("https://notoptiver.com/x")).not.toContain("optiverus");
  });
  it("believes a board only when it lists that very number, and keeps the link", async () => {
    const link = "https://www.withacme.com/careers/role?gh_jid=123456&utm_source=x";
    http.answers[api("withacme", "123456")] = { id: 999, title: "Someone else's job", absolute_url: "https://other.example" };
    http.answers[api("acme", "123456")] = { id: 123456, title: " Data Intern ", absolute_url: "https://www.withacme.com/other", company_name: "Acme", location: { name: "Toronto, ON" } };
    const job = await findGreenhousePosting(link);
    expect(job).toMatchObject({ source: "greenhouse:acme", company: "Acme", title: "Data Intern", locations: ["Toronto, ON"], ats: "greenhouse", url: "https://www.withacme.com/careers/role?gh_jid=123456" });
    expect(await findGreenhousePosting("https://nobody.example/x?gh_jid=5")).toBeNull();
    http.asked = [];
    expect(await findGreenhousePosting("https://acme.com/careers/role")).toBeNull();
    expect(http.asked).toEqual([]);
  });
  it("asks for the posting by its number when the board's list cannot be read or leaves it out", async () => {
    http.answers[api("scm", "721888")] = { id: 721888, title: "Developer Internship", absolute_url: "https://job-boards.greenhouse.io/scm/jobs/721888", company_name: "Acme Capital", first_published: null, updated_at: "2026-12-04T12:20:44-05:00" };
    expect(await fetchPosting("https://job-boards.greenhouse.io/scm/jobs/721888")).toMatchObject({ company: "Acme Capital", source: "greenhouse:scm", postedAt: "2026-12-04" });
  });
  it("finds the board a careers page names in its code", () => {
    const html = `<script src="https://boards.greenhouse.io/embed/job_board/js?for=acmeco"></script><iframe src="https://job-boards.greenhouse.io/embed/job_app?validityToken=x&amp;for=acmeco&amp;token=1"></iframe><a href="https://boards-api.greenhouse.io/v1/boards/acme-eu/jobs">`;
    expect(boardsInPage(html)).toEqual(["acmeco", "acme-eu"]);
    expect(boardsInPage("<p>greenhouse.io</p>")).toEqual([]);
  });
});

describe("other link shapes", () => {
  it("reads a European Lever link like any other", () => {
    const id = "69396299-e587-4063-aef6-0ce2fd66e9ee";
    const eu = `https://jobs.eu.lever.co/acme/${id}`;
    expect([leverSlug(eu), leverJobId(eu), leverEu(eu)]).toEqual(["acme", id, true]);
    expect(leverEu(`https://jobs.lever.co/acme/${id}`)).toBe(false);
    expect(applyUrlFor({ ats: "lever", url: eu })).toBe(`${eu}/apply`);
  });
  it("takes the address behind a short link, and says when there is none", async () => {
    expect(await realLink("https://grnh.se/abc", async () => "https://job-boards.greenhouse.io/acme/jobs/1")).toBe("https://job-boards.greenhouse.io/acme/jobs/1");
    expect(await realLink("https://acme.com/jobs/1", async () => { throw new Error("not asked"); })).toBe("https://acme.com/jobs/1");
    await expect(realLink("https://grnh.se/abc", async () => null)).rejects.toThrow(/short link/);
  });
  it("goes to the form's own page on boards that keep one", () => {
    const form = (url: string) => applyUrlFor({ ats: "other", url });
    expect(form("https://acme.teamtailor.com/jobs/123-intern?promotion=1")).toBe("https://acme.teamtailor.com/jobs/123-intern/applications/new");
    expect(form("https://acme.teamtailor.com/jobs/123-intern/applications/new")).toBe("https://acme.teamtailor.com/jobs/123-intern/applications/new");
    expect(form("https://acme.recruitee.com/o/intern")).toBe("https://acme.recruitee.com/o/intern/c/new");
    expect(form("https://acme.breezy.hr/p/a1b2-intern/apply")).toBe("https://acme.breezy.hr/p/a1b2-intern/apply");
    expect(form("https://acme.breezy.hr/")).toBe("https://acme.breezy.hr/");
  });
  it("knows a link that was sent to the list of jobs, because the job is gone", () => {
    expect(leftPosting("https://acme.breezy.hr/p/a1-intern", "https://acme.breezy.hr/")).toBe(true);
    expect(leftPosting("https://acme.teamtailor.com/jobs/1-intern", "https://acme.teamtailor.com/jobs")).toBe(true);
    for (const landed of ["https://acme.breezy.hr/p/a1-intern/apply", "https://acme.breezy.hr/?job=a1", "https://apply.example/"]) expect(leftPosting("https://acme.breezy.hr/p/a1-intern", landed), landed).toBe(false);
    expect(leftPosting("https://acme.com/intern", "https://acme.com/")).toBe(false);
  });
});

describe("a site's guard", () => {
  it("is told from a posting that mentions the same words", () => {
    expect(isWall("Sorry, you have been blocked. You are unable to access acme.com. Cloudflare Ray ID: 1")).toBe(true);
    expect(isWall("Verify you are human")).toBe(true);
    expect(isWall("Software Intern. Build things. Apply now")).toBe(false);
    expect(isWall(`We build tools that verify you are human. ${"More about the job. ".repeat(100)}`)).toBe(false);
  });
  it("is said as it is, and so is a data notice, since trying again later changes nothing", () => {
    expect(gateBefore("captcha", "Verify you are human")).toMatch(/robot check/);
    expect(gateBefore("other", "Acme Careers Data Consent Location of Residence: Select your location of residence")).toMatch(/data notice/);
    expect(gateBefore("job_description", "Software Intern. Location: Toronto")).toBeNull();
  });
});
