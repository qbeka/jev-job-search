import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DISCOVER } from "../src/config.js";
import { worthKeeping, worthKeepingForSomeone } from "../src/discover.js";
import type { Job } from "../src/jobs/normalize.js";
import { loadSnapshot, saveSnapshot, takeSnapshot } from "../src/sources/boardSnapshot.js";
import type { Board } from "../src/sources/companies.js";

const job = (title: string, over: Partial<Job> = {}): Job => ({ id: title, source: "greenhouse:acme", company: "Acme", title, url: `https://example.com/${title}`, ats: "greenhouse", locations: ["Bengaluru, India"], postedAt: null, terms: [], sponsorship: "unknown", degrees: [], category: null, description: "", descriptionSource: "api", ...over });
const board = (slug: string): Board => ({ ats: "greenhouse", slug, company: slug });
const file = () => path.join(mkdtempSync(path.join(tmpdir(), "jev-boards-")), "boards.gz");

describe("boards read ahead", () => {
  it("keeps what some search could want and leaves out a board that did not answer", async () => {
    const s = await takeSnapshot([board("Acme"), board("down")], worthKeepingForSomeone, async (b) => {
      if (b.slug === "down") throw new Error("503");
      return [job("Software Intern"), job("Senior Director of Sales")];
    });
    expect(Object.keys(s.boards)).toEqual(["greenhouse:acme"]);
    expect(s.boards["greenhouse:acme"]!.map((j) => j.title)).toEqual(["Software Intern"]);
  });

  it("never drops a posting that a person's own search would have kept", () => {
    const jobs = [job("Software Intern"), job("Engineer, Class of 2027"), job("Software Engineer", { description: "0 to 2 years of experience building software" }), job("Accountant")];
    for (const year of [2025, 2027, 2030]) for (const homes of [[], ["India"]]) for (const j of jobs) if (worthKeeping(j, year, homes)) expect(worthKeepingForSomeone(j)).toBe(true);
  });

  it("is used while fresh, and never when old, damaged or missing", async () => {
    const f = file();
    const s = await takeSnapshot([board("acme")], () => true, async () => [job("Software Intern")]);
    saveSnapshot(f, s);
    expect(loadSnapshot(f)?.boards["greenhouse:acme"]).toHaveLength(1);
    expect(loadSnapshot(f, s.at + DISCOVER.snapshotMaxAgeMs)).toBeNull();
    writeFileSync(f, "not a snapshot");
    expect(loadSnapshot(f)).toBeNull();
    expect(loadSnapshot(undefined)).toBeNull();
  });
});
