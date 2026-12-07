/** Pure calculation functions. Amounts use decimal numbers, not accounting-grade fixed-point arithmetic. */
function finite(value: number, label: string): number {
  if (!Number.isFinite(value)) throw new RangeError(`${label} must be a finite number.`);
  return value;
}
function nonnegative(value: number, label: string): number {
  if (finite(value, label) < 0) throw new RangeError(`${label} cannot be negative.`);
  return value;
}
export function margin(cost: number, sale: number) {
  nonnegative(cost, 'Cost'); nonnegative(sale, 'Sale price');
  const profit = sale - cost;
  return { profit, margin: sale === 0 ? null : finite(profit / sale * 100, 'Margin'), markup: cost === 0 ? null : finite(profit / cost * 100, 'Markup') };
}
export function vat(amount: number, rate: number, direction: 'net' | 'gross') {
  nonnegative(amount, 'Amount'); nonnegative(rate, 'VAT rate');
  if (direction !== 'net' && direction !== 'gross') throw new RangeError('Invalid VAT direction.');
  const factor = 1 + rate / 100;
  const net = direction === 'net' ? amount : amount / factor;
  const gross = direction === 'gross' ? amount : finite(amount * factor, 'Gross amount');
  return { net, gross, tax: gross - net };
}
export function currency(amount: number, rate: number, feePercent: number) {
  nonnegative(amount, 'Amount'); finite(rate, 'Exchange rate'); nonnegative(feePercent, 'Fee');
  if (rate <= 0) throw new RangeError('Exchange rate must be greater than zero.');
  if (feePercent > 100) throw new RangeError('Fee cannot exceed 100%.');
  const beforeFee = finite(amount * rate, 'Converted amount');
  const fee = beforeFee * (feePercent / 100);
  return { beforeFee, fee, received: beforeFee - fee };
}
export function growth(initial: number, monthly: number, annualRate: number, years: number) {
  nonnegative(initial, 'Initial balance'); nonnegative(monthly, 'Monthly contribution'); finite(annualRate, 'Annual return');
  if (annualRate < -100 || annualRate > 1000) throw new RangeError('Annual return must be between −100% and 1000%.');
  if (!Number.isInteger(years) || years < 0 || years > 100) throw new RangeError('Years must be a whole number between 0 and 100.');
  // Effective annual rate, converted to an equivalent monthly rate; deposits at month end.
  const factor = Math.pow(1 + annualRate / 100, 1 / 12);
  let balance = initial;
  const points = [{ year: 0, balance, contributed: initial }];
  for (let month = 1; month <= years * 12; month++) {
    balance = finite(balance * factor + monthly, 'Projected balance');
    if (month % 12 === 0) points.push({ year: month / 12, balance, contributed: finite(initial + month * monthly, 'Contributions') });
  }
  const contributed = finite(initial + years * 12 * monthly, 'Contributions');
  return { balance, contributed, earnings: balance - contributed, points };
}
