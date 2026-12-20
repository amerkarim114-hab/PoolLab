import { lsiTerms, lsi, lsiVerdict, volume, advise, targetFc, RANGES } from './pool-math.js';

const $ = (s) => document.querySelector(s);
let lang = 'ar';

const I18N = {
  ar: {
    role: 'باني المشروع', tagline: 'كيمياء المسبح بأرقام دقيقة', docs: 'التوثيق',
    eyebrow: 'ماء متوازن، محسوب',
    title: 'اقرأ مياه مسبحك، واحسب الجرعة بالجرام',
    lede: 'مؤشر إشباع لانجليلييه بالمعادلة الكاملة، وحدود لكل قراءة، وجرعات مبنية على حجم مسبحك الحقيقي — لا تخمين ولا «رشّة تقريبية».',
    volTitle: 'حجم المسبح', shape: 'الشكل', sRect: 'مستطيل', sRound: 'دائري', sOval: 'بيضاوي',
    len: 'الطول (م)', wid: 'العرض (م)', depth: 'متوسط العمق (م)', litres: 'لتر',
    readings: 'القراءات', fc: 'كلور حر FC (ppm)', ta: 'قلوية TA (ppm)', ch: 'صلابة CH (ppm)',
    cya: 'سيانوريك CYA (ppm)', temp: 'الحرارة (°C)', salt: 'الملح (ppm)', tds: 'TDS (ppm)',
    calc: 'احسب', save: 'احفظ القراءة في السجل',
    lsiTitle: 'مؤشر الإشباع LSI', fTemp: 'معامل الحرارة', fCa: 'معامل الكالسيوم',
    fTa: 'معامل القلوية', fTds: 'معامل TDS',
    adviceTitle: 'ما يجب فعله', adviceEmpty: 'اضغط «احسب» لعرض الجرعات.',
    logTitle: 'سجل القراءات', clear: 'مسح السجل', thDate: 'التاريخ',
    foot: 'مشروع من مشاريع Eng Amer Karim', hub: 'الموقع الرئيسي',
    low: 'منخفض', ok: 'مناسب', high: 'مرتفع',
    gram: 'جم', ml: 'مل', none: '—'
  },
  en: {
    role: 'Project author', tagline: 'Pool chemistry, measured', docs: 'Docs',
    eyebrow: 'Balanced water, computed',
    title: 'Read your pool water and dose it in grams',
    lede: 'The full Langelier saturation index, limits for every reading, and doses scaled to your real pool volume. No guessing, no random handfuls.',
    volTitle: 'Pool volume', shape: 'Shape', sRect: 'Rectangular', sRound: 'Round', sOval: 'Oval',
    len: 'Length (m)', wid: 'Width (m)', depth: 'Average depth (m)', litres: 'litres',
    readings: 'Readings', fc: 'Free chlorine (ppm)', ta: 'Total alkalinity (ppm)', ch: 'Calcium hardness (ppm)',
    cya: 'Cyanuric acid (ppm)', temp: 'Temperature (°C)', salt: 'Salt (ppm)', tds: 'TDS (ppm)',
    calc: 'Calculate', save: 'Save reading to the log',
    lsiTitle: 'Saturation index', fTemp: 'Temperature factor', fCa: 'Calcium factor',
    fTa: 'Alkalinity factor', fTds: 'TDS factor',
    adviceTitle: 'What to do', adviceEmpty: 'Press “Calculate” to see the doses.',
    logTitle: 'Reading log', clear: 'Clear log', thDate: 'Date',
    foot: 'A project by Eng Amer Karim', hub: 'Main site',
    low: 'Low', ok: 'OK', high: 'High',
    gram: 'g', ml: 'ml', none: '—'
  }
};
const T = (k) => I18N[lang][k] || k;

function applyLang(next) {
  lang = next;
  document.documentElement.lang = next;
  document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const v = I18N[lang][el.dataset.i18n];
    if (typeof v === 'string') el.textContent = v;
  });
  $('#btn-lang').textContent = next === 'ar' ? 'EN' : 'ع';
  document.title = next === 'ar' ? 'PoolLab — Eng Amer Karim | كيمياء حمامات السباحة'
                                 : 'PoolLab — Eng Amer Karim | Pool chemistry';
  calculate();
  renderLog();
}

