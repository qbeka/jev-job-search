import { describe, expect, it } from "vitest";
import { countriesIn, countryCode, normalizeCountry, postingCountries, workRightsReason } from "../src/jobs/countries.js";
import { inPlaces, placeMultiplier, type Wants } from "../src/jobs/wants.js";
import { countryOfLocations, locationTier } from "../src/jobs/hardFilters.js";
import { PLACE_MULTIPLIER as M } from "../src/config.js";

const india = { authorizedCountries: ["India"] };

describe("countries worldwide", () => {
  it("turns what people type into one name and code", () => {
    for (const t of ["india", "IND", "Indian", " India "]) expect(normalizeCountry(t)).toBe("India");
    expect(normalizeCountry("UK")).toBe("United Kingdom");
    expect(normalizeCountry("UAE")).toBe("United Arab Emirates");
    expect(normalizeCountry("Österreich")).toBe("Austria");
    expect(countryCode("india")).toBe("IN");
    expect(countryCode("Narnia")).toBe("");
  });

  it("reads the country a posting is in, and remote from anywhere", () => {
    expect(postingCountries(["Bengaluru, Karnataka"]).countries).toEqual(["India"]);
    expect(postingCountries(["Bangalore"]).countries).toEqual(["India"]);
    expect(postingCountries(["London, UK"]).countries).toEqual(["United Kingdom"]);
    expect(postingCountries(["London, ON"]).countries).toEqual(["Canada"]);
    expect(postingCountries(["San Francisco, CA"]).countries).toEqual(["United States"]);
    expect(postingCountries(["Remote"])).toEqual({ countries: [], remoteAnywhere: true });
    expect(postingCountries(["Remote - India"])).toEqual({ countries: ["India"], remoteAnywhere: false });
    // "Remote" beside a named place is remote there, not anywhere (seen live: India-only people filled for these)
    expect(postingCountries(["Sydney", "Remote"])).toEqual({ countries: ["Australia"], remoteAnywhere: false });
    expect(postingCountries(["Remote - United States", "TI - Remote"])).toEqual({ countries: ["United States"], remoteAnywhere: false });
    expect(postingCountries(["Berlin", "Remote, worldwide"])).toEqual({ countries: ["Germany"], remoteAnywhere: true });
    // Indian state codes that read as American ones
    expect(postingCountries(["Chennai, TN"]).countries).toEqual(["India"]);
    expect(postingCountries(["Pune, MH, IN"]).countries).toEqual(["India"]);
    expect(postingCountries(["Bangalore, KA, IN"]).countries).toEqual(["India"]);
    expect(postingCountries(["Hyderabad, TS"]).countries).toEqual(["India"]);
    expect(postingCountries(["Dublin, CA"]).countries).toEqual(["United States"]);
    expect(postingCountries(["Dublin, Ireland"]).countries).toEqual(["Ireland"]);
    expect(postingCountries(["Nashville, TN"]).countries).toEqual(["United States"]);
    expect(postingCountries(["Indianapolis, IN"]).countries).toEqual(["United States"]);
    expect(postingCountries(["Hyderabad, IN"]).countries).toEqual(["India"]);
    expect(postingCountries(["Berlin, DE"]).countries).toEqual(["Germany"]);
    expect(postingCountries(["Cambridge, MA"]).countries).toEqual(["United States"]);
    expect(postingCountries(["Cambridge, UK"]).countries).toEqual(["United Kingdom"]);
  });

  it("skips a posting in a country the person cannot work in, and keeps the ones they can", () => {
    expect(workRightsReason({ locations: ["San Francisco, CA"] }, india)).toBe("needs the right to work in United States");
    expect(workRightsReason({ locations: ["London, UK", "Dublin"] }, india)).toBe("needs the right to work in United Kingdom or Ireland");
    expect(workRightsReason({ locations: ["Hyderabad, India"] }, india)).toBeNull();
    expect(workRightsReason({ locations: ["Remote"] }, india)).toBeNull();
    expect(workRightsReason({ locations: ["Sydney", "Remote"] }, india)).toBe("needs the right to work in Australia");
    expect(workRightsReason({ locations: ["Remote - United States", "TI - Remote"] }, india)).toBe("needs the right to work in United States");
    expect(workRightsReason({ locations: ["Bengaluru", "Remote"] }, india)).toBeNull();
    expect(workRightsReason({ locations: ["New York, NY", "Pune"] }, india)).toBeNull();
    expect(workRightsReason({ locations: ["Somewhere unknown"] }, india)).toBeNull();
    expect(workRightsReason({ locations: ["Austin, TX"], sponsorship: "offers" }, india)).toBeNull();
    expect(workRightsReason({ locations: ["Berlin"] }, { authorizedCountries: ["India"], authorizedWithSponsorshipLater: ["Worldwide"] })).toBeNull();
  });

  it("leaves the North American rules to themselves for people who may work there", () => {
    expect(workRightsReason({ locations: ["Seattle, WA"] }, { authorizedCountries: ["Canada"] })).toBeNull();
    expect(workRightsReason({ locations: ["Bengaluru"] }, { authorizedCountries: ["Canada"] })).toBe("needs the right to work in India");
  });
});

