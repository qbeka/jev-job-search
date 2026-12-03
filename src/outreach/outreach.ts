/**
 * Outreach: for one queued job, who is worth contacting and a short message for each. People come only
 * from the Claude API's own server-side web search, so nothing is fetched or run on this machine. A
 * person whose source page was not among the search results is dropped, so none is invented. Nothing
 * here sends a message: the person copies it and sends it.
 */
import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";
import { OUTREACH, PATHS } from "../config.js";
import type { QueueEntry } from "../jobs/queue.js";
import type { Profile } from "../profile/schema.js";
import { registerSecret } from "../util/redact.js";
import { withStore, writeAtomic } from "../util/store.js";
import { HUMAN_RULES, humanIssues, stripDashes } from "./human.js";

export const Person = z.object({
  name: z.string().trim().min(2).max(80),
  title: z.string().trim().max(120),
  why: z.string().trim().max(200),
  channel: z.enum(["x", "linkedin", "github"]),
  profileUrl: z.string().trim().max(400),
  sourceUrl: z.string().trim().max(500),
  message: z.string().trim().min(40).max(1600),
  short: z.string().trim().max(300),
  attach: z.string().trim().max(200),
});
export type Person = z.infer<typeof Person>;

const Found = z.object({ people: z.array(Person).max(8) });

const Stored = z.object({ people: z.array(Person), researchedAt: z.string(), usd: z.number() });
export type Outreach = z.infer<typeof Stored>;
const OutreachFile = z.object({ jobs: z.record(z.string(), Stored).default({}) });

/** The shape of a Claude API reply, as far as outreach reads it. Blocks are kept whole so a paused turn can be sent back. */
const ApiReply = z.object({
  content: z.array(z.looseObject({ type: z.string() })),
  stop_reason: z.string().nullable().optional(),
  usage: z.object({ input_tokens: z.number().optional(), output_tokens: z.number().optional(), server_tool_use: z.object({ web_search_requests: z.number().optional() }).optional() }).optional(),
});

const SYSTEM = `You find the people worth contacting directly about one job, and write the message for each. The candidate will paste your messages themselves, so every word must be true.

Finding people (use web search):
- Pick the best ${OUTREACH.maxPeople}, in this order of preference: the hiring manager or lead of the exact team the role is on; an engineering leader (director, VP, head of, CTO) for that area; a founder or CEO when the company is small; a recruiter or talent partner who hires engineers; an engineer or designer on that team who talks publicly about the work or about hiring.
- At most one of them may be a recruiter. The others should be people who lead or work on the team or the function.
- Search from several angles before you conclude, for example the company's engineering leadership, the team's name, "<company> engineering recruiter", and then each name with the company to confirm it. A named leader on the company's own site or a news interview counts as evidence.
- Only people who currently work at the company, shown by a page you found in this session. Never guess a name, title or address from memory.
- If you can only verify two, or one, return those. Fewer is correct; invented is not.
- sourceUrl: a page from your search results that shows this person at this company. profileUrl: their public profile (LinkedIn, X, GitHub or personal site) only if it appeared in your search results, else "".
- channel: where they are most reachable according to what you found: "x" when they post actively there, "linkedin", or "github". Never email: addresses cannot be checked.

Where to look: public places people actually talk. Search X (posts and replies), company and engineering blogs, conference talks, podcasts and interviews, GitHub organizations and repos, news and newsletter pieces, and LinkedIn posts. The best hook is something they said or built there recently. Cover X and the blogs, not only LinkedIn.

Writing each message, as the candidate, first person:
- Under 110 words. Start with their first name. One specific, true hook from what you found. The role they want and the job link. Then 2 to 4 short lines about the candidate, using only the candidate facts given, with every number copied exactly. Choose the facts most relevant to this role and company, and prefer the biggest real numbers (users, revenue, wins, speedups). Then the candidate's links, one per line, only those given. End with one low-pressure ask.
- A different hook and angle for each person.
- Say "I applied" only when applied is true. Otherwise say they are applying or would love to interview.
- short: for linkedin only, a connection note under 280 characters, else "".
- attach: one line naming a screenshot or link worth attaching, taken from something you found (for example their post), else "".

How it must sound:
${HUMAN_RULES}

Answer with one JSON object and nothing else: {"people":[{"name","title","why","channel","profileUrl","sourceUrl","message","short","attach"}]}. "why" is one short line on why this person.`;

