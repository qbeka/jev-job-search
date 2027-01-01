/**
 * Turns a dumped form into a fill plan with one JEV call per chunk of fields.
 *
 * Text-like fields: a choice over every profile key, bank intent and special
 * key, so the answer is "which value goes here" in one shot.
 * Select, radio and combobox fields: a choice over the field's own options
 * (plus "none") given the candidate's facts, so the answer is the option.
 * Checkboxes: a noul, "should this be checked".
 * File inputs: resume upload, no model needed.
 */
import { normalizeCountry, postingCountries } from "../jobs/countries.js";
import { FORM, CACHE, PATHS } from "../config.js";
import { hashOf, KeyedCache } from "../util/cache.js";
import { isoOf, shapedForBox, toYmd } from "../util/dates.js";
import type { JevClient } from "../jev/client.js";
import { choice, noul } from "../jev/questions.js";
import type { Answer, ChoiceAnswer, NoulAnswer, Questions } from "../jev/types.js";
import { ALL_KEYS, isProfileKey, isSpecialKey, profileFacts, valueFor, type FieldKey } from "../profile/fieldKeys.js";
import { monthName, monthYearWords, sponsorshipLater, type Profile } from "../profile/schema.js";
import { BANK_INTENTS } from "../answers/bank.js";
import type { Job } from "../jobs/normalize.js";
import { withDistinctLabels, type DumpedField, type FieldsDump, type FillPlan, type PlannedField } from "./fields.js";
import { regionPlan } from "./region.js";
import { LEFTOVER, claimOf, placesOf, polarity, questionOf, refuseRights, residenceOf, standingIn, trueOption, truthOf, type FormFields, type Question, type Truth, type YesNo } from "./workRights.js";
import { documentPolicy, documentsFor, tailorJob, type DocumentPolicy } from "../documents/tailor.js";
import { loadQueue } from "../jobs/queue.js";

export { polarity, residenceOf };

const NONE = "__none__";

export function buildFormState(profile: Profile, job: Job, dump: FieldsDump, fields: DumpedField[]): Record<string, unknown> {
  const later = sponsorshipLater(profile);
  const { countries, remoteAnywhere } = postingCountries(job.locations);
  const country = countries.length ? countries.join(" or ") : remoteAnywhere ? "remote, no country given" : "unknown";
  const known = countries.length === 1 && standingIn(profile, countries[0]!) !== "unknown";
  return {
    page: { url: dump.url, title: dump.title, context: dump.context },
    job: { company: job.company, title: job.title, locations: job.locations, country },
    candidate: {
      facts: profileFacts(profile),
      work_authorization: {
        citizenships: profile.workAuthorization.citizenships,
        authorized_without_sponsorship_in: profile.workAuthorization.authorizedCountries,
        // Only when the profile lists any, so the plans cached for every other profile stay valid.
        ...(later.length ? { authorized_now_but_needs_sponsorship_later_in: later } : {}),
        needs_sponsorship_elsewhere: profile.workAuthorization.requiresSponsorshipElsewhere,
        statement: profile.workAuthorization.statement,
        for_this_job: known ? authForCountry(profile, countries[0]!) : "depends on the country the question means",
      },
      education: {
        ...profile.education[0],
        degree_start: degreeDate(profile.education[0]?.startMonth, profile.education[0]?.startYear),
        degree_end_or_graduation: degreeDate(profile.education[0]?.gradMonth, profile.education[0]?.gradYear),
      },
      /** What the candidate has done, so a count or a yes/no about it is answered from the record and not guessed. */
      background: {
        experience: profile.experience.map((e) => ({ company: e.company, title: e.title, location: e.location, start: e.start, end: e.end, current: e.current })),
        internships_and_jobs_held: profile.experience.length,
        projects: profile.projects.map((p) => ({ name: p.name, role: p.role, start: p.start, end: p.end })),
        skills: profile.skills,
        spoken_languages: profile.spokenLanguages,
        notes: profile.facts,
      },
      // Sensitive answers go to the model only for a page that asks about them.
      demographics: fields.some(asksDemographics) ? profile.demographics : "not asked on this page",
      preferences: profile.preferences,
      /** The candidate's own answers to recurring questions. They outrank any guess. */
      standing_answers: profile.answers,
      gpa_policy: "Only give a GPA if the field is required. The cumulative GPA is " + (profile.education[0]?.gpa?.cumulative ?? "not provided") + " on a 4.0 scale.",
      rules: [
        later.length
          ? `The candidate may work without sponsorship only in: ${profile.workAuthorization.authorizedCountries.join(", ")}. They are also authorized to work now in: ${later.join(", ")}, but will need visa sponsorship there in the future. Never claim work authorization anywhere else.`
          : `The candidate may work without sponsorship only in: ${profile.workAuthorization.authorizedCountries.join(", ")}. Never claim work authorization anywhere else.`,
        "Never write a cover letter.",
        "Salary expectation is left blank or set to negotiable.",
        "Marketing opt-ins are optional and left unchecked. Consent and acknowledgement boxes required to apply are checked.",
        "A Start Date or End Date that follows School, Degree or Field of Study fields is the degree's start or end, never the job start. The job start is only asked by fields that say available, start work, or join.",
      ],
    },
    fields: fields.map((f, i) => ({
      id: f.id,
      kind: f.kind,
      section: f.section,
      /** Labels of the two fields just above this one: "Start Date" after "School" and "Degree" is an education date. */
      preceded_by: fields.slice(Math.max(0, i - 2), i).map((p) => p.label).filter(Boolean),
      label: f.label,
      hint: f.hint,
      placeholder: f.placeholder,
      name: f.name,
      autocomplete: f.autocomplete,
      required: f.required,
      options: hasChoosableOptions(f) ? f.options.map((o) => o.label) : [],
    })),
  };
}

/** Raised whenever the gates below change, so a plan cached under the old rules is not reused. */
const PLAN_VERSION = 18;

/** A box that asks for somebody else's contact details: a reference, a supervisor, an emergency contact. Never the applicant's. */
const OTHER_PERSON = /\b(reference|referee|referr(?:al|er)|referred by|supervisor|manager|emergency|next of kin|recruiter|contact person|guardian|parent|spouse|alternate|secondary)\b/i;
/** A tick that accepts something: terms, an agreement, a notice. */
const AGREEMENT_Q = /\b(agree|agreement|acknowledg|consent|terms|privacy|arbitration|attest|certify|accept)/i;
/** Ticks that say the application is true or that a privacy notice was read: every application needs them. */
/**
 * The part of a date a box labelled Month, Day or Year takes, as a plain number. Null when the box
 * is not one of those, or the value is not a date. A date that names only a month is its first day.
 */
export function datePart(label: string, value: string): string | null {
  const which = /^\s*(month|mm|day|dd|year|yyyy)\s*\*?\s*$/i.exec(label)?.[1]?.toLowerCase();
  const d = which ? toYmd(value) : null;
  if (!which || !d) return null;
  return String(which.startsWith("m") ? d.month : which.startsWith("d") ? d.day : d.year);
}

/** A question about working on site, in an office or in a city the person would move to. */
const WORKPLACE_Q = /\brelocat|\bon[- ]?site\b|\bin[- ](?:the[- ])?office\b|\bin[- ]person\b|\bbased in\b|\bcommut|\bhybrid\b/i;
/** A name box that asks for the whole name: "Name (first & last)", "First and last name", "Full name". */
const BOTH_NAMES = /\bfirst\b[^.]{0,12}\blast\b|\bfull name\b/i;
/** A box that says the person goes by a name other than their legal one. */
const PREFERRED_NAME_BOX = /\b(i have|i use|i go by)\b[^.]{0,30}\b(preferred|different|another) name\b/i;
const ROUTINE_AGREEMENT = /\b(privacy|true|accurate|correct|complete|information (?:i|provided|above)|data (?:protection|processing))/i;