/* ---------------- inputs ---------------- */
function num(id) { return Number($(id).value) || 0; }

function readPool() {
  const shape = $('#sel-shape').value;
  const a = num('#in-a');
  const b = shape === 'round' ? a : num('#in-b');
  const v = volume({ shape, a, b, depth: num('#in-depth') });
  return {
    shape,
    litres: v.litres,
    gallons: v.gallons,
    ph: num('#in-ph'),
    fc: num('#in-fc'),
    ta: num('#in-ta'),
    ch: num('#in-ch'),
    cya: num('#in-cya'),
    tempC: num('#in-temp'),
    salt: num('#in-salt'),
    tds: num('#in-tds')
  };
}

function updateVolume() {
  const p = readPool();
  $('#vol-litres').textContent = Math.round(p.litres).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');
  $('#vol-gallons').textContent = Math.round(p.gallons).toLocaleString('en-US') + ' gal';
  const round = $('#sel-shape').value === 'round';
  $('#lbl-b').parentElement.hidden = round;
  $('#lbl-a').textContent = round ? (lang === 'ar' ? 'القطر (م)' : 'Diameter (m)') : T('len');
}

/* ---------------- calculation ---------------- */
function statusFor(key, value) {
  const r = RANGES[key];
  if (!r) return 'ok';
  if (value < r.min) return 'low';
  if (value > r.max) return 'high';
  return 'ok';
}

function calculate() {
  const p = readPool();
  updateVolume();
  const terms = lsiTerms(p);
  const value = terms.value;
  const verdict = lsiVerdict(value);
  $('#lsi-value').textContent = value.toFixed(2);
  $('#lsi-verdict').textContent = verdict[lang];

  // gauge: -1 .. +1 mapped to 0..252 arc length
  const clamped = Math.max(-1, Math.min(1, value));
  const frac = (clamped + 1) / 2;
  $('#gauge-fill').setAttribute('stroke-dasharray', `${(frac * 252).toFixed(1)} 252`);
  $('#gauge-fill').setAttribute('stroke', verdict.key === 'balanced' ? 'var(--lime)' : verdict.key === 'scale' ? 'var(--gold)' : 'var(--lav)');

  $('#f-temp').textContent = terms.B.toFixed(3);
  $('#f-ca').textContent = terms.C.toFixed(3);
  $('#f-ta').textContent = terms.D.toFixed(3);
  $('#f-tds').textContent = terms.A.toFixed(3);
  const phsEl = document.getElementById('f-phs');
  if (phsEl) phsEl.textContent = terms.pHs.toFixed(2);

  const rows = [
    ['ph', p.ph], ['fc', p.fc], ['ta', p.ta], ['ch', p.ch], ['cya', p.cya], ['salt', p.salt]
  ];
  $('#status-list').innerHTML = rows.map(([key, val]) => {
    const st = statusFor(key, val);
    return `<div class="status-row">
      <span class="pill ${st}">${T(st)}</span>
      <span>${RANGES[key].label[lang]}</span>
      <span class="val">${val} · ${RANGES[key].idealMin}–${RANGES[key].idealMax}</span>
    </div>`;
  }).join('');

  const actions = advise(p);
  const list = $('#advice-list');
  if (!actions.length) {
    list.innerHTML = `<li><span>${lang === 'ar' ? 'كل القراءات داخل المدى المثالي — لا جرعة مطلوبة.' : 'Everything is inside the ideal range — no dose needed.'}</span></li>`;
  } else {
    list.innerHTML = actions.map((a) => {
      const dose = a.dose == null ? T('none')
        : a.unit === 'ml'
          ? `${Math.round(a.dose)} ${T('ml')}`
          : `${Math.round(a.dose)} ${T('gram')}`;
      return `<li><span>${a[lang]}</span><span class="dose">${dose}</span></li>`;
    }).join('');
  }
  return { p, value };
}

/* ---------------- log ---------------- */
const KEY = 'poollab.log.v1';

function loadLog() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
}

