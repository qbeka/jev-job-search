/**
 * The answers a person gave for one posting (`QueueEntry.answers`). For its question on that form such an
 * answer stands above the memory, the mapper and the writer: code puts it in the plan, and no model is asked
 * about it. What it can never do is overrule the profile on a fact, sign for the person, or go in half: an
 * answer that cannot be placed as it was given holds the form with the reason, and nothing takes its place.
 */
import { categoryOf, gateAnswer, polarity, SIGNATURE_LABEL } from "../forms/mapForm.js";
import { withDistinctLabels, type DumpedField, type FieldsDump, type FillPlan, type PlannedField } from "../forms/fields.js";
import type { Job } from "../jobs/normalize.js";
import type { Profile } from "../profile/schema.js";
import { isoOf, shapedForBox, toYmd } from "../util/dates.js";
import { holds } from "../util/words.js";

/** at: when it was given, so a question a later answer took off the form is told from one that went missing. */
export type OwnAnswer = { question: string; answer: string; at?: number | undefined };

/** How every reason that holds a form over the person's own answer begins. */
export const OWN_REASON = "Your answer to ";
export const ownReason = (question: string, why: string): string => `${OWN_REASON}"${question.trim().replace(/\s+/g, " ").slice(0, 80)}" could not go on the form: ${why.replace(/\.$/, "")}.`;