export type Category = "contact_other" | "authorization" | "sponsorship" | "agreement" | "general";

/** A voluntary self-identification question: gender, race, veteran or disability status, age and the like. */
const DEMOGRAPHIC_Q = /\b(gender|sex\b|pronoun|race\b|racial|ethnic|hispanic|latin[oax]|veteran|disab|sexual orientation|transgender|lgbt|date of birth|birth ?date|\bage\b|self[- ]identif|eeo|equal (employment )?opportunity|demographic)/i;
export const asksDemographics = (f: Pick<DumpedField, "label" | "section" | "hint">): boolean => DEMOGRAPHIC_Q.test(`${f.label} ${f.section ?? ""} ${f.hint ?? ""}`);

/** What kind of answer a field asks for, from its question. The kinds that must be true get stricter rules. */
export function categoryOf(f: Pick<DumpedField, "label" | "section" | "hint" | "kind">): Category {
  const words = `${f.label} ${f.section ?? ""}`;
  if ((f.kind === "email" || f.kind === "tel") && OTHER_PERSON.test(`${words} ${f.hint ?? ""}`)) return "contact_other";
  if (f.kind === "checkbox") return AGREEMENT_Q.test(words) ? "agreement" : "general";
  const about = questionOf(f, { company: "" })?.about;
  return about === "authorization" || about === "sponsorship" ? about : "general";
}

/**
 * The one country a question about the right to work means: the one it names; else the person's own, when it asks
 * about where they live; else the posting's. Null when none of these says, or when they say several.
 */
export function countryOf(label: string, job: Job, profile: Profile, form: FormFields = []): string | null {
  const q: Question = questionOf({ label, section: "", hint: "", kind: "text" }, job) ?? { kind: "open", read: () => null, asked: label, around: "", about: "authorization" };
  const { countries, regions } = placesOf(q, job, profile, form);
  return countries.length === 1 && !regions.length ? countries[0]! : null;
}

/** What a field asks about the right to work, for the kinds of field that can take an answer to it. */
function rightsIn(f: Pick<DumpedField, "label" | "section" | "hint" | "kind">, profile: Profile, job: Job, form: FormFields): Truth | null {
  if (["email", "tel", "url", "file", "number", "date", "calendar"].includes(f.kind)) return null;
  if (f.kind !== "checkbox") return truthOf(f, profile, job, form);
  // A box is an option of the question above it, or a statement of its own.
  const asked = f.section ? truthOf({ label: f.section, section: "", hint: f.hint, kind: "radio" }, profile, job, form) : null;
  return asked && f.section.trim() !== f.label.trim() ? asked : null;
}

/** A box beside a statement about the right to work: true to tick it, false to leave it, null when the profile does not say. Undefined when it states nothing of the kind. */
function boxClaim(f: Pick<DumpedField, "label" | "section" | "hint" | "kind">, profile: Profile, job: Job, form: FormFields): boolean | null | undefined {
  const above = rightsIn(f, profile, job, form);
  if (above) {
    const side = polarity(f.label);
    const claim = claimOf(f.label, above, profile, true);
    if (side && above.answer) return side === above.answer && claim !== false;
    if (side) return null;
    if (claim !== null) return claim;
    return AGREEMENT_Q.test(f.label) && !questionOf({ label: f.label, section: "", hint: "", kind: "radio" }, job) ? undefined : null;
  }
  if (f.label.length > 260) return undefined;
  const own = truthOf({ label: f.label, section: "", hint: "", kind: "radio" }, profile, job, form);
  if (!own) return undefined;
  // "Sponsorship not required", a few words beside a box: a tick says it is so, and this cannot tell.
  if (own.question.kind !== "yesno") return f.label.trim().split(/\s+/).length <= 8 ? null : undefined;
  // Ticking a statement or a question says yes to it.
  return own.answer === null ? null : own.answer === "Yes";
}

/** The true answer to a question about the right to work, from the profile. Null when it does not follow. */
export function truthFor(category: Category, label: string, profile: Profile, job: Job, form: FormFields = []): YesNo | null {
  const t = truthOf({ label, section: "", hint: "", kind: "text" }, profile, job, form);
  if (t?.question.kind === "yesno") return t.answer;
  if (t || (category !== "authorization" && category !== "sponsorship") || /\b(?:not|without|no|never)\b/i.test(label)) return null;
  // A label with no question in it ("Status"), which JEV read as one of the two.
  const plainly = category === "authorization" ? "Are you authorized to work in the country of this job?" : "Will you require sponsorship to work in the country of this job?";
  return truthOf({ label: plainly, section: "", hint: label, kind: "text" }, profile, job, form)?.answer ?? null;
}

/** The option or word that is true for a question the profile settles, whoever was going to answer it. Null when it settles none. */
export function settledRights(f: DumpedField, profile: Profile, job: Job, form: FormFields = []): { value: string; label: string } | null {
  if (f.kind === "checkbox") return null;
  const t = rightsIn(f, profile, job, form);
  if (!t) return null;
  if (f.options.length) return trueOption(f.options, t, profile);
  return t.answer && (f.kind === "text" || f.kind === "textarea" || f.kind === "radio" || f.kind === "combobox") && t.question.kind === "yesno" ? { value: t.answer, label: t.answer } : null;
}

/** What binds or exposes the person beyond the application itself. A general yes to terms and notices never covers these. */
const BINDING = /\bNDA\b|non-?disclosure|confidentiality agreement|arbitrat|class action|jury trial|non-?compet|non-?solicit|background (?:check|screening|investigation)|consumer report|credit (?:check|report)|drug (?:test|screen)|polygraph|criminal|penalt(?:y|ies) of (?:law|perjury)|assignment of inventions?|\binvestigat(?:e|ion)|releas(?:e|ing) .{0,80}liabilit|\bwaiv(?:e|er|ing)\b|indemnif|hold harmless|\b(?:I-9|W-4|TD1)\b|government (?:form|application)/i;
const AGREES = /\b(i agree|tick)\b/i;

/**
 * True when the person's standing answers say the tool may accept agreements for them. For one that binds them
 * (an NDA, arbitration, a background check) their standing answer has to name that very thing, or be to this question.
 */
export function approvesAgreements(profile: Profile, label = ""): boolean {
  const binding = BINDING.exec(label)?.[0].toLowerCase().replace(/[^a-z ]/g, "");
  return profile.answers.some((a) => AGREES.test(a.answer) && (binding
    ? ` ${a.question.toLowerCase().replace(/[^a-z ]/g, "")}`.includes(` ${binding}`)
    : /agreement|acknowledg|terms|attestation/i.test(a.question)));
}

/** A line that certifies the application is true, as opposed to one that signs a contract. */
const CERTIFIES = /\b(?:true|accurate|correct|complete|truthful)\b/i;
const ATTESTS = /\b(?:attest|certify|affirm|declare|confirm|signature|sign|sign(?:ed|ing)|initials?)\b/i;
/** True when the person said once that their typed name or initials may certify that an application is true. */
export const signsFor = (profile: Profile): boolean => profile.answers.some((a) => /typed name or initials/i.test(a.question) && polarity(a.answer) === "Yes");

/** The name or initials to type under a statement that the application is true. Null when it is not one, or they never allowed it. */
export function signatureFor(f: Pick<DumpedField, "label" | "section" | "hint" | "kind">, profile: Profile): string | null {
  if (f.kind !== "text" || !signsFor(profile)) return null;
  const words = `${f.label} ${f.section ?? ""} ${f.hint ?? ""}`;
  if (BINDING.test(words) || !CERTIFIES.test(words) || !ATTESTS.test(words)) return null;
  const { first, last } = profile.name;
  if (/\binitials?\b/i.test(words)) return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
  return SIGNATURE_LABEL.test(words) || /\bsignature\b|\bsign\b/i.test(words) ? `${first} ${last}` : null;
}

