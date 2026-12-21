/**
 * The runner's tabs. One tab per job, remembered in data/runs/browser-session.json
 * so a later command (resolve, submit, check) finds the form that fill opened.
 * Also the few page helpers every step needs: install the in-page helpers, wait
 * for a page to settle, read the form, read values back, and take turns at the
 * front of the window.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { BROWSER, PATHS } from "../config.js";
import { FieldsDump, withDistinctLabels } from "../forms/fields.js";
import { closeTab, listTargets, Page, sleep } from "./cdp.js";
import { withStore, writeAtomic } from "../util/store.js";
import { scrub } from "../util/redact.js";

export const script = (name: string) => readFileSync(path.join(PATHS.browserScripts, name), "utf8");
const SESSION = path.join(PATHS.runs, "browser-session.json");

/** One open tab per job. `state` and `since` say why a tab is kept after a run: it waits for the person, or for a confirmation. */
export type SessionTab = { targetId: string; url: string; state?: "filling" | "awaiting_user_action" | "awaiting_email_verification" | "submission_unknown"; since?: string };
type Session = Record<string, SessionTab>;
export type Point = { x: number; y: number; ok: boolean; href?: string };
export type ControlState = "on" | "off" | "missing";

export const loadSession = (): Session => {
  try {
    return existsSync(SESSION) ? (JSON.parse(readFileSync(SESSION, "utf8")) as Session) : {};
  } catch {
    // A session file that cannot be read means no tab is known: forms are opened again.
    return {};
  }
};
export const saveSession = (s: Session) => writeAtomic(SESSION, JSON.stringify(s, null, 2));
/** Changes the session file: a fresh read, the change, a whole-file write, under the store lock. */
export const mutateSession = (fn: (s: Session) => void): void =>
  withStore(() => {
    const s = loadSession();
    fn(s);
    saveSession(s);
  });

/** Step timings on stderr when AWJ_TRACE is set. */
export const trace = (line: string) => {
  if (process.env.AWJ_TRACE) console.error(`[fill] ${scrub(line)}`);
};

export const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export async function install(page: Page): Promise<void> {
  await page.useHelpers(script("pageHelpers.js"));
}

/**
 * What a page's form looks like at a glance: how many controls it has, and a short sum of the words
 * on its labels and options. Two reads that agree mean the form has stopped changing.
 * "interactive" is enough: a tracker or a font that never finishes loading must not hold the form up.
 */
export const SETTLE_EXPR = `(() => {
  if (document.readyState === "loading") return "-1";
  const controls = [...document.querySelectorAll("input, select, textarea, [role=combobox]")];
  const n = controls.length;
  // A form that is in the page and out of sight is not ready to be read: Workday hides a page while it saves and while it brings the next one in.
  const inSight = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  if (n >= 3 && !controls.some((el) => el.type !== "hidden" && inSight(el)) && !controls.every((el) => el.type === "hidden")) return "-1";
  let h = 0;
  for (const el of document.querySelectorAll("label, legend, option, [role=option]")) {
    const t = el.textContent || "";
    for (let i = 0; i < t.length && i < 80; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  }
  return n + ":" + h;
})()`;

/** The next step of the wait, from the last two reads. Pure, so it is tested without a browser. */
export function settleStep(prev: { sig: string; stable: number; countStable: number }, sig: string): { sig: string; stable: number; countStable: number } {
  const count = (s: string) => s.split(":")[0];
  const ok = sig !== "-1";
  return { sig, stable: ok && sig === prev.sig ? prev.stable + 1 : 0, countStable: ok && count(sig) === count(prev.sig) ? prev.countStable + 1 : 0 };
}

/**
 * Waits until the document is loaded and its form stops changing: the same controls, the same
 * labels and options, three reads in a row. A page with no controls yet gets longer, since
 * single-page forms render late. A page whose words keep ticking (a clock, a counter) is taken as
 * settled once its controls have held still for a while.
 */
export async function settle(page: Page): Promise<void> {
  const started = Date.now();
  let state = { sig: "", stable: 0, countStable: 0 };
  let waited = false;
  while (Date.now() - started < BROWSER.settleMs) {
    await sleep(BROWSER.pollMs);
    let sig = "-1";
    try {
      sig = await page.evaluate<string>(SETTLE_EXPR);
    } catch {
      sig = "-1"; // mid-navigation
    }
    state = settleStep(state, sig);
    const n = Number(sig.split(":")[0]);
    const enough = n >= 3 || Date.now() - started > BROWSER.emptyPageMs;
    const still = (state.stable >= 3 || state.countStable >= BROWSER.settleCountPolls) && enough;
    if (!still) continue;
    // A page that has stopped changing while its own requests are still out has not finished: a form that brings its
    // sections and its saved draft in one by one (Workday) looks still between two of them. It is still only once they are in.
    // Once only: a page that keeps sending something of its own (a heartbeat) must not hold the form up.
    if (waited || (await page.writesSettled(0))) break;
    waited = true;
    await page.writesSettled(BROWSER.saveMs);
    state = { sig: "", stable: 0, countStable: 0 };
  }
  trace(`settled in ${Date.now() - started}ms at ${state.sig}`);
}

