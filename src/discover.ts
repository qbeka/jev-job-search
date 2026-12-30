/**
 * The discover pipeline: sources → dedupe → pre-filter → describe → rate → queue.
 * No browser involved. Safe to run as often as you like; everything is cached
 * and previously applied jobs keep their status.
 */
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { DISCOVER, PATHS, CACHE } from "./config.js";
import { resolveShortLinks } from "./sources/shortLinks.js";
import { JevClient } from "./jev/client.js";
import { describe } from "./jobs/describe.js";
import { capabilityFor } from "./accounts/capability.js";
import { preFilter } from "./jobs/hardFilters.js";
import { isWalled, learnedWalledHosts } from "./jobs/walled.js";
import { dedupe, type Job } from "./jobs/normalize.js";
import { entryFor, KEPT_ON_REDISCOVERY, loadQueue, mutateQueue, sortEntries, type QueueEntry, type QueueFile, type QueueStatus } from "./jobs/queue.js";
import { withStore } from "./util/store.js";

/** Jobs whose earlier rating still stands: a run or a person already settled them. */
const NOT_RERATED: readonly QueueStatus[] = KEPT_ON_REDISCOVERY.filter((s) => s !== "needs_review" && s !== "in_progress");
/** Jobs kept in the queue when their posting is gone from every list: sent, unconfirmed, or waiting on the person or a run. */
const CARRIED_OVER: readonly QueueStatus[] = KEPT_ON_REDISCOVERY.filter((s) => s !== "skipped" && s !== "failed");
import { rateJob, type FitResult } from "./jobs/rate.js";
import { avoidedCompany, companyKey, levelRefusedByTitle, wantsOf } from "./jobs/wants.js";
import { isEarlyByText, saysNoYears } from "./jobs/early.js";
import { shortlist } from "./jobs/shortlist.js";
import { COUNTRIES, countryCode, countriesNamed, countryOfPosting, normalizeCountry, postingCountries, workRightsReason } from "./jobs/countries.js";
import { loadRows, saveRows, upsertEntries } from "./log/csv.js";
import { usStatus, type Profile } from "./profile/schema.js";
import type { Answer } from "./jev/types.js";
import { KeyedCache } from "./util/cache.js";
import { boardKey, fetchBoard, loadSnapshot, takeSnapshot, type BoardSnapshot } from "./sources/boardSnapshot.js";
import { boardsFromJobs, COUNTRY_SEED_BOARDS, GLOBAL_SEED_BOARDS, SEED_BOARDS, workableListings, type Board } from "./sources/companies.js";
import { fetchReadmeSources } from "./sources/githubReadme.js";
import { fetchLanded } from "./sources/landed.js";
import { fetchSimplify } from "./sources/simplify.js";
import { fetchJobsWithPay } from "./sources/jobswithpay.js";
import { importSheet } from "./sources/sheetImport.js";
import { limiter, mapLimit, withinMs } from "./util/http.js";

// Includes the titles employers in India use: SDE-1, Software Engineer - I, Engineer Trainee, Fresher, MTS 1.
export const EARLY_CAREER_TITLE = /\b(intern|internship|co-?op|new grad|new graduate|early career|early-career|entry[- ]level|junior|graduate|university|student|campus|associate software|associate engineer|trainee|fresher|freshers|sde\s*[-\u2013]?\s*(?:i|1)\b|(?:software |development )?engineer\s*[-\u2013]?\s*(?:i|1)\b|swe\s*[-\u2013]?\s*(?:i|1)\b|member of technical staff\s*[-\u2013]?\s*(?:i|1)\b|mts\s*[-\u2013]?\s*(?:i|1)\b)\b/i;

/** A board posting counts as early-career by its title, or by naming the candidate's graduation year. */
export function isEarlyCareerTitle(title: string, gradYear?: number): boolean {
  return EARLY_CAREER_TITLE.test(title) || (gradYear !== undefined && new RegExp(`\\b${gradYear}\\b`).test(title));
}

export type DiscoverOptions = {
  boards?: boolean;
  limit?: number;
  log?: (line: string) => void;
  now?: Date;
  /** The candidate's graduation year: a board title that names it is early-career. */
  gradYear?: number;
  /** Consider postings up to this many days old, for one search. The default is DISCOVER.maxAgeDays. */
  maxAgeDays?: number;
  /** Countries to look harder in, as homeCountries() gives them. */
  homes?: string[];
  /** Two-letter codes of countries whose own listing is read as well as the worldwide one. */
  listings?: string[];
};

