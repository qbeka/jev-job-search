import { z } from "zod";
import { DISCOVER } from "../config.js";
import { getJson } from "../util/http.js";
import { atsFromUrl, canonicalUrl, jobId, type Job } from "../jobs/normalize.js";

const Listing = z.object({
  company: z.string().trim().min(1),
  role: z.string().trim().min(1),
  applyUrl: z.string().url(),
  locations: z.array(z.string()).optional(),
  location: z.string().optional(),
  posted: z.string().nullish(),
});

export function parseLanded(raw: unknown): Job[] {
  const jobs: Job[] = [];
  for (const row of z.array(z.unknown()).parse(raw)) {
    const parsed = Listing.safeParse(row);
    if (!parsed.success) continue;
    const item = parsed.data;
    const link = new URL(item.applyUrl);
    if (link.origin !== DISCOVER.landedOrigin || !link.pathname.startsWith("/jobs/") ||
        link.username || link.password || link.pathname === "/jobs/") continue;
    const url = canonicalUrl(item.applyUrl);
    jobs.push({
      id: jobId(url),
      source: "landed",
      company: item.company,
      title: item.role,
      url,
      ats: atsFromUrl(url),
      locations: item.locations?.length ? item.locations : item.location ? [item.location] : [],
      postedAt: item.posted && /^\d{4}-\d{2}-\d{2}T/.test(item.posted) ? item.posted.slice(0, 10) : null,
      terms: [],
      sponsorship: "unknown",
      degrees: [],
      category: null,
    });
  }
  return jobs;
}

export async function fetchLanded(log: (message: string) => void = () => {}): Promise<Job[]> {
  const jobs = new Map<string, Job>();
  for (const url of DISCOVER.sources.landed) {
    try {
      const raw = await getJson(url, { cacheMs: DISCOVER.landedCacheMs });
      for (const job of parseLanded(raw)) jobs.set(job.id, job);
    } catch (error) {
      log(`[sources] landed ${url} failed: ${String(error)}`);
    }
  }
  return [...jobs.values()];
}
