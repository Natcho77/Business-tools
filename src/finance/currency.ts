export interface CurrencyConversionInput {
  amount: number;
  exchangeRate: number;
}

export function convertCurrency(input: CurrencyConversionInput): number {
  const { amount, exchangeRate } = input;

  if (!Number.isFinite(amount) || !Number.isFinite(exchangeRate)) {
    throw new Error("Amount and exchange rate must be finite numbers.");
  }

  if (amount < 0) {
    throw new Error("Amount cannot be negative.");
  }

  if (exchangeRate <= 0) {
    throw new Error("Exchange rate must be greater than zero.");
  }

  return amount * exchangeRate;
}
