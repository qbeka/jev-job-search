/** Greenhouse public job board API. No auth. */
import { z } from "zod";
import { DISCOVER } from "../../config.js";
import { getJson } from "../../util/http.js";
import { htmlToText } from "../../util/text.js";
import { canonicalUrl, hostIs, jobId, type Job } from "../../jobs/normalize.js";

const GhJob = z.object({
  id: z.number(),
  title: z.string(),
  absolute_url: z.string(),
  location: z.object({ name: z.string() }).optional(),
  offices: z.array(z.object({ name: z.string().nullable(), location: z.string().nullable() })).optional(),
  // Null on some older postings, which are as open as the rest.
  first_published: z.string().nullish(),
  updated_at: z.string().optional(),
  content: z.string().optional(),
  company_name: z.string().optional(),
});
const GhBoard = z.object({ jobs: z.array(z.unknown()) });

export function greenhouseSlug(url: string): string | null {
  const m = /greenhouse\.io\/(?:embed\/job_board\?for=)?([a-z0-9_-]+)/i.exec(url);
  if (m && m[1] !== "embed" && m[1] !== "v1") return m[1] as string;
  const forParam = /[?&]for=([a-z0-9_-]+)/i.exec(url);
  return forParam ? (forParam[1] as string) : null;
}

export function greenhouseJobId(url: string): string | null {
  const m = /\/jobs\/(\d+)/.exec(url) ?? /[?&]gh_jid=(\d+)/.exec(url);
  return m ? (m[1] as string) : null;
}

export async function fetchGreenhouseBoard(slug: string, companyFallback: string): Promise<Job[]> {
  const raw = await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`, {
    cacheMs: 20 * 60_000,
  });
  const board = GhBoard.parse(raw);
  const out: Job[] = [];
  for (const item of board.jobs) {
    const p = GhJob.safeParse(item);
    if (p.success) out.push(toJob(p.data, slug, companyFallback));
  }
  return out;
}

function toJob(j: z.infer<typeof GhJob>, slug: string, companyFallback: string): Job {
  const url = canonicalUrl(j.absolute_url);
  const locations = [
    ...(j.location?.name ? [j.location.name] : []),
    ...(j.offices ?? []).map((o) => o.location ?? o.name ?? "").filter(Boolean),
  ];
  return {
    id: jobId(url),
    source: `greenhouse:${slug}`,
    company: j.company_name ?? companyFallback,
    title: j.title.trim(),
    url,
    ats: "greenhouse",
    locations: [...new Set(locations)],
    postedAt: (j.first_published ?? j.updated_at ?? "").slice(0, 10) || null,
    terms: [],
    sponsorship: "unknown",
    degrees: [],
    category: null,
    description: j.content ? htmlToText(j.content) : "",
    descriptionSource: j.content ? "api" : "none",
  };
}

/** One posting by its number. A board also answers for a job it keeps off its public list. Null when it has no such job. */
export async function fetchGreenhousePosting(slug: string, id: string): Promise<Job | null> {
  const raw = await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs/${id}`, { cacheMs: 20 * 60_000 }).catch(() => null);
  const p = GhJob.safeParse(raw);
  return p.success && String(p.data.id) === id ? toJob(p.data, slug, slug) : null;
}

/** The names a company's board may have, from the address of its careers site: "www.join-acme.com" suggests "joinacme" and "acme". */
export function boardNames(url: string): string[] {
  const u = new URL(url);
  const host = u.hostname.toLowerCase();
  const known = Object.entries(DISCOVER.greenhouseBoardOf).find(([h]) => hostIs(host, h))?.[1];
  const parts = host.split(".").filter((p) => !/^(www\d?|careers?|jobs?|apply|app|corporate|about)$/.test(p));
  const site = (parts.length > 2 && /^(co|com|org|net|ac)$/.test(parts.at(-2) ?? "") ? parts.at(-3) : parts.at(-2)) ?? parts[0] ?? "";
  const name = site.replace(/-/g, "");
  const names = [
    known ?? "",
    site,
    name,
    name.replace(/(careers|jobs)$/, ""),
    name.replace(/^(weare|join|with|get|try)/, ""),
    name.replace(/(incorporated|inc|llc|hq|corp|group|labs)$/, ""),
    `${name}${parts.at(-1) ?? ""}`,
  ];
  return [...new Set(names.filter((n) => n.length > 1))];
}

/**
 * The posting behind a link with Greenhouse's number in it on a company's own site ("acme.com/careers?gh_jid=123").
 * Each suggested board is asked for that very number, so a wrong guess finds nothing. The job keeps the link it came
 * by and carries its board in its source, which is what opens the board's own form for it.
 */
export async function findGreenhousePosting(url: string, names: string[] = boardNames(url)): Promise<Job | null> {
  const id = /[?&]gh_jid=(\d+)/.exec(url)?.[1];
  if (!id) return null;
  for (const slug of names) {
    const job = await fetchGreenhousePosting(slug, id);
    const link = canonicalUrl(url);
    if (job) return { ...job, url: link, id: jobId(link) };
  }
  return null;
}

/** The boards a careers page names in its own code, for a site whose address suggests none. */
export function boardsInPage(html: string): string[] {
  const found = [...html.matchAll(/greenhouse\.io\/(?:embed\/(?:job_app|job_board(?:\/js)?)\?(?:[^"'\s]*?&(?:amp;)?)?for=|v1\/boards\/)([a-z0-9_-]+)/gi)].map((m) => m[1] as string);
  return [...new Set(found)].slice(0, 3);
}

export async function fetchGreenhouseJob(slug: string, id: string): Promise<string | null> {
  try {
    const raw = await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs/${id}`, {
      cacheMs: 6 * 60 * 60_000,
    });
    const j = GhJob.safeParse(raw);
    return j.success && j.data.content ? htmlToText(j.data.content) : null;
  } catch {
    return null;
  }
}
