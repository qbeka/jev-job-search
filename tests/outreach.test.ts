import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findLink, candidateBlock, loadOutreach, outreachFor, research, taskFor, type Fetcher } from "../src/outreach/outreach.js";
import { humanIssues, stripDashes } from "../src/outreach/human.js";
import { ProfileSchema } from "../src/profile/schema.js";
import { QueueEntry } from "../src/jobs/queue.js";

const profile = ProfileSchema.parse(JSON.parse(readFileSync("data/profile.example.json", "utf8")));
const entryWith = (status: string): QueueEntry => QueueEntry.parse({
  job: { id: "j1", source: "s", company: "Acme", title: "Engineer", url: "https://acme.example/jobs/1", ats: "x", locations: ["Remote"], postedAt: null, terms: [], sponsorship: "", degrees: [], category: null },
  fit: null, preFilterReason: null, status, statusReason: null, attempts: 0, discoveredAt: "2026-01-01", updatedAt: "2026-01-01", appliedAt: null, notes: null,
});
const MSG = "Hi Sam, I read your post on the build cache. I'm Ada, I built a small compiler and I'm applying for the Engineer role at Acme. Could I send you a two line summary?";
const person = (over: Record<string, unknown> = {}) => ({ name: "Sam Lee", title: "Engineering Manager", why: "Leads the team", channel: "x", profileUrl: "https://x.com/samlee", sourceUrl: "https://acme.example/team/sam", message: MSG, short: "", attach: "", ...over });
const reply = (people: unknown[], urls: string[], extra: Record<string, unknown> = {}) => ({
  content: [{ type: "web_search_tool_result", content: urls.map((url) => ({ url })) }, { type: "text", text: JSON.stringify({ people }) }],
  stop_reason: "end_turn", usage: { input_tokens: 1000, output_tokens: 500, server_tool_use: { web_search_requests: 2 } }, ...extra,
});
const stub = (replies: unknown[]) => {
  const bodies: string[] = [];
  const f = (async (_u: unknown, init?: { body?: string }) => { bodies.push(String(init?.body)); return new Response(JSON.stringify(replies.shift())); }) as unknown as Fetcher;
  return { f, bodies };
};

describe("who is kept", () => {
  it("drops a person whose source page the search never returned", async () => {
    const { f } = stub([reply([person(), person({ name: "Ghost Person", sourceUrl: "https://made.up/page" })], ["https://www.acme.example/team/sam/"])]);
    const r = await research(entryWith("queued"), profile, { key: "k-test-123456", fetcher: f });
    expect(r.people.map((p) => p.name)).toEqual(["Sam Lee"]);
  });
  it("keeps a profile link only when the search returned it", async () => {
    const { f } = stub([reply([person({ profileUrl: "https://x.com/invented" })], ["https://acme.example/team/sam"])]);
    const r = await research(entryWith("queued"), profile, { key: "k-test-123456", fetcher: f });
    expect(r.people[0]?.profileUrl).toBe("");
    expect(findLink(r.people[0]!, "Acme")).toContain("x.com/search");
  });
  it("fails plainly when nobody is confirmed", async () => {
    const { f } = stub([reply([person()], ["https://other.example/"])]);
    await expect(research(entryWith("queued"), profile, { key: "k-test-123456", fetcher: f })).rejects.toThrow(/no one could be confirmed/);
  });
  it("keeps at most one recruiter", async () => {
    const ps = [person({ title: "Recruiter" }), person({ name: "Pat Roe", title: "Talent Partner" }), person({ name: "Lee Moss" })];
    const { f } = stub([reply(ps, ["https://acme.example/team/sam"])]);
    const r = await research(entryWith("queued"), profile, { key: "k-test-123456", fetcher: f });
    expect(r.people.map((p) => p.name)).toEqual(["Sam Lee", "Lee Moss"]);
  });
});

describe("how it reads", () => {
  it("strips long dashes", () => {
    expect(stripDashes("one \u2014 two\u2013three")).toBe("one, two, three");
  });
  it("rewrites a banned phrase once and accepts it only when better", async () => {
    const bad = person({ message: `${MSG} I'm passionate about this work.` });
    const good = `${MSG} I like the work.`;
    const { f, bodies } = stub([reply([bad], ["https://acme.example/team/sam"]), { content: [{ type: "text", text: good }], usage: { input_tokens: 100, output_tokens: 50 } }]);
    const r = await research(entryWith("queued"), profile, { key: "k-test-123456", fetcher: f });
    expect(bodies).toHaveLength(2);
    expect(r.people[0]?.message).toBe(good);
    const worse = stub([reply([bad], ["https://acme.example/team/sam"]), { content: [{ type: "text", text: `${MSG} Passionate and thrilled!` }] }]);
    const r2 = await research(entryWith("queued"), profile, { key: "k-test-123456", fetcher: worse.f });
    expect(r2.people[0]?.message).toBe(bad.message);
    expect(humanIssues(MSG)).toEqual([]);
  });
});

describe("what the model is told", () => {
  it("holds profile facts and no contact details", () => {
    const block = candidateBlock(profile);
    expect(block).toContain("Ada Lovelace");
    for (const secret of [profile.email, profile.phone.national, profile.address.line1, profile.dateOfBirth]) expect(block).not.toContain(secret);
  });
  it("says applied only when the queue does", () => {
    expect(taskFor(entryWith("applied"), profile)).toContain("applied: true");
    expect(taskFor(entryWith("queued"), profile)).toContain("applied: false");
  });
});

describe("storing", () => {
  it("persists, reuses without --fresh, and researches again with it", async () => {
    const file = path.join(mkdtempSync(path.join(os.tmpdir(), "jev-out-")), "outreach.json");
    const mk = () => reply([person()], ["https://acme.example/team/sam"]);
    const a = stub([mk()]);
    const first = await outreachFor(entryWith("queued"), profile, { key: "k-test-123456", fetcher: a.f, file });
    expect(first.reused).toBe(false);
    expect(first.result.usd).toBeGreaterThan(0.02);
    expect(existsSync(file)).toBe(true);
    expect(loadOutreach(file).jobs.j1?.people).toHaveLength(1);
    const b = stub([]);
    expect((await outreachFor(entryWith("queued"), profile, { key: "k-test-123456", fetcher: b.f, file })).reused).toBe(true);
    expect(b.bodies).toHaveLength(0);
    const c = stub([mk()]);
    expect((await outreachFor(entryWith("queued"), profile, { key: "k-test-123456", fetcher: c.f, file, fresh: true })).reused).toBe(false);
  });
  it("says what is missing without a key", async () => {
    const saved = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      await expect(research(entryWith("queued"), profile)).rejects.toThrow(/ANTHROPIC_API_KEY is not set/);
    } finally {
      if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved;
    }
  });
});
