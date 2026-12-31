/**
 * Pure-code filters that run before JEV so the model never sees a job we
 * would refuse anyway. Each returns a reason string or null. The reasons
 * end up in the CSV so a skipped job is explainable.
 */
import { DISCOVER } from "../config.js";
import { ageDays, hostIs, type Job } from "./normalize.js";
import { isWalled } from "./walled.js";
import { isSeniorTitle } from "./early.js";
import { postingCountries } from "./countries.js";
import { CA_PROVINCE, CA_PROVINCE_NAME, US_CITY, US_STATE, US_STATE_NAME } from "./places.js";

export { CA_CITY, CA_PROVINCE_CODE, CA_PROVINCE_NAME, US_CITY, US_STATE_CODE, US_STATE_NAME } from "./places.js";

export const NON_SOFTWARE_TITLE =
  /\b(hardware|mechanical|electrical|civil|chemical|aerospace|manufacturing|industrial|process|structural|rf|asic|fpga|pcb|silicon|analog|mixed[- ]signal|product manager|program manager|project manager|technical program|product design|ux|ui designer|graphic|marketing|sales|business growth|business development|talent acquisition|activation manager|customer (?:support|success|service|experience)|cad|recruit|finance intern|accounting|legal|hr |human resources|supply chain|operations analyst|business analyst|data scientist|data science|data analyst|quant|trading|research scientist|phd|postdoc|technician|physical|optics|photonics|materials|biomed|clinical|nurse|teacher|hvac|brand manager|asm\W+am|client servicing|people partner|tax trainee|marketer)\b/i;

/** A title that matches NON_SOFTWARE_TITLE is rescued when it also says one of these. */
const SOFTWARE_TITLE = /software|developer|programm|full[- ]stack|backend|frontend|front[- ]end|back[- ]end|\bswe\b|web engineer|mobile engineer|platform engineer/i;

const FRENCH_TITLE = /\b(stagiaire|technicien|développeur|developpeur|ingénieur|ingenieur|stage\b|alternance|poste)\b/i;

export type LocationTier = "vancouver" | "canada" | "remote" | "us" | "international" | "unclear";

/**
 * Whether the locations are written like Canada's and like America's. "IN - Bangalore, India" holds a state's code and
 * "Los Angeles, CA (On-site)" a province's, so where the countries can be read, those decide.
 */
function northAmerica(locations: string[]): { canada: boolean; us: boolean; vancouver: boolean } {
  const all = locations.join(" | ");
  const { countries } = postingCountries(locations);
  const may = (c: string) => !countries.length || countries.includes(c);
  return {
    vancouver: may("Canada") && /vancouver|burnaby|richmond, bc|surrey, bc/i.test(all),
    canada: may("Canada") && (CA_PROVINCE.test(all) || CA_PROVINCE_NAME.test(all)),
    us: may("United States") && (US_STATE.test(all) || US_STATE_NAME.test(all) || US_CITY.test(all)),
  };
}

/** The country a posting's locations name, when one of them does: "San Francisco, Remote" is the United States, "KOHO (CAN), Remote" is Canada. */
export function countryOfLocations(locations: string[]): "Canada" | "United States" | null {
  const { canada, us } = northAmerica(locations);
  return canada || /\bCAN\b/.test(locations.join(" | ")) ? "Canada" : us ? "United States" : null;
}

export function locationTier(locations: string[]): LocationTier {
  const all = locations.join(" | ");
  const { vancouver, canada, us } = northAmerica(locations);
  if (vancouver) return "vancouver";
  if (canada) return "canada";
  if (/remote/i.test(all) && !/remote.*(us|united states|usa)\b/i.test(all)) return "remote";
  if (us) return "us";
  if (/remote/i.test(all)) return "remote";
  if (all.trim() === "") return "unclear";
  return "international";
}

/** us: the candidate's standing in the United States. A candidate who may work there without sponsorship, now and later, is not ruled out by "no sponsorship". */
export function preFilter(
  job: Job,
  now = new Date(),
  walled: (url: string) => boolean = isWalled,
  us: { authorized: boolean; citizen: boolean } = { authorized: false, citizen: false },
  maxAgeDays: number = DISCOVER.maxAgeDays,
  /** True for a job on an account board where the person has an account, or let the tool make one. */
  mayApplyWithAccount: (url: string) => boolean = () => false,
): string | null {
  if (job.ats === "workday" && !mayApplyWithAccount(job.url)) return "workday (needs an account per company)";
  if (job.ats === "taleo" || job.ats === "oracle" || job.ats === "successfactors" || job.ats === "icims" || job.ats === "amazon") {
    return `${job.ats} (needs an account)`;
  }
  if (walled(job.url)) return "careers site needs an account";
  if ((DISCOVER.unreadableAts as readonly string[]).includes(job.ats)) return `${job.ats} (its form cannot be read yet)`;
  let site = "";
  try { site = new URL(job.url).hostname.toLowerCase(); } catch { /* no usable link */ }
  const unreadable = site ? DISCOVER.unreadableHosts.find((h) => hostIs(site, h)) : undefined;
  if (unreadable) return `${unreadable} (its form cannot be filled yet)`;
  const age = ageDays(job, now);
  if (age !== null && age > maxAgeDays) return `posted ${age} days ago`;
  if (NON_SOFTWARE_TITLE.test(job.title) && !SOFTWARE_TITLE.test(job.title)) {
    return "title is not a software role";
  }
  if (isSeniorTitle(job.title)) return "a senior role";
  if (FRENCH_TITLE.test(job.title)) return "non-English posting";
  if (job.degrees.length && !job.degrees.some((d) => /bachelor|associate|bootcamp|certificate/i.test(d))) {
    return "advanced degree required";
  }
  const tier = locationTier(job.locations);
  if (tier === "us" && job.sponsorship === "none" && !us.authorized) return "US role, no sponsorship";
  if (tier === "us" && job.sponsorship === "citizenship" && !us.citizen) return "US citizenship required";
  if (/\bunpaid\b|volunteer/i.test(job.title)) return "unpaid";
  return null;
}
