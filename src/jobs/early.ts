/**
 * What a posting's own words say about how much experience it wants, read in code. Many employers outside North
 * America never write "new grad" or "junior" in a title: "Software Engineer", then "0 to 2 years of experience" inside.
 */

/** Titles above entry level. A title that also says intern, new grad or junior is not one ("Lead Generation Intern"). */
const SENIOR_TITLE = /^manager\b|\b(?:senior|sr|staff|principal|director|head of|vice president|avp|vp|architect|expert|(?:engineering|delivery|software|development|qa|technology) manager|(?:tech|team|technical|engineering|squad) lead|lead (?:\w+ ){0,3}(?:engineer|developer|programmer|sre|sdet))\b|\b(?:engineer|developer|sde|swe|analyst|scientist|sdet|sre|mts)\s*[-,(\u2013]*\s*(?:ii|iii|iv|v|[2-9])\b/i;
const ENTRY_TITLE = /\b(?:intern|interns|internship|co-?op|new grad(?:uate)?s?|graduate|junior|jr|trainee|freshers?|entry[- ]level|early[- ]careers?|students?|apprentice)\b/i;

/** True for a title that is plainly above entry level, whatever number follows it ("Principal Software Engineer 1"). */
export const isSeniorTitle = (title: string): boolean => SENIOR_TITLE.test(title) && !ENTRY_TITLE.test(title);

const SOFTWARE_WORK = /software|developer|programmer|\bsde\b|\bswe\b|\bsdet\b|\bsre\b|devops|front[- ]?end|back[- ]?end|full[- ]?stack|member of technical staff|\b(?:ai|ml|data|platform|cloud|mobile|android|ios|web|qa|test|automation|site reliability|machine learning|infrastructure|security) engineer/i;

/** "3+ years", "0-2 yrs", "2 to 4 years" beside a word that makes it the candidate's experience, not the company's age. */
const YEARS = /(\d{1,2})\s*\+?\s*(?:(?:-|\u2013|\u2014|to)\s*(\d{1,2})\s*\+?\s*)?(?:years?|yrs?)\b(?=[^.\n]{0,70}\b(?:experience|exp|building|developing|coding|programming|working|hands-on|professional|industry|relevant|background)\b)/gi;
const NOT_THEIRS = /(?:founded|our|over the (?:last|past)|for (?:over|more than)|combined|history|company|we have|we've)\D{0,40}$/i;

/** The fewest years of experience the posting asks for, or null when it names none. */
export function yearsAsked(description: string | undefined): number | null {
  let least: number | null = null;
  for (const m of (description ?? "").matchAll(YEARS)) {
    const n = Number(m[1]);
    if (n > 15 || NOT_THEIRS.test(description!.slice(Math.max(0, m.index - 60), m.index))) continue;
    least = least === null ? n : Math.min(least, n);
  }
  return least;
}

/** Junior work near software that people in their first job do: data, business and security analysts, support and implementation. */
const NEAR_SOFTWARE = /\b(?:data|business|bi|security|soc|threat|product|systems?|reporting|analytics|operations|application) analyst\b|\bdata scientist\b|\b(?:support|implementation|integrations?|solutions?|customer|analytics|network|systems?|embedded|firmware|product) engineer\b/i;

/** Words of a posting that wants someone who has done it for years, where it gives no number. */
const WANTS_VETERAN = /\b(?:(?:proven|extensive|significant|substantial|solid|deep|strong) (?:\w+ ){0,3}(?:experience|expertise|track record)|track record|seasoned|several years|many years|years of experience|mid[- ]level|mid[- ]senior|mentor(?:ing)? (?:junior|other)|lead(?:ing)? a team)\b/i;
const ANY_YEARS = /(\d{1,2})\s*\+?\s*(?:(?:-|\u2013|\u2014|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)\b/gi;

/**
 * A software posting with a plain title whose words name no years and ask for no veteran. Where few postings say how
 * junior they are, these are read and rated too; the rating has the last word. A posting with next to no text is left out.
 */
export const saysNoYears = (title: string, description: string | undefined): boolean => {
  const text = (description ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ");
  if (!SOFTWARE_WORK.test(title) || isSeniorTitle(title) || text.trim().length < 600) return false;
  return !WANTS_VETERAN.test(text) && ![...text.matchAll(ANY_YEARS)].some((m) => Number(m[1]) >= 3 && Number(m[1]) <= 15);
};

/** A posting in software or near it, with a plain title, that asks for at most `max` years. One that names no number is left out: see saysNoYears. */
export const isEarlyByText = (title: string, description: string | undefined, max: number): boolean => {
  if (!(SOFTWARE_WORK.test(title) || NEAR_SOFTWARE.test(title)) || isSeniorTitle(title)) return false;
  const years = yearsAsked(description);
  return years !== null && years <= max;
};