export type DiscoverSummary = {
  collected: number;
  unique: number;
  preFiltered: number;
  rated: number;
  /** How many of those ratings came from the cache and cost nothing. */
  reused: number;
  queued: number;
  belowThreshold: number;
  skippedByJev: number;
  jevCostUsd: number;
  jevCalls: number;
  /** Jobs queued only to top a short list up (see DISCOVER.enough). */
  belowBar: number;
  /** The most common reasons jobs were left out, in plain words, most common first. */
  topReasons: { reason: string; count: number }[];
  /** Why postings that were rated did not make it, most common first. */
  ratedReasons: { reason: string; count: number }[];
};

export const BELOW_BAR = "below your usual bar: one of the closest matches this search found";

/** A skip reason grouped with its kind, so "posted 16 days ago" and "posted 40 days ago" count together. */
export function reasonGroup(reason: string): string {
  if (/^posted \d+ days ago/.test(reason)) return "posted too long ago";
  if (/needs an account|account per company/.test(reason)) return "needs an account on the employer's site";
  if (/below threshold/.test(reason)) return "a weak fit for your profile";
  if (/form cannot be read/.test(reason)) return "a form the tool can't read yet";
  return reason;
}

/**
 * Tops a short list up to DISCOVER.enough, so a search never ends with next to nothing to look at: first the matches
 * keepBest left for later, then the closest ones below the bar, marked as such. A job ruled out for a reason (the right
 * to work, the level, the pay) is never brought in. `waiting` are the jobs already in the queue. Returns how many joined.
 */
export function promoteClosest(decided: Decided[], waiting: ReadonlySet<string>): number {
  const have = decided.filter((d) => d.fit?.decision === "apply");
  const from = new Map<string, number>();
  for (const d of have) from.set(companyKey(d.job.company), (from.get(companyKey(d.job.company)) ?? 0) + 1);
  let room = DISCOVER.enough - new Set([...waiting, ...have.map((d) => d.job.id)]).size;
  let joined = 0;
  const near = decided
    .filter((d) => d.fit?.decision === "below_threshold" && !waiting.has(d.job.id) && d.fit.score >= DISCOVER.fallbackMinScore)
    .sort((a, b) => (b.fit?.score ?? 0) - (a.fit?.score ?? 0));
  for (const d of near) {
    if (room <= 0) break;
    const k = companyKey(d.job.company), n = from.get(k) ?? 0;
    if (n >= DISCOVER.enoughPerCompany) continue;
    from.set(k, n + 1);
    const fit = d.fit as FitResult;
    d.fit = { ...fit, decision: "apply", reasons: fit.score < DISCOVER.applyThreshold ? [BELOW_BAR, ...fit.reasons] : fit.reasons };
    d.reason = null;
    room--;
    joined++;
  }
  return joined;
}

export function topReasons(decided: Decided[], n = 3): { reason: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const d of decided) {
    if (d.fit?.decision === "apply" || d.reason === DISCOVER.laterReason) continue;
    const r = d.reason ?? d.fit?.skipReason ?? (d.fit?.decision === "below_threshold" ? "below threshold" : null);
    if (!r) continue;
    const g = reasonGroup(r);
    counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  return [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count).slice(0, n);
}

/**
 * The countries to look harder in: where the person may work, when none of them is the United States or Canada. The
 * lists cover those two; for anyone else they hold next to nothing (in December 2026, 13 open postings in India).
 */
export function homeCountries(rights: Pick<Profile["workAuthorization"], "authorizedCountries">): string[] {
  const mine = [...new Set(rights.authorizedCountries.map(normalizeCountry))].filter((c) => COUNTRIES[c]);
  return mine.some((c) => c === "United States" || c === "Canada") ? [] : mine.slice(0, DISCOVER.home.maxCountries);
}

