/**
 * Countries, worldwide: what a posting's locations name, and what a person typed for where they live or may work.
 * The United States and Canada are told apart by hardFilters (states, provinces, cities); everything else by the
 * names and cities below. A location this cannot place returns nothing, and nothing is decided from it.
 */
import { countryOfLocations } from "./hardFilters.js";

type Country = { code: string; names: string[]; cities: string[] };

/** Canonical name, two-letter code, other names (lower case), and cities that place a posting there. */
export const COUNTRIES: Record<string, Country> = {
  "United States": { code: "US", names: ["united states", "united states of america", "usa", "us", "u.s.", "u.s.a.", "america"], cities: [] },
  Canada: { code: "CA", names: ["canada", "can"], cities: [] },
  India: { code: "IN", names: ["india", "ind", "indian", "bharat"], cities: ["bengaluru", "bangalore", "hyderabad", "pune", "gurugram", "gurgaon", "noida", "greater noida", "mumbai", "bombay", "navi mumbai", "thane", "chennai", "madras", "new delhi", "delhi", "delhi ncr", "ncr", "kolkata", "calcutta", "ahmedabad", "jaipur", "kochi", "cochin", "coimbatore", "chandigarh", "mohali", "indore", "thiruvananthapuram", "trivandrum", "mysuru", "mysore", "bhubaneswar", "nagpur", "vadodara", "visakhapatnam", "lucknow", "surat", "mangaluru", "mangalore"] },
  "United Kingdom": { code: "GB", names: ["united kingdom", "uk", "u.k.", "great britain", "britain", "england", "scotland", "wales", "northern ireland", "gb"], cities: ["london", "manchester", "edinburgh", "cambridge", "oxford", "bristol", "glasgow", "leeds", "belfast", "cardiff", "reading", "brighton", "sheffield", "nottingham", "liverpool", "newcastle"] },
  Ireland: { code: "IE", names: ["ireland", "republic of ireland"], cities: ["dublin", "cork", "galway", "limerick"] },
  Germany: { code: "DE", names: ["germany", "deutschland"], cities: ["berlin", "munich", "münchen", "hamburg", "frankfurt", "cologne", "köln", "stuttgart", "düsseldorf", "dusseldorf", "leipzig", "karlsruhe"] },
  France: { code: "FR", names: ["france"], cities: ["paris", "lyon", "toulouse", "nantes", "lille", "grenoble", "sophia antipolis"] },
  Netherlands: { code: "NL", names: ["netherlands", "the netherlands", "holland"], cities: ["amsterdam", "rotterdam", "eindhoven", "utrecht", "the hague", "delft"] },
  Spain: { code: "ES", names: ["spain", "españa", "espana"], cities: ["madrid", "barcelona", "valencia", "seville", "málaga", "malaga"] },
  Portugal: { code: "PT", names: ["portugal"], cities: ["lisbon", "lisboa", "porto", "braga", "almada"] },
  Poland: { code: "PL", names: ["poland", "polska"], cities: ["warsaw", "warszawa", "kraków", "krakow", "wrocław", "wroclaw", "gdańsk", "gdansk", "poznań", "poznan"] },
  Sweden: { code: "SE", names: ["sweden", "sverige"], cities: ["stockholm", "gothenburg", "göteborg", "malmö", "malmo"] },
  Switzerland: { code: "CH", names: ["switzerland", "schweiz", "suisse"], cities: ["zurich", "zürich", "geneva", "genève", "lausanne", "basel"] },
  Austria: { code: "AT", names: ["austria", "österreich", "osterreich"], cities: ["vienna", "wien", "graz", "linz"] },
  Italy: { code: "IT", names: ["italy", "italia"], cities: ["milan", "milano", "rome", "roma", "turin", "torino"] },
  Denmark: { code: "DK", names: ["denmark", "danmark"], cities: ["copenhagen", "aarhus"] },
  Finland: { code: "FI", names: ["finland", "suomi"], cities: ["helsinki", "espoo", "tampere"] },
  Norway: { code: "NO", names: ["norway", "norge"], cities: ["oslo", "bergen", "trondheim"] },
  Belgium: { code: "BE", names: ["belgium", "belgië", "belgique"], cities: ["brussels", "antwerp", "ghent"] },
  Czechia: { code: "CZ", names: ["czechia", "czech republic"], cities: ["prague", "brno"] },
  Slovakia: { code: "SK", names: ["slovakia", "slovak republic"], cities: ["bratislava", "košice", "kosice"] },
  "Bosnia and Herzegovina": { code: "BA", names: ["bosnia and herzegovina", "bosnia"], cities: ["sarajevo", "banja luka"] },
  Croatia: { code: "HR", names: ["croatia", "hrvatska"], cities: ["zagreb", "split, croatia"] },
  Bulgaria: { code: "BG", names: ["bulgaria"], cities: ["sofia", "plovdiv", "varna"] },
  Romania: { code: "RO", names: ["romania"], cities: ["bucharest", "cluj-napoca", "cluj", "iasi", "iași"] },
  Estonia: { code: "EE", names: ["estonia"], cities: ["tallinn", "tartu"] },
  Lithuania: { code: "LT", names: ["lithuania"], cities: ["vilnius", "kaunas"] },
  Greece: { code: "GR", names: ["greece"], cities: ["athens", "thessaloniki"] },
  Hungary: { code: "HU", names: ["hungary"], cities: ["budapest"] },
  Serbia: { code: "RS", names: ["serbia"], cities: ["belgrade", "novi sad"] },
  Montenegro: { code: "ME", names: ["montenegro"], cities: ["podgorica"] },
  Ukraine: { code: "UA", names: ["ukraine"], cities: ["kyiv", "kiev", "lviv", "kharkiv"] },
  Türkiye: { code: "TR", names: ["türkiye", "turkiye", "turkey"], cities: ["istanbul", "ankara", "izmir"] },
  Israel: { code: "IL", names: ["israel"], cities: ["tel aviv", "tel-aviv", "jerusalem", "haifa", "herzliya"] },
  "United Arab Emirates": { code: "AE", names: ["united arab emirates", "uae", "u.a.e.", "emirates"], cities: ["dubai", "abu dhabi", "sharjah"] },
  "Saudi Arabia": { code: "SA", names: ["saudi arabia", "ksa"], cities: ["riyadh", "jeddah", "dammam"] },
  Qatar: { code: "QA", names: ["qatar"], cities: ["doha"] },
  Egypt: { code: "EG", names: ["egypt"], cities: ["cairo", "alexandria", "giza"] },
  Nigeria: { code: "NG", names: ["nigeria"], cities: ["lagos", "abuja", "ibadan", "port harcourt"] },
  Kenya: { code: "KE", names: ["kenya"], cities: ["nairobi", "mombasa"] },
  Ghana: { code: "GH", names: ["ghana"], cities: ["accra", "kumasi"] },
  "South Africa": { code: "ZA", names: ["south africa"], cities: ["cape town", "johannesburg", "pretoria", "durban"] },
  Tunisia: { code: "TN", names: ["tunisia"], cities: ["tunis", "sfax"] },
  Morocco: { code: "MA", names: ["morocco"], cities: ["casablanca", "rabat", "marrakesh"] },
  Rwanda: { code: "RW", names: ["rwanda"], cities: ["kigali"] },
  Pakistan: { code: "PK", names: ["pakistan"], cities: ["karachi", "lahore", "islamabad", "rawalpindi", "faisalabad"] },
  Bangladesh: { code: "BD", names: ["bangladesh"], cities: ["dhaka", "chittagong"] },
  "Sri Lanka": { code: "LK", names: ["sri lanka"], cities: ["colombo"] },
  Nepal: { code: "NP", names: ["nepal"], cities: ["kathmandu"] },
  Singapore: { code: "SG", names: ["singapore"], cities: ["singapore"] },
  Malaysia: { code: "MY", names: ["malaysia"], cities: ["kuala lumpur", "penang", "cyberjaya"] },
  Indonesia: { code: "ID", names: ["indonesia"], cities: ["jakarta", "bandung", "surabaya"] },
  Philippines: { code: "PH", names: ["philippines"], cities: ["manila", "makati", "cebu", "taguig"] },
  Vietnam: { code: "VN", names: ["vietnam", "viet nam"], cities: ["ho chi minh city", "ho chi minh", "hanoi", "da nang"] },
  Thailand: { code: "TH", names: ["thailand"], cities: ["bangkok", "chiang mai"] },
  Japan: { code: "JP", names: ["japan"], cities: ["tokyo", "osaka", "kyoto", "fukuoka"] },
  "South Korea": { code: "KR", names: ["south korea", "korea", "republic of korea"], cities: ["seoul", "busan", "pangyo"] },
  China: { code: "CN", names: ["china", "prc"], cities: ["beijing", "shanghai", "shenzhen", "hangzhou", "guangzhou"] },
  "Hong Kong": { code: "HK", names: ["hong kong"], cities: ["hong kong"] },
  Taiwan: { code: "TW", names: ["taiwan"], cities: ["taipei", "hsinchu"] },
  Australia: { code: "AU", names: ["australia"], cities: ["sydney", "melbourne", "brisbane", "canberra", "adelaide"] },
  "New Zealand": { code: "NZ", names: ["new zealand", "aotearoa"], cities: ["auckland", "wellington", "christchurch"] },
  Brazil: { code: "BR", names: ["brazil", "brasil"], cities: ["são paulo", "sao paulo", "rio de janeiro", "belo horizonte", "florianópolis", "florianopolis", "curitiba"] },
  Mexico: { code: "MX", names: ["mexico", "méxico"], cities: ["mexico city", "ciudad de méxico", "guadalajara", "monterrey"] },
  Argentina: { code: "AR", names: ["argentina"], cities: ["buenos aires", "córdoba, argentina"] },
  Colombia: { code: "CO", names: ["colombia"], cities: ["bogotá", "bogota", "medellín", "medellin"] },
  Chile: { code: "CL", names: ["chile"], cities: ["santiago de chile", "santiago"] },
};

