/**
 * Cookie banners. Some lay a sheet over the whole page, so no dropdown or button under it can be
 * clicked. They are answered with the choice that allows the least, never with "accept all".
 */
import { BROWSER } from "../config.js";
import { sleep, type Page } from "./cdp.js";

/** The choice on a cookie banner that allows the least. */
const DECLINE_COOKIES =
  "^\\s*(?:(?:only |use |accept )?(?:strictly )?(?:necessary|essential)(?: cookies)?(?: only)?|(?:reject|decline|refuse|deny)(?: all)?(?: (?:optional|non-essential|non-necessary|additional))?(?: cookies)?|continue without accepting)\\s*$";

/** Declines the page's cookie banner when it has one with a way to say no. True when a banner was answered. */
export async function clearBanner(page: Page): Promise<boolean> {
  if (!(await page.awj<boolean>("declineCookies", DECLINE_COOKIES))) return false;
  await sleep(BROWSER.pollMs * 3);
  return true;
}
