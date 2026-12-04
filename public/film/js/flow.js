// 万物有声 · js/flow.js — 流场 / 乘风者 / 花瓣
// 技术来源: 抖音 @慕云 Verse「Be wind, my friend 请别伤春悲秋，生命辽阔，你要乘风雄赳赳」
//   矢量流场笔触 · 色域迁移(蓝→沙→绿) · 行者尾迹犁出峡谷 · 尾流爆成花瓣
(function (root) {
  'use strict';
  const { sstep, ssstep, clamp, lerp } = OM;

  // ───────────────────── 确定性值噪声 ─────────────────────
  function h2(x, y, s) {
    let n = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 1442695041;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, s) => 0.55 * noise(x, y, s) + 0.28 * noise(x * 2.03, y * 2.03, s + 7) + 0.17 * noise(x * 4.07, y * 4.07, s + 19);

  // 场角: 双八度噪声 → 一条会呼吸的流
  function fieldAng(x, y, tau) {
    const S = 0.00135, a = fbm(x * S, y * S, 11);
    const b = fbm(x * S * 0.42 + 3.1, y * S * 0.42 - 1.7, 29);
    return (a * 1.5 + b * 0.9 + 0.22 * Math.sin(tau * 0.35 + y * 0.0016)) * Math.PI * 2.6;
  }

  // ───────────────────── 构建笔触种子 ─────────────────────
  function build(W, H, { count = 1600, seed = 5 } = {}) {
    const R = ART.mulberry(seed * 104729 + 7);
    const st = [];
    for (let i = 0; i < count; i++) {
      st.push({
        x0: R() * W * 1.18 - W * 0.09,
        y0: R() * H * 1.10 - H * 0.05,
        sp: 60 + R() * 190,          // 行进速度
        len: 7 + Math.floor(R() * 14),
        w: 0.7 + R() * 1.5,
        a: 0.30 + R() * 0.62,
        ph: R() * 6.28,
        jitter: R() * 2 - 1,
      });
    }
    return { st, W, H, count };
  }

  // ───────────────────── 色域关键帧 ─────────────────────
  // 笔触分上下两色: 上带与下带的对比色不同 —— 沙区必须是深褐笔触, 不是白
  const KEYS = [
    { k: 0.00, top: [26, 54, 208], bot: [10, 32, 132], stT: [208, 224, 255], stB: [186, 208, 255] },
    { k: 0.16, top: [26, 54, 208], bot: [124, 106, 156], stT: [214, 230, 255], stB: [104, 84, 128] },
    { k: 0.34, top: [26, 54, 208], bot: [232, 200, 132], stT: [216, 232, 255], stB: [148, 96, 32] },
    { k: 0.62, top: [58, 210, 88], bot: [230, 196, 130], stT: [234, 255, 240], stB: [182, 130, 56] },
    { k: 1.00, top: [70, 226, 92], bot: [46, 192, 74], stT: [242, 255, 246], stB: [226, 252, 230] },
  ];
  function pal(k) {
    k = clamp(k, 0, 1);
    for (let i = 1; i < KEYS.length; i++) {
      if (k <= KEYS[i].k) {
        const u = (k - KEYS[i - 1].k) / (KEYS[i].k - KEYS[i - 1].k);
        const A = KEYS[i - 1], B = KEYS[i], m = (a, b) => a + (b - a) * u;
        const mix3 = (a, b) => [m(a[0], b[0]), m(a[1], b[1]), m(a[2], b[2])];
        return { top: mix3(A.top, B.top), bot: mix3(A.bot, B.bot), stT: mix3(A.stT, B.stT), stB: mix3(A.stB, B.stB) };
      }
    }
    const Z = KEYS[KEYS.length - 1];
    return { top: Z.top, bot: Z.bot, stT: Z.stT, stB: Z.stB };
  }
  // 上下色带的波状分界 (draw 与 drawGround 必须用同一条, 否则笔触颜色与底色错位)
  function boundY(k, t, H, x) {
    const b = H * (0.30 + 0.52 * clamp(k * 1.25));
    return b + Math.sin(x * 0.0042 + t * 0.5) * 26 + Math.sin(x * 0.011 - t * 0.31) * 13;
  }

  // 乘风者的航迹: 纯函数 —— 给 t 得位置与朝向
  function agent(t, T, W, H) {
    const k = ease.smoother(clamp((t - T.enter) / (T.exit - T.enter)));
    const x = lerp(W * 0.10, W * 1.06, k);
    const y = H * 0.56 + Math.sin((t - T.enter) * 0.85) * 132 - Math.sin((t - T.enter) * 1.9) * 34;
    const dx = (ease.smoother(clamp((t - T.enter + 0.05) / (T.exit - T.enter))) - k) * (W * 0.96) / 0.05;
    const dy = (Math.cos((t - T.enter) * 0.85) * 132 * 0.85 - Math.cos((t - T.enter) * 1.9) * 34 * 1.9);
    return { x, y, ang: Math.atan2(dy, dx), k };
  }
  // 航迹在 x 处的 y —— 用于犁出峡谷
  function agentYAt(x, T, W, H) {
    const k = clamp((x - W * 0.10) / (W * 0.96));
    const t = T.enter + k * (T.exit - T.enter);
    return H * 0.56 + Math.sin((t - T.enter) * 0.85) * 132 - Math.sin((t - T.enter) * 1.9) * 34;
  }

  // ───────────────────── 绘制背景色域 ─────────────────────
  function drawGround(g, W, H, k, t) {
    const P = pal(k);
    g.fillStyle = `rgb(${P.top[0] | 0},${P.top[1] | 0},${P.top[2] | 0})`;
    g.fillRect(0, 0, W, H);
    // 下色带的波状边界
    g.save();
    g.beginPath(); g.moveTo(-20, H + 40); g.lineTo(-20, boundY(k, t, H, -20));
    for (let x = -20; x <= W + 20; x += 24) g.lineTo(x, boundY(k, t, H, x));
    g.lineTo(W + 20, H + 40); g.closePath();
    g.fillStyle = `rgb(${P.bot[0] | 0},${P.bot[1] | 0},${P.bot[2] | 0})`;
    g.fill();
    g.restore();
  }

  // ───────────────────── 绘制流场 ─────────────────────
  // o: { alpha, k, tau, trail(on/off), trailW, agent }
  function draw(g, fl, t, o) {
    const W = fl.W, H = fl.H, P = pal(o.k);
    const ag = o.agent;
    const tau = o.tau == null ? t : o.tau;
    const trailOn = o.trail !== false && ag;
    g.save();
    g.lineCap = 'round';
    for (let i = 0; i < fl.count; i++) {
      const s = fl.st[i];
      // 种子随流场缓慢迁徙 → 整片"在动"
      const a0 = fieldAng(s.x0, s.y0, tau);
      let x = s.x0 + Math.cos(a0) * s.sp * 0.55 + Math.sin(tau * 0.4 + s.ph) * 26;
      let y = s.y0 + Math.sin(a0) * s.sp * 0.45 + Math.cos(tau * 0.33 + s.ph) * 20 + (1 - o.k) * (1 - o.k) * 0;
      // 尾迹犁谷: 行者身后推开笔触, 形成一道峡谷
      if (trailOn && x < ag.x && x > ag.x - W * 0.62) {
        const behind = clamp((ag.x - x) / (W * 0.62), 0, 1);
        const corridor = (54 + 300 * Math.pow(behind, 0.65)) * (o.trailW || 1);
        const ay = agentYAt(x, o.T, W, H);
        const dy = y - ay;
        if (Math.abs(dy) < corridor) {
          const push = (corridor - Math.abs(dy)) * 0.92;
          y += Math.sign(dy || 1) * push;
        }
      }
      // 沿场积分成一条笔触
      const n = s.len;
      const step = 8.2;
      // 笔触颜色按它落在哪条色带里选: 沙区是深褐, 蓝区/绿区是浅白
      const bt = boundY(o.k, t, H, x);
      const w2 = clamp((y - bt + 70) / 140, 0, 1);
      const sc = w2 < 0.5
        ? [lerp(P.stT[0], P.stB[0], w2 * 2), lerp(P.stT[1], P.stB[1], w2 * 2), lerp(P.stT[2], P.stB[2], w2 * 2)]
        : P.stB;
      g.globalAlpha = s.a * o.alpha;
      g.lineWidth = s.w;
      g.strokeStyle = `rgb(${sc[0] | 0},${sc[1] | 0},${sc[2] | 0})`;
      g.beginPath(); g.moveTo(x, y);
      let px = x, py = y;
      for (let j = 0; j < n; j++) {
        const an = fieldAng(px, py, tau + j * 0.012);
        px += Math.cos(an) * step;
        py += Math.sin(an) * step;
        g.lineTo(px, py);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    g.restore();
  }

  // ───────────────────── 花瓣 ─────────────────────
  // 尾流爆出的花瓣: n 片沿行者航迹依次绽放, 末段向卡片矩形收束 (承接到下一拍)
  // o: { p0, p1, conv, cx, cy, cw, ch, n, alpha }
  function petals(g, t, T, W, H, o) {
    const R = ART.mulberry(90210);
    const n = o.n || 210;
    if (t < o.p0) return;
    const conv = o.conv == null ? 1e9 : o.conv;
    const cxp = o.cx == null ? W * 0.5 : o.cx, cyp = o.cy == null ? H * 0.5 : o.cy;
    const cwd = o.cw || 460, chd = o.ch || 640;
    const cols = ['#ff8fb0', '#ffe08a', '#ffffff', '#b7f0ff', '#ff6b9d', '#c8f56a'];
    g.save();
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const bt = o.p0 + u * (o.p1 - o.p0);                 // 绽放时刻
      const life = clamp((t - bt) / 1.5, 0, 1);
      if (life <= 0) continue;
      const ax = lerp(W * 0.10, W * 1.02, ease.smoother(clamp(u * 1.04)));
      const ay = agentYAt(ax, T, W, H);
      const a0 = fieldAng(ax, ay, t);
      const spread = sstep(0, 1, life) * (80 + u * 340);
      const th = a0 * 0.4 + u * 12.9 + R() * 6.28;
      let x = ax + Math.cos(th) * spread * (0.7 + R() * 0.9);
      let y = ay + Math.sin(th) * spread * (0.5 + R() * 0.8);
      let sz = (8 + R() * 15) * (0.45 + life * 1.0);
      let fade = life < 0.18 ? life / 0.18 : 1 - Math.pow((life - 0.18) / 0.82, 2.1);
      // 收束: 全部花瓣向卡片矩形掉头, 边飞边缩小消失 —— 卡片就是从这团花里长出来的
      const cv = sstep(conv - 0.55, conv + 0.85, t);
      if (cv > 0) {
        const tx = cxp + (R() * 2 - 1) * cwd * 0.46;
        const ty = cyp + (R() * 2 - 1) * chd * 0.46;
        x = lerp(x, tx, cv); y = lerp(y, ty, cv);
        sz *= (1 - 0.75 * cv);
        fade *= (1 - cv);
      }
      g.globalAlpha = clamp(fade * (o.alpha == null ? 1 : o.alpha), 0, 1);
      g.fillStyle = cols[i % cols.length];
      g.save(); g.translate(x, y); g.rotate(th + life * 3 + R());
      g.beginPath(); g.ellipse(0, 0, sz * 0.46, sz, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    g.globalAlpha = 1; g.restore();
  }

  // ───────────────────── 乘风者本体 ─────────────────────
  function drawAgent(g, ag, t, o) {
    if (!ag) return;
    const s = o.scale || 1;
    g.save();
    g.translate(ag.x, ag.y); g.rotate(ag.ang);
    g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    // 光晕
    g.beginPath(); g.arc(6 * s, 0, 58 * s, 0, Math.PI * 2);
    const rg = g.createRadialGradient(6 * s, 0, 0, 6 * s, 0, 58 * s);
    rg.addColorStop(0, 'rgba(255,255,255,.62)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fill();
    // 纸鸢状箭头
    g.beginPath();
    g.moveTo(38 * s, 0); g.lineTo(-24 * s, -19 * s); g.lineTo(-12 * s, 0); g.lineTo(-24 * s, 19 * s);
    g.closePath();
    g.fillStyle = '#ffffff'; g.fill();
    g.strokeStyle = 'rgba(16,18,28,.45)'; g.lineWidth = 1.6; g.stroke();
    g.restore();
  }

  root.FLOW = { build, draw, drawGround, pal, boundY, agent, agentYAt, petals, drawAgent, fieldAng, noise, fbm };
})(window);
