/**
 * Which postings a search sends to JEV first. Every rating is a model call, so when there are more than the cap, the
 * most promising go now and the rest wait for a later search. Promise is worked out from what the posting already
 * says, with no model call: the place (as the person ranked places), how fresh it is, and the areas they named.
 */
import { AREA_WORDS, DISCOVER } from "../config.js";
import { ageDays, type Job } from "./normalize.js";
import { locationTier } from "./hardFilters.js";
import { placeMultiplier, type Wants } from "./wants.js";
import { yearsAsked } from "./early.js";

/** The words a title might use for an area the person picked: its known spellings, else its own words. */
function areaWords(area: string): string[] {
  const key = area.toLowerCase().replace(/[^a-z]/g, "");
  const known = AREA_WORDS[key] ?? [];
  const own = area.toLowerCase().split(/[^a-z0-9+#]+/).filter((w) => w.length > 2);
  return [...new Set([...known, ...own, key])].map((x) => x.replace(/[^a-z0-9+#]+/g, " ").trim()).filter(Boolean);
}

/** Between 0 and 1: how likely the posting is to be one the person wants, before anyone reads it. */
export function promise(job: Job, w: Wants, now = new Date()): number {
  const place = placeMultiplier(job, locationTier(job.locations), w);
  const age = ageDays(job, now);
  const fresh = 1 - Math.min(1, (age ?? DISCOVER.maxAgeDays / 2) / DISCOVER.maxAgeDays);
  const title = ` ${`${job.title} ${job.category ?? ""}`.toLowerCase().replace(/[^a-z0-9+#]+/g, " ")} `;
  const area = w.areas.some((a) => areaWords(a).some((x) => title.includes(` ${x} `))) ? 1 : 0;
  // Asking for years someone starting out doesn't have costs it its turn, when the posting's text is already here.
  const years = yearsAsked(job.description) ?? 0;
  return (0.55 * Math.min(1, place) + 0.25 * fresh + 0.2 * area) * (years >= 3 ? 0.6 : years === 2 ? 0.85 : 1);
}

/**
 * The postings to rate now, most promising first, and the ones left for later. Postings for which \`free\` is true
 * (rated before, so their answers are cached) go now without counting against the cap. A cap of 0 takes them all.
 */
export function shortlist(jobs: Job[], w: Wants, cap: number, now = new Date(), free: (j: Job) => boolean = () => false): { now: Job[]; later: Job[] } {
  if (!cap || jobs.length <= cap) return { now: jobs, later: [] };
  const ranked = jobs.map((j, i) => ({ j, i, p: promise(j, w, now) })).sort((a, b) => b.p - a.p || a.i - b.i);
  const picked: Job[] = [];
  const later: Job[] = [];
  let counted = 0;
  for (const { j } of ranked) {
    if (free(j)) picked.push(j);
    else if (counted < cap) { picked.push(j); counted++; }
    else later.push(j);
  }
  return { now: picked, later };
}
