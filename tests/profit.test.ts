import { describe, it, expect } from "vitest";
import { calculateProfit } from "../src/finance/profit";

describe("calculateProfit", () => {
  it("calculates profit, margin and markup", () => {
    expect(calculateProfit({ cost: 50, sellingPrice: 80 })).toEqual({
      profit: 30,
      marginPercent: 37.5,
      markupPercent: 60
    });
  });

  it("handles zero selling price", () => {
    expect(calculateProfit({ cost: 50, sellingPrice: 0 })).toEqual({
      profit: -50,
      marginPercent: null,
      markupPercent: -100
    });
  });

  it("rejects negative values", () => {
    expect(() => calculateProfit({ cost: -10, sellingPrice: 50 })).toThrow();
  });
});
