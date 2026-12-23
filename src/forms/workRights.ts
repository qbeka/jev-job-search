/**
 * Questions about the right to work: which country one means, what it asks, and what is true for this candidate.
 *
 * The profile says where the candidate may work. Everything here only reads: the question's words, the posting's
 * places, and an option's words. An answer is given only when it follows. A question that can be read two ways, or
 * a country that cannot be told, gives no answer unless every reading gives the same one, and then the person is asked.
 */
import { COUNTRIES, EU, countriesIn, countriesNamed, countriesRequired, countriesOfPosting, mayWorkByCitizenship, mayWorkUnlisted, normalizeCountry, postingCountries, regionsNamed } from "../jobs/countries.js";
import { CA_PROVINCE_NAME, US_CITY, US_STATE_NAME } from "../jobs/hardFilters.js";
import type { Job } from "../jobs/normalize.js";
import { sponsorshipLater, type Profile } from "../profile/schema.js";
import type { DumpedField } from "./fields.js";

export type YesNo = "Yes" | "No";
type Asked = Pick<DumpedField, "label" | "section" | "hint" | "kind">;
/** The other fields of the form: when one names the country and the question at hand does not, that is the country meant. */
export type FormFields = Pick<DumpedField, "label" | "section">[];

/**
 * Where the candidate stands in one country.
 * free: may work there and will need no sponsor. later: may work there now, and will need one.
 * may: may work there now, and what the profile says about later is at odds with itself.
 * none: needs a sponsor to work there. unknown: the profile does not settle it.
 */
export type Standing = "free" | "later" | "may" | "none" | "unknown";

const has = (list: string[], country: string) => list.some((c) => normalizeCountry(c) === country);
/** A visa or permit that runs out, named where the candidate describes their own status. */
const TEMPORARY = /\b(?:OPT|CPT|F-?1|J-?1|H-?1-?B|H-?4|L-?1|EAD|PGWP|student visa|graduate visa|post[- ]graduat\w+ work permit)\b/;

export function standingIn(profile: Profile, countryName: string): Standing {
  const country = normalizeCountry(countryName);
  const { authorizedCountries, citizenships, statement, requiresSponsorshipElsewhere } = profile.workAuthorization;
  const citizen = has(citizenships, country);
  const later = sponsorshipLater(profile);
  // A citizen who is also listed as needing a sponsor there: one of the two is a slip, and only they know which.
  if (has(later, country)) return citizen ? "may" : "later";
  if (citizen) return "free";
  if (has(authorizedCountries, country)) return country === "United States" && TEMPORARY.test(statement) ? "may" : "free";
  if (mayWorkByCitizenship(country, citizenships)) return "free";
  if (mayWorkUnlisted(country, [...authorizedCountries, ...later]) || mayWorkUnlisted(country, citizenships)) return "unknown";
  return requiresSponsorshipElsewhere ? "none" : "unknown";
}

/* ---------- what the question asks ---------- */

