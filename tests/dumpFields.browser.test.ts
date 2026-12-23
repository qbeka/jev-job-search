/**
 * The field reader in a real Chrome, on the markup of boards whose questions are written in their own way.
 * Skipped without Chrome.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { createServer as netServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Page, sleep, type Target } from "../src/browser/cdp.js";
import { applyFills } from "../src/browser/fill.js";
import { dump, install, shownValues } from "../src/browser/session.js";
import { ProfileSchema } from "../src/profile/schema.js";
import { BROWSER, childEnv } from "../src/config.js";
import { dropProfile } from "./dropProfile.js";

const example = ProfileSchema.parse(JSON.parse(readFileSync(new URL("../data/profile.example.json", import.meta.url), "utf8")));

describe.skipIf(!existsSync(BROWSER.chromePath))("reading a form", () => {
  let chrome: ChildProcess;
  let port = 0;
  let profile = "";
  beforeAll(async () => {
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
    const gone = new Promise<void>((r) => chrome.once("exit", () => r()));
    chrome.kill();
    await Promise.race([gone, sleep(5000)]);
    dropProfile(profile);
  }, 30_000);

  const open = async (html: string) => {
    const t = (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(`data:text/html,${encodeURIComponent(html)}`)}`, { method: "PUT" }).then((r) => r.json())) as Target;
    const page = await Page.attach(t);
    for (let i = 0; i < 100 && !(await page.evaluate<boolean>("document.readyState === 'complete' && !!document.querySelector('input')").catch(() => false)); i++) await sleep(100);
    return page;
  };
  const read = async (html: string) => {
    const page = await open(html);
    const d = await dump(page);
    page.close();
    return d.fields;
  };

  it("sees a required mark that is followed by the word for screen readers", { timeout: 30_000 }, async () => {
    const mark = '<sup aria-hidden="true">*</sup><span>Required</span>';
    const fields = await read(`<form><div><label for="a">First name${mark}</label><input id="a"></div><div><label for="b">Nickname</label><input id="b"></div>
      <fieldset><legend>Which area?${mark}</legend><div><label><input type="checkbox" name="q[]" value="1">Rust</label></div><div><label><input type="checkbox" name="q[]" value="2">Go</label></div></fieldset></form>`);
    expect(fields.map((f) => [f.label, f.required])).toEqual([["First name", true], ["Nickname", false], ["Rust", true], ["Go", true]]);
    expect(fields[3]?.section).toBe("Which area?");
  });

  it("gives both boxes of a yes and no pair their question", { timeout: 30_000 }, async () => {
    const pair = (id: number, q: string) => `<div><div>${q}</div><div><label for="c-${id}-1"><input type="checkbox" id="c-${id}-1" name="c-${id}-1" value="Yes">Yes</label><label for="c-${id}-2"><input type="checkbox" id="c-${id}-2" name="c-${id}-2" value="No">No</label></div></div>`;
    const fields = await read(`<form>${pair(11, "Were you referred?")}${pair(12, "Do you need a visa?*")}</form>`);
    expect(fields.map((f) => [f.section, f.required])).toEqual([["Were you referred?", false], ["Were you referred?", false], ["Do you need a visa?", true], ["Do you need a visa?", true]]);
  });

  it("names a question by its own words when one fieldset holds several", { timeout: 30_000 }, async () => {
    const q = (n: number, words: string) => `<div><label>${words}</label><div><label><input type="radio" name="q${n}" value="y">Yes</label><label><input type="radio" name="q${n}" value="n">No</label></div></div>`;
    const several = await read(`<form><fieldset><legend>3. Questions</legend>${q(1, "Can you commute?*")}${q(2, "May you work here?*")}</fieldset></form>`);
    expect(several.map((f) => [f.label, f.required])).toEqual([["Can you commute?", true], ["May you work here?", true]]);
    const one = await read(`<form><fieldset><legend>Can you commute?</legend><label><input type="radio" name="q" value="y">Yes</label><label><input type="radio" name="q" value="n">No</label></fieldset></form>`);
    expect(one[0]?.label).toBe("Can you commute?");
  });

  it("reads the choices of a dropdown drawn by an older React", { timeout: 30_000 }, async () => {
    const page = await open(`<input id="g" role="combobox"><script>document.getElementById("g").__reactInternalInstance$1 = { return: null, memoizedProps: { selectOption() {}, options: [{ label: "Yes" }, { label: "No" }] } };</script>`);
    await install(page);
    expect(await page.awj("reactOptions", "#g")).toEqual(["Yes", "No"]);
    page.close();
  });

  it("knows an upload box that took the file and drew itself an empty input", { timeout: 30_000 }, async () => {
    const page = await open(`<div><div><b>cv.pdf</b><p><input type="file" id="a"></p></div><div><p><input type="file" id="b"></p></div></div>`);
    await install(page);
    expect([await page.awj("holdsFile", "#a", "cv.pdf"), await page.awj("holdsFile", "#b", "cv.pdf")]).toEqual([true, false]);
    page.close();
  });

  /** A sheet over the whole form with a cookie notice on it, as Workable shows it once the page has settled. */
  const SHEET = `<div id="sheet" style="position:fixed;inset:0;z-index:9;background:#0008"><div><p>We use cookies</p><button type="button" onclick="document.getElementById('sheet').remove()">Decline all</button></div></div>`;
  it("fills a box under a cookie sheet that came in late", async () => {
    const page = await open(`<form><label for="a">First name *</label><input id="a" required></form>${SHEET}`);
    await install(page);
    const failed = await applyFills(page, [{ selector: "#a", kind: "text", value: "Sam" }], example, { prefer: () => "typed", landed: () => undefined });
    expect(failed).toEqual([]);
    expect(await shownValues(page, ["#a"])).toEqual(["Sam"]);
    page.close();
  }, 30_000);
  it("types the parts of a date that listen only to keys", async () => {
    const keys = `onbeforeinput="event.preventDefault()" onkeydown="if(/^[0-9]$/.test(event.key)){event.preventDefault();this.value=(this.value+event.key).slice(-(+this.dataset.n))}"`;
    const page = await open(`<form><p>Start date</p><input id="m" aria-label="month" data-n="2" ${keys}><input id="y" aria-label="year" data-n="4" ${keys}><script>for (const i of document.querySelectorAll("input")) { let v = ""; Object.defineProperty(i, "_v", { get: () => v }); i.addEventListener("input", () => { i.value = v; }); i.addEventListener("keydown", () => { v = i.value; }); }</script></form>`);
    await install(page);
    const failed = await applyFills(page, [{ selector: "#m", kind: "text", value: "5" }, { selector: "#y", kind: "text", value: "2027" }], example);
    expect(failed).toEqual([]);
    expect(await shownValues(page, ["#m", "#y"])).toEqual(["5", "2027"]);
    page.close();
  }, 30_000);
});
