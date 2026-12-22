/** "not", "no", "don't" and the like: words that turn a statement around. */
const NEGATES = /(?:^|[^\p{L}])(?:not|no|non|never|neither|without|don['’]?t|isn['’]?t|haven['’]?t|didn['’]?t)(?:$|[^\p{L}])/iu;

export const negates = (text: string): boolean => NEGATES.test(text);

/**
 * True when `text` holds `part` as words of its own. "Female" does not hold "male", and "Not Hispanic
 * or Latino" does not hold "Hispanic or Latino": a match inside a word, or behind a "not" the value
 * itself does not say, is another answer. Both are compared as given, so lower-case them first.
 */
export function holds(text: string, part: string): boolean {
  if (!part) return false;
  for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) {
    const before = text.slice(0, at);
    const inside = /[\p{L}\p{N}]$/u.test(before) && /^[\p{L}\p{N}]/u.test(part);
    if (!inside && (NEGATES.test(part) || !NEGATES.test(before))) return true;
  }
  return false;
}
