/**
 * What a person at a form depends on, in a real Chrome against made-up pages. An agreement box
 * that stays disabled until its text is scrolled to the end is read like any other question. And a
 * form that comes back from the person keeps all they did, with only the rest filled in. And an answer
 * they gave for one posting is what its form holds. Skipped where Chrome is not installed.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createServer as netServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Page, sleep, type Target } from "../src/browser/cdp.js";
import { BROWSER, childEnv } from "../src/config.js";
import type { FieldsDump, FillPlan } from "../src/forms/fields.js";
import type { FillReport } from "../src/browser/report.js";
import type { JevClient } from "../src/jev/client.js";
import type { Job } from "../src/jobs/normalize.js";
import { ProfileSchema, type Profile } from "../src/profile/schema.js";
import { dropProfile } from "./dropProfile.js";

const held = vi.hoisted(() => ({ page: null as unknown, report: null as unknown, plan: null as unknown, asked: [] as string[], drafts: [] as string[], written: [] as string[] }));
// The writer and the memory, each with an answer of its own to everything it is asked.
vi.mock("../src/answers/resolve.js", async (load) => ({
  ...(await load<typeof import("../src/answers/resolve.js")>()),
  resolveOpenFields: async (_p: unknown, _e: unknown, _f: unknown, open: { label: string; selector: string }[]) => (held.written.push(...open.map((f) => f.label)), { verdict: "ready", reason: "", answers: open.map((f) => ({ selector: f.selector, value: "from the writer", reusable: false })) }),
}));
vi.mock("../src/answers/memory.js", async (load) => ({ ...(await load<typeof import("../src/answers/memory.js")>()), saveMemory: () => undefined, recallExact: (_m: unknown, _fp: string, _c: string, open: { label: string; selector: string }[]) => new Map(open.filter((f) => /^City/.test(f.label)).map((f) => [f.selector, { value: "from the memory", reusable: true, source: "same question", from: "Other" }])) }));
vi.mock("../src/browser/session.js", async (load) => ({ ...(await load<typeof import("../src/browser/session.js")>()), pageFor: async () => held.page }));
vi.mock("../src/browser/report.js", async (load) => ({
  ...(await load<typeof import("../src/browser/report.js")>()),
  loadReport: () => held.report,
  saveReport: (r: unknown) => (held.report = r),
  loadPlan: () => held.plan,
  savePlan: (_id: string, dump: unknown, plan: unknown) => (held.plan = { dump, plan }),
}));
// A board with accounts, once the person has signed in: its first page asks for a name and nothing that says "application".
vi.mock("../src/accounts/gate.js", async (load) => ({ ...(await load<typeof import("../src/accounts/gate.js")>()), signedInNow: async (_p: unknown, url: string) => url.endsWith("/inside"), toFirstPage: async () => false }));
vi.mock("../src/knowledge/sites.js", async (load) => ({ ...(await load<typeof import("../src/knowledge/sites.js")>()), notesFor: () => ({ controls: {} }), learn: () => undefined }));
// The mapping stands in for JEV: every box it is shown gets "from the tool", so a box it should not have touched gives itself away.
vi.mock("../src/forms/mapForm.js", async (load) => ({
  ...(await load<typeof import("../src/forms/mapForm.js")>()),
  mapForm: async (_jev: unknown, _profile: unknown, job: { id: string }, d: FieldsDump): Promise<FillPlan> => {
    held.asked.push(...d.fields.map((f) => f.label));
    const fields = d.fields.map((f) => ({ id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required, action: held.drafts.some((l) => f.label.startsWith(l)) ? "draft" : "fill", key: "x", value: f.kind === "checkbox" ? "true" : "from the tool", optionLabel: null, confidence: 1, note: null }));
    const drafts = fields.filter((f) => f.action === "draft").map((f) => ({ ...f, hint: "", maxLength: null, intent: "why" }));
    return { jobId: job.id, url: d.url, fields, fills: fields.filter((f) => f.action === "fill"), drafts, reviews: [], uploads: [], submitSelectors: d.submitSelectors, jevCostUsd: 0 } as unknown as FillPlan;
  },
}));
const { continueJob, keptByPerson, resolveJob } = await import("../src/browser/formRunner.js");
const { blockedReport } = await import("../src/browser/report.js");
const { fillDropdown } = await import("../src/browser/dropdowns.js");
const { dump, install, READ_THROUGH_EXPR } = await import("../src/browser/session.js");

const GATED = `<form><label>Legal name <input name="legal" required></label>
  <div><div id="text" style="height:80px;overflow-y:auto"><p style="height:900px">Voluntary self-identification statement</p></div>
  <label><input type="checkbox" id="agree" name="agree" required disabled> I have read, understand, and agree to the statements above.</label></div>
  <div><div id="other" style="height:80px;overflow-y:auto"><p style="height:900px">A list of offices</p></div>
  <label><input type="checkbox" id="shut" disabled> Relocation package</label></div>
  <button type="submit">Submit</button></form>
  <script>text.addEventListener("scroll", () => { if (text.offsetHeight + text.scrollTop >= text.scrollHeight) setTimeout(() => (agree.disabled = false), 400); });</script>`;
const FORM = `<form onsubmit="return false"><label>First name <input name="first" required></label><label>Preferred name <input name="pref"></label>
  <label>City <input name="city" required></label><label>Why us <textarea name="why" required></textarea></label>
  <label><input type="checkbox" name="texts"> Send me text messages</label><label><input type="checkbox" name="terms" required> I agree to the privacy notice</label>
  <button type="submit">Submit application</button></form>`;

const INSIDE = `<form onsubmit="return false"><label>Given name <input name="given" required></label><label>Family name <input name="family" required></label><button type="submit">Submit</button></form>`;
/** A list whose rows move up one as it is pressed, the first time: the press meant for Male ends on Female. */
const SHIFTS = `<form onsubmit="return false"><div class="field"><label for="g">Gender</label><input id="g" role="combobox" aria-expanded="false" aria-controls="lb" readonly>
  <ul id="lb" role="listbox" hidden style="list-style:none;margin:0;padding:0;position:relative"><li role="option" style="height:30px">Male</li><li role="option" style="height:30px">Female</li><li role="option" style="height:30px">Decline to say</li></ul></div>
  <button type="submit">Submit</button></form><script>let moved = false;
  const show = (on) => { lb.hidden = !on; g.setAttribute("aria-expanded", String(on)); };
  g.addEventListener("click", () => show(lb.hidden));
  lb.addEventListener("mousedown", () => { if (!moved) { moved = true; lb.style.top = "-30px"; } });
  for (const o of lb.children) o.addEventListener("mouseup", () => { g.value = o.textContent; lb.style.top = "0"; show(false); });</script>`;

