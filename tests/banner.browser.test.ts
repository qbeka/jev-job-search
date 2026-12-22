/**
 * Cookie banners in a real Chrome: one that covers the form is declined, never accepted, and a form
 * that has its own "Decline" button and no cookie banner is left alone. Skipped without Chrome.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer as netServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { clearBanner } from "../src/browser/banner.js";
import { Page, sleep, type Target } from "../src/browser/cdp.js";
import { install } from "../src/browser/session.js";
import { BROWSER, childEnv } from "../src/config.js";

const form = `<label>Team <select id="team"><option>Payments</option></select></label>`;
const sheet = (words: string, buttons: string[]) =>
  `<div id="b" style="position:fixed;inset:0;background:#0008"><p>${words}</p>${buttons.map((b) => `<button onclick="document.title='${b}';document.getElementById('b').remove()">${b}</button>`).join("")}</div>`;

describe.skipIf(!existsSync(BROWSER.chromePath))("a cookie banner over a form", () => {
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
    rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }, 30_000);

  const on = async (html: string) => {
    const t = (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(`data:text/html,${encodeURIComponent(html)}`)}`, { method: "PUT" }).then((r) => r.json())) as Target;
    const page = await Page.attach(t);
    // A cold Chrome on a shared Windows machine draws the page late.
    for (let i = 0; i < 100 && !(await page.evaluate<boolean>("document.readyState === 'complete' && !!document.querySelector('#team')").catch(() => false)); i++) await sleep(100);
    await install(page);
    const answered = await clearBanner(page);
    const title = await page.evaluate<string>("document.title");
    page.close();
    return { answered, title };
  };

  it("declines it, and never accepts", { timeout: 30_000 }, async () => {
    expect(await on(form + sheet("We use cookies.", ["Cookies settings", "Accept all", "Decline all"]))).toEqual({ answered: true, title: "Decline all" });
    expect(await on(form + sheet("We use cookies.", ["Accept all", "Only necessary cookies"]))).toEqual({ answered: true, title: "Only necessary cookies" });
  });

  it("leaves the page alone when there is no way to decline, or the button is not the banner's", { timeout: 30_000 }, async () => {
    expect((await on(form + sheet("We use cookies.", ["Accept all"]))).answered).toBe(false);
    expect((await on(form + sheet("Arbitration agreement", ["Agree", "Decline"]))).answered).toBe(false);
    expect((await on(`${form}<p>We use cookies.</p><button>Decline</button>`)).answered).toBe(false);
    expect((await on(`<div><p>We use cookies.</p><form>${form}<button type="button">Decline</button></form></div>`)).answered).toBe(false);
  });
});
