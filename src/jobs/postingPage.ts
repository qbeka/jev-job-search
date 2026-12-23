/**
 * A posting on a careers site the tool has no API for, read the way a person would: the page is
 * opened in the tool's browser and says who is hiring, for what, and where. Most careers sites carry
 * that as a JobPosting record for search engines; the rest is taken from the page's title and headings.
 * What the page says is data about the job and nothing else.
 */
import { closeTab, ensureBrowser, newTab, Page } from "../browser/cdp.js";
import { goto } from "../browser/session.js";
import { decidePageState, type PageState } from "../forms/pageState.js";
import type { JevClient } from "../jev/client.js";
import { htmlToText } from "../util/text.js";
import { boardsInPage, findGreenhousePosting } from "../sources/ats/greenhouse.js";
import { atsFromUrl, canonicalUrl, hostIs, jobId, leftPosting, type Job } from "./normalize.js";

export type RawPosting = { url: string; ld: string[]; siteName: string; ogTitle: string; title: string; h1s: string[]; text: string };

/** Lists of jobs that lead elsewhere to apply. The posting's own link is the one that works. */
const JOB_LISTS = ["linkedin.com", "indeed.com", "glassdoor.com", "glassdoor.ca", "ziprecruiter.com", "simplify.jobs", "joinhandshake.com"];

/** Why a link is not opened at all, or null when it may be. Only a public https page is ever opened. */
export function refusedLink(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return "that is not a link";
  }
  const host = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || u.username || u.password || u.port) return "only plain https links to a job posting can be opened";
  if (!host.includes(".") || /^[\d.]+$/.test(host) || host.startsWith("[") || /\.(local|localhost|internal|lan|home|test|arpa)$/.test(host)) return "only links to a public website can be opened";
  if (JOB_LISTS.some((d) => hostIs(host, d))) return "this site only lists the job. Press Apply there and use the company's own link";
  return null;
}

export const READ_POSTING_EXPR = `(() => {
  const meta = (n) => (document.querySelector('meta[property="' + n + '"], meta[name="' + n + '"]')?.getAttribute("content") || "").trim();
  return {
    url: location.href,
    ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent || "").filter((t) => t.includes("JobPosting")).slice(0, 5).map((t) => t.slice(0, 200000)),
    siteName: meta("og:site_name").slice(0, 120), ogTitle: meta("og:title").slice(0, 300), title: document.title.slice(0, 300),
    // Only headings on screen: pages keep a "Submitted" or an old-browser notice hidden in one. A site's logo is often one too.
    h1s: [...document.querySelectorAll("h1")].filter((h) => h.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !h.closest("header, nav, footer, [role=banner], [role=navigation]"))
      .map((h) => (h.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 300)).filter(Boolean).slice(0, 8),
    text: (document.querySelector("main, article")?.innerText || document.body?.innerText ||
      // A robot check drawn in a frame leaves the page itself without a word.
      ([...document.querySelectorAll("iframe[src]")].some((f) => /captcha-delivery\\.com|challenges\\.cloudflare\\.com|hcaptcha\\.com|recaptcha/i.test(f.src)) ? "Verify you are human" : "")).slice(0, 40000),
  };
})()`;

type Ld = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

/** The JobPosting record among a page's JSON-LD, wherever it is nested. */
function postingRecord(blocks: string[]): Ld | null {
  const find = (v: unknown, depth: number): Ld | null => {
    if (depth > 4 || typeof v !== "object" || v === null) return null;
    if (Array.isArray(v)) return v.map((x) => find(x, depth + 1)).find((x) => x) ?? null;
    const o = v as Ld;
    if (list(o["@type"]).includes("JobPosting") && str(o.title)) return o;
    return find(o["@graph"], depth + 1);
  };
  for (const b of blocks) {
    try {
      const hit = find(JSON.parse(b), 0);
      if (hit) return hit;
    } catch {
      /* a broken record: the page's own words are used */
    }
  }
  return null;
}

function places(p: Ld): string[] {
  const out = list(p.jobLocation).map((l) => {
    const a = (typeof l === "object" && l !== null ? (l as Ld).address : null) as Ld | string | null | undefined;
    if (typeof a === "string") return str(a);
    const country = typeof a?.addressCountry === "object" ? str((a.addressCountry as Ld | null)?.name) : str(a?.addressCountry);
    return [str(a?.addressLocality), str(a?.addressRegion), country].filter(Boolean).join(", ");
  });
  if (/telecommute/i.test(str(p.jobLocationType))) out.push("Remote");
  return [...new Set(out.filter(Boolean))].slice(0, 8);
}

/** Boards that give each employer an address of its own: "acme.breezy.hr" is Acme. */
const HOSTED_BOARDS = ["breezy.hr", "applytojob.com", "bamboohr.com", "recruitee.com", "teamtailor.com", "pinpointhq.com", "jobs.personio.com", "jobs.personio.de", "icims.com", "applicantpool.com", "zohorecruit.com", "freshteam.com", "hire.trakstar.com", "applicantpro.com"];

/** Boards that keep every employer on one host, under its name: "apply.workable.com/acme/j/1" is Acme. */
const SHARED_BOARDS = ["apply.workable.com", "jobs.smartrecruiters.com", "jobs.jobvite.com"];