const WORK = "(?:\\w+ ){0,4}?(?:work|be (?:legally |lawfully )?employed|(?:take up|begin|start|commence|accept|continue|undertake)(?: \\w+)? employment)\\b";
const MAY_WORK = new RegExp([
  `\\b(?:authori[sz]ed|authori[sz]ation|eligible|eligibility|entitled|entitlement|permitted|allowed|permission|rights?|(?:legally|lawfully) able|clearance|unable|ineligible)\\b[^.?;]{0,45}?\\bto ${WORK}`,
  "\\b(?:authori[sz]ed|authori[sz]ation|eligible|eligibility|entitled|permitted|permission) for (?:\\w+ ){0,3}(?:work|employment)\\b",
  "\\b(?:work|employment|immigration)[- ](?:authori[sz]ation|authori[sz]ed|eligibility|eligible|rights?|permission)\\b|\\bworking rights\\b",
  "\\b(?:legally|lawfully) (?:work|be employed|employed)\\b|\\bright[- ]to[- ]work\\b|\\bwork (?:legally|lawfully)\\b",
].join("|"), "i");
/** Working in a certain way, which is no question of rights: "Are you able to work from home?" */
const WAY_OF_WORKING = /\bwork (?:\w+ ){0,2}?(?:from home|on-?\s?site|remotely|weekends?|nights?|evenings?|overtime|shifts?|holidays|in[- ](?:the |our |an )?(?:office|person))\b/i;
const PERMIT = /\b(?:work(?:ing)?|employment|residence|immigration|valid|open)[- ](?:visa|permit|pass)\b|\bvisa\b|\bwork permit\b|\bpermit to work\b/i;
const SPONSOR = /spons?or|\bimmigration[- ](?:related )?(?:support|assistance|help|petition)|\bemployment-based petition/i;
/** What a person may need: a sponsor, a visa, a permit, an authorization the employer has to arrange. */
const THING = "(?:spons?or\\w*|visas?|(?:work|employment) (?:permit|authori[sz]ation)|permit|authori[sz]ation to work|immigration[- ](?:related )?(?:support|assistance|help)|petitions?)";
const NEEDS = new RegExp(`\\b(?:requir(?:e|es|ing|ed)|need(?:s|ing|ed)?|seek(?:ing)?|request(?:ing)?|want(?:ing)?|depend(?:ent)? on|rely on)\\b[^.?;]{0,90}?${THING}|\\b${THING}\\b[^.?;]{0,40}\\b(?:required|needed|necessary)\\b`, "i");
const NOW = /\b(?:now|current(?:ly)?|presently|at present|today|at (?:this|the) (?:time|moment)|as of)\b/i;
const EVER = /\b(?:future|will|would|ever|later|eventually|continue|continuing|maintain|extend|renew|at any (?:time|point)|sometime|if hired|going forward|or not now)\b/i;
const FUTURE_WORDS = /\b(?:future|ever|later|at any (?:time|point)|sometime|going forward)\b/i;
const NOT = /\b(?:not|never|no longer|unable|cannot|can['’]?t|don['’]?t|won['’]?t|doesn['’]?t|isn['’]?t|aren['’]?t|wouldn['’]?t|without|no|lack|neither|nor|free (?:of|from)|ineligible|unauthori[sz]ed)\b/gi;
const WITHOUT = /\b(?:without|no|not|never|free (?:of|from)|don['’]?t|won['’]?t)\b[^.?;]{0,60}?(?:spons?or|immigration[- ](?:related )?(?:support|assistance|help)|\bvisas?\b|\bpermit\b|(?:employer|company) (?:support|assistance))|\bindependent(?:ly)? of\b[^.?;]{0,20}spons?or|\bspons?orship[- ]free\b/i;
const CITIZEN = /\b(?:citizens?|citizenship|nationals?|permanent residen(?:t|ts|ce|cy)|green card|u\.?s\.? persons?)\b/i;
const ASKS = /^(?:\W*(?:and|or|but|also|if (?:so|yes|no|not)|in the future|at the moment|currently|as of [^,]{1,25}|(?:for|to) [^,]{1,40}),?\s+)*(?:are|is|do|does|did|will|would|can|could|have|has|may|might|am|should)\b/i;
/** A follow-up to another question, or one that wants words: no yes or no of the profile's answers it. */
const FOLLOW_UP = /^\W*(?:\[?optional\]?\W*)?if (?:yes|no|so|not|applicable|you (?!are a foreign))|\bplease (?:note|specify|share|provide|explain|describe|list|identify|elaborate|clarify|indicate which)\b/i;
const OPEN = /^\W*(?:what|which|when|how|why|where|who|in which|under which|describe|explain|list|provide)\b|\b(?:type|kind|status) of (?:visa|spons|work|permit)|\bvisa (?:type|status|information|details|category|expir\w*)|\b(?:expir(?:y|es|ation)|expire)\b|\bauthori[sz]ation (?:status|type|details)\b|\b(?:right to work|immigration|citizenship) status\b/i;
/** "Select No if you need a sponsor" changes what yes and no mean. */
const INSTRUCTS = /\b(?:select|answer|choose|check|mark|tick|put|enter|say|respond|indicate|pick|click|reply|write|type)\b[^.?]{0,25}\b["'“‘]?(?:yes|no)\b["'”’]?|\b(?:yes|no)["'”’]?\s*(?:=|means|if\b|when\b|indicates)/i;
/** Asks whether the person accepts a rule, not whether it is true of them. */
const ACCEPTS = /\b(?:understand|acknowledge|aware|agree|accept|okay|ok with|comfortable|happy|fine with|willing|proceed|still (?:wish|want|interested)|read)\b/i;
const ACCEPTS_FIRST = /^\W*(?:do|are|have|can|will|would) you (?:\w+ )?(?:understand|acknowledge|aware|agree|accept|okay|ok|comfortable|happy|fine|proceed|still|read)\b/i;
const ABOUT_OTHERS = /\b(?:spouse|partner|dependents?|dependants?|family|child(?:ren)?|relatives?)\b/i;
const PAST = /\b(?:have you (?:ever|previously)|did you|were you|had you|been (?:sponsored|denied|refused)|previously|in the past)\b/i;
const YOU = /\b(?:you|your|yourself|i|i'm|i’m|my|me|candidate|candidates|applicant|applicants)\b/i;
const LASTING = /\b(?:permanent(?:ly)?|indefinite(?:ly)?|unlimited)\b/i;
const NO_LIMITS = /\bunrestricted\b|\bwithout (?:any )?(?:restrictions?|limitations?)\b|\bno restrictions?\b|\bany employer\b|\bongoing basis\b|\bfull duration\b|\bentire duration\b|\bminimum of \d|\bat least \d/i;

/** What the candidate is, for one reading of a question: null when it does not follow. */
type Facts = { standing: Standing; citizen: boolean; livesThere: boolean; resident: boolean };
type Reading = (f: Facts) => YesNo | null;
const yes = (b: boolean): YesNo => (b ? "Yes" : "No");
const flip = (v: YesNo | null): YesNo | null => (v === null ? null : yes(v === "No"));
const HOLD: Reading = () => null;

const canWork = (f: Facts): YesNo | null => (f.standing === "unknown" ? null : yes(f.standing !== "none"));
const needsSponsor = (f: Facts): YesNo | null => (f.standing === "free" ? "No" : f.standing === "none" || f.standing === "later" ? "Yes" : null);

const negations = (s: string) => (s.match(NOT) ?? []).length;

/** "And" and "or" inside one thought, which add no second condition. */
const IDIOMS = /\b(?:live|reside|stay|enter|remain) and work\b|\bwork and (?:live|reside|stay|remain)\b|\b(?:legally|permanent|unrestricted|authori[sz]ed|eligible|visa|full|unlimited|indefinite) and (?:legally|permanent|unrestricted|authori[sz]ed|eligible|immigration|lawfully|unlimited|indefinite)\b|\band (?:in|at|for|throughout|during|then|(?:the )?\p{Lu}\p{L}+)\b|\band (?:(?:do|will|would|can) )?(?:not|never|don't|won't|without)\b[^.?;]{0,40}\b(?:require|need|spons)|\band\/or\b|\b(?:now|currently|today|begin|start|obtain|maintain) and\b/gu;
/** A second condition the profile does not speak to: "authorized to work in Portugal and holding a tax number". */
const ALSO = /\b(?:and|as well as|while|provided|plus)\b/i;
/** Another way to say yes: "or able to obtain it". */
const OR_ELSE = /\bor\b (?:\w+ ){0,2}?(?:willing|able to|could|can|plan|planning|expect|in the process|obtain|get|applying|applied|relocat\w*|(?:be|become) (?:authori|eligib)\w*|eligible (?:for|to obtain|to receive|to get))\b/i;
/** Getting a right is not having it. */
const OBTAIN = /\b(?:obtain|acquire|secure|gain|get|getting|obtaining|(?:apply(?:ing)?|applied) for (?:\w+ ){0,3}?(?:visas?|permits?|authori[sz]ation|status)|qualify|pending|in the process|petition)\b/i;

/** Words that may stand between "you" and what is asked of them without changing it. */
const SMALL_WORDS = new RegExp(`^(?:${[
  "now|currently|presently|today|already|still|also|or|and|and/or|if|so|when|will|would|do|does|are|be|being|is|have|has|had|hold|possess|got|been|get|i|you|to|at|as|of|by|for|on|in|the|a|an|any|all|this|that|then|date|time|point|moment|present|some|sometime|any(?:time|where)|every|ever|later|eventually|future|near|foreseeable|soon|next|years?|months?|hired|offered|employed|selected",
  "legally|lawfully|fully|otherwise|personally|both|either|legal|lawful|valid|current|existing|necessary|required|appropriate|proper|full|unrestricted|permanent|permanently|unlimited|indefinite|indefinitely|automatic|general|own|work|working|employment|visa|immigration|start|begin|continue|able|company|confirm|certify|declare|attest|am|us|citizen|citizens|permanently|resident|person|persons|green|card|holder|national|authori[sz]ed|eligible|entitled|permitted|allowed|right|rights|authori[sz]ation|permission|not|don't|won't|never|no|longer|without|unable|or not|require|need",
].join("|")})$`, "i");
/** True when the clause says the thing of the person outright: "you", small words, then the thing. */
function saidOf(c: string, at: number): boolean {
  const before = c.slice(0, at);
  const you = [...before.matchAll(/\b(?:you|i|i'm|i've|candidates?|applicants?)\b/gi)].pop();
  if (!you) return !/\byour\b/i.test(before) && !YOU.test(before) && before.split(/\s+/).filter(Boolean).every((w) => SMALL_WORDS.test(w.replace(/[^\w'/-]/g, "") || "a"));
  return before.slice(you.index + you[0].length).split(/[\s,]+/).filter(Boolean).every((w) => SMALL_WORDS.test(w.replace(/[^\w'/-]/g, "") || "a") || countriesNamed(w === w.toLowerCase() ? "" : w).length > 0 || /^(?:United|States|US|UK|EU)$/.test(w));
}
/** A right with a limit on it, or by way of one kind of paper, is a narrower thing than the profile's. */
const NARROWED = /\b(?:only|solely|exclusively|less than|fewer than|no more than|up to|until|limited|restricted|temporar\w*|expires?|expiring|expire)\b|\b(?:on|under|with|via|through|using|by|as) (?:an? |the |your |my )?(?:\w+ ){0,2}?(?:visas?|permits?|OPT|CPT|F-?1|J-?1|H-?1-?B|TN|EAD|student|dependents?|refugee|contractor)\b/i;
/** What a person may need besides, or needs to be told, which is no sponsor. */
const OTHER_NEED = /\b(?:relocation|housing|accommodation|financial|training|disability|information|advice|details|clarification|explanation|guidance|exempt\w*|less|more)\b/i;

const guarded = (c: string, read: Reading): Reading => {
  const also = ALSO.test(c.replace(IDIOMS, " "));
  const orElse = OR_ELSE.test(c);
  return also || orElse ? (f) => { const v = read(f); return (v === "Yes" && also) || (v === "No" && orElse) ? null : v; } : read;
};

function readClause(c: string): Reading | null {
  const read = readOne(c);
  return read && guarded(c, read);
}

/** One clause that asks one thing. Null when it says nothing about the right to work. */
function readOne(c: string): Reading | null {
  const may = MAY_WORK.exec(c);
  const needs = NEEDS.exec(c);
  const without = WITHOUT.exec(c);
  const sponsor = SPONSOR.test(c);
  if (!may && !needs && !sponsor) {
    if (CITIZEN.test(c)) return readCitizen(c);
    if (/\b(?:have|hold|possess|holder|on)\b/i.test(c) && PERMIT.test(c)) return !negations(c) && !PAST.test(c) ? (f) => (f.standing === "none" && !f.livesThere ? "No" : null) : HOLD;
    return null;
  }
  if (PAST.test(c) || ABOUT_OTHERS.test(c)) return HOLD;
  if (/\bspons?or\w*\b/i.test(c) && /\b(?:do|does|will|can|is) (?:we|this|the|our) (?:company|role|position|employer|job)?\b[^?]{0,20}\bspons?or/i.test(c)) return HOLD;
  const nots = negations(c);
  // "Authorized to work without sponsorship", "able to work and do not need a visa".
  if (without && (may || /\b(?:work|employed|employment|start|join)\b/i.test(c.slice(0, without.index))) && !(needs && needs.index < without.index)) {
    if (nots !== 1 || NARROWED.test(c) || OTHER_NEED.test(c) || OBTAIN.test(c) || (may && !saidOf(c, Math.min(may.index, without.index)))) return HOLD;
    const future = FUTURE_WORDS.test(c);
    // Without a visa is more than without a sponsor: a permit of one's own is still one.
    const noPapers = !sponsor && /\bvisas?\b|\bpermit\b/i.test(without[0]);
    return (f) => (f.standing === "free" ? (noPapers && !f.citizen && !f.resident ? null : "Yes") : f.standing === "none" ? "No" : f.standing === "later" && future ? "No" : null);
  }
  if (needs && (!may || needs.index <= may.index)) return !(saidOf(c, needs.index) || /^\W*(?:is|will|would) (?:\w+ ){0,3}spons?orship (?:be )?(?:required|needed|necessary)\b/i.test(c)) || OTHER_NEED.test(c) ? HOLD : readNeeds(c, needs[0], nots, sponsor);
  if (may && needs) return HOLD;
  if (may) {
    if (nots && !(nots === 1 && /\bno restrictions?\b|\bwithout (?:any )?(?:restrictions?|limitations?)\b/i.test(c))) return HOLD;
    const lasting = LASTING.test(c);
    const unlimited = NO_LIMITS.test(c);
    // A sponsor named beside being authorized, in a way none of the readings above knows, or a right still to be had.
    if (sponsor || OBTAIN.test(c) || !saidOf(c, may.index)) return HOLD;
    const narrowed = NARROWED.test(c);
    // "Are you a citizen, or otherwise authorized to work": the citizen may too. "A citizen and authorized" asks more.
    const alsoCitizen = CITIZEN.test(c) && !/\bor\b|,/i.test(c);
    return (f) => {
      if (f.standing === "none") return "No";
      if (narrowed || (alsoCitizen && !f.citizen)) return null;
      if (f.standing === "free") return lasting && !f.citizen && !f.resident ? null : "Yes";
      return lasting || unlimited ? null : canWork(f);
    };
  }
  // "Sponsorship needed?", or a sponsor named in passing.
  if (/\bspons?or(?:ed|ing)? (?:you|me)\b|\b(?:us|we|employer|company)\b[^?]{0,20}\bto (?:\w+ (?:or )?){0,3}spons?or\b/i.test(c)) return readNeeds(c, c, nots, true);
  return HOLD;
}

function readNeeds(c: string, words: string, nots: number, sponsor: boolean): Reading {
  if (nots > 1) return HOLD;
  const future = EVER.test(c);
  const onlyNow = NOW.test(c) && !future;
  const start = /\bto (?:begin|start|commence)\b/i.test(c) && !/\b(?:continue|maintain|future|ever|later)\b/i.test(c);
  // Someone who is no citizen and needs no sponsor may still need a permit of their own.
  const permitOnly = !sponsor && !/\bemployer\b/i.test(c) && /visa|permit|authori[sz]ation/i.test(words);
  const base: Reading = (f) => {
    if (f.standing === "later" && (onlyNow || start || (permitOnly && !FUTURE_WORDS.test(c)))) return null;
    if (permitOnly && f.standing === "free" && !f.citizen && !f.resident) return null;
    return needsSponsor(f);
  };
  return nots ? (f) => flip(base(f)) : base;
}

function readCitizen(c: string): Reading | null {
  // Lists of countries, exceptions to them, and export rules are not about working somewhere.
  if (/\bother than\b|\bany (?:other )?country\b|\bnot included\b|\bsubject to\b|\bfollowing\b|\bmost recent\b|\bsince\b|\bexport\b|\bdual\b|\bafter\b/i.test(c)) return null;
  if (!/\b(?:are|is|am) (?:you|i)\b|\bi['’]m\b|\b(?:do you|i) (?:hold|have)\b|\bproof of\b/i.test(c)) return null;
  if (negations(c) || PAST.test(c)) return HOLD;
  const more = /\bpermanent residen|\bgreen card\b|\bpersons?\b|\brefugee|\basyl|\bresidents?\b/i.test(c);
  const other = /\bstudent\b|\bvisa\b|\bpermit\b|\bpass\b|\brefugee|\basyl|\bpersons?\b|\bprotected\b|\btemporary\b/i.test(c);
  const citizen = /\bcitizen|\bnational/i.test(c) || /\bpersons?\b/i.test(c);
  if (/\band\b/i.test(c.replace(/\band\/or\b/gi, "or")) && more && citizen) return HOLD;
  return (f) => {
    if (citizen && f.citizen) return "Yes";
    if (!more && !other) return "No";
    if (more && f.resident) return "Yes";
    if (f.standing === "none") return other && f.livesThere ? null : "No";
    return f.standing === "later" && !other && !f.livesThere ? null : null;
  };
}

/** Two questions in one sentence: "Are you authorized to work here, or will you need a sponsor?" */
const JOINT = /,?\s*\b(and|or|but)\b\s*,?\s*(?=(?:if not,? )?(?:are|do|does|will|would|can|is|have) (?:you|the)\b)/i;

function readSentence(sentence: string): Reading | null {
  // "I do not now, and will not in the future, need": one refusal, not two that cancel out.
  const s = sentence.replace(/\b(?:do|does)(?: not|n't)(?: (?:now|currently|presently))?,? (?:and|nor|or) (?:i )?(?:will(?: not|n't)?|won't)\b/gi, "will not");
  const joint = JOINT.exec(s);
  if (joint) {
    const left = s.slice(0, joint.index);
    const right = s.slice(joint.index + joint[0].length);
    const a = readClause(left);
    const b = readClause(right);
    // "Do you now, or will you in the future, need a sponsor?" is one question: only one side says what it is about.
    if (a && b && !(NEEDS.test(right) && !MAY_WORK.test(left) && !NEEDS.test(left) && !WITHOUT.test(left))) {
      return joint[1]!.toLowerCase() === "or" ? HOLD : (f) => (a(f) === b(f) ? a(f) : null);
    }
  }
  return readClause(s);
}

export type Question = {
  /** yesno: the profile answers it. open: about the right to work, in words, as a status, or following on another question. */
  kind: "yesno" | "open";
  read: Reading;
  /** The sentences that ask, the part whose country counts. */
  asked: string;
  /** Everything else the field says. */
  around: string;
  /** What it is mostly about, for the rules that tell the two apart. */
  about: "authorization" | "sponsorship" | "citizenship";
};

const tidyText = (s: string) => s
  .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ")
  .replace(/\bU\.\s?S\.\s?A\.?/g, "USA").replace(/\bU\.\s?S\.(?=\W|$)/g, "US").replace(/\bU\.\s?S\b/g, "US").replace(/\bU\.\s?K\.?(?=\W|$)/g, "UK").replace(/\bE\.\s?U\.?(?=\W|$)/g, "EU")
  .replace(/\b(e\.g|i\.e|etc|sec|vs|incl|approx)\./gi, "$1").replace(/\s*&\s*/g, " and ")
  .trim();

/** Words that name the employer, which may hold a country's name ("Bank of America", "Air Canada"). */
function withoutCompany(text: string, company: string): string {
  const name = company.replace(/[,.]?\s*\b(?:inc|llc|ltd|limited|corp|corporation|gmbh|ag|plc|pvt|co)\b\.?/gi, "").trim();
  return name.length > 2 && !COUNTRIES[normalizeCountry(name)] ? text.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "the company") : text;
}

/** What a field asks about the right to work, or null when it asks something else. */
export function questionOf(f: Asked, job: Pick<Job, "company">): Question | null {
  const say = (s: string | undefined) => tidyText(withoutCompany(s ?? "", job.company));
  const label = say(f.label);
  const section = say(f.section);
  const hint = say(f.hint);
  // The question stands in the label; a box or an option that only says "Yes" has it above.
  for (const [text, rest] of [[label, `${section} ${hint}`], [section, `${label} ${hint}`]] as const) {
    if (text === section && (label.includes("?") || label.split(" ").length > 6)) break;
    const q = readText(text, rest);
    if (q) return q;
  }
  return null;
}

function readText(text: string, rest: string): Question | null {
  if (!text) return null;
  const bare = text.replace(/\s*[([][^)\]]*[)\]]/g, " ").replace(/\*+[^*]*\*+/g, " ").replace(/\*/g, " ").replace(/\s+([?.,!])/g, "$1").replace(/\s+/g, " ").trim();
  const topic = (s: string) => (MAY_WORK.test(s) && !(WAY_OF_WORKING.test(s) && !/authori|legal|lawful|\bright/i.test(s))) || NEEDS.test(s) || SPONSOR.test(s) || CITIZEN.test(s) || PERMIT.test(s);
  if (!topic(text)) return null;
  const about = (s: string): Question["about"] => {
    const needs = NEEDS.exec(s);
    const may = MAY_WORK.exec(s);
    if (WITHOUT.test(s) && may) return "authorization";
    if (needs && (!may || needs.index <= may.index)) return "sponsorship";
    return may ? "authorization" : SPONSOR.test(s) ? "sponsorship" : CITIZEN.test(s) ? "citizenship" : "authorization";
  };
  const make = (kind: Question["kind"], read: Reading, asked: string): Question => ({ kind, read, asked, around: `${text.replace(asked, " ")} ${rest}`, about: about(asked) });
  // What a question supposes ("If hired," "If you are a foreign national,") does not change what is true.
  const supposed = /(^|[.?!]\s+)if (?:(?:yes|no|so|not)|(?:you(?:'re| are| were)? )?(?:offered|hired|selected|successful|employed|(?:not )?an? (?:\w+ ){0,2}(?:foreign national|citizen|national))[^,?.]*),?\s+(?=(?:are|is|do|does|will|would|can|could|have|has|may)\b)/gi;
  const sentences = bare.replace(supposed, "$1").split(/(?<=[?!])\s*|(?<=[.;])\s+|:\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
  const asking = sentences.filter((s) => s.endsWith("?") || ASKS.test(s));
  const relevant = asking.filter(topic);
  if (asking.length && !relevant.length) {
    if (asking.some((s) => FOLLOW_UP.test(s))) return make("open", HOLD, bare);
    // "You must be authorized to work in Germany. Does this apply to you?" The answer is about the sentence before it.
    if (!asking.some((s) => /\b(?:this|that|these|above|so)\b/i.test(s) && s.split(" ").length <= 9 && !ACCEPTS.test(s))) return null;
    return make("yesno", HOLD, bare);
  }
  if (!relevant.length) {
    if (FOLLOW_UP.test(bare) && !/\bplease (?:confirm|indicate)\b/i.test(bare)) return make("open", HOLD, bare);
    if (OPEN.test(bare)) return make("open", HOLD, bare);
    if (ACCEPTS.test(bare) && !/\b(?:i am|i'm|you are) (?:\w+ )?(?:authori|eligib|entitl)/i.test(bare)) return null;
    // A heading over a yes and a no: "Sponsorship", "Work authorization (US)", "Visa sponsorship required".
    if (bare.split(" ").length <= 5 && !YOU.test(bare)) {
      const read: Reading | null = WITHOUT.test(bare) ? HOLD : SPONSOR.test(bare) || NEEDS.test(bare) ? needsSponsor : MAY_WORK.test(bare) ? canWork : null;
      return read ? make("yesno", read, bare) : make("open", HOLD, bare);
    }
    // A statement to confirm: "I am authorized to work in Canada", "Please confirm that you are authorized to work in the US".
    const said = sentences.filter((s) => topic(s) && YOU.test(s) && !/\bif\b/i.test(s));
    if (said.length !== 1 || INSTRUCTS.test(`${text} ${rest}`)) return make("yesno", HOLD, bare);
    const read = readSentence(said[0]!);
    return read ? make("yesno", read, said[0]!) : null;
  }
  const asked = relevant.join(" ");
  const open = (s: string) => FOLLOW_UP.test(s) || (OPEN.test(s) && (!ASKS.test(s) || /^\W*(?:what|which|when|how|why|where|who|in which|under which)\b/i.test(s)));
  if (relevant.every(open)) return make("open", HOLD, asked);
  // "Do you understand that we cannot sponsor visas?" is about accepting it, unless it has them say something of themselves.
  if (relevant.every((s) => ACCEPTS_FIRST.test(s) && !/\b(?:that|if|whether) you\b/i.test(s))) return null;
  if (INSTRUCTS.test(`${text} ${rest}`) || relevant.some((s) => ACCEPTS.test(s) || open(s) || !YOU.test(s))) return make("yesno", HOLD, asked);
  const reads = relevant.map(readSentence);
  const known = reads.filter((r): r is Reading => !!r);
  if (!known.length) return null;
  // Several questions in one field have one answer only when it is the same for each.
  return make("yesno", (f) => known.reduce<YesNo | null>((v, r, i) => (i && r(f) !== v ? null : r(f)), null), asked);
}

/* ---------- which country it means ---------- */

const LIVES_THERE = /\b(?:country|place|location|state|region)\b[^.?]{0,25}\byou (?:currently |presently |now |already )?(?:reside|live|are (?:currently |presently |now )?(?:residing|living|located|based|in\b))|\bwhere you (?:currently |presently |now )?(?:reside|live|are (?:currently |presently |now )?(?:residing|living|located|based))\b|\byour (?:current |present )?(?:country|place|location) of (?:current )?residen(?:ce|cy)\b|\b(?:current |present )country of residen(?:ce|cy)\b|\byour (?:current |present )?(?:home |own )?country\b|\byour (?:current|present) location\b|\bapplying from\b/i;
const WILL_LIVE = /\byou (?:will|would|plan to|intend to|wish to|expect to|are going to)(?: \w+)? (?:reside|live|be (?:residing|living|located|based))\b|\brelocat/i;
/** "That country": the one an earlier answer picked, which may be the person's own or one of the posting's. */
const THAT_ONE = /\b(?:that|this|the (?:above|selected|chosen|same|listed|stated|indicated|mentioned)) (?:country|location)\b|\bcountry (?:you )?(?:selected|chosen|chose|listed|stated|indicated|mentioned|above)\b/i;
const NOT_THERE = /\b(?:outside(?: of)?|other than|besides|except|excluding|apart from|any (?:other )?(?:country|location)|every country|all (?:countries|locations)|anywhere|worldwide|globally|other countries|another country|multiple countries)\b/i;
/** Papers only one country gives. */
const US_PAPERS = /\bH-?1-?B\b|\bE-?3 visa\b|\bOPT\b|\bCPT\b|\bSTEM extension\b|\bgreen card\b|\bTN\b|\bF-?1\b|\bEAD\b|\bITAR\b/;

/** The country the person lives in, from the profile's address, named the way the rest of the code names it. */
export function residenceOf(profile: Profile): string | null {
  const { country, countryCode } = profile.address;
  if (/^ca$/i.test(countryCode) || /\bcanad/i.test(country)) return "Canada";
  if (/^us$/i.test(countryCode) || /united states|^\s*u\.?s\.?a?\.?\s*$|\bamerica\b/i.test(country)) return "United States";
  return normalizeCountry(country) || null;
}

/** Cities and states written in a question ("to work in Berlin", "authorized to work in California"). */
function placesIn(text: string): string[] {
  const out = new Set<string>();
  if (US_STATE_NAME.test(text)) out.add("United States");
  if (CA_PROVINCE_NAME.test(text) || /\bOntario\b/.test(text)) out.add("Canada");
  for (const m of text.matchAll(/\b(?:in|within|from|at|to|our|the)\s+((?:\p{Lu}[\p{L}.'-]+)(?:[ ,]+\p{Lu}[\p{L}.'-]+)*)/gu)) if (!/^Georgia$/.test(m[1]!)) countriesIn(m[1]!).forEach((c) => out.add(c));
  return [...out];
}

/** The places a question is about. any: naming either is enough ("the US or Canada"), as opposed to needing one answer for all. */
export type Places = { countries: string[]; regions: string[][]; any: boolean };
const nowhere: Places = { countries: [], regions: [], any: false };
const union = (...lists: string[][]) => [...new Set(lists.flat())];

/** What the posting says about where the job is. */
function placesOfPosting(asked: string, job: Job, form: FormFields): Places {
  const { countries, remoteAnywhere } = postingCountries(job.locations);
  const regions = regionsNamed(job.locations.join(" | "));
  if (countries.length) {
    // "Remote, worldwide" beside an office: the job may be done from anywhere.
    if (remoteAnywhere) return nowhere;
    let all = countries;
    const required = countriesRequired(job.description);
    if (required.some((c) => !all.includes(c))) all = union(all, required);
    // A visa only the United States gives, on a posting that places the job elsewhere but speaks of the United States too.
    if (US_PAPERS.test(asked) && !all.includes("United States") && (!job.description || countriesNamed(job.description).includes("United States") || US_CITY.test(job.description))) all = union(all, ["United States"]);
    return { countries: all, regions, any: false };
  }
  if (regions.length) return { countries: [], regions, any: false };
  // Only "Remote": the form's other questions, the visa this one names, and the posting's own words.
  const siblings = union(...form.map((x) => {
    const text = tidyText(withoutCompany(`${x.label} ${x.section ?? ""}`, job.company));
    return MAY_WORK.test(text) || NEEDS.test(text) || SPONSOR.test(text) ? countriesNamed(text.replace(/[([][^)\]]*[)\]]/g, " ")) : [];
  }));
  return { countries: union(siblings, US_PAPERS.test(asked) ? ["United States"] : [], countriesOfPosting(job.description)), regions: [], any: false };
}

export function placesOf(q: Question, job: Job, profile: Profile, form: FormFields = []): Places {
  const { asked, around } = q;
  if (NOT_THERE.test(asked)) return nowhere;
  const named = countriesNamed(asked);
  const regions = regionsNamed(asked);
  if (named.length || regions.length) return { countries: named, regions, any: /\bor\b|\/|\beither\b/i.test(asked) && !/\bboth\b|\band\b(?!\/or)/i.test(asked) };
  const whole = `${asked} ${around}`;
  const posting = placesOfPosting(whole, job, form);
  const home = residenceOf(profile);
  if (WILL_LIVE.test(asked)) return { ...posting, countries: posting.countries.length && home ? union(posting.countries, [home]) : [] };
  if (LIVES_THERE.test(asked)) return home ? { countries: [home], regions: [], any: false } : nowhere;
  if (/\bcountry of (?:citizenship|origin|nationality|birth)\b/i.test(asked)) return nowhere;
  if (THAT_ONE.test(asked) && !/\bthis (?:country|location)\b/i.test(asked)) {
    // Another question of the form asked for a country: the one they live in, or the one they would work in.
    const picks = form.map((x) => x.label).filter((l) => /\b(?:country|location)\b/i.test(l) && !questionOf({ label: l, section: "", hint: "", kind: "text" }, job));
    const lives = picks.filter((l) => /\b(?:resid\w+|live|living|located|based)\b/i.test(l)).length;
    const works = picks.filter((l) => /\b(?:work|apply\w*|job|role|position)\b/i.test(l)).length;
    if (home && lives && !works) return { countries: [home], regions: [], any: false };
    if (works && !lives) return posting;
  }
  if (THAT_ONE.test(asked) && !/\bthis (?:country|location)\b/i.test(asked)) return posting.countries.length && home ? { ...posting, countries: union(posting.countries, [home]) } : nowhere;
  if (/\bgeorgia\b/i.test(asked) && !(posting.countries.length === 1 && ["United States", "Georgia"].includes(posting.countries[0]!))) return nowhere;
  // A place named in passing counts beside the posting's own: when the two disagree, both have to give the same answer.
  const near = union(placesIn(asked), countriesNamed(around.replace(/\bequal (?:employment )?opportunity\b.*$/i, "")));
  return near.length ? { ...posting, countries: union(posting.countries, near) } : posting;
}

/* ---------- what is true ---------- */

function factsFor(profile: Profile, country: string): Facts {
  const { statement, citizenships } = profile.workAuthorization;
  const own = [statement, ...profile.facts, ...profile.answers.map((a) => `${a.question} ${a.answer}`)].filter((s) => countriesNamed(s).includes(country));
  return {
    standing: standingIn(profile, country),
    citizen: has(citizenships, country),
    livesThere: residenceOf(profile) === country,
    resident: own.some((s) => /\b(?:i am|i'm|i hold|i have|as)\b[^.]{0,40}\b(?:permanent residen(?:t|ce|cy)|green card)\b/i.test(s) && !/\b(?:not|no|never|applying|applied|pending)\b/i.test(s)),
  };
}

const same = <T>(list: (T | null)[]): T | null => (list.length && list[0] !== null && list.every((x) => x === list[0]) ? list[0]! : null);

/** The answer over every place the question may mean. */
function over(places: Places, profile: Profile, value: (f: Facts) => YesNo | null, either: boolean): YesNo | null {
  const { citizenships, authorizedCountries } = profile.workAuthorization;
  const one = (c: string) => value(factsFor(profile, c));
  const region = (list: string[]): YesNo | null => {
    const free: Facts = { standing: "free", citizen: false, livesThere: false, resident: false };
    // "The EU", for someone who may work in all of it.
    if (list === EU && (has(authorizedCountries, "European Union") || has(authorizedCountries, "EU") || citizenships.some((c) => EU.includes(normalizeCountry(c))))) return value(free);
    return same(list.map(one));
  };
  const all = [...places.countries.map(one), ...places.regions.map(region)];
  if (places.any && either && all.includes("Yes")) return "Yes";
  return same(all);
}

export type Truth = { question: Question; places: Places; answer: YesNo | null };

/** What a field asks about the right to work and the true yes or no to it. Null when it asks something else. */
export function truthOf(f: Asked, profile: Profile, job: Job, form: FormFields = []): Truth | null {
  const question = questionOf(f, job);
  if (!question) return null;
  const places = placesOf(question, job, profile, form);
  if (question.kind !== "yesno") return { question, places, answer: null };
  // Part of a country on an export list is not the country.
  if (/\b(?:crimea|donetsk|luhansk)\b/i.test(`${f.label} ${f.section ?? ""}`) && has(profile.workAuthorization.citizenships, "Ukraine")) return { question, places, answer: null };
  // "Do you need a sponsor?" beside a second question about later asks about today only.
  const today = question.about === "sponsorship" && !EVER.test(question.asked) && form.some((x) => x.label !== f.label && SPONSOR.test(x.label) && FUTURE_WORDS.test(x.label));
  const read: Reading = today ? (facts) => (facts.standing === "later" ? null : question.read(facts)) : question.read;
  return { question, places, answer: over(places, profile, read, question.about !== "sponsorship") };
}

/* ---------- what an option says ---------- */

const bareWord = (s: string) => /^\s*(?:yes|no)\s*[.!]?\s*$/i.test(s);
export const polarity = (label: string): YesNo | null => (/^\s*yes\b/i.test(label) ? "Yes" : /^\s*no\b(?! (?:sponsor|visa|need|restriction|longer))/i.test(label) ? "No" : null);
const NOT_APPLICABLE = /^\W*(?:n\/?a|not applicable|none)\W*$/i;
/** A status with a name. Nobody is given one the profile does not mention. */
const PAPERS: [RegExp, RegExp][] = ([
  "H-?1-?B", "OPT", "CPT", "F-?1", "J-?1", "L-?1", "L-?2", "H-?4", "O-?1", "E-?3", "TN", "EAD", "PGWP", "DACA", "TPS", "blue card", "skilled worker", "graduate visa", "student visa", "study permit", "open work permit", "work permit", "refugee", "asyl\\w*", "tier \\d", "working holiday",
].map((s) => [new RegExp(`\\b${s}\\b`, /^[A-Z]/.test(s) ? "" : "i"), new RegExp(`\\b${s}\\b`, "i")]));

/**
 * Whether what an option says is true of the candidate in one country. "No, I will need sponsorship" says two
 * things, and both have to be. Null when it says nothing this can check.
 */
function claimIn(text: string, profile: Profile, country: string, whole: boolean): boolean | null {
  const parts = text
    .replace(/\bnow (?:or|and|nor)(?: (?:at any (?:time|point) )?in the| in)? future\b/gi, "ever")
    .replace(/\bcurrent(?:ly)? (?:or|and|nor)(?: in the)? future\b/gi, "ever")
    .split(/[.;,:]\s+|\s+[-\u2013\u2014]\s+|\bbut\b|\band\b(?!\/or)|\bhowever\b|\bbecause\b|\bas i\b|\bsince\b/i).map((s) => s.trim()).filter(Boolean);
  const said = parts.map((p): boolean | null => {
    // "A citizen or a permanent resident": one of them is enough.
    const either = p.split(/\s+or\s+(?=(?:a|an|i|i'm|have|hold|permanent|green|citizen|national|other\w*)\b)/i);
    if (either.length > 1) {
      const each = either.map((x) => claimPart(x, profile, country));
      return each.includes(true) ? true : each.every((x) => x === false) ? false : null;
    }
    return claimPart(p, profile, country);
  });
  if (said.includes(false)) return false;
  if (whole && said.some((x, i) => x === null && /visa|permit|status|spons|authori|citizen|resident/i.test(parts[i]!))) return null;
  return said.includes(true) ? true : null;
}

function claimPart(p: string, profile: Profile, context: string): boolean | null {
  const named = countriesNamed(p);
  // "Anywhere else": what the profile says of the rest of the world.
  if (/\b(?:elsewhere|anywhere else|other countr|outside|any other)\b/i.test(p)) return null;
  const facts = (named.length ? named : [context]).map((c) => factsFor(profile, c));
  const each = facts.map((f): boolean | null => {
    const nots = negations(p.replace(/^\s*no\b[,\s]*/i, ""));
    const verdicts: (boolean | null)[] = [];
    const free = f.standing === "free";
    const none = f.standing === "none";
    const settled = f.standing !== "unknown";
    const without = WITHOUT.test(p);
    const may = MAY_WORK.test(p) || /\b(?:authori[sz]ed|eligible)\b/i.test(p);
    if (nots > 1 && !(nots === 2 && /\bnot\b.*\bwithout\b/i.test(p))) return null;
    // "Not authorized to work without sponsorship"
    if (nots === 2) return free ? false : none ? true : null;
    if (without) verdicts.push(free ? true : none ? false : f.standing === "later" && !(NOW.test(p) && !/\bever\b|\bfuture\b/i.test(p)) ? false : null);
    else if (SPONSOR.test(p) || NEEDS.test(p)) {
      const permitOnly = !SPONSOR.test(p);
      const future = /\bfuture\b|\blater\b|\beventually\b/i.test(p) && !NOW.test(p);
      verdicts.push(free ? (permitOnly && !f.citizen ? null : false) : none ? true : f.standing === "later" ? (NOW.test(p) && !future ? null : true) : null);
    }
    if (may && !without) {
      const no = nots > 0 || /\bun(?:able|authori[sz]ed)\b/i.test(p);
      verdicts.push(!settled ? null : no ? none : !none && (LASTING.test(p) || NO_LIMITS.test(p)) && !free ? null : !none);
    } else if (may && without) verdicts.push(!settled ? null : !none);
    if (/\bcitizens?(?:hip)?\b|\bnationals?\b/i.test(p)) verdicts.push(nots ? !f.citizen : f.citizen);
    if (/\bpermanent residen|\bgreen card\b|\bpermanent (?:right|visa)|\bindefinite leave\b/i.test(p)) verdicts.push(nots ? (f.resident ? false : none ? true : null) : f.resident ? true : f.citizen || none ? false : null);
    for (const [re, loose] of PAPERS) {
      if (!re.test(p) || without || NEEDS.test(p)) continue;
      const mine = [profile.workAuthorization.statement, ...profile.facts, ...profile.answers.map((a) => a.answer)].some((s) => loose.test(s));
      verdicts.push(nots ? (mine ? null : f.citizen || none ? true : null) : mine ? null : f.citizen || (none && !f.livesThere) ? false : null);
    }
    return verdicts.includes(false) ? false : verdicts.length && verdicts.every((v) => v === true) ? true : null;
  });
  return same(each);
}

/** What an option says of the candidate, over the places the question may mean. */
export function claimOf(text: string, t: Pick<Truth, "places">, profile: Profile, whole = false): boolean | null {
  const said = tidyText(text).replace(/^\s*(?:yes|no)\b\s*[,.:;\u2013\u2014-]*\s*/i, "");
  const countries = union(t.places.countries, ...t.places.regions);
  if (!said || !countries.length) return null;
  return same(countries.map((c) => claimIn(said, profile, c, whole)));
}

/** Names a paper or a status the profile says nothing about. */
function unheardOf(text: string, profile: Profile): boolean {
  const own = [profile.workAuthorization.statement, ...profile.facts, ...profile.answers.map((a) => a.answer)].join(" | ");
  const lasting = /\bpermanent residen\w*|\bgreen card\b|\bindefinite leave\b|\bsettled status\b/i;
  return (PAPERS.some(([re, loose]) => re.test(text) && !loose.test(own)) || (lasting.test(text) && !lasting.test(own))) && !WITHOUT.test(text) && !NEEDS.test(text);
}

/**
 * The one option that is true, when the profile settles it: a plain yes or no, or the only statement that is true
 * while every other is false. Null when none or several could be.
 */
export function trueOption<T extends { label: string }>(options: T[], t: Truth, profile: Profile): T | null {
  const real = options.filter((o) => o.label.trim() && !/^\W*(?:select|choose|please select|pick)\b/i.test(o.label));
  if (t.question.kind === "yesno" && t.answer) {
    const sided = real.filter((o) => polarity(o.label) === t.answer);
    const fits = sided.filter((o) => bareWord(o.label) || claimOf(o.label, t, profile) !== false);
    if (sided.length) {
      if (fits.length === 1) return bareWord(fits[0]!.label) || claimOf(fits[0]!.label, t, profile, true) !== null || !/visa|permit|status|spons|citizen|resident/i.test(fits[0]!.label) ? fits[0]! : null;
      const sure = fits.filter((o) => !bareWord(o.label) && claimOf(o.label, t, profile, true) === true);
      return sure.length === 1 && fits.every((o) => o === sure[0] || claimOf(o.label, t, profile, true) === false) ? sure[0]! : null;
    }
    if (real.some((o) => polarity(o.label))) return null;
  }
  const judged = real.map((o) => claimOf(o.label, t, profile, true));
  return judged.filter((v) => v === true).length === 1 && judged.every((v) => v !== null) ? real[judged.indexOf(true)]! : null;
}

/* ---------- the gate ---------- */

const listed = (names: string[]) => (names.length > 3 ? `${names.slice(0, 3).join(", ")} and more` : names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`);

/** One short question the person can answer, for a form that waits on their right to work. */
export function rightsAsk(t: Truth): string {
  const where = listed(t.places.countries);
  if (!where) return t.places.regions.length ? "In which country would you do this job, and do you need sponsorship there?" : "The posting does not say which country this job is in. Where would you work, and do you need sponsorship there?";
  if (t.places.countries.length > 1) return `This job may be in ${where}, and your answer differs between them. Which one would you work in?`;
  return t.question.about === "sponsorship" ? `Will you need sponsorship to work in ${where}, now or later?` : `Do you have the right to work in ${where}?`;
}

/**
 * Why an answer about the right to work may not go in, or null when it may. A yes or a no has to be the true one,
 * and words beside it must not say anything false. Whoever answered is held to this: JEV, the writer, the memory.
 */
export function refuseRights(t: Truth, value: string, profile: Profile, ownAnswer: string | null): string | null {
  const said = polarity(value);
  const says = `the answer "${value.slice(0, 30)}"`;
  const where = t.places.countries.length === 1 ? t.places.countries[0]! : listed(t.places.countries) || "this job";
  const own = ownAnswer !== null && (polarity(ownAnswer) !== null ? polarity(ownAnswer) === said : ownAnswer.trim().toLowerCase() === value.trim().toLowerCase());
  const claim = claimOf(value, t, profile);
  const quoted = profile.workAuthorization.statement.toLowerCase().includes(value.trim().toLowerCase()) && value.trim().length > 12;
  if (claim === false && !quoted) return `${says} does not match the profile for ${where}`;
  if (t.question.kind === "open") {
    if (own || quoted) return null;
    if (bareWord(value)) return `${says} does not say enough here, so the answer is yours`;
    if (NOT_APPLICABLE.test(value) && SPONSOR.test(t.question.asked) && same(t.places.countries.map((c) => needsSponsor(factsFor(profile, c)))) === "Yes") return `${says} does not match the profile, which says you need sponsorship for ${where}`;
    if (unheardOf(value, profile)) return `${says} names a status your profile does not mention, so the answer is yours`;
    return null;
  }
  if (t.answer === null) return own ? null : said === null && claim === true ? null : `${rightsAsk(t)} Your profile does not settle it, so the answer is yours`;
  if (said === t.answer && !own && unheardOf(value, profile)) return `${says} names a status your profile does not mention, so the answer is yours`;
  if (said !== null) return said === t.answer ? null : `${says} does not match the profile, which says ${t.answer} for ${where}`;
  if (own || quoted || claim === true) return null;
  if (NOT_APPLICABLE.test(value)) return `${says} is no answer to a question the profile answers with ${t.answer}`;
  return unheardOf(value, profile) ? `${says} names a status your profile does not mention, so the answer is yours` : null;
}
