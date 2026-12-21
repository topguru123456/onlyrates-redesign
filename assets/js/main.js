// OnlyRates — page logic: the guided scenario, the rates tape, and small interactions.


/* ── Data ─────────────────────────────────────────────── */

// Market indexes as published on the live site (OBMMI), December 18, 2026.
const RATES = [
  { id: 'c30', name: '30-Yr. Conforming', rate: 7.179, d: 0.011 },
  { id: 'j30', name: '30-Yr. Jumbo', rate: 7.295, d: 0.138 },
  { id: 'fha', name: '30-Yr. FHA', rate: 6.939, d: -0.098 },
  { id: 'va', name: '30-Yr. VA', rate: 6.812, d: 0.010 },
  { id: 'usda', name: '30-Yr. USDA', rate: 6.928, d: -0.034 },
  { id: 'c15', name: '15-Yr. Conforming', rate: 6.607, d: -0.019 },
];
const rateOf = (id) => RATES.find((r) => r.id === id);

// The live estimate form this flow hands off to (same parameters the current quick form sends).
const LIVE_ESTIMATE = 'https://onlyrates.minimumeffort.ai/estimate';

const CREDIT = ['619 or lower', '620-639', '640-659', '660-679', '680-699', '700-719', '720-739', '740-759', '760-779', '780-799', '800+'];
const TERMS = [30, 25, 20, 15, 10, 5];
const LOAN_TYPES = [
  { v: 'conventional', t: 'Conventional', h: 'The most common loan type.' },
  { v: 'fha', t: 'FHA', h: 'Insured by the Federal Housing Administration.' },
  { v: 'va', t: 'VA', h: 'For eligible veterans, service members, and surviving spouses.' },
  { v: 'usda', t: 'USDA', h: 'For eligible homes in rural areas.' },
];
const PROP_TYPES = ['Single-family', 'Condo', 'Townhouse', 'Multi-unit'];
const OCCUPANCY = ['Primary residence', 'Second home', 'Investment property'];
const GOAL_NAME = { purchase: 'Buy a home', refinance: 'Refinance', 'cash-out': 'Cash-out refinance' };

// First three ZIP digits → state (enough to confirm the place back to the visitor).
const ZIP3 = [[5,5,'NY'],[6,9,'PR'],[10,27,'MA'],[28,29,'RI'],[30,38,'NH'],[39,49,'ME'],[50,54,'VT'],[55,55,'MA'],[56,59,'VT'],[60,69,'CT'],[70,89,'NJ'],[100,149,'NY'],[150,196,'PA'],[197,199,'DE'],[200,200,'DC'],[201,201,'VA'],[202,205,'DC'],[206,219,'MD'],[220,246,'VA'],[247,268,'WV'],[270,289,'NC'],[290,299,'SC'],[300,319,'GA'],[320,349,'FL'],[350,369,'AL'],[370,385,'TN'],[386,397,'MS'],[398,399,'GA'],[400,427,'KY'],[430,459,'OH'],[460,479,'IN'],[480,499,'MI'],[500,528,'IA'],[530,549,'WI'],[550,567,'MN'],[570,577,'SD'],[580,588,'ND'],[590,599,'MT'],[600,629,'IL'],[630,658,'MO'],[660,679,'KS'],[680,693,'NE'],[700,714,'LA'],[716,729,'AR'],[730,732,'OK'],[733,733,'TX'],[734,749,'OK'],[750,799,'TX'],[800,816,'CO'],[820,831,'WY'],[832,838,'ID'],[840,847,'UT'],[850,865,'AZ'],[870,884,'NM'],[885,885,'TX'],[889,898,'NV'],[900,961,'CA'],[967,968,'HI'],[970,979,'OR'],[980,994,'WA'],[995,999,'AK']];
const stateOf = (zip) => { const n = parseInt(String(zip).slice(0, 3), 10); const hit = ZIP3.find(([a, b]) => n >= a && n <= b); return hit ? hit[2] : ''; };

/* ── State ────────────────────────────────────────────── */

