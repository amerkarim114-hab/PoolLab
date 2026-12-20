/* PoolLab chemistry engine — pure functions, no DOM.
   Uses the original Langelier formulation (not the approximate factor tables),
   plus dosing maths scaled to the real pool volume. Metric inputs: litres, °C, ppm. */

export const RANGES = {
  ph: { min: 7.2, idealMin: 7.4, idealMax: 7.6, max: 7.8, label: { ar: 'الحموضة pH', en: 'pH' } },
  fc: { min: 1, idealMin: 2, idealMax: 4, max: 6, label: { ar: 'كلور حر FC', en: 'Free chlorine' } },
  ta: { min: 60, idealMin: 80, idealMax: 120, max: 150, label: { ar: 'القلوية الكلية TA', en: 'Total alkalinity' } },
  ch: { min: 150, idealMin: 200, idealMax: 400, max: 500, label: { ar: 'الصلابة الكلسية CH', en: 'Calcium hardness' } },
  cya: { min: 20, idealMin: 30, idealMax: 50, max: 80, label: { ar: 'حمض السيانوريك CYA', en: 'Cyanuric acid' } },
  salt: { min: 2200, idealMin: 2700, idealMax: 3400, max: 4000, label: { ar: 'الملح', en: 'Salt' } }
};

/** The four Langelier terms.
 *  A = (log10(TDS) − 1) / 10
 *  B = −13.12 · log10(T°C + 273) + 34.55
 *  C = log10(Ca hardness as CaCO3) − 0.4
 *  D = log10(carbonate alkalinity as CaCO3)
 *  pHs = (9.3 + A + B) − (C + D)   and   LSI = pH − pHs
 */
export function lsiTerms({ ph, tempC, ch, ta, tds = 0 }) {
  const tdsSafe = Math.max(1, tds);
  const A = (Math.log10(tdsSafe) - 1) / 10;
  const B = -13.12 * Math.log10(Math.max(1, tempC) + 273) + 34.55;
  const C = Math.log10(Math.max(1, ch)) - 0.4;
  const D = Math.log10(Math.max(1, ta));
  const pHs = 9.3 + A + B - (C + D);
  return { A, B, C, D, pHs, value: ph - pHs };
}

export function lsi(r) {
  return lsiTerms(r).value;
}

export function lsiVerdict(value) {
  if (value < -0.3) return { key: 'corrosive', ar: 'ماء أكّال — يهاجم الأسطح والمعدن', en: 'Corrosive water — attacks surfaces and metal' };
  if (value > 0.3) return { key: 'scale', ar: 'ماء قاعدي — يرسّب الكلس', en: 'Scale-forming water' };
  return { key: 'balanced', ar: 'متوازن', en: 'Balanced' };
}

/* ---------------- volume ---------------- */
export function volume({ shape, a, b, depth }) {
  let m3;
  if (shape === 'rect') m3 = a * b * depth;
  else if (shape === 'round') m3 = Math.PI * (a / 2) ** 2 * depth;
  else m3 = a * b * depth * 0.785;
  const litres = m3 * 1000;
  return { m3, litres, gallons: litres * 0.264172 };
}

/* ---------------- dosing ----------------
   Reference doses, scaled by pool volume. Returns grams or millilitres. */
export const DOSE = {
  // sodium bicarbonate: ~1.7 g per m³ for +1 ppm TA
  bicarb: (litres, deltaTa) => deltaTa * litres * 0.0017,
  // soda ash: ~100 g per 10,000 L raises pH by ~0.1
  sodaAsh: (litres, deltaPh) => (deltaPh / 0.1) * (litres / 10000) * 100,
  // muriatic acid 31.45%: ~1 L per 10,000 L lowers TA by ~10 ppm
  acid: (litres, deltaTa) => (deltaTa / 10) * (litres / 10000) * 1000,
  // muriatic acid for pH alone: ~100 ml per 10,000 L lowers pH by ~0.1
  acidPh: (litres, deltaPh) => (deltaPh / 0.1) * (litres / 10000) * 100,
  // calcium chloride: ~150 g per 10,000 L for +10 ppm CH
  calcium: (litres, deltaCh) => (deltaCh / 10) * (litres / 10000) * 150,
  // cyanuric acid: ~100 g per 10,000 L for +10 ppm CYA
  cya: (litres, deltaCya) => (deltaCya / 10) * (litres / 10000) * 100,
  // liquid chlorine 12.5%: ~80 ml per 10,000 L for +1 ppm FC
  chlorine: (litres, deltaFc) => deltaFc * (litres / 10000) * 80,
  // salt: ~1 kg per 10,000 L for +100 ppm
  salt: (litres, deltaSalt) => (deltaSalt / 100) * (litres / 10000) * 1000
};

/** Free chlorine targets derived from the FC/CYA ratio. */
export function targetFc(cya) {
  const min = Math.max(1, cya / 30);
  return { min, target: min * 1.5, shock: cya / 10 };
}

/** Recommended actions for a full set of readings. */
export function advise(r) {
  const out = [];
  const fc = targetFc(r.cya || 0);
  if (r.ph < RANGES.ph.min) out.push({ key: 'phUp', ar: 'ارفع pH بصودا آش', en: 'Raise pH with soda ash', dose: DOSE.sodaAsh(r.litres, RANGES.ph.idealMin - r.ph), unit: 'g' });
  if (r.ph > RANGES.ph.max) out.push({ key: 'phDown', ar: 'اخفض pH بحمض الهيدروكلوريك', en: 'Lower pH with muriatic acid', dose: DOSE.acidPh(r.litres, r.ph - RANGES.ph.idealMax), unit: 'ml' });
  if (r.ta < RANGES.ta.idealMin) out.push({ key: 'taUp', ar: 'ارفع القلوية ببيكربونات الصوديوم', en: 'Raise alkalinity with sodium bicarbonate', dose: DOSE.bicarb(r.litres, RANGES.ta.idealMin - r.ta), unit: 'g' });
  if (r.ta > RANGES.ta.idealMax) out.push({ key: 'taDown', ar: 'اخفض القلوية بحمض مع تهوية', en: 'Lower alkalinity with acid and aeration', dose: DOSE.acid(r.litres, r.ta - RANGES.ta.idealMax), unit: 'ml' });
  if (r.ch < RANGES.ch.idealMin) out.push({ key: 'chUp', ar: 'ارفع الصلابة بكلوريد الكالسيوم', en: 'Raise calcium hardness with calcium chloride', dose: DOSE.calcium(r.litres, RANGES.ch.idealMin - r.ch), unit: 'g' });
  if (r.cya > RANGES.cya.idealMax) out.push({ key: 'cyaDown', ar: 'CYA مرتفع: استبدل جزءًا من الماء', en: 'CYA high: partly drain and refill', dose: null });
  if (r.fc < fc.min) out.push({ key: 'fcUp', ar: 'ارفع الكلور الحر', en: 'Raise free chlorine', dose: DOSE.chlorine(r.litres, fc.target - r.fc), unit: 'ml' });
  if (r.fc > fc.shock) out.push({ key: 'fcHigh', ar: 'الكلور مرتفع: أوقف الإضافة وانتظر', en: 'Chlorine high: stop dosing and wait', dose: null });
  return out;
}
