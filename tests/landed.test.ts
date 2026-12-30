import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseLanded } from "../src/sources/landed.js";

const [row] = JSON.parse(readFileSync(new URL("./fixtures/landed.json", import.meta.url), "utf8"));

it("keeps the same job id across lists and preserves the published date", () => {
  const [job, copy] = parseLanded([row, { ...row, applyUrl: row.applyUrl.split("?")[0] }]);
  expect(job).toMatchObject({ company: "Xpansiv", locations: ["New York City, NY"], postedAt: "2026-12-28" });
  expect(job!.id).toBe(copy!.id);
  expect(job!.url).not.toContain("utm_");
});

it("ignores incomplete rows and links outside Landed", () => {
  expect(parseLanded([null, {}, { ...row, applyUrl: "https://example.org/jobs/1" }])).toEqual([]);
});
