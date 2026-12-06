const $ = (id) => document.getElementById(id);
const number = (id) => {
  const value = Number($(id).value);
  return Number.isFinite(value) ? value : 0;
};
const euro = (value) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(value);

function updateMargin() {
  const cost = number("cost");
  const selling = number("selling");
  const profit = selling - cost;
  $("profit").textContent = euro(profit);
  $("margin").textContent = selling > 0 ? `${(profit / selling * 100).toFixed(1)}%` : "—";
  $("markup").textContent = cost > 0 ? `${(profit / cost * 100).toFixed(1)}%` : "—";
}

function updateCurrency() {
  const amount = number("amount");
  const rate = number("rate");
  const from = $("from").value;
  const to = $("to").value;
  $("rateFrom").textContent = from;
  $("rateTo").textContent = to;
  $("converted").textContent = `${(amount * rate).toLocaleString(undefined, { maximumFractionDigits: 4 })} ${to}`;
}

function updateInvestment() {
  const principal = Math.max(0, number("principal"));
  const annualRate = number("annual") / 100;
  const years = Math.max(0, Math.min(100, number("years")));
  const future = principal * Math.pow(1 + annualRate, years);
  $("future").textContent = euro(Number.isFinite(future) ? future : 0);
}

["cost", "selling"].forEach((id) => $(id).addEventListener("input", updateMargin));
["amount", "rate", "from", "to"].forEach((id) => $(id).addEventListener("input", updateCurrency));
["principal", "annual", "years"].forEach((id) => $(id).addEventListener("input", updateInvestment));

updateMargin();
updateCurrency();
updateInvestment();