function saveReading() {
  const { p, value } = calculate();
  const log = loadLog();
  log.push({
    ts: Date.now(),
    ph: p.ph, fc: p.fc, ta: p.ta, ch: p.ch, cya: p.cya,
    temp: p.tempC, salt: p.salt, lsi: Number(value.toFixed(2)), litres: Math.round(p.litres)
  });
  localStorage.setItem(KEY, JSON.stringify(log.slice(-60)));
  renderLog();
}

function renderLog() {
  const log = loadLog();
  const tbody = $('#log-table tbody');
  tbody.innerHTML = log.slice().reverse().map((r) => {
    const d = new Date(r.ts).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB');
    return `<tr><td>${d}</td><td>${r.ph}</td><td>${r.fc}</td><td>${r.ta}</td><td>${r.ch}</td><td>${r.cya}</td><td>${r.lsi}</td></tr>`;
  }).join('') || `<tr><td colspan="7" class="muted">${lang === 'ar' ? 'لا قراءات محفوظة بعد' : 'No readings saved yet'}</td></tr>`;
  drawChart(log);
}

function drawChart(log) {
  const cv = $('#cv-chart');
  const rect = cv.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.max(320, rect.width) * dpr;
  cv.height = 150 * dpr;
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  const W = cv.width / dpr, H = cv.height / dpr;
  ctx.clearRect(0, 0, W, H);
  const styles = getComputedStyle(document.body);
  ctx.strokeStyle = styles.getPropertyValue('--ln');
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(0, (i * H) / 4); ctx.lineTo(W, (i * H) / 4); ctx.stroke();
  }
  if (log.length < 2) {
    ctx.fillStyle = styles.getPropertyValue('--mut');
    ctx.font = '12px Tajawal, sans-serif';
    ctx.fillText(lang === 'ar' ? 'أضف قراءتين على الأقل لرسم المنحنى' : 'Add two readings to draw the trend', 10, H / 2);
    return;
  }
  const series = [
    { key: 'ph', color: '#c8f751', min: 7.0, max: 8.0 },
    { key: 'lsi', color: '#c4b5fd', min: -1, max: 1 }
  ];
  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    log.forEach((r, i) => {
      const x = (i / (log.length - 1)) * (W - 20) + 10;
      const v = Math.max(s.min, Math.min(s.max, r[s.key]));
      const y = H - ((v - s.min) / (s.max - s.min)) * (H - 16) - 8;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}

/* ---------------- wiring ---------------- */
function init() {
  applyLang('ar');
  ['#in-a', '#in-b', '#in-depth', '#sel-shape'].forEach((sel) => {
    $(sel).addEventListener('input', () => { updateVolume(); });
    $(sel).addEventListener('change', () => { updateVolume(); });
  });
  document.querySelectorAll('.read-grid input').forEach((i) => i.addEventListener('change', calculate));
  $('#btn-calc').addEventListener('click', calculate);
  $('#btn-save').addEventListener('click', saveReading);
  $('#btn-clear').addEventListener('click', () => {
    localStorage.removeItem(KEY);
    renderLog();
  });
  $('#btn-lang').addEventListener('click', () => applyLang(lang === 'ar' ? 'en' : 'ar'));
  $('#btn-theme').addEventListener('click', () => {
    document.body.dataset.theme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    $('#btn-theme').textContent = document.body.dataset.theme === 'dark' ? '☾' : '☀';
    renderLog();
  });
  window.addEventListener('resize', () => drawChart(loadLog()));

  // a sample history so the chart is never an empty box on first visit
  if (!loadLog().length) {
    const now = Date.now();
    const demo = [
      { ts: now - 5 * 864e5, ph: 7.6, fc: 1.2, ta: 70, ch: 240, cya: 35, temp: 24, salt: 2800, lsi: -0.15, litres: 75000 },
      { ts: now - 3 * 864e5, ph: 7.5, fc: 2.0, ta: 85, ch: 280, cya: 35, temp: 25, salt: 2900, lsi: -0.02, litres: 75000 },
      { ts: now - 1 * 864e5, ph: 7.4, fc: 2.6, ta: 90, ch: 300, cya: 40, temp: 26, salt: 3000, lsi: 0.06, litres: 75000 }
    ];
    localStorage.setItem(KEY, JSON.stringify(demo));
  }
  calculate();
  renderLog();
}

init();