/** True for a posting that names one of the countries. */
const inHomes = (job: Pick<Job, "locations">, homes: string[]): boolean => homes.length > 0 && postingCountries(job.locations).countries.some((c) => homes.includes(c));
/** True for a posting this search read on the company's own board, which takes it down once it is filled, so it is open. A list's old link to a board says nothing. */
const onOwnBoard = (job: Pick<Job, "ats" | "source">): boolean => (/(?:^|\+)(?:greenhouse|lever|ashby):/.test(job.source) && (job.ats === "greenhouse" || job.ats === "lever" || job.ats === "ashby")) || /(?:^|\+)workable:/.test(job.source);

/** Why a posting is out by its title, when its location says no country: "Associate Engineer (Remote in the US)", placed only as "Remote". */
export function titledElsewhere(job: Pick<Job, "title" | "locations" | "sponsorship">, rights: Profile["workAuthorization"]): string | null {
  if (postingCountries(job.locations).countries.length) return null;
  const named = countriesNamed(job.title);
  return named.length ? workRightsReason({ sponsorship: job.sponsorship, locations: named }, rights) : null;
}

/** How old a posting may be. One the company still shows on its own board counts for longer, and longest close to home, where there are few. */
export function oldestFor(job: Job, homes: string[], asked?: number): number {
  return asked ?? (!onOwnBoard(job) ? DISCOVER.maxAgeDays : inHomes(job, homes) ? DISCOVER.home.maxAgeDays : DISCOVER.ownBoardMaxAgeDays);
}

/** Whether a board's posting is worth keeping: early-career by its title, or, close to home, by what it asks for. */
export function worthKeeping(job: Job, gradYear: number | undefined, homes: string[]): boolean {
  return isEarlyCareerTitle(job.title, gradYear) || (inHomes(job, homes) && (isEarlyByText(job.title, job.description, DISCOVER.home.textMaxYears) || saysNoYears(job.title, job.description)));
}

/**
 * Keeps a search's list short: of the new matches, the best ones up to the limit, and no more than a few from one
 * employer. The rest wait: their ratings are cached, so the next search weighs them again for nothing. Matches already
 * in the queue stay and take up places of their own employer.
 */
export function keepBest(decided: Decided[], queued: ReadonlySet<string>, limit: number = DISCOVER.newPerSearch, each: number = DISCOVER.newPerCompany): number {
  const from = new Map<string, number>();
  const take = (d: Decided) => { const k = companyKey(d.job.company); from.set(k, (from.get(k) ?? 0) + 1); };
  const matches = decided.filter((d) => d.fit?.decision === "apply");
  for (const d of matches) if (queued.has(d.job.id)) take(d);
  let taken = 0;
  let left = 0;
  for (const d of matches.filter((d) => !queued.has(d.job.id)).sort((a, b) => (b.fit?.score ?? 0) - (a.fit?.score ?? 0))) {
    if (taken < limit && (from.get(companyKey(d.job.company)) ?? 0) < each) { take(d); taken++; continue; }
    d.fit = { ...(d.fit as FitResult), decision: "below_threshold" };
    d.reason = DISCOVER.laterReason;
    left++;
  }
  return left;
}

export async function collectJobs(opts: DiscoverOptions = {}): Promise<Job[]> {
  const log = opts.log ?? (() => {});
  const jobs: Job[] = [];
  const homes = opts.homes ?? [];

  const [simplify, readmes, landed, jobsWithPay] = await Promise.all([
    fetchSimplify().catch((e) => {
      log(`[sources] simplify failed: ${String(e)}`);
      return [] as Job[];
    }),
    fetchReadmeSources(),
    fetchLanded(log),
    fetchJobsWithPay(opts.listings ?? homes.map((c) => COUNTRIES[c]!.code)).catch((e) => {
      log(`[sources] jobswithpay failed: ${String(e)}`);
      return [] as Job[];
    }),
  ]);
  log(`[sources] simplify ${simplify.length}, github lists ${readmes.length}, landed ${landed.length}, jobswithpay ${jobsWithPay.length}`);
  jobs.push(...simplify, ...readmes, ...landed, ...jobsWithPay);
  // Before boards are worked out from the links: a short link hides which board a job is on.
  if (opts.boards !== false) await resolveShortLinks(jobs, { log });

  if (existsSync(PATHS.imports)) {
    for (const f of readdirSync(PATHS.imports).filter((f) => f.endsWith(".csv"))) {
      try {
        const imported = importSheet(path.join(PATHS.imports, f));
        log(`[sources] ${f}: ${imported.length} rows`);
        jobs.push(...imported);
      } catch (e) {
        log(`[sources] ${f} failed: ${String(e)}`);
      }
    }
  }

  if (opts.boards !== false) {
    const boards = boardsFromJobs(jobs, [...SEED_BOARDS, ...GLOBAL_SEED_BOARDS, ...homes.flatMap((c) => COUNTRY_SEED_BOARDS[c] ?? []), ...workableListings(homes)]);
    log(`[sources] polling ${boards.length} company boards`);
    // Each board's postings are filtered the moment they arrive, so only the early-career ones stay in memory.
    // Holding every board's full list (descriptions and all) until the last one returned needed over 500 MB.
    const taken = loadSnapshot(process.env.JEV_BOARDS_FILE);
    if (taken) log(`[sources] ${boards.filter((b) => taken.boards[boardKey(b)]).length} of them were read ahead`);
    const results = await mapLimit(boards, DISCOVER.fetchConcurrency, async (b: Board) =>
      (taken?.boards[boardKey(b)] ?? (await fetchBoard(b))).filter((j) => worthKeeping(j, opts.gradYear, homes)));
    let fromBoards = 0;
    results.forEach((r) => {
      if (!r.ok) return;
      fromBoards += r.value.length;
      jobs.push(...r.value);
    });
    log(`[sources] boards contributed ${fromBoards} early-career postings`);
  }
  return dedupe(jobs);
}