/** Questions are stored cut to this length, so a longer label is compared by its start. */
const QUESTION_CHARS = 700;
/** The words of a label, without the marks a form puts around them: case, spacing, asterisks, "(required)". */
const tidy = (s: string) => s.trim().slice(0, QUESTION_CHARS).normalize("NFKC").toLowerCase().replace(/[*✱]|\((?:required|optional)\)/g, " ").replace(/\s+/g, " ").trim().replace(/\s*:$/, "");
/** Letters and digits only. "C++" and "C" read the same here, so it is tried after `tidy`. */
const loose = (s: string) => tidy(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const same = (a: string, b: string, by: (s: string) => string) => !!by(a) && by(a) === by(b);

type Pair = { field: DumpedField; planned: PlannedField };

/** The controls a question means: by label, by section and label, then the boxes that share the question as their heading. */
function controlsFor(question: string, pairs: Pair[]): { found: Pair[]; group: boolean } {
  for (const by of [tidy, loose]) {
    const label = pairs.filter((p) => same(question, p.planned.label, by) || same(question, p.field.label, by));
    if (label.length) return { found: label, group: false };
    const whole = pairs.filter((p) => p.field.section && same(question, `${p.field.section} ${p.planned.label}`, (s) => by(s.replace(/\s+[/>:|-]\s+|:\s/g, " "))));
    if (whole.length) return { found: whole, group: false };
    const boxes = pairs.filter((p) => p.field.kind === "checkbox" && same(question, p.field.section, by));
    if (boxes.length) return { found: boxes, group: true };
  }
  return { found: [], group: false };
}

/** The line a list shows before anything is picked. It is no answer. */
const PLACEHOLDER = /^(?:(?:please )?(?:select|choose)(?: (?:an? option|one))?(?:\.\.\.|\u2026)?|-+)?$/i;
const choicesOf = <T extends { label: string }>(options: T[]): T[] => options.filter((o) => !PLACEHOLDER.test(o.label.trim()));

/** The one choice an answer names, or undefined when none does or several could be meant. */
export function choiceFor<T extends { value: string; label: string }>(all: T[], answer: string): T | undefined {
  const options = choicesOf(all);
  for (const by of [tidy, loose]) {
    const hit = options.find((o) => same(o.label, answer, by));
    if (hit) return hit;
  }
  const only = (some: T[]) => (some.length === 1 ? some[0] : undefined);
  if (/^(?:yes|no)$/i.test(answer.trim())) return only(options.filter((o) => polarity(o.label) === polarity(answer)));
  return options.find((o) => !!o.value && o.value === answer) ?? (tidy(answer).length > 2 ? only(options.filter((o) => holds(tidy(o.label), tidy(answer)))) : undefined);
}

const YES = /^(?:yes|true|1|on|checked|ticked|(?:i )?(?:agree|accept|confirm|acknowledge))\b/i;
const NO = /^(?:no|false|0|off|unchecked|unticked)\b/i;

/** Labels that ask for nothing but a fact of the profile. */
const PLAIN_FACT = /^(?:your )?(?:(?:legal|preferred|given|full|first|last|middle|family|and) )*(?:name|surname)(?: legal)?$|^(?:(?:your|personal) )*e ?mail(?: address)?$|^(?:(?:your|mobile|cell|contact) )*(?:phone|telephone|mobile)(?: number)?$|^(?:(?:your|street|home|mailing|current) )*address(?: line \d)?$|^(?:(?:your|current|address) )*(?:city|state|province|region|state province|(?:postal|zip)(?: postal| zip)?(?: code)?|country(?: of residence)?)$|^(?:your )?(?:school|university|college|degree|discipline|major|field of study)(?: name)?$/;
/** Facts about education and the right to work, however the question is worded: by what the mapper took it for, and its words. */
const TRUE_KEYS = new Set(["school", "degree", "major", "education_start_date", "education_start_month", "education_start_year", "graduation_date", "graduation_month", "graduation_year", "gpa", "education_level", "citizenship", "work_authorization_country", "authorized_to_work", "requires_sponsorship", "work_authorization_statement"]);
const TRUE_WORDS = /school|universit|college|degree|major|field of study|graduat|\bgpa\b|grade point|citizen|national|authori[sz]|sponsor|visa|permit/i;

/** The same, for a list or a pair of choices, where the mapper names a choice and not a fact. */
const TRUE_LABEL = /citizen|nationality|\bgraduat(?:e|ion)\b|\bgpa\b|grade point/i;

const FROM_PROFILE = "it comes from your profile. Change it there and every form gets it";
const list = (labels: string[]) => `${labels.slice(0, 8).map((l) => `"${l.trim().slice(0, 40)}"`).join(", ")}${labels.length > 8 ? ` and ${labels.length - 8} more` : ""}`;

type Settled = { value: string; label: string | null } | { why: string };

/** The answer in the shape this control takes, or why it does not take it. */
function shaped(f: DumpedField, answer: string): Settled {
  if (f.kind === "file") return { why: "it asks for a file" };
  if (f.kind === "checkbox") return YES.test(answer) || same(answer, f.label, tidy) ? { value: "true", label: null } : NO.test(answer) ? { value: "false", label: null } : { why: "it is a box to tick, so the answer is yes or no" };
  if (f.kind === "select" || f.kind === "radio" || f.kind === "combobox") {
    const o = choiceFor(f.options, answer);
    if (o) return { value: f.kind === "select" ? o.value : o.label, label: o.label };
    // A list may load more as it is searched. What it then does not have comes back from the page as a failure.
    if (f.kind === "combobox") return { value: answer, label: null };
    return { why: `"${answer.slice(0, 60)}" is not one of its choices, which are ${list(choicesOf(f.options).map((x) => x.label))}` };
  }
  if (f.kind === "date" || f.kind === "calendar") {
    const day = toYmd(answer);
    return day ? { value: isoOf(day), label: null } : { why: "the box needs a date, like 2027-05-03" };
  }
  if (f.kind === "number") {
    const n = /^[^\d-]*(-?\d[\d,]*(?:\.\d+)?)[^\d]*$/.exec(answer)?.[1];
    return n ? { value: n.replace(/,/g, ""), label: null } : { why: "the box takes only a number" };
  }
  const value = shapedForBox(answer, `${f.placeholder} ${f.hint}`);
  return f.maxLength !== null && f.maxLength > 0 && value.length > f.maxLength ? { why: `the box takes at most ${f.maxLength} characters and your answer has ${value.length}` } : { value, label: null };
}

/** Why the person's answer may not go in this control although it fits, or null when it may. */
function refusal(f: DumpedField, p: PlannedField, to: { value: string; label: string | null }, profile: Profile, job: Job): string | null {
  const said = to.label ?? to.value;
  const planned = p.action === "fill" ? (p.optionLabel ?? p.value) : null;
  const differs = planned !== null && !same(planned, said, tidy);
  if (SIGNATURE_LABEL.test(f.label) || (p.key === "signature" && differs)) return "signing is yours to do on the form itself";
  if (differs && ((PLAIN_FACT.test(loose(p.label)) && f.kind !== "checkbox") || p.key === "email" || /^phone/.test(p.key) || TRUE_LABEL.test(f.label) || (TRUE_KEYS.has(p.key) && TRUE_WORDS.test(f.label)))) return FROM_PROFILE;
  const mine: Profile = { ...profile, answers: [{ question: f.label, answer: f.kind === "checkbox" ? (to.value === "true" ? "Yes" : "No") : said }, ...profile.answers] };
  const no = gateAnswer(f, said, mine, job);
  if (no) return no;
  const category = categoryOf({ ...f, kind: "text" });
  if (category !== "authorization" && category !== "sponsorship") return null;
  // A statement to tick, or words that are no plain yes or no, cannot be held against the profile. Where the profile
  // had settled the question, another answer than its own waits for the person.
  const settled = f.kind === "checkbox" ? p.action !== "review" && (p.action === "fill") !== (to.value === "true") : differs && polarity(said) === null;
  return settled ? "it is about your right to work, which comes from your profile, and this answer cannot be checked against it" : null;
}

/** The plan with the person's own answers in it: each in its control, or that control left empty with the reason. */
export function placeOwn(plan: FillPlan, dump: FieldsDump, own: OwnAnswer[], profile: Profile, job: Job): FillPlan {
  if (!own.length) return plan;
  const dumped = new Map(withDistinctLabels(dump).fields.map((f) => [f.id, f]));
  const raw = new Map(dump.fields.map((f) => [f.id, f]));
  const pairs: Pair[] = plan.fields.flatMap((planned) => {
    const field = raw.get(planned.id) ?? dumped.get(planned.id);
    return field ? [{ field, planned }] : [];
  });
  const put = new Map<string, PlannedField>();
  const place = ({ field, planned }: Pair, question: string, to: Settled) => {
    const why = "why" in to ? to.why : refusal(field, planned, to, profile, job);
    const base = { ...planned, own: question, confidence: 1 };
    put.set(planned.id, why || "why" in to ? { ...base, action: "review", key: "own_answer", value: null, optionLabel: null, note: why } : { ...base, action: "fill", key: "own_answer", value: to.value, optionLabel: to.label, note: "your own answer" });
  };
  for (const { question, answer } of own) {
    const { found, group } = controlsFor(question, pairs);
    if (group) {
      const boxes = found.map((p) => ({ value: "", label: p.field.label, p }));
      const parts = (by: RegExp) => answer.split(by).map((x) => x.trim()).filter(Boolean).map((x) => choiceFor(boxes, x));
      const picked = [parts(/$^/), parts(/\s*[;\n]\s*/), parts(/\s*[;,\n]\s*/)].find((some) => some.length && some.every(Boolean));
      for (const b of boxes) place(b.p, question, picked ? { value: String(picked.includes(b)), label: null } : { why: `"${answer.slice(0, 60)}" is not among its choices, which are ${list(boxes.map((x) => x.label))}` });
      continue;
    }
    // One question put twice, and open in both, was shown to the person once: the answer is for each. Otherwise it is not clear which is meant.
    const open = found.length > 1 ? found.filter((p) => p.planned.action === "review" || p.planned.action === "draft") : found;
    if (open.length) for (const p of open) place(p, question, shaped(p.field, answer));
    else if (found[0]) place(found[0], question, { why: "the form asks this more than once, and it is not clear which one you mean" });
  }
  if (!put.size) return plan;
  const others = <T extends { selector: string }>(items: T[]) => items.filter((x) => ![...put.values()].some((p) => p.selector === x.selector));
  return {
    ...plan,
    fields: plan.fields.map((p) => put.get(p.id) ?? p),
    // In the form's own order: an answer further up may decide what a box below it takes.
    fills: plan.fields.flatMap((was) => {
      const p = put.get(was.id);
      return !p ? plan.fills.filter((f) => f.selector === was.selector) : p.action === "fill" ? [{ selector: p.selector, kind: p.kind, value: p.value as string, own: true }] : [];
    }),
    uploads: others(plan.uploads),
    drafts: others(plan.drafts),
    reviews: others(plan.reviews),
  };
}

/** The questions the person's answers were met with on these controls, placed or not. */
export const answeredOn = (fields: Pick<PlannedField, "own">[]): string[] => [...new Set(fields.flatMap((f) => (f.own ? [f.own] : [])))];

/** Which of the person's answers name one of these controls, for controls that hold what the person did by hand. */
export const answeredByHand = (own: OwnAnswer[], fields: DumpedField[]): string[] => {
  const pairs = fields.map((field) => ({ field, planned: { label: field.label } as PlannedField }));
  return own.filter((o) => controlsFor(o.question, pairs).found.length).map((o) => o.question);
};

/**
 * The person's answers whose question the whole form never asked. One that an answer given later took off the
 * form ("If yes, please explain", once the answer is No) is not missing.
 */
export function neverAsked(own: OwnAnswer[], answered: string[]): OwnAnswer[] {
  const latest = Math.max(0, ...own.filter((o) => answered.includes(o.question)).map((o) => o.at ?? 0));
  // The same question under another spelling was answered again since: the later answer is the one on the form.
  return own.filter((o) => !answered.some((q) => same(q, o.question, tidy)) && (o.at ?? 0) >= latest);
}