/** What the model may know about the candidate: the profile's name, links, education, experience, projects and facts. Nothing else, so no email, phone, address or date of birth. */
export function candidateBlock(p: Profile): string {
  const name = [p.name.first, p.name.last].filter(Boolean).join(" ");
  const edu = p.education.slice(0, 2).map((e) => [e.degree, e.field, e.school, `graduating ${e.gradYear}`].filter(Boolean).join(", "));
  const exp = p.experience.slice(0, 4).map((e) => `${e.title} at ${e.company}: ${e.bullets.slice(0, 3).join(" ")}`);
  const proj = p.projects.slice(0, 5).map((e) => `${e.name}${e.link ? ` (${e.link})` : ""}: ${e.bullets.slice(0, 3).join(" ")}`);
  const links = Object.entries(p.links).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
  return [
    `Name: ${name}`,
    edu.length ? `Education: ${edu.join("; ")}` : "",
    p.facts.length ? `Facts in their words:\n- ${p.facts.join("\n- ")}` : "",
    exp.length ? `Experience:\n- ${exp.join("\n- ")}` : "",
    proj.length ? `Projects:\n- ${proj.join("\n- ")}` : "",
    links.length ? `Links:\n${links.join("\n")}` : "",
  ].filter(Boolean).join("\n");
}

/** The job and the candidate. "applied" is true only when the queue shows the application went through. */
export function taskFor(entry: QueueEntry, profile: Profile): string {
  const j = entry.job;
  return [`Job: ${j.title} at ${j.company}${j.locations[0] ? `, ${j.locations[0]}` : ""}`, j.url ? `Job link: ${j.url}` : "", `applied: ${entry.status === "applied"}`, "", "Candidate:", candidateBlock(profile)].filter((l, i) => l !== "" || i === 3).join("\n");
}