describe("places outside North America", () => {
  const w = (places: string[], relocate = false): Wants => ({ levels: [], places, remote: "open", relocate, areas: [] });
  it("knows the other names of Indian cities, and a country as a place", () => {
    expect(inPlaces(["Bangalore, India"], ["Bengaluru"])).toBe(true);
    expect(inPlaces(["Gurgaon"], ["Gurugram"])).toBe(true);
    expect(inPlaces(["Noida, Uttar Pradesh"], ["Delhi NCR"])).toBe(true);
    expect(inPlaces(["Pune, Maharashtra"], ["India"])).toBe(true);
    expect(inPlaces(["London, UK"], ["India"])).toBe(false);
  });
  it("ranks another city in the same country above a city abroad", () => {
    const pune = { locations: ["Pune, India"] }, london = { locations: ["London, UK"] };
    expect(placeMultiplier(pune, locationTier(pune.locations), w(["Bengaluru"]))).toBe(M.sameCountry);
    expect(placeMultiplier(london, locationTier(london.locations), w(["Bengaluru"]))).toBe(M.elsewhere);
  });
});

describe("locations that lead with a country's code", () => {
  it("reads the code as the country when the place after it is there", () => {
    expect(countriesIn("IN - Bangalore, India")).toEqual(["India"]);
    expect(countriesIn("DE - Berlin")).toEqual(["Germany"]);
    expect(countriesIn("PL-Warsaw-Lixa C")).toEqual(["Poland"]);
  });
  it("leaves a state's code a state", () => {
    expect(countriesIn("IN - Indianapolis")).toEqual(["United States"]);
    expect(countriesIn("CA - San Francisco")).toEqual(["United States"]);
    expect(countriesIn("US-CA-Menlo Park")).toEqual(["United States"]);
  });
});

describe("the tier of a location", () => {
  it("is the country it names, not a state's or a province's code inside it", () => {
    expect(locationTier(["IN - Bangalore, India", "Bangalore"])).toBe("international");
    expect(locationTier(["Berlin, DE", "Berlin, Berlin, Germany"])).toBe("international");
    expect(locationTier(["Los Angeles, CA (On-site)", "El Segundo, California, United States"])).toBe("us");
    expect(locationTier(["Melbourne, Victoria, Australia"])).toBe("international");
    expect(countryOfLocations(["Gda\u0144sk, Poland"])).toBeNull();
    expect(locationTier(["Vancouver, BC"])).toBe("vancouver");
    expect(locationTier(["Toronto, ON"])).toBe("canada");
    expect(locationTier(["Austin, TX"])).toBe("us");
  });
});