const state = {
  view: 'intro', step: 1, goal: 'purchase',
  price: 475000, downPct: 20,
  value: 520000, balance: 338000, cashOut: 40000,
  zip: '', propType: PROP_TYPES[0], occupancy: OCCUPANCY[0],
  credit: 7, term: 30, loanType: 'conventional', firstTime: 'No',
  first: '', last: '',
  touched: false, sent: false,
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const pct = (f, dp = 0) => (f * 100).toFixed(dp).replace(/\.0$/, '') + '%';
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const digits = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function derive(s = state) {
  let base, loan, low, top;
  if (s.goal === 'purchase') {
    base = s.price; const down = Math.round(s.price * s.downPct / 100);
    loan = Math.max(0, base - down); low = top = base ? down / base : 0;
    return finish({ base, loan, low, top, down });
  }
  base = s.value;
  const balance = Math.min(s.balance, base);
  if (s.goal === 'refinance') { loan = balance; low = top = base ? (base - balance) / base : 0; return finish({ base, loan, low, top, balance }); }
  const cash = clamp(s.cashOut, 0, Math.max(0, base - balance));
  loan = balance + cash; top = base ? (base - balance) / base : 0; low = base ? (base - loan) / base : 0;
  return finish({ base, loan, low, top, balance, cash });

  function finish(o) {
    const idx = s.loanType === 'fha' ? rateOf('fha') : s.loanType === 'va' ? rateOf('va') : s.loanType === 'usda' ? rateOf('usda') : s.term <= 15 ? rateOf('c15') : rateOf('c30');
    const r = idx.rate / 100 / 12, n = s.term * 12;
    o.idx = idx; o.ltv = o.base ? o.loan / o.base : 0;
    o.payment = o.loan > 0 ? (o.loan * r) / (1 - Math.pow(1 + r, -n)) : 0;
    return o;
  }
}

/* ── Scene ────────────────────────────────────────────── */

const stage = $('#start');
const tags = { low: $('#tag-low'), band: $('#tag-band'), top: $('#tag-top'), pin: $('#tag-pin') };
// The 3D scene loads after the page is interactive; everything works without it.
let scene = null;
import('./scene.js')
  .then((m) => { scene = m.createScene({ host: $('#scene'), canvas: $('#scene-canvas'), tags }); sync(); })
  .catch(() => $('#scene').classList.add('is-flat'));
$('#scene').addEventListener('turned', () => $('#scene-hint').classList.add('is-off'), { once: true });
$('#scene-canvas').tabIndex = 0;

const TAG_COPY = {
  purchase: { low: 'Yours on<br>day one', top: 'Financed' },
  refinance: { low: 'Your<br>equity', top: 'Loan balance' },
  'cash-out': { low: 'Equity<br>you keep', top: 'New loan' },
};
const setTag = (el, b, span) => { el.firstElementChild.textContent = b; el.lastElementChild.innerHTML = span; };

let lastPay = '';
function sync(s = state) {
  const d = derive(s);
  stage.dataset.goal = s.goal;
  stage.dataset.view = state.view;

  // labels on the model
  const copy = TAG_COPY[s.goal];
  setTag(tags.low, pct(d.low), copy.low);
  setTag(tags.top, pct(d.ltv), copy.top);
  setTag(tags.band, money(d.cash || 0), 'Cash<br>out');
  const st = stateOf(state.zip);
  setTag(tags.pin, state.zip, st || 'ZIP');

  if (scene) {
    scene.setMode(s.goal);
    scene.setStep(state.view === 'intro' ? 0 : state.step);
    scene.setFill(d.low, d.top);
    scene.setTerm(s.term);
    const zipOk = /^\d{5}$/.test(state.zip) && state.view === 'flow' && state.step >= 2;
    scene.setPin(zipOk);
    scene.setTags({ low: true, top: true, band: s.goal === 'cash-out', pin: zipOk && state.step === 2 });
  }

  // estimate card
  const pay = money(d.payment);
  $('#hud-kind').textContent = state.touched && s === state ? 'Your scenario' : 'Example scenario';
  $('#hud-pay').textContent = pay;
  $('#hud-term').textContent = s.term + '-yr';
  $('#hud-loan').textContent = money(d.loan);
  $('#hud-idx-name').textContent = d.idx.name + ' index';
  $('#hud-idx').textContent = d.idx.rate.toFixed(3) + '%';
  if (pay !== lastPay) { const h = $('.hud'); h.classList.remove('is-tick'); void h.offsetWidth; h.classList.add('is-tick'); lastPay = pay; }

  // derived read-outs inside the form
  const out = {
    loan: money(d.loan), down: money(d.down || 0), downPct: pct(s.downPct / 100, 1), ltv: pct(d.ltv), equity: pct(d.top),
    equity$: money(d.base - (d.balance || 0)), keep: pct(d.low), credit: CREDIT[s.credit].replace('-', '–'),
    state: st ? `${st} · auto-detected` : '', cashMax: money(Math.max(0, d.base - (d.balance || 0))),
  };
  $$('[data-out]', body).forEach((el) => { if (out[el.dataset.out] !== undefined) el.textContent = out[el.dataset.out]; });
  return d;
}

/* ── Flow rendering ───────────────────────────────────── */

const body = $('#flow-body');
const nextBtn = $('#flow-next');

const fieldMoney = (key, label, val, min, max, stepV, extra = '') => `
  <div class="field" data-field="${key}">
    <label class="label" for="f-${key}"><span>${label}</span>${extra}</label>
    <div class="money"><span>$</span><input id="f-${key}" data-money="${key}" inputmode="numeric" value="${Math.round(val).toLocaleString('en-US')}"></div>
    <input class="range" type="range" data-range="${key}" min="${min}" max="${max}" step="${stepV}" value="${val}" aria-label="${label} slider" tabindex="-1">
  </div>`;
const chips = (key, opts, cur, cls = '') => `
  <div class="chips ${cls}" role="radiogroup" data-chips="${key}">${opts.map((o) => {
    const v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o;
    return `<button type="button" role="radio" aria-checked="${String(v) === String(cur)}" data-v="${esc(v)}">${esc(t)}</button>`;
  }).join('')}</div>`;

const STEPS = {
  1() {
    const s = state;
    if (s.goal === 'purchase') return `
      <h2 class="q">Start with the home.</h2>
      <p class="qs">Move the numbers and watch the blue rise. That’s the share that’s yours.</p>
      <div class="fields fields--2">
        ${fieldMoney('price', 'Purchase price', s.price, 100000, 2000000, 5000)}
        <div class="field" data-field="down">
          <label class="label" for="f-down"><span>Down payment</span><output data-out="downPct"></output></label>
          <div class="money"><span>$</span><input id="f-down" data-money="down" inputmode="numeric" value=""></div>
          <input class="range" type="range" data-range="downPct" min="0" max="60" step="0.5" value="${s.downPct}" aria-label="Down payment percent" tabindex="-1">
        </div>
      </div>
      <div class="field" style="margin-top:12px">${chips('downPct', [{ v: 3.5, t: '3.5%' }, { v: 5, t: '5%' }, { v: 10, t: '10%' }, { v: 20, t: '20%' }, { v: 25, t: '25%' }], s.downPct, 'chips--sm')}</div>
      <dl class="readout">
        <div><dt>Loan amount</dt><dd data-out="loan"></dd></div>
        <div><dt>Down payment</dt><dd data-out="down"></dd></div>
        <div><dt>Loan-to-value</dt><dd data-out="ltv"></dd></div>
      </dl>`;
    if (s.goal === 'refinance') return `
      <h2 class="q">Start with where you stand.</h2>
      <p class="qs">Your home’s value and what you still owe. The blue is the equity you’ve built.</p>
      <div class="fields fields--2">
        ${fieldMoney('value', 'Home value', s.value, 100000, 2000000, 5000)}
        ${fieldMoney('balance', 'Current loan balance', s.balance, 0, s.value, 1000)}
      </div>
      <dl class="readout">
        <div><dt>Loan amount</dt><dd data-out="loan"></dd></div>
        <div><dt>Your equity</dt><dd data-out="equity$"></dd></div>
        <div><dt>Loan-to-value</dt><dd data-out="ltv"></dd></div>
      </dl>`;
    return `
      <h2 class="q">See what your home could unlock.</h2>
      <p class="qs">Lighter band: the cash you’d take out. Blue: the equity you keep.</p>
      <div class="fields fields--2">
        ${fieldMoney('value', 'Home value', s.value, 100000, 2000000, 5000)}
        ${fieldMoney('balance', 'Current loan balance', s.balance, 0, s.value, 1000)}
      </div>
      <div class="fields">
        ${fieldMoney('cashOut', 'Cash you’d like', s.cashOut, 0, Math.max(0, s.value - s.balance), 1000, '<b>of <span data-out="cashMax"></span> equity</b>')}
      </div>
      <dl class="readout">
        <div><dt>New loan</dt><dd data-out="loan"></dd></div>
        <div><dt>Equity you keep</dt><dd data-out="keep"></dd></div>
        <div><dt>Loan-to-value</dt><dd data-out="ltv"></dd></div>
      </dl>`;
  },
  2() {
    const s = state;
    return `
      <h2 class="q">Where is the property?</h2>
      <p class="qs">Pricing varies by place and by property. A ZIP code is all the location we need.</p>
      <div class="fields">
        <div class="field text" data-field="zip">
          <label class="label" for="f-zip"><span>Property ZIP code</span><output data-out="state"></output></label>
          <input id="f-zip" data-text="zip" inputmode="numeric" maxlength="5" placeholder="e.g. 30301" value="${esc(s.zip)}" autocomplete="off">
          <p class="err" id="zip-err" hidden>Enter a 5-digit ZIP code to continue.</p>
        </div>
        <div class="field"><p class="label"><span>Property type</span></p>${chips('propType', PROP_TYPES, s.propType)}</div>
        <div class="field"><p class="label"><span>Occupancy</span></p>${chips('occupancy', OCCUPANCY, s.occupancy)}</div>
      </div>`;
  },
  3() {
    const s = state;
    return `
      <h2 class="q">Shape the loan.</h2>
      <p class="qs">You pick the credit range yourself. Nothing is pulled from a credit bureau.</p>
      <div class="fields">
        <div class="field">
          <label class="label" for="f-credit"><span>Estimated credit score</span><output data-out="credit"></output></label>
          <input id="f-credit" class="range" type="range" data-range="credit" min="0" max="10" step="1" value="${s.credit}">
          <div class="scale" aria-hidden="true"><span>619 or lower</span><span>700</span><span>800+</span></div>
        </div>
        <div class="field"><p class="label"><span>Loan term</span><b>years</b></p>${chips('term', TERMS, s.term)}</div>
        <div class="field"><p class="label"><span>Loan type</span></p>${chips('loanType', LOAN_TYPES, s.loanType)}
          <p class="help" id="lt-help">${LOAN_TYPES.find((l) => l.v === s.loanType).h}</p></div>
        ${s.goal === 'purchase' ? `<div class="field"><p class="label"><span>First-time homebuyer</span></p>${chips('firstTime', ['Yes', 'No'], s.firstTime, 'chips--sm')}</div>` : ''}
      </div>`;
  },
  4() {
    const s = state, d = derive();
    const rows = s.goal === 'purchase'
      ? [['Purchase price', money(s.price)], ['Down payment', `${money(d.down)} · ${pct(s.downPct / 100, 1)}`], ['Loan amount', money(d.loan)]]
      : s.goal === 'refinance'
        ? [['Home value', money(s.value)], ['Loan balance', money(d.balance)], ['Loan amount', money(d.loan)]]
        : [['Home value', money(s.value)], ['Loan balance', money(d.balance)], ['Cash out', money(d.cash)], ['New loan', money(d.loan)]];
    rows.unshift(['Goal', GOAL_NAME[s.goal]]);
    rows.push(['Location', `${s.zip}${stateOf(s.zip) ? ' · ' + stateOf(s.zip) : ''}`], ['Property', `${s.propType}`], ['Occupancy', s.occupancy.replace(' residence', '')],
      ['Credit', CREDIT[s.credit].replace('-', '–')], ['Term', `${s.term} years`], ['Loan type', LOAN_TYPES.find((l) => l.v === s.loanType).t]);
    if (s.sent) return `
      <div class="sent">
        <svg class="vault" aria-hidden="true"><use href="#i-vault"/></svg>
        <h2 class="q">Your scenario is on its way to live pricing.</h2>
        <p class="qs">The live estimate opened in a new tab with these details filled in. Rates, payments, and costs appear there once our licensed pricing provider returns results for your scenario.</p>
        <ol class="next3"><li>Review the rate options and select one.</li><li>Download your estimate as a PDF.</li><li>Apply only when you’re ready.</li></ol>
        <a class="btn btn--ghost" href="${liveUrl()}" target="_blank" rel="noopener">Open the live estimate again <svg class="ico" aria-hidden="true"><use href="#i-out"/></svg></a>
      </div>`;
    return `
      <h2 class="q">Your scenario, ready for live pricing.</h2>
      <dl class="receipt">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <div class="fields fields--2" style="margin-top:14px">
        <div class="field text"><label class="label" for="f-first"><span>First name</span><b>optional</b></label><input id="f-first" data-text="first" value="${esc(s.first)}" autocomplete="off"></div>
        <div class="field text"><label class="label" for="f-last"><span>Last name</span><b>optional</b></label><input id="f-last" data-text="last" value="${esc(s.last)}" autocomplete="off"></div>
      </div>
      <p class="help">Used only to show who the estimate and its PDF are prepared for. Leave blank to skip.</p>`;
  },
};

const PRIVATE = [
  '', 'Nothing on this step identifies you.', 'A ZIP code is a place, not a person.',
  'You choose the range. We never pull your credit to show an estimate.', 'No email. No phone. Estimates only, not a commitment to lend.',
];

function liveUrl() {
  const s = state, d = derive();
  const m = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const q = new URLSearchParams();
  if (s.goal === 'purchase') { q.set('purpose', 'purchase'); q.set('price', m(s.price)); q.set('down', m(d.down)); q.set('loan', m(d.loan)); }
  else {
    q.set('purpose', 'refinance'); q.set('price', m(s.value)); q.set('down', m(d.balance)); q.set('loan', m(d.loan));
    q.set('refinanceType', s.goal === 'cash-out' ? 'cash_out' : 'rate_term'); q.set('payoff', m(d.balance));
    q.set('cashOut', m(s.goal === 'cash-out' ? d.cash : 0)); q.set('financedCosts', '0');
  }
  q.set('zip', s.zip); q.set('credit', CREDIT[s.credit]); q.set('loanType', s.loanType);
  return `${LIVE_ESTIMATE}?${q.toString()}`;
}

function paintRanges() {
  $$('.range', body).forEach((r) => {
    const p = ((r.value - r.min) / (r.max - r.min || 1)) * 100;
    r.style.setProperty('--p', clamp(p, 0, 100) + '%');
  });
}

function render({ focus = false } = {}) {
  const intro = state.view === 'intro';
  $('#view-intro').hidden = !intro;
  $('#view-flow').hidden = intro;
  if (!intro) {
    body.innerHTML = STEPS[state.step]();
    $$('#flow-steps li').forEach((li) => {
      const n = +li.dataset.step;
      li.classList.toggle('is-on', n === state.step);
      li.classList.toggle('is-done', n < state.step);
      li.firstElementChild.setAttribute('aria-current', n === state.step ? 'step' : 'false');
    });
    $$('#goal-seg button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.goal === state.goal)));
    $('#flow-private').textContent = PRIVATE[state.step];
    nextBtn.firstElementChild.textContent = state.step === 4 ? 'Get My Rate' : 'Continue';
    nextBtn.hidden = state.step === 4 && state.sent;
    const dn = $('[data-money="down"]', body);
    if (dn) dn.value = Math.round(state.price * state.downPct / 100).toLocaleString('en-US');
    paintRanges();
    if (focus) { const h = $('.q', body); h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  sync();
}

function startFlow(goal) {
  state.goal = goal || state.goal; state.view = 'flow'; state.step = 1; state.sent = false;
  render({ focus: true });
  const top = stage.getBoundingClientRect().top + window.scrollY;
  if (Math.abs(window.scrollY - top) > 4) window.scrollTo({ top, behavior: 'smooth' });
}

function go(step) {
  state.step = clamp(step, 1, 4); state.sent = false;
  render({ focus: true });
  if (matchMedia('(max-width: 960px)').matches) $('#view-flow').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ── Flow events ──────────────────────────────────────── */

function setMoney(key, raw) {
  const s = state;
  if (key === 'price') s.price = raw;
  else if (key === 'down') s.downPct = s.price ? clamp((raw / s.price) * 100, 0, 100) : 0;
  else if (key === 'value') { s.value = raw; s.balance = Math.min(s.balance, raw); }
  else if (key === 'balance') s.balance = clamp(raw, 0, s.value);
  else if (key === 'cashOut') s.cashOut = raw;
  if (s.goal === 'cash-out') s.cashOut = clamp(s.cashOut, 0, Math.max(0, s.value - s.balance));
}

// Keep paired inputs (text ↔ slider) in step without stealing focus or the caret.
function reflect(except) {
  const s = state, vals = { price: s.price, value: s.value, balance: s.balance, cashOut: s.cashOut, down: Math.round(s.price * s.downPct / 100) };
  $$('[data-money]', body).forEach((el) => { if (el !== except) el.value = Math.round(vals[el.dataset.money]).toLocaleString('en-US'); });
  $$('[data-range]', body).forEach((el) => {
    const k = el.dataset.range;
    if (k === 'balance') el.max = s.value;
    if (k === 'cashOut') el.max = Math.max(0, s.value - s.balance);
    if (el !== except) el.value = k === 'downPct' ? s.downPct : k === 'credit' ? s.credit : vals[k];
  });
  $$('[data-chips="downPct"] button', body).forEach((b) => b.setAttribute('aria-checked', String(Math.abs(+b.dataset.v - s.downPct) < 0.01)));
  paintRanges();
}

body.addEventListener('input', (e) => {
  const el = e.target;
  state.touched = true;
  if (el.dataset.money) {
    const before = el.value.slice(0, el.selectionStart).replace(/[^\d]/g, '').length;
    const raw = digits(el.value);
    el.value = raw ? raw.toLocaleString('en-US') : '';
    let pos = 0, seen = 0;
    while (pos < el.value.length && seen < before) { if (/\d/.test(el.value[pos])) seen++; pos++; }
    try { el.setSelectionRange(pos, pos); } catch (_) {}
    el.closest('.field').classList.remove('is-bad');
    setMoney(el.dataset.money, raw); reflect(el);
  } else if (el.dataset.range) {
    const k = el.dataset.range, val = Number(el.value);
    if (k === 'downPct') state.downPct = val; else if (k === 'credit') state.credit = val; else setMoney(k, val);
    reflect(el);
  } else if (el.dataset.text) {
    const k = el.dataset.text;
    if (k === 'zip') { el.value = el.value.replace(/[^\d]/g, '').slice(0, 5); $('#zip-err').hidden = true; el.closest('.field').classList.remove('is-bad'); }
    state[k] = el.value.trim();
  }
  sync();
});
body.addEventListener('focusout', (e) => { if (e.target.dataset && e.target.dataset.money) reflect(); });
body.addEventListener('submit', (e) => { e.preventDefault(); next(); });
body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); next(); } });

body.addEventListener('click', (e) => {
  const b = e.target.closest('[data-chips] button'); if (!b) return;
  const key = b.parentElement.dataset.chips; let val = b.dataset.v;
  state.touched = true;
  if (key === 'downPct' || key === 'term') val = Number(val);
  state[key] = val;
  $$('button', b.parentElement).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  if (key === 'loanType') $('#lt-help').textContent = LOAN_TYPES.find((l) => l.v === val).h;
  if (key === 'downPct') reflect();
  sync();
});
// arrow-key movement inside chip groups
body.addEventListener('keydown', (e) => {
  const b = e.target.closest('[data-chips] button'); if (!b || !/^Arrow/.test(e.key)) return;
  const all = $$('button', b.parentElement), i = all.indexOf(b);
  const n = all[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length];
  e.preventDefault(); n.focus(); n.click();
});

function next() {
  if (state.step === 1) {
    const key = state.goal === 'purchase' ? 'price' : 'value';
    if (!(state[key] > 0)) { const f = $('#f-' + key); f.closest('.field').classList.add('is-bad'); f.focus(); return; }
  }
  if (state.step === 2 && !/^\d{5}$/.test(state.zip)) {
    $('#zip-err').hidden = false; const f = $('#f-zip'); f.closest('.field').classList.add('is-bad'); f.setAttribute('aria-describedby', 'zip-err'); f.focus(); return;
  }
  if (state.step === 4) {
    window.open(liveUrl(), '_blank', 'noopener');
    state.sent = true; render({ focus: true }); if (scene) scene.sweep(); return;
  }
  go(state.step + 1);
}
nextBtn.addEventListener('click', next);
$('#flow-back').addEventListener('click', () => {
  if (state.step > 1) return go(state.step - 1);
  state.view = 'intro'; render(); $('.path[data-goal="' + state.goal + '"]').focus({ preventScroll: true });
});
$('#flow-steps').addEventListener('click', (e) => {
  const li = e.target.closest('li'); if (!li) return;
  const n = +li.dataset.step; if (n < state.step) go(n);
});
$('#goal-seg').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.dataset.goal === state.goal) return;
  state.goal = b.dataset.goal; state.sent = false;
  render();
});

