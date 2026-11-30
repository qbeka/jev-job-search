import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ProfileSchema } from "../src/profile/schema.js";
import { valueFor } from "../src/profile/fieldKeys.js";

const raw = JSON.parse(readFileSync(new URL("../data/profile.example.json", import.meta.url), "utf8"));

describe("a candidate without a GitHub or LinkedIn", () => {
  const profile = ProfileSchema.parse({ ...raw, links: {} });

  it("still has a valid profile", () => {
    expect(profile.links.github).toBeUndefined();
    expect(profile.links.linkedin).toBeUndefined();
  });

  it("gives a form nothing for those links instead of a made-up one", () => {
    expect(valueFor(profile, "github_url")).toBeNull();
    expect(valueFor(profile, "linkedin_url")).toBeNull();
    expect(valueFor(profile, "website_url")).toBeNull();
  });

  it("still rejects a link that is not a link", () => {
    expect(ProfileSchema.safeParse({ ...raw, links: { github: "don't have" } }).success).toBe(false);
  });
});
