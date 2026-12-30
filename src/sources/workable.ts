/**
 * Workable's public job listing (jobs.workable.com), by country. Employers on Workable have no shared board to poll, so
 * the listing is searched for software work in each country of DISCOVER.workable. Read one page at a time with a pause
 * between them: it answers 429 to more. Its robots.txt allows it, and it needs no key.
 * Fields observed: id, title, url, locations, created, state, description, requirementsSection, company.title.
 */
import { z } from "zod";
import { DISCOVER } from "../config.js";
import { getJson } from "../util/http.js";
import { canonicalUrl, jobId, type Job } from "../jobs/normalize.js";

const Posting = z.object({
  title: z.string(),
  url: z.string().url(),
  state: z.string().optional(),
  created: z.string().optional(),
  locations: z.array(z.string()).optional(),
  description: z.string().optional(),
  requirementsSection: z.string().optional(),
  company: z.object({ title: z.string() }),
});
const Page = z.object({ jobs: z.array(z.unknown()), nextPageToken: z.string().nullable().optional() });

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'" };
const plain = (html: string): string =>
  html.replace(/<(?:br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, n: string) => NAMED[n]!).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();

export function parseWorkable(raw: unknown, country: string): { jobs: Job[]; next: string | null } {
  const page = Page.parse(raw);
  const jobs: Job[] = [];
  for (const item of page.jobs) {
    const p = Posting.safeParse(item);
    if (!p.success || (p.data.state && p.data.state !== "published")) continue;
    const j = p.data, url = canonicalUrl(j.url), description = plain([j.description, j.requirementsSection].filter(Boolean).join("\n"));
    jobs.push({
      id: jobId(url), source: `workable:${country}`, company: j.company.title.trim(), title: j.title.trim(), url, ats: "other",
      locations: (j.locations ?? []).map((s) => s.trim()).filter(Boolean),
      postedAt: j.created && /^\d{4}-\d{2}-\d{2}/.test(j.created) ? j.created.slice(0, 10) : null,
      terms: [], sponsorship: "unknown", degrees: [], category: null, description, descriptionSource: description ? "api" : "none",
    });
  }
  return { jobs, next: page.nextPageToken ?? null };
}

export function workableUrl(query: string, country: string, token: string | null): string {
  const u = new URL(DISCOVER.workable.listing);
  u.searchParams.set("query", query);
  u.searchParams.set("location", country);
  if (token) u.searchParams.set("pageToken", token);
  return u.toString();
}

let turn: Promise<unknown> = Promise.resolve();
/** One request at a time for the whole process, each a pause after the last. */
function paced<T>(fn: () => Promise<T>): Promise<T> {
  const mine = turn.then(fn);
  turn = mine.catch(() => undefined).then(() => new Promise((r) => setTimeout(r, DISCOVER.workable.pauseMs)));
  return mine;
}

/** A country's software postings. When the site has had enough, what was read so far counts. */
export async function fetchWorkable(country: string): Promise<Job[]> {
  const byId = new Map<string, Job>();
  for (const query of DISCOVER.workable.queries) {
    let token: string | null = null;
    for (let i = 0; i < DISCOVER.workable.pages; i++) {
      const url = workableUrl(query, country, token);
      const page = await paced(() => getJson(url, { cacheMs: 3 * 60 * 60_000 })).then((raw) => parseWorkable(raw, country), () => null);
      if (!page) return [...byId.values()];
      for (const j of page.jobs) byId.set(j.id, j);
      token = page.next;
      if (!token) break;
    }
  }
  return [...byId.values()];
}
