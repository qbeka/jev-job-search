/**
 * Questions about the right to work: which country one means, what it asks, and what is true for this candidate.
 *
 * The profile says where the candidate may work. Everything here only reads: the question's words, the posting's
 * places, and an option's words. An answer is given only when it follows. A question that can be read two ways, or
 * a country that cannot be told, gives no answer unless every reading gives the same one, and then the person is asked.
 */
import { COUNTRIES, EEA, EU, countriesIn, countriesOfCity, countriesPlaced, countriesNamed, countriesRequired, countriesOfPosting, mayWorkByCitizenship, mayWorkUnlisted, normalizeCountry, postingCountries, regionsNamed, unreadPlace, withoutPlaces } from "../jobs/countries.js";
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
const TEMPORARY = /\b(?:OPT|CPT|F-?1|J-?1|H-?1-?B1?|H-?4|L-?1|EAD|PGWP|TN|E-?3|O-?1)\b|\b(?:[Ss]tudent|[Gg]raduate|[Ww]ork|[Tt]emporary|[Ww]orking [Hh]oliday|[Ss]killed [Ww]orker|[Dd]ependent|[Ss]pouse) (?:visa|permit|authori[sz]ation)\b|\b[Pp]ost[- ][Gg]raduat\w+\b[^.]*\bpermit\b|\b[Bb]lue [Cc]ard\b|\b[Ee]mployment [Pp]ass\b|\b(?:until|through|expir\w*)\b[^.]*\b20\d\d\b/;
/** Said of their right to work itself, any visa or permit is one that ends, and so is an Irish stamp other than 4. */
const TEMPORARY_STATUS = /\bvisa\b|\bpermit\b|\bIEC\b/i;
const TEMPORARY_ANYWHERE = /\bIEC (?:permit|visa|status|program|work)|\bInternational Experience Canada\b|\bstamp (?:0|[123][A-Z]?)\b|\byouth mobility\b/i;
/** Said of what they lack, or of what they would need or could get elsewhere. */
const NOT_HELD = /\b(?:without|no|not|never|would|need\w*|require\w*|eligible for|elsewhere)\b/i;
/** True when their own words say the right to work somewhere is a temporary one. Which country's is not always said, so it counts for all of them. */
const holdsTemporary = (profile: Profile): boolean => [profile.workAuthorization.statement, ...profile.facts].some((s, i) => s.split(/[.;]\s+|,\s+but\s+/).some((part) => (TEMPORARY.test(part) || TEMPORARY_ANYWHERE.test(part) || (i === 0 && TEMPORARY_STATUS.test(part))) && !NOT_HELD.test(part)));

export function standingIn(profile: Profile, countryName: string): Standing {
  const country = normalizeCountry(countryName);
  const { authorizedCountries, citizenships, requiresSponsorshipElsewhere } = profile.workAuthorization;
  const citizen = has(citizenships, country);
  const later = sponsorshipLater(profile);
  // A citizen who is also listed as needing a sponsor there: one of the two is a slip, and only they know which.
  if (has(later, country)) return citizen ? "may" : "later";
  if (citizen) return "free";
  if (has(authorizedCountries, country)) return holdsTemporary(profile) ? "may" : "free";
  if (mayWorkByCitizenship(country, citizenships)) return "free";
  if (mayWorkUnlisted(country, [...authorizedCountries, ...later]) || mayWorkUnlisted(country, citizenships)) return "unknown";
  return requiresSponsorshipElsewhere ? "none" : "unknown";
}

/* ---------- what the question asks ---------- */

