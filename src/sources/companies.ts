/**
 * Company boards worth polling directly. Seeded from every Greenhouse,
 * Lever and Ashby URL the list sources mention (those companies are hiring
 * early-career now), plus a hand-kept list of boards that post Canadian and
 * remote early-career software roles. Polling the board catches postings the
 * lists have not picked up yet, which is where the freshest ones are.
 */
import { greenhouseSlug } from "./ats/greenhouse.js";
import { leverSlug } from "./ats/lever.js";
import { ashbySlug } from "./ats/ashby.js";
import type { Job } from "../jobs/normalize.js";

export type Board = { ats: "greenhouse" | "lever" | "ashby"; slug: string; company: string };

/** Boards polled on every discover run regardless of what the lists mention. */
export const SEED_BOARDS: Board[] = [
  { ats: "greenhouse", slug: "stripe", company: "Stripe" },
  { ats: "greenhouse", slug: "doordashcanada", company: "DoorDash" },
  { ats: "greenhouse", slug: "doordashusa", company: "DoorDash" },
  { ats: "greenhouse", slug: "databricks", company: "Databricks" },
  { ats: "greenhouse", slug: "figma", company: "Figma" },
  { ats: "greenhouse", slug: "notion", company: "Notion" },
  { ats: "greenhouse", slug: "cloudflare", company: "Cloudflare" },
  { ats: "greenhouse", slug: "coinbase", company: "Coinbase" },
  { ats: "greenhouse", slug: "lyft", company: "Lyft" },
  { ats: "greenhouse", slug: "roblox", company: "Roblox" },
  { ats: "greenhouse", slug: "samsara", company: "Samsara" },
  { ats: "greenhouse", slug: "anthropic", company: "Anthropic" },
  { ats: "greenhouse", slug: "hudsonrivertrading", company: "Hudson River Trading" },
  { ats: "greenhouse", slug: "affirm", company: "Affirm" },
  { ats: "greenhouse", slug: "faire", company: "Faire" },
  { ats: "greenhouse", slug: "duolingo", company: "Duolingo" },
  { ats: "greenhouse", slug: "shopify", company: "Shopify" },
  { ats: "greenhouse", slug: "hopper", company: "Hopper" },
  { ats: "greenhouse", slug: "clio", company: "Clio" },
  { ats: "greenhouse", slug: "benchsci", company: "BenchSci" },
  { ats: "greenhouse", slug: "ada", company: "Ada" },
  { ats: "greenhouse", slug: "pinterest", company: "Pinterest" },
  { ats: "greenhouse", slug: "reddit", company: "Reddit" },
  { ats: "greenhouse", slug: "dropbox", company: "Dropbox" },
  { ats: "greenhouse", slug: "asana", company: "Asana" },
  { ats: "greenhouse", slug: "twilio", company: "Twilio" },
  { ats: "greenhouse", slug: "datadog", company: "Datadog" },
  { ats: "greenhouse", slug: "mongodb", company: "MongoDB" },
  { ats: "greenhouse", slug: "elastic", company: "Elastic" },
  { ats: "greenhouse", slug: "gitlab", company: "GitLab" },
  { ats: "greenhouse", slug: "hashicorp", company: "HashiCorp" },
  { ats: "greenhouse", slug: "1password", company: "1Password" },
  { ats: "greenhouse", slug: "wealthsimple", company: "Wealthsimple" },
  { ats: "greenhouse", slug: "neo", company: "Neo Financial" },
  { ats: "greenhouse", slug: "instacart", company: "Instacart" },
  { ats: "greenhouse", slug: "airbnb", company: "Airbnb" },
  { ats: "lever", slug: "plaid", company: "Plaid" },
  { ats: "lever", slug: "mistral", company: "Mistral AI" },
  { ats: "lever", slug: "palantir", company: "Palantir" },
  { ats: "lever", slug: "kraken", company: "Kraken" },
  { ats: "lever", slug: "zoox", company: "Zoox" },
  { ats: "lever", slug: "ledn", company: "Ledn" },
  { ats: "ashby", slug: "cohere", company: "Cohere" },
  { ats: "ashby", slug: "wealthsimple", company: "Wealthsimple" },
  { ats: "ashby", slug: "1password", company: "1Password" },
  { ats: "ashby", slug: "zip", company: "Zip" },
  { ats: "ashby", slug: "elevenlabs", company: "ElevenLabs" },
  { ats: "ashby", slug: "replit", company: "Replit" },
  { ats: "ashby", slug: "ramp", company: "Ramp" },
  { ats: "ashby", slug: "linear", company: "Linear" },
  { ats: "ashby", slug: "vercel", company: "Vercel" },
  { ats: "ashby", slug: "supabase", company: "Supabase" },
  { ats: "ashby", slug: "openai", company: "OpenAI" },
  { ats: "ashby", slug: "perplexity", company: "Perplexity" },
  { ats: "ashby", slug: "cursor", company: "Cursor" },
  { ats: "ashby", slug: "deel", company: "Deel" },
  { ats: "ashby", slug: "mercury", company: "Mercury" },
  { ats: "ashby", slug: "float", company: "Float" },
  { ats: "ashby", slug: "shakudo", company: "Shakudo" },
  { ats: "ashby", slug: "superhuman", company: "Superhuman" },
  { ats: "ashby", slug: "Superhuman%20Platform%20Inc", company: "Superhuman" },
  // Companies with offices in Vancouver, or elsewhere in Western Canada, whose postings the lists often miss.
  { ats: "greenhouse", slug: "hootsuite", company: "Hootsuite" },
  { ats: "greenhouse", slug: "later", company: "Later" },
  { ats: "greenhouse", slug: "abcellera", company: "AbCellera" },
  { ats: "greenhouse", slug: "aspectbiosystems", company: "Aspect Biosystems" },
  { ats: "greenhouse", slug: "layerzerolabs", company: "LayerZero Labs" },
  { ats: "greenhouse", slug: "brex", company: "Brex" },
  { ats: "greenhouse", slug: "7shifts", company: "7shifts" },
  { ats: "lever", slug: "kabam", company: "Kabam" },
  { ats: "lever", slug: "apryse", company: "Apryse" },
  { ats: "lever", slug: "blackbirdinteractive", company: "Blackbird Interactive" },
  { ats: "ashby", slug: "klue", company: "Klue" },
  { ats: "ashby", slug: "trulioo", company: "Trulioo" },
  { ats: "ashby", slug: "spare", company: "Spare" },
  { ats: "ashby", slug: "neofinancial", company: "Neo Financial" },
  { ats: "ashby", slug: "jobber", company: "Jobber" },
  { ats: "ashby", slug: "lightspeedhq", company: "Lightspeed" },
];

