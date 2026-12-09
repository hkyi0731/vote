// 麻醉科忘年會：生命徵象模型（大螢幕和觀眾手機共用）
// s = 惡化程度：0 = 穩定，1 = 心跳停止（asystole）

export function sevToVitals(s, t = 0) {
  s = Math.max(0, s);
  const w = (f, a) => Math.sin(t * f) * a;
  if (s >= 1) return { hr: 0, sbp: 0, dbp: 0, spo2: null, rr: 0, rhythm: 'asys', level: 3 };
  // VF：沒有脈搏 → HR／血壓／SpO2 都量不到
  if (s >= 0.6) return { hr: null, sbp: null, dbp: null, spo2: null, rr: Math.max(0, 8 - (s - 0.6) * 20 + w(0.6, 0.5)), rhythm: 'vf', level: 3 };
  let hr = 78 + s * 125 + w(0.7, 2), rhythm = 'sinus';
  const sbp = Math.max(25, 128 - s * 105 + w(0.4, 2));
  const dbp = Math.max(12, sbp * 0.55);
  const spo2 = Math.max(55, Math.min(100, 99 - Math.max(0, s - 0.08) * 45 + w(0.5, 0.6)));
  const rr = s < 0.85 ? 14 + s * 22 + w(0.6, 1) : Math.max(4, 10 - (s - 0.85) * 40);
  const level = s < 0.12 ? 0 : s < 0.4 ? 1 : s < 0.8 ? 2 : 3;
  return { hr, sbp, dbp, spo2, rr, rhythm, level };
}

// ECG 波形：回傳約 -0.3 ~ 1 的數值
// p = 心跳週期中的位置；t = 時間（秒，VF 用）；s = 惡化程度（VF 越後面越細）
export function ecgVal(p, rh, t = 0, s = 0.6) {
  const gs = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s));
  if (rh === 'asys') return 0;
  if (rh === 'vf') {
    const a = 0.8 * Math.max(0.3, 1 - (s - 0.6) / 0.4 * 0.75);   // coarse → fine VF
    const mod = 0.75 + 0.25 * Math.sin(t * 1.3) + 0.15 * Math.sin(t * 3.7 + 1);
    const v = Math.sin(t * 2 * Math.PI * 4.3) + 0.6 * Math.sin(t * 2 * Math.PI * 6.7 + 1) + 0.45 * Math.sin(t * 2 * Math.PI * 2.9 + 2) + 0.3 * Math.sin(t * 2 * Math.PI * 9.1 + 0.5);
    return 0.35 + a * mod * v / 2.3;
  }
  if (rh === 'brady') return 0.12 * gs(p, 0.08, 0.03) + 0.75 * gs(p, 0.28, 0.07) - 0.3 * gs(p, 0.42, 0.06) + 0.28 * gs(p, 0.72, 0.09);
  return 0.12 * gs(p, 0.12, 0.025) - 0.12 * gs(p, 0.2, 0.008) + gs(p, 0.22, 0.01) - 0.25 * gs(p, 0.245, 0.01) + 0.25 * gs(p, 0.45, 0.045);
}

// SpO2 波形（pleth）
export function plethVal(p) {
  const gs = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s));
  return gs(p, 0.25, 0.09) + 0.35 * gs(p, 0.55, 0.07);
}

// 從 Firestore 收到 {s, r}（當下惡化程度、每秒變化）後，在本機持續推算
export function makeSev() {
  let base = 0, rate = 0, at = performance.now();
  return {
    set(v) { if (!v) { base = 0; rate = 0; } else { base = +v.s || 0; rate = +v.r || 0; } at = performance.now(); },
    now() { return Math.min(1.05, Math.max(0, base + rate * (performance.now() - at) / 1000)); },
  };
}
