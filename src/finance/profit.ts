export interface ProfitInput {
  cost: number;
  sellingPrice: number;
}

export interface ProfitResult {
  profit: number;
  marginPercent: number | null;
  markupPercent: number | null;
}

export function calculateProfit(input: ProfitInput): ProfitResult {
  const { cost, sellingPrice } = input;

  if (!Number.isFinite(cost) || !Number.isFinite(sellingPrice)) {
    throw new Error("Cost and selling price must be finite numbers.");
  }

  if (cost < 0 || sellingPrice < 0) {
    throw new Error("Cost and selling price cannot be negative.");
  }

  const profit = sellingPrice - cost;

  return {
    profit,
    marginPercent: sellingPrice > 0 ? (profit / sellingPrice) * 100 : null,
    markupPercent: cost > 0 ? (profit / cost) * 100 : null
  };
}
