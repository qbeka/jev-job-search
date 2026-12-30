/**
 * Pure-code filters that run before JEV so the model never sees a job we
 * would refuse anyway. Each returns a reason string or null. The reasons
 * end up in the CSV so a skipped job is explainable.
 */
import { DISCOVER } from "../config.js";
import { ageDays, hostIs, type Job } from "./normalize.js";
import { isWalled } from "./walled.js";
import { isSeniorTitle } from "./early.js";

export const NON_SOFTWARE_TITLE =
  /\b(hardware|mechanical|electrical|civil|chemical|aerospace|manufacturing|industrial|process|structural|rf|asic|fpga|pcb|silicon|analog|mixed[- ]signal|product manager|program manager|project manager|technical program|product design|ux|ui designer|graphic|marketing|sales|business growth|business development|talent acquisition|activation manager|customer (?:support|success|service|experience)|cad|recruit|finance intern|accounting|legal|hr |human resources|supply chain|operations analyst|business analyst|data scientist|data science|data analyst|quant|trading|research scientist|phd|postdoc|technician|physical|optics|photonics|materials|biomed|clinical|nurse|teacher|hvac|brand manager|asm\W+am|client servicing|people partner|tax trainee|marketer)\b/i;

/** A title that matches NON_SOFTWARE_TITLE is rescued when it also says one of these. */
const SOFTWARE_TITLE = /software|developer|programm|full[- ]stack|backend|frontend|front[- ]end|back[- ]end|\bswe\b|web engineer|mobile engineer|platform engineer/i;

const FRENCH_TITLE = /\b(stagiaire|technicien|développeur|developpeur|ingénieur|ingenieur|stage\b|alternance|poste)\b/i;

/** Postal codes, city names and written-out names, also used to place a location by its parts (countries.ts). */
export const US_STATE_CODE = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR".split(" "));
export const CA_PROVINCE_CODE = new Set("AB BC MB NB NL NS NT NU ON PE QC SK YT".split(" "));
export const CA_CITY = /\b(?:toronto|vancouver|montr[eé]al|calgary|edmonton|ottawa|waterloo|kitchener|victoria|winnipeg|halifax|qu[eé]bec|mississauga|burnaby|markham|brampton|oakville|guelph|kanata|gatineau|laval|saskatoon|regina|fredericton|moncton|st\.? john['’]s|charlottetown|richmond hill|sherbrooke)(?!\p{L})/iu;
const US_STATE = /\b(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b/;
export const US_CITY = /united states|\bUSA?\b|\bSF\b|\bNYC\b|\bLA\b|new york|san francisco|south san francisco|seattle|austin|boston|chicago|los angeles|bay area|palo alto|menlo park|mountain view|sunnyvale|san jose|redwood city|san mateo|santa clara|cupertino|oakland|berkeley|denver|atlanta|dallas|houston|miami|washington|arlington|bellevue|redmond|kirkland|portland|phoenix|philadelphia|pittsburgh|detroit|minneapolis|salt lake|las vegas|san diego|irvine|raleigh|durham|charlotte|nashville|columbus|cambridge, ma|jersey city|brooklyn|manhattan/i;
const CA_PROVINCE = /\b(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)\b|\bCanada\b|Toronto|Vancouver|Montreal|Montréal|Calgary|Edmonton|Ottawa|Waterloo|Kitchener|Victoria|Winnipeg|Halifax|Québec|Quebec|Mississauga|Burnaby|Markham/i;

/** States and provinces written out: "North Carolina", "Fort Worth, Texas". Georgia is left to its cities, since it is also a country. */
export const US_STATE_NAME = /\b(alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|west virginia|wisconsin|wyoming)\b/i;
export const CA_PROVINCE_NAME = /\b(alberta|british columbia|manitoba|new brunswick|newfoundland|nova scotia|ontario(?!,? (?:ca|california)\b)|prince edward island|saskatchewan)\b/i;

export type LocationTier = "vancouver" | "canada" | "remote" | "us" | "international" | "unclear";

/** The country a posting's locations name, when one of them does: "San Francisco, Remote" is the United States, "KOHO (CAN), Remote" is Canada. */
export function countryOfLocations(locations: string[]): "Canada" | "United States" | null {
  const all = locations.join(" | ");
  if (CA_PROVINCE.test(all) || CA_PROVINCE_NAME.test(all) || /\bCAN\b/.test(all)) return "Canada";
  if (US_STATE.test(all) || US_STATE_NAME.test(all) || US_CITY.test(all)) return "United States";
  return null;
}

export function locationTier(locations: string[]): LocationTier {
  const all = locations.join(" | ");
  if (/vancouver|burnaby|richmond, bc|surrey, bc/i.test(all)) return "vancouver";
  if (CA_PROVINCE.test(all) || CA_PROVINCE_NAME.test(all)) return "canada";
  if (/remote/i.test(all) && !/remote.*(us|united states|usa)\b/i.test(all)) return "remote";
  if (US_STATE.test(all) || US_STATE_NAME.test(all) || US_CITY.test(all)) return "us";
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
