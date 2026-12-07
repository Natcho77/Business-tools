import { margin, vat, currency, growth } from './calculators/finance.js';
type Field = { key: string; label: string; value: string; hint?: string; choices?: readonly string[]; min?: string; max?: string; step?: string };
type Result = { label: string; value: string };
type Projection = ReturnType<typeof growth>['points'];
type Tool = { id: string; icon: string; title: string; category: string; short: string; description: string; formula: string; fields: Field[]; calculate: (values: Record<string, string>) => { rows: Result[]; points?: Projection } };
const money = (n: number) => new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const pct = (n: number | null) => n === null ? 'Undefined' : `${money(n)}%`;
const number = (v: Record<string,string>, key: string) => {
  const raw = v[key]; if (raw === undefined || raw.trim() === '' || !Number.isFinite(Number(raw))) throw new RangeError('Enter a valid number in every field.'); return Number(raw);
};
const field = (key: string, label: string, value: string, hint = '', opts: Partial<Field> = {}): Field => ({ key, label, value, hint, min: '0', step: 'any', ...opts });
const tools: Tool[] = [
  { id: 'margin', icon: '01', title: 'Profit & margin', category: 'Business', short: 'Profit, margin and markup', description: 'Understand how your selling price translates into profit.', formula: 'Profit = sale − cost. Margin = profit ÷ sale × 100. Markup = profit ÷ cost × 100. Zero denominators are undefined. Use amounts in the same currency, excluding VAT.', fields: [field('cost','Cost price','80','Total cost per unit'),field('sale','Selling price','120','Price per unit, excluding VAT')], calculate(v) { const r = margin(number(v,'cost'),number(v,'sale')); return { rows: [{label:'Profit',value:money(r.profit)},{label:'Gross margin',value:pct(r.margin)},{label:'Markup',value:pct(r.markup)}] }; } },
  { id: 'vat', icon: '02', title: 'VAT calculator', category: 'Business', short: 'Net, tax and gross price', description: 'Convert a net amount into a tax-inclusive price or reverse the calculation.', formula: 'Gross = net × (1 + rate ÷ 100). Net = gross ÷ (1 + rate ÷ 100). VAT = gross − net. Supply the applicable tax rate yourself. Rounding is for display, not invoice accounting.', fields: [field('amount','Amount','100'),field('rate','VAT rate (%)','20'),field('direction','Amount entered','Net (excl. VAT)','',{choices:['Net (excl. VAT)','Gross (incl. VAT)']})], calculate(v) { const r = vat(number(v,'amount'),number(v,'rate'),v.direction === 'Net (excl. VAT)' ? 'net' : 'gross'); return { rows: [{label:'Gross amount',value:money(r.gross)},{label:'Net amount',value:money(r.net)},{label:'VAT amount',value:money(r.tax)}] }; } },
  { id: 'currency', icon: '03', title: 'Currency converter', category: 'Currency', short: 'Manual rates and fees', description: 'Compare conversions using your own exchange rate and fee estimate.', formula: 'Converted amount = source amount × manual rate. Fee = converted amount × fee percentage. Received = converted amount − fee. No live exchange rates or external pricing services.', fields: [field('amount','Source amount','1000'),field('rate','Target units per source unit','1.08','Enter your own exchange rate',{min:'0.000000000001'}),field('fee','Conversion fee (%)','1.5','Percentage of converted amount',{max:'100'})], calculate(v) { const r = currency(number(v,'amount'),number(v,'rate'),number(v,'fee')); return { rows: [{label:'Target amount received',value:money(r.received)},{label:'Before fee',value:money(r.beforeFee)},{label:'Estimated fee',value:money(r.fee)}] }; } },
  { id: 'growth', icon: '04', title: 'Compound growth', category: 'Finance', short: 'Savings and growth scenarios', description: 'Explore how an initial balance and monthly deposits could grow over time.', formula: 'Effective monthly factor = (1 + annual rate ÷ 100)^(1/12). Each month: balance = prior balance × factor + monthly deposit. Deposits are made at month end. Constant return, no taxes, fees or inflation. Not a forecast.', fields: [field('initial','Initial balance','5000'),field('monthly','Monthly contribution','200'),field('rate','Effective annual return (%)','5','Hypothetical constant return',{min:'-100',max:'1000'}),field('years','Duration (years)','10','Whole years',{max:'100',step:'1'})], calculate(v) { const r = growth(number(v,'initial'),number(v,'monthly'),number(v,'rate'),number(v,'years')); return { rows: [{label:'Projected balance',value:money(r.balance)},{label:'Total contributions',value:money(r.contributed)},{label:'Illustrative growth',value:money(r.earnings)}],points:r.points }; } }
];
function el<T extends HTMLElement>(id: string): T { const node = document.getElementById(id); if (!node) throw new Error(`Missing #${id}`); return node as T; }
const form = el<HTMLFormElement>('fields'); const output = el('output'); const copy = el<HTMLButtonElement>('copy'); const exportButton = el<HTMLButtonElement>('export');
const feedback = el('feedback'); let current = tools[0]!; let rows: Result[] = []; let points: Projection | undefined;
const drafts = new Map<string, Record<string,string>>();
function renderNav() {
  el('nav').replaceChildren(); el('toolcards').replaceChildren();
  for (const tool of tools) {
    const link = document.createElement('a'); link.href = `#${tool.id}`; link.textContent = tool.title; link.dataset.tool = tool.id; el('nav').append(link);
    const card = document.createElement('a'); card.href = link.href; card.className = 'toolcard'; card.dataset.tool = tool.id;
    const number = document.createElement('span'); number.className = 'tool-number'; number.textContent = tool.icon;
    const title = document.createElement('strong'); title.textContent = tool.title;
    const desc = document.createElement('small'); desc.textContent = tool.short; card.append(number,title,desc); el('toolcards').append(card);
  }
}
function activate() {
  current = tools.find(t => `#${t.id}` === location.hash) ?? tools[0]!;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-tool]')) { const active = a.dataset.tool === current.id; a.classList.toggle('active',active); if(active) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); }
  el('breadcrumb').textContent = current.category; el('tool-category').textContent = current.category; el('tool-title').textContent = current.title; el('tool-description').textContent = current.description; el('formula').textContent = current.formula;
  form.replaceChildren();
  for(const f of current.fields) {
    const wrap = document.createElement('div'); wrap.className = 'field';
    const label = document.createElement('label'); label.htmlFor = `field-${f.key}`; label.textContent = f.label;
    let input: HTMLInputElement | HTMLSelectElement;
    if(f.choices) { const select = document.createElement('select'); for(const choice of f.choices){const option = document.createElement('option'); option.value = choice; option.textContent = choice; select.append(option);} input = select; }
    else { const numeric = document.createElement('input'); numeric.type = 'number'; numeric.required = true; numeric.step = f.step ?? 'any'; if(f.min !== undefined) numeric.min=f.min; if(f.max !== undefined) numeric.max=f.max; input=numeric; }
    input.id = label.htmlFor; input.name = f.key; input.value = drafts.get(current.id)?.[f.key] ?? f.value;
    wrap.append(label,input); if(f.hint){const hint = document.createElement('small'); hint.id=`hint-${f.key}`; hint.textContent=f.hint; input.setAttribute('aria-describedby',hint.id); wrap.append(hint);} form.append(wrap);
  }
  calculate();
}
function calculate(){
  const values = Object.fromEntries(new FormData(form).entries()) as Record<string,string>; drafts.set(current.id,values);
  output.replaceChildren(); feedback.textContent = ''; rows=[]; points=undefined; copy.disabled=true; exportButton.hidden=true;
  try {
    if (!form.checkValidity()) throw new RangeError('Check that each input is filled and within the allowed range.');
    const result = current.calculate(values); rows=result.rows; points=result.points;
    const dl = document.createElement('dl'); for(const [i,row] of rows.entries()){const item=document.createElement('div'); item.className=i===0?'primary-result':'result-row'; const label=document.createElement('dt'); label.textContent=row.label; const val=document.createElement('dd'); val.textContent=row.value; item.append(label,val); dl.append(item);} output.append(dl);
    if(points && points.length>1){ const bar = document.createElement('div'); bar.className='growth-bars'; bar.setAttribute('aria-hidden','true'); const max = Math.max(1,...points.map(p=>p.balance)); for(const p of points){ const column=document.createElement('span'); column.style.height=`${Math.max(1,p.balance/max*100)}%`; column.title=`Year ${p.year}: ${money(p.balance)}`; bar.append(column); } output.append(bar); const caption=document.createElement('p');caption.className='fine';caption.textContent=`Year 0 → ${points.at(-1)?.year} · Projected balance by year`;output.append(caption); }
    copy.disabled=false; exportButton.hidden=!points;
  } catch(e) {const message=document.createElement('p');message.className='error';message.textContent=e instanceof Error?e.message:'Calculation failed.';output.append(message);}
}
form.addEventListener('input',calculate); form.addEventListener('submit',e=>{e.preventDefault();calculate();});
el('reset').addEventListener('click',()=>{drafts.delete(current.id);activate();});
copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(`${current.title}\n${rows.map(r=>`${r.label}: ${r.value}`).join('\n')}\n${current.formula}`);feedback.textContent='Results copied.';}catch{feedback.textContent='Clipboard unavailable. Select and copy the results manually.';}});
exportButton.addEventListener('click',()=>{if(!points)return; const csv=['year,balance,contributed',...points.map(p=>`${p.year},${p.balance.toFixed(2)},${p.contributed.toFixed(2)}`)].join('\n'); const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='compound-growth.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
window.addEventListener('hashchange',activate); renderNav(); activate();