const WORK = "(?:\\w+ ){0,4}?(?:work|be (?:legally |lawfully )?employed|(?:take up|begin|start|commence|accept|continue|undertake)(?: \\w+)? employment)\\b";
const MAY_WORK = new RegExp([
  `\\b(?:(?:un)?authori[sz]ed|authori[sz]ation|eligible|eligibility|entitled|entitlement|permitted|allowed|permission|rights?|(?:legally|lawfully) able|unable|ineligible)\\b[^.?;]{0,45}?\\bto ${WORK}`,
  "\\b(?:authori[sz]ed|authori[sz]ation|eligible|eligibility|entitled|permitted|permission) for (?:\\w+ ){0,3}(?:work|employment)\\b",
  "\\b(?:work|employment|immigration)[- ](?:authori[sz]ation|authori[sz]ed|eligibility|eligible|rights?|permission)\\b|\\bworking rights\\b",
  "\\b(?:legally|lawfully) (?:work(?:ing)?|be employed|employed)\\b|\\bright[- ]to[- ]work\\b|\\bwork (?:legally|lawfully)\\b",
  // "Able to work in the UK" is about the right to; "able to work in Charlotte" or "in US hours" is not.
  `\\b(?:(?:able|free) to|can you) work (?:full[- ]time )?in (?:the )?(?:U\\.?S\\.?A?|UK|EU|${Object.values(COUNTRIES).flatMap((c) => c.names).filter((n) => n.length > 3 && /^[a-z ]+$/.test(n)).join("|")})(?![\\w])(?![^.?]*\\b(?:time|hours|shift|market|team))`,
  "\\bauthori[sz]ed to (?:wrok|wokr|owrk|wor)\\b",
].join("|"), "i");
/** Working in a certain way, which is no question of rights: "Are you able to work from home?" */
const WAY_OF_WORKING = /\bwork (?:\w+ ){0,2}?(?:from home|on-?\s?site|remotely|weekends?|nights?|evenings?|overtime|shifts?|holidays|in[- ](?:the |our |an )?(?:office|person))\b/i;
const PAPER = "H-?1-?B1?|OPT|CPT|F-?1|J-?1|L-?1[AB]?|L-?2|H-?4|O-?1|E-?3|TN|EAD|PGWP|DACA|TPS";
/** The same questions in languages this does not read. They are known by these words, and held. */
const ELSEWISE = /autoris[\p{L}().·-]* (?:\p{L}+ )?(?:à|a) (?:\p{L}+ )?(?:travailler|occuper)|travailler (?:légalement|legalement)|(?:légalement|legalement|droit de|droit d['\u2019]) ?(?:\p{L}+ )?travail|autorisation de travail|permis (?:de|d['\u2019])|parrain|citoyen|nationalité|résident permanent|b(?:ü|ue)rger(?:in|innen)?(?!\p{L})|\brecht,? in [^?.]{1,60}arbeiten|\brecht om [^?.]{1,60}werken|sans (?:permis|visa)|travailler (?:au canada|au québec|aux états-unis|aux etats-unis|en france|en belgique|en suisse|au luxembourg|au royaume-uni|en europe)|trabajar en (?:estados unidos|españa|méxico|canadá|colombia|argentina|chile)|arbeitserlaubnis|arbeitsgenehmigung|arbeitsberechtig|arbeitsvisum|aufenthalt|berechtigt|(?:dürfen|darfst) (?:\p{L}+ ){0,6}arbeiten|\bvisum\b|staatsbürger|staatsangehörig|autorizad\p{L}* (?:\p{L}+ )?(?:para|a) |(?:trabajar|trabalhar) legalmente|(?:legalmente|derecho a|direito (?:de|a)) ?(?:\p{L}+ )?(?:trabaj|trabalh)|(?:permiso|autorización|autorizacion|visado) (?:de|para) trab|(?:autorização|autorizacao|visto|permissão) (?:de|para) trab|patroc[ií]ni|ciudadan|cidad(?:ão|ania)|nacionalidad|autorizzat\p{L}* a|permesso di|diritto di lavor|cittadin|sponsorizza|werkvergunning|verblijfsvergunning|tewerkstelling|(?:gerechtigd|toestemming) (?:\p{L}+ ){0,3}(?:te|om) |pozwoleni\p{L}* na prac|uprawni\p{L}* do prac|obywatel|arbetstillstånd|arbejdstilladelse|arbeidstillatelse|työlupa|çalışma izni|vatandaş|就労|ビザ|在留|签证|簽證|工作许可|工作許可|비자|취업|разрешени\p{L}* на работу|гражданств|виз[аыу]|تصريح عمل|تأشيرة/iu;
const PERMIT = new RegExp(`\\b(?:on|an?) (?:an? )?(?:${PAPER})\\b|\\b(?:employment|work|S|E) pass\\b|\\bindefinite leave\\b|\\bsettled status\\b|\\bimmigration control\\b|\\b(?:residency|residence|resident|immigration) status\\b|\\biqama\\b|\\bdocument\\w* to work\\b|\\bwork for any (?:\\w+ )?employer\\b|\\byour legal status\\b|\\bpermis de travail\\b|\\bdroit de travailler\\b|\\bparrainage\\b|\\bArbeits(?:erlaubnis|genehmigung)|\\bAufenthalts|\\bVisum\\b|\\bpermiso de trabajo\\b|${/\b(?:work(?:ing)?|employment|residence|immigration|valid|open)[- ](?:visa|permit|pass)\b|\bvisa\b|\bwork permit\b|\bpermit to work\b/i.source}`, "i");
const SPONSOR = /\bspon(?!t)\w*|\bimmigration[- ](?:related )?(?:support|assistance|help|petition)|\bemployment-based petition/i;
/** What a person may need: a sponsor, a visa, a permit, an authorization the employer has to arrange. */
const THING = "(?:spon(?!t)\\w*|visas?|(?:work|employment) (?:permit|pass|authori[sz]ation)|permit|(?:authori[sz]ation|permission) to work|immigration[- ](?:related )?(?:support|assistance|help)|petitions?)";
const NEEDS = new RegExp(`\\b(?:requir(?:e|es|ing|ed)|need(?:s|ing|ed)?|seek(?:ing)?|request(?:ing)?|want(?:ing)?|depend(?:ent)? on|rely on)\\b[^.?;]{0,90}?${THING}|\\b${THING}\\b[^.?;]{0,40}\\b(?:required|needed|necessary)\\b`, "i");
const NOW = /\b(?:now|current(?:ly)?|presently|at present|today|at (?:this|the) (?:time|moment)|as of)\b/i;
const EVER = /\b(?:future|will|would|ever|later|eventually|continue|continuing|maintain|extend|renew|at any (?:time|point)|sometime|if hired|going forward|or not now)\b/i;
const FUTURE_WORDS = /\b(?:future|ever|later|at any (?:time|point)|sometime|going forward)\b/i;
const NOT = /\b(?:not|never|no longer|unable|cannot|can['’]?t|don['’]?t|won['’]?t|doesn['’]?t|isn['’]?t|aren['’]?t|wouldn['’]?t|without|no|lack|neither|nor|free (?:of|from)|ineligible|unauthori[sz]ed)\b/gi;
const WITHOUT = /\b(?:without|no|not|never|free (?:of|from)|don['’]?t|won['’]?t)\b[^.?;]{0,60}?(?:spons?or|immigration[- ](?:related )?(?:support|assistance|help)|\bvisas?\b|\bpermit\b|(?:employer|company) (?:support|assistance))|\bindependent(?:ly)? of\b[^.?;]{0,20}spons?or|\bspons?orship[- ]free\b/i;
/** "A resident of any of the following countries", "a citizen of a country not on this list". */
const LISTED = /\b(?:citizens?|nationals?|residents?) of (?:any |one |either )?(?:one )?(?:of )?(?:the following|these|(?:a|any) country (?:not|other|outside|except))\b/i;
const CITIZEN = {
  test: (s: string): boolean => /\bnon-?citizens?\b|\bprotected individual\b|\b(?<!\b(?:senior|corporate|good|global|digital) )citizens?(?:hip)?\b(?! (?:science|scientist|developer|service|journalis))|\bnationality\b|\b(?:foreign|dual) nationals?\b|\bnationals? of\b|\bpermanent residen(?:t|ts|ce|cy)\b|\bgreen card\b|\bu\.?s\.? persons?\b/i.test(s)
    || /\bPLACE(?: or PLACE)* (?:nationals?\b(?! (?:insurance|guard|id\b|health|security|service|diploma|certif))|passport)|\bpassport (?:of|from|issued)\b|\bstatus in (?:the )?PLACE\b/i.test(withoutPlaces(s)) || LISTED.test(s),
};
const ASKS_VERB = /(?:are|is|do|does|did|will|would|can|could|have|has|may|might|am|should)\b/iy;
const ASKS_LEAD = /(?:and|or|but|also|if (?:so|yes|no|not)|in the future|at the moment|currently),?\s/iy;
const ASKS_PHRASE = /(as of|for|to) /iy;
/**
 * Whether a sentence asks something, after any opening words: "And if so, to work here, will you". Read in steps,
 * each place looked at once, because one expression for it could take forever on a label made to be slow.
 */
const ASKS = {
  test(text: string): boolean {
    const s = text.slice(0, 1000), seen = new Set<number>(), next = [0];
    const at = (re: RegExp, i: number) => { re.lastIndex = i; return re.exec(s); };
    const after = (i: number) => { while (i < s.length && /\s/.test(s[i]!)) i++; if (!seen.has(i)) { seen.add(i); next.push(i); } };
    while (next.length) {
      const from = next.pop()!;
      if (at(ASKS_VERB, from)) return true;
      let i = from;
      while (i < s.length && /\W/.test(s[i]!)) i++;
      const lead = at(ASKS_LEAD, i);
      if (lead) after(i + lead[0].length);
      const phrase = at(ASKS_PHRASE, i);
      if (!phrase) continue;
      const start = i + phrase[0].length, most = /^as/i.test(phrase[1]!) ? 25 : 40;
      for (let n = 1, e = start; n <= most && e < s.length && s[e] !== ","; n++) {
        e++;
        const gap = s[e] === "," ? e + 1 : e;
        if (/\s/.test(s[gap] ?? "")) after(gap);
      }
    }
    return false;
  },
};
/** A follow-up to another question, or one that wants words: no yes or no of the profile's answers it. */
const FOLLOW_UP = /^\W*(?:\[?optional\]?\W*)?if (?:yes|no|so|not|applicable|you (?!are a foreign))|\bplease (?:note|specify|share|provide|explain|describe|list|identify|elaborate|clarify|indicate which)\b/i;
const OPEN = /^\W*(?:what|which|when|how|why|where|who|in which|under which|describe|explain|list|provide)\b|\b(?:type|kind|status) of (?:visa|spons|work|permit)|\bvisa (?:type|status|information|details|category|expir\w*)|\b(?:expir(?:y|es|ation)|expire)\b|\bauthori[sz]ation (?:status|type|details)\b|\b(?:right to work|immigration|citizenship|residency|residence|resident) status\b/i;
/** "Select No if you need a sponsor" changes what yes and no mean. */
const INSTRUCTS = /\b(?:select|answer|choose|check|mark|tick|put|enter|say|respond|indicate|pick|click|reply|write|type)\b[^.?]{0,25}\b["'“‘]?(?:yes|no)\b["'”’]?|\b(?:yes|no)["'”’]?\s*(?:=|means|if\b|when\b|indicates)/i;
/** Asks whether the person accepts a rule, not whether it is true of them. */
const ACCEPTS = /\b(?:understand|acknowledge|aware|agree|accept|okay|ok with|comfortable|happy|fine with|willing|proceed|still (?:wish|want|interested)|read)\b/i;
const ACCEPTS_FIRST = /^\W*(?:do|are|have|can|will|would) you (?:\w+ )?(?:understand|acknowledge|aware|agree|accept|okay|ok|comfortable|happy|fine|proceed|still (?:wish|want|interested|like|willing)|read)\b/i;
const ABOUT_OTHERS = /\b(?:spouse|partner|dependents?|dependants?|family|child(?:ren)?|relatives?)\b/i;
const PAST = /\b(?:have you (?:ever|previously)|did you|were you|had you|been (?:sponsored|denied|refused)|previously|in the past)\b/i;
const YOU = /\b(?:you|your|yourself|i|i'm|i’m|my|me|candidate|candidates|applicant|applicants)\b/i;
const LASTING = /\b(?:permanent(?:ly)?|indefinite(?:ly)?|unlimited)\b/i;
const NO_LIMITS = /\bunrestricted\b|\bwithout (?:any )?(?:restrictions?|limitations?)\b|\bno restrictions?\b|\bany employer\b|\bongoing basis\b|\bfull duration\b|\bentire duration\b|\bminimum of \d|\bat least \d/i;

/** What the candidate is, for one reading of a question: null when it does not follow. */
type Facts = { standing: Standing; citizen: boolean; livesThere: boolean; resident: boolean; /** The profile names no citizenship at all, so "not a citizen" does not follow. */ uncited: boolean };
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
  return before.slice(you.index + you[0].length).split(/[\s,]+/).filter(Boolean).every((w) => SMALL_WORDS.test(w.replace(/[^\w'/-]/g, "") || "a") || (w !== w.toLowerCase() && /PLACE/.test(withoutPlaces(`${w} work`))) || /^(?:United|States|US|UK|EU)$/.test(w));
}
/** A right with a limit on it, or by way of one kind of paper, is a narrower thing than the profile's. */
const NARROWED = /\b(?:only|solely|exclusively|less than|fewer than|no more than|up to|until|limited|restricted|temporar\w*|expires?|expiring|expire)\b|\b(?:on|under|with|via|through|using|by|as) (?:an? |the |your |my )?(?:\w+ ){0,2}?(?:visas?|permits?|OPT|CPT|F-?1|J-?1|H-?1-?B|TN|EAD|student|dependents?|refugee|contractor)\b/i;
/** What a person may need besides, or needs to be told, which is no sponsor. */
const OTHER_NEED = /\b(?:relocation|housing|accommodation|financial|training|disability|information|advice|details|clarification|explanation|guidance|exempt\w*|less|more)\b/i;

/**
 * The words a question may be made of and still be read. A right is a matter of what every word of the sentence says,
 * so one with a word that is not here ("beyond", "transfer", "classified") is asked, not answered.
 */
const KNOWN = new Set(`a an the this that these which where there here it its is are am be been being was i you your you're i'm yourself my me we us our to of in on at as by for from with and or either both if so not no never without nor don't won't doesn't isn't
  do does did will would can could have has having had hold holds possess possessing got get may might must should now current currently presently present today today's date time moment point any anytime some sometime ever future near later eventually already still also
  legal legally lawful lawfully lawfully fully full unrestricted permanent permanently indefinite indefinitely unlimited valid proper necessary required require requires requiring need needs needing needed seek seeking request
  authorized authorised authorization authorisation eligible eligibility entitled permitted allowed permission right rights able unable free work working works employed employ employment employer employer's employers' employers hire hired hiring
  sponsor sponsors sponsored sponsoring sponsorship visa visas permit permits pass status immigration support assistance help petition petitions file filing provide process paperwork behalf employment-based immigration-related related
  obtain transfer extend extending renew begin start continue continuing maintain accept take up enable order long
  country countries location locations region state place job job's role position posting office company team organization organisation based located posted posting resides reside residing residence live living apply applying applied application selected successful offered offer opportunity
  full-time part-time full part basis ongoing intern internship program candidate candidates applicant applicants confirm certify declare attest please exist existing own under law laws
  place example such similar etc other another's another further kind type e g eg ie mandatory response period continuously regular regularly immediately duration entire whole itself then after below above following question proof`.split(/\s+/));
/** Longer ways to say what one of the known words says. */
const SAID_AT_LENGTH: [RegExp, string][] = [
  [/\bfor an? (?:minimum of|at least) \d+ (?:years?|months?)\b|\bfor at least \d+ (?:years?|months?)\b|\b(?:without|no) (?:any )?(?:restrictions?|limitations?)\b/gi, "indefinitely"],
  [/\bon day one\b|\bby (?:the |your )?(?:start date|date of (?:hire|employment))\b|\bas of (?:the )?(?:start date|date of hire)\b/gi, "then"],
  [/\bwithin (?:the )?PLACE\b/g, "in PLACE"],
  [new RegExp(`\\b(?:${PAPER})\\b(?![- ]?(?:transfer|extension))`, "g"), "visa"],
];
/** The words of a clause this cannot read, once the places in it are taken out. */
function strangeWords(c: string, more: RegExp | null = null): string[] {
  let t = withoutPlaces(c).replace(/\bspon(?!t)\w*r\w*ship\b/gi, "sponsorship");
  for (const [re, as] of SAID_AT_LENGTH) t = t.replace(re, as);
  return t.toLowerCase().replace(/\bplace\b/g, " ").split(/[^\p{L}\p{N}'-]+/u).map((w) => w.replace(/^[-']+|[-']+$/g, "")).filter((w) => w && !KNOWN.has(w) && !more?.test(w));
}
/** Being allowed in a place, followed by more: whoever is not allowed there is not that and more either. */
const IN_A_PLACE = /^(?: (?:full[- ]?time|legally|lawfully|here))? ?(?:in|within|at|here|here in)\b/i;
/** What is done to a visa one has. */
const CHANGES = /\b(?:extend\w*|extension|continued|renew\w*|transfer\w*|cancel\w*)\b/i;
/** A visa or permit that is already theirs, and what happens to it. */
const OWN_PAPER = /\byour (?:\w+ )?(?:visas?|(?:work )?permits?|sponsor\w*)\b|\b(?:on|have|hold|holding|possess) (?:an? |any )?(?:\w+ ){0,2}(?:visas?|permits?)\b[^?]*\b(?:requir|need)/i;

/** Another employer, a job they have, or a case that is only supposed: not where they stand for this one. */
const NOT_THIS_JOB = /\bcurrent (?:job|role|position|employ\w*)\b|\bcurrently employed\b|\byour employer\b|\bown the right\b|\bon your own\b|\bright to work permit\b|\bemployment rights?\b(?! in\b)|^\W*(?:should|if) you\b|\bever not\b|\bby (?:an?|another|your) (?:employer|company)\b|^\W*would you (?:work|take|join|start|continue|still)\b/i;
/** Visas only some may ever have. To need a sponsor is not to need one of these. */
const ONE_KIND = /\b(?:TN|E-?3|O-?1|L-?1|J-?1|F-?1|OPT|CPT)\b/;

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
    if (!PERMIT.test(c)) return null;
    // A visitor's visa is a visa too: only one to work or to live there is ruled out by having no right to.
    const forWork = /\b(?:have|hold|possess|holder|on)\b/i.test(c) && (/\b(?:work|employment|residence)\b/i.test(c) || new RegExp(`\\b(?:${PAPER})\\b`).test(c));
    return forWork && !negations(c) && !PAST.test(c) && !ALSO.test(c) && !strangeWords(c, /^(?:holder|student|optional|curricular|practical|training)$/).length ? (f) => (f.standing === "none" && !f.livesThere ? "No" : null) : HOLD;
  }
  const strange = strangeWords(c);
  if (PAST.test(c) || ABOUT_OTHERS.test(c) || NOT_THIS_JOB.test(c)) return HOLD;
  if (/\bspons?or\w*\b/i.test(c) && /\b(?:do|does|will|can|is) (?:we|this|the|our) (?:company|role|position|employer|job)?\b[^?]{0,20}\bspons?or/i.test(c)) return HOLD;
  const nots = negations(c);
  // "Authorized to work without sponsorship", "able to work and do not need a visa".
  if (without && (may || /\b(?:work|employed|employment|start|join)\b/i.test(c.slice(0, without.index))) && !(needs && needs.index < without.index)) {
    if (nots !== 1 || NARROWED.test(c) || OTHER_NEED.test(c) || OBTAIN.test(c) || (may && !saidOf(c, Math.min(may.index, without.index))) || strangeWords(c.slice(0, Math.max(without.index + without[0].length, may ? may.index + may[0].length : 0))).length || (strange.length && /\bor\b/i.test(c))) return HOLD;
    const future = FUTURE_WORDS.test(c);
    // Without a visa is more than without a sponsor: a permit of one's own is still one.
    const noPapers = !sponsor && /\bvisas?\b|\bpermit\b/i.test(without[0]);
    return (f) => (f.standing === "free" ? (strange.length || (noPapers && !f.citizen && !f.resident) ? null : "Yes") : f.standing === "none" ? "No" : f.standing === "later" && future ? "No" : null);
  }
  if (needs && (!may || needs.index <= may.index)) return !(saidOf(c, needs.index) || /^\W*(?:is|will|would) (?:\w+ ){0,3}spons?orship (?:be )?(?:required|needed|necessary)\b/i.test(c)) || OTHER_NEED.test(c) || strange.length || OWN_PAPER.test(c) || (ONE_KIND.test(c) && !/\bor\b|\bH-?1-?B/i.test(c.slice(needs.index))) || /\bgreen card\b/i.test(c) || CHANGES.test(c) && !/\b(?:obtain|begin|petition)\b|\bspon\w* or (?:extend|continue)/i.test(c) ? HOLD : readNeeds(c, needs[0], nots, sponsor);
  if (may && needs) return HOLD;
  if (may) {
    if (nots && !(nots === 1 && /\bno restrictions?\b|\bwithout (?:any )?(?:restrictions?|limitations?)\b/i.test(c))) return HOLD;
    const lasting = LASTING.test(c);
    const unlimited = NO_LIMITS.test(c);
    // "Eligible to work today and in the future": a citizen always is, and someone with no right today is not.
    const always = /,?\s*\b(?:today|now|currently) and (?:in|into) the future\b/i;
    if (always.test(c) && !sponsor) {
      const today = readOne(c.replace(always, ""));
      return today ? (f) => (today(f) === "No" || (today(f) === "Yes" && f.citizen) ? today(f) : null) : HOLD;
    }
    // A sponsor named beside being authorized, in a way none of the readings above knows, or a right still to be had.
    if (sponsor || OBTAIN.test(c) || FUTURE_WORDS.test(c) || !saidOf(c, may.index)) return HOLD;
    // "Work authorization issues", "authorized to work on classified projects": about something else.
    if (strange.length && (/\bor\b/i.test(c) || strangeWords(c.slice(0, may.index + may[0].length)).length || !IN_A_PLACE.test(c.slice(may.index + may[0].length)))) return HOLD;
    const narrowed = strange.length > 0 || NARROWED.test(c);
    // "Are you a citizen, or otherwise authorized to work": the citizen may too. "A citizen and authorized" asks more.
    const alsoCitizen = CITIZEN.test(c) && (!/\bor\b|,/i.test(c) || /\b(?:by|as|through|via|with)\b/i.test(c.slice(may.index)));
    return (f) => {
      if (f.standing === "none") return "No";
      if (narrowed || (alsoCitizen && !f.citizen)) return null;
      if (f.standing === "free") return lasting && !f.citizen && !f.resident ? null : "Yes";
      return lasting || unlimited ? null : canWork(f);
    };
  }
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
  if (LISTED.test(c) || /\bother than\b|\bany (?:other )?country\b|\bnot included\b|\bsubject to\b|\bfollowing\b|\bmost recent\b|\bsince\b|\bexport\b|\bafter\b/i.test(c)) return HOLD;
  if (negations(c) || PAST.test(c)) return HOLD;
  // The whole sentence has to be a list of what one may be. Anything beside it ("a citizen living abroad") is asked.
  const t = withoutPlaces(c).replace(/\band\/or\b/gi, "or")
    .replace(/(?:,| or| an?)\s+(?:expat with )?(?:(?:F-?1 )?student|work|temporary) (?:visa|permit|pass)(?: holder)?/gi, " or OTHER")
    .replace(/\btemporary residents?(?: under the 1986 legali[sz]ation program)?|\b(?:refugee|asylee|asylum holder|person granted (?:refugee|asylum)(?: status)?|protected individual(?: under 8 USC.*)?)\b/gi, "OTHER")
    .replace(/\bPLACE persons?\b/gi, "PERSON").replace(/\bgreen card(?: holders?)?\b|\b(?:(?:lawful|legal) )?permanent residen(?:ts?|ce|cy)(?: card)?(?: holders?)?\b/gi, "RESIDENT")
    .replace(/\bof (?:this|the) country\b([^?]*)/i, (all, more: string) => (/\band\b/i.test(more) || strangeWords(more).length ? all : "of PLACE"))
    .replace(/[\s,/]+as defined (?:by|in|under)\b.*$|\bRESIDENT in (?:the )?(?=PLACE)/gi, (m) => (/^RESIDENT/.test(m) ? "RESIDENT of " : ""));
  const list = /^\W*(?:(?:please )?(?:confirm|certify) (?:that )?|if (?:so|yes),? )?(?:(?:are you|i am|i'm|you are|am i|is the (?:candidate|applicant))(?: able to (?:provide|show))?|(?:do you|i)(?: currently| presently)? (?:hold|have|possess))\b(.*)$/i.exec(t)?.[1];
  const words = (list ?? "?").split(/[^\p{L}\p{N}'-]+/u).filter(Boolean);
  if (list === undefined || !words.length || !words.every((w) => /^(?:PLACE|OTHER|PERSON|RESIDENT)$/.test(w) || /^(?:Crimea|a|an|the|or|and|either|of|currently|presently|already|legally|citizens?|citizenship|nationals?|nationality|proof|status)$/i.test(w))) return HOLD;
  if (/\bproof\b/i.test(list) !== /\bable to\b/i.test(t)) return HOLD;
  const person = /PERSON/.test(t);
  const more = person || /RESIDENT|OTHER/.test(t);
  const other = person || /OTHER/.test(t);
  const citizen = person || /\bcitizen|\bnational/i.test(list);
  if (/\band\b/i.test(list)) return HOLD;
  return (f) => {
    if (f.uncited) return null;
    if (citizen && f.citizen) return "Yes";
    if (!more) return "No";
    if (/RESIDENT|PERSON/.test(t) && f.resident) return "Yes";
    return f.standing === "none" && !(other && f.livesThere) ? "No" : null;
  };
}

/** Two questions in one sentence: "Are you authorized to work here, or will you need a sponsor?" */
const JOINT = /,?\s*\b(and|or|but)\b\s*,?\s*(?=(?:if not,? )?(?:are|do|does|will|would|can|is|have) (?:you|the)\b)/i;

const RIGHT_ALONE = /^\W*are you (?:\w+ )?(?:authori[sz]ed|eligible|entitled|permitted|allowed)\b/i;

function readSentence(sentence: string): Reading | null {
  // "I do not now, and will not in the future, need": one refusal, not two that cancel out.
  const s = sentence.replace(/\b(?:do|does)(?: not|n't)(?: (?:now|currently|presently))?,? (?:and|nor|or) (?:i )?(?:will(?: not|n't)?|won't)\b/gi, "will not")
  // Being able to prove a right is having it.
    .replace(/,?\s*\b(?:and|if so,?) (?:can|could|will|would) you (?:be able to )?(?:provide|show|submit|present) (?:valid |written |legal )?(?:proof|evidence|documentation|verification)(?: of (?:this|it|the same))?(?=\W*$)/i, "")
    .replace(/\b(do) you (?:currently |already |presently )?(?:have|hold|possess) (?:any )?(?:valid |written |legal |satisfactory )?(?:proof|evidence|documentation|documents|verification) of (?:your )?(?=(?:\w+ ){0,2}(?:right|eligib|authori|permission|entitle))/i, "$1 you have ")
    .replace(/\b(?:(?:can|could|will|would) you(?: be able to)?|are you able to) (?:provide|show|submit|present|furnish|produce) (?:valid |written |legal |satisfactory )?(?:proof|evidence|documentation|documents|verification) of (?:your )?(?=(?:\w+ ){0,2}(?:right|eligib|authori|permission|entitle))/i, "do you have ")
    // "A US citizen or otherwise authorized to work in the US": the wider of the two is what is asked.
    .replace(/^(\W*are you (?:currently |either )?)((?:an? )?[^?]*?\b(?:citizens?|residents?|card holders?)),? or (?:are you )?(?:otherwise )?(?=((?:legally |lawfully |currently )*(?:authori[sz]ed|eligible|entitled|permitted) to work\b.*))/i, (all: string, lead: string, list: string, wider: string) => {
      const only = withoutPlaces(list).split(/[\s,/]+/).every((w) => /^(?:PLACE|an?|the|of|or|citizens?|lawful|legal|permanent|residents?|green|card|holders?)$/i.test(w));
      const there = countriesNamed(wider);
      return only && !/\bresidents?\b/i.test(list.replace(/permanent residents?/gi, "")) && countriesNamed(list).every((c) => there.length === 1 && there[0] === c) ? lead : all;
    });
  const weSponsor = /^\W*(?:will|would|do|does) (?:we|the company|our company|the employer) (?:need|have) to sponsor you(?: (?:now|or|and|,|in the future|to work (?:here|in (?:the )?PLACE)|for (?:an? )?(?:work |employment )?visa))*\W*$/i.test(withoutPlaces(s));
  if (weSponsor) return (f) => (f.standing === "later" && !FUTURE_WORDS.test(s) ? null : needsSponsor(f));
  const joint = JOINT.exec(s);
  if (joint) {
    const left = s.slice(0, joint.index);
    const right = s.slice(joint.index + joint[0].length);
    const a = readClause(left);
    const b = readClause(right);
    // "Do you need sponsorship or are you authorized?" A yes could mean either.
    if (joint[1]!.toLowerCase() === "or" && ((a && RIGHT_ALONE.test(right)) || (b && RIGHT_ALONE.test(left) && NEEDS.test(right)))) return HOLD;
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
  .replace(/\bU\.\s?S\.\s?C\b\.?/g, "USC").replace(/\bU\.\s?S\.\s?A\.?/g, "USA").replace(/\bU\.\s?S\.(?=\W|$)/g, "US").replace(/\bU\.\s?S\b/g, "US").replace(/\bU\.\s?K\.?(?=\W|$)/g, "UK").replace(/\bE\.\s?U\.?(?=\W|$)/g, "EU")
  .replace(/\b(?:an|any|another) (?:EU|EEA|European Union)(?:\/EEA)? (?:member )?(?:state|country)\b/gi, "the EU")
  // The words American law uses for a sponsor and for a visa.
  .replace(/"?\bsponsorship for an immigration-related employment benefit(\??)"?/gi, "visa sponsorship$1")
  .replace(/\ban employment-authori[sz]ing (?:immigration )?(?:status or visa|visa or status|visa|status)\b/gi, "a work visa")
  .replace(/\bUK ?(?:\/|or|and) ?ROI\b/g, "UK/Ireland")
  .replace(/\b(e\.g|i\.e|etc|sec|vs|incl|approx)\./gi, "$1").replace(/\s*&\s*/g, " and ")
  .trim();

/** Words that name the employer, which may hold a country's name ("Bank of America", "Air Canada"), however the posting spells it. */
function withoutCompany(text: string, company: string): string {
  const name = company.replace(/[,.]?\s*\b(?:inc|llc|ltd|limited|corp|corporation|gmbh|ag|plc|pvt|co)\b\.?/gi, "").trim();
  const plainly = name.length > 1 && !COUNTRIES[normalizeCountry(name)] && !/^(?:visa|permit|work|sponsor\w*|citizens?|status|immigration)$/i.test(name);
  const out = plainly ? text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?: (?:AI|Labs?|Inc|LLC|Ltd|Health|Group|Technologies|Software|Systems))?(?:'s)?(?![\\p{L}\\p{N}])`, name.length > 3 ? "giu" : "gu"), "the company") : text;
  if (!/\p{Ll}/u.test(out)) return out;
  // "To work for Royal Bank of Canada", "require Pebl to sponsor you": a name in the employer's place.
  const NAME = "(?:the )?\\p{Lu}[\\p{L}\\p{N}.'-]*(?: (?:of|and|de|the|&) \\p{Lu}[\\p{L}\\p{N}.'-]*| \\p{Lu}[\\p{L}\\p{N}.'-]*)*";
  const swap = (all: string, lead: string, who: string, end = "") => {
    const left = withoutPlaces(who).replace(/\bPLACE\b|\b(?:the|of|and)\b/g, " ").trim();
    return !left || /\b(?:visa|permit|work|employment|spon\w*|authori\w*|status|citizen\w*|resident|immigration)\b/i.test(who) || new RegExp(`^(?:${PAPER})`).test(who) || (countriesIn(who).length && !countriesNamed(who).length) ? all : `${lead}the company${end}`;
  };
  const first = plainly ? name.split(/\s+/)[0]! : "";
  return out
    .replace(new RegExp(`(\\b(?:for|with|at|by|from) )(${NAME})`, "gu"), (all, lead: string, who: string) => (first.length > 2 && who.split(" ")[0] === first ? `${lead}the company` : all))
    .replace(new RegExp(`(\\b(?:work|working|employed|employment|sponsorship|support) (?:for|with|at|by|from) )(${NAME})`, "gu"), (all, lead: string, who: string) => swap(all, lead, who))
    .replace(new RegExp(`(\\b(?:require|need) )(${NAME})( to\\b)`, "gu"), (all, lead: string, who: string, end: string) => swap(all, lead, who, end));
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
    const q = readText(text, rest, f.kind === "text" || f.kind === "textarea");
    if (q) return q;
  }
  return null;
}

/** What stands in brackets, between asterisks or in the hint can narrow the question: "(without sponsorship)", "(excluding OPT)". */
function beside(read: Reading, asides: string[], about: Question["about"]): Reading {
  const said = asides.map((a) => a.trim()).filter((a) => a && !/\bITAR\b/.test(a));
  if (about === "sponsorship") return said.some((a) => /\bexclud|\bexcept\b|\bother than\b|\bunless\b|\bnot (?:includ|count)|\bdoes(?:n't| not) (?:includ|count)/i.test(a)) ? HOLD : read;
  // "A US national (not a citizen)". The last of these is the hint and the section, which may say "not" of anything.
  if (about === "citizenship") return asides.some((a, i) => negations(a) && (i < asides.length - 1 || CITIZEN.test(a))) ? HOLD : read;
  const free = said.some((a) => WITHOUT.test(a));
  const status = said.some((a) => CITIZEN.test(a) || /\bpermanent\b|\bexclud/i.test(a));
  const papers = said.some((a) => PERMIT.test(a) || new RegExp(`\\b(?:${PAPER})\\b`).test(a) || /\b(?:only|temporar\w*|limited|until|years?|months?)\b/i.test(a));
  if (!free && !status && !papers) return read;
  return (f) => {
    const v = read(f);
    if (v !== "Yes") return v;
    return (free && f.standing !== "free") || (status && !f.citizen) || (papers && !status && !free) ? null : v;
  };
}

const HEADS_NEED = /^(?:PLACE )?(?:(?:visa|immigration|employment|work) )?(?:visa )?sponsorship(?: (?:required|needed|necessary))?(?: (?:in|for) (?:the )?PLACE)?$/i;
const HEADS_MAY = /^(?:PLACE )?(?:legal )?(?:(?:work|employment) (?:authori[sz]ation|eligibility)|right to work|work(?:ing)? rights?|authori[sz]ation to work|(?:legally )?(?:authori[sz]ed|eligible|entitled) to work)(?: (?:in|for) (?:the )?PLACE)?$/i;

function readText(text: string, rest: string, written: boolean): Question | null {
  if (!text) return null;
  const bare = text.replace(/\b(citizens?|nationals?|(?<=permanent )residents?) of (?:any (?:one )?of )?the following(?: countries)?\s*:\s*/gi, "$1 of ").replace(/\b(?:please )?(?:answer|select|indicate|choose|respond|reply)(?: with)? ["']?yes["']? or ["']?no["']?\s*[:,.-]?\s*/gi, "").replace(/\s*[([][^)\]]*[)\]]/g, " ").replace(/\*+[^*]*\*+/g, " ").replace(/\*/g, " ").replace(/\s+([?.,!])/g, "$1").replace(/\s+/g, " ").trim();
  const asides = [...[...text.matchAll(/[([]([^)\]]*)[)\]]|\*+([^*]+)\*+/g)].map((m) => m[1] ?? m[2] ?? ""), rest];
  const topic = (s: string) => ELSEWISE.test(s) || (MAY_WORK.test(s) && !(WAY_OF_WORKING.test(s) && !/authori|legal|lawful|\bright/i.test(s))) || NEEDS.test(s) || SPONSOR.test(s) || CITIZEN.test(s) || PERMIT.test(s);
  if (!topic(text)) return null;
  const about = (s: string): Question["about"] => {
    const needs = NEEDS.exec(s);
    const may = MAY_WORK.exec(s);
    if (WITHOUT.test(s) && may) return "authorization";
    if (needs && (!may || needs.index <= may.index)) return "sponsorship";
    return may ? "authorization" : SPONSOR.test(s) ? "sponsorship" : CITIZEN.test(s) ? "citizenship" : "authorization";
  };
  const make = (kind: Question["kind"], read: Reading, asked: string): Question => ({ kind, read: kind === "yesno" && read !== HOLD ? beside(read, asides, about(asked)) : read, asked, around: `${text.replace(asked, " ")} ${rest}`, about: about(asked) });
  // What a question supposes ("If hired," "If you are a foreign national,") does not change what is true.
  const supposed = /(^|[.?!]\s+)if (?:(?:yes|no|so|not)|(?:you(?:'re| are| were)? )?(?:offered|hired|selected|successful|employed|(?:not )?an? (?:\w+ ){0,2}(?:foreign national|citizen|national))[^,?.]*),?\s+(?=(?:are|is|do|does|will|would|can|could|have|has|may)\b)/gi;
  // "If you are a US citizen, do you need a sponsor?" asks nothing of anyone else.
  const citizensOnly = /(?:^|[.?!]\s+)if you(?:'re| are) an? (?:\w+ ){0,2}(?<!foreign )(?:citizen|national)\b/i.test(bare);
  // "When hired, will you need a sponsor?" asks about that day, and of someone who needs one later it is not plain which.
  const thatDay = /(^|[.?!]\s+)(?:when|once|upon) (?:you(?:'re| are) )?(?:being )?hired,?\s+(?=(?:will|would|do|are) you\b)/i;
  const onThatDay = thatDay.test(bare);
  const sentences = bare.replace(thatDay, "$1").replace(supposed, "$1").split(/(?<=[?!])\s*|(?<=[.;])\s+|:\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
  const asking = sentences.filter((s) => s.endsWith("?") || ASKS.test(s));
  const relevant = asking.filter(topic);
  // Another thing asked in the same field, which one yes or no would answer too.
  const besides = asking.some((s) => s.endsWith("?") && (ASKS.test(s) || YOU.test(s)) && !topic(s) && !FOLLOW_UP.test(s) && !/^\W*(?:please )?(?:explain|specify|why|which|what|if)\b/i.test(s));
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
    // A heading over a yes and a no: "Sponsorship", "Work authorization (US)", "Visa sponsorship required". Only these
    // few, and only over a choice: "Sponsorship type", "Temporary work authorization" or a box to write in ask for more.
    if (!YOU.test(bare)) {
      const t = withoutPlaces(bare).replace(/[\s:.-]+$/, "").replace(/^\W+/, "");
      const plain = !written && !INSTRUCTS.test(`${text} ${rest}`) && !/\b(?:enter|type|specify|provide|describe|details?|which|what|list|state|number|date)\b/i.test(rest) && !OPEN.test(rest);
      const read: Reading = !plain ? HOLD : HEADS_NEED.test(t) ? needsSponsor : HEADS_MAY.test(t) ? canWork : HOLD;
      return make(plain && read === HOLD && !written && bare.split(" ").length > 5 ? "yesno" : read === HOLD ? "open" : "yesno", read, bare);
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
  if (besides || INSTRUCTS.test(`${bare} ${asides.join(" ")}`) || relevant.some((s) => ACCEPTS.test(s) || open(s) || !YOU.test(s))) return make("yesno", HOLD, asked);
  const reads = relevant.map(readSentence);
  const known = reads.filter((r): r is Reading => !!r);
  if (!known.length) return null;
  // Several questions in one field have one answer only when it is the same for each.
  const all: Reading = (f) => known.reduce<YesNo | null>((v, r, i) => (i && r(f) !== v ? null : r(f)), null);
  return make("yesno", citizensOnly || onThatDay ? (f) => ((citizensOnly && !f.citizen) || (onThatDay && f.standing === "later") ? null : all(f)) : all, asked);
}

/* ---------- which country it means ---------- */

const LIVES_THERE = /\b(?:country|place|location|state|region)\b[^.?]{0,25}\byou (?:currently |presently |now |already )?(?:reside|live|are (?:currently |presently |now )?(?:residing|living|located|based|in\b))|\bwhere you (?:currently |presently |now )?(?:reside|live|are (?:currently |presently |now )?(?:residing|living|located|based))\b|\byour (?:current |present )?(?:country|place|location) of (?:current )?residen(?:ce|cy)\b|\b(?:current |present )country of residen(?:ce|cy)\b|\byour (?:current |present )?(?:home |own )?country\b|\b(?:from|in|at) your location\b|\byour (?:current|present) location\b|\bapplying from\b/i;
const WILL_LIVE = /\byou (?:will|would|plan to|intend to|wish to|expect to|are going to)(?: \w+)? (?:reside|live|be (?:residing|living|located|based))\b|\brelocat/i;
/** "That country": the one an earlier answer picked, which may be the person's own or one of the posting's. */
const THAT_ONE = /\b(?:that|this|the (?:above|selected|chosen|same|listed|stated|indicated|mentioned)) (?:country|location)\b|\bcountry (?:you )?(?:selected|chosen|chose|listed|stated|indicated|mentioned|above)\b/i;
const NOT_THERE = /\b(?:outside(?: of)?|other than|besides|except|excluding|apart from|any (?:other )?(?:country|location)|every country|all (?:countries|locations)|anywhere|worldwide|globally|other countries|another country|(?:multiple|several|two|three|both|many|different) countries|more than (?:one|1) country|second country)\b/i;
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
export type Places = { countries: string[]; regions: string[][]; any: boolean; /** Several named, and all of them meant: "in both the US and Canada". */ every?: boolean };
const nowhere: Places = { countries: [], regions: [], any: false };
const union = (...lists: string[][]) => [...new Set(lists.flat())];

/** What a posting says of the offices its days are worked in: "our Toronto office". */
const officeDays = (job: Job): string[] => [...(job.description ?? "").matchAll(/\b(?:days?(?:\s*(?:\/|a|per)\s*week)?|on-?\s?site|in[- ]office|in[- ]person|hybrid)\b[^.;\n]{0,30}?\b(?:in|at|from|out of)\b([^.;\n]{0,60})/gi)].map((m) => m[1]!).filter((s) => /\boffices?\b|\bHQ\b|headquarter/i.test(s));
const inAmerica = (s: string): boolean => US_CITY.test(s) || countriesNamed(s).includes("United States");
/** A posting that says its days are worked in the office of a city its location names: "5 days/week in our Toronto office". */
function worksWhereListed(job: Job): boolean {
  const said = officeDays(job);
  const cities = job.locations.map((l) => l.split(/[,|(]/)[0]!.trim()).filter((c) => c.length > 2 && !/remote/i.test(c));
  return said.length > 0 && cities.length > 0 && said.every((s) => cities.some((c) => s.toLowerCase().includes(c.toLowerCase())) && !inAmerica(s));
}

/** What the posting says about where the job is. */
function placesOfPosting(asked: string, job: Job, form: FormFields): Places {
  const { countries, remoteAnywhere } = postingCountries(job.locations);
  const regions = regionsNamed(job.locations.join(" | "));
  // An office in a place this cannot name may be in any country, unless several others all are in one.
  if (countries.length && job.locations.some(unreadPlace) && (countries.length > 1 || job.locations.filter((l) => countriesIn(l).length).length < 2)) return nowhere;
  if (countries.length) {
    // "Remote, worldwide" beside an office: the job may be done from anywhere.
    if (remoteAnywhere) return nowhere;
    // "London" beside "based in London, Ontario": the posting's words say which one, or that it is not plain.
    let all = union(countries, countriesOfCity(job.locations, job.description));
    // "Toronto" and "Remote" beside "remote in the US": the remote one is somewhere else.
    if (job.locations.some((l) => /\bremote\b/i.test(l) && !countriesIn(l).length)) all = union(all, countriesPlaced(job.description));
    const required = countriesRequired(job.description);
    // "Petah Tikva, IL" and "Naperville, IL" look alike: the posting's own words say which.
    all = union(all, countriesNamed(job.description ?? "").filter((c) => job.locations.some((l) => new RegExp(`,\\s*${COUNTRIES[c]?.code}\\s*$`).test(l))));
    if (required.some((c) => !all.includes(c))) all = union(all, required);
    // A visa only the United States gives, on a posting that places the job elsewhere but speaks of the United States too,
    // unless it says outright that the work is done in the office its location names.
    // Named only as an example ("e.g. H1B") on a posting whose location names its one country, it says nothing of the place,
    // unless the posting has its days worked in an American office.
    const example = all.length === 1 && !officeDays(job).some(inAmerica) && job.locations.some((l) => countriesNamed(l).includes(all[0]!)) && !US_PAPERS.test(asked.replace(/[([]\s*(?:e\.?g\b|for example|such as|like)[^)\]]*[)\]]/gi, " "));
    if (US_PAPERS.test(asked) && !example && !all.includes("United States") && !worksWhereListed(job) && (!job.description || countriesNamed(job.description).includes("United States") || US_CITY.test(job.description))) all = union(all, ["United States"]);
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
  if (named.length || regions.length) return { countries: named, regions, any: /\bor\b|\/|\beither\b/i.test(asked) && !/\bboth\b|\band\b(?!\/or)/i.test(asked), every: !regions.length && /\bPLACE and (?:the |in (?:the )?)?PLACE\b/.test(withoutPlaces(asked)) && !/\bor\b|\//i.test(asked) };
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

const uncited = (profile: Profile): boolean => !profile.workAuthorization.citizenships.some((c) => c.trim());

function factsFor(profile: Profile, country: string): Facts {
  const { statement, citizenships } = profile.workAuthorization;
  const own = [statement, ...profile.facts, ...profile.answers.map((a) => `${a.question} ${a.answer}`)].filter((s) => countriesNamed(s).includes(country));
  return {
    standing: standingIn(profile, country),
    citizen: has(citizenships, country),
    uncited: uncited(profile),
    livesThere: residenceOf(profile) === country,
    resident: own.some((s) => /\b(?:i am|i'm|i hold|i have|as)\b[^.]{0,40}\b(?:permanent residen(?:t|ce|cy)|green card)\b/i.test(s) && !/\b(?:not|no|never|applying|applied|pending)\b/i.test(s)),
  };
}

const same = <T>(list: (T | null)[]): T | null => (list.length && list[0] !== null && list.every((x) => x === list[0]) ? list[0]! : null);

/** The answer over every place the question may mean. */
function over(places: Places, profile: Profile, value: (f: Facts) => YesNo | null, either: boolean, about: Question["about"]): YesNo | null {
  const { citizenships, authorizedCountries } = profile.workAuthorization;
  const one = (c: string) => value(factsFor(profile, c));
  const region = (list: string[]): YesNo | null => {
    const free: Facts = { uncited: uncited(profile), standing: "free", citizen: citizenships.some((c) => EU.includes(normalizeCountry(c))), livesThere: false, resident: false };
    if (about === "citizenship") return value({ ...free, citizen: citizenships.some((c) => list.includes(normalizeCountry(c))), standing: citizenships.some((c) => list.includes(normalizeCountry(c))) ? "free" : "none" });
    // "The EU", for someone who may work in all of it.
    if ((list === EU || list === EEA) && (has(authorizedCountries, "European Union") || has(authorizedCountries, "EU") || citizenships.some((c) => EU.includes(normalizeCountry(c))))) return value(free);
    return same(list.map(one));
  };
  const all = [...places.countries.map(one), ...places.regions.map(region)];
  if (places.any && either && all.includes("Yes")) return "Yes";
  if (places.every && either && all.includes("No")) return "No";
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
  return { question, places, answer: over(places, profile, read, question.about !== "sponsorship", question.about) };
}

/* ---------- what an option says ---------- */

export const polarity = (label: string): YesNo | null => (/^\s*yes\b/i.test(label) ? "Yes" : /^\s*no\b(?! (?:sponsor|visa|need|restriction|longer))/i.test(label) ? "No" : null);
/** A yes or a no by another word, when that word is all the option says. */
const OTHER_YES = /^\W*(?:true|y|i do|i will|i am|i would|i have|correct|affirmative|oui|ja|s[ií])\W*$/i;
const OTHER_NO = /^\W*(?:false|n|i (?:do|will|am|would|have) not|i (?:don|won|haven)['\u2019]t|incorrect|negative|non|nein)\W*$/i;
/** "1 - Yes", "2) No": the number is the list's, not the answer's. */
const unnumbered = (s: string) => s.replace(/^\s*\(?(?:\d{1,2}|[A-Da-d])\s*[-.):\u2013\u2014]\s*(?=(?:yes|no)\b)/i, "");
const sideOf = (l: string): YesNo | null => { const label = unnumbered(l); return polarity(label) ?? (OTHER_YES.test(label) ? "Yes" : OTHER_NO.test(label) ? "No" : null); };
const bareWord = (l: string) => { const s = unnumbered(l); return /^\s*(?:yes|no)\s*[.!]?\s*$/i.test(s) || OTHER_YES.test(s) || OTHER_NO.test(s); };
/** The option without the yes or no it begins with. "No work authorization" begins with none. */
const afterYesNo = (text: string) => tidyText(unnumbered(text)).replace(/^\s*(?:yes|no)\b\s*(?:[,.:;(\u2013\u2014-]+\s*|$|(?=(?:i|i'm|but|and|because|as)\b))/i, "").replace(/\)$/, "");
const NOT_APPLICABLE = /^\W*(?:n\/?a|not applicable|none)\W*$/i;
/** A status with a name. Nobody is given one the profile does not mention. */
const PAPERS: [RegExp, RegExp][] = ([
  "H-?1-?B", "OPT", "CPT", "F-?1", "J-?1", "L-?1", "L-?2", "H-?4", "O-?1", "E-?3", "TN", "EAD", "PGWP", "DACA", "TPS", "blue card", "skilled worker", "graduate visa", "student visa", "study permit", "open work permit", "work permit", "refugee", "asyl\\w*", "tier \\d", "working holiday", "stamp \\d\\w?", "(?:employment|S) pass", "iqama", "settled status", "visas?", "permits?",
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
  if (whole && said.includes(null)) return null;
  return said.includes(true) ? true : null;
}

function claimPart(p: string, profile: Profile, context: string): boolean | null {
  const named = countriesNamed(p);
  // "Anywhere else": what the profile says of the rest of the world.
  if (/\b(?:elsewhere|anywhere else|other countr|outside|any other)\b/i.test(p)) return null;
  // "EU/EEA/UK citizen", "Irish or British citizen": any one of them.
  const areas = regionsNamed(p).flat();
  if (/^(?:(?:i am|i'm|i hold|i have) )?(?:an? )?(?:PLACE|or|\/|,|\s)+(?:citizens?|citizenship|nationals?)$/i.test(withoutPlaces(p)) && (areas.length || named.length > 1)) return uncited(profile) ? null : [...areas, ...named].some((c) => has(profile.workAuthorization.citizenships, c));
  if (areas.length) return null;
  const facts = (named.length ? named : [context]).map((c) => factsFor(profile, c));
  const each = facts.map((f): boolean | null => {
    const nots = negations(p);
    const verdicts: (boolean | null)[] = [];
    const free = f.standing === "free";
    const none = f.standing === "none";
    const settled = f.standing !== "unknown";
    const without = WITHOUT.test(p);
    const may = MAY_WORK.test(p) || /\b(?:authori[sz]ed|eligible)\b/i.test(p);
    // "Not a citizen, authorized to work": which of the two is denied?
    if (nots === 1 && may && CITIZEN.test(p)) return null;
    if (f.uncited && CITIZEN.test(p)) return null;
    if (nots > 1 && !(nots === 2 && /\bnot\b.*\bwithout\b/i.test(p))) return null;
    // "Not authorized to work without sponsorship"
    if (nots === 2) return free ? false : none ? true : null;
    if (without) verdicts.push(free ? (SPONSOR.test(p) || f.citizen || f.resident ? true : null) : none ? false : f.standing === "later" && !(NOW.test(p) && !/\bever\b|\bfuture\b/i.test(p)) ? false : null);
    else if (SPONSOR.test(p) || NEEDS.test(p)) {
      const permitOnly = !SPONSOR.test(p);
      const future = /\bfuture\b|\blater\b|\beventually\b/i.test(p) && !NOW.test(p);
      verdicts.push(free ? (permitOnly && !f.citizen ? null : false) : none ? (future && !/\bever\b/i.test(p) ? null : true) : f.standing === "later" ? (NOW.test(p) && !future ? null : true) : null);
    }
    if (may && !without) {
      const no = nots > 0 || /\bun(?:able|authori[sz]ed)\b/i.test(p);
      verdicts.push(!settled ? null : no ? none : !none && ((LASTING.test(p) && !f.citizen && !f.resident) || (NO_LIMITS.test(p) && !free)) ? null : !none);
    } else if (may && without) verdicts.push(!settled ? null : !none);
    if (/\bcitizens?(?:hip)?\b|\bnationals?\b/i.test(p)) verdicts.push(nots ? !f.citizen : f.citizen);
    if (/\bpermanent residen|\bgreen card\b|\bpermanent (?:right|visa)|\bindefinite leave\b/i.test(p)) verdicts.push(nots ? (f.resident ? false : none ? true : null) : f.resident ? true : f.citizen || none ? false : null);
    for (const [re, loose] of PAPERS) {
      if (!re.test(p) || without || SPONSOR.test(p) || NEEDS.test(p)) continue;
      const mine = [profile.workAuthorization.statement, ...profile.facts, ...profile.answers.map((a) => a.answer)].some((s) => loose.test(s));
      verdicts.push(nots ? (mine ? null : f.citizen || none ? true : null) : mine ? null : f.citizen || (none && !f.livesThere) ? false : null);
    }
    return verdicts.includes(false) ? false : verdicts.length && verdicts.every((v) => v === true) ? true : null;
  });
  return same(each);
}

/** Words an option may hold besides those a question may. */
const OPTION_WORDS = /^(?:citizens?|citizenship|nationals?|resident|residents|residency|green|card|holder|cannot|but|because|since|ever|individual|person|company|using|use|unauthori[sz]ed|india|currently)$/i;

/** When an answer about a sponsor is a time and nothing else: "Yes, now", "Yes, in the future". */
function timeOnly(said: string, t: Pick<Truth, "places"> & Partial<Pick<Truth, "question">>, profile: Profile): boolean | null {
  const s = said.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  if (t.question?.about === "sponsorship" && /^not (?:now|currently) (?:or|and|nor) (?:not )?(?:ever |later |)(?:in (?:the )?future)?$/.test(s)) return same(t.places.countries.map((c) => standingIn(profile, c)).map((st) => (st === "free" ? true : st === "none" || st === "later" ? false : null)));
  if (t.question?.about !== "sponsorship" || !/^(?:now|currently|today|in the future|in future|later|at some point|at any time|or|and|either|both|\s)+$/.test(s)) return null;
  const now = /now|currently|today/.test(s);
  const later = /future|later|point|any time/.test(s);
  const each = t.places.countries.map((c) => standingIn(profile, c)).map((st) => (st === "free" ? false : st === "none" ? (now ? true : null) : st === "later" ? later && !(now && /\band\b/.test(s)) : null));
  return same(each);
}

/** What an option says of the candidate, over the places the question may mean. True only when all of it is. */
export function claimOf(text: string, t: Pick<Truth, "places"> & Partial<Pick<Truth, "question">>, profile: Profile, whole = false): boolean | null {
  const said = afterYesNo(text).replace(/\bnon-? ?(?:US |UK |EU )?citizens?\b/gi, "not a citizen").replace(/\bforeign nationals?\b/gi, "not a citizen");
  const countries = union(t.places.countries, ...t.places.regions);
  if (!said || !countries.length) return null;
  const time = timeOnly(said, t, profile);
  if (time !== null) return time;
  const claim = same(countries.map((c) => claimIn(said, profile, c, whole)));
  return claim && whole && strangeWords(said.replace(/\b(in (?:the )?[\p{L} ]+?) only\b/giu, "$1"), OPTION_WORDS).length ? null : claim;
}

/** Names a paper or a status the profile says nothing about. */
function unheardOf(text: string, profile: Profile): boolean {
  const own = [profile.workAuthorization.statement, ...profile.facts, ...profile.answers.map((a) => a.answer)].join(" | ");
  const lasting = /\bpermanent residen\w*|\bgreen card\b|\bindefinite leave\b|\bsettled status\b/i;
  return (PAPERS.some(([re, loose]) => re.test(text) && !loose.test(own)) || (lasting.test(text) && !lasting.test(own))) && !WITHOUT.test(text) && !NEEDS.test(text);
}

export const LEFTOVER = /^\W*(?:others?(?: \(?please (?:specify|explain)\)?)?|neither(?: of (?:the above|these))?|none of (?:the above|these))\W*$/i;

/**
 * The one option that is true, when the profile settles it: a plain yes or no, or the only statement that is true
 * while every other is false. Null when none or several could be.
 */
export function trueOption<T extends { label: string }>(options: T[], t: Truth, profile: Profile): T | null {
  const real = options.filter((o) => o.label.trim() && !/^\W*(?:select|choose|please select|pick)\b/i.test(o.label));
  if (t.question.kind === "yesno" && t.answer) {
    const sided = real.filter((o) => sideOf(o.label) === t.answer);
    if (sided.length) {
      const truly = (o: T) => bareWord(o.label) || (claimOf(o.label, t, profile, true) === true && !unheardOf(o.label, profile));
      const fits = sided.filter((o) => bareWord(o.label) || claimOf(o.label, t, profile) !== false);
      if (fits.length === 1) return truly(fits[0]!) ? fits[0]! : null;
      const sure = fits.filter((o) => !bareWord(o.label) && truly(o));
      return sure.length === 1 && fits.every((o) => o === sure[0] || claimOf(o.label, t, profile, true) === false) ? sure[0]! : null;
    }
    if (real.some((o) => sideOf(o.label))) return null;
  }
  // "Other" is not for someone an option fits. "Neither" is for whom every other one is false.
  const rest = real.filter((o) => LEFTOVER.test(o.label));
  if (rest.length === 1 && real.length > 2) {
    const named = real.filter((o) => o !== rest[0]);
    const said = named.map((o) => claimOf(o.label, t, profile, true));
    if (said.includes(null)) return null;
    const fit = named.filter((_, i) => said[i] === true);
    if (fit.length) return fit.length === 1 && !unheardOf(fit[0]!.label, profile) ? fit[0]! : null;
    return /^\W*(?:neither|none of (?:the|these))/i.test(rest[0]!.label) ? rest[0]! : null;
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

/** Their own statement, all of it. A piece of one can say the opposite: "a United States citizen" stands in "I am not a United States citizen". */
const sameWords = (a: string, b: string): boolean => { const bare = (x: string) => x.toLowerCase().replace(/[\s.]+/g, " ").trim(); return bare(a) !== "" && bare(a) === bare(b); };

/**
 * Why an answer about the right to work may not go in, or null when it may. A yes or a no has to be the true one,
 * and words beside it must not say anything false. Whoever answered is held to this: JEV, the writer, the memory.
 */
export function refuseRights(t: Truth, value: string, profile: Profile, ownAnswer: string | null): string | null {
  const said = sideOf(value);
  const says = `the answer "${value.slice(0, 30)}"`;
  const where = t.places.countries.length === 1 ? t.places.countries[0]! : listed(t.places.countries) || "this job";
  const own = ownAnswer !== null && (sameWords(ownAnswer, value) || (bareWord(value) && polarity(ownAnswer) !== null && polarity(ownAnswer) === said));
  const claim = claimOf(value, t, profile) === false ? false : claimOf(value, t, profile, true);
  const quoted = sameWords(profile.workAuthorization.statement, value);
  if (claim === false && !quoted) return `${says} does not match the profile for ${where}`;
  if (t.question.kind === "open") {
    if (own || quoted) return null;
    if (bareWord(value)) return `${says} does not say enough here, so the answer is yours`;
    if (NOT_APPLICABLE.test(value) && SPONSOR.test(t.question.asked) && same(t.places.countries.map((c) => needsSponsor(factsFor(profile, c)))) === "Yes") return `${says} does not match the profile, which says you need sponsorship for ${where}`;
    // "None" for the visa of someone who needs or holds one, or for the status of anyone but a citizen.
    const settledThere = (c: string) => standingIn(profile, c) === "free" && (!/\bstatus\b/i.test(t.question.asked) || has(profile.workAuthorization.citizenships, c));
    if (NOT_APPLICABLE.test(value) && !(t.places.countries.length && t.places.countries.every(settledThere))) return `${says} is not plainly true of you, so the answer is yours`;
    if (unheardOf(value, profile)) return `${says} names a status your profile does not mention, so the answer is yours`;
    // "Which country are you a citizen of?"
    const named = t.question.about === "citizenship" ? countriesNamed(value) : [];
    if (named.length && named.every((c) => has(profile.workAuthorization.citizenships, c)) && strangeWords(value, OPTION_WORDS).length === 0) return null;
    return claim === true || NOT_APPLICABLE.test(value) ? null : `your profile does not say whether "${value.slice(0, 40)}" is true, so the answer is yours`;
  }
  if (t.answer === null) return own ? null : said === null && claim === true ? null : `${rightsAsk(t)} Your profile does not settle it, so the answer is yours`;
  if (said === t.answer && !own && unheardOf(value, profile)) return `${says} names a status your profile does not mention, so the answer is yours`;
  if (said !== null && said === t.answer && !own && !quoted && !bareWord(value) && claim !== true) return `${says} says more than your profile does, so the answer is yours`;
  if (said !== null) return said === t.answer ? null : `${says} does not match the profile, which says ${t.answer} for ${where}`;
  if (own || quoted || claim === true) return null;
  if (NOT_APPLICABLE.test(value)) return `${says} is no answer to a question the profile answers with ${t.answer}`;
  return `your profile does not say whether "${value.slice(0, 40)}" is true, so the answer is yours`;
}