/**
 * Some forms keep the "I have read and agree" box disabled until the agreement beside it, in a small
 * box with its own scrollbar, has been scrolled to its end (Tesla). A disabled box is not read as a
 * question, so the form looked complete and Submit did nothing. The text is scrolled to its end, as a
 * reader would, and nothing is ticked here: the box then goes through the same rules as any other.
 * Only text that sits before such a box is touched, once each. Returns how many were scrolled.
 */
export const READ_THROUGH_EXPR = `(() => {
  const AGREES = /\\b(read|agree|acknowledg|understand|understood|accept|consent|certify)/i;
  const seen = (window.__awjRead ||= new WeakSet());
  const words = (el) => [...(el.labels || [])].map((l) => l.textContent || "").join(" ") + " " + (el.getAttribute("aria-label") || "") + " " + (el.closest("label, fieldset")?.textContent || "").slice(0, 400);
  const scrolls = (n) => n.scrollHeight > n.clientHeight + 4 && n.clientHeight > 0 && /(auto|scroll)/.test(getComputedStyle(n).overflowY) && !n.matches("textarea, select, [role=listbox]");
  let n = 0;
  for (const box of document.querySelectorAll("input[type=checkbox]:disabled, [role=checkbox][aria-disabled=true]")) {
    if (!AGREES.test(words(box))) continue;
    // The nearest part of the page around the box that also holds a scrolling text above it.
    for (let around = box.parentElement; around && around !== document.body; around = around.parentElement) {
      const texts = [...around.querySelectorAll("*")].filter((x) => scrolls(x) && (x.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) && !x.contains(box));
      if (!texts.length) continue;
      for (const t of texts) {
        if (seen.has(t)) continue;
        seen.add(t);
        t.scrollTo({ top: t.scrollHeight, behavior: "instant" });
        n++;
      }
      break;
    }
  }
  return n;
})()`;

export async function dump(page: Page): Promise<FieldsDump> {
  // The page answers the scroll on its next frames, and only then is the box there to be read.
  if (await page.evaluate<number>(READ_THROUGH_EXPR).catch(() => 0)) await sleep(BROWSER.pollMs * 2);
  return withDistinctLabels(FieldsDump.parse(JSON.parse(await page.evaluate<string>(script("dumpFields.js")))));
}

export async function goto(page: Page, url: string): Promise<void> {
  await page.navigate(url);
  await settle(page);
  await install(page);
}

/** Clicks and typing need the tab in front, so tabs filled side by side take turns for them. */
let turn: Promise<unknown> = Promise.resolve();
export function inFront<T>(page: Page, work: () => Promise<T>): Promise<T> {
  return inTurn(async () => {
    await page.bringToFront();
    return work();
  });
}

/**
 * Anything that changes which tab is in front takes the same turns: opening a tab, closing one.
 * A tab that opens while another is being typed into takes the window from it, and a box that
 * loses the window in the middle of typing can throw the text away.
 */
export function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const run = turn.then(work);
  turn = run.catch(() => undefined);
  return run;
}

export function controlStates(page: Page, selectors: string[]): Promise<ControlState[]> {
  return page.call<ControlState[]>("(selectors) => selectors.map((s) => window.__awj.state(s))", selectors);
}

export function shownValues(page: Page, selectors: string[]): Promise<string[]> {
  return page.call<string[]>('(selectors) => selectors.map((s) => { try { return window.__awj.shown(s); } catch { return ""; } })', selectors);
}

export async function pageFor(jobId: string): Promise<Page> {
  const s = loadSession()[jobId];
  const targets = (await listTargets()) ?? [];
  const t = s ? targets.find((x) => x.id === s.targetId) : undefined;
  if (!t) throw new Error(`No open tab for job ${jobId}. Run fill first.`);
  const page = await Page.attach(t);
  await install(page);
  return page;
}

/** True when the job still has a tab open in the runner's window. */
export async function hasOpenTab(jobId: string): Promise<boolean> {
  const s = loadSession()[jobId];
  return !!s && ((await listTargets()) ?? []).some((t) => t.id === s.targetId);
}

export async function closeJobTab(jobId: string): Promise<void> {
  const s = loadSession()[jobId];
  if (s) await inTurn(() => closeTab(s.targetId));
  mutateSession((session) => {
    delete session[jobId];
  });
}