/* ── Intro view: the three paths ──────────────────────── */

$$('.path').forEach((p) => {
  const goal = p.dataset.goal;
  const preview = () => { if (state.view === 'intro') sync({ ...state, goal }); };
  const restore = () => { if (state.view === 'intro') sync(); };
  p.addEventListener('pointerenter', preview); p.addEventListener('focus', preview);
  p.addEventListener('pointerleave', restore); p.addEventListener('blur', restore);
  p.addEventListener('click', () => startFlow(goal));
});
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-goal], a[data-start]'); if (!a) return;
  e.preventDefault(); closeMenu();
  if (a.dataset.goal) startFlow(a.dataset.goal);
  else if (state.view === 'flow') { const top = stage.getBoundingClientRect().top + window.scrollY; window.scrollTo({ top, behavior: 'smooth' }); }
  else startFlow(state.goal);
});

/* ── Rates tape ───────────────────────────────────────── */

$('#tape-cells').innerHTML = RATES.map((r) => {
  const up = r.d > 0;
  return `<li><p class="n">${r.name}</p><p class="v">${r.rate.toFixed(3)}%<span class="d ${up ? 'up' : 'down'}"><svg class="ico" aria-hidden="true"><use href="#i-${up ? 'up' : 'down'}"/></svg><span class="sr">${up ? 'Up' : 'Down'} </span>${up ? '+' : '−'}${Math.abs(r.d).toFixed(3)}</span></p></li>`;
}).join('');

