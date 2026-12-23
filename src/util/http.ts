/**
 * fetch with a timeout, a polite user agent, an on-disk cache for GET
 * responses, and a small concurrency limiter. Everything that reads the
 * web goes through here.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DISCOVER, PATHS } from "../config.js";

const USER_AGENT = "jev-job-search/1.7 (+https://github.com/qbeka/jev-job-search)";

export type GetOptions = {
  timeoutMs?: number;
  /** Cache TTL in milliseconds. 0 disables caching. */
  cacheMs?: number;
  headers?: Record<string, string>;
};

export class HttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly url: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

const limit = new AsyncLocalStorage<number>();
/** Every GET made inside `fn` gives up after `ms`, unless it names a timeout of its own. */
export const withinMs = <T>(ms: number, fn: () => Promise<T>): Promise<T> => limit.run(ms, fn);

export async function getText(url: string, opts: GetOptions = {}): Promise<string> {
  const cacheMs = opts.cacheMs ?? 0;
  const cacheFile = cacheMs > 0 ? path.join(PATHS.cache, "http", createHash("sha1").update(url).digest("hex")) : null;
  if (cacheFile && existsSync(cacheFile)) {
    try {
      const { at, body } = JSON.parse(readFileSync(cacheFile, "utf8")) as { at: number; body: string };
      if (Date.now() - at < cacheMs) return body;
    } catch {
      /* fall through to a live fetch */
    }
  }
  const controller = new AbortController();
  // Aborting is not enough: a response can stall so that neither fetch nor its body ever settles, and with nothing left
  // to wait for Node ends the whole search without a word. The wait itself has to end.
  let timer: NodeJS.Timeout | undefined;
  const tooLong = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { controller.abort(); reject(new Error(`GET ${url} timed out`)); }, opts.timeoutMs ?? limit.getStore() ?? DISCOVER.fetchTimeoutMs);
  });
  const read = async () => {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json, text/html;q=0.9, */*;q=0.8", ...opts.headers },
      signal: controller.signal,
      redirect: "follow",
    });
    return { res, body: await res.text() };
  };
  try {
    const { res, body } = await Promise.race([read(), tooLong]);
    if (!res.ok) throw new HttpError(`GET ${url} returned ${res.status}`, res.status, url);
    if (cacheFile) {
      mkdirSync(path.dirname(cacheFile), { recursive: true });
      writeFileSync(cacheFile, JSON.stringify({ at: Date.now(), body }));
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}

export async function getJson<T = unknown>(url: string, opts: GetOptions = {}): Promise<T> {
  const text = await getText(url, opts);
  return JSON.parse(text) as T;
}

/** Runs `fn` over `items` with at most `limit` in flight. Rejections are returned, not thrown. */
/**
 * A gate that lets at most n tasks run at once; the rest wait their turn in the order they asked.
 * Lets one item go through steps with different limits (fetch, then rate) without waiting for the whole batch.
 */
export function limiter(n: number): <R>(fn: () => Promise<R>) => Promise<R> {
  let active = 0;
  const waiting: Array<() => void> = [];
  return async (fn) => {
    if (active < n) active++;
    else await new Promise<void>((resume) => waiting.push(resume));
    try {
      return await fn();
    } finally {
      // The slot goes straight to the next in line, so a newcomer can never slip in and make it n + 1.
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}

export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<Array<{ ok: true; value: R } | { ok: false; error: unknown }>> {
  const results: Array<{ ok: true; value: R } | { ok: false; error: unknown }> = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { ok: true, value: await fn(items[i] as T, i) };
      } catch (error) {
        results[i] = { ok: false, error };
      }
    }
  });
  await Promise.all(workers);
  return results;
}
