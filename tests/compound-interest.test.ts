import { describe, it, expect } from "vitest";
import { calculateCompoundInterest } from "../src/finance/compound-interest";

describe("calculateCompoundInterest", () => {
  it("calculates compound growth", () => {
    expect(calculateCompoundInterest({
      principal: 10000,
      annualRatePercent: 7,
      years: 10
    })).toBeCloseTo(19671.51, 2);
  });

  it("supports zero years", () => {
    expect(calculateCompoundInterest({
      principal: 10000,
      annualRatePercent: 7,
      years: 0
    })).toBe(10000);
  });

  it("rejects invalid rates", () => {
    expect(() => calculateCompoundInterest({
      principal: 10000,
      annualRatePercent: -100,
      years: 10
    })).toThrow();
  });
});
