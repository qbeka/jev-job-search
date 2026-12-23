/**
 * Every company board read once and kept in one file, for a host that searches for many people. The boards are the
 * same for everyone and take most of a search's time, so each search loads the file (JEV_BOARDS_FILE) instead of
 * reading 800 boards again. A board the file does not hold is read live, and without a file nothing changes.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { DISCOVER, JEV } from "../config.js";
import type { Job } from "../jobs/normalize.js";
import { mapLimit } from "../util/http.js";
import { fetchAshbyBoard } from "./ats/ashby.js";
import { fetchGreenhouseBoard } from "./ats/greenhouse.js";
import { fetchLeverBoard } from "./ats/lever.js";
import type { Board } from "./companies.js";

export type BoardSnapshot = { at: number; boards: Record<string, Job[]> };

export const boardKey = (b: Pick<Board, "ats" | "slug">): string => `${b.ats}:${b.slug.toLowerCase()}`;

export const fetchBoard = (b: Board): Promise<Job[]> =>
  b.ats === "greenhouse" ? fetchGreenhouseBoard(b.slug, b.company) : b.ats === "lever" ? fetchLeverBoard(b.slug, b.company) : fetchAshbyBoard(b.slug, b.company);

/** Reads every board and keeps the postings `keep` lets through. A board that did not answer is left out, so a search still tries it. */
export async function takeSnapshot(boards: Board[], keep: (job: Job) => boolean, read: (b: Board) => Promise<Job[]> = fetchBoard): Promise<BoardSnapshot> {
  const out: BoardSnapshot = { at: Date.now(), boards: {} };
  const results = await mapLimit(boards, DISCOVER.fetchConcurrency, async (b) =>
    (await read(b)).filter(keep).map((j) => ({ ...j, ...(j.description ? { description: j.description.slice(0, JEV.maxDescriptionChars) } : {}) })));
  results.forEach((r, i) => { if (r.ok) out.boards[boardKey(boards[i]!)] = r.value; });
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
