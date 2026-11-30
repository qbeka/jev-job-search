import { describe, expect, it } from "vitest";
import { limiter } from "../src/util/http.js";

const tick = () => new Promise((r) => setTimeout(r, 1));

describe("limiter", () => {
  it("never runs more than n at once, and runs them all", async () => {
    const gate = limiter(3);
    let now = 0;
    let most = 0;
    const out = await Promise.all(Array.from({ length: 20 }, (_, i) => gate(async () => {
      now++;
      most = Math.max(most, now);
      await tick();
      now--;
      return i;
    })));
    expect(most).toBe(3);
    expect(out).toEqual(Array.from({ length: 20 }, (_, i) => i));
  });

  it("frees the slot when a task fails", async () => {
    const gate = limiter(1);
    await expect(gate(async () => { throw new Error("no"); })).rejects.toThrow("no");
    expect(await gate(async () => "next")).toBe("next");
  });
});
