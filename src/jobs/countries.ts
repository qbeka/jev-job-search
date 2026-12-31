/**
 * Countries, worldwide: what a posting's locations name, and what a person typed for where they live or may work.
 * The United States and Canada are told apart by hardFilters (states, provinces, cities); everything else by the
 * names and cities below. A location this cannot place returns nothing, and nothing is decided from it.
 */
import { CA_CITY, CA_PROVINCE_CODE, CA_PROVINCE_NAME, US_CITY, US_STATE_CODE, US_STATE_NAME } from "./hardFilters.js";

type Country = { code: string; names: string[]; cities: string[] };

/** Canonical name, two-letter code, other names (lower case), and cities that place a posting there. */
export const COUNTRIES: Record<string, Country> = {
  "United States": { code: "US", names: ["united states", "united states of america", "usa", "us", "u.s.", "u.s.a.", "america"], cities: [] },
  Canada: { code: "CA", names: ["canada", "can"], cities: [] },
  India: { code: "IN", names: ["india", "ind", "indian", "bharat"], cities: ["karnataka", "maharashtra", "tamil nadu", "telangana", "haryana", "uttar pradesh", "kerala", "west bengal", "gujarat", "andhra pradesh", "bengaluru", "bangalore", "hyderabad", "pune", "gurugram", "gurgaon", "noida", "greater noida", "mumbai", "bombay", "navi mumbai", "thane", "chennai", "madras", "new delhi", "delhi", "delhi ncr", "ncr", "kolkata", "calcutta", "ahmedabad", "jaipur", "kochi", "cochin", "coimbatore", "chandigarh", "mohali", "indore", "thiruvananthapuram", "trivandrum", "mysuru", "mysore", "bhubaneswar", "nagpur", "vadodara", "visakhapatnam", "lucknow", "surat", "mangaluru", "mangalore", "vellore", "madurai", "hosur", "rourkela", "panaji", "goa", "patna", "tiruchirappalli", "trichy", "guwahati", "raipur", "ranchi", "bhopal", "dehradun", "jamshedpur", "gandhinagar"] },
  "United Kingdom": { code: "GB", names: ["united kingdom", "uk", "u.k.", "great britain", "britain", "england", "scotland", "wales", "northern ireland", "gb"], cities: ["durham", "london", "manchester", "edinburgh", "cambridge", "oxford", "bristol", "glasgow", "leeds", "belfast", "cardiff", "reading", "brighton", "sheffield", "nottingham", "liverpool", "newcastle"] },
  Ireland: { code: "IE", names: ["ireland", "republic of ireland"], cities: ["dublin", "cork", "galway", "limerick", "letterkenny"] },
  Germany: { code: "DE", names: ["germany", "deutschland"], cities: ["berlin", "munich", "münchen", "hamburg", "frankfurt", "cologne", "köln", "stuttgart", "düsseldorf", "dusseldorf", "leipzig", "karlsruhe", "dresden", "hannover", "nuremberg", "nürnberg", "walldorf", "potsdam", "bavaria", "bayern", "heidelberg", "mannheim", "erlangen", "freiburg", "aachen", "bonn", "bremen", "essen", "dortmund", "augsburg", "regensburg", "ulm", "jena", "darmstadt", "ingolstadt", "wolfsburg"] },
  France: { code: "FR", names: ["france"], cities: ["paris", "lyon", "toulouse", "nantes", "lille", "grenoble", "sophia antipolis"] },
  Netherlands: { code: "NL", names: ["netherlands", "the netherlands", "holland"], cities: ["amsterdam", "rotterdam", "eindhoven", "utrecht", "the hague", "delft", "groningen", "veldhoven", "leiden", "nijmegen", "enschede", "arnhem", "breda", "tilburg", "almere", "haarlem", "maastricht", "wageningen", "amersfoort", "hilversum", "hoofddorp"] },
  Spain: { code: "ES", names: ["spain", "españa", "espana"], cities: ["madrid", "barcelona", "valencia", "seville", "málaga", "malaga"] },
  Portugal: { code: "PT", names: ["portugal"], cities: ["lisbon", "lisboa", "porto", "braga", "almada"] },
  Poland: { code: "PL", names: ["poland", "polska"], cities: ["warsaw", "warszawa", "kraków", "krakow", "wrocław", "wroclaw", "gdańsk", "gdansk", "poznań", "poznan"] },
  Sweden: { code: "SE", names: ["sweden", "sverige"], cities: ["stockholm", "gothenburg", "göteborg", "malmö", "malmo"] },
  Switzerland: { code: "CH", names: ["switzerland", "schweiz", "suisse"], cities: ["zurich", "zürich", "geneva", "genève", "lausanne", "basel", "neuchâtel", "neuchatel", "winterthur", "lugano", "zug", "bern", "st. gallen", "st gallen"] },
  Austria: { code: "AT", names: ["austria", "österreich", "osterreich"], cities: ["vienna", "wien", "graz", "linz"] },
  Italy: { code: "IT", names: ["italy", "italia"], cities: ["milan", "milano", "rome", "roma", "turin", "torino", "modena", "trento", "cagliari", "catania", "varese", "genova", "genoa", "bologna", "firenze", "florence", "napoli", "naples", "venezia", "venice", "bari", "padova", "verona", "parma", "pisa", "bergamo", "brescia", "trieste", "palermo", "monza"] },
  Denmark: { code: "DK", names: ["denmark", "danmark"], cities: ["copenhagen", "aarhus"] },
  Finland: { code: "FI", names: ["finland", "suomi"], cities: ["helsinki", "espoo", "tampere"] },
  Norway: { code: "NO", names: ["norway", "norge"], cities: ["oslo", "bergen", "trondheim"] },
  Belgium: { code: "BE", names: ["belgium", "belgië", "belgique"], cities: ["brussels", "antwerp", "ghent"] },
  Czechia: { code: "CZ", names: ["czechia", "czech republic"], cities: ["prague", "brno"] },
  Slovakia: { code: "SK", names: ["slovakia", "slovak republic"], cities: ["bratislava", "košice", "kosice", "zilina", "žilina", "nitra", "trnava"] },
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
  Israel: { code: "IL", names: ["israel"], cities: ["tel aviv", "tel-aviv", "jerusalem", "haifa", "herzliya", "netanya", "raanana", "ra'anana", "rehovot", "yokneam", "caesarea", "holon", "petah tikva", "petach tikva", "ramat gan", "kfar saba", "hod hasharon", "beer sheva", "be'er sheva", "bnei brak", "ness ziona", "rosh haayin", "rishon lezion"] },
  "United Arab Emirates": { code: "AE", names: ["united arab emirates", "uae", "u.a.e.", "emirates"], cities: ["dubai", "abu dhabi", "sharjah"] },
  "Saudi Arabia": { code: "SA", names: ["saudi arabia", "ksa"], cities: ["riyadh", "jeddah", "dammam"] },
  Qatar: { code: "QA", names: ["qatar"], cities: ["doha"] },
  Egypt: { code: "EG", names: ["egypt"], cities: ["cairo", "alexandria", "giza"] },
  Nigeria: { code: "NG", names: ["nigeria"], cities: ["lagos", "abuja", "ibadan", "port harcourt"] },
  Kenya: { code: "KE", names: ["kenya"], cities: ["nairobi", "mombasa"] },
  Ghana: { code: "GH", names: ["ghana"], cities: ["accra", "kumasi"] },
  "South Africa": { code: "ZA", names: ["south africa"], cities: ["cape town", "johannesburg", "pretoria", "durban"] },
  Tunisia: { code: "TN", names: ["tunisia"], cities: ["tunis", "sfax", "sousse"] },
  Morocco: { code: "MA", names: ["morocco"], cities: ["casablanca", "rabat", "marrakesh", "tangier", "fez", "agadir"] },
  Rwanda: { code: "RW", names: ["rwanda"], cities: ["kigali"] },
  Pakistan: { code: "PK", names: ["pakistan"], cities: ["karachi", "lahore", "islamabad", "rawalpindi", "faisalabad"] },
  Bangladesh: { code: "BD", names: ["bangladesh"], cities: ["dhaka", "chittagong"] },
  "Sri Lanka": { code: "LK", names: ["sri lanka"], cities: ["colombo"] },
  Nepal: { code: "NP", names: ["nepal"], cities: ["kathmandu"] },
  Singapore: { code: "SG", names: ["singapore"], cities: ["singapore"] },
  Malaysia: { code: "MY", names: ["malaysia"], cities: ["kuala lumpur", "penang", "cyberjaya"] },
  Indonesia: { code: "ID", names: ["indonesia"], cities: ["jakarta", "bandung", "surabaya", "yogyakarta", "bali"] },
  Philippines: { code: "PH", names: ["philippines"], cities: ["manila", "makati", "cebu", "taguig"] },
  Vietnam: { code: "VN", names: ["vietnam", "viet nam"], cities: ["ho chi minh city", "ho chi minh", "hanoi", "da nang"] },
  Thailand: { code: "TH", names: ["thailand"], cities: ["bangkok", "chiang mai"] },
  Japan: { code: "JP", names: ["japan"], cities: ["tokyo", "osaka", "kyoto", "fukuoka"] },
  "South Korea": { code: "KR", names: ["south korea", "korea", "republic of korea"], cities: ["seoul", "busan", "pangyo"] },
  China: { code: "CN", names: ["china", "prc"], cities: ["beijing", "shanghai", "shenzhen", "hangzhou", "guangzhou"] },
  "Hong Kong": { code: "HK", names: ["hong kong"], cities: ["hong kong"] },
  Taiwan: { code: "TW", names: ["taiwan"], cities: ["taipei", "hsinchu"] },
  Australia: { code: "AU", names: ["australia"], cities: ["sydney", "melbourne", "brisbane", "canberra", "adelaide", "perth", "new south wales", "nsw", "queensland", "fremantle", "darwin", "geelong", "ballarat", "wollongong", "hobart", "townsville", "cairns"] },
  "New Zealand": { code: "NZ", names: ["new zealand", "aotearoa"], cities: ["auckland", "wellington", "christchurch"] },
  Brazil: { code: "BR", names: ["brazil", "brasil"], cities: ["porto alegre", "são paulo", "sao paulo", "rio de janeiro", "belo horizonte", "florianópolis", "florianopolis", "curitiba", "belém", "belem", "recife", "campinas", "joinville", "blumenau", "maceió", "fortaleza", "campo grande"] },
  Mexico: { code: "MX", names: ["mexico", "méxico"], cities: ["mexico city", "ciudad de méxico", "guadalajara", "monterrey", "tijuana", "querétaro", "queretaro", "puebla", "cancún", "mérida"] },
  Argentina: { code: "AR", names: ["argentina"], cities: ["buenos aires", "córdoba, argentina", "mendoza", "rosario", "córdoba"] },
  Colombia: { code: "CO", names: ["colombia"], cities: ["cartagena", "manizales", "envigado", "bogotá", "bogota", "medellín", "medellin", "barranquilla", "cali", "bucaramanga", "pereira"] },
  Chile: { code: "CL", names: ["chile"], cities: ["santiago de chile", "santiago"] },
  Iceland: { code: "IS", names: ["iceland", "ísland"], cities: ["reykjavik", "reykjavík"] },
  Luxembourg: { code: "LU", names: ["luxembourg"], cities: ["luxembourg"] },
  Slovenia: { code: "SI", names: ["slovenia"], cities: ["ljubljana"] },
  Latvia: { code: "LV", names: ["latvia"], cities: ["riga"] },
  Cyprus: { code: "CY", names: ["cyprus"], cities: ["nicosia", "limassol", "larnaca"] },
  Malta: { code: "MT", names: ["malta"], cities: ["valletta", "sliema", "msida", "gzira", "birkirkara", "st. julian's", "st julian's"] },
  Liechtenstein: { code: "LI", names: ["liechtenstein"], cities: ["vaduz"] },
  Albania: { code: "AL", names: ["albania"], cities: ["tirana"] },
  "North Macedonia": { code: "MK", names: ["north macedonia", "macedonia"], cities: ["skopje"] },
  Kosovo: { code: "XK", names: ["kosovo"], cities: ["pristina", "prishtina"] },
  Moldova: { code: "MD", names: ["moldova"], cities: ["chisinau", "chișinău"] },
  Belarus: { code: "BY", names: ["belarus"], cities: ["minsk"] },
  Russia: { code: "RU", names: ["russia", "russian federation"], cities: ["saint petersburg, russia", "novosibirsk"] },
  Armenia: { code: "AM", names: ["armenia"], cities: ["yerevan"] },
  Georgia: { code: "GE", names: ["georgia"], cities: ["tbilisi", "batumi"] },
  Azerbaijan: { code: "AZ", names: ["azerbaijan"], cities: ["baku"] },
  Kazakhstan: { code: "KZ", names: ["kazakhstan"], cities: ["almaty", "astana"] },
  Uzbekistan: { code: "UZ", names: ["uzbekistan"], cities: ["tashkent"] },
  Jordan: { code: "JO", names: ["jordan"], cities: ["amman"] },
  Lebanon: { code: "LB", names: ["lebanon"], cities: ["beirut"] },
  Kuwait: { code: "KW", names: ["kuwait"], cities: ["kuwait city"] },
  Bahrain: { code: "BH", names: ["bahrain"], cities: ["manama"] },
  Oman: { code: "OM", names: ["oman"], cities: ["muscat"] },
  Iraq: { code: "IQ", names: ["iraq"], cities: ["baghdad", "erbil"] },
  Iran: { code: "IR", names: ["iran"], cities: ["tehran"] },
  Syria: { code: "SY", names: ["syria"], cities: ["damascus"] },
  Yemen: { code: "YE", names: ["yemen"], cities: [] },
  Afghanistan: { code: "AF", names: ["afghanistan"], cities: ["kabul"] },
  Algeria: { code: "DZ", names: ["algeria"], cities: ["algiers"] },
  Libya: { code: "LY", names: ["libya"], cities: [] },
  Sudan: { code: "SD", names: ["sudan"], cities: ["khartoum"] },
  Ethiopia: { code: "ET", names: ["ethiopia"], cities: ["addis ababa"] },
  Uganda: { code: "UG", names: ["uganda"], cities: ["kampala"] },
  Tanzania: { code: "TZ", names: ["tanzania"], cities: ["dar es salaam"] },
  Zambia: { code: "ZM", names: ["zambia"], cities: ["lusaka"] },
  Zimbabwe: { code: "ZW", names: ["zimbabwe"], cities: ["harare"] },
  Botswana: { code: "BW", names: ["botswana"], cities: ["gaborone"] },
  Namibia: { code: "NA", names: ["namibia"], cities: ["windhoek"] },
  Mozambique: { code: "MZ", names: ["mozambique"], cities: ["maputo"] },
  Angola: { code: "AO", names: ["angola"], cities: ["luanda"] },
  Cameroon: { code: "CM", names: ["cameroon"], cities: ["douala", "yaoundé", "yaounde"] },
  Senegal: { code: "SN", names: ["senegal"], cities: ["dakar"] },
  "Ivory Coast": { code: "CI", names: ["ivory coast", "côte d'ivoire", "cote d'ivoire"], cities: ["abidjan"] },
  Mauritius: { code: "MU", names: ["mauritius"], cities: ["port louis"] },
  Cambodia: { code: "KH", names: ["cambodia"], cities: ["phnom penh"] },
  Myanmar: { code: "MM", names: ["myanmar", "burma"], cities: ["yangon"] },
  Laos: { code: "LA", names: ["laos"], cities: ["vientiane"] },
  Mongolia: { code: "MN", names: ["mongolia"], cities: ["ulaanbaatar"] },
  "North Korea": { code: "KP", names: ["north korea", "dprk"], cities: [] },
  Bhutan: { code: "BT", names: ["bhutan"], cities: ["thimphu"] },
  Maldives: { code: "MV", names: ["maldives"], cities: [] },
  Brunei: { code: "BN", names: ["brunei"], cities: [] },
  Macau: { code: "MO", names: ["macau", "macao"], cities: ["macau"] },
  Peru: { code: "PE", names: ["peru", "perú"], cities: ["lima", "arequipa", "trujillo"] },
  Ecuador: { code: "EC", names: ["ecuador"], cities: ["quito", "guayaquil"] },
  Uruguay: { code: "UY", names: ["uruguay"], cities: ["montevideo"] },
  Paraguay: { code: "PY", names: ["paraguay"], cities: ["asunción", "asuncion"] },
  Bolivia: { code: "BO", names: ["bolivia"], cities: ["la paz, bolivia"] },
  Venezuela: { code: "VE", names: ["venezuela"], cities: ["caracas"] },
  "Costa Rica": { code: "CR", names: ["costa rica"], cities: ["heredia", "san josé"] },
  Panama: { code: "PA", names: ["panama", "panamá"], cities: ["panama city, panama"] },
  Guatemala: { code: "GT", names: ["guatemala"], cities: [] },
  "El Salvador": { code: "SV", names: ["el salvador"], cities: [] },
  Honduras: { code: "HN", names: ["honduras"], cities: ["tegucigalpa"] },
  Nicaragua: { code: "NI", names: ["nicaragua"], cities: ["managua"] },
  Cuba: { code: "CU", names: ["cuba"], cities: ["havana"] },
  "Dominican Republic": { code: "DO", names: ["dominican republic"], cities: ["santo domingo"] },
  Jamaica: { code: "JM", names: ["jamaica"], cities: ["kingston, jamaica"] },
  "Trinidad and Tobago": { code: "TT", names: ["trinidad and tobago", "trinidad"], cities: ["port of spain"] },
};

