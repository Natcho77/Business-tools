import { describe, it, expect } from "vitest";
import { convertCurrency } from "../src/finance/currency";

describe("convertCurrency", () => {
  it("converts an amount using the exchange rate", () => {
    expect(convertCurrency({ amount: 100, exchangeRate: 1.08 })).toBeCloseTo(108);
  });

  it("supports zero amount", () => {
    expect(convertCurrency({ amount: 0, exchangeRate: 1.08 })).toBe(0);
  });

  it("rejects invalid exchange rates", () => {
    expect(() => convertCurrency({ amount: 100, exchangeRate: 0 })).toThrow();
  });
});
