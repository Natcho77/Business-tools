export interface CompoundInterestInput {
  principal: number;
  annualRatePercent: number;
  years: number;
}

export function calculateCompoundInterest(
  input: CompoundInterestInput
): number {
  const { principal, annualRatePercent, years } = input;

  if (
    !Number.isFinite(principal) ||
    !Number.isFinite(annualRatePercent) ||
    !Number.isFinite(years)
  ) {
    throw new Error("All inputs must be finite numbers.");
  }

  if (principal < 0) {
    throw new Error("Principal cannot be negative.");
  }

  if (annualRatePercent <= -100) {
    throw new Error("Annual rate must be greater than -100%.");
  }

  if (years < 0) {
    throw new Error("Years cannot be negative.");
  }

  return principal * Math.pow(1 + annualRatePercent / 100, years);
}
