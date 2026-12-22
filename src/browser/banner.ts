/**
 * Cookie banners. Some lay a sheet over the whole page, so no dropdown or button under it can be
 * clicked. They are answered with the choice that allows the least, never with "accept all".
 */
import { BROWSER } from "../config.js";
import { sleep, type Page } from "./cdp.js";
import type { Point } from "./session.js";

/** The choice on a cookie banner that allows the least. */
const DECLINE_COOKIES =
  "^\\s*(?:(?:only |use |accept )?(?:strictly )?(?:necessary|essential)(?: cookies)?(?: only)?|(?:reject|decline|refuse|deny)(?: all)?(?: (?:optional|non-essential|non-necessary|additional))?(?: cookies)?|continue without accepting)\\s*$";

/**
 * Declines the cookie banner when it lies over one of these controls. A page that says nothing
 * about cookies is left alone: "Decline" may be an answer there. True when a banner was answered.
 */
export async function clearBanner(page: Page, selectors: string[]): Promise<boolean> {
  let covered = false;
  for (const s of selectors) if (await page.awj<string>("coveredBy", s)) { covered = true; break; }
  if (!covered || !/cookie/i.test(await page.evaluate<string>("window.__awj.pageText()"))) return false;
  const decline = await page.awj<Point>("clickByText", DECLINE_COOKIES);
  if (!decline.ok || decline.href) return false;
  await page.click(decline.x, decline.y);
  await sleep(BROWSER.pollMs * 3);
  return true;
}