/** True when the person said once that small gaps, like which office or how much a field interests them, may be worked out from their profile. */
export const allowsGaps = (profile: Profile): boolean => profile.answers.some((a) => /small gaps on forms/i.test(a.question) && polarity(a.answer) === "Yes");

/** What is never worked out for anyone, whatever they allowed: a claim about them, a promise, or anything the law or an offer turns on. */
const VITAL = new RegExp([
  "authori[sz]|\\bvisa|sponsor|citizen|national(?:ity|s)?\\b|\\bpermit|clearance|right to work|eligib|immigra|export control|passport|security number|\\bssn\\b|\\bsin\\b",
  "degree|diploma|\\bgpa\\b|\\bgrade|school|universit|colleg|graduat|major\\b|certificat|licen[cs]e|transcript|test score",
  "salar|compensation|\\bpay\\b|\\bwage|\\brate\\b|remunerat|bonus|\\bequity\\b",
  "experience|proficien|fluen|\\bskill|how (?:many|much|long|well|often)|years?\\b|familiar|have you|did you|are you (?:currently|able|willing|a |an |on )|can you|do you (?:have|hold|own|know|use|live|currently)|will you|would you be (?:able|willing|open)",
  "employ|worked (?:for|at|with)|\\brefer|relative|related to|family member|conflict of interest|government (?:official|employee)|politically",
  "relocat|commut|travel|on-?site|in[- ]office|hybrid|shift|overtime|weekend|hours|\\bdate\\b|\\bstart|notice|availab|deadline|offer",
  "agree|consent|acknowledg|certif|attest|confirm|declar|\\bsign|privacy|terms\\b|\\bpolicy|\\bsms\\b|text messages?",
  "health|medical|medicat|accommodat|disab|injur|\\b18\\b|\\b21\\b|\\bage\\b|criminal|convict|arrest|lawsuit|litigation",
  "address|phone|e-?mail|\\bname\\b|emergency|where (?:are|do) you",
].join("|"), "i");
/** Whether a question is small enough to work out: what someone would rather do or finds interesting, never what is true of them. */
export const smallGap = (f: Pick<DumpedField, "label" | "section" | "hint" | "options">, question = ""): boolean => {
  const words = `${question} ${f.label} ${f.section ?? ""} ${f.hint ?? ""}`;
  return !VITAL.test(words) && !BINDING.test(words) && !asksDemographics({ label: words, section: "", hint: "" });
};

/** "Have you applied to us before?" Nothing in a resume settles it. "Applied machine learning" is not it. */
const APPLIED_Q = /\bappl(?:ied|y) (?:here|to|with|for|at)\b[^?]*\b(?:before|previously|in the past|(?:past|last) \w+ (?:days|weeks|months|years?))\b|\b(?:previously|ever|already|recently) (?:applied|submitted an application)\b(?! (?:machine|deep|statistic|math))|\b(?:previous|prior|past) applications?\b/i;
/** "Are you active on our platform?" asks about the person's own use of the product. */
const PLATFORM_Q = /\bactive on (?:the|our|this) (?:platform|app|site|service)\b/i;
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const mentions = (text: string, name: string) => plain(name).length > 1 && ` ${plain(text)} `.includes(` ${plain(name)} `);

export const asksAppliedBefore = (label: string): boolean => APPLIED_Q.test(label);

/**
 * Whether the candidate applied to this employer before, from their standing answers only. An answer to
 * "Which companies have you applied to before?" is the whole list, so a company not on it is No. One to
 * "Some companies you have applied to before" can only ever say Yes. Null when they have not said.
 */
export function appliedBefore(label: string, profile: Profile, job: Pick<Job, "company">): "Yes" | "No" | null {
  const about = `${label} ${job.company}`;
  const own = profile.answers.find((a) => plain(a.question) === plain(label) || (APPLIED_Q.test(a.question) && mentions(a.question, job.company)));
  const said = own ? polarity(own.answer) : null;
  if (said) return said;
  const lists = profile.answers.filter((a) => /^(which|some) (companies|employers)\b.*\bappl(ied|y)\b/i.test(a.question.trim()));
  if (lists.some((a) => a.answer.split(/[,;\n]+/).some((name) => mentions(about, name)))) return "Yes";
  return lists.some((a) => /^which/i.test(a.question.trim())) ? "No" : null;
}

const TICKED = /^(true|yes|1|on|checked)$/i;

/** True for a question about the person's own use of the company's product that nothing in the profile speaks to. */
function unknownUse(label: string, profile: Profile, job: Pick<Job, "company">): boolean {
  const name = job.company.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const uses = name.length > 1 && new RegExp(`\\b(?:experience|familiar(?:ity)?|experienced) with ${name}(?![\\p{L}\\p{N}])|\\b(?:use|used|using|user of|customer of|account with) ${name}(?![\\p{L}\\p{N}])|${name} (?:user|customer|account|member)\\b`, "iu").test(label);
  if (!uses && !PLATFORM_Q.test(label)) return false;
  const { answers, facts, skills, experience, projects, summary } = profile;
  return !answers.some((a) => plain(a.question) === plain(label)) && !mentions(JSON.stringify({ answers, facts, skills, experience, projects, summary }), job.company);
}

/**
 * Why an answer about the right to work may not go in, or null when it may: the option must say
 * what the profile says for the country the question means. Used for JEV's picks and the writer's.
 */