/** Every board the given jobs point at, merged with the seed list, deduped by ats+slug. */
/**
 * Boards that post early-career software roles outside North America, for candidates who live and may work there.
 * Each answered its public API with current engineering postings in India, the UK and Europe, the Gulf, Pakistan,
 * Africa, Southeast Asia, or remote from anywhere, when it was added. Postings a candidate cannot take are dropped
 * by the work-rights check, so these cost a North American candidate one fetch each and nothing else.
 */
export const GLOBAL_SEED_BOARDS: Board[] = [
  // India
  { ats: "greenhouse", slug: "adyen", company: "Adyen" },
  { ats: "greenhouse", slug: "agoda", company: "Agoda" },
  { ats: "ashby", slug: "aiprise", company: "Aiprise" },
  { ats: "greenhouse", slug: "anaplan", company: "Anaplan" },
  { ats: "ashby", slug: "anyscale", company: "Anyscale" },
  { ats: "ashby", slug: "atlan", company: "Atlan" },
  { ats: "ashby", slug: "bureau", company: "Bureau" },
  { ats: "greenhouse", slug: "celonis", company: "Celonis" },
  { ats: "ashby", slug: "clickhouse", company: "ClickHouse" },
  { ats: "greenhouse", slug: "cloudsek", company: "CloudSEK" },
  { ats: "greenhouse", slug: "commvault", company: "Commvault" },
  { ats: "greenhouse", slug: "conga", company: "Conga" },
  { ats: "greenhouse", slug: "coupang", company: "Coupang" },
  { ats: "greenhouse", slug: "deliveroo", company: "Deliveroo" },
  { ats: "greenhouse", slug: "druva", company: "Druva" },
  { ats: "ashby", slug: "encord", company: "Encord" },
  { ats: "greenhouse", slug: "enterpret", company: "Enterpret" },
  { ats: "lever", slug: "fampay", company: "Fampay" },
  { ats: "greenhouse", slug: "fivetran", company: "Fivetran" },
  { ats: "ashby", slug: "gainsight", company: "Gainsight" },
  { ats: "greenhouse", slug: "glance", company: "Glance" },
  { ats: "greenhouse", slug: "gleanwork", company: "Glean" },
  { ats: "greenhouse", slug: "gomotive", company: "Gomotive" },
  { ats: "greenhouse", slug: "graphcore", company: "Graphcore" },
  { ats: "greenhouse", slug: "hackerrank", company: "HackerRank" },
  { ats: "greenhouse", slug: "harnessinc", company: "Harness" },
  { ats: "lever", slug: "hevodata", company: "Hevo Data" },
  { ats: "greenhouse", slug: "highradius", company: "HighRadius" },
  { ats: "greenhouse", slug: "imc", company: "IMC Trading" },
  { ats: "greenhouse", slug: "inmobi", company: "InMobi" },
  { ats: "greenhouse", slug: "jumptrading", company: "Jump Trading" },
  { ats: "greenhouse", slug: "karya", company: "Karya" },
  { ats: "lever", slug: "meesho", company: "Meesho" },
  { ats: "lever", slug: "mindtickle", company: "Mindtickle" },
  { ats: "greenhouse", slug: "netskope", company: "Netskope" },
  { ats: "greenhouse", slug: "newrelic", company: "New Relic" },
  { ats: "greenhouse", slug: "okta", company: "Okta" },
  { ats: "lever", slug: "paytm", company: "Paytm" },
  { ats: "greenhouse", slug: "pubmatic", company: "PubMatic" },
  { ats: "greenhouse", slug: "purestorage", company: "Pure Storage" },
  { ats: "greenhouse", slug: "rubrik", company: "Rubrik" },
  { ats: "ashby", slug: "sarvam", company: "Sarvam" },
  { ats: "greenhouse", slug: "sigmoid", company: "Sigmoid" },
  { ats: "greenhouse", slug: "smartsheet", company: "Smartsheet" },
  { ats: "greenhouse", slug: "squarepointcapital", company: "Squarepoint Capital" },
  { ats: "greenhouse", slug: "sumologic", company: "Sumo Logic" },
  { ats: "greenhouse", slug: "tamara", company: "Tamara" },
  { ats: "ashby", slug: "tekion", company: "Tekion" },
  { ats: "ashby", slug: "temporal", company: "Temporal" },
  { ats: "greenhouse", slug: "tide", company: "Tide" },
  { ats: "greenhouse", slug: "toast", company: "Toast" },
  { ats: "greenhouse", slug: "towerresearchcapital", company: "Tower Research Capital" },
  { ats: "greenhouse", slug: "turing", company: "Turing" },
  { ats: "greenhouse", slug: "yugabyte", company: "Yugabyte" },
  { ats: "lever", slug: "zeta", company: "Zeta" },
  { ats: "greenhouse", slug: "zetaglobal", company: "Zetaglobal" },
  { ats: "greenhouse", slug: "zuora", company: "Zuora" },
  // UK and Europe
  { ats: "ashby", slug: "airwallex", company: "Airwallex" },
  { ats: "ashby", slug: "alan", company: "Alan" },
  { ats: "ashby", slug: "ashby", company: "Ashby" },
  { ats: "ashby", slug: "backmarket", company: "Back Market" },
  { ats: "greenhouse", slug: "bitpanda", company: "Bitpanda" },
  { ats: "greenhouse", slug: "bybit", company: "Bybit" },
  { ats: "greenhouse", slug: "canonical", company: "Canonical" },
  { ats: "ashby", slug: "consensys", company: "Consensys" },
  { ats: "greenhouse", slug: "dataiku", company: "Dataiku" },
  { ats: "ashby", slug: "doctolib", company: "Doctolib" },
  { ats: "ashby", slug: "faculty", company: "Faculty" },
  { ats: "greenhouse", slug: "flowtraders", company: "Flow Traders" },
  { ats: "ashby", slug: "getyourguide", company: "GetYourGuide" },
  { ats: "greenhouse", slug: "gocardless", company: "GoCardless" },
  { ats: "greenhouse", slug: "grafanalabs", company: "Grafana Labs" },
  { ats: "greenhouse", slug: "hellofresh", company: "HelloFresh" },
  { ats: "greenhouse", slug: "helsing", company: "Helsing" },
  { ats: "greenhouse", slug: "intercom", company: "Intercom" },
  { ats: "ashby", slug: "ledger", company: "Ledger" },
  { ats: "greenhouse", slug: "mw-tech-grad", company: "Marshall Wace (grad)" },
  { ats: "ashby", slug: "mollie", company: "Mollie" },
  { ats: "greenhouse", slug: "monzo", company: "Monzo" },
  { ats: "greenhouse", slug: "mozilla", company: "Mozilla" },
  { ats: "ashby", slug: "n8n", company: "N8N" },
  { ats: "ashby", slug: "preply", company: "Preply" },
  { ats: "ashby", slug: "qonto", company: "Qonto" },
  { ats: "ashby", slug: "sentry", company: "Sentry" },
  { ats: "lever", slug: "spotify", company: "Spotify" },
  { ats: "greenhouse", slug: "sumup", company: "SumUp" },
  { ats: "greenhouse", slug: "tines", company: "Tines" },
  { ats: "ashby", slug: "trainline", company: "Trainline" },
  { ats: "ashby", slug: "wayflyer", company: "Wayflyer" },
  { ats: "ashby", slug: "wayve", company: "Wayve" },
  { ats: "greenhouse", slug: "wolt", company: "Wolt" },
  { ats: "greenhouse", slug: "workato", company: "Workato" },
  // Elsewhere: the Gulf, Pakistan, Africa, Southeast Asia, remote
  { ats: "greenhouse", slug: "binance", company: "Binance" },
  { ats: "greenhouse", slug: "careem", company: "Careem" },
  { ats: "greenhouse", slug: "cobblestoneenergy4", company: "Cobblestone Energy" },
  { ats: "lever", slug: "educative", company: "Educative" },
  { ats: "greenhouse", slug: "okx", company: "OKX" },
  { ats: "ashby", slug: "thoughtworks", company: "Thoughtworks" },
  { ats: "ashby", slug: "ziina", company: "Ziina" },
];

export function boardsFromJobs(jobs: Job[], seeds: Board[] = [...SEED_BOARDS, ...GLOBAL_SEED_BOARDS]): Board[] {
  const map = new Map<string, Board>();
  for (const b of seeds) map.set(`${b.ats}:${b.slug.toLowerCase()}`, b);
  for (const j of jobs) {
    let b: Board | null = null;
    if (j.ats === "greenhouse") {
      const s = greenhouseSlug(j.url);
      if (s) b = { ats: "greenhouse", slug: s, company: j.company };
    } else if (j.ats === "lever") {
      const s = leverSlug(j.url);
      if (s) b = { ats: "lever", slug: s, company: j.company };
    } else if (j.ats === "ashby") {
      const s = ashbySlug(j.url);
      if (s) b = { ats: "ashby", slug: s, company: j.company };
    }
    if (b && !map.has(`${b.ats}:${b.slug.toLowerCase()}`)) map.set(`${b.ats}:${b.slug.toLowerCase()}`, b);
  }
  return [...map.values()];
}
