/**
 * Every company board read once and kept in one file, for a host that searches for many people. The boards are the
 * same for everyone and take most of a search's time, so each search loads the file (JEV_BOARDS_FILE) instead of
 * reading 800 boards again. A board the file does not hold is read live, and without a file nothing changes.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { DISCOVER, JEV } from "../config.js";
import type { Job } from "../jobs/normalize.js";
import { HttpError, mapLimit, withinMs } from "../util/http.js";
import { fetchAshbyBoard } from "./ats/ashby.js";
import { fetchGreenhouseBoard } from "./ats/greenhouse.js";
import { fetchLeverBoard } from "./ats/lever.js";
import type { Board } from "./companies.js";
import { fetchWorkable } from "./workable.js";

export type BoardSnapshot = { at: number; boards: Record<string, Job[]> };

export const boardKey = (b: Pick<Board, "ats" | "slug">): string => `${b.ats}:${b.slug.toLowerCase()}`;

export const fetchBoard = (b: Board): Promise<Job[]> =>
  b.ats === "workable" ? fetchWorkable(b.slug) : b.ats === "greenhouse" ? fetchGreenhouseBoard(b.slug, b.company) : b.ats === "lever" ? fetchLeverBoard(b.slug, b.company) : fetchAshbyBoard(b.slug, b.company);

/** A board that is gone is kept as empty. */
const gone = (e: unknown): boolean => e instanceof HttpError && (e.status === 404 || e.status === 410);

/**
 * Reads every board and keeps the postings `keep` lets through. The largest ones can time out while all are read at
 * once, so what failed is read again, a few at a time and with longer to answer. A board that still did not answer is
 * left out, so a search tries it itself.
 */
export async function takeSnapshot(boards: Board[], keep: (job: Job) => boolean, read: (b: Board) => Promise<Job[]> = fetchBoard): Promise<BoardSnapshot> {
  const out: BoardSnapshot = { at: Date.now(), boards: {} };
  const pass = async (some: Board[], atOnce: number): Promise<Board[]> => {
    const results = await mapLimit(some, atOnce, async (b) =>
      (await read(b)).filter(keep).map((j) => ({ ...j, ...(j.description ? { description: j.description.slice(0, JEV.maxDescriptionChars) } : {}) })));
    return some.filter((b, i) => {
      const r = results[i]!;
      if (r.ok || gone(r.error)) out.boards[boardKey(b)] = r.ok ? r.value : [];
      return !r.ok && !gone(r.error);
    });
  };
  const failed = await pass(boards, DISCOVER.fetchConcurrency);
  if (failed.length) await withinMs(DISCOVER.fetchTimeoutMs * 4, () => pass(failed, 3));
  return out;
}

export const saveSnapshot = (file: string, s: BoardSnapshot): void => writeFileSync(file, gzipSync(JSON.stringify(s)));

/** The snapshot in a file, or null when there is none, it is too old, or it cannot be read: the search then reads the boards itself. */
export function loadSnapshot(file: string | undefined, now = Date.now()): BoardSnapshot | null {
  if (!file || !existsSync(file)) return null;
  try {
    const s = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8")) as BoardSnapshot;
    return typeof s.at === "number" && now - s.at < DISCOVER.snapshotMaxAgeMs && s.boards && typeof s.boards === "object" ? s : null;
  } catch {
    return null;
  }
}
