// 麻醉科忘年會：大家一起用 fiberscope 插管
// 觀眾手機狂點 ⬆⬇⬅➡ 和「推進」累積能量 → 哪個方向能量多，鏡頭就往哪邊轉
// 對準黑色的洞再一起推進，4 關都過就插管成功

// 經鼻 fiberscope：鼻子 → 咽部 → 喉部 → 聲帶
const LEVELS = [
  { name: '鼻子', tip: '沿著鼻中膈和下鼻甲之間的縫往裡走' },
  { name: '咽部', tip: '軟顎後面往下轉，找到下咽的通道' },
  { name: '喉部', tip: '看到會厭了！從會厭下面鑽過去' },
  { name: '聲帶', tip: '對準聲門的三角形開口，推過聲帶！' },
];
const KEYS = ['u', 'd', 'l', 'r', 'f'];

export function createScope(env) {
  // env: { api, isHost(), beep(f,d,v,type), chime(arr,gap), getActx(), soundOn() }
  injectCss();
  const ov = document.createElement('div');
  ov.id = 'scopeOv';
  ov.innerHTML = `
    <canvas id="scCv"></canvas>
    <div class="sc-top"><span class="sc-badge">🔦 FIBERSCOPE</span><span id="scLv">第 1 / 4 關：舌根</span></div>
    <div class="sc-left" id="scBars">
      ${[['u', '⬆'], ['d', '⬇'], ['l', '⬅'], ['r', '➡'], ['f', '推進']].map(([k, t]) =>
        `<div class="sc-bar" data-k="${k}"><div class="sc-bl">${t}</div><div class="sc-bt"><i></i></div></div>`).join('')}
    </div>
    <div class="sc-right">
      <div class="sc-spo2"><i>SpO₂</i><b id="scSp">99</b></div>
      <div class="sc-depth"><i>深度</i><div class="sc-dt"><i id="scDp"></i></div></div>
    </div>
    <div class="sc-msg" id="scMsg"></div>
    <div class="sc-win" id="scWin"><div class="t">🎉 插管成功！</div><canvas id="scCap" width="900" height="160"></canvas>
      <button class="gbtn" id="scGo">▶ 繼續</button></div>`;
  document.body.appendChild(ov);
  const cv = ov.querySelector('#scCv'), g = cv.getContext('2d');
  const $ = id => ov.querySelector('#' + id);

  function size() { const dp = window.devicePixelRatio || 1; cv.width = innerWidth * dp; cv.height = innerHeight * dp; }
  addEventListener('resize', size);

  // 斑駁的黏膜紋理（每關重新產生）
  let tex = null;
  function makeTex() {
    const N = 320, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    // value noise（幾層疊加）→ 斑駁的粉紅／深紅黏膜
    const grid = (n) => { const a = new Float32Array((n + 1) * (n + 1)); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };
    const oct = [[4, .5], [8, .25], [16, .15], [40, .1]].map(([n, w]) => ({ n, w, g: grid(n) }));
    const img = x.createImageData(N, N), d = img.data;
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      let v = 0;
      for (const o of oct) {
        const fx = px / N * o.n, fy = py / N * o.n, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, W1 = o.n + 1;
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const a = o.g[iy * W1 + ix], b = o.g[iy * W1 + ix + 1], c2 = o.g[(iy + 1) * W1 + ix], e = o.g[(iy + 1) * W1 + ix + 1];
        v += o.w * ((a * (1 - sx) + b * sx) * (1 - sy) + (c2 * (1 - sx) + e * sx) * sy);
      }
      const q = (py * N + px) * 4;
      d[q] = 150 + v * 105; d[q + 1] = 40 + v * 95; d[q + 2] = 45 + v * 80; d[q + 3] = 120 + (1 - v) * 70;
    }
    x.putImageData(img, 0, 0);
    x.lineCap = 'round';
    for (let n = 0; n < 70; n++) {                     // 分岔的微血管
      let px = Math.random() * N, py = Math.random() * N, a = Math.random() * 6.28, w = .8 + Math.random() * 1.6;
      x.strokeStyle = `rgba(${130 + Math.random() * 50 | 0},10,28,${.3 + Math.random() * .3})`;
      for (let j = 0; j < 9; j++) {
        x.lineWidth = w; x.beginPath(); x.moveTo(px, py); a += (Math.random() - .5) * 1.0; px += Math.cos(a) * 7; py += Math.sin(a) * 7; x.lineTo(px, py); x.stroke();
        w *= .9; if (Math.random() < .2) { const b2 = a + (Math.random() < .5 ? .8 : -.8); x.lineWidth = w * .6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b2) * 10, py + Math.sin(b2) * 10); x.stroke(); }
      }
    }
    return c;
  }
  // 光纖束的蜂巢紋（真的 fiberscope 畫面都有）
  let honey = null;
  function makeHoney(R) {
    const c = document.createElement('canvas'), S = Math.ceil(R * 2); c.width = c.height = S; const x = c.getContext('2d');
    const r = Math.max(2.2, R / 95), dx = r * 1.732, dy = r * 1.5;
    x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = Math.max(.8, r * .35);
    for (let row = 0, y = 0; y < S + dy; row++, y += dy) for (let X = (row % 2) * dx / 2; X < S + dx; X += dx) {
      x.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; const px = X + Math.cos(a) * r, py = y + Math.sin(a) * r; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.stroke();
    }
    return c;
  }
  // ---------- 可以點的能量 ----------
  const E = { u: 0, d: 0, l: 0, r: 0, f: 0 };          // 最近的能量（會慢慢衰減）
  const shown = { u: 0, d: 0, l: 0, r: 0, f: 0 };
  let last = null, devices = 0, unsubTaps = null;
  function onTaps(list) {
    const tot = { u: 0, d: 0, l: 0, r: 0, f: 0 };
    let n = 0;
    for (const x of list) { let any = false; for (const k of KEYS) { tot[k] += x[k] | 0; if (x[k]) any = true; } if (any) n++; }
    devices = n;
    if (last) for (const k of KEYS) E[k] += Math.max(0, tot[k] - last[k]);
    last = tot;
  }
  // 主持人鍵盤（排練／備用）：方向鍵、空白鍵＝推進
  const keyMap = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', ' ': 'f', Enter: 'f' };
  function onKey(e) { const k = keyMap[e.key]; if (!k || !running) return; e.preventDefault(); e.stopPropagation(); E[k] += 4; }

  // ---------- 遊戲狀態 ----------
  let running = false, lv = 0, depth = 0, spo2 = 99, red = 0, shake = 0, trans = 0, done = false;
  const cam = { x: 0, y: 0 }, base = { x: 0, y: 0 };
  let decor = [], vessels = [], bubbles = [], t0 = 0, lastT = 0, lastBump = 0, lastCough = 0, round = '', lastPub = 0;
  const snap = () => ({ x: +cam.x.toFixed(3), y: +cam.y.toFixed(3), bx: +base.x.toFixed(3), by: +base.y.toFixed(3), lv, dp: +depth.toFixed(3), rd: +red.toFixed(2), sp: Math.round(spo2) });

  function newLevel(i) {
    decor = Array.from({ length: 16 }, () => { const a2 = Math.random() * 6.28, r2 = .35 + Math.random() * .55; return { x: Math.cos(a2) * r2 * 1.1, y: .1 + Math.sin(a2) * r2 * .8, r: .035 + Math.random() * .04 }; }).filter(d => Math.hypot(d.x, d.y - .16) > .42 && d.y > -.3);
    tex = makeTex();
    lv = i; depth = 0; cam.x = cam.y = 0;
    const a = Math.random() * Math.PI * 2, r = .55 + Math.random() * .2;
    base.x = Math.cos(a) * r; base.y = Math.sin(a) * r;
    vessels = Array.from({ length: 26 }, () => {
      const x = (Math.random() - .5) * 4, y = (Math.random() - .5) * 4, pts = [[x, y]];
      let ang = Math.random() * 6.28;
      for (let j = 0; j < 6; j++) { ang += (Math.random() - .5) * 1.2; const p = pts[pts.length - 1]; pts.push([p[0] + Math.cos(ang) * .12, p[1] + Math.sin(ang) * .12]); }
      return { pts, w: .004 + Math.random() * .006 };
    });
    bubbles = Array.from({ length: 10 }, () => ({ x: (Math.random() - .5) * 3, y: (Math.random() - .5) * 3, r: .01 + Math.random() * .03 }));
    $('scLv').textContent = `第 ${i + 1} / ${LEVELS.length} 關：${LEVELS[i].name}`;
    msg(LEVELS[i].tip, 2600);
    if (env.isHost()) env.api.setState({ status: 'steer', round, level: i + 1, levels: LEVELS.length, lname: LEVELS[i].name, scope: snap() }).catch(() => { });
    lastPub = performance.now();
  }
  let msgTimer = 0;
  function msg(t, ms = 1800, bad = false) {
    const m = $('scMsg'); m.textContent = t; m.className = 'sc-msg on' + (bad ? ' bad' : '');
    clearTimeout(msgTimer); msgTimer = setTimeout(() => m.className = 'sc-msg', ms);
  }
  const target = (t) => ({ x: base.x + .05 * Math.sin(t * .8), y: base.y + .05 * Math.cos(t * 1.1) });   // 病人呼吸，洞口會微微晃

  // ---------- 主迴圈 ----------
  let resolveRun = null;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; const t = (now - t0) / 1000;
    // 能量衰減
    for (const k of KEYS) { E[k] *= Math.exp(-dt / (env.fast ? .45 : .7)); shown[k] += (E[k] - shown[k]) * Math.min(1, dt * 8); }
    if (!done && trans <= 0) {
      const dirSum = E.u + E.d + E.l + E.r + 1e-6;
      const part = Math.min(1, dirSum / 7);                       // 點的人越多越快（有上限）
      cam.x += (E.r - E.l) / dirSum * part * .42 * dt;
      cam.y += (E.d - E.u) / dirSum * part * .42 * dt;
      const lim = 1.05; cam.x = Math.max(-lim, Math.min(lim, cam.x)); cam.y = Math.max(-lim, Math.min(lim, cam.y));
      const tg = target(t), px = tg.x - cam.x, py = tg.y - cam.y, dist = Math.hypot(px, py);
      const all = dirSum + E.f, fp = E.f / all * Math.min(1, E.f / 4);
      const aligned = dist < .2;
      if (fp > .12) {
        if (aligned) { depth += fp * .38 * dt; red = Math.max(0, red - dt); }
        else {                                                       // 沒對準就推：撞到黏膜
          red = Math.min(1, red + dt * 2.2); depth = Math.max(0, depth - dt * .15); spo2 -= dt * 1.6;
          if (now - lastBump > 900) { lastBump = now; msg('🩸 撞到黏膜了！先對準再推', 1500, true); env.beep(140, .15, .06, 'sawtooth'); }
          if (now - lastCough > 2600 && Math.random() < .02) { lastCough = now; shake = .6; msg('😮‍💨 病人嗆咳！', 1400, true); cough(); }
        }
      } else red = Math.max(0, red - dt * .8);
      spo2 = Math.max(72, spo2 - dt * .12);
      if (depth >= 1) {
        if (lv >= LEVELS.length - 1) win();
        else { trans = 1; env.chime([523, 659, 784], .09); setTimeout(() => newLevel(lv + 1), 450); }
      }
    }
    if (trans > 0) trans = Math.max(0, trans - dt * 1.4);
    shake = Math.max(0, shake - dt);
    if (!done && env.pub && now - lastPub > (env.fast ? 600 : 1500)) { lastPub = now; env.pub(snap()); }
    pulseTone(dt, now);
    draw(t);
    // HUD
    const mx = Math.max(6, ...KEYS.map(k => shown[k]));
    ov.querySelectorAll('.sc-bar').forEach(el => { const k = el.dataset.k; el.querySelector('i').style.height = Math.min(100, shown[k] / mx * 100) + '%'; el.classList.toggle('top', shown[k] >= mx * .999 && shown[k] > 1); });
    $('scSp').textContent = Math.round(spo2); $('scSp').parentElement.classList.toggle('bad', spo2 < 90);
    $('scDp').style.width = Math.min(100, depth * 100) + '%';
    requestAnimationFrame(frame);
  }
  // 脈搏血氧音：每一下心跳「嗶」一聲，SpO2 越低音調越低、心跳越快；低於 90 會一直警報
  let hbPh = 0, lastAl = 0;
  function pulseTone(dt, now) {
    if (done || !env.soundOn || !env.soundOn()) return;
    const hr = 78 + Math.max(0, 99 - spo2) * 2.6;
    hbPh += dt * hr / 60;
    if (hbPh >= 1) { hbPh -= 1; env.beep(180 + spo2 * 6.2, .08, .06, 'sine'); }
    if (spo2 < 90 && now - lastAl > (spo2 < 82 ? 1400 : 2200)) {
      lastAl = now; [0, 170, 340].forEach(w => setTimeout(() => env.beep(988, .13, .08, 'square'), w));
    }
  }
  function cough() {
    const a = env.getActx && env.getActx(); if (!a || !env.soundOn()) return;
    try {
      const len = a.sampleRate * .35, b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      const gn = a.createGain(); gn.gain.value = .25; s.connect(f); f.connect(gn); gn.connect(a.destination); s.start();
    } catch (e) { }
  }

  // ---------- 畫鏡頭畫面 ----------
  function draw(t) {
    const W = cv.width, H = cv.height, R = Math.min(W, H) * .44, cx = W / 2, cy = H / 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const sh = shake > 0 ? (Math.random() - .5) * shake * R * .08 : 0;
    g.save(); g.translate(cx + sh, cy + sh * .6);
    g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.clip();
    const zoom = 1 + depth * 1.7 + (trans > 0 ? (1 - trans) * 4 : 0);
    const tg = target(t), ox = (tg.x - cam.x) * R * zoom, oy = (tg.y - cam.y) * R * zoom, k = R * zoom;
    // 黏膜底色（光從鏡頭中心照出去）
    const bg = g.createRadialGradient(0, 0, R * .05, 0, 0, R * 1.05);
    bg.addColorStop(0, '#ffb7a4'); bg.addColorStop(.45, '#e56f66'); bg.addColorStop(1, '#5c0f14');
    g.fillStyle = bg; g.fillRect(-R, -R, 2 * R, 2 * R);
    // 血管＋紋理
    g.save(); g.translate(ox, oy); g.lineCap = 'round';
    if (tex) { g.globalAlpha = .85; g.drawImage(tex, -2.2 * k, -2.2 * k, 4.4 * k, 4.4 * k); g.globalAlpha = 1; }
    g.filter = `blur(${Math.max(.5, R / 520).toFixed(2)}px)`;
    for (const v of vessels) { g.strokeStyle = 'rgba(150,20,35,.38)'; g.lineWidth = v.w * k; g.beginPath(); v.pts.forEach((p, i) => i ? g.lineTo(p[0] * k, p[1] * k) : g.moveTo(p[0] * k, p[1] * k)); g.stroke(); }
    drawLevel(lv, k, t);
    g.filter = 'none';
    for (const b of bubbles) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(b.x * k, b.y * k, b.r * k, 0, 6.28); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc((b.x - b.r * .3) * k, (b.y - b.r * .3) * k, b.r * k * .3, 0, 6.28); g.fill(); }
    g.restore();
    // 光源在鏡頭中間：中間亮、外圍暗，像真的內視鏡
    g.globalCompositeOperation = 'soft-light';
    const lt = g.createRadialGradient(0, 0, 0, 0, 0, R);
    lt.addColorStop(0, 'rgba(255,240,225,.55)'); lt.addColorStop(.5, 'rgba(255,200,180,.15)'); lt.addColorStop(1, 'rgba(0,0,0,.6)');
    g.fillStyle = lt; g.fillRect(-R, -R, 2 * R, 2 * R);
    g.globalCompositeOperation = 'source-over';
    // 鏡頭光暈與暗角
    const vg = g.createRadialGradient(0, 0, R * .35, 0, 0, R);
    vg.addColorStop(0, 'rgba(255,240,220,.12)'); vg.addColorStop(.7, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.75)');
    g.fillStyle = vg; g.fillRect(-R, -R, 2 * R, 2 * R);
    // 暖色光源（鹵素燈的黃橘色）
    g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,170,90,.35)'; g.fillRect(-R, -R, 2 * R, 2 * R);
    g.globalCompositeOperation = 'source-over';
    // 光纖蜂巢紋
    if (!honey || honey.width !== Math.ceil(R * 2)) honey = makeHoney(R);
    g.globalAlpha = .22; g.drawImage(honey, -R, -R); g.globalAlpha = 1;
    // 撞到黏膜：一片紅
    if (red > 0) { g.fillStyle = `rgba(190,15,30,${red * .85})`; g.fillRect(-R, -R, 2 * R, 2 * R); }
    if (trans > 0) { g.fillStyle = `rgba(255,245,235,${Math.sin(trans * Math.PI) * .9})`; g.fillRect(-R, -R, 2 * R, 2 * R); }
    g.restore();
    // 外框＋方向刻痕
    g.save(); g.translate(cx + sh, cy + sh * .6);
    g.strokeStyle = '#2b2f33'; g.lineWidth = R * .05; g.beginPath(); g.arc(0, 0, R + R * .02, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#d9dee2'; g.beginPath(); g.moveTo(0, -R + R * .02); g.lineTo(-R * .03, -R - R * .05); g.lineTo(R * .03, -R - R * .05); g.fill();
    // 對準提示：中間的十字
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = Math.max(1, R * .006);
    g.beginPath(); g.arc(0, 0, R * .2, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
  // 各關的解剖構造（以洞口為原點，單位＝鏡頭半徑）——用漸層做出立體、濕潤的黏膜
  const hex2 = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (h, f) => { const [r, g2, b] = hex2(h); const m = f > 0 ? (c => c + (255 - c) * f) : (c => c * (1 + f)); return `rgb(${m(r) | 0},${m(g2) | 0},${m(b) | 0})`; };
  function drawLevel(i, k, t) {
    // 立體組織：亮面朝鏡頭中心、邊緣變暗，再加一點濕亮反光
    const tis = (x, y, rx, ry, base, rot = 0, glint = .5) => {
      g.save(); g.translate(x * k, y * k); g.rotate(rot);
      const gr = g.createRadialGradient(-rx * k * .3, -ry * k * .35, 0, 0, 0, Math.max(rx, ry) * k * 1.05);
      gr.addColorStop(0, mix(base, .28)); gr.addColorStop(.55, base); gr.addColorStop(1, mix(base, -.45));
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, rx * k, ry * k, 0, 0, 6.283); g.fill();
      if (tex) { g.save(); g.clip(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .55;
        g.drawImage(tex, -rx * k * 1.2, -ry * k * 1.2, rx * k * 2.4, ry * k * 2.4); g.restore(); }
      g.strokeStyle = 'rgba(255,235,225,.28)'; g.lineWidth = Math.max(1, Math.min(rx, ry) * k * .06);     // 邊緣受光
      g.beginPath(); g.ellipse(0, 0, rx * k * .94, ry * k * .94, 0, Math.PI * 1.05, Math.PI * 1.75); g.stroke();
      for (let q = 0; q < 3 && glint > 0; q++) {                                                         // 濕潤小亮點
        const qx = (-.2 + q * .22) * rx * k, qy = (-.25 + (q % 2) * .3) * ry * k, qr = Math.min(rx, ry) * k * .08;
        const qg = g.createRadialGradient(qx, qy, 0, qx, qy, qr); qg.addColorStop(0, `rgba(255,255,255,${glint * .8})`); qg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = qg; g.beginPath(); g.arc(qx, qy, qr, 0, 6.283); g.fill();
      }
      if (glint > 0) {
        const sx = -rx * k * .35, sy = -ry * k * .45, sr = Math.min(rx, ry) * k * .45;
        const sg = g.createRadialGradient(sx, sy, 0, sx, sy, sr);
        sg.addColorStop(0, `rgba(255,255,255,${glint})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = sg; g.beginPath(); g.ellipse(sx, sy, sr * 1.3, sr * .7, -.4, 0, 6.283); g.fill();
      }
      g.restore();
    };
    const hole = (rx, ry, x = 0, y = 0) => {      // 深處：越裡面越黑，邊緣有一圈暗紅陰影
      const gr = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, Math.max(rx, ry) * k * 1.25);
      gr.addColorStop(0, '#000'); gr.addColorStop(.45, '#0c0102'); gr.addColorStop(.75, 'rgba(55,6,10,.85)'); gr.addColorStop(1, 'rgba(90,15,20,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x * k, y * k, rx * k * 1.25, ry * k * 1.25, 0, 0, 6.283); g.fill();
      for (let q = 1; q <= 3; q++) {                    // 通道深處的皺褶
        const f = 1 - q * .22; g.strokeStyle = `rgba(150,40,45,${.35 - q * .08})`; g.lineWidth = Math.max(1, rx * k * .05);
        g.beginPath(); g.ellipse(x * k, (y + q * .015) * k, rx * k * f, ry * k * f, 0, Math.PI * .15, Math.PI * .85); g.stroke();
      }
    };
    const wet = (x1, y1, x2, y2, cx1, cy1, a = .35, w = .012) => {   // 濕亮的反光線
      g.strokeStyle = `rgba(255,250,245,${a})`; g.lineWidth = w * k; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x1 * k, y1 * k); g.quadraticCurveTo(cx1 * k, cy1 * k, x2 * k, y2 * k); g.stroke();
    };
    const mucus = (x1, y1, x2, y2, sag) => {      // 一條黏液絲
      g.strokeStyle = 'rgba(255,245,235,.28)'; g.lineWidth = .008 * k;
      g.beginPath(); g.moveTo(x1 * k, y1 * k); g.quadraticCurveTo((x1 + x2) / 2 * k, ((y1 + y2) / 2 + sag) * k, x2 * k, y2 * k); g.stroke();
    };
    if (i === 0) {          // 鼻子：左邊鼻中膈、右邊下鼻甲和中鼻甲，中間是往後走的黑色通道
      hole(.16, .4);
      tis(-.95, 0, .62, 1.5, '#e9968a', 0, .35);
      tis(0, 1.05, 1.0, .32, '#df857b', 0, .25);
      tis(.62, .5, .5, .36, '#dc7c72', -.15, .6);
      tis(.66, -.42, .38, .25, '#d8746b', .2, .55);
      tis(.95, .05, .3, .2, '#c96a62', 0, .2);
      wet(-.5, -.8, -.45, .7, -.38, 0, .3);
      wet(.3, .32, .75, .25, .5, .18, .4);
      mucus(-.18, -.2, .2, -.12, .12); mucus(-.2, .25, .25, .3, .08);
    } else if (i === 1) {   // 咽部：上面是軟顎，後咽壁一顆顆淋巴濾泡，往下是口咽通道
      tis(-.85, .15, .38, 1.0, '#d46d66', 0, .25); tis(.85, .15, .38, 1.0, '#d46d66', 0, .25);
      for (const d of decor) tis(d.x, d.y, d.r, d.r * .85, '#ea8c82', 0, .45);
      hole(.36, .26, 0, .16);
      tis(0, -.68, 1.05, .44, '#ef9f92', 0, .45);
      tis(0, -.3, .07, .14, '#f0a598', 0, .5);       // 懸壅垂尖端
      wet(-.6, -.42, .6, -.42, 0, -.24, .35);
      mucus(-.15, .05, .18, .1, .1);
    } else if (i === 2) {   // 喉部：舌根、會厭谷、會厭、兩側梨狀窩、杓狀軟骨，深處是聲門
      tis(0, -1.0, 1.15, .48, '#e3887e', 0, .3);
      g.fillStyle = 'rgba(60,8,12,.55)'; g.beginPath(); g.ellipse(0, -.55 * k, .5 * k, .08 * k, 0, 0, 6.283); g.fill();
      hole(.13, .2, -.56, .32); hole(.13, .2, .56, .32);
      hole(.24, .2, 0, .14);
      g.strokeStyle = 'rgba(245,240,232,.55)'; g.lineWidth = .022 * k;          // 深處隱約看到聲帶
      g.beginPath(); g.moveTo(-.02 * k, .02 * k); g.lineTo(-.1 * k, .26 * k); g.moveTo(.02 * k, .02 * k); g.lineTo(.1 * k, .26 * k); g.stroke();
      g.strokeStyle = '#e39a8e'; g.lineWidth = .07 * k; g.lineCap = 'round';     // 杓會厭皺襞
      g.beginPath(); g.moveTo(-.4 * k, -.18 * k); g.quadraticCurveTo(-.36 * k, .25 * k, -.2 * k, .44 * k); g.stroke();
      g.beginPath(); g.moveTo(.4 * k, -.18 * k); g.quadraticCurveTo(.36 * k, .25 * k, .2 * k, .44 * k); g.stroke();
      tis(-.19, .46, .12, .1, '#eda497', 0, .5); tis(.19, .46, .12, .1, '#eda497', 0, .5);
      const eg = g.createLinearGradient(0, -.5 * k, 0, -.05 * k);              // 會厭（像一片捲起來的葉子）
      eg.addColorStop(0, '#f8cdbf'); eg.addColorStop(1, '#df8f84');
      g.fillStyle = eg; g.beginPath(); g.moveTo(-.44 * k, -.12 * k);
      g.bezierCurveTo(-.4 * k, -.5 * k, .4 * k, -.5 * k, .44 * k, -.12 * k);
      g.bezierCurveTo(.25 * k, -.24 * k, -.25 * k, -.24 * k, -.44 * k, -.12 * k); g.fill();
      g.strokeStyle = 'rgba(255,244,236,.75)'; g.lineWidth = .014 * k;
      g.beginPath(); g.moveTo(-.4 * k, -.17 * k); g.bezierCurveTo(-.36 * k, -.46 * k, .36 * k, -.46 * k, .4 * k, -.17 * k); g.stroke();
      mucus(-.1, -.08, .12, -.05, .05);
    } else if (i === 3) {   // 聲帶：粉色假聲帶在外、珍珠白真聲帶 V 字形，聲門裡看得到氣管環
      const open = .72 + .28 * Math.sin(t * 1.6);        // 隨呼吸一開一合
      tis(0, -.78, .45, .17, '#f2b4a7', 0, .45);           // 會厭尖端
      tis(-.2, .45, .13, .11, '#eda497', 0, .5); tis(.2, .45, .13, .11, '#eda497', 0, .5);
      g.save(); g.beginPath(); g.moveTo(0, -.32 * k); g.lineTo(-.19 * open * k, .3 * k); g.lineTo(.19 * open * k, .3 * k); g.closePath();
      g.fillStyle = '#050102'; g.fill(); g.clip();
      for (let j = 1; j <= 4; j++) { g.strokeStyle = `rgba(240,220,210,${.12 + j * .04})`; g.lineWidth = .012 * k;
        g.beginPath(); g.ellipse(0, .2 * k, j * .06 * k, j * .035 * k, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }
      g.restore();
      g.lineCap = 'round';
      for (const sd of [-1, 1]) {
        g.strokeStyle = '#e59c90'; g.lineWidth = .075 * k;                       // 假聲帶
        g.beginPath(); g.moveTo(sd * .06 * k, -.34 * k); g.lineTo(sd * .33 * k, .34 * k); g.stroke();
        const cg = g.createLinearGradient(sd * .02 * k, -.3 * k, sd * .22 * k, .3 * k);   // 真聲帶：珍珠白
        cg.addColorStop(0, '#fffaf4'); cg.addColorStop(1, '#eee2d6');
        g.strokeStyle = cg; g.lineWidth = .055 * k;
        g.beginPath(); g.moveTo(sd * .015 * k, -.31 * k); g.lineTo(sd * .2 * open * k, .31 * k); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = .012 * k;
        g.beginPath(); g.moveTo(sd * .01 * k, -.28 * k); g.lineTo(sd * .19 * open * k, .27 * k); g.stroke();
      }
      mucus(-.12, -.05, .1, .02, .06);
    }
  }

  // ---------- 成功 ----------
  function win() {
    done = true; red = 0;
    env.chime([523, 659, 784, 1046, 1318], .12);
    if (env.isHost()) env.api.setState({ status: 'steer_done', round }).catch(() => { });
    $('scWin').classList.add('on');
    const c = $('scCap'), x = c.getContext('2d'); let p = 0;
    (function cap() {                       // EtCO2 波形
      if (!$('scWin').classList.contains('on')) return;
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < 6; i++) {
        const X = (p + i) % c.width, ph = (X % 180) / 180;
        const y = ph < .12 ? 140 : ph < .2 ? 140 - (ph - .12) / .08 * 100 : ph < .62 ? 40 - (ph - .2) * 20 : ph < .7 ? 32 + (ph - .62) / .08 * 108 : 140;
        x.fillStyle = '#ffd23f'; x.fillRect(X, y, 3, 3);
      }
      p = (p + 6) % c.width; requestAnimationFrame(cap);
    })();
    $('scGo').onclick = () => finish();
    setTimeout(() => addEventListener('keydown', goKey, true), 600);
  }
  function goKey(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); finish(); } }
  function finish() {
    removeEventListener('keydown', goKey, true); removeEventListener('keydown', onKey, true);
    running = false; if (unsubTaps) { unsubTaps(); unsubTaps = null; }
    $('scWin').classList.remove('on'); ov.classList.remove('on');
    if (env.isHost()) env.api.setState({ status: 'idle' }).catch(() => { });
    const r = resolveRun; resolveRun = null; r && r();
  }

  // ---------- 開始 ----------
  function run() {
    return new Promise(res => {
      resolveRun = res; done = false; spo2 = 99; red = 0; trans = 0; last = null; devices = 0;
      for (const k of KEYS) { E[k] = 0; shown[k] = 0; }
      round = 'scope' + Date.now().toString(36);
      size(); ov.classList.add('on');
      if (env.api && env.api.onTaps) unsubTaps = env.api.onTaps(round, onTaps);
      addEventListener('keydown', onKey, true);
      newLevel(0);
      running = true; t0 = lastT = performance.now(); requestAnimationFrame(frame);
    });
  }
  // ---------- 手機觀看版：照大螢幕送來的鏡頭位置畫 ----------
  const VT = { x: 0, y: 0, dp: 0, rd: 0, sp: 99, lv: -1 };
  let viewing = false;
  function viewShow() {
    if (viewing) return; viewing = true; done = false; ov.classList.add('on', 'mini'); $('scWin').classList.remove('on');
    size(); t0 = lastT = performance.now(); requestAnimationFrame(viewFrame);
  }
  function viewSet(sc, st) {
    if (!sc) return;
    if (sc.lv !== VT.lv) {
      newLevelLocal(sc.lv); cam.x = sc.x; cam.y = sc.y; depth = sc.dp;
      if (VT.lv >= 0) { trans = 1; }
    }
    Object.assign(VT, { x: sc.x, y: sc.y, dp: sc.dp, rd: sc.rd, sp: sc.sp, lv: sc.lv });
    base.x = sc.bx; base.y = sc.by;
  }
  function viewFrame(now) {
    if (!viewing) return;
    const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; const t = (now - t0) / 1000;
    const k = Math.min(1, dt * 3);
    cam.x += (VT.x - cam.x) * k; cam.y += (VT.y - cam.y) * k; depth += (VT.dp - depth) * k; red += (VT.rd - red) * Math.min(1, dt * 4); spo2 = VT.sp;
    if (trans > 0) trans = Math.max(0, trans - dt * 1.4);
    draw(t);
    $('scSp').textContent = Math.round(spo2); $('scSp').parentElement.classList.toggle('bad', spo2 < 90);
    $('scDp').style.width = Math.min(100, depth * 100) + '%';
    requestAnimationFrame(viewFrame);
  }
  function newLevelLocal(i) {
    decor = Array.from({ length: 16 }, () => { const a2 = Math.random() * 6.28, r2 = .35 + Math.random() * .55; return { x: Math.cos(a2) * r2 * 1.1, y: .1 + Math.sin(a2) * r2 * .8, r: .035 + Math.random() * .04 }; }).filter(d => Math.hypot(d.x, d.y - .16) > .42 && d.y > -.3);
    tex = makeTex();
    lv = Math.max(0, i | 0);
    vessels = Array.from({ length: 26 }, () => {
      const x = (Math.random() - .5) * 4, y = (Math.random() - .5) * 4, pts = [[x, y]];
      let ang = Math.random() * 6.28;
      for (let j = 0; j < 6; j++) { ang += (Math.random() - .5) * 1.2; const p = pts[pts.length - 1]; pts.push([p[0] + Math.cos(ang) * .12, p[1] + Math.sin(ang) * .12]); }
      return { pts, w: .004 + Math.random() * .006 };
    });
    bubbles = Array.from({ length: 10 }, () => ({ x: (Math.random() - .5) * 3, y: (Math.random() - .5) * 3, r: .01 + Math.random() * .03 }));
    $('scLv').textContent = `第 ${lv + 1} / ${LEVELS.length} 關：${LEVELS[lv].name}`;
  }
  function viewWin() { viewShow(); depth = 1; $('scWin').classList.add('on'); $('scGo').style.display = 'none'; }
  function viewHide() { viewing = false; VT.lv = -1; ov.classList.remove('on', 'mini'); $('scWin').classList.remove('on'); }

  window.__scopeDbg = () => ({ lv, depth, cam: { ...cam }, base: { ...base }, spo2, done });
  return { run, LEVELS, viewShow, viewSet, viewWin, viewHide, get viewing() { return viewing; } };
}

/* ---------- 插入 fiberscope 的進場動畫（全螢幕） ---------- */
export function scopeIntro(canvas, beep) {
  return new Promise(res => {
    const c2 = canvas.getContext('2d'), dp = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dp; canvas.height = innerHeight * dp; canvas.style.opacity = '1'; canvas.classList.add('on');
    const PW = 192, PH = 108, off = document.createElement('canvas'); off.width = PW; off.height = PH; const o = off.getContext('2d');
    const RR = (x, y, w, h, c) => { o.fillStyle = c; o.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const cl = v => Math.max(0, Math.min(1, v)), ez = v => v * v * (3 - 2 * v);
    const t0 = performance.now(), END = 4.0;
    const mouth = { x: 101, y: 40 };   // 鼻孔（經鼻插入）
    let beeped = false;
    (function frame(now) {
      const tt = (now - t0) / 1000;
      // 手術室背景
      RR(0, 0, PW, PH, '#1f4a3d'); for (let x = 0; x < PW; x += 16) RR(x, 0, 1, PH, '#24554a');
      RR(0, 70, PW, 38, '#2a584f');
      // 手術台＋病人（側面，臉朝上）
      RR(20, 62, 120, 8, '#5a6a72'); RR(22, 58, 116, 5, '#3a4a55');
      RR(30, 52, 70, 8, '#7fc3c9'); RR(30, 52, 70, 2, '#a6dbe0');              // 蓋被子的身體
      RR(98, 46, 26, 13, '#f1c7a0'); RR(118, 44, 8, 15, '#3a2a20');              // 頭＋頭髮
      RR(100, 41, 5, 6, '#f1c7a0'); RR(101, 40, 3, 2, '#e8b48d');                 // 鼻子
      RR(105, 47, 6, 2, '#b8706a');                                              // 嘴巴（閉著）
      RR(101, 40, 2, 1, '#4a0f14');                                              // 鼻孔
      RR(96, 50, 4, 6, '#f1c7a0');                                               // 下巴
      RR(118, 57, 18, 4, '#ffffff');                                             // 枕頭
      // fiberscope：拿在手上，管子慢慢伸進嘴巴
      const ins = ez(cl((tt - .5) / 1.6));
      const hx = 150 - ins * 22, hy = 14 + ins * 6;
      const tipX = 150 + (mouth.x - 150) * ins, tipY = 20 + (mouth.y - 20) * ins;
      o.strokeStyle = '#151515'; o.lineWidth = 2.2; o.lineCap = 'round';
      o.beginPath(); o.moveTo(hx, hy + 6); o.bezierCurveTo(hx - 4, hy + 18, tipX + 18, tipY - 22, tipX, tipY); o.stroke();
      o.strokeStyle = '#151515'; o.lineWidth = 1.6; o.beginPath(); o.moveTo(hx + 4, hy + 2); o.bezierCurveTo(hx + 26, hy - 2, 186, 30, 192, 40); o.stroke();
      RR(hx - 3, hy - 8, 8, 14, '#3b3f44'); RR(hx - 2, hy - 11, 6, 4, '#222'); RR(hx + 4, hy - 4, 3, 3, '#7af5ff');    // 把手＋目鏡
      RR(hx - 6, hy - 2, 5, 7, '#3a7fe0'); RR(hx + 5, hy + 1, 5, 6, '#3a7fe0');                                          // 藍手套
      if (tt > 2.05 && !beeped) { beeped = true; beep(660, .1, .05, 'sine'); setTimeout(() => beep(880, .14, .05, 'sine'), 140); }
      // 鏡頭推進嘴巴：放大＋圓形視野
      const zk = ez(cl((tt - 2.3) / 1.4)), zoom = 1 + zk * 6;
      const W = canvas.width, H = canvas.height, sc = Math.max(W / PW, H / PH) * zoom;
      const fx = PW / 2 + (mouth.x + 3 - PW / 2) * zk, fy = PH / 2 + (mouth.y + 1 - PH / 2) * zk;
      c2.imageSmoothingEnabled = false; c2.fillStyle = '#000'; c2.fillRect(0, 0, W, H);
      c2.drawImage(off, W / 2 - fx * sc, H / 2 - fy * sc, PW * sc, PH * sc);
      c2.textAlign = 'center'; c2.font = `900 ${Math.round(H * .05)}px "Noto Sans TC",sans-serif`;
      if (tt < 2.3) { c2.fillStyle = 'rgba(255,255,255,.9)'; c2.fillText('🔦 經鼻放入 Fiberscope……', W / 2, H * .9); }
      // 轉場：圓形視野收進來
      const iris = cl((tt - 2.9) / .9);
      if (iris > 0) {
        const R = Math.min(W, H) * .44, big = Math.hypot(W, H);
        c2.save(); c2.fillStyle = '#000'; c2.beginPath(); c2.rect(0, 0, W, H); c2.arc(W / 2, H / 2, big + (R - big) * ez(iris), 0, Math.PI * 2, true); c2.fill(); c2.restore();
        c2.fillStyle = `rgba(229,111,102,${iris * .9})`; c2.beginPath(); c2.arc(W / 2, H / 2, big + (R - big) * ez(iris), 0, Math.PI * 2); c2.fill();
      }
      if (tt < END) requestAnimationFrame(frame); else res();
    })(t0);
  });
}

function injectCss() {
  if (document.getElementById('scopeCss')) return;
  const s = document.createElement('style'); s.id = 'scopeCss';
  s.textContent = `
#scopeOv{position:fixed;inset:0;z-index:35;background:#000;display:none;color:#fff;font-family:"Noto Sans TC",sans-serif}
#scopeOv.on{display:block}
#scCv{position:absolute;inset:0;width:100%;height:100%}
.sc-top{position:absolute;top:14px;left:0;right:0;text-align:center;font-weight:900;font-size:clamp(20px,2.6vw,40px);text-shadow:0 2px 8px #000}
.sc-badge{background:#ffd23f;color:#111;border-radius:8px;padding:2px 10px;margin-right:12px;font-size:.7em;vertical-align:middle}
.sc-left{position:absolute;left:2vw;top:50%;transform:translateY(-50%);display:flex;gap:1vw;align-items:flex-end}
.sc-bar{display:flex;flex-direction:column;align-items:center;gap:6px}
.sc-bt{width:clamp(26px,3vw,48px);height:clamp(160px,38vh,380px);background:#111a22;border:2px solid #2b3658;border-radius:8px;position:relative;overflow:hidden}
.sc-bt i{position:absolute;left:0;right:0;bottom:0;height:0;background:linear-gradient(#7af5ff,#2f7de1);transition:height .1s}
.sc-bar[data-k="f"] .sc-bt i{background:linear-gradient(#ffe58f,#ff9f1c)}
.sc-bar.top .sc-bt{border-color:#ffd23f;box-shadow:0 0 18px rgba(255,210,63,.6)}
.sc-bl{font-weight:900;font-size:clamp(16px,2vw,30px)}
.sc-right{position:absolute;right:2.5vw;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:2.4vh;align-items:flex-end;font-family:"JetBrains Mono","Noto Sans TC",monospace}
.sc-spo2 i,.sc-depth i{display:block;font-style:normal;font-size:clamp(14px,1.4vw,22px);color:#9fb0c0;text-align:right}
.sc-spo2 b{font-size:clamp(46px,6vw,100px);color:#3fd6f2;line-height:1}
.sc-spo2.bad b{color:#ff5a6e;animation:scb .6s steps(1) infinite}
@keyframes scb{50%{opacity:.3}}
.sc-dt{width:clamp(140px,16vw,280px);height:18px;background:#111a22;border:2px solid #2b3658;border-radius:9px;overflow:hidden}
.sc-dt i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3ef08a,#ffd23f)}
.sc-ppl{font-size:clamp(14px,1.5vw,24px);color:#cfd8e1}
.sc-msg{position:absolute;left:0;right:0;bottom:7vh;text-align:center;font-weight:900;font-size:clamp(22px,3vw,48px);opacity:0;transition:opacity .3s;text-shadow:0 2px 10px #000}
.sc-msg.on{opacity:1}.sc-msg.bad{color:#ff8a96}
.sc-win{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:3vh;background:rgba(0,0,0,.72)}
.sc-win.on{display:flex}
.sc-win .t{font-size:clamp(50px,8vw,130px);font-weight:900;color:#3ef08a;text-shadow:0 0 30px rgba(62,240,138,.7);animation:scpop .6s cubic-bezier(.2,1.4,.4,1)}
@keyframes scpop{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}
.sc-win canvas{width:min(900px,80vw);height:auto;border:2px solid #333;border-radius:10px;background:#000}
#scopeOv.mini .sc-left,#scopeOv.mini .sc-ppl,#scopeOv.mini .sc-msg{display:none}
#scopeOv.mini .sc-top{font-size:13px;top:4px}
#scopeOv.mini .sc-right{right:6px;gap:4px}
#scopeOv.mini .sc-spo2 b{font-size:28px}
#scopeOv.mini .sc-spo2 i,#scopeOv.mini .sc-depth i{font-size:10px}
#scopeOv.mini .sc-dt{width:70px;height:8px}
#scopeOv.mini .sc-win .t{font-size:34px}
#scopeOv.mini .sc-win canvas{display:none}
`;
  document.head.appendChild(s);
}
