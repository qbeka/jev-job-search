/**
 * "Which U.S. State or Canadian Province do you reside in?" asked of someone who lives in neither. Many forms
 * offer a choice for that ("Outside the U.S. and Canada"), which is the true answer. One that offers none
 * cannot be sent truthfully by anyone living elsewhere, so the job is let go instead of held for them.
 */
import type { Profile } from "../profile/schema.js";
import type { DumpedField, PlannedField } from "./fields.js";

const US_STATES = new Set("alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada ohio oklahoma oregon pennsylvania tennessee texas utah vermont virginia washington wisconsin wyoming al ak az ar ca co ct de fl ga hi id il in ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy".split(" ")
  .concat("new hampshire", "new jersey", "new mexico", "new york", "north carolina", "north dakota", "rhode island", "south carolina", "south dakota", "west virginia"));
const PROVINCES = new Set(["alberta", "british columbia", "manitoba", "new brunswick", "newfoundland", "newfoundland and labrador", "nova scotia", "ontario", "prince edward island", "quebec", "québec", "saskatchewan", "ab", "bc", "mb", "nb", "nl", "ns", "on", "pe", "qc", "sk"]);

const plain = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/\([^)]*\)/g, " ").replace(/[^\p{L}/ -]+/gu, " ").replace(/\s+/g, " ").trim();
const isState = (o: string) => US_STATES.has(plain(o));
const isProvince = (o: string) => PROVINCES.has(plain(o));

const REGION_WORD = /\b(states?|provinces?)\b/i;
/** Where the person lives now, and not where they would go or may work. */
const LIVES = /\b(reside|residing|residence|live|living|located|based)\b/i;
const NOT_NOW = /\b(relocat\w*|willing|plan|prefer\w*|would|authori[sz]ed|eligible|school|universit\w*|college|birth|licen[sc]e\w*|issued)\b/i;
const BARE = /^\s*(?:u\.?s\.? )?(?:state|province)(?:\s*(?:\/|or|and)\s*(?:state|province|territory|region))?\s*\*?\s*$/i;

/** Choices for someone who lives elsewhere, the plainest first. */
const ELSEWHERE_CHOICES = [
  /\b(outside|international|elsewhere|another country|other country|non[- ]?u\.?s\.?)\b|\bnot (?:currently )?(?:located|based|living|residing|a resident|in)\b/i,
  /^\s*(?:none of (?:the above|these)|not applicable|n\/?a)\s*$/i,
  /^\s*other\b/i,
];

/** How the reason starts when a form cannot be answered from where the person lives. */
export const NO_PLACE = "This form only takes people living in";

/** True for a list question about the state or province a person lives in, whose whole list is worth reading however long it is. */
export const asksRegion = (label: string): boolean => REGION_WORD.test(label) && !NOT_NOW.test(label) && (LIVES.test(label) || BARE.test(label));

/**
 * The answer to such a question for someone whose own state or province the list cannot hold. Null when the
 * list is another kind, or when it covers the country they live in: then it is answered like any other list.
 */
export function regionPlan(f: DumpedField, profile: Profile): PlannedField | null {
  if ((f.kind !== "select" && f.kind !== "combobox" && f.kind !== "radio") || !asksRegion(f.label)) return null;
  const labels = f.options.map((o) => o.label);
  const states = labels.filter(isState).length;
  const provinces = labels.filter(isProvince).length;
  if (states + provinces < 8 || (states + provinces) / labels.length < 0.7) return null;
  const { country, countryCode } = profile.address;
  const us = /^us$/i.test(countryCode) || /united states|^\s*u\.?s\.?a?\.?\s*$/i.test(country);
  const canada = /^ca$/i.test(countryCode) || /\bcanad/i.test(country);
  if (!country.trim() || (us && states) || (canada && provinces)) return null;
  const base = { id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required };
  for (const choice of ELSEWHERE_CHOICES) {
    const o = f.options.find((x) => choice.test(x.label) && !isState(x.label) && !isProvince(x.label));
    if (o) return { ...base, action: "fill", key: "region_elsewhere", value: f.kind === "select" ? o.value : o.label, optionLabel: o.label, confidence: 1, note: "you live outside the places this list names" };
  }
  // A plain "State" box often belongs to a country box, which changes the list: that is for the usual path to settle.
  if (BARE.test(f.label)) return null;
  const where = states && provinces ? "the United States or Canada" : states ? "the United States" : "Canada";
  return { ...base, action: f.required ? "review" : "skip", key: "leave_blank", value: null, optionLabel: null, confidence: 1, note: f.required ? `${NO_PLACE} ${where}, and offers no other choice` : "optional, and the list has no choice for where you live" };
}

/** Why a planned form cannot be sent truthfully from where the person lives, or null. */
export const noPlace = (fields: Pick<PlannedField, "required" | "note">[]): string | null => fields.find((f) => f.required && f.note?.startsWith(NO_PLACE))?.note ?? null;
