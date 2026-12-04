// 万物有声 · js/swarm.js — 体素粒子群
// 技术来源: 抖音 @慕云 Verse「情绪会传导和放大 凡事都会，因果累加」(蝴蝶效应/多米诺骨牌)
//   卡面裂解 → 因果链式传导(波前逐个唤醒) → 卡片阵外扩 → 波带编队(卡片立起) → 聚蝶 → 螺旋漩涡 → 消融入流场
//
// 原片精髓 (改稿重学): 这些不是"粒子", 是"卡片" —— 始终保持矩形、统一朝向、成排成列。
// 平铺(卡面) → 散开(阵) → 竖立(波带) → 落位(翅), 是同一批矩形的姿态变化, 不是四种特效接力。
(function (root) {
  'use strict';
  const { sstep, ssstep, clamp, lerp, ease } = OM;

  // ───────────────────── 翅形 ─────────────────────
  // 沿翅轴 t (0 根 → 1 尖) 的半宽控制点, smoothstep 分段插值
  const FORE_W = [[0, 0.17], [0.10, 0.52], [0.24, 0.82], [0.38, 0.96], [0.54, 1.00],
                  [0.70, 0.82], [0.82, 0.52], [0.92, 0.24], [1, 0.01]];
  const HIND_W = [[0, 0.22], [0.12, 0.60], [0.28, 0.88], [0.48, 1.00], [0.66, 0.94],
                  [0.82, 0.72], [0.92, 0.46], [0.965, 0.28], [1, 0.20]];
  function prof(pts, t) {
    t = clamp(t, 0, 1);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (t <= b[0] || i === pts.length - 2) {
        const u = (t - a[0]) / ((b[0] - a[0]) || 1);
        return lerp(a[1], b[1], u * u * (3 - 2 * u));
      }
    }
    return 0;
  }

  // 四片翅: 前翅窄长收尖 (指向外上方), 后翅圆阔带尾突 (指向外下方)
  // ⚠ 坐标系 y 向下, 方向 = (cos ang, sin ang):
  //   前翅 ang≈π+0.38 → (−0.93,−0.37) 左上 | 后翅 ang≈π−0.70 → (−0.76,+0.64) 左下
  //   v1 把两组角度写反了(前翅朝下/后翅朝上), 画出来是两片倒扣的扇子。
  const WINGS = [
    { root: [6, -40], ang: 3.58, L: 420, Wd: 176, hind: 0, ph: 0.0 },    // 左前翅: 长窄收尖, 朝外上
    { root: [-6, -40], ang: -0.44, L: 420, Wd: 176, hind: 0, ph: 1.7 },  // 右前翅
    { root: [10, 52], ang: 2.36, L: 262, Wd: 190, hind: 1, ph: 0.9 },    // 左后翅: 圆阔下沉
    { root: [-10, 52], ang: 0.78, L: 262, Wd: 190, hind: 1, ph: 2.6 },   // 右后翅
  ];
  const NV = 7, NC = 6;                        // 7 条纵脉 × 6 节横脉 —— 粒子聚在脉上, 翅才有骨架

  // 翅内一点: t 沿翅轴 0→1, u 横跨 -1..1 (两侧翅缘都带细齿, 避免左右镜像后齿长在错误的一边)
  function wingPt(w, t, u) {
    const hw0 = (w.hind ? prof(HIND_W, t) : prof(FORE_W, t)) * w.Wd;
    const hw = hw0 * (1 + 0.052 * Math.sin(t * 32 + w.ph));
    const ax = Math.cos(w.ang), ay = Math.sin(w.ang);
    return [w.root[0] + ax * w.L * t - ay * hw * u,
            w.root[1] + ay * w.L * t + ax * hw * u];
  }

  // 数学蝴蝶极坐标曲线 (保留导出, 供别处参考; 蝶形本体用上面的参数外形)
  function butterflyR(th) {
    const s = Math.sin((2 * th - Math.PI) / 24);
    return Math.exp(Math.sin(th)) - 2 * Math.cos(4 * th) + Math.pow(s, 5);
  }

  // ───────────────────── 构建 ─────────────────────
  // flat: 卡片的 1:1 合成画布 (取色用); 返回可被 draw() 消费的群
  function build(flat, { cols = 56, rows = 68, W = 1920, H = 1080 } = {}) {
    const fg = flat.getContext('2d');
    const iw = flat.width, ih = flat.height;
    const px = fg.getImageData(0, 0, iw, ih).data;
    const cells = [];
    const R = ART.mulberry(20260926);
    const fcx = W * 0.5, fcy = H * 0.5;
    const bScale = 1.30;                                // 蝶整体放大
    const pw = iw / cols, ph = ih / rows;               // 网格节距 —— 体素必须铺满卡面
    let n = 0;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++, n++) {
        const su = (i + 0.5) / cols, sv = (j + 0.5) / rows;
        const sx = su * iw, sy = sv * ih;
        const o = ((sy | 0) * iw + (sx | 0)) * 4;
        const col = [px[o], px[o + 1], px[o + 2]];
        // ── 蝶目标: 触角 / 身体 / 四片翅 ──
        const r1 = R(), r2 = R();
        let bx, by, wt = -1, wu = 0;
        if (n % 61 === 0) {                              // 触角: 两条向上外弯的细线
          const side = (n % 122 === 0) ? 1 : -1;
          const at = R();
          bx = fcx + side * 104 * Math.sin(at * 1.12);
          by = fcy - 92 - 112 * at;
        } else if (n % 31 === 0) {                       // 身体: 细长纺锤
          const bt = R();
          const bw = 6 + 12 * Math.sin(Math.PI * Math.pow(bt, 0.72));
          bx = fcx + (R() - 0.5) * bw;
          by = fcy + lerp(-98, 134, bt);
        } else {                                         // 翅面
          const w = WINGS[n % 4];
          const t = Math.sqrt(r1);
          const u0 = r2 * 2 - 1;
          const q = Math.round((u0 * 0.5 + 0.5) * NV) / NV * 2 - 1;
          const u = q + (u0 - q) * 0.42;                 // 聚到 7 条纵脉上, 留 42% 散开
          const tq = Math.round(t * NC) / NC;
          const tt = tq + (t - tq) * 0.80;               // 沿翅轴 8 节横脉 (弱量化: 纵向翅脉才是主角)
          const [wx, wy] = wingPt(w, tt, u);
          bx = fcx + wx * bScale; by = fcy + wy * bScale * 0.92;
          wt = t; wu = Math.abs(u);
        }
        // 离开卡片的因果延迟: 距波源越远越晚 (因果累加)
        const dx0 = su - 0.34, dy0 = sv - 0.30;
        const dist = Math.min(1, Math.hypot(dx0, dy0) / 0.86);
        cells.push({
          su, sv, col,
          sx: su * iw, sy: sv * ih,                      // 卡片局部坐标
          b: [bx, by], wt, wu,                           // 蝶目标 / 翅内位置 / 离脉距
          dist,
          jit: R() * 2 - 1,
          jit2: R() * 2 - 1,
          spin: (R() * 2 - 1) * 2.4,
          w: pw * (0.92 + R() * 0.06),
          h: ph * (0.92 + R() * 0.06),
        });
      }
    }
    return { cells, cols, rows, iw, ih, W, H, n: cells.length, R, pw, ph };
  }

  // ───────────────────── 波带 / 漩涡 目标 ─────────────────────
  function ribbonTarget(c, t, W, H, k) {
    const th = (c.su - 0.5) * 1.30;                       // 大圆弧
    const Rr = 1180 + c.sv * 260;
    const x = W * 0.5 + Math.sin(th) * Rr * 0.94;
    const y = H * 0.50 + (Rr - Math.cos(th) * Rr) * 0.58 - 172
      + (c.sv - 0.5) * 372 + Math.sin(t * 1.9 + c.su * 9) * 38;
    return [x, y];
  }
  function vortexTarget(c, t, W, H) {
    const sp = 2.1 + c.su * 0.7;
    const ang = c.dist * 9.2 + t * sp + c.spin;
    const rad = (34 + (1 - c.dist) * 296) * (0.62 + 0.38 * Math.sin(t * 0.9 + c.jit));
    return [W * 0.5 + Math.cos(ang) * rad * 1.55, H * 0.52 + Math.sin(ang) * rad * 1.02];
  }

  // 色域: 卡色 → 蓝 (编队期) → 红 → 金 (绽放期)
  const BLUE = [58, 108, 236];
  function bloom(col, k) {
    k = clamp(k, 0, 1);
    const b = [236, 62, 74], g = [255, 208, 66];
    if (k < 0.5) { const u = k / 0.5; return [lerp(col[0], b[0], u), lerp(col[1], b[1], u), lerp(col[2], b[2], u)]; }
    const u = (k - 0.5) / 0.5;
    return [lerp(b[0], g[0], u), lerp(b[1], g[1], u), lerp(b[2], g[2], u)];
  }

  // ───────────────────── 绘制 ─────────────────────
  // T: 阶段时间表 { liftoff, wave, rise, rib0, rib1, bf0, bf1, vt0, vt1, dis0, dis1 }
  // o: { cx, cy, scale, depth, glow }
  function draw(g, sw, t, T, o) {
    const W = sw.W, H = sw.H;
    const cx = o.cx, cy = o.cy, s = o.scale == null ? 1 : o.scale;
    const pRib = sstep(T.rib0, T.rib1, t);
    const pBf = sstep(T.bf0, T.bf1, t);
    const pVt = sstep(T.vt0, T.vt1, t);
    const pDis = sstep(T.dis0, T.dis1, t);
    const kBlue = sstep(T.liftoff, T.liftoff + 1.85, t);      // 卡色 → 蓝 (编队)
    const kBloom = sstep(T.vt0 + 0.10, T.vt0 + 1.70, t);      // 蓝 → 红 → 金 (绽放)
    // 蝶翼拍动: 成型后仍有呼吸, 不然像一张贴图
    const flap = 1 + Math.sin((t - T.bf0) * 3.1) * (1 - pVt) * 0.17;

    for (let i = 0; i < sw.n; i++) {
      const c = sw.cells[i];
      const dep = T.liftoff + c.dist * T.wave + (c.jit2 * 0.05);
      const k = ssstep(dep, dep + T.rise, t);              // 0=在卡上, 1=已离卡
      const cardX = cx + (c.su - 0.5) * sw.iw * s;         // 卡面局部 → 屏幕 (单元中心)
      const cardY = cy + (c.sv - 0.5) * sw.ih * s;
      if (k <= 0) {
        // 仍在卡面: 密铺成体素马赛克
        const ww = c.w * s, hh = c.h * s;
        g.globalAlpha = 1;
        g.fillStyle = `rgb(${c.col[0] | 0},${c.col[1] | 0},${c.col[2] | 0})`;
        g.fillRect(cardX - ww / 2, cardY - hh / 2, ww, hh);
        continue;
      }
      // 离卡后的位置: 卡 → 卡片阵外扩 → 波带 → 蝶 → 漩涡
      // 外扩保持网格秩序 + 剪切倒伏 —— 是"整片卡片阵在散开", 不是"粒子在乱飞",
      // 也不是均匀马赛克: 平行四边形 + 缓慢摆动的倾角给它方向感。
      const gx = c.su - 0.5, gy = c.sv - 0.5;
      const ag = 0.17 + 0.05 * Math.sin(t * 0.5);
      const cg = Math.cos(ag), sg = Math.sin(ag);
      const sx0 = gx + gy * 0.44;                                  // 剪切
      const push = 1.85 + 0.35 * Math.hypot(gx, gy);
      const puffX = W * 0.5 + (sx0 * cg - gy * sg) * sw.iw * 1.26 * push
        + Math.sin(t * 1.35 + c.su * 7.6) * 12;
      const puffY = H * 0.52 + (sx0 * sg + gy * cg) * sw.ih * 0.52 * push
        + Math.cos(t * 1.15 + c.sv * 6.4) * 10;
      const [rx, ry] = ribbonTarget(c, t, W, H, pRib);
      const [bx, by] = c.b;
      const [vx, vy] = vortexTarget(c, t, W, H);

      // 弹出弧: 离卡瞬间抬起, 随后落回阵/波带的轨迹上
      const arc = Math.sin(Math.min(1, k) * Math.PI) * (80 + c.dist * 90);
      let x = lerp(cardX, puffX, k), y = lerp(cardY, puffY, k) - arc * (1 - k * 0.25);
      x = lerp(x, rx, pRib); y = lerp(y, ry, pRib);
      x = lerp(x, bx, pBf); y = lerp(y, by, pBf);
      // 蝶翼拍动: 以中轴为轴横向缩放
      if (pBf > 0 && pVt < 1) {
        x = lerp(bx, bx + (bx - W * 0.5) * (flap - 1), pBf * (1 - pVt));
      }
      x = lerp(x, vx, pVt); y = lerp(y, vy, pVt);

      const bl = kBlue * 0.92;
      const c2 = [lerp(c.col[0], BLUE[0], bl), lerp(c.col[1], BLUE[1], bl), lerp(c.col[2], BLUE[2], bl)];
      const raw = bloom(c2, kBloom);
      // 蝶期着色: 翅根深、翅尖亮、翅缘镶一道高光 —— 翅才有立体感
      const shade = 1 + pBf * (c.wt < 0 ? 0.06 : (-0.22 + 0.70 * c.wt + 0.44 * Math.pow(c.wu, 3)));
      const lit = 1.18 * shade;
      const tw = pBf * (c.wt < 0 ? 0 : c.wt) * 44;             // 翅尖向青白推
      const col = [Math.min(255, raw[0] * lit + tw * 0.68),
                   Math.min(255, raw[1] * lit + tw),
                   Math.min(255, raw[2] * lit + tw * 0.90)];
      g.globalAlpha = (1 - pDis) * (0.86 + 0.14 * Math.min(1, k * 1.4));
      g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
      // 波带期: 卡片立起来 (保持宽度只长高) —— 原片那种成排书页
      // 云阶段随散开程度放大: 间距被 push 拉开, 卡片不跟着长大就成点阵了
      const upright = pRib * (1 - pBf);
      const cloudK = Math.min(1, k) * (1 - pRib);
      const base = (0.62 + 0.38 * pBf) * (1 + 1.10 * cloudK);
      const rot = c.spin * (1 - pBf) * (1 - upright) * Math.sin(t * 1.3 + c.jit) * 0.6
        + pVt * (1.1 + c.spin * 0.3);
      const ww = c.w * s * base * (1 + 0.80 * upright);
      const hh = c.h * s * base * (1 + 1.90 * upright);
      if (Math.abs(rot) > 0.01) {
        g.save(); g.translate(x, y); g.rotate(rot);
        g.fillRect(-ww / 2, -hh / 2, ww, hh); g.restore();
      } else g.fillRect(x - ww / 2, y - hh / 2, ww, hh);
    }
    g.globalAlpha = 1;
  }

  root.SWARM = { build, draw, wingPt, butterflyR, WINGS };
})(window);