/** Names long enough to tell apart in text; "UK" is the one two-letter name that never means anything else in a location. */
const usable = (n: string) => n.length > 2 || n === "uk";
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (s: string) => new RegExp(`(^|[^\\p{L}])${escapeRe(s)}([^\\p{L}]|$)`, "iu");
const MATCHERS = Object.entries(COUNTRIES)
  .filter(([name]) => name !== "United States" && name !== "Canada")
  .map(([name, c]) => ({ name, re: [...c.names.filter(usable), ...c.cities].map(word) }));

/** What a person typed for a country ("india", "IND", "UK", "Österreich"), as its canonical name; unknown text is kept, trimmed. */
export function normalizeCountry(text: string): string {
  const t = text.trim().toLowerCase().replace(/\s+/g, " ");
  if (!t) return "";
  for (const [name, c] of Object.entries(COUNTRIES)) if (name.toLowerCase() === t || c.names.includes(t) || c.code.toLowerCase() === t) return name;
  return text.trim();
}

/** The two-letter code for a country name or alias, or "" when it is not known. */
export function countryCode(text: string): string {
  return COUNTRIES[normalizeCountry(text)]?.code ?? "";
}

/**
 * Cities that share their name with one in the United States or Canada. Next to a state or province code they are
 * the North American one ("London, ON", "Dublin, CA"); anywhere else, the one in this table.
 */