/** "careers.acme.com" and "acme.com/careers" are both Acme. */
export function companyFromHost(url: string): string {
  const host = new URL(url).hostname.toLowerCase();
  const under = SHARED_BOARDS.includes(host) ? new URL(url).pathname.split("/").filter(Boolean)[0] : undefined;
  if (under) return under.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const board = HOSTED_BOARDS.find((b) => host.endsWith(`.${b}`));
  const parts = (board ? host.slice(0, -board.length - 1).replace(/^(careers|jobs)-/, "") : host).split(".").filter((p) => !/^(www\d?|careers?|jobs?|apply|work|join|boards?|hire|recruiting|talent)$/.test(p));
  const name = parts.length > 2 && /^(co|com|org|net|ac|gov)$/.test(parts.at(-2) ?? "") ? parts.at(-3) : parts.length > 1 ? parts.at(-2) : parts[0];
  return (name ?? "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** "Careers at Acme" and "Build your career at Acme" are Acme. */
const siteOwner = (site: string): string => (/\b(?:careers?|jobs?|work|working)\b.*?\bat\s+(\S.*)$/i.exec(site)?.[1] ?? site.replace(/\s*[|–-]?\s*(careers?|jobs?)\s*$/i, "")).trim();

/** The place on the page's own "Location" line, for a page that keeps no record of it. */
function placeLine(text: string): string[] {
  const m = /^[ \t]*(?:job |work |office )?locations?[ \t]*:?[ \t]*(?:\t|\n+|:|[ ]{2,}|(?<=:[ \t]*))[ \t]*([\p{L}][\p{L} .,'()/-]{1,78})[ \t]*$/imu.exec(text)?.[1]?.trim();
  return m && (m.includes(",") || /^(remote|hybrid)$/i.test(m)) ? [m] : [];
}

/** A job from what its page says. Null when the page names no role. The link stays the one that was given. */
export function postingFromPage(raw: RawPosting, asked: string): Job | null {
  const url = canonicalUrl(asked);
  const p = postingRecord(raw.ld);
  const org = p?.hiringOrganization;
  // The board's own name on its page is not who is hiring.
  const site = /^(workable|smartrecruiters|jobvite|greenhouse|lever|ashby)$/i.test(raw.siteName.trim()) ? "" : siteOwner(raw.siteName);
  const company = (str(typeof org === "object" && org !== null ? (org as Ld).name : org) || site || companyFromHost(url)).slice(0, 120);
  // A page's title is often "Role | Company Careers": the part before the site's name is the role.
  // Of several headings, the one the page's title repeats is the job.
  const named = raw.h1s.find((h) => h.length > 5 && [raw.title, raw.ogTitle].some((t) => t.includes(h)));
  const headline = [named ?? "", ...raw.h1s, ...[raw.ogTitle, raw.title].map((t) => t.split(/\s+\|\s+|\s+[-–—]\s+(?=[^-–—]*\b(?:careers?|jobs?)\b)/i)[0]?.trim() ?? "")].find((t) => t.length > 3 && !/^(careers?|jobs?|home|apply( now)?|job (details|description|search))$/i.test(t));
  const title = (str(p?.title) || headline || "").slice(0, 200);
  if (!title || !company) return null;
  const description = p && typeof p.description === "string" && p.description.length > 200 ? htmlToText(p.description) : raw.text.replace(/\n{3,}/g, "\n\n").trim();
  const posted = /^\d{4}-\d{2}-\d{2}/.exec(str(p?.datePosted))?.[0] ?? null;
  return { id: jobId(url), source: "link", company, title, url, ats: atsFromUrl(url), locations: p ? places(p) : placeLine(raw.text), postedAt: posted, terms: [], sponsorship: "unknown", degrees: [], category: null, description, descriptionSource: description ? "html" : "none" };
}

/** What a page that is not a posting is, in words for the person. Null when it can be applied to. */
export function notAPosting(s: Pick<PageState, "state" | "hasApplyButton">): string | null {
  if (s.state === "closed") return "the posting has closed";
  if (s.state === "login_required") return "the site wants a sign-in before it shows the job";
  if (s.state === "captcha") return "the site wants a robot check before it shows the job";
  if (s.state === "error") return "the page did not open";
  if (s.state === "other" && s.hasApplyButton < 0.5) return "that page is not a job posting";
  return null;
}

/** Opens a link in a tab of its own, reads the posting and closes the tab. Throws with the reason it cannot be used. */
export async function readPostingPage(jev: JevClient, asked: string): Promise<Job> {
  const no = refusedLink(asked);
  if (no) throw new Error(no);
  await ensureBrowser();
  const target = await newTab("about:blank");
  const page = await Page.attach(target);
  try {
    await goto(page, canonicalUrl(asked));
    const raw = await page.evaluate<RawPosting>(READ_POSTING_EXPR);
    // A board that has taken a job down sends its link to the front page, which must not be read as the job.
    if (!raw.ld.length && leftPosting(asked, raw.url)) throw new Error("the posting has closed: its link now leads to the list of jobs");
    const why = notAPosting(await decidePageState(jev, raw.text, raw.url));
    if (why) throw new Error(why);
    if (/[?&]gh_jid=\d/.test(asked)) {
      const listed = await findGreenhousePosting(asked, boardsInPage(await page.evaluate<string>("document.documentElement.outerHTML")));
      if (listed) return listed;
    }
    const job = postingFromPage(raw, asked);
    if (!job) throw new Error("that page does not name a job");
    return job;
  } finally {
    page.close();
    await closeTab(target.id).catch(() => undefined);
  }
}