/** How a country's people, visas and permits are called: "a German work permit", "a Canadian citizen". */
const ADJECTIVES: Record<string, string> = {
  american: "United States", canadian: "Canada", indian: "India", british: "United Kingdom", irish: "Ireland", german: "Germany", french: "France", dutch: "Netherlands", spanish: "Spain",
  portuguese: "Portugal", polish: "Poland", swedish: "Sweden", swiss: "Switzerland", austrian: "Austria", italian: "Italy", danish: "Denmark", finnish: "Finland", norwegian: "Norway", belgian: "Belgium",
  czech: "Czechia", slovak: "Slovakia", croatian: "Croatia", bulgarian: "Bulgaria", romanian: "Romania", estonian: "Estonia", lithuanian: "Lithuania", latvian: "Latvia", greek: "Greece", hungarian: "Hungary",
  serbian: "Serbia", ukrainian: "Ukraine", turkish: "Türkiye", israeli: "Israel", emirati: "United Arab Emirates", saudi: "Saudi Arabia", qatari: "Qatar", egyptian: "Egypt", nigerian: "Nigeria", kenyan: "Kenya",
  ghanaian: "Ghana", "south african": "South Africa", tunisian: "Tunisia", moroccan: "Morocco", rwandan: "Rwanda", pakistani: "Pakistan", bangladeshi: "Bangladesh", "sri lankan": "Sri Lanka", nepali: "Nepal", nepalese: "Nepal",
  singaporean: "Singapore", malaysian: "Malaysia", indonesian: "Indonesia", filipino: "Philippines", vietnamese: "Vietnam", thai: "Thailand", japanese: "Japan", korean: "South Korea", "south korean": "South Korea", chinese: "China",
  taiwanese: "Taiwan", australian: "Australia", "new zealand": "New Zealand", brazilian: "Brazil", mexican: "Mexico", argentinian: "Argentina", argentine: "Argentina", colombian: "Colombia", chilean: "Chile", peruvian: "Peru",
  icelandic: "Iceland", maltese: "Malta", cypriot: "Cyprus", slovenian: "Slovenia", russian: "Russia", belarusian: "Belarus", armenian: "Armenia", iranian: "Iran", syrian: "Syria", cuban: "Cuba", jordanian: "Jordan", lebanese: "Lebanon",
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (s: string) => new RegExp(`(?<![\\p{L}])${escapeRe(s)}(?![\\p{L}])`, "iu");

/** What a person typed for a country ("india", "IND", "UK", "Österreich"), as its canonical name; unknown text is kept, trimmed. */
export function normalizeCountry(text: string): string {
  const t = text.trim().toLowerCase().replace(/\s+/g, " ");
  if (!t) return "";
  for (const [name, c] of Object.entries(COUNTRIES)) if (name.toLowerCase() === t || c.names.includes(t) || c.code.toLowerCase() === t) return name;
  return ADJECTIVES[t] ?? text.trim();
}

/** The two-letter code for a country name or alias, or "" when it is not known. */
export function countryCode(text: string): string {
  return COUNTRIES[normalizeCountry(text)]?.code ?? "";
}

/** Cities with a namesake in the United States or Canada: on their own, either may be meant. */
const TWO_PLACES = new Set(["cambridge", "alexandria", "durham"]);
/** Cities outside North America that a "London, United States" does not mean: the name is common there too. */
const NAMESAKES = new Set(["london", "cambridge", "dublin", "manchester", "athens", "reading", "oxford", "bristol", "paris", "melbourne", "vienna", "rome", "berlin", "milan", "naples", "alexandria", "geneva", "warsaw", "lima", "valencia", "florence", "brisbane", "delhi", "madrid", "lisbon", "cairo", "glasgow", "perth", "sydney", "hamburg", "moscow", "amsterdam", "bremen", "cologne", "copenhagen", "barcelona", "venice", "verona", "parma", "palermo", "genoa", "genova", "bologna", "newcastle", "leeds", "belfast", "cardiff", "edinburgh", "liverpool", "odessa", "mendoza", "bern", "stockholm", "darwin", "essen", "monza", "pisa", "sheffield", "nottingham", "brighton", "cali", "holon", "rosario"]);
/** Codes of the parts of a country that look like a state, a province or another country: "Milano, MI", "Heidelberg, BW", "Belém, PA". */
const PARTS: Record<string, string> = {
  India: "AP AR AS CG CH CT DL GA GJ HR JH KA KL MH ML MN MP NL OD OR PB PY RJ SK TG TN TR TS UK UP UT WB BR", Germany: "BW BY BE BB HB HH HE MV NI NW RP SL SN ST SH TH", Netherlands: "NH ZH UT NB GE GLD LI OV DR FL FR GR ZE",
  Italy: "MI TO RM MO TN CA CT VA GE BO FI NA VE BA PD VR PR PI BG BS TS PA MB", Brazil: "SP RJ SC PR PA MS MT MG RS BA PE CE AL GO DF SE MA", Mexico: "NL BC JAL QRO YUC", Australia: "WA NT SA TAS VIC NSW QLD ACT", Switzerland: "ZH GE VD NE SG BE BS TI LU ZG", Colombia: "DC", Canada: "", "United States": "",
};
const partOf = (country: string, code: string) => (PARTS[country] ?? "").split(" ").includes(code) || COUNTRIES[country]?.code === code;
/** Words that follow a city without being a wider place. */
const OFFICE_WORDS = /^(?:remote|hybrid|on-?site|office|head ?office|headquarters|hq|downtown|metro(?:politan)?(?: area)?|greater|area|campus|north|south|east|west|central|flexible|main|floor|suite|various|multiple|locations?|in[- ]person|full[- ]time|part[- ]time|\d.*)(?: .*)?$/i;
/** North American cities nobody writes for a place elsewhere, so "New York, UK" is two places and "Boston, UK" is one. */
const PLAINLY_NA = /\b(?:new york|nyc|san francisco|sf|toronto|montr[eé]al|vancouver|seattle|chicago|los angeles|united states|usa?)\b/i;
/** Postal codes that are also the code of a country, and which one. */
const TWO_CODES: Record<string, string> = { CA: "Canada", DE: "Germany", IN: "India", IL: "Israel" };
/** Towns of California this is sure of. "Kelowna, CA" and "Vaughan, CA" are in Canada, and there is a Richmond in both. */
const CALIFORNIA = /^(?:(?:greater|downtown|south|north|east|west) )?(?:alameda|aliso viejo|anaheim|bakersfield|berkeley|beverly hills|brea|brisbane|burbank|burlingame|calabasas|camarillo|campbell|carlsbad|carson|chula vista|corona|costa mesa|culver city|cupertino|cypress|daly city|davis|dublin|el segundo|emeryville|escondido|folsom|foster city|fremont|fresno|fullerton|gardena|glendale|goleta|hawthorne|hayward|huntington beach|inglewood|irvine|la jolla|laguna beach|lake forest|livermore|long beach|los altos|los angeles|los gatos|manhattan beach|marina del rey|menlo park|milpitas|mission viejo|modesto|mojave|monterey|mountain view|napa|newark|newport beach|novato|oakland|oceanside|orange|palmdale|palo alto|pasadena|petaluma|playa vista|pleasanton|pomona|poway|rancho cordova|redondo beach|redwood city|riverside|roseville|sacramento|salinas|san (?:bernardino|bruno|carlos|clemente|diego|dimas|fernando|francisco|gabriel|jose|juan capistrano|leandro|luis obispo|marcos|mateo|rafael|ramon)|santa (?:ana|barbara|clara|clarita|cruz|fe springs|maria|monica|rosa)|santee|scotts valley|sherman oaks|simi valley|south san francisco|stanford|stockton|sunnyvale|temecula|thousand oaks|torrance|tustin|union city|vacaville|vallejo|van nuys|venice|ventura|walnut creek|west hollywood|westlake village|woodland hills|bay area|san francisco bay area|silicon valley|sf|la)$/i;
const DELAWARE = /\b(?:wilmington|dover|newark|new castle|lewes|middletown|rehoboth)\b/i;
const INDIANA = /\b(?:indianapolis|fort wayne|bloomington|evansville|south bend|carmel|fishers|west lafayette|lafayette|muncie|terre haute|columbus|elkhart|gary|warsaw|crane|kokomo|anderson|noblesville)\b/i;
const CODES3: Record<string, string> = { USA: "United States", CAN: "Canada", IND: "India", GBR: "United Kingdom", DEU: "Germany", GER: "Germany", FRA: "France", SGP: "Singapore", IRL: "Ireland", AUS: "Australia", NLD: "Netherlands", ESP: "Spain", POL: "Poland", CHE: "Switzerland", ISR: "Israel", SWE: "Sweden", BRA: "Brazil", MEX: "Mexico", JPN: "Japan" };
/** Two-letter codes that also mean something else in a location ("Remote, IT", "HR"). */
const NOT_A_CODE = new Set(["IT", "HR", "NO", "IS", "MY", "BE", "AM", "AT", "SO", "DO", "TO"]);
const CODES2 = new Map(Object.entries(COUNTRIES).filter(([, c]) => !US_STATE_CODE.has(c.code) && !CA_PROVINCE_CODE.has(c.code) && !NOT_A_CODE.has(c.code)).map(([name, c]) => [c.code, name]));

/** Country names inside a piece of a location, the longest first, so "South Korea" is not also "Korea" and "New Mexico" is no country. */
const NAME_LIST = Object.entries(COUNTRIES)
  .flatMap(([name, c]) => c.names.map((n) => ({ name, n })))
  .filter(({ n }) => (n.length > 3 || n === "uk" || n === "usa" || n === "uae" || n === "ksa") && n !== "georgia" && n !== "america" && n !== "indian")
  .sort((a, b) => b.n.length - a.n.length)
  .map(({ name, n }) => ({ name, re: word(n) }));
const CITY_LIST = Object.entries(COUNTRIES)
  .flatMap(([name, c]) => c.cities.map((n) => ({ name, n })))
  .sort((a, b) => b.n.length - a.n.length)
  .map(({ name, n }) => ({ name, n, re: word(n) }));

/** Cities that say the country on their own, beyond the ones the location tiers know. */
const MORE_US_CITIES = /\b(?:cleveland|cincinnati|st\.? louis|kansas city|milwaukee|sacramento|orlando|tampa|baltimore|san antonio|fort worth|plano|boulder|scottsdale|tempe|mclean|reston|herndon|carlsbad|costa mesa|long beach|pasadena|santa monica|culver city|fremont|hoboken|stamford|ann arbor|omaha|tulsa|new orleans|indianapolis|foster city|south bay|silicon valley)\b/i;

const US_CITY_WORD = new RegExp(`(?<!\\p{L})(?:${US_CITY.source.replaceAll("\\b", "")})(?!\\p{L})`, "iu");

type Piece = { text: string; kind: "country" | "region" | "city" | "other"; countries: string[]; city?: string; code?: string };

function pieceOf(text: string): Piece {
  // Names that hold another place's: "Baja California", "New England".
  let t = text;
  const found = new Set<string>();
  for (const { name, re } of NAME_LIST) {
    if (!re.test(t)) continue;
    found.add(name);
    t = t.replace(new RegExp(re.source, "giu"), " ");
  }
  if (/(?<!\p{L})U\.?S\.?(?:A\.?)?(?!\p{L})/u.test(t)) found.add("United States");
  const code = t.trim();
  const code3 = /(?<!\p{L})([A-Z]{3})(?!\p{L})/u.exec(t)?.[1];
  if (code3 && CODES3[code3]) found.add(CODES3[code3]!);
  if (CODES2.has(code)) found.add(CODES2.get(code)!);
  if (found.size) return { text, kind: "country", countries: [...found] };
  if (/^georgia$/i.test(code)) return { text, kind: "region", countries: ["United States", "Georgia"], code: "GEORGIA" };
  // The code of a state or province stands alone, or closes the piece: "San Mateo CA", "NC 28211".
  const region = /(?:^|\s)([A-Z]{2})(?:\s+(?:\d{5}(?:-\d{4})?|[A-Z]\d[A-Z].*))?$/.exec(code)?.[1];
  const before = region ? code.slice(0, code.lastIndexOf(region)).trim() : "";
  if (region && !(before && /^(?:remote|hybrid|office|hq|on-?site)$/i.test(before)) && (US_STATE_CODE.has(region) || CA_PROVINCE_CODE.has(region)) && region !== "LA") {
    return { text, kind: "region", countries: [CA_PROVINCE_CODE.has(region) ? "Canada" : "United States"], code: region, ...(before ? { city: before } : {}) };
  }
  if (region && before) return { text, kind: "region", countries: [CA_PROVINCE_CODE.has(region) ? "Canada" : "United States"], code: region };
  const city = CITY_LIST.find((c) => c.re.test(t));
  // "New York" and "Washington" are a city and a state: read as the city, so "London, New York" is two places.
  if (city && !US_STATE_NAME.test(t) && !CA_PROVINCE_NAME.test(t)) return { text, kind: "city", countries: TWO_PLACES.has(city.n) ? [city.name, "United States"] : [city.name], city: city.n };
  if (CA_PROVINCE_NAME.test(t) || /\bontario\b/i.test(t)) return { text, kind: "region", countries: ["Canada"], code: /\bontario\b/i.test(t) ? "ONTARIO" : "" };
  if (US_STATE_NAME.test(t)) return { text, kind: "region", countries: ["United States"], code: "" };
  // On its own, Victoria is a city in Canada and a state of Australia.
  if (/^victoria$/i.test(t.trim())) return { text, kind: "city", countries: ["Canada", "Australia"], city: "victoria" };
  if (CA_CITY.test(t)) return { text, kind: "city", countries: ["Canada"], city: t.trim().toLowerCase() };
  if (US_CITY_WORD.test(t) || MORE_US_CITIES.test(t)) return { text, kind: "city", countries: ["United States"], city: t.trim().toLowerCase() };
  return { text, kind: "other", countries: [] };
}

/**
 * A list of nothing but codes. "NY, TX" are states and "ON, QC" provinces. In "US, CA" and "UK, DE" each may be a
 * country, so each counts as one, and as a state too when no other code is plainly a country.
 */
function bareCodes(codes: string[]): string[] {
  const iso = (c: string) => (c === "US" ? "United States" : c === "UK" ? "United Kingdom" : Object.keys(COUNTRIES).find((n) => COUNTRIES[n]!.code === c));
  const state = (c: string) => US_STATE_CODE.has(c);
  const province = (c: string) => CA_PROVINCE_CODE.has(c);
  // A state or a province whose code no country has.
  if (codes.every((c) => state(c) || c === "US") && codes.some((c) => state(c) && !iso(c))) return ["United States"];
  if (codes.every((c) => province(c) || c === "CA") && codes.some((c) => province(c) && !iso(c))) return ["Canada"];
  const plainly = codes.some((c) => iso(c) && !state(c) && !province(c) && c !== "US");
  return [...new Set(codes.flatMap((c) => [...(iso(c) ? [iso(c)!] : []), ...(state(c) && (!plainly || !iso(c)) ? ["United States"] : []), ...(province(c) && (!plainly || !iso(c)) ? ["Canada"] : [])]))];
}

/**
 * Every country one location string may mean. Its pieces are read from the last to the first, since the wider place
 * is written after the narrower one: "Chennai, TN, India" is India, "Vienna, VA" the United States, "London, ON"
 * Canada, "Perth, WA" Australia. What can be read two ways ("Remote, CA", "Savannah, Georgia") gives both.
 */
export function countriesIn(location: string): string[] {
  // "ca, us", and "US CA": codes, whichever way they are written.
  // "IN - Bangalore, India": the country's code stands before a place that is in that country, so it is not Indiana. "IN - Indianapolis" is.
  const led = /^\s*([A-Z]{2})\s[-\u2013\u2014]\s+(.+)$/.exec(location);
  const after = led ? countriesIn(led[2]!) : [];
  if (led && (after.some((c) => COUNTRIES[c]?.code === led[1]) || (US_STATE_CODE.has(led[1]!) && after.join() === "United States"))) return after;
  const codes = location.trim().split(/[\s,]+/);
  const coded = codes.length > 1 && codes.every((c) => /^[a-z]{2}$/i.test(c)) && (location.includes(",") || codes.every((c) => /^(?:US|CA)$/.test(c)));
  const tidy = (coded ? codes.join(", ").toUpperCase() : location)
    // The Durham beside Raleigh is the one in North Carolina.
    .replace(/\braleigh\W{1,3}(?:and )?durham\b|\bdurham\W{1,3}(?:and )?raleigh\b/gi, "Raleigh, NC")
    .replace(/new mexico/gi, "NM").replace(/\bsan jos\u00e9(?=,\s*(?:CA|California)\b)/giu, "San Jose").replace(/\bnew england\b/gi, "USA").replace(/\bbaja california(?: sur)?\b/gi, "Mexico").replace(/\bantigua and barbuda\b/gi, "Antigua")
    .replace(/\b(?:new south wales|queensland|tasmania|(?:south|western) australia|northern territory)\b(?:,? *australia\b)?/gi, "Australia")
    .replace(/(,\s*)victoria(?=\s*$)/i, (all: string, comma: string) => (/\b(?:bc|canada)\b/i.test(location) ? all : `${comma}Australia`))
    .replace(/(,\s*)(?!(?:new )?hampshire|berkshire)(?:\p{L}+ )?(?:\p{L}+shire|tyne and wear|merseyside|greater manchester)(?!\p{L})/giu, "$1UK").replace(/(,\s*)sindh\b/gi, "$1Pakistan")
    .replace(/\bD\.\s?C\.?/g, "DC")
    .replace(/\bU\.\s?S\.\s?A\.?/g, "USA").replace(/\bU\.\s?S\.?(?=\W|$)/g, "US").replace(/\bU\.\s?K\.?(?=\W|$)/g, "UK").replace(/\bU\.\s?A\.\s?E\.?/g, "UAE")
    .replace(/\b(bosnia|trinidad) (?:and|&) \w+/gi, "$1")
    .replace(/\bUS-([A-Z]{2})\b(?!-)/g, (all: string, code: string) => (US_STATE_CODE.has(code) ? "USA" : all))
    // Workday writes the country first: "US-CA-San Francisco", "IND-Bangalore".
    // "PL-Warsaw-Lixa C": what follows the city is a building, unless it is a place itself.
    .replace(/^(\s*[A-Z]{2,3}-(?:[A-Z]{2}-)?\p{Lu}[\p{L} ]+)-([\p{L}\p{N} ]+)$/u, (all: string, place: string, rest: string) => (pieceOf(rest).kind === "other" ? place : all))
    .replace(/(^|[\s(])([A-Z]{2,3})-(?=[A-Z])((?:[A-Z]{2}-)?)([\p{L} ]+)/gu, (_, lead: string, country: string, region: string, city: string) => `${lead}${city}, ${region.replace("-", ", ")}${country}`);
  const found = new Set<string>();
  // Places set apart by anything but a comma are apart; inside one, a comma leads from the narrower to the wider.
  for (const place of tidy.split(/[;|·•\n/&()[\]]|\s[-\u2013\u2014]\s|\s+or\s+|\s+and\s+/i)) {
    const pieces = place.split(",").map((x) => x.trim()).filter(Boolean).map(pieceOf);
    const codes = pieces.map((x) => x.text.toUpperCase() === x.text ? x.text.replace(/^USA$/, "US").replace(/^(?:remote|hybrid)\W+/i, "") : x.text);
    if (codes.length > 1 && codes.every((c) => /^[A-Z]{2}$/.test(c))) {
      bareCodes(codes).forEach((c) => found.add(c));
      continue;
    }
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i]!;
      const next = pieces[i + 1];
      const prior = pieces[i - 1];
      const add = (list: string[]) => list.forEach((c) => found.add(c));
      const bare = /^[A-Z]{2}$/.test(p.text);
      if (p.kind === "country") {
        // "Lebanon, NH" and "Panama City, FL" are towns; "Heidelberg, BW" is in Germany, not Botswana.
        if (next?.kind === "region" && next.countries[0] === "United States" && next.code && !p.countries.some((c) => c === "United States" || c === "Canada" || COUNTRIES[c]?.code === next.code)) continue;
        const own = bare ? pieces.slice(0, i).find((x) => x.kind === "city" && partOf(x.countries[0]!, p.text) && !x.countries.includes("United States") && !x.countries.includes("Canada")) : undefined;
        if (own && !p.countries.includes(own.countries[0]!)) continue;
        add(p.countries);
      }
      else if (p.kind === "region") {
        const lead = prior ?? (p.city ? pieceOf(p.city) : undefined);
        // "Pune, MH, IN": the city may stand two pieces before the code of its country.
        const priorCountry = lead?.kind === "city" ? lead.countries[0]! : (pieces.slice(0, i).find((x) => x.kind === "city" && COUNTRIES[x.countries[0]!]?.code === p.code)?.countries[0] ?? null);
        const northern = !next || next.countries.some((c) => c === "United States" || c === "Canada");
        // "TN, India": the code is a part of the country right after it.
        if (next?.kind === "country" && !northern) continue;
        if (next?.kind === "country" && p.code !== "ONTARIO") {
          add(p.code === "CA" || p.code === "GEORGIA" || p.code === "DE" || p.code === "IN" ? next.countries : [...p.countries, ...next.countries]);
          continue;
        }
        if (p.code === "ONTARIO") {
          add(next?.code === "CA" ? ["United States", "Canada"] : next?.kind === "region" || next?.kind === "country" ? next.countries : ["Canada"]);
          continue;
        }
        if (prior?.code === "ONTARIO") continue;
        // "Zilina, SK" and "Groningen, NL" beside "St. John's, NL": a province's code that a country shares.
        const shared = p.code ? { NL: "Netherlands", PE: "Peru", SK: "Slovakia" }[p.code] : undefined;
        if (shared && !(lead?.countries.includes("Canada"))) {
          const known = lead?.kind === "city" && !lead.countries.includes("United States") ? lead.countries[0]! : null;
          add(known ? [partOf(known, p.code!) ? known : shared] : ["Canada", shared]);
          continue;
        }
        // A city this knows, with the code of its country or of a part of it. Where America has a town of that name, both.
        if (priorCountry && !["United States", "Canada"].includes(priorCountry) && p.code?.length === 2 && !(p.code === "CA" && /^london$/i.test(lead?.text ?? ""))) {
          const twin = NAMESAKES.has(lead?.city ?? "") || TWO_PLACES.has(lead?.city ?? "");
          if (!twin && partOf(priorCountry, p.code)) { add([priorCountry]); continue; }
          if (COUNTRIES[priorCountry]?.code !== p.code && partOf(priorCountry, p.code) && priorCountry !== "Australia") { add([priorCountry, ...p.countries]); continue; }
          if (!partOf(priorCountry, p.code)) { add(p.code === "CA" && !CALIFORNIA.test(lead?.text ?? "") ? ["United States", "Canada"] : p.countries); continue; }
        }
        // No town of that spelling: "Florianópolis, SC".
        if (p.countries[0] === "United States" && lead?.kind === "other" && /[^\x00-\x7f]/.test(lead.text.replace(/[ñé\u2018\u2019]/gi, ""))) continue;
        // The code of the city's own country ("Berlin, DE"), or of a state of India or Australia ("Chennai, TN").
        if (priorCountry && !["United States", "Canada"].includes(priorCountry) && (COUNTRIES[priorCountry]?.code === p.code || priorCountry === "India" || priorCountry === p.countries[1] || (priorCountry === "Australia" && (p.code === "WA" || p.code === "NT")))) {
          add([priorCountry]);
          continue;
        }
        if (p.code === "GEORGIA") {
          add(lead && (US_CITY.test(lead.text) || lead.countries.includes("United States")) ? ["United States"] : p.countries);
          continue;
        }
        const other = p.code ? TWO_CODES[p.code] : undefined;
        if (other) {
          const where = lead?.text ?? "";
          const nowhere = !where || /^(?:remote|hybrid|on-?site|office|hq)\b/i.test(where);
          if (p.code === "CA" && (/^london$/i.test(where) || priorCountry === "Canada")) add(["Canada"]);
          else if (nowhere || (p.code === "DE" && !DELAWARE.test(where)) || (p.code === "IN" && !INDIANA.test(where))) add(["United States", other]);
          // After the code of a province or a state, it is the country or another state.
          else if (p.code === "CA" && lead?.kind === "region") add(lead.countries);
          else if (p.code === "CA" && !CALIFORNIA.test(where.trim())) add(["United States", "Canada"]);
          else add(["United States"]);
          continue;
        }
        add(p.countries);
      } else if (p.kind === "city") {
        const own = p.countries;
        const na = own.length === 1 && (own[0] === "United States" || own[0] === "Canada");
        // A state or province right after it says which one is meant, and was counted there. "London, NY" may be a list of offices.
        if (next?.kind === "region" && !(next.code === "NY" && !na) && !(na && own[0] === "United States" && next.countries[0] === "Canada" && PLAINLY_NA.test(p.text))) continue;
        if (next?.kind === "country") {
          if (own.some((c) => next.countries.includes(c))) continue;
          if (na ? !PLAINLY_NA.test(p.text) : NAMESAKES.has(p.city ?? "") && next.countries.some((c) => c === "United States" || c === "Canada")) continue;
        }
        // "Boston, Lincolnshire", "Victoria, Seychelles": the wider place is one this does not know.
        if (next?.kind === "other" && !/^[A-Z]{1,4}$/.test(next.text) && !OFFICE_WORDS.test(next.text) && !PLAINLY_NA.test(p.text)) continue;
        add(own);
      }
    }
  }
  return [...found];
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

/** The country a posting's words give a city its location names alone: "London", and further down "based in London, Ontario". */
export function countriesOfCity(locations: string[], description: string | undefined): string[] {
  const found = new Set<string>();
  if (!description) return [];
  const text = description.replace(/\s+/g, " ");
  for (const part of locations.flatMap((l) => l.split(/[;|\u00b7\u2022\n/()[\]]|\s[-\u2013\u2014]\s|\s+or\s+|\s+and\s+/i))) {
    const pieces = part.split(",").map((x) => x.trim()).filter(Boolean);
    const city = pieces[0]?.replace(/^(?:remote|hybrid|on-?site|greater|central|downtown)\s+|\s+(?:remote|hybrid|office|hq|area|metro)$/gi, "") ?? "";
    if (!/^\p{Lu}\p{Ll}/u.test(city) || pieceOf(city).kind === "country" || pieceOf(city).kind === "region" || pieces.slice(1).some((x) => ["country", "region"].includes(pieceOf(x).kind))) continue;
    // "Vancouver, WA", "Paris, Texas", "Durham (UK)", "Dublin Ohio".
    for (const m of text.matchAll(new RegExp(`(?<!\\p{L})${escapeRe(city)}(,? \\(?|,|\\()((?:\\p{Lu}[\\p{L}.]*)(?: \\p{Lu}[\\p{L}.]*){0,2})`, "gu"))) {
      const words = m[2]!.split(" ");
      for (let n = words.length; n > 0; n--) {
        const wider = words.slice(0, n).join(" ").replace(/\./g, "");
        // Offices in a row: "London, New York", "Berlin, Singapore".
        if (/^(?:new york|ny|singapore|hong kong|luxembourg)$/i.test(wider) || (!/[,(]/.test(m[1]!) && /^[A-Z.]{2,4}$/.test(wider))) break;
        if (wider === "Washington") {
          found.add("United States");
          break;
        }
        const p = pieceOf(wider);
        if (p.kind !== "region" && p.kind !== "country") continue;
        countriesIn(`${city}, ${wider}`).forEach((c) => found.add(c));
        break;
      }
      // "Halifax, West Yorkshire, UK": the county is not a place this knows, and the country comes after it.
      const beyond = /^,? (\p{Lu}[\p{L}.]*)/u.exec(text.slice(m.index + m[0].length))?.[1]?.replace(/\./g, "");
      if (beyond && pieceOf(m[2]!).kind === "other" && pieceOf(beyond).kind === "country") pieceOf(beyond).countries.forEach((c) => found.add(c));
    }
  }
  return [...found];
}

/** True for a location that names a place this cannot put in a country ("Groningen Zuid"), as opposed to "HQ" or "Remote". */
export const unreadPlace = (location: string): boolean => {
  const words = location.trim();
  return /^\p{Lu}\p{Ll}/u.test(words) && !OFFICE_WORDS.test(words) && !/\b(?:remote|hybrid|office|hq|headquarters|anywhere|worldwide|global|flexible|site|onsite|location|virtual|home|region\w*|multiple|various|per job|see (?:job|posting|description)|tbd|to be (?:determined|confirmed))\b/i.test(words) && !countriesIn(words).length && !regionsNamed(words).length;
};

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
  const { countries: read, remoteAnywhere } = postingCountries(job.locations);
  // "Jasper, IN" reads as Indiana or India. Beside "Evansville, IN" and "Owensboro, KY" it is Indiana.
  const alone = job.locations.map((l) => postingCountries([l]).countries).filter((c) => c.length === 1).map((c) => c[0]);
  const indiana = alone.includes("United States") && !alone.includes("India") && read.includes("India") && !job.locations.some((l) => /\bindia\b/i.test(l));
  const countries = indiana ? read.filter((c) => c !== "India") : read;
  if (remoteAnywhere || !countries.length || countries.some((c) => mine.has(c))) return null;
  if (job.sponsorship === "offers") return null;
  const northAmerican = (c: string) => c === "United States" || c === "Canada";
  if (countries.every(northAmerican) && [...mine].some(northAmerican)) return null;
  const where = countries.length === 1 ? countries[0] : `${countries.slice(0, -1).join(", ")} or ${countries[countries.length - 1]}`;
  return `needs the right to work in ${where}`;
}

/** Short names, read only where they cannot be the word: "the US", "U.S.", "UK", never "need us to sponsor you". */
const ABBREVIATED: [RegExp, string][] = [
  [/\bU\.?K\b|\buk\b/, "United Kingdom"],
  [/\bU\.?S\.?A?\b|\busa\b|\bthe u\.?s\b|\b(?:work|employed|employment|live|based|located) in us\b|\b(?:a|an|have|hold|valid|your|any|current|existing) us (?:citizen|citizenship|national|work|visa|person|passport|permanent|green|employment)\b/, "United States"],
  [/\bU\.?A\.?E\b|\buae\b/, "United Arab Emirates"],
  [/\bKSA\b/, "Saudi Arabia"],
];
/** What an adjective has to stand before to name a country: "German work permit", not "German speaker". */
const PAPERS = "(?:citizen(?:s|ship)?|nationals?|nationality|passport|residen(?:t|ts|ce|cy)|permanent|work(?:ing)?|visas?|permits?|immigration|employment|authori[sz]ation|green card)";
const ADJECTIVE_LIST = Object.entries(ADJECTIVES).map(([a, name]) => ({ name, re: new RegExp(`\\b${a}(?: or \\w+)? ${PAPERS}\\b`, "i") }));

const NOT_THE_COUNTRY = /(?<=\b(?:need|require|want|ask|expect|allow|NEED|REQUIRE|WANT|ASK|EXPECT|ALLOW) )US(?= (?:to|TO)\b)/g;

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}]+/gu, " ").trim();
const PLAIN_NAMES = Object.entries(COUNTRIES).flatMap(([name, c]) => c.names.map((n) => ({ name, n: plain(n) }))).filter(({ n }) => n.length > 3 && n !== "georgia" && n !== "indian").sort((a, b) => b.n.length - a.n.length);