export function gateAnswer(f: Pick<DumpedField, "label" | "section" | "hint" | "kind">, value: string, profile: Profile, job: Job, form: FormFields = []): string | null {
  if (asksAppliedBefore(f.label)) {
    const truth = appliedBefore(f.label, profile, job);
    if (truth === null) return "only you know whether you applied to them before";
    const said = polarity(value);
    return said !== null && said !== truth ? `the answer "${value.slice(0, 30)}" does not match your standing answers, which say ${truth}` : null;
  }
  // Whoever answered, a tick that binds the person beyond the application needs their own word for it.
  if (f.kind === "checkbox" && BINDING.test(f.label) && categoryOf(f) === "agreement" && TICKED.test(value) && !approvesAgreements(profile, f.label)
    && !profile.answers.some((a) => plain(a.question) === plain(f.label) && /^(yes|true|i agree)/i.test(a.answer.trim()))) return "accepting this is yours to decide";
  if (f.kind !== "text" && f.kind !== "textarea" && unknownUse(f.label, profile, job)) return "only you know whether you use their product";
  const mine = profile.answers.find((a) => plain(a.question) === plain(f.label))?.answer ?? null;
  if (f.kind === "checkbox") {
    if (!TICKED.test(value)) return null;
    const claim = boxClaim(f, profile, job, form);
    if (claim === false) return `ticking "${f.label.slice(0, 40)}" does not match the profile`;
    return claim === null && !/^(yes|true|i agree)/i.test(mine?.trim() ?? "") ? `your profile does not say whether "${f.label.slice(0, 60)}" is true, so the answer is yours` : null;
  }
  const t = rightsIn(f, profile, job, form);
  if (t) return refuseRights(t, value, profile, mine);
  // "Which statement applies to you?" The option, not the question, says it is about the right to work.
  if (["select", "radio", "combobox"].includes(f.kind) && /^\W*(?:(?:yes|no)\W+)?(?:i|i'm|i\u2019m)\b/i.test(value) && value !== mine) {
    const own = truthOf({ label: value, section: "", hint: "", kind: "radio" }, profile, job, form);
    if (own && own.answer !== "Yes") return own.answer === "No" ? `the answer "${value.slice(0, 30)}" does not match the profile` : `your profile does not say whether "${value.slice(0, 40)}" is true, so the answer is yours`;
  }
  // "Neither", under statements about the right to work: true only when none of them is. A list with no such statement
  // ("How did you hear about us?" with "I know someone there") is not about that, and "Other" is a plain answer to it.
  if (LEFTOVER.test(value) && value !== mine) {
    const statements = ((f as Partial<DumpedField>).options ?? []).filter((o) => o.label !== value && /^\W*(?:i|i'm|i\u2019m)\b/i.test(o.label))
      .map((o) => truthOf({ label: o.label, section: "", hint: "", kind: "radio" }, profile, job, form));
    if (statements.some(Boolean) && statements.some((t) => t?.answer !== "No")) return `your profile does not say whether "${value.slice(0, 40)}" is true, so the answer is yours`;
  }
  return null;
}

/**
 * The true answers for one country. Authorized means the candidate may work there now; sponsorship
 * means they will need it now or later, so a country in `authorizedWithSponsorshipLater` is Yes to both.
 */
export function authForCountry(profile: Profile, country: string): { authorized: YesNo; requires_sponsorship: YesNo } {
  const standing = standingIn(profile, normalizeCountry(country));
  return { authorized: standing === "none" || standing === "unknown" ? "No" : "Yes", requires_sponsorship: standing === "free" ? "No" : "Yes" };
}

const TEXT_KINDS = new Set(["text", "email", "tel", "url", "number", "date", "calendar", "textarea"]);

/** Input types whose value is fixed by the type itself; JEV only picks among the matching keys. */
const KEYS_BY_KIND: Partial<Record<string, string[]>> = {
  url: ["linkedin_url", "github_url", "website_url", "leave_blank"],
};

export function questionsFor(fields: DumpedField[]): Questions {
  const q: Questions = {};
  const keyCriteria: Record<string, string> = { ...ALL_KEYS };
  for (const [intent, desc] of Object.entries(BANK_INTENTS)) keyCriteria[`bank:${intent}`] = desc;
  for (const f of fields) {
    const section = f.section ? ` in the "${f.section}" section` : "";
    const i = fields.indexOf(f);
    const before = fields.slice(Math.max(0, i - 2), i).map((p) => p.label).filter(Boolean);
    const context = before.length ? ` (directly after the fields ${before.map((b) => `"${b.slice(0, 40)}"`).join(" and ")})` : "";
    const title = `Field "${f.label || f.placeholder || f.name}"${section}${context}${f.hint ? ` (${f.hint.slice(0, 120)})` : ""}${f.required ? ", required" : ", optional"}`;
    if (f.kind === "email" || f.kind === "tel") continue; // fixed by the input type; see planField
    const restricted = KEYS_BY_KIND[f.kind];
    if (restricted) {
      q[f.id] = choice(`${title}, an input of type ${f.kind}: which value should fill it?`, Object.fromEntries(restricted.map((k) => [k, keyCriteria[k] as string])));
    } else if (TEXT_KINDS.has(f.kind)) {
      q[f.id] = choice(`${title}: which value should fill it?`, keyCriteria);
    } else if (f.kind === "select" || f.kind === "radio" || f.kind === "combobox") {
      const opts = f.options;
      if (!hasChoosableOptions(f)) {
        // No list yet, or one too long to show (countries, schools): JEV names the value and code finds it in the list.
        q[f.id] = choice(`${title}: a dropdown ${opts.length ? `with ${opts.length} options, too many to list` : "whose options are not visible yet"}. Which value belongs in it?`, keyCriteria);
        continue;
      }
      const criteria: Record<string, string> = {};
      opts.forEach((o, i) => (criteria[`o${i}`] = o.label || o.value));
      criteria[NONE] = f.required ? "No option fits the candidate at all" : "Leave unselected: optional and not applicable";
      q[f.id] = choice(`${title}: which option is correct for the candidate?`, criteria);
    } else if (f.kind === "checkbox") {
      q[f.id] = noul(`${title}: should this checkbox be checked for the candidate?`, {
        true: "A consent, acknowledgement, terms or accuracy box needed to submit, or a true statement about the candidate",
        false: "A marketing or alert opt-in, or a statement that is not true of the candidate",
      });
    }
  }
  return q;
}

/** A list JEV can pick from directly: present, and short enough to show whole. */
export function hasChoosableOptions(f: DumpedField): boolean {
  return (f.kind === "select" || f.kind === "radio" || f.kind === "combobox") && f.options.length > 0 && f.options.length <= FORM.maxOptionsForJev;
}

const SALARY_LABEL = /salary|compensation|desired pay|expected pay|pay (rate|range|expectation)|hourly rate|wage/i;

const EDUCATION_NEIGHBOUR = /school|university|college|degree|field of study|major|education|graduat|start date|end date/i;
const DATE_LABEL = /^(start|end)\s*(?:date)?\s*(month|year)?$/i;

/** "September", "Sep" or "9" as a month number. */
const monthSaid = (s: string): number | undefined => {
  const n = /^\d{1,2}$/.test(s) ? Number(s) : ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(s.slice(0, 3).toLowerCase()) + 1;
  return n >= 1 && n <= 12 ? n : undefined;
};

/** A degree date as the writer sees it: "May 2027 (month 5)", or "2027 (month not given)" when the profile has only the year. */
const degreeDate = (m: number | undefined, y: number | undefined) => (y === undefined ? "not given" : m ? `${monthName(m)} ${y} (month ${m})` : `${y} (month not given)`);

/**
 * A Start Date or End Date select that sits right after education fields is
 * the degree's dates. That is a fact from the profile, so it is resolved in
 * code: month selects get the month (by name or number), year selects the year.
 * Returns null when the field is not one of these.
 */
export function educationDatePlan(f: DumpedField, previous: DumpedField[], profile: Profile): PlannedField | null {
  // Greenhouse has the year of a degree typed, beside a list of months.
  const typedYear = (f.kind === "text" || f.kind === "number") && /\byear$/i.test(f.label.trim());
  if (!DATE_LABEL.test(f.label.trim()) || (!typedYear && ((f.kind !== "select" && f.kind !== "combobox") || f.options.length === 0))) return null;
  if (!previous.some((p) => EDUCATION_NEIGHBOUR.test(p.label))) return null;
  const edu = profile.education[0];
  if (!edu) return null;
  const isStart = /^start/i.test(f.label.trim());
  // A date the profile leaves out is asked for in plain words, once: the candidate's own answer is used from then on.
  const asks = (part: "month" | "year") => `What ${part} ${isStart ? "did you start" : "do you finish"} at ${edu.school}?`;
  const said = (part: "month" | "year") => profile.answers.find((a) => plain(a.question) === plain(asks(part)))?.answer.trim() ?? "";
  const saidYear = Number(/\b(?:19|20)\d\d\b/.exec(said("year"))?.[0]) || undefined;
  if (typedYear) {
    const typed = (isStart ? edu.startYear : edu.gradYear) ?? saidYear;
    if (!typed) return { id: f.id, selector: f.selector, kind: f.kind, label: asks("year"), required: f.required, action: f.required ? "review" : "skip", key: f.required ? "education_start_date" : "leave_blank", value: null, optionLabel: null, confidence: 0.4, note: "education start year is not in the profile" };
    return { id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required, action: "fill", key: isStart ? "education_start_date" : "graduation_date", value: String(typed), optionLabel: null, confidence: 1, note: "degree date from the profile" };
  }
  const month = (isStart ? edu.startMonth : edu.gradMonth) ?? monthSaid(said("month"));
  const year = (isStart ? edu.startYear : edu.gradYear) ?? saidYear;
  const labels = f.options.map((o) => o.label.trim());
  const looksLikeYears = labels.filter((l) => /^(19|20)\d\d$/.test(l)).length >= Math.max(2, labels.length / 2);
  const looksLikeMonths = labels.some((l) => /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(l)) || labels.filter((l) => /^(0?[1-9]|1[0-2])$/.test(l)).length >= 12;
  let opt: { value: string; label: string } | undefined;
  // A month the profile does not have is the candidate's to give: never guessed.
  if (looksLikeMonths && !looksLikeYears && !month && !f.required) return { id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required, action: "skip", key: "leave_blank", value: null, optionLabel: null, confidence: 1, note: `optional, and the profile gives no ${isStart ? "start" : "end"} month` };
  if (looksLikeMonths && !looksLikeYears && !month) return { id: f.id, selector: f.selector, kind: f.kind, label: asks("month"), required: f.required, action: "review", key: isStart ? "education_start_date" : "graduation_date", value: null, optionLabel: null, confidence: 0.4, note: `education ${isStart ? "start" : "end"} month is not in the profile` };
  if (looksLikeYears && !year) return { id: f.id, selector: f.selector, kind: f.kind, label: asks("year"), required: f.required, action: f.required ? "review" : "skip", key: f.required ? "education_start_date" : "leave_blank", value: null, optionLabel: null, confidence: 0.4, note: "education start year is not in the profile" };
  if (looksLikeYears) opt = f.options.find((o) => o.label.trim() === String(year) || o.value === String(year));
  else if (looksLikeMonths && month) {
    const name = monthName(month).toLowerCase();
    opt = f.options.find((o) => o.label.trim().toLowerCase().startsWith(name.slice(0, 3)) || o.label.trim() === String(month) || o.label.trim() === String(month).padStart(2, "0") || o.value === String(month));
  }
  const base = { id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required };
  if (!opt) return { ...base, action: "review", key: isStart ? "education_start_date" : "graduation_date", value: null, optionLabel: null, confidence: 0.4, note: `education ${isStart ? "start" : "end"} date, no matching option for ${year ? monthYearWords(month, year) : "a date the profile does not have"}` };
  return { ...base, action: "fill", key: isStart ? "education_start_date" : "graduation_date", value: f.kind === "select" ? opt.value : opt.label, optionLabel: opt.label, confidence: 1, note: "degree date from the profile" };
}

const EMPLOYMENT_NEIGHBOUR = /company|employer|job title|^title$|position|^role$/i;
const SCHOOL_NEIGHBOUR = /school|university|college|degree|discipline|field of study|major/i;
const WORK_DATE_LABEL = /^(start|end)\s*(?:date)?\s*(month|year)?$/i;
const CURRENT_ROLE = /^(current role|current position|i currently work here|currently work here)$/i;

/** Which block a date field sits in, from the nearest field above it that is not itself a date. */
export function sectionOf(previous: DumpedField[]): "education" | "employment" | null {
  for (let i = previous.length - 1; i >= 0; i--) {
    const label = (previous[i] as DumpedField).label.trim();
    if (/^(start|end)\b/i.test(label) || CURRENT_ROLE.test(label)) continue;
    if (EMPLOYMENT_NEIGHBOUR.test(label)) return "employment";
    return SCHOOL_NEIGHBOUR.test(label) ? "education" : null;
  }
  return null;
}

/**
 * Dates and the "current role" box of a work-history block are facts about the most recent job
 * in the profile, so they are resolved in code. Returns null when the field is not one of these.
 */
export function employmentDatePlan(f: DumpedField, previous: DumpedField[], profile: Profile): PlannedField | null {
  const exp = profile.experience[0];
  if (!exp || sectionOf(previous) !== "employment") return null;
  const label = f.label.trim();
  const base = { id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required, optionLabel: null as string | null };
  if (f.kind === "checkbox" && CURRENT_ROLE.test(label)) {
    return exp.current
      ? { ...base, action: "fill", key: "checked", value: "true", confidence: 1, note: "the most recent job is the current one" }
      : { ...base, action: "skip", key: "unchecked", value: null, confidence: 1, note: "the most recent job has ended" };
  }
  const m = WORK_DATE_LABEL.exec(label);
  if (!m) return null;
  const isStart = /^start/i.test(m[1] as string);
  const date = /^(\d{4})-(\d{2})/.exec(isStart ? exp.start : exp.end);
  if (!date) return isStart || !exp.current ? null : { ...base, action: "skip", key: "leave_blank", value: null, confidence: 1, note: "still in this job, no end date" };
  const year = date[1] as string;
  const month = parseInt(date[2] as string, 10);
  const labels = f.options.map((o) => o.label.trim());
  const part = (m[2]?.toLowerCase() as "month" | "year" | undefined) ?? (labels.filter((l) => /^(19|20)\d\d$/.test(l)).length >= 2 ? "year" : labels.length ? "month" : undefined);
  const key = isStart ? "employment_start_date" : "employment_end_date";
  const note = "work history date from the profile";
  if ((f.kind === "select" || f.kind === "combobox") && f.options.length) {
    const name = monthName(month).toLowerCase();
    const opt = part === "year"
      ? f.options.find((o) => o.label.trim() === year || o.value === year)
      : f.options.find((o) => o.label.trim().toLowerCase().startsWith(name.slice(0, 3)) || o.label.trim() === String(month) || o.label.trim() === String(month).padStart(2, "0") || o.value === String(month));
    if (!opt) return { ...base, action: "review", key, value: null, confidence: 0.4, note: `work history ${isStart ? "start" : "end"} date, no matching option for ${monthName(month)} ${year}` };
    return { ...base, action: "fill", key, value: f.kind === "select" ? opt.value : opt.label, optionLabel: opt.label, confidence: 1, note };
  }
  if (part === "year" && (f.kind === "text" || f.kind === "number")) return { ...base, action: "fill", key, value: year, confidence: 1, note };
  return null;
}

const SLOT_LABEL = /assess|interview|session|time slot|schedule|appointment|attend|preferred date/i;
const SLOT_OPTION = /\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+[a-z]*\s*\d|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}:\d{2}\b/i;

/** A question that asks the candidate to pick one of several dates or times for an interview, a test or an event. */
export function isSlotChoice(f: DumpedField): boolean {
  return SLOT_LABEL.test(f.label) && f.options.filter((o) => SLOT_OPTION.test(o.label)).length >= 2;
}

/** Typing a name to sign an agreement is the candidate's act, not the tool's. An NDA is theirs to read first, whatever the box looks like. */
export const SIGNATURE_LABEL = /\bNDA\b|non-?disclosure|e-?signature|electronic signature|(typ(e|ing)|enter(ing)?) your (full |legal )*name/i;

/** The two words lists use for one answer. */
const SAME_GENDER: Record<string, string[]> = { man: ["Male"], male: ["Man"], woman: ["Female"], female: ["Woman"] };

/**
 * Other wordings a list may know a planned value by: the field of study's other names from the profile, and
 * "Other" for a school list that does not have the candidate's school, which is what that choice is for (seen
 * live: Greenhouse school lists rarely have colleges outside North America). Only a list gets them: a box that
 * takes any text is given the profile's own word.
 */
export function alternatesFor(p: Pick<PlannedField, "key" | "kind">, profile: Profile): { alternates?: string[] } {
  if (p.kind !== "combobox") return {};
  const also = p.key === "major" ? profile.education[0]?.fieldAlso : p.key === "school" ? ["Other"] : p.key === "gender" ? SAME_GENDER[profile.demographics.gender.trim().toLowerCase()] : undefined;
  return also?.length ? { alternates: also } : {};
}

let plans: KeyedCache<FillPlan> | null = null;

/**
 * Maps a form to a fill plan. A form that was mapped before, with nothing changed in the form,
 * the job or the candidate, gets the same plan back without asking JEV: this is the second fill
 * of a form, and the real run after a rehearsal.
 */
export { withDistinctLabels };

export async function mapForm(jev: JevClient, profile: Profile, job: Job, dump: FieldsDump): Promise<FillPlan> {
  dump = withDistinctLabels(dump);
  if (!CACHE.plans) return mapFormFresh(jev, profile, job, dump);
  plans ??= new KeyedCache<FillPlan>(PATHS.plans, "all", CACHE.maxPlans);
  // The values a form happens to hold (an earlier fill, an autofill) do not change what belongs in it.
  const fields = dump.fields.map(({ value: _value, checked: _checked, ...rest }) => rest);
  // A plan made with the profile's resume is not the plan for a run that wants a tailored one, and the other way round.
  const key = hashOf({ fields, submit: dump.submitSelectors, state: buildFormState(profile, job, { ...dump, url: "" }, []), form: FORM, documents: documentPolicy(), version: PLAN_VERSION });
  const hit = plans.get(key);
  if (hit) return { ...hit, jobId: job.id, url: dump.url, jevCostUsd: 0 };
  const plan = await mapFormFresh(jev, profile, job, dump);
  plans.set(key, plan);
  plans.save();
  return plan;
}

async function mapFormFresh(jev: JevClient, profile: Profile, job: Job, dump: FieldsDump): Promise<FillPlan> {
  const planned: PlannedField[] = [];
  const startCost = jev.usage.costUsd;
  const resolvedInCode = new Set<string>();
  dump.fields.forEach((f, i) => {
    const above = dump.fields.slice(Math.max(0, i - 8), i);
    const p = employmentDatePlan(f, above, profile) ?? (sectionOf(above) === "employment" ? null : educationDatePlan(f, dump.fields.slice(Math.max(0, i - 4), i), profile));
    if (p) {
      planned.push(p);
      resolvedInCode.add(f.id);
    }
  });
  // Where the person lives is a fact: a list of states and provinces that cannot hold it is settled here, never guessed at.
  for (const f of dump.fields) {
    const p = resolvedInCode.has(f.id) ? null : regionPlan(f, profile);
    if (!p) continue;
    planned.push(p);
    resolvedInCode.add(f.id);
  }
  // Tailored documents, when the person asked for them: the resume written for this job goes in the resume box,
  // and a cover letter is written when the form has a box for one, as a file or as text.
  const policy = { resume: documentPolicy().resume, cover: wantsLetter(dump.fields, documentPolicy()) };
  const coverBox = policy.cover;
  let docs = documentsFor(job.id, profile);
  if ((policy.resume && !docs) || (policy.cover && coverBox && !docs?.coverText)) {
    const entry = loadQueue().entries.find((e) => e.job.id === job.id);
    if (entry) {
      try {
        docs = await tailorJob(profile, entry, { cover: policy.cover && coverBox });
      } catch (err) {
        // A draft the truth gate refused, or a print that failed, is no reason to skip the job: the profile's own resume goes.
        console.log(`   tailored documents not used: ${err instanceof Error ? err.message : String(err)}. Sending the profile's resume instead.`);
        docs = null;
      }
    }
  }
  const coverText = policy.cover ? (docs?.coverText ?? null) : null;
  dump.fields.forEach((f) => {
    if (f.kind !== "textarea" || resolvedInCode.has(f.id) || !coverText || !COVER_LABEL.test(`${f.label} ${f.name} ${f.hint}`)) return;
    planned.push({ id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required, optionLabel: null, action: "fill", key: "cover_letter", value: f.maxLength ? coverText.slice(0, f.maxLength) : coverText, confidence: 1, note: "the cover letter written for this job" });
    resolvedInCode.add(f.id);
  });
  const askable = dump.fields.filter((f) => f.kind !== "file" && !resolvedInCode.has(f.id));
  // A chunk too large for JEV's context (long questions, long option lists) is halved and asked again.
  const ask = async (chunk: DumpedField[]): Promise<Record<string, Answer>> => {
    const questions = questionsFor(chunk);
    if (!Object.keys(questions).length) return {};
    try {
      return await jev.decide(buildFormState(profile, job, dump, chunk), questions, `map-form:${job.id}:${job.company}`);
    } catch (err) {
      if (chunk.length < 2 || !/max_tokens_exceeded|context length|too large/i.test(err instanceof Error ? err.message : "")) throw err;
      const half = Math.ceil(chunk.length / 2);
      return { ...(await ask(chunk.slice(0, half))), ...(await ask(chunk.slice(half))) };
    }
  };
  for (let i = 0; i < askable.length; i += FORM.fieldsPerCall) {
    const chunk = askable.slice(i, i + FORM.fieldsPerCall);
    const answers = await ask(chunk);
    for (const f of chunk) planned.push(planField(f, answers[f.id], profile, job, dump.fields));
  }
  const fileBoxes = dump.fields.filter((f) => f.kind === "file");
  const wants = fileBoxes.map(fileBoxWants);
  // A box that names no document is the resume box only when no other box on the form asks for the resume.
  const unnamedResume = wants.includes("resume") ? -1 : wants.indexOf("unnamed");
  fileBoxes.forEach((f, i) => {
    const want = i === unnamedResume ? "resume" : wants[i];
    // The one transcript on file is the undergraduate one unless the profile holds a graduate degree.
    const graduate = profile.education.some((e) => /master|\bm\.?sc?\b|\bmba\b|ph\.?d|doctor/i.test(e.degree));
    const file =
      want === "resume" ? (policy.resume && docs ? docs.resume : profile.resume.path)
      : want === "cover" ? (policy.cover && docs?.cover ? docs.cover : null)
      : want === "transcript" || (want === "graduate_transcript" && graduate) ? (profile.transcript?.path ?? null)
      : null;
    planned.push({
      id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required,
      action: file ? "upload" : "skip", key: want === "resume" ? "resume_upload" : "leave_blank",
      value: file, optionLabel: null, confidence: 1,
      note: file ? (want === "resume" && file !== profile.resume.path ? "the resume written for this job" : want === "cover" ? "the cover letter written for this job" : null) : want === "autofill" ? "autofill helper, skipped so it does not overwrite the plan" : want === "transcript" ? "asks for a transcript. Set transcript.path in your profile to attach one" : want === "graduate_transcript" ? "asks for a graduate transcript, and the profile has no graduate degree" : want === "cover" ? "asks for a cover letter. Run apply --cover to write one" : "not a resume upload",
    });
  });
  const ordered = dump.fields.map((f) => planned.find((p) => p.id === f.id) as PlannedField);
  return {
    jobId: job.id,
    url: dump.url,
    fields: ordered,
    fills: ordered
      .filter((p) => p.action === "fill" && p.value !== null)
      // A list may know the field of study by another name. The profile says which names are the same field.
      .map((p) => ({ selector: p.selector, kind: p.kind, value: p.value as string, ...alternatesFor(p, profile) })),
    uploads: ordered.filter((p) => p.action === "upload").map((p) => ({ selector: p.selector, path: p.value as string })),
    drafts: ordered.filter((p) => p.action === "draft").map((p) => {
      const f = dump.fields.find((x) => x.id === p.id) as DumpedField;
      return { id: p.id, selector: p.selector, label: p.label, hint: f.hint, maxLength: f.maxLength, intent: p.key };
    }),
    reviews: ordered.filter((p) => p.action === "review").map((p) => {
      const f = dump.fields.find((x) => x.id === p.id) as DumpedField;
      return { id: p.id, selector: p.selector, kind: p.kind, label: p.label, options: f.options.map((o) => o.label), why: p.note ?? "low confidence" };
    }),
    submitSelectors: dump.submitSelectors,
    jevCostUsd: jev.usage.costUsd - startCost,
  };
}

export function planField(f: DumpedField, answer: Answer | undefined, profile: Profile, job: Job, form: FormFields = []): PlannedField {
  const base = { id: f.id, selector: f.selector, kind: f.kind, label: f.label, required: f.required, optionLabel: null as string | null };
  // A reference's email or a supervisor's phone is not the applicant's: such a box is never filled from the profile.
  if (categoryOf(f) === "contact_other") {
    return { ...base, action: f.required ? "review" : "skip", key: f.required ? "unknown" : "leave_blank", value: null, confidence: 1, note: "asks for another person's contact details" };
  }
  if (f.kind === "email") return { ...base, action: "fill", key: "email", value: profile.email, confidence: 1, note: null };
  if (f.kind === "tel") {
    // National digits unless the placeholder or hint shows an international format, or the box already holds just a dial
    // code ("+1"): such a box drops anything typed without one and keeps its "+1".
    const intl = /\+\d|country code|international/i.test(`${f.placeholder} ${f.hint}`) || /^\+\d{1,3}$/.test(f.value.trim());
    return { ...base, action: "fill", key: intl ? "phone_with_country_code" : "phone", value: intl ? `${profile.phone.countryCode}${profile.phone.national}` : profile.phone.national, confidence: 1, note: null };
  }
  const signature = signatureFor(f, profile);
  if (signature) return { ...base, action: "fill", key: "signature", value: signature, confidence: 1, note: "certifies the application is true, as the standing answers allow" };
  if (SIGNATURE_LABEL.test(f.label)) return { ...base, action: "review", key: "signature", value: null, confidence: 1, note: "signing an agreement is for the candidate to do" };
  if (isSlotChoice(f)) return { ...base, action: "review", key: "schedule", value: null, confidence: 1, note: "choosing a date or a time slot is for the candidate to do" };
  if (asksAppliedBefore(f.label) && f.kind !== "checkbox") {
    const truth = appliedBefore(f.label, profile, job);
    if (truth === null) return f.required
      ? { ...base, action: "review", key: "unknown", value: null, confidence: 1, note: "only you know whether you applied to them before" }
      : { ...base, action: "skip", key: "leave_blank", value: null, confidence: 1, note: "optional, and only the candidate knows" };
    const opt = f.options.find((o) => polarity(o.label) === truth);
    if (opt) return { ...base, action: "fill", key: "previously_applied", value: f.kind === "select" ? opt.value : opt.label, optionLabel: opt.label, confidence: 1, note: "from the standing answers" };
  }
  // What the profile settles about the right to work is answered from it. JEV is not asked to agree.
  const settled = hasChoosableOptions(f) || f.kind === "text" ? settledRights(f, profile, job, form) : null;
  if (settled) return { ...base, action: "fill", key: "work_rights", value: f.kind === "select" ? settled.value : settled.label, optionLabel: f.kind === "text" ? null : settled.label, confidence: 1, note: "from your work authorization" };
  if (f.kind === "checkbox") {
    const claim = boxClaim(f, profile, job, form);
    if (claim === true) return { ...base, action: "fill", key: "checked", value: "true", confidence: 1, note: "from your work authorization" };
    if (claim === false && !(f.required && !f.section)) return { ...base, action: "skip", key: "unchecked", value: null, confidence: 1, note: "not true of you, from your work authorization" };
    if (claim !== undefined) return { ...base, action: f.required ? "review" : "skip", key: f.required ? "unknown" : "unchecked", value: null, confidence: 1, note: claim === null ? "your profile does not say whether this is true, so the answer is yours" : "this is not true of you, from your work authorization" };
  }
  if (!answer) return { ...base, action: "review", key: "unknown", value: null, confidence: 0, note: "no answer" };

  if (f.kind === "checkbox") {
    // Whether the person goes by another name is a fact in the profile, not a judgement about the box.
    if (PREFERRED_NAME_BOX.test(f.label)) {
      const other = !!profile.name.preferred && profile.name.preferred !== profile.name.first;
      return other
        ? { ...base, action: "fill", key: "checked", value: "true", confidence: 1, note: "the profile gives a preferred name" }
        : { ...base, action: "skip", key: "unchecked", value: null, confidence: 1, note: "the profile gives no other name" };
    }
    const p = (answer as NoulAnswer).noul;
    if (p >= FORM.gates.tick) {
      // Accepting an agreement is the person's: the tool ticks it when their standing answers say so, or when it only says the application is true.
      if (categoryOf(f) === "agreement" && (BINDING.test(f.label) || !ROUTINE_AGREEMENT.test(f.label)) && !approvesAgreements(profile, f.label)) {
        return { ...base, action: "review", key: "unknown", value: null, confidence: p, note: "accepting this is yours to decide; a standing answer about agreements lets the tool tick it" };
      }
      return { ...base, action: "fill", key: "checked", value: "true", confidence: p, note: null };
    }
    if (p <= FORM.gates.leave) return { ...base, action: "skip", key: "unchecked", value: null, confidence: 1 - p, note: "left unchecked" };
    return { ...base, action: "review", key: "unknown", value: null, confidence: Math.max(p, 1 - p), note: "unsure whether to check" };
  }

  let a = answer as ChoiceAnswer;
  if (hasChoosableOptions(f)) {
    if (a.choice === NONE) {
      if (f.required) return { ...base, action: "review", key: "unknown", value: null, confidence: a.confidence, note: "required but no option fits" };
      return { ...base, action: "skip", key: "leave_blank", value: null, confidence: a.confidence, note: "optional, left unselected" };
    }
    const idx = parseInt(a.choice.replace(/^o/, ""), 10);
    const opt = f.options[idx];
    if (!opt) return { ...base, action: "review", key: "unknown", value: null, confidence: 0, note: "option index out of range" };
    // An answer about the right to work must say what the profile says. JEV picked the option; code checks it.
    const refused = gateAnswer(f, opt.label, profile, job, form);
    if (refused) return { ...base, action: f.required ? "review" : "skip", key: f.required ? "unknown" : "leave_blank", value: null, confidence: a.confidence, note: f.required ? refused : "optional, and your profile does not settle it" };
    const category = categoryOf(f);
    if ((category === "authorization" || category === "sponsorship") && polarity(opt.label) === null && a.confidence < FORM.gates.authority) {
      return { ...base, action: "review", key: "unknown", value: null, confidence: a.confidence, note: "an answer about the right to work that is not a plain yes or no" };
    }
    // An answer about the right to work was checked against the profile above. Any other choice among a few
    // statements (yes or no, office or hybrid or remote) is about the person and code cannot check it, so a
    // lean is not enough: the writer reads the standing answers.
    const statement = category === "general" && f.options.length <= FORM.gates.statementOptions;
    // Where the person will work is settled by their standing answer about relocating, which the writer reads.
    // JEV answers such a question from where they live now, and is sure of it.
    const whereTheyWork = statement && WORKPLACE_Q.test(f.label);
    const action = !whereTheyWork && a.confidence >= (statement ? FORM.gates.statement : FORM.reviewConfidence) ? "fill" : "review";
    // Radios and comboboxes are matched by label in fillFields.js: radio value attributes are often missing or all "on".
    const value = f.kind === "select" ? opt.value : opt.label;
    return { ...base, action, key: `option:${a.choice}`, value, optionLabel: opt.label, confidence: a.confidence, note: a.confidence < FORM.autoConfidence ? `confidence ${a.confidence.toFixed(2)}` : null };
  }

  // A box that asks for first and last name takes both, whichever name JEV took it for.
  const key = (a.choice === "first_name" || a.choice === "preferred_name") && BOTH_NAMES.test(f.label) ? "full_name" : a.choice;
  // Keys that would put the same text in the box are one answer, so their probabilities add up:
  // "country", "citizenship" and "work authorization country" all say Canada.
  const confidence = agreedConfidence(a, profile, job);
  a = { ...a, confidence };
  const note = a.confidence < FORM.autoConfidence ? `confidence ${a.confidence.toFixed(2)}` : null;
  const textLike = f.kind === "text" || f.kind === "textarea";
  // A salary box that will not submit empty gets the profile's standing wording, never a number the candidate did not give.
  if (f.required && textLike && SALARY_LABEL.test(f.label) && !profile.preferences.salaryExpectation && (key === "salary_expectation" || key === "leave_blank" || key === "unknown" || key === "free_text")) {
    return { ...base, action: "fill", key: "salary_expectation", value: profile.preferences.salaryIfRequired, confidence: a.confidence, note: "salary is required, so the standing wording is used" };
  }
  if (a.confidence < FORM.reviewConfidence) {
    // An open question is drafted whatever the confidence: the writer reads the question itself, not JEV's guess at its intent.
    if (f.kind === "textarea" && (key.startsWith("bank:") || key === "free_text")) return { ...base, action: "draft", key: key.startsWith("bank:") ? key.slice(5) : key, value: null, confidence: a.confidence, note: `intent is a guess (${a.confidence.toFixed(2)})` };
    return { ...base, action: "review", key, value: null, confidence: a.confidence, note: `low confidence, best guess ${key}` };
  }
  if (key.startsWith("bank:")) return { ...base, action: "draft", key: key.slice(5), value: null, confidence: a.confidence, note };
  if (isSpecialKey(key)) {
    if (key === "free_text") return { ...base, action: "draft", key: "free_text", value: null, confidence: a.confidence, note };
    if (key === "resume_upload") return { ...base, action: "review", key, value: null, confidence: a.confidence, note: "text field mapped to resume; probably a link or name" };
    if (key === "leave_blank") return { ...base, action: f.required ? "review" : "skip", key, value: null, confidence: a.confidence, note: f.required ? "required but mapped to leave blank" : null };
    return { ...base, action: "review", key, value: null, confidence: a.confidence, note: "unknown field" };
  }
  if (isProfileKey(key)) {
    let value = valueForJob(profile, job, key as FieldKey, f.label, form);
    // Workday lists a dial code under its country, "Canada (+1)", and many countries share one code. The country is the profile's own.
    if (value !== null && key === "phone_country_code" && f.widget === "workday-prompt" && profile.address.country) value = `${profile.address.country} (${value})`;
    // A list takes one language: the first the profile names. A box that takes any text gets them all.
    if (value !== null && key === "spoken_languages" && (f.kind === "combobox" || f.kind === "select") && profile.spokenLanguages[0]) value = profile.spokenLanguages[0].name;
    // A list whose choices are not known yet may hold sentences: only what was checked above goes in unseen.
    const refused = value === null ? null : gateAnswer(f, value, profile, job, form);
    if (refused) return { ...base, action: f.required ? "review" : "skip", key: f.required ? key : "leave_blank", value: null, confidence: a.confidence, note: refused };
    if (value === null) {
      if (key === "gpa") return { ...base, action: f.required ? "fill" : "skip", key, value: f.required ? gpaValue(profile) : null, confidence: a.confidence, note: f.required ? "GPA given only because the field is required" : "GPA not volunteered" };
      return { ...base, action: f.required ? "review" : "skip", key, value: null, confidence: a.confidence, note: f.required ? "required but the profile has no value" : null };
    }
    if (f.kind === "calendar") {
      // A calendar takes a day. A value that names only a month is its first day; anything that is not a date goes to Claude.
      const day = toYmd(value);
      if (!day) return { ...base, action: "review", key, value: null, confidence: a.confidence, note: "the calendar needs a date, and the profile's value is not one" };
      return { ...base, action: "fill", key, value: isoOf(day), confidence: a.confidence, note };
    }
    // A date asked for in three boxes (Workday's Month, Day, Year): each box gets its own part of the date.
    const part = TEXT_KINDS.has(f.kind) ? datePart(f.label, value) : null;
    if (part !== null) return { ...base, action: "fill", key, value: part, confidence: a.confidence, note };
    // A text box that names a date format gets the date written that way: typed as "May 2027", a masked box keeps "02/27/".
    return { ...base, action: "fill", key, value: TEXT_KINDS.has(f.kind) ? shapedForBox(value, `${f.placeholder} ${f.hint}`) : value, confidence: a.confidence, note };
  }
  return { ...base, action: "review", key, value: null, confidence: a.confidence, note: "unrecognized key" };
}

/** Whether this form gets a cover letter: it has a box for one, and the person asked for letters, or allowed one where the form will not go without it. */
export const wantsLetter = (fields: Pick<DumpedField, "label" | "name" | "hint" | "required">[], asked: DocumentPolicy): boolean =>
  fields.some((f) => COVER_LABEL.test(`${f.label} ${f.name} ${f.hint}`) && (asked.cover || (!!asked.coverIfRequired && f.required)));

/** Which document a file box asks for, from its question, its name and its hint. The resume is never put in a box that asks for something else. */
/** A box that asks for a cover letter, as a file or as text. */
export const COVER_LABEL = /cover\s*letter|covering letter|letter of (motivation|interest|application)|motivation letter/i;

/** The record of a person's grades, by the names schools and employers give it in different countries. */
const TRANSCRIPT_LABEL = /transcript|grade (?:report|sheet|card)|mark ?sheets?\b|statement of (?:marks|results)|academic record|record of (?:study|studies|grades)/i;

export function fileBoxWants(f: Pick<DumpedField, "label" | "name" | "hint" | "selector">): "resume" | "cover" | "transcript" | "graduate_transcript" | "autofill" | "other" | "unnamed" {
  const text = `${f.label} ${f.name} ${f.hint} ${f.selector}`;
  if (/autofill|auto-fill|parse|prefill|how well you match|match with this job/i.test(text)) return "autofill";
  if (COVER_LABEL.test(text)) return "cover";
  if (TRANSCRIPT_LABEL.test(text)) return /\b(graduate|master|phd|doctoral)\b/i.test(text) && !/undergraduate/i.test(text) ? "graduate_transcript" : "transcript";
  if (/resume|résumé|\bcv\b|curriculum/i.test(text)) return "resume";
  if (/cover|letter|portfolio|photo|picture|certificate|writing sample|work sample|reference|other|additional/i.test(text)) return "other";
  return "unnamed";
}

function agreedConfidence(a: ChoiceAnswer, profile: Profile, job: Job): number {
  const valueOf = (key: string) => (isProfileKey(key) ? valueForJob(profile, job, key as FieldKey) : null);
  const value = valueOf(a.choice);
  if (value === null) return a.confidence;
  const agreed = Object.entries(a.probabilities).reduce((sum, [key, p]) => (valueOf(key) === value ? sum + p : sum), 0);
  return Math.min(1, Math.max(a.confidence, agreed));
}

function gpaValue(profile: Profile): string | null {
  const g = profile.education[0]?.gpa;
  return g?.cumulative !== undefined ? g.cumulative.toFixed(2) : null;
}

/** Profile value for a key, with the two job-dependent keys resolved against the posting's country. */
export function valueForJob(profile: Profile, job: Job, key: FieldKey, label = "", form: FormFields = []): string | null {
  if (isSpecialKey(key)) return null;
  if (key === "authorized_to_work" || key === "requires_sponsorship") {
    // The country is the one the question names, else the person's own for a question about where they live,
    // else the posting's. When none of these says, the answer is the person's.
    return truthFor(key === "authorized_to_work" ? "authorization" : "sponsorship", label, profile, job, form);
  }
  return valueFor(profile, key);
}
