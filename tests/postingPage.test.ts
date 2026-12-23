import { describe, expect, it } from "vitest";
import { companyFromHost, notAPosting, postingFromPage, refusedLink, type RawPosting } from "../src/jobs/postingPage.js";
import { APPLY_BUTTON } from "../src/browser/formRunner.js";
import { jobId } from "../src/jobs/normalize.js";

const LINK = "https://careers.acme.com/jobs/software-intern-42?utm_source=x";
const page = (over: Partial<RawPosting> = {}): RawPosting => ({ url: LINK, ld: [], siteName: "", ogTitle: "", title: "", h1s: [], text: "We are hiring.", ...over });

describe("a posting read from its page", () => {
  it("uses the record the page keeps for search engines", () => {
    const ld = JSON.stringify({ "@graph": [{ "@type": "Organization" }, { "@type": "JobPosting", title: "Software Intern", hiringOrganization: { name: "Acme Robotics" }, datePosted: "2026-12-01T00:00:00Z", description: `<p>${"Build robots. ".repeat(30)}</p>`, jobLocation: [{ address: { addressLocality: "Toronto", addressRegion: "ON", addressCountry: { name: "CA" } } }], jobLocationType: "TELECOMMUTE" }] });
    const job = postingFromPage(page({ ld: ["{broken", ld] }), LINK);
    expect(job).toMatchObject({ company: "Acme Robotics", title: "Software Intern", postedAt: "2026-12-01", locations: ["Toronto, ON, CA", "Remote"], ats: "other", url: "https://careers.acme.com/jobs/software-intern-42" });
    expect(job?.id).toBe(jobId(LINK));
    expect(job?.description).toContain("Build robots.");
  });
  it("falls back to the heading, the title and the site's name", () => {
    expect(postingFromPage(page({ h1s: ["Careers"], title: "Data Analyst Intern | Acme Careers", siteName: "Acme Careers" }), LINK)).toMatchObject({ company: "Acme", title: "Data Analyst Intern" });
    expect(postingFromPage(page({ h1s: ["Firmware Engineer, Co-op - Winter"] }), LINK)).toMatchObject({ company: "Acme", title: "Firmware Engineer, Co-op - Winter" });
    expect(postingFromPage(page({ h1s: ["Jobs"], title: "Careers" }), LINK)).toBeNull();
  });
  it("takes the job's heading, employer and place, not the site's logo or slogan", () => {
    const text = "Go to search\nInternship, Software Engineer (Summer 2027)\nJob Category\tVehicle Software\nLocation\tPALO ALTO, California\nReq. ID\t293427\n";
    const role = "Internship, Software Engineer (Summer 2027)";
    expect(postingFromPage(page({ h1s: ["Tesla homepageCareersSkip to main content", role], title: role, ogTitle: "Build your Career at Tesla", siteName: "Build your Career at Tesla", text }), LINK)).toMatchObject({ company: "Tesla", title: role, locations: ["PALO ALTO, California"] });
    for (const [t, want] of [["Location: Toronto, ON\n", ["Toronto, ON"]], ["Location\nBerlin, Germany\n", ["Berlin, Germany"]], ["Location\nRemote\n", ["Remote"]], ["Locations matter to us, and so do people\n", []], ["Location\nApply now\n", []]] as const) expect(postingFromPage(page({ h1s: [role], text: t }), LINK)?.locations, t).toEqual(want);
  });
  it("knows an Apply button by its usual words, and not another site's", () => {
    const re = new RegExp(APPLY_BUTTON, "i");
    for (const yes of ["Apply", "Apply To Position", "Apply for this job", "Apply to this role", "Apply here", "Start your application", "I’m interested", " Apply now » "]) expect(re.test(yes), yes).toBe(true);
    for (const no of ["Apply Using LinkedIn", "Apply with Indeed", "Apply filters", "Apply to all jobs", "Applied", "Submit application", "Use My Indeed Resume"]) expect(re.test(no), no).toBe(false);
  });
  it("names the employer from the address", () => {
    expect(companyFromHost("https://www.tesla.com/careers/x")).toBe("Tesla");
    expect(companyFromHost("https://jobs.big-corp.co.uk/1")).toBe("Big Corp");
    expect(companyFromHost("https://nationsbenefits.breezy.hr/p/1")).toBe("Nationsbenefits");
    expect(companyFromHost("https://apply.workable.com/big-corp/j/1A2B")).toBe("Big Corp");
    expect(postingFromPage(page({ h1s: ["Quantum Software Intern"], siteName: "Workable" }), "https://apply.workable.com/acme/j/1A2B/")).toMatchObject({ company: "Acme" });
  });
});

describe("which links are opened", () => {
  it("opens only a public https page", () => {
    for (const bad of ["http://acme.com/job", "https://127.0.0.1/x", "https://localhost/x", "https://acme.com:9333/x", "https://u:p@acme.com/x", "https://[::1]/x", "https://db.internal/x", "file:///etc/passwd", "job"]) expect(refusedLink(bad), bad).not.toBeNull();
    expect(refusedLink(LINK)).toBeNull();
  });
  it("sends a list's link back for the company's own", () => {
    expect(refusedLink("https://www.linkedin.com/jobs/view/1")).toMatch(/company's own link/);
  });
  it("says what a page is when it is not a posting", () => {
    expect(notAPosting({ state: "closed", hasApplyButton: 0 })).toMatch(/closed/);
    expect(notAPosting({ state: "other", hasApplyButton: 0.1 })).toMatch(/not a job posting/);
    expect(notAPosting({ state: "other", hasApplyButton: 0.9 })).toBeNull();
    expect(notAPosting({ state: "application_form", hasApplyButton: 0 })).toBeNull();
  });
});