/** The countries a sentence names outright: "the right to work in the UK" is the United Kingdom. "Will you need us to sponsor you?" names none. */
export function countriesNamed(input: string): string[] {
  // "Will you need US to sponsor you" is the word; New South Wales is not Wales.
  const text = input.replace(NOT_THE_COUNTRY, " ").replace(/\b(?:new south wales|queensland)\b/gi, "Australia").replace(/\bnew england\b/gi, "USA");
  // Written all in capitals, "US" may be the word: it counts only where a country would stand.
  const shouted = /[A-Z]/.test(text) && !/[a-z]/.test(text);
  const t = (shouted ? text.replace(/(?<!\b(?:THE|IN|A|AN|VALID|WITHIN)\s)\bUS\b(?!\s(?:CITIZEN|WORK|VISA|PERSON|EMPLOYMENT))/g, " ") : text).replace(/\bbank of america\b|\b(?:latin|south|central|north) america\b|\bnew mexico\b|\bnew england\b/gi, " ");
  const found = new Set(ABBREVIATED.filter(([re]) => re.test(t)).map(([, name]) => name));
  for (const { name, re } of ADJECTIVE_LIST) if (re.test(t)) found.add(name);
  let words = ` ${plain(t)} `;
  for (const { name, n } of PLAIN_NAMES) {
    if (!words.includes(` ${n} `)) continue;
    found.add(name);
    words = words.replaceAll(` ${n} `, "  ");
  }
  return [...found];
}