const norm = (raw: string): string => {
  try {
    const u = new URL(raw);
    return `${u.hostname.replace(/^www\./, "").toLowerCase()}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return "";
  }
};

export type Fetcher = typeof fetch;
type Usage = { input: number; output: number; searches: number };

async function call(key: string, body: unknown, fetcher: Fetcher): Promise<z.infer<typeof ApiReply>> {
  const res = await fetcher(OUTREACH.apiUrl, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": OUTREACH.apiVersion },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(OUTREACH.timeoutMs),
  });
  const json: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    // The error body never carries the key; the message is enough and nothing else is shown.
    const message = typeof json === "object" && json && "error" in json ? String((json as { error?: { message?: string } }).error?.message ?? "") : "";
    throw new Error(`the Claude API answered ${res.status}${message ? `: ${message.slice(0, 200)}` : ""}`);
  }
  return ApiReply.parse(json);
}

const textOf = (r: z.infer<typeof ApiReply>): string => r.content.flatMap((b) => (b.type === "text" && typeof b.text === "string" ? [b.text] : [])).join("");

/** At most one recruiter, and at most `maxPeople`, in the order the model gave them. */
function limitPeople(people: Person[]): Person[] {
  let recruiters = 0;
  return people.filter((p) => {
    if (/recruit|talent|sourcer/i.test(p.title)) return ++recruiters <= 1;
    return true;
  }).slice(0, OUTREACH.maxPeople);
}

export type Research = { people: Person[]; usd: number };

/** Researches one job. Throws with a plain message when the key is missing or nobody could be confirmed. */
export async function research(entry: QueueEntry, profile: Profile, opts: { key?: string | undefined; fetcher?: Fetcher } = {}): Promise<Research> {
  const key = opts.key ?? process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set. Add a line ANTHROPIC_API_KEY=... to .env: outreach searches the web through the Claude API, which Claude Code's own login cannot do.");
  registerSecret(key);
  const fetcher = opts.fetcher ?? fetch;
  const used: Usage = { input: 0, output: 0, searches: 0 };
  const seen = new Set<string>();
  const messages: unknown[] = [{ role: "user", content: taskFor(entry, profile) }];
  let text = "";
  for (let round = 0; round < OUTREACH.maxRounds; round++) {
    const reply = await call(key, { model: OUTREACH.model, max_tokens: OUTREACH.maxOutputTokens, system: SYSTEM, tools: [{ type: "web_search_20250305", name: "web_search", max_uses: OUTREACH.maxSearches }], messages }, fetcher);
    used.input += reply.usage?.input_tokens ?? 0;
    used.output += reply.usage?.output_tokens ?? 0;
    used.searches += reply.usage?.server_tool_use?.web_search_requests ?? 0;
    for (const b of reply.content) {
      if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const r of b.content as { url?: unknown }[]) if (typeof r.url === "string") seen.add(norm(r.url));
    }
    text = textOf(reply);
    if (reply.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: reply.content });
  }
  let parsed: z.infer<typeof Found> | null = null;
  try {
    const r = Found.safeParse(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
    if (r.success) parsed = r.data;
  } catch { /* nobody to show */ }
  // Only people whose source page came back from the search, and a profile link only if it did too.
  const kept = limitPeople((parsed?.people ?? []).filter((p) => seen.has(norm(p.sourceUrl))).map((p) => ({ ...p, profileUrl: seen.has(norm(p.profileUrl)) ? p.profileUrl : "" })));
  if (!kept.length) throw new Error("no one could be confirmed from public pages for this job. Try again later, or try another job.");
  // Long dashes are fixed in code. A message that still reads machine-written gets one rewrite under the same rule.
  for (const p of kept) {
    p.message = stripDashes(p.message);
    p.short = stripDashes(p.short);
    p.why = stripDashes(p.why);
    p.attach = stripDashes(p.attach);
    const issues = humanIssues(p.message);
    if (!issues.length) continue;
    try {
      const fix = await call(key, { model: OUTREACH.model, max_tokens: OUTREACH.rewriteMaxTokens, system: HUMAN_RULES, messages: [{ role: "user", content: `Rewrite this message so it no longer has: ${issues.join(", ")}. Keep every fact, number and link exactly. Same length or shorter. Return only the message.\n\n${p.message}` }] }, fetcher);
      used.input += fix.usage?.input_tokens ?? 0;
      used.output += fix.usage?.output_tokens ?? 0;
      const better = stripDashes(textOf(fix).trim());
      if (better.length > 40 && humanIssues(better).length < issues.length) p.message = better;
    } catch { /* the first draft stands */ }
  }
  const price = OUTREACH.pricesPerMillion;
  return { people: kept, usd: Math.round(((used.input * price.input + used.output * price.output) / 1_000_000 + used.searches * OUTREACH.searchUsd) * 10_000) / 10_000 };
}

export function loadOutreach(file = PATHS.outreach): z.infer<typeof OutreachFile> {
  if (!existsSync(file)) return OutreachFile.parse({});
  try {
    return OutreachFile.parse(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    // A file that cannot be read is an empty one: the job is researched again.
    return OutreachFile.parse({});
  }
}

/** The stored result for a job, or a fresh one. A stored result is reused unless `fresh` is set. */
export async function outreachFor(entry: QueueEntry, profile: Profile, opts: { fresh?: boolean; key?: string | undefined; fetcher?: Fetcher; file?: string; now?: () => Date } = {}): Promise<{ result: Outreach; reused: boolean }> {
  const file = opts.file ?? PATHS.outreach;
  const have = loadOutreach(file).jobs[entry.job.id];
  if (have && !opts.fresh) return { result: have, reused: true };
  const found = await research(entry, profile, { key: opts.key, ...(opts.fetcher ? { fetcher: opts.fetcher } : {}) });
  const result: Outreach = { people: found.people, researchedAt: (opts.now ?? (() => new Date()))().toISOString(), usd: found.usd };
  withStore(() => {
    const f = loadOutreach(file);
    f.jobs[entry.job.id] = result;
    writeAtomic(file, JSON.stringify(f, null, 1));
  });
  return { result, reused: false };
}

/** A link to find the person when the search returned no profile for them. */
export function findLink(p: Person, company: string): string {
  if (p.profileUrl) return p.profileUrl;
  const q = encodeURIComponent(`${p.name} ${company}`);
  return { x: `https://x.com/search?q=${q}&f=user`, linkedin: `https://www.linkedin.com/search/results/people/?keywords=${q}`, github: `https://github.com/search?q=${q}&type=users` }[p.channel];
}