/** True for a posting that some search could keep, whoever it is for: worthKeeping with every graduation year and every country. */
export const worthKeepingForSomeone = (job: Job): boolean =>
  isEarlyCareerTitle(job.title) || /\b20[2-3]\d\b/.test(job.title) || isEarlyByText(job.title, job.description, DISCOVER.home.textMaxYears) ||
  // Only close to home, and home is never the United States or Canada: left out there, so the copy stays small.
  (postingCountries(job.locations).countries.some((c) => c !== "United States" && c !== "Canada") && saysNoYears(job.title, job.description));

/** Reads every board any search could read, once, for JEV_BOARDS_FILE. */
export async function readBoardsAhead(): Promise<BoardSnapshot> {
  const [simplify, readmes, jobsWithPay] = await Promise.all([fetchSimplify().catch(() => [] as Job[]), fetchReadmeSources(), fetchJobsWithPay([]).catch(() => [] as Job[])]);
  const jobs = [...simplify, ...readmes, ...jobsWithPay];
  await resolveShortLinks(jobs, {});
  return takeSnapshot(boardsFromJobs(jobs, [...SEED_BOARDS, ...GLOBAL_SEED_BOARDS, ...Object.values(COUNTRY_SEED_BOARDS).flat(), ...workableListings()]), worthKeepingForSomeone);
}

/** What a search decided about one posting. */
export type Decided = { job: Job; fit: FitResult | null; reason: string | null; failed?: string };

/**
 * The queue after a search: every posting the search saw, with what a run or a person decided
 * about it kept, plus every job the search did not see that was sent, is unconfirmed, or waits on
 * someone. A posting that left the lists must stay: dropped, it could come back later as a new job
 * and be applied to twice.
 */
/**
 * What a search found, laid over the queue as it is now. `since` is when the search began: a job
 * the search did not see, which another process added or changed after that (a link applied to, an
 * answer saved in the dashboard), is somebody's work in progress and is kept whatever its status.
 */
export function mergeDecided(current: QueueEntry[], decided: Decided[], since?: string): QueueEntry[] {
  const byId = new Map(current.map((e) => [e.job.id, e]));
  const entries = decided.map((d) => {
    const before = byId.get(d.job.id);
    // A job that was not read again this time keeps the posting text it had: the writer needs it on a retry.
    const job = !d.job.description && before?.job.description ? { ...d.job, description: before.job.description, ...(before.job.descriptionSource ? { descriptionSource: before.job.descriptionSource } : {}) } : d.job;
    const e = entryFor(job as Job, d.fit, d.reason, before);
    // A rating that failed marks a job nobody settled as failed; one a run or a person settled keeps its status.
    if (d.failed && !(before && KEPT_ON_REDISCOVERY.includes(before.status))) {
      e.status = "failed";
      e.statusReason = d.failed;
    }
    return e;
  });
  const seen = new Set(entries.map((e) => e.job.id));
  // A job queued by hand stays even when no list shows it: it came from a link, not from the search.
  for (const e of current) if (!seen.has(e.job.id) && (CARRIED_OVER.includes(e.status) || (e.byHand && e.status === "queued") || (!!since && e.updatedAt > since))) entries.push(e);
  return sortEntries(entries);
}