/** Regions a question or a posting may name in place of a country. */
export const EU = "Austria,Belgium,Bulgaria,Croatia,Cyprus,Czechia,Denmark,Estonia,Finland,France,Germany,Greece,Hungary,Ireland,Italy,Latvia,Lithuania,Luxembourg,Malta,Netherlands,Poland,Portugal,Romania,Slovakia,Slovenia,Spain,Sweden".split(",");
export const EEA = [...EU, "Iceland", "Liechtenstein", "Norway"];
const EUROPE = [...EEA, "Switzerland", "United Kingdom", "Serbia", "Ukraine", "Türkiye", "Albania", "Bosnia and Herzegovina", "North Macedonia", "Montenegro", "Moldova", "Kosovo"];
const GULF = ["United Arab Emirates", "Saudi Arabia", "Qatar", "Kuwait", "Bahrain", "Oman"];
const ASIA = ["India", "Singapore", "Japan", "South Korea", "China", "Hong Kong", "Taiwan", "Malaysia", "Indonesia", "Philippines", "Vietnam", "Thailand", "Pakistan", "Bangladesh", "Sri Lanka", "Nepal", "Cambodia", "Myanmar", "Laos", "Mongolia", "Bhutan", "Brunei", "Macau", "Maldives"];
const LATIN = ["Mexico", "Brazil", "Argentina", "Colombia", "Chile", "Peru", "Ecuador", "Uruguay", "Paraguay", "Bolivia", "Venezuela", "Costa Rica", "Panama", "Guatemala", "El Salvador", "Honduras", "Nicaragua", "Cuba", "Dominican Republic"];
const AFRICA = ["Egypt", "Nigeria", "Kenya", "Ghana", "South Africa", "Tunisia", "Morocco", "Rwanda", "Algeria", "Libya", "Sudan", "Ethiopia", "Uganda", "Tanzania", "Zambia", "Zimbabwe", "Botswana", "Namibia", "Mozambique", "Angola", "Cameroon", "Senegal", "Ivory Coast", "Mauritius"];
const REGIONS: [RegExp, string[]][] = [
  [/\bEU\b(?!\s*\/\s*EEA)|\bE\.U\.|\beuropean union\b/i, EU],
  [/\bEEA\b|\beuropean economic area\b/i, EEA],
  [/\bschengen\b/i, [...EEA, "Switzerland"]],
  [/\beurope\b/i, EUROPE],
  [/\bEMEA\b/, [...EUROPE, ...GULF, ...AFRICA, "Israel", "Jordan", "Lebanon"]],
  [/\bMENA\b|\bmiddle east\b/i, [...GULF, "Egypt", "Israel", "Jordan", "Lebanon", "Iraq", "Tunisia", "Morocco", "Algeria"]],
  [/\bGCC\b/, GULF],
  [/\bAPAC\b|\basia[- ]pacific\b/i, [...ASIA, "Australia", "New Zealand"]],
  [/\basia\b(?![- ]pacific)/i, ASIA],
  [/\bLATAM\b|\b(?:latin|south|central) america\b/i, LATIN],
  [/\bnorth america\b/i, ["United States", "Canada", "Mexico"]],
  [/\bafrica\b(?<!south africa)/i, AFRICA],
  [/\bnordics?\b/i, ["Sweden", "Denmark", "Norway", "Finland", "Iceland"]],
];
/** The countries of each region a text names ("the EU", "EMEA"), one list per region. */
export const regionsNamed = (text: string): string[][] => REGIONS.filter(([re]) => re.test(text)).map(([, list]) => list);

