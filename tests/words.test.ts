import { describe, expect, it } from "vitest";
import { pickOption } from "../src/browser/dropdowns.js";
import { showsValue } from "../src/util/dates.js";
import { holds } from "../src/util/words.js";

describe("a value is matched as whole words", () => {
  it("never takes one answer for its opposite", () => {
    expect(pickOption(["Female"], "Male", [])).toBeNull();
    expect(pickOption(["Woman", "Man"], "Man", [])).toBe("Man");
    expect(pickOption(["Women"], "Men", [])).toBeNull();
    expect(pickOption(["Not Hispanic or Latino"], "Hispanic or Latino", [])).toBeNull();
    expect(pickOption(["I am not a protected veteran"], "a protected veteran", [])).toBeNull();
  });
  it("does not read the opposite back as right", () => {
    expect(showsValue("Male", "Female")).toBe(false);
    expect(showsValue("Female", "Male")).toBe(false);
    expect(showsValue("Hispanic or Latino", "Not Hispanic or Latino")).toBe(false);
  });
  it("still knows a value with more around it", () => {
    expect(pickOption(["Female", "Male (he/him)"], "Male", [])).toBe("Male (he/him)");
    expect(pickOption(["I am not a protected veteran"], "not a protected veteran", [])).toBe("I am not a protected veteran");
    expect(showsValue("https://github.com/ada", "github.com/ada")).toBe(true);
    expect(showsValue("Edmonton", "Edmonton, AB")).toBe(true);
    expect(holds("canada (+1)", "+1")).toBe(true);
  });
});
