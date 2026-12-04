// 万物有声 · js/art.js — 光栅卡/全息箔卡 生成与合成
// 技术来源: 抖音 @肖.Visual「宝藏Skill｜手把手教你做3D全息动态交互闪卡」
//   多层视差(border/ground/artwork/text 各在不同 Depth) + 轮廓辉光 + 箔膜流光(iridescent sheen)
//   色差错版(riso/chromatic misregistration)来自原作海报的丝网印语言
(function (root) {
  'use strict';

  // ───────────────────────── 配色: 「当植物编织成乐器」三色套系 ─────────────────────────
  const SERIES = {
    sax: {
      name: 'sax', cn: '<萨克斯>', en: 'SAXOPHONE', cls: 'BRASS<管乐器>',
      ground: '#f0c24b', ground2: '#e8b23a', ink: '#8a5a12', art: '#c8412e',
      petals: ['#e8654a', '#f5a03c', '#fbe08a', '#d94f3d'],
      foilTint: '#ffd76a',
    },
    harp: {
      name: 'harp', cn: '<竖琴>', en: 'HARP', cls: 'WESTERN<西洋乐器>',
      ground: '#ef6a71', ground2: '#e85a68', ink: '#7d2230', art: '#c8306a',
      petals: ['#f79ab8', '#fbe08a', '#9fe07a', '#ff8fb0'],
      foilTint: '#ff9ec0',
    },
    horn: {
      name: 'horn', cn: '<长号>', en: 'ORCHESTRAL', cls: 'BRASS<管乐器>',
      ground: '#8e9ae6', ground2: '#7e8ade', ink: '#2f3676', art: '#3fbf9a',
      petals: ['#fbe08a', '#9fe07a', '#cfe86a', '#ffe08a'],
      foilTint: '#b9c2ff',
    },
  };

  // ───────────────────────── 通用工具 ─────────────────────────
  function cv(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // 五瓣小花
  function flower(g, x, y, r, n, col, rot0) {
    g.save(); g.translate(x, y); g.rotate(rot0 || 0);
    g.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const th = i / n * Math.PI * 2;
      g.save(); g.rotate(th);
      g.beginPath();
      g.ellipse(0, -r * 0.62, r * 0.36, r * 0.62, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.beginPath(); g.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,252,235,.92)'; g.fill();
    g.restore();
  }

  // 叶
  function leaf(g, x, y, len, wid, rot, col) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = col;
    g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(wid, -len * 0.42, 0, -len);
    g.quadraticCurveTo(-wid, -len * 0.42, 0, 0);
    g.fill(); g.restore();
  }

  // 三次贝塞尔上的一点 (u=0..1) —— 给"沿曲线缠绕"用
  function bezPt(x0, y0, x1, y1, x2, y2, x3, y3, u) {
    const v = 1 - u;
    return [v * v * v * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3,
            v * v * v * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3];
  }

  // ───────────────────────── 三件「植物编织乐器」主体 ─────────────────────────
  function drawSax(g, W, H, P) {
    const x0 = W * 0.42, y0 = H * 0.20;
    // 管身: 五股细藤编成一条 S 形 —— 一根粗管读起来只是"一条线", 编起来才有植物的密
    const C1 = [x0 + W * 0.20, y0 + H * 0.10, x0 - W * 0.16, y0 + H * 0.26, x0 + W * 0.06, y0 + H * 0.34];
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const off = (i - 2) * W * 0.017;
      g.strokeStyle = i % 2 ? P.petals[i % P.petals.length] : P.art;
      g.lineWidth = W * 0.0105;
      g.globalAlpha = 0.96 - Math.abs(i - 2) * 0.13;
      g.beginPath(); g.moveTo(x0 + off * 0.4, y0 + off * 0.3);
      g.bezierCurveTo(C1[0] + off, C1[1] + off * 0.2, C1[2] + off, C1[3] - off * 0.2,
                      C1[4] + off * 0.4, C1[5]);
      g.stroke();
    }
    g.globalAlpha = 1;
    // 藤条横向缠绕: 沿主曲线每 1/10 一道 (贴着管身缠, 不是散成花瓣)
    for (let s = 1; s <= 10; s++) {
      const p = bezPt(x0, y0, C1[0], C1[1], C1[2], C1[3], C1[4], C1[5], s / 11);
      g.strokeStyle = P.petals[s % P.petals.length];
      g.lineWidth = W * 0.0072;
      g.beginPath();
      g.moveTo(p[0] - W * 0.029, p[1] + W * 0.010);
      g.quadraticCurveTo(p[0], p[1] - W * 0.017, p[0] + W * 0.029, p[1] + W * 0.010);
      g.stroke();
    }
    // 喇叭口
    g.beginPath();
    g.moveTo(x0 + W * 0.06, y0 + H * 0.33);
    g.bezierCurveTo(x0 + W * 0.30, y0 + H * 0.38, x0 + W * 0.30, y0 + H * 0.50, x0 + W * 0.14, y0 + H * 0.50);
    g.lineTo(x0 + W * 0.12, y0 + H * 0.31);
    g.closePath(); g.fillStyle = P.art; g.fill();
    g.strokeStyle = P.petals[0]; g.lineWidth = W * 0.009; g.stroke();
    g.restore();
    // 喇叭花被
    flower(g, x0 + W * 0.20, y0 + H * 0.44, W * 0.085, 6, P.petals[0], 0.3);
    flower(g, x0 + W * 0.05, y0 + H * 0.45, W * 0.055, 5, P.petals[1], 0.9);
    flower(g, x0 + W * 0.235, y0 + H * 0.425, W * 0.042, 5, P.petals[3], 1.9);
    // 藤上的叶与花 (加密: 卡面的"密"是精细感的来源)
    leaf(g, x0 + W * 0.13, y0 + H * 0.13, H * 0.14, W * 0.055, -0.5, P.petals[2]);
    leaf(g, x0 - W * 0.05, y0 + H * 0.27, H * 0.12, W * 0.048, 2.2, P.petals[3]);
    leaf(g, x0 + W * 0.19, y0 + H * 0.30, H * 0.075, W * 0.030, 0.7, P.petals[1]);
    leaf(g, x0 - W * 0.10, y0 + H * 0.16, H * 0.085, W * 0.034, 3.4, P.petals[0]);
    flower(g, x0 + W * 0.16, y0 + H * 0.20, W * 0.048, 5, P.petals[3], 1.4);
    flower(g, x0 - W * 0.08, y0 + H * 0.36, W * 0.040, 5, P.petals[1], 0.2);
    flower(g, x0 + W * 0.02, y0 + H * 0.285, W * 0.030, 5, P.petals[2], 2.6);
    flower(g, x0 + W * 0.10, y0 + H * 0.055, W * 0.026, 5, P.petals[0], 0.8);
  }

  function drawHarp(g, W, H, P) {
    const cx = W * 0.48, top = H * 0.24, base = H * 0.72;
    // 琴框: 三条藤
    g.save(); g.lineCap = 'round'; g.strokeStyle = P.art; g.lineWidth = W * 0.045;
    g.beginPath(); g.moveTo(cx - W * 0.24, base); g.quadraticCurveTo(cx - W * 0.30, top + H * 0.10, cx, top); g.stroke();
    g.lineWidth = W * 0.038;
    g.beginPath(); g.moveTo(cx + W * 0.26, base); g.quadraticCurveTo(cx + W * 0.22, top + H * 0.22, cx + W * 0.02, top + H * 0.02); g.stroke();
    g.lineWidth = W * 0.030; g.strokeStyle = P.petals[2];
    g.beginPath(); g.moveTo(cx - W * 0.24, base); g.lineTo(cx + W * 0.26, base); g.stroke();
    g.restore();
    // 弦
    g.save(); g.strokeStyle = 'rgba(255,253,240,.72)'; g.lineWidth = 1.6;
    for (let i = 1; i <= 9; i++) {
      const k = i / 10;
      const sx = cx - W * 0.24 + (W * 0.50) * k;
      const sx2 = cx - W * 0.02 + (W * 0.28) * k;
      const sy = base - (H * 0.46) * k * 0.98;
      g.beginPath(); g.moveTo(sx, base); g.lineTo(sx2, top + H * 0.06 + (base - top - H * 0.06) * (1 - k) * 0.0); g.stroke();
    }
    g.restore();
    // 花与叶
    flower(g, cx - W * 0.02, top + H * 0.01, W * 0.090, 6, P.petals[0], 0.2);
    flower(g, cx + W * 0.10, top + H * 0.09, W * 0.055, 5, P.petals[1], 1.1);
    leaf(g, cx - W * 0.19, base - H * 0.12, H * 0.14, W * 0.05, -2.4, P.petals[2]);
    leaf(g, cx + W * 0.20, base - H * 0.16, H * 0.12, W * 0.045, -0.7, P.petals[3]);
    flower(g, cx - W * 0.20, base - H * 0.03, W * 0.050, 5, P.petals[3], 0.5);
    flower(g, cx + W * 0.22, base - H * 0.05, W * 0.045, 5, P.petals[0], 1.8);
  }

  function drawHorn(g, W, H, P) {
    const x0 = W * 0.24, y0 = H * 0.30, len = W * 0.52;
    // 长号管: 锥形
    g.save(); g.lineCap = 'round';
    const grad = g.createLinearGradient(x0, y0, x0 + len, y0 + H * 0.10);
    grad.addColorStop(0, P.art); grad.addColorStop(1, P.petals[0]);
    g.strokeStyle = grad;
    g.lineWidth = W * 0.085; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + len, y0 + H * 0.06); g.stroke();
    g.restore();
    // 喇叭口
    g.save(); g.fillStyle = P.petals[0];
    g.beginPath();
    g.ellipse(x0 + len + W * 0.045, y0 + H * 0.062, W * 0.075, H * 0.085, 0.08, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = P.art; g.beginPath();
    g.ellipse(x0 + len + W * 0.045, y0 + H * 0.062, W * 0.042, H * 0.050, 0.08, 0, Math.PI * 2);
    g.fill(); g.restore();
    // 卷曲的蕨
    g.save(); g.strokeStyle = P.petals[2]; g.lineWidth = W * 0.026; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const u = i / 60, th = u * Math.PI * 2.6, r = W * 0.085 * (1 - u * 0.72);
      const px = x0 + W * 0.05 + Math.cos(th) * r, py = y0 + H * 0.09 + Math.sin(th) * r;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.stroke(); g.restore();
    // 花
    flower(g, x0 + len + W * 0.05, y0 + H * 0.00, W * 0.075, 6, P.petals[1], 0.6);
    flower(g, x0 + W * 0.18, y0 - H * 0.05, W * 0.045, 5, P.petals[3], 1.4);
    leaf(g, x0 + W * 0.10, y0 + H * 0.03, H * 0.13, W * 0.05, 1.9, P.petals[2]);
    leaf(g, x0 + W * 0.38, y0 + H * 0.10, H * 0.12, W * 0.045, 1.2, P.petals[3]);
    flower(g, x0 + W * 0.30, y0 + H * 0.15, W * 0.042, 5, P.petals[0], 0.9);
  }

  // ───────────────────────── 卡片分层构建 ─────────────────────────
  // 每层是一个离屏 canvas, 带自己的 depth(视差系数) —— 这就是 V1 的 Depth 滑块
  const CW = 620, CH = 870, SS = 2;                    // 卡面尺寸 + 超采样
  const LAYERS = [
    { key: 'border', depth: 0.00, inset: 0 },           // 箔膜边框: 视差 0 (贴合卡片边缘)
    { key: 'ground', depth: 0.16, inset: 34 },          // 底色平面 + 光晕圆
    { key: 'art', depth: 0.34, inset: 52 },             // 主体物(植物乐器)
    { key: 'type', depth: 0.50, inset: 40 },            // 文字信息
  ];

  const CN = '"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  const LAT = '"Inter","Archivo",system-ui,sans-serif';
  const MONO = '"GeistMono",ui-monospace,monospace';
  const SERIF = '"InstrumentSerif",Georgia,serif';

  function build(kind) {
    const P = SERIES[kind];
    const w = CW * SS, h = CH * SS;
    const out = { kind, P, w: CW, h: CH, layers: [], rand: mulberry(kind.length * 7919 + 13) };

    // — 0 border: 全息箔边 —
    {
      const c = cv(w, h), g = c.getContext('2d');
      g.scale(SS, SS);
      // 外框
      g.fillStyle = '#ffffff';
      roundRect(g, 0, 0, CW, CH, 26); g.fill();
      // 内圈留白(镂空)
      g.globalCompositeOperation = 'destination-out';
      roundRect(g, 9, 9, CW - 18, CH - 18, 19); g.fill();
      g.globalCompositeOperation = 'source-over';
      // 箔膜彩虹
      const fg = g.createLinearGradient(0, 0, CW, CH);
      fg.addColorStop(0.00, '#f6d365'); fg.addColorStop(0.18, '#fda085');
      fg.addColorStop(0.36, '#f6f7c4'); fg.addColorStop(0.52, '#a1c4fd');
      fg.addColorStop(0.70, '#c2e9fb'); fg.addColorStop(0.86, '#e0c3fc');
      fg.addColorStop(1.00, '#f6d365');
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = fg; g.fillRect(0, 0, CW, CH);
      g.globalCompositeOperation = 'source-over';
      out.layers.push({ key: 'border', depth: 0, cv: c });
    }

    // — 1 ground: 底色 + 大圆光晕 —
    {
      const c = cv(w, h), g = c.getContext('2d');
      g.scale(SS, SS);
      const bg = g.createLinearGradient(0, 0, CW * 0.7, CH);
      bg.addColorStop(0, P.ground); bg.addColorStop(1, P.ground2);
      g.fillStyle = bg; roundRect(g, 0, 0, CW, CH, 18); g.fill();
      // 大圆 (原作的核心构图元素) —— 收到 0.34, 给主体物让出位置
      g.save();
      g.globalAlpha = 0.30;
      g.fillStyle = '#fffbe8';
      g.beginPath(); g.arc(CW * 0.50, CH * 0.42, CW * 0.34, 0, Math.PI * 2); g.fill();
      g.restore();
      // 同心细圈 + 放射线: 丝网印的装饰语言 (原作大圆外围有一圈圈细线)
      g.save();
      g.strokeStyle = P.ink; g.lineWidth = 1;
      g.globalAlpha = 0.16;
      for (let i = 1; i <= 5; i++) {
        g.beginPath(); g.arc(CW * 0.50, CH * 0.42, CW * 0.34 + i * 11, 0, Math.PI * 2); g.stroke();
      }
      g.globalAlpha = 0.08;
      for (let i = 0; i < 76; i++) {
        const th = i / 76 * Math.PI * 2;
        g.beginPath();
        g.moveTo(CW * 0.50 + Math.cos(th) * CW * 0.34, CH * 0.42 + Math.sin(th) * CW * 0.34);
        g.lineTo(CW * 0.50 + Math.cos(th) * CW * 0.47, CH * 0.42 + Math.sin(th) * CW * 0.47);
        g.stroke();
      }
      g.restore();
      // 纸纹: 两种颗粒, 大颗粒给手感, 细颗粒给噪点
      const r = out.rand;
      g.globalAlpha = 0.05; g.fillStyle = P.ink;
      for (let i = 0; i < 1600; i++) g.fillRect(r() * CW, r() * CH, 1.3, 1.3);
      g.globalAlpha = 0.030;
      for (let i = 0; i < 520; i++) g.fillRect(r() * CW, r() * CH, 2.6, 2.6);
      g.globalAlpha = 1;
      out.layers.push({ key: 'ground', depth: 0.16, cv: c });
    }

    // — 2 art: 植物乐器 (色差错版) —
    {
      const c = cv(w, h), g = c.getContext('2d');
      g.scale(SS, SS);
      g.save(); roundRect(g, 0, 0, CW, CH, 18); g.clip();
      // 错版: 青/品红两次偏移后再压正色 —— 丝网印的套印偏移语言
      g.save(); roundRect(g, 0, 0, CW, CH, 18); g.clip();
      const tmp = cv(w, h), tg = tmp.getContext('2d');
      tg.scale(SS, SS);
      if (kind === 'sax') drawSax(tg, CW, CH, P);
      else if (kind === 'harp') drawHarp(tg, CW, CH, P);
      else drawHorn(tg, CW, CH, P);
      const tint = (col, dx, dy, alpha) => {
        const t2 = cv(w, h), g2 = t2.getContext('2d');
        g2.drawImage(tmp, 0, 0);
        g2.globalCompositeOperation = 'source-in';
        g2.fillStyle = col; g2.fillRect(0, 0, w, h);
        g.globalAlpha = alpha; g.drawImage(t2, dx * SS, dy * SS, w, h); g.globalAlpha = 1;
      };
      tint('#00c2d1', -4.5, 2.0, 0.85);
      tint('#e5006e', 4.0, -2.5, 0.80);
      g.drawImage(tmp, 0, 0);
      g.restore();
      g.restore();
      out.layers.push({ key: 'art', depth: 0.34, cv: c });
    }

    // — 3 type: 全部文字信息 —
    {
      const c = cv(w, h), g = c.getContext('2d');
      g.scale(SS, SS);
      const ink = P.ink;
      // 左上品牌
      g.fillStyle = ink; g.font = `700 13px ${LAT}`;
      g.fillText('FREELY', 40, 52); g.fillText('ART', 40, 68);
      g.font = `400 9px ${LAT}`; g.globalAlpha = 0.7;
      g.fillText('DESIGNER', 40, 82); g.globalAlpha = 1;
      g.strokeStyle = ink; g.lineWidth = 1.6;
      g.strokeRect(96, 36, 26, 26);
      g.font = `700 15px ${LAT}`; g.fillText('W', 102, 55);
      // 右上主标题
      g.textAlign = 'right'; g.fillStyle = ink;
      g.font = `700 22px ${CN}`; g.fillText('@当植物', CW - 38, 52);
      g.fillText('编织成', CW - 38, 78);
      g.font = `400 11px ${LAT}`; g.globalAlpha = 0.75;
      g.fillText('PLANT AND FLOWER', CW - 38, 96);
      g.fillText('WOVEN INTO', CW - 38, 110);
      g.globalAlpha = 1;
      g.font = `700 34px ${CN}`; g.fillText('乐器', CW - 38, 146);
      g.font = `800 34px ${LAT}`; g.fillText('2026', CW - 38, 184);
      g.font = `700 26px ${LAT}`; g.fillText('SPRING', CW - 38, 212);
      // 右上小字块
      g.font = `400 8.5px ${CN}`; g.globalAlpha = 0.8;
      const tiny = ['@当植物', '编织成', '乐器', 'PLANT FLOWER', 'WOVEN INTO', 'INSTRUMENTS', '2026 SPRING'];
      tiny.forEach((s, i) => g.fillText(s, CW - 38, 232 + i * 11));
      g.globalAlpha = 1;
      // 下部主信息
      g.textAlign = 'left';
      g.font = `700 26px ${CN}`; g.fillText(P.cn, 40, CH - 232);
      g.font = `700 20px ${LAT}`; g.fillText(P.en, 40, CH - 204);
      g.font = `600 17px ${CN}`; g.fillText(P.cls, 40, CH - 180);
      g.font = `700 17px ${LAT}`; g.fillText('INSTRUMENT', 40, CH - 156);
      // 万物有声
      g.font = `700 15px ${CN}`;
      g.fillText('万物', 40, CH - 118); g.fillText('有声', 40, CH - 100);
      g.font = `600 12px ${LAT}`;
      g.fillText('EVERYTHING HAS A VOICE', 92, CH - 118);
      g.fillText('DO SO PLANTS', 92, CH - 100);
      g.font = `600 13px ${CN}`; g.textAlign = 'right';
      g.fillText('草木', CW - 40, CH - 118);
      g.fillText('你闻', CW - 40, CH - 100);
      // 中文说明段落
      g.textAlign = 'left'; g.globalAlpha = 0.72; g.font = `400 9px ${CN}`;
      const paras = [
        '以花草藤木为手工编织成各类乐器的形态与内在自然韵动规律',
        '而进一步延展为一张张可触、可转、可听的卡片',
        'W/TH VTSO PLANTS AS MATERIALS AND WOVEN, WE MAKE THE INSTRUMENTS',
        'AND EXTEND THEM INTO CARDS YOU CAN SEE, TURN AND HEAR',
        'LET THE TEXTURE OF NATURE GUIDE INTO ONE BRIGHT SOUND',
      ];
      paras.forEach((s, i) => g.fillText(s, 40, CH - 68 + i * 12));
      g.globalAlpha = 1;
      // 底部机构
      g.font = `700 11px ${CN}`; g.fillText('天麟艺术博物馆', 40, CH - 16);
      g.font = `400 8px ${LAT}`; g.globalAlpha = 0.65;
      g.fillText('TIANLIN ART MUSEUM', 40, CH - 6);
      g.textAlign = 'right'; g.globalAlpha = 1; g.font = `700 12px ${LAT}`;
      g.fillText('#GOLD', CW - 40, CH - 16);
      out.layers.push({ key: 'type', depth: 0.50, cv: c });
    }
    return out;
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // ───────────────────────── 合成一张卡 (含 3D 倾斜 / 视差 / 箔膜流光) ─────────────────────────
  // o: { x, y, w, h, rx, ry, rot, depth(=V1 的 Depth 倍率), foil(0..1), glow(0..1), alpha, blur, sheen(t) }
  function drawCard(g, card, o) {
    const sx = o.w / card.w, sy = o.h / card.h;
    const rx = o.rx || 0, ry = o.ry || 0, rot = o.rot || 0, D = o.depth == null ? 1 : o.depth;
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    // 正投影下的倾斜矩阵
    const cyy = Math.cos(ry), syy = Math.sin(ry), cxx = Math.cos(rx), sxx = Math.sin(rx);
    const a = cyy, b = sxx * syy, c = 0, d = cxx;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const A = a * cr + c * sr, B = b * cr + d * sr, C = a * -sr + c * cr, Dd = b * -sr + d * cr;

    g.save();
    if (o.alpha != null) g.globalAlpha = o.alpha;
    g.translate(cx + (o.dx || 0), cy + (o.dy || 0));
    if (o.blur > 0.3 && g.filter !== undefined) g.filter = `blur(${o.blur.toFixed(2)}px)`;

    // 卡下阴影/地面反光
    if (o.glow > 0) {
      g.save();
      g.transform(A, B, C, Dd, 0, 0);
      g.globalAlpha = (o.alpha == null ? 1 : o.alpha) * 0.55 * o.glow;
      const sg = g.createLinearGradient(0, card.h * 0.62, 0, card.h * 1.30);
      sg.addColorStop(0, 'rgba(0,0,0,0)');
      sg.addColorStop(1, card.P.foilTint);
      g.fillStyle = sg;
      roundRect(g, -o.w / sx * 0.03, card.h * 0.62, o.w / sx * 1.06, card.h * 0.68, 26);
      g.fill(); g.restore();
    }

    g.transform(A, B, C, Dd, 0, 0);
    g.scale(sx, sy);
    g.translate(-card.w / 2, -card.h / 2);

    // 各层按 depth 做内位移 —— 倾斜越大, 层间错位越明显
    const px = ry * 34 * D, py = -rx * 34 * D;
    for (const L of card.layers) {
      const k = L.depth;
      g.save();
      g.translate(px * k, py * k);
      g.drawImage(L.cv, 0, 0, card.w, card.h);
      g.restore();
    }

    // 箔膜: 彩虹 + 随倾斜扫动的镜面高光
    if (o.foil > 0) {
      g.save();
      roundRect(g, 0, 0, card.w, card.h, 20); g.clip();
      const ang = 0.6 + ry * 1.5 + rx * 0.8 + (o.sheen || 0) * 0.25;
      const L2 = card.w * 1.3;
      const gx = Math.cos(ang) * L2, gy = Math.sin(ang) * L2;
      const rg = g.createLinearGradient(card.w / 2 - gx / 2, card.h / 2 - gy / 2, card.w / 2 + gx / 2, card.h / 2 + gy / 2);
      const shift = ((o.sheen || 0) * 0.5) % 1;
      const stops = [0.00, 0.16, 0.30, 0.44, 0.58, 0.72, 0.86, 1.00];
      const cols = ['#ff4d6d', '#ffa53c', '#ffe95e', '#5ee89b', '#4dc9ff', '#8f7bff', '#ff6bd6', '#ff4d6d'];
      for (let i = 0; i < stops.length; i++) {
        let u = (stops[i] + shift) % 1;
        rg.addColorStop(Math.min(1, Math.max(0, u)), cols[i]);
      }
      g.globalCompositeOperation = 'overlay';
      g.globalAlpha = 0.21 * o.foil;
      g.fillStyle = rg; g.fillRect(0, 0, card.w, card.h);
      g.globalCompositeOperation = 'screen';
      g.globalAlpha = 0.10 * o.foil;
      g.fillStyle = rg; g.fillRect(0, 0, card.w, card.h);
      // 镜面扫光带
      const bandPos = 0.5 + Math.sin((o.sheen || 0) * 0.9 + ry * 2.2) * 0.42;
      const bg2 = g.createLinearGradient(card.w * (bandPos - 0.30), 0, card.w * (bandPos + 0.30), card.h);
      bg2.addColorStop(0, 'rgba(255,255,255,0)');
      bg2.addColorStop(0.5, 'rgba(255,255,255,' + (0.22 * o.foil).toFixed(3) + ')');
      bg2.addColorStop(1, 'rgba(255,255,255,0)');
      g.globalCompositeOperation = 'screen'; g.globalAlpha = 1;
      g.fillStyle = bg2; g.fillRect(0, 0, card.w, card.h);
      g.restore();
      g.globalCompositeOperation = 'source-over';
    }

    // 轮廓辉光 (V1 的 Contour glow)
    if (o.glow > 0) {
      g.save();
      g.globalAlpha = (o.alpha == null ? 1 : o.alpha) * o.glow;
      g.strokeStyle = card.P.foilTint;
      g.shadowColor = card.P.foilTint; g.shadowBlur = 26;
      g.lineWidth = 2.2;
      roundRect(g, 0, 0, card.w, card.h, 20); g.stroke();
      g.restore();
    }
    g.restore();
  }

  root.ART = { SERIES, build, drawCard, CW, CH, roundRect, flower, leaf, mulberry, CN, LAT, MONO, SERIF };
})(window);