describe("what the person's hand stays on", () => {
  const f = (label: string, over: Partial<{ kind: string; required: boolean; name: string; section: string }> = {}) => ({ kind: "text", label, required: true, name: "", section: "", ...over });
  it("keeps what shows something and what they cleared on purpose, and leaves the rest open", () => {
    const fields = [f("Name"), f("City"), f("Nickname", { required: false }), f("Brand new", { required: false }), f("Resume", { kind: "file" })];
    const keep = keptByPerson(fields, ["Sam", "", "", "", "resume.pdf"], [{ label: "Nickname" }]);
    expect([...keep]).toEqual(["text|Name", "text|Nickname", "file|Resume"]);
  });
  it("takes one tick as the answer to a whole group of boxes", () => {
    const box = (label: string) => f(label, { kind: "checkbox", name: "where" });
    expect(keptByPerson([box("Toronto"), box("Austin")], ["", "checked"], []).size).toBe(2);
  });
});

describe.skipIf(!existsSync(BROWSER.chromePath))("a form between the person and the tool", () => {
  let chrome: ChildProcess;
  let server: Server;
  let origin = "";
  let port = 0;
  let profile = "";
  const open = async (at: string) => {
    const tab = (await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json()) as Target;
    const page = await Page.attach(tab);
    await page.navigate(origin + at);
    for (let i = 0; i < 40 && !(await page.evaluate<boolean>("!!document.querySelector('button')").catch(() => false)); i++) await sleep(100);
    await install(page);
    return page;
  };

  beforeAll(async () => {
    server = createServer((req, res) => res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><title>Apply</title>${req.url === "/gated" ? GATED : req.url === "/shifts" ? SHIFTS : req.url === "/inside" ? INSIDE : FORM}`));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    port = await new Promise<number>((resolve) => {
      const s = netServer();
      s.listen(0, "127.0.0.1", () => {
        const p = (s.address() as AddressInfo).port;
        s.close(() => resolve(p));
      });
    });
    profile = mkdtempSync(path.join(tmpdir(), "jev-chrome-"));
    chrome = spawn(BROWSER.chromePath, ["--headless=new", `--remote-debugging-port=${port}`, "--remote-debugging-address=127.0.0.1", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "about:blank"], { stdio: "ignore", env: childEnv() });
    for (let i = 0; i < 240; i++) {
      if (await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.ok, () => false)) return;
      await sleep(250);
    }
    throw new Error("headless Chrome did not start");
  }, 90_000);

  afterAll(async () => {
    chrome?.kill();
    await new Promise<void>((r) => server.close(() => r()));
    await sleep(300);
    dropProfile(profile);
  });

  it("reads an agreement box that opens only once its text was scrolled to the end, and ticks nothing", async () => {
    const page = await open("/gated");
    const d = await dump(page);
    const box = d.fields.find((f) => /I have read/.test(f.label));
    expect(box).toMatchObject({ kind: "checkbox", required: true });
    expect(await page.evaluate("agree.checked")).toBe(false);
    // Text beside a box that is shut for another reason is left where it was, and nothing is scrolled twice.
    expect(await page.evaluate("other.scrollTop")).toBe(0);
    await page.evaluate("(text.scrollTop = 0, agree.disabled = true)");
    expect(await page.evaluate(READ_THROUGH_EXPR)).toEqual({ scrolled: 0, shut: 1 });
    page.close();
  }, 60_000);

  it("picks the wanted row even when the list moves under the click", async () => {
    const page = await open("/shifts");
    expect(await fillDropdown(page, "#g", "Male", [])).toMatchObject({ why: null });
    expect(await page.evaluate("[moved, g.value]")).toEqual([true, "Male"]);
    page.close();
  }, 60_000);

  it("takes over a form it never read, once the person has signed in to it", async () => {
    const page = await open("/inside");
    const url = `${origin}/inside`;
    held.plan = null;
    held.report = { ...blockedReport({ id: "j2", company: "Acme", title: "Intern", ats: "workday", url }, "sign in") };
    held.asked = [];
    held.page = page;
    const r = await continueJob({} as JevClient, { email: "a@example.com", phone: {}, address: {}, answers: [], education: [] } as unknown as Profile, { id: "j2", company: "Acme", title: "Intern", ats: "other", url } as unknown as Job);
    expect(held.asked.length).toBe(2);
    expect(r).toMatchObject({ state: "filled", page: 1 });
  }, 60_000);

  it("carries on where the person left off and touches nothing they did", async () => {
    const page = await open("/form");
    const first = await dump(page);
    const label = (words: RegExp) => first.fields.find((f) => words.test(f.label))?.label ?? "";
    held.plan = { dump: first, plan: { fields: [], submitSelectors: first.submitSelectors } };
    held.report = { jobId: "j1", company: "Acme", title: "Intern", ats: "other", url: first.url, state: "filled", reason: null, fields: first.fields.map((f) => ({ label: f.label, required: f.required, action: "fill", shown: "", note: null })), earlier: [], page: 1, jevCostUsd: 0 } as unknown as FillReport;
    held.asked = [];
    held.page = page;
    // The person: types a city, leaves the optional boxes empty, and ticks the notice.
    await page.evaluate(`(() => { const f = document.forms[0]; f.first.value = "Sam"; f.city.value = "Typed by hand"; f.terms.checked = true; })()`);
    const r = await continueJob({} as JevClient, { phone: {}, address: {}, answers: [], education: [] } as unknown as Profile, { id: "j1", company: "Acme", title: "Intern", ats: "other", url: first.url } as unknown as Job);
    expect([...new Set(held.asked)]).toEqual([label(/Why us/)]);
    const again = await Page.attach(((await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Target[]).find((t) => t.url === `${origin}/form`) as Target);
    expect(await again.evaluate("(() => { const f = document.forms[0]; return [f.first.value, f.pref.value, f.city.value, f.why.value, f.texts.checked, f.terms.checked]; })()")).toEqual(["Sam", "", "Typed by hand", "from the tool", false, true]);
    expect(r).toMatchObject({ state: "filled", ready: true, page: 1 });
    // Handed back once more with everything answered: nothing is asked, and the form is ready to send as it stands.
    held.asked = [];
    held.page = again;
    const last = await continueJob({} as JevClient, { phone: {}, address: {}, answers: [], education: [] } as unknown as Profile, { id: "j1", company: "Acme", title: "Intern", ats: "other", url: first.url } as unknown as Job);
    expect(held.asked).toEqual([]);
    expect(last).toMatchObject({ state: "filled", ready: true, page: 1 });
  }, 60_000);

  it("puts the person's own answers on the form above the mapper, the memory and the writer", async () => {
    const profile = ProfileSchema.parse(JSON.parse(readFileSync(new URL("../data/profile.example.json", import.meta.url), "utf8")));
    const job = { id: "j3", company: "Acme", title: "Intern", ats: "other", url: `${origin}/form`, locations: [] } as unknown as Job;
    const fill = async (answers: { question: string; answer: string }[]) => {
      held.report = blockedReport({ id: "j3", company: "Acme", title: "Intern", ats: "other", url: job.url }, "not read before");
      held.written = [];
      held.drafts = ["City", "Why us"];
      const fresh = await open("/form");
      held.page = fresh;
      held.plan = { dump: await dump(fresh), plan: { fields: [] } };
      await continueJob({} as JevClient, profile, job, answers);
      const at = async () => Page.attach(((await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Target[]).find((t) => t.url === job.url) as Target);
      held.page = await at();
      const r = await resolveJob(profile, { job, answers } as never, "j3");
      const page = await at();
      const shown = await page.evaluate("(() => { const f = document.forms[0]; return [f.first.value, f.pref.value, f.city.value, f.why.value, f.texts.checked, f.terms.checked]; })()");
      await fetch(`http://127.0.0.1:${port}/json/close/${((await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Target[]).find((t) => t.url === job.url)?.id}`);
      return { r, shown };
    };
    for (const t of ((await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Target[]).filter((x) => x.url === job.url)) await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`);

    const before = await fill([]);
    expect(before.shown).toEqual(["from the tool", "from the tool", "from the memory", "from the writer", true, true]);
    const after = await fill([{ question: "city *", answer: "Montreal" }, { question: "Why us", answer: "I use it daily" }, { question: "Send me text messages", answer: "No" }]);
    expect(after.shown).toEqual(["from the tool", "from the tool", "Montreal", "I use it daily", false, true]);
    expect(after.r).toMatchObject({ ready: true, reason: null });
    expect(held.written).toEqual([]);
    const gone = await fill([{ question: "Send me text messages", answer: "Sometimes" }, { question: "Shoe size", answer: "9" }]);
    expect(gone.r).toMatchObject({ ready: false, reason: 'Your answer to "Send me text messages" could not go on the form: it is a box to tick, so the answer is yes or no. Your answer to "Shoe size" could not go on the form: the form no longer asks this.' });
    expect(gone.shown).toEqual(["from the tool", "from the tool", "from the memory", "from the writer", false, true]);
  }, 60_000);
});
