/**
 * The rule every outreach message is written under: it should read like a person typed it, in every
 * way. The prompt asks for it, and `stripDashes` and `humanIssues` enforce what code can check.
 * The same rule runs in the hosted version.
 */

export const HUMAN_RULES = `Write like a real person typing a quick note to someone they respect. It must not read like a template or like AI.
- Plain words. Use contractions (I'm, I'd, it's). Mix very short sentences with longer ones. Starting a sentence with "and" or "so" is fine.
- One concrete, checkable detail about them or their work beats any compliment. Never praise in general terms.
- Say what you want within the first two lines. No warm-up.
- Never use these or anything like them: "I hope this finds you well", "I'm reaching out", "I came across", "I wanted to", "passionate", "excited to", "thrilled", "eager", "leverage", "synergy", "delve", "dive into", "game-changing", "cutting-edge", "innovative", "stood out", "resonated", "I'd love the opportunity", "touch base", "circle back", "at your earliest convenience", "best regards".
- No long dashes anywhere. Use a period or a comma.
- No "not just X but Y" or "it's not X, it's Y". No three-item lists written for rhythm. No rhetorical question as an opener. No exclamation marks, emojis or hashtags.
- Copy numbers exactly as the facts give them.
- Do not summarize yourself at the end. End on the one ask, plainly. No sign-off line.
- A lowercase opening is fine for X and LinkedIn. Slightly imperfect is better than polished.`;

const BANNED: RegExp[] = [
  /hope this (message |email |note )?finds you/i, /i['\u2019]?m reaching out/i, /i came across/i, /i wanted to/i, /passionate/i, /excited (to|about)/i, /thrilled/i, /\beager\b/i,
  /\bleverag/i, /synerg/i, /\bdelve/i, /dive (deep )?into/i, /game[- ]chang/i, /cutting[- ]edge/i, /\binnovative\b/i, /stood out/i, /resonat/i, /love the opportunity/i,
  /touch base/i, /circle back/i, /earliest convenience/i, /best regards|kind regards|warm regards/i, /not just [^.]{1,40}, but/i, /it['\u2019]?s not [^.]{1,40}, it['\u2019]?s/i,
  /!/, /\p{Extended_Pictographic}/u, /#\w/,
];

/** Long dashes become a comma; nothing else is changed. */
export const stripDashes = (s: string): string => s.replace(/\s*[\u2014\u2013]\s*/g, ", ").replace(/,\s*,/g, ",");

/** What in a message still reads as machine-written after dashes are fixed. Empty means it passes. */
export function humanIssues(text: string): string[] {
  const out: string[] = [];
  for (const re of BANNED) {
    const m = text.match(re);
    if (m) out.push(m[0].slice(0, 40));
  }
  return out;
}