/**
 * Writes a search's findings. A search runs for minutes and holds no run lock, since it never
 * touches the browser, so an apply run, the dashboard or a second search may change the queue
 * meanwhile. Nothing the search read at its start is written back: the queue is read again here,
 * under the store lock, the findings are laid over what it holds now, and it is saved whole.
 */
export function writeDecided(decided: Decided[], now: Date, since: string, files: { queue?: string; rows?: string } = {}): QueueFile {
  return withStore(() => {
    const merged = mutateQueue((q) => {
      q.generatedAt = now.toISOString();
      q.entries = mergeDecided(q.entries, decided, since);
      return q;
    }, files.queue);
    saveRows(upsertEntries(loadRows(files.rows), merged.entries), files.rows);
    return merged;
  });
}

export async function discover(profile: Profile, jev: JevClient, opts: DiscoverOptions = {}): Promise<{ queue: QueueFile; summary: DiscoverSummary }> {
  const log = opts.log ?? (() => {});
  const now = opts.now ?? new Date();
  // The clock's own time, not the one a test may set: it is compared with the times other processes stamp on what they change.
  const began = new Date().toISOString();
  const previous = loadQueue();
  const prevById = new Map(previous.entries.map((e) => [e.job.id, e]));

  const gradYear = profile.education[0]?.gradYear;
  const homes = opts.homes ?? homeCountries(profile.workAuthorization);
  // The worldwide listing opens with the United States; every other country the person may work in has its own.
  const listings = [...new Set(profile.workAuthorization.authorizedCountries.map(countryCode))].filter((c) => c && c !== "US").slice(0, DISCOVER.home.maxCountries);
  if (homes.length) log(`[discover] looking harder in ${homes.join(", ")}`);
  const all = await collectJobs({ ...opts, homes, listings, ...(gradYear !== undefined ? { gradYear } : {}) });
  const learned = learnedWalledHosts();
  const us = usStatus(profile);
  const wants = wantsOf(profile);
  const collected = all.length;
  log(`[discover] ${collected} unique postings`);

  // What this search decided about each posting. The queue entries are built from these at the end,
  // against the queue as it is then: a search takes minutes, and a run may record outcomes meanwhile.
  const decided: Decided[] = [];
  const kept: Job[] = [];
  // An account board counts when the person has an account there or allowed one, even if today's limit of new accounts is used up.
  const withAccount = (url: string) => (capabilityFor(url)?.verdict ?? "no") !== "no";
  for (const job of all) {
    const reason = avoidedCompany(job.company, wants) ?? workRightsReason(job, profile.workAuthorization) ?? titledElsewhere(job, profile.workAuthorization) ?? preFilter(job, now, (url) => isWalled(url, learned), us, oldestFor(job, homes, opts.maxAgeDays), withAccount) ?? levelRefusedByTitle(job.title, wants);
    if (reason) decided.push({ job, fit: null, reason });
    else kept.push(job);
  }
  log(`[discover] ${kept.length} pass the code filters, ${decided.length} do not`);

  // Jobs with a terminal status from an earlier run are not re-rated.
  const toRate = kept.filter((j) => {
    const prev = prevById.get(j.id);
    // One an earlier search left for later is weighed again: its rating is cached.
    if (prev && NOT_RERATED.includes(prev.status) && prev.fit && prev.statusReason !== DISCOVER.laterReason) {
      decided.push({ job: j, fit: prev.fit as FitResult, reason: null });
      return false;
    }
    return true;
  });
  // Over the cap, the most promising go to JEV now and the rest wait for a later search; ones rated before are free.
  const most = DISCOVER.maxRated || Infinity;
  const cap = typeof opts.limit === "number" ? opts.limit : homes.length ? Math.min(most, DISCOVER.home.maxRated) : DISCOVER.maxRated;
  const { now: limited, later } = shortlist(toRate, wants, cap, now, (j) => Boolean(prevById.get(j.id)?.fit));
  for (const job of later) decided.push({ job, fit: null, reason: DISCOVER.laterReason });
  if (later.length) log(`[discover] rating the ${limited.length} most promising now; ${later.length} wait for a later search`);
  // Each posting is rated the moment its description is in, so rating runs alongside the fetching
  // instead of waiting for the slowest page of the whole batch.
  log(`[discover] fetching ${limited.length} descriptions`);
  log(`[discover] rating ${limited.length} with JEV`);
  let done = 0;
  const ratings = CACHE.ratings ? new KeyedCache<Record<string, Answer>>(PATHS.ratings) : undefined;
  const fetchSlot = limiter(DISCOVER.fetchConcurrency);
  const rateSlot = limiter(DISCOVER.rateConcurrency);
  const ready: Job[] = [...limited];
  const rated = await mapLimit(limited, Math.max(1, limited.length), async (j, i) => {
    // A page that is slow the first time waits for a later search. The second time it gets as long as it needs.
    const waited = prevById.get(j.id)?.statusReason === DISCOVER.laterReason;
    let slow = false;
    const job = await fetchSlot(async () => {
      const from = Date.now();
      const d = await (waited ? describe(j) : withinMs(DISCOVER.pageWaitMs, () => describe(j)));
      slow = !waited && !d.description && Date.now() - from >= DISCOVER.pageWaitMs;
      return d;
    }).catch(() => j);
    if (slow) return DISCOVER.laterReason;
    ready[i] = job;
    // "Remote" and nothing else: the posting's own words may still say it is for one country.
    const where = postingCountries(job.locations).countries.length ? null : countryOfPosting(job.description);
    const elsewhere = where ? workRightsReason({ ...job, locations: [where] }, profile.workAuthorization) : null;
    if (elsewhere) return elsewhere;
    const fit = await rateSlot(() => rateJob(jev, job, profile, now, ratings));
    done++;
    if (done % 25 === 0) log(`[discover] rated ${done}/${ready.length} (spend $${jev.usage.costUsd.toFixed(4)})`);
    return fit;
  });
  ratings?.save();
  let ratedCount = 0;
  rated.forEach((r, i) => {
    const job = ready[i] as Job;
    if (r.ok && typeof r.value === "string") decided.push({ job, fit: null, reason: r.value });
    else if (r.ok) {
      ratedCount++;
      decided.push({ job, fit: r.value as FitResult, reason: null });
    } else {
      decided.push({ job, fit: null, reason: null, failed: `rating failed: ${String(r.error).slice(0, 120)}` });
    }
  });

  // Only this fortnight's: one queued long ago and never looked at must not keep an employer's new posting out.
  const lately = new Date(now.getTime() - DISCOVER.maxAgeDays * 86_400_000).toISOString();
  const waiting = keepBest(decided, new Set(previous.entries.filter((e) => e.status === "queued" && e.discoveredAt > lately).map((e) => e.job.id)));
  if (waiting) log(`[discover] kept the best matches; ${waiting} weaker ones wait for a later search`);
  const cleared = decided.some((d) => d.fit?.decision === "apply");
  // A job queued earlier was weighed again with the rest. Only one queued by hand stays without that.
  const belowBar = promoteClosest(decided, new Set(previous.entries.filter((e) => e.byHand && e.status === "queued").map((e) => e.job.id)));
  if (belowBar) log(cleared ? `[discover] few cleared the bar; added the ${belowBar} closest` : `[discover] nothing cleared the bar; queued the ${belowBar} closest`);
  const reasons = topReasons(decided);
  const queue = writeDecided(decided, now, began);

  const summary: DiscoverSummary = {
    collected,
    unique: all.length,
    preFiltered: all.length - kept.length,
    rated: ratedCount,
    reused: ratings?.hits ?? 0,
    queued: queue.entries.filter((e) => e.status === "queued").length,
    belowThreshold: queue.entries.filter((e) => e.fit?.decision === "below_threshold").length,
    skippedByJev: queue.entries.filter((e) => e.fit?.decision === "skip").length,
    jevCostUsd: jev.usage.costUsd,
    jevCalls: jev.usage.calls,
    belowBar,
    topReasons: reasons,
    // The ones JEV read, apart: beside thousands turned down unread, their reasons never made the top.
    ratedReasons: topReasons(decided.filter((d) => d.fit), 5),
  };
  return { queue, summary };
}