/* ── Nav, menu, dock ──────────────────────────────────── */

const nav = $('#nav'), burger = $('.nav__burger'), menu = $('#menu');
const onScroll = () => nav.classList.toggle('is-stuck', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
function closeMenu() { nav.classList.remove('is-open'); menu.hidden = true; burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Open menu'); }
burger.addEventListener('click', () => {
  const open = menu.hidden; menu.hidden = !open;
  burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  nav.classList.toggle('is-open', open);
  if (open) nav.classList.add('is-stuck'); else onScroll();
});
menu.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { closeMenu(); burger.focus(); } });

new IntersectionObserver(([en]) => $('#dock').classList.toggle('is-on', !en.isIntersecting), { threshold: 0.12 }).observe(stage);

/* ── Estimate sheet: notes + tilt ─────────────────────── */

const sheet = $('#sheet'), notes = $('#notes');
const pick = (li) => { if (!li) return; $$('li', notes).forEach((x) => x.classList.toggle('is-on', x === li)); sheet.dataset.on = li.dataset.note; };
notes.addEventListener('pointerover', (e) => pick(e.target.closest('li')));
notes.addEventListener('focusin', (e) => pick(e.target.closest('li')));
notes.addEventListener('click', (e) => pick(e.target.closest('li')));
$$('.sheet__block', sheet).forEach((b) => b.addEventListener('pointerenter', () => pick($(`li[data-note="${b.dataset.part}"]`, notes))));
if (matchMedia('(hover: hover)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const wrap = $('#sheetwrap');
  wrap.addEventListener('pointermove', (e) => {
    const r = wrap.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    sheet.style.setProperty('--ry', (-11 + x * 14).toFixed(2) + 'deg');
    sheet.style.setProperty('--rx', (7 - y * 10).toFixed(2) + 'deg');
  });
  wrap.addEventListener('pointerleave', () => { sheet.style.removeProperty('--ry'); sheet.style.removeProperty('--rx'); });
}

/* ── Scroll reveal ────────────────────────────────────── */

const rv = $$('.sec-head, .zeros, .notes, .sheetwrap, .track, .calcs, .advisor__copy, .advisor__card, .proof, .qa, .closing__in');
if ('IntersectionObserver' in window) {
  rv.forEach((el) => el.classList.add('rv'));
  const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  rv.forEach((el) => io.observe(el));
}

/* ── Keyhole reveal clean-up ──────────────────────────── */

const introEl = $('#intro');
if (document.documentElement.classList.contains('has-intro')) {
  try { sessionStorage.setItem('or-intro', '1'); } catch (_) {}
  const done = () => { introEl.classList.add('is-done'); setTimeout(() => introEl.remove(), 400); };
  const t = setTimeout(done, 1850);
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => { clearTimeout(t); done(); }, { once: true, passive: true }));
} else introEl.remove();

render();
