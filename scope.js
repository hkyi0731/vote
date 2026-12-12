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
      <div class="sc-ppl" id="scPpl">👆 0 人在點</div>
    </div>
    <div class="sc-msg" id="scMsg"></div>
    <div class="sc-win" id="scWin"><div class="t">🎉 插管成功！</div><canvas id="scCap" width="900" height="160"></canvas>
      <button class="gbtn" id="scGo">▶ 繼續</button></div>`;
  document.body.appendChild(ov);
  const cv = ov.querySelector('#scCv'), g = cv.getContext('2d');
  const $ = id => ov.querySelector('#' + id);

  function size() { const dp = window.devicePixelRatio || 1; cv.width = innerWidth * dp; cv.height = innerHeight * dp; }
  addEventListener('resize', size);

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
  let vessels = [], bubbles = [], t0 = 0, lastT = 0, lastBump = 0, lastCough = 0, round = '', lastPub = 0;
  const snap = () => ({ x: +cam.x.toFixed(3), y: +cam.y.toFixed(3), bx: +base.x.toFixed(3), by: +base.y.toFixed(3), lv, dp: +depth.toFixed(3), rd: +red.toFixed(2), sp: Math.round(spo2) });

  function newLevel(i) {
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
    for (const k of KEYS) { E[k] *= Math.exp(-dt / 1.1); shown[k] += (E[k] - shown[k]) * Math.min(1, dt * 8); }
    if (!done && trans <= 0) {
      const dirSum = E.u + E.d + E.l + E.r + 1e-6;
      const part = Math.min(1, dirSum / 10);                       // 點的人越多越快（有上限）
      cam.x += (E.r - E.l) / dirSum * part * .42 * dt;
      cam.y += (E.d - E.u) / dirSum * part * .42 * dt;
      const lim = 1.05; cam.x = Math.max(-lim, Math.min(lim, cam.x)); cam.y = Math.max(-lim, Math.min(lim, cam.y));
      const tg = target(t), px = tg.x - cam.x, py = tg.y - cam.y, dist = Math.hypot(px, py);
      const all = dirSum + E.f, fp = E.f / all * Math.min(1, E.f / 6);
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
    if (!done && env.pub && now - lastPub > 2000) { lastPub = now; env.pub(snap()); }
    draw(t);
    // HUD
    const mx = Math.max(6, ...KEYS.map(k => shown[k]));
    ov.querySelectorAll('.sc-bar').forEach(el => { const k = el.dataset.k; el.querySelector('i').style.height = Math.min(100, shown[k] / mx * 100) + '%'; el.classList.toggle('top', shown[k] >= mx * .999 && shown[k] > 1); });
    $('scSp').textContent = Math.round(spo2); $('scSp').parentElement.classList.toggle('bad', spo2 < 90);
    $('scDp').style.width = Math.min(100, depth * 100) + '%';
    $('scPpl').textContent = `👆 ${devices} 人在點`;
    requestAnimationFrame(frame);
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
    // 血管
    g.save(); g.translate(ox, oy); g.lineCap = 'round';
    for (const v of vessels) { g.strokeStyle = 'rgba(150,20,35,.38)'; g.lineWidth = v.w * k; g.beginPath(); v.pts.forEach((p, i) => i ? g.lineTo(p[0] * k, p[1] * k) : g.moveTo(p[0] * k, p[1] * k)); g.stroke(); }
    drawLevel(lv, k, t);
    for (const b of bubbles) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(b.x * k, b.y * k, b.r * k, 0, 6.28); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc((b.x - b.r * .3) * k, (b.y - b.r * .3) * k, b.r * k * .3, 0, 6.28); g.fill(); }
    g.restore();
    // 鏡頭光暈與暗角
    const vg = g.createRadialGradient(0, 0, R * .35, 0, 0, R);
    vg.addColorStop(0, 'rgba(255,240,220,.12)'); vg.addColorStop(.7, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.75)');
    g.fillStyle = vg; g.fillRect(-R, -R, 2 * R, 2 * R);
    // 光纖蜂巢紋
    g.fillStyle = 'rgba(0,0,0,.07)'; const st = Math.max(4, R / 70);
    for (let y = -R; y < R; y += st) for (let x = -R + ((y / st) % 2) * st / 2; x < R; x += st) g.fillRect(x, y, st * .35, st * .35);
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
  // 各關的解剖構造（以洞口為原點，單位＝鏡頭半徑）
  function drawLevel(i, k, t) {
    const E2 = (x, y, rx, ry, col, rot = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x * k, y * k, rx * k, ry * k, rot, 0, 6.283); g.fill(); };
    const hole = (rx, ry, x = 0, y = 0) => {
      const gr = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, Math.max(rx, ry) * k);
      gr.addColorStop(0, '#050102'); gr.addColorStop(.7, '#1d0306'); gr.addColorStop(1, 'rgba(60,8,12,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x * k, y * k, rx * k, ry * k, 0, 0, 6.283); g.fill();
    };
    if (i === 0) {          // 鼻子：左邊是平平的鼻中膈，右邊是一顆顆鼻甲，中間一條縫
      hole(.14, .34);
      E2(-.75, 0, .55, 1.3, '#f0a497'); E2(-.42, 0, .2, 1.1, 'rgba(255,200,185,.45)');               // 鼻中膈
      E2(.52, .42, .42, .3, '#e6857a'); E2(.46, .38, .3, .2, '#f09a8e');                              // 下鼻甲
      E2(.6, -.32, .32, .22, '#e27e74'); E2(.55, -.35, .22, .14, '#ee968a');                         // 中鼻甲
      E2(0, .62, .5, .14, 'rgba(255,255,255,.18)');                                                   // 鼻涕反光
    } else if (i === 1) {   // 咽部：上方是軟顎的弧，後咽壁有淋巴顆粒，往下的通道
      hole(.34, .24, 0, .12);
      g.fillStyle = '#f2a99c'; g.beginPath(); g.ellipse(0, -.55 * k, .9 * k, .38 * k, 0, 0, Math.PI); g.fill();   // 軟顎
      g.strokeStyle = '#c96a62'; g.lineWidth = .02 * k; g.beginPath(); g.ellipse(0, -.55 * k, .9 * k, .38 * k, 0, .2, Math.PI - .2); g.stroke();
      for (const [x, y] of [[-.5, .2], [-.35, .45], [.42, .3], [.55, .05], [-.6, -.05], [.25, .55]]) E2(x, y, .06, .05, 'rgba(240,150,140,.9)');
    } else if (i === 2) {   // 喉部：上方一片弧形的會厭，下面是黑洞
      hole(.3, .2, 0, .08);
      g.fillStyle = '#f5b9aa'; g.beginPath(); g.moveTo(-.42 * k, -.05 * k);
      g.quadraticCurveTo(0, -.55 * k, .42 * k, -.05 * k); g.quadraticCurveTo(0, -.22 * k, -.42 * k, -.05 * k); g.fill();
      g.strokeStyle = '#c46c64'; g.lineWidth = .02 * k; g.beginPath(); g.moveTo(-.42 * k, -.05 * k); g.quadraticCurveTo(0, -.55 * k, .42 * k, -.05 * k); g.stroke();
      E2(-.3, .38, .16, .1, '#e9988c'); E2(.3, .38, .16, .1, '#e9988c');
    } else if (i === 3) {   // 聲帶：倒 V 的白色聲帶，中間三角形聲門
      const open = .75 + .25 * Math.sin(t * 1.6);       // 聲門一開一合（呼吸）
      g.fillStyle = '#070103'; g.beginPath(); g.moveTo(0, -.3 * k); g.lineTo(-.17 * open * k, .28 * k); g.lineTo(.17 * open * k, .28 * k); g.closePath(); g.fill();
      g.strokeStyle = '#f6f1ea'; g.lineWidth = .06 * k; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-.02 * k, -.3 * k); g.lineTo(-.2 * open * k, .3 * k); g.stroke();
      g.beginPath(); g.moveTo(.02 * k, -.3 * k); g.lineTo(.2 * open * k, .3 * k); g.stroke();
      g.strokeStyle = '#e7a59a'; g.lineWidth = .05 * k;
      g.beginPath(); g.moveTo(-.06 * k, -.32 * k); g.lineTo(-.3 * k, .32 * k); g.stroke();
      g.beginPath(); g.moveTo(.06 * k, -.32 * k); g.lineTo(.3 * k, .32 * k); g.stroke();
      E2(-.2, .42, .11, .09, '#efa597'); E2(.2, .42, .11, .09, '#efa597');
      g.fillStyle = '#f5b9aa'; g.beginPath(); g.ellipse(0, -.62 * k, .4 * k, .14 * k, 0, Math.PI, 0); g.fill();
    } else if (i === 99) {  // （舊的氣管關，保留不用）
      for (let j = 5; j >= 1; j--) {
        const rr = j * .17;
        g.strokeStyle = `rgba(250,232,220,${.25 + .12 * (6 - j)})`; g.lineWidth = .035 * k;
        g.beginPath(); g.ellipse(0, 0, rr * k, rr * .92 * k, 0, Math.PI * .92, Math.PI * 2.08); g.stroke();
      }
      hole(.16, .15);
      if (depth > .35) {      // 隆突：分成左右兩個洞
        const a = Math.min(1, (depth - .35) / .4);
        g.fillStyle = `rgba(240,170,155,${a})`; g.beginPath(); g.ellipse(0, 0, .025 * k, .12 * k, 0, 0, 6.283); g.fill();
        g.fillStyle = `rgba(5,1,2,${a})`; g.beginPath(); g.ellipse(-.07 * k, .01 * k, .05 * k, .09 * k, 0, 0, 6.283); g.fill();
        g.beginPath(); g.ellipse(.07 * k, .01 * k, .05 * k, .09 * k, 0, 0, 6.283); g.fill();
      }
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
    const k = Math.min(1, dt * 1.6);
    cam.x += (VT.x - cam.x) * k; cam.y += (VT.y - cam.y) * k; depth += (VT.dp - depth) * k; red += (VT.rd - red) * Math.min(1, dt * 4); spo2 = VT.sp;
    if (trans > 0) trans = Math.max(0, trans - dt * 1.4);
    draw(t);
    $('scSp').textContent = Math.round(spo2); $('scSp').parentElement.classList.toggle('bad', spo2 < 90);
    $('scDp').style.width = Math.min(100, depth * 100) + '%';
    requestAnimationFrame(viewFrame);
  }
  function newLevelLocal(i) {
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