const PLACE_WORDS = [
  ...Object.values(COUNTRIES).flatMap((c) => c.names.filter((n) => n.length > 3 && n !== "indian")),
  "alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming",
  "alberta|british columbia|manitoba|new brunswick|newfoundland|nova scotia|ontario|prince edward island|saskatchewan|quebec|québec|new south wales|queensland|european union|european economic area|schengen(?: area)?|europe|middle east|north america|latin america",
].flatMap((x) => x.split("|")).sort((a, b) => b.length - a.length);
const PLACE_NAME = new RegExp(`(?<!\\p{L})(?:${PLACE_WORDS.map((n) => (n.includes("(") ? n : escapeRe(n))).join("|")})(?!\\p{L})`, "giu");
const PLACE_SHORT = /(?<!\p{L})(?:U\.?S\.?A?|U\.?K|E\.?U|EEA|U\.?A\.?E|KSA|GCC|EMEA|APAC|LATAM|MENA|uk|usa|uae)(?!\p{L})\.?/gu;
const PLACE_ADJECTIVE = new RegExp(`\\b(?:${Object.keys(ADJECTIVES).join("|")})\\b(?=(?: (?:or|and) \\w+)? ${PAPERS}\\b)`, "gi");
/** The text with every country, state, region and known city in it written PLACE, so the words left are what it says. */
export function withoutPlaces(text: string): string {
  const cities = (t: string) => t.replace(/(?<=\b(?:in|within|from|at) (?:the )?)((?:\p{Lu}[\p{L}.'-]+)(?:[ ,]+\p{Lu}[\p{L}.'-]+)*)/gu, (all) => (/PLACE/.test(all) || !countriesIn(all).length ? all : "PLACE"));
  return cities(text.replace(NOT_THE_COUNTRY, "us").replace(PLACE_NAME, "PLACE").replace(PLACE_ADJECTIVE, "PLACE").replace(PLACE_SHORT, "PLACE").replace(/(?<=\b(?:a|an|have|hold|valid|your|any|current|existing|in|the) )us(?= (?:citizen|national|work|visa|person|passport|permanent|green|employment)|\W*$)/g, "PLACE")).replace(/\bPLACE(?:'s)?(?:[ ,/]+PLACE)+\b/g, "PLACE");
}

/** What only an employer in the United States writes: its retirement plan, its work visa, its hiring check, its tax form. */
const US_ONLY = /\b401\s?\(?k\)?|\bH-?1B\b|\bE-Verify\b|\bW-?2 (?:employee|position|role)\b|\bForm I-9\b/i;
/** Where a posting says the person has to be or be allowed to work, as opposed to a country it only mentions. */
const PLACED = /\b(?:authori[sz]ed to work|(?:right|eligible|eligibility|authori[sz]ation) to work|must (?:be )?(?:live|reside|located|based|living|residing)|(?:be|are|is) (?:based|located)|remote(?:ly)?(?: \w+)?|open (?:only )?to candidates)\b[^.;\n]{0,25}?\b(?:in|within|from|across)\b([^.;\n]{0,60})/gi;

const WORLDWIDE = /\bworld-?\s?wide\b|\b(?:across|around|all over|anywhere in|throughout) the (?:globe|world)\b|\bglobal(?:ly)?(?:[- ]\w+)? (?:remote|distributed|team|workforce|hiring)\b|\b(?:remote|distributed|hire|hiring|work) (?:\w+ )?globally\b|\b(?:from|work) anywhere\b|\bany (?:country|time ?zone|location)\b|\b\d+\+? countries\b/i;

/** The countries a posting says the job is done in or from: "remote within Canada", "must be based in Germany". */
export const countriesPlaced = (description: string | undefined): string[] => [...new Set([...(description ?? "").matchAll(PLACED)].flatMap((m) => countriesNamed(m[1]!)))];

/** Every country a posting's own words place the job in. A country it merely mentions is not where the job is. */
export function countriesOfPosting(description: string | undefined): string[] {
  const found = new Set(countriesPlaced(description));
  // A 401(k) for the staff in America says nothing of where the job is when the posting hires around the world.
  const text = description ?? "";
  const benefits = US_ONLY.test(text) && !WORLDWIDE.test(text);
  if (benefits) found.add("United States");
  // A 401(k), or where the head office is, places the job only when the posting names no other country.
  if (benefits || (found.size && /\b(?:HQ|headquarter\w*|head office)\b/i.test(text))) {
    countriesNamed(text).forEach((c) => found.add(c));
    if (CA_PROVINCE_NAME.test(text) || /\bOntario\b/.test(text) || CA_CITY.test(text)) found.add("Canada");
  }
  return [...found];
}

/** The one country a posting's own words place the job in, for a location that says only "Remote". Null when they place it in none or in several. */
export function countryOfPosting(description: string | undefined): string | null {
  const found = countriesOfPosting(description);
  return found.length === 1 ? found[0]! : null;
}

/** Where a posting says outright that the person must be, or be allowed to work. Empty when it names no place there. */
const MUST_BE = /\b(?:authori[sz]ed to work|(?:right|eligible|eligibility|authori[sz]ation) to work|must (?:be )?(?:live|reside|located|based|living|residing)|(?:be|are|is) (?:based|located))\b[^.;\n]{0,25}?\b(?:in|within|from|out of|at)\b([^.;\n]{0,60})/gi;
export const countriesRequired = (description: string | undefined): string[] => [...new Set([...(description ?? "").matchAll(MUST_BE)].flatMap((m) => countriesNamed(m[1]!)))];

const FREE_MOVEMENT = new Set([...EEA, "Switzerland"]);

/**
 * Whether a citizenship lets the person work somewhere with no sponsor: at home, anywhere in the European Economic
 * Area for its citizens, and in each other's country for the Irish and the British.
 */
export function mayWorkByCitizenship(country: string, citizenships: string[]): boolean {
  const mine = citizenships.map(normalizeCountry);
  if (mine.includes(country)) return true;
  const area = (c: string) => EEA.includes(c) && c !== "Liechtenstein";
  if (area(country) && mine.some(area)) return true;
  return (country === "Ireland" && mine.includes("United Kingdom")) || (country === "United Kingdom" && mine.includes("Ireland"));
}

/** Neighbours whose citizens may often work in each other's country, on terms a profile does not state. */
const NEIGHBOURS = [["Australia", "New Zealand"], ["India", "Nepal", "Bhutan"], GULF, ["Ireland", "United Kingdom"]];

/**
 * True when "not on their list" does not settle it. A citizen of one European country may usually work in the others,
 * the Irish and the British in each other's, and an entry such as "European Union" is not a country the list can check.
 */
export function mayWorkUnlisted(country: string, listed: string[]): boolean {
  const mine = listed.map(normalizeCountry);
  if (!COUNTRIES[country] || mine.some((c) => !COUNTRIES[c])) return true;
  if (FREE_MOVEMENT.has(country) && mine.some((c) => FREE_MOVEMENT.has(c))) return true;
  return NEIGHBOURS.some((group) => group.includes(country) && mine.some((c) => group.includes(c)));
}