const SHARED_NAMES = new Set(["london", "cambridge", "birmingham", "dublin", "manchester", "athens", "victoria", "reading", "oxford", "bristol"]);
const EXPLICIT_NA = /united states|\bU\.?S\.?A?\b|\bcanada\b/i;

/**
 * Every country one location string names: "Bengaluru, India" is India, "London, ON" is Canada. A city or country
 * outside North America outranks a two-letter code, since Indian state codes read as American ones ("Chennai, TN"
 * is not Tennessee, "Pune, MH, IN" is not Indiana), unless the city also exists there and a code sits next to it.
 */
function countriesIn(location: string): string[] {
  const na = countryOfLocations([location]);
  // New Mexico is a state, not the country.
  const text = location.replace(/new mexico/gi, "NM");
  const elsewhere = MATCHERS.filter((m) => m.re.some((r) => r.test(text)));
  if (!elsewhere.length) return na ? [na] : [];
  if (!na || EXPLICIT_NA.test(location) && elsewhere.every((m) => !COUNTRIES[m.name]!.names.some((n) => usable(n) && word(n).test(location)))) {
    return na ? [na] : elsewhere.map((m) => m.name);
  }
  // Both read it: a country named outright, or a city found only outside North America, wins over a code.
  const lower = location.toLowerCase();
  const strong = elsewhere.filter((m) => {
    const c = COUNTRIES[m.name]!;
    if (c.names.some((n) => usable(n) && word(n).test(location))) return true;
    return c.cities.some((city) => word(city).test(location) && !SHARED_NAMES.has(city)) && !lower.includes(`${na.toLowerCase()}`);
  });
  return strong.length ? strong.map((m) => m.name) : [na];
}

/**
 * The countries a posting's locations name, and whether it is open to remote work from anywhere. "Worldwide" or
 * "Anywhere" is anywhere. "Remote" is anywhere only when no location of the posting names a country: next to one
 * ("Sydney" and "Remote", "Remote - United States" and "HQ - Remote") it is remote within that country.
 */
export function postingCountries(locations: string[]): { countries: string[]; remoteAnywhere: boolean } {
  const countries = new Set<string>();
  let bareRemote = false;
  let everywhere = false;
  for (const loc of locations) {
    const found = countriesIn(loc);
    found.forEach((c) => countries.add(c));
    if (found.length) continue;
    if (/anywhere|worldwide|global/i.test(loc)) everywhere = true;
    else if (/\bremote\b/i.test(loc)) bareRemote = true;
  }
  return { countries: [...countries], remoteAnywhere: everywhere || (bareRemote && !countries.size) };
}

/** True for an entry in a list of countries that means "every country" ("Worldwide", "Anywhere"). */
const EVERYWHERE = /^(worldwide|anywhere|global|any country|all countries)$/i;

/**
 * Why the person cannot take this posting because of where it is, or null. They can when it is remote from
 * anywhere, when it names any country they may work in (now, or with sponsorship later), when its countries
 * cannot be told, or when it offers sponsorship. People who may work in the United States or Canada keep the
 * rules made for those two countries, which a model question and the US filters decide.
 */
export function workRightsReason(
  job: { locations: string[]; sponsorship?: string },
  rights: { authorizedCountries: string[]; authorizedWithSponsorshipLater?: string[] | undefined },
): string | null {
  const may = [...rights.authorizedCountries, ...(rights.authorizedWithSponsorshipLater ?? [])];
  if (may.some((c) => EVERYWHERE.test(c.trim()))) return null;
  const mine = new Set(may.map(normalizeCountry));
  const { countries, remoteAnywhere } = postingCountries(job.locations);
  if (remoteAnywhere || !countries.length || countries.some((c) => mine.has(c))) return null;
  if (job.sponsorship === "offers") return null;
  const northAmerican = (c: string) => c === "United States" || c === "Canada";
  if (countries.every(northAmerican) && [...mine].some(northAmerican)) return null;
  const where = countries.length === 1 ? countries[0] : `${countries.slice(0, -1).join(", ")} or ${countries[countries.length - 1]}`;
  return `needs the right to work in ${where}`;
}

/** Names too short or too common to trust inside a sentence unless written as an abbreviation ("us", "can", "ind"). */
const ABBREVIATED: [RegExp, string][] = [
  [/\bU\.?K\b/, "United Kingdom"],
  [/\bU\.?S\.?A?\b/, "United States"],
];

/** The countries a sentence names outright: "the right to work in the UK" is the United Kingdom. "Will you need us to sponsor you?" names none. */
export function countriesNamed(text: string): string[] {
  const found = new Set(ABBREVIATED.filter(([re]) => re.test(text)).map(([, name]) => name));
  const words = ` ${text.toLowerCase().replace(/[^\p{L}]+/gu, " ")} `;
  for (const [name, c] of Object.entries(COUNTRIES)) if (c.names.some((n) => n.length > 3 && /^[\p{L} ]+$/u.test(n) && words.includes(` ${n} `))) found.add(name);
  return [...found];
}

/** What only an employer in the United States writes: its retirement plan, its work visa, its hiring check, its tax form. */
const US_ONLY = /\b401\s?\(?k\)?|\bH-?1B\b|\bE-Verify\b|\bW-?2 (?:employee|position|role)\b|\bForm I-9\b/i;
/** Where a posting says the person has to be or be allowed to work, as opposed to a country it only mentions. */
const PLACED = /\b(?:authori[sz]ed to work|(?:right|eligible|eligibility|authori[sz]ation) to work|must (?:be )?(?:live|reside|located|based|living|residing)|(?:be|are|is) (?:based|located)|remote(?:ly)?(?: \w+)?|open (?:only )?to candidates)\b[^.;\n]{0,25}?\b(?:in|within|from|across)\b([^.;\n]{0,60})/gi;

/**
 * The one country a posting's own words place the job in, for a location that says only "Remote". Null when they
 * place it in none or in several: a country the posting merely mentions is not where the job is.
 */
export function countryOfPosting(description: string | undefined): string | null {
  if (!description) return null;
  const found = new Set<string>();
  for (const m of description.matchAll(PLACED)) countriesNamed(m[1]!).forEach((name) => found.add(name));
  if (US_ONLY.test(description)) found.add("United States");
  return found.size === 1 ? [...found][0]! : null;
}

const FREE_MOVEMENT = new Set("Austria,Belgium,Bulgaria,Croatia,Cyprus,Czech Republic,Czechia,Denmark,Estonia,Finland,France,Germany,Greece,Hungary,Iceland,Ireland,Italy,Latvia,Liechtenstein,Lithuania,Luxembourg,Malta,Netherlands,Norway,Poland,Portugal,Romania,Slovakia,Slovenia,Spain,Sweden,Switzerland".split(","));

/**
 * True when "not on their list" does not settle it. A citizen of one European country may usually work in the others,
 * the Irish and the British in each other's, and an entry such as "European Union" is not a country the list can check.
 */
export function mayWorkUnlisted(country: string, listed: string[]): boolean {
  const mine = listed.map(normalizeCountry);
  if (mine.some((c) => !COUNTRIES[c])) return true;
  if (FREE_MOVEMENT.has(country) && mine.some((c) => FREE_MOVEMENT.has(c))) return true;
  return (country === "Ireland" && mine.includes("United Kingdom")) || (country === "United Kingdom" && mine.includes("Ireland"));
}
