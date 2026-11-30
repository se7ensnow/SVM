// Figures for the SVM explainer. Depends on the SVM global from svm-core.js.
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp01 = (t) => Math.max(0, Math.min(1, t));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- SVG helpers ----------
  function s(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) {
      for (const k in attrs) {
        if (k === 'text') e.textContent = attrs[k];
        else if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
      }
    }
    if (parent) parent.appendChild(e);
    return e;
  }
  function fmt(v) {
    return String(Math.round(v * 100) / 100).replace('-', '−');
  }

  let uid = 0;
  function makePlot(host, o) {
    const id = 'plot' + ++uid;
    const { W, H, m } = o;
    const [x0, x1, y0, y1] = o.domain;
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const X = (v) => m.l + ((v - x0) / (x1 - x0)) * pw;
    const Y = (v) => m.t + ((y1 - v) / (y1 - y0)) * ph;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'plot-svg', role: 'img', 'aria-label': o.label || '' }, host);
    const defs = s('defs', null, svg);
    const cp = s('clipPath', { id: id + '-clip' }, defs);
    s('rect', { x: m.l, y: m.t, width: pw, height: ph }, cp);
    const grid = s('g', { class: 'grid' }, svg);
    (o.gridX || o.xticks || []).forEach((t) => s('line', { x1: X(t), x2: X(t), y1: m.t, y2: m.t + ph }, grid));
    (o.gridY || o.yticks || []).forEach((t) => s('line', { x1: m.l, x2: m.l + pw, y1: Y(t), y2: Y(t) }, grid));
    if (!o.noFrame) s('rect', { x: m.l, y: m.t, width: pw, height: ph, class: 'frame' }, svg);
    (o.xticks || []).forEach((t) => s('text', { x: X(t), y: m.t + ph + 18, class: 'tick', 'text-anchor': 'middle', text: fmt(t) }, svg));
    (o.yticks || []).forEach((t) => s('text', { x: m.l - 8, y: Y(t) + 4, class: 'tick', 'text-anchor': 'end', text: fmt(t) }, svg));
    if (o.xLabel) s('text', { x: m.l + pw / 2, y: H - 8, class: 'axis-label', 'text-anchor': 'middle', text: o.xLabel }, svg);
    if (o.yLabel) {
      const cy = m.t + ph / 2;
      s('text', { x: 15, y: cy, class: 'axis-label', 'text-anchor': 'middle', transform: `rotate(-90 15 ${cy})`, text: o.yLabel }, svg);
    }
    const clip = s('g', { 'clip-path': `url(#${id}-clip)` }, svg);
    const top = s('g', null, svg);
    return { svg, defs, clip, top, X, Y, id, box: o.domain, pw, ph, m, k: pw / (x1 - x0) };
  }

  function fruitPlot(host, label) {
    return makePlot(host, {
      W: 460, H: 458, m: { l: 56, t: 14, r: 16, b: 56 },
      domain: [0, 1, 0, 1],
      xticks: [0, 0.5, 1], yticks: [0, 0.5, 1],
      gridX: [0, 0.25, 0.5, 0.75, 1], gridY: [0, 0.25, 0.5, 0.75, 1],
      xLabel: 'Weight (normalized)', yLabel: 'Color (normalized)', label,
    });
  }

  function marker(p, cls) {
    const mid = `${p.id}-ar-${cls}`;
    if (!p.defs.querySelector('#' + mid)) {
      const mk = s('marker', {
        id: mid, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 11, markerHeight: 11,
        orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse',
      }, p.defs);
      s('path', { d: 'M0,1 L10,5 L0,9 z', class: 'ar-' + cls }, mk);
    }
    return `url(#${mid})`;
  }
  function seg(p, g, a, b, cls, extra) {
    return s('line', Object.assign({ x1: p.X(a[0]), y1: p.Y(a[1]), x2: p.X(b[0]), y2: p.Y(b[1]), class: cls }, extra || {}), g);
  }
  function arrow(p, g, a, b, cls, double) {
    const mk = marker(p, cls);
    return seg(p, g, a, b, 'vec vec-' + cls, { 'marker-end': mk, 'marker-start': double ? mk : undefined });
  }
  function polyPts(p, pts) {
    return pts.map((q) => `${p.X(q[0]).toFixed(2)},${p.Y(q[1]).toFixed(2)}`).join(' ');
  }
  function poly(p, g, pts, cls) {
    return s('polygon', { points: polyPts(p, pts), class: cls }, g);
  }
  function text(g, x, y, str, cls, anchor, extra) {
    return s('text', Object.assign({ x, y, class: cls, 'text-anchor': anchor || 'start', text: str }, extra || {}), g);
  }
  function dot(p, g, q, cls) {
    return s('circle', { cx: p.X(q[0]), cy: p.Y(q[1]), r: 3.5, class: cls || 'dot' }, g);
  }

  // Geometry on the line n·x = c with a unit normal n.
  function lineInBox(n, c, box, pad) {
    pad = pad || 0;
    const lo = [box[0] - pad, box[2] - pad], hi = [box[1] + pad, box[3] + pad];
    const p0 = [n[0] * c, n[1] * c], d = [-n[1], n[0]];
    let tmin = -1e9, tmax = 1e9;
    for (let k = 0; k < 2; k++) {
      if (Math.abs(d[k]) < 1e-12) {
        if (p0[k] < lo[k] || p0[k] > hi[k]) return null;
      } else {
        const t1 = (lo[k] - p0[k]) / d[k], t2 = (hi[k] - p0[k]) / d[k];
        tmin = Math.max(tmin, Math.min(t1, t2));
        tmax = Math.min(tmax, Math.max(t1, t2));
      }
    }
    if (tmin > tmax) return null;
    return [[p0[0] + tmin * d[0], p0[1] + tmin * d[1]], [p0[0] + tmax * d[0], p0[1] + tmax * d[1]]];
  }
  function clipHalf(pts, n, c, sg) {
    const out = [];
    const val = (q) => sg * (n[0] * q[0] + n[1] * q[1] - c);
    for (let i = 0; i < pts.length; i++) {
      const A = pts[i], B = pts[(i + 1) % pts.length];
      const va = val(A), vb = val(B);
      if (va >= 0) out.push(A);
      if ((va >= 0) !== (vb >= 0)) {
        const t = va / (va - vb);
        out.push([A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1])]);
      }
    }
    return out;
  }
  function boxPoly(box, pad) {
    const [x0, x1, y0, y1] = box;
    return [[x0 - pad, y0 - pad], [x1 + pad, y0 - pad], [x1 + pad, y1 + pad], [x0 - pad, y1 + pad]];
  }
  function setLine(p, el, n, c) {
    const L = lineInBox(n, c, p.box, 0.05);
    if (!L) { el.setAttribute('visibility', 'hidden'); return; }
    el.setAttribute('visibility', 'visible');
    el.setAttribute('x1', p.X(L[0][0])); el.setAttribute('y1', p.Y(L[0][1]));
    el.setAttribute('x2', p.X(L[1][0])); el.setAttribute('y2', p.Y(L[1][1]));
  }
  // Text placed along the line n·x = c, starting near the point with the given x (or y) coordinate.
  function labelAlong(p, g, n, c, at, str, cls, offset, useY) {
    let q;
    if (useY) q = [(c - n[1] * at) / n[0], at];
    else q = [at, (c - n[0] * at) / n[1]];
    const dx = -n[1], dy = n[0]; // direction of the line in data space
    let ang = (Math.atan2(-dy, dx) * 180) / Math.PI; // screen angle (y points down)
    if (ang > 90) ang -= 180;
    if (ang < -90) ang += 180;
    const x = p.X(q[0]), y = p.Y(q[1]);
    return s('text', {
      x: 0, y: 0, class: cls, 'text-anchor': 'start', text: str,
      transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(2)}) translate(0 ${-(offset ?? 7)})`,
    }, g);
  }

  function drawPoint(p, g, q, label, extra, k) {
    k = k || 1;
    const x = p.X(q[0]), y = p.Y(q[1]);
    if (label < 0) return s('circle', { cx: x, cy: y, r: 6 * k, class: 'pt apple ' + (extra || '') }, g);
    return s('rect', { x: x - 5.5 * k, y: y - 5.5 * k, width: 11 * k, height: 11 * k, rx: 2 * k, class: 'pt orange ' + (extra || '') }, g);
  }
  function drawRing(p, g, q, cls, k) {
    return s('circle', { cx: p.X(q[0]), cy: p.Y(q[1]), r: 11 * (k || 1), class: cls || 'ring' }, g);
  }
  function drawUnknown(p, g, q, predicted) {
    const x = p.X(q[0]), y = p.Y(q[1]);
    if (predicted) s('rect', { x: x - 9, y: y - 9, width: 18, height: 18, rx: 3, class: 'pt predicted' }, g);
    else s('circle', { cx: x, cy: y, r: 9, class: 'pt unknown' }, g);
    text(g, x, y + 4.5, '?', predicted ? 'qmark qmark-pred' : 'qmark', 'middle');
  }

  // ---------- Shared models ----------
  const lin = SVM.kernels.linear();
  let hardCache = null;
  function hardModel() {
    if (hardCache) return hardCache;
    const { X, y } = SVM.fruit();
    const m = SVM.trainSVM(X, y, { C: 1e5, kernel: lin });
    const w = SVM.linearWeights(X, y, m);
    const nw = Math.hypot(w[0], w[1]);
    hardCache = { X, y, m, w, b: m.b, nw, n: [w[0] / nw, w[1] / nw], c: -m.b / nw, rho: 1 / nw };
    return hardCache;
  }
  let softCache = null;
  function softModel() {
    if (softCache) return softCache;
    const { X, y } = SVM.fruitSoft();
    const m = SVM.trainSVM(X, y, { C: 10, kernel: lin });
    const w = SVM.linearWeights(X, y, m);
    const nw = Math.hypot(w[0], w[1]);
    const M = Array.from(m.fTrain, (f, i) => f * y[i]);
    const xi = M.map((v) => Math.max(0, 1 - v));
    let A = -1, B = -1, Cc = -1;
    M.forEach((v, i) => {
      if (v > 1.15 && (A < 0 || v < M[A])) A = i;
      if (v > 0.05 && v < 0.95 && (B < 0 || Math.abs(v - 0.5) < Math.abs(M[B] - 0.5))) B = i;
      if (v < 0 && (Cc < 0 || v < M[Cc])) Cc = i;
    });
    softCache = { X, y, m, w, nw, n: [w[0] / nw, w[1] / nw], c: -m.b / nw, rho: 1 / nw, M, xi, reps: { A, B, C: Cc } };
    return softCache;
  }

  // ---------- Hero ----------
  function figHero() {
    const host = $('hero-fig');
    if (!host) return;
    const { X, y } = SVM.heroData();
    const p = makePlot(host, {
      W: 1000, H: 400, m: { l: 0, t: 0, r: 0, b: 0 }, domain: [0, 2.5, 0, 1],
      label: 'Apples and oranges separated by the widest possible corridor; the support vectors are ringed',
    });
    const m = SVM.trainSVM(X, y, { C: 1e5, kernel: lin });
    const w = SVM.linearWeights(X, y, m);
    const nw = Math.hypot(w[0], w[1]);
    const n = [w[0] / nw, w[1] / nw], c = -m.b / nw, rho = 1 / nw;
    const big = boxPoly(p.box, 0.1);
    poly(p, p.clip, clipHalf(clipHalf(big, n, c - rho, 1), n, c + rho, -1), 'corridor');
    [c - rho, c + rho].forEach((cc) => setLine(p, s('line', { class: 'margin-line' }, p.clip), n, cc));
    setLine(p, s('line', { class: 'boundary' }, p.clip), n, c);
    m.sv.forEach((i) => drawRing(p, p.clip, X[i], 'ring ring-hero', 1.7));
    X.forEach((q, i) => drawPoint(p, p.clip, q, y[i], 'pt-hero', 1.6));
  }

  // ---------- Visualization 1 ----------
  function fig1() {
    const host = $('fig1');
    if (!host) return;
    const p = fruitPlot(host, 'Scatter plot of apples and oranges by weight and color, with one unlabeled fruit between the groups');
    const { X, y } = SVM.fruit();
    X.forEach((q, i) => drawPoint(p, p.top, q, y[i]));
    drawUnknown(p, p.top, SVM.newFruit, false);
  }

  // ---------- Visualization 2 ----------
  const demo = (() => {
    const w = [3, 5], b = -4, nw = Math.hypot(3, 5);
    return { w, b, nw, n: [w[0] / nw, w[1] / nw], c: -b / nw };
  })();

  function fig2() {
    const host = $('fig2');
    if (!host) return;
    const p = fruitPlot(host, 'A straight line splits the plane into an apple region and an orange region; the new fruit falls on the orange side');
    const { n, c } = demo;
    const big = boxPoly(p.box, 0.1);
    poly(p, p.clip, clipHalf(big, n, c, -1), 'region-apple');
    poly(p, p.clip, clipHalf(big, n, c, 1), 'region-orange');
    const bl = s('line', { class: 'boundary' }, p.clip);
    setLine(p, bl, n, c);
    labelAlong(p, p.top, n, c, 0.03, 'wᵀx + b = 0', 'mlabel halo', 8);
    text(p.top, p.X(0.97), p.Y(0.035), 'f(x) < 0', 'mlabel region-label', 'end');
    text(p.top, p.X(0.03), p.Y(0.95), 'f(x) > 0', 'mlabel region-label', 'start');
    const a0 = [0.25, (c - n[0] * 0.25) / n[1]];
    arrow(p, p.top, a0, [a0[0] + 0.16 * n[0], a0[1] + 0.16 * n[1]], 'accent');
    text(p.top, p.X(a0[0] + 0.16 * n[0]) + 6, p.Y(a0[1] + 0.16 * n[1]) - 4, 'w', 'mlabel accent halo');
    const { X, y } = SVM.fruit();
    X.forEach((q, i) => drawPoint(p, p.top, q, y[i]));
    const q = SVM.newFruit;
    drawUnknown(p, p.top, q, true);
    const lx = 0.70, ly = 0.38;
    seg(p, p.top, [q[0] + 0.02, q[1] - 0.025], [lx - 0.01, ly + 0.02], 'leader');
    text(p.top, p.X(lx), p.Y(ly), 'New fruit: f(x) > 0', 'callout halo', 'start');
    text(p.top, p.X(lx), p.Y(ly) + 17, 'predicted orange', 'callout callout-strong halo', 'start');
  }

  // ---------- Visualization 3 ----------
  // Geometry of f(x): the projection of x onto w, the position of the boundary along w,
  // and the distance from x to the boundary, which equals the gap between the two.
  function rotatedText(p, g, q, dir, str, cls, offset) {
    let ang = (Math.atan2(-dir[1], dir[0]) * 180) / Math.PI;
    if (ang > 90) ang -= 180;
    if (ang <= -90) ang += 180;
    return s('text', {
      x: 0, y: 0, class: cls, 'text-anchor': 'middle', text: str,
      transform: `translate(${p.X(q[0]).toFixed(1)} ${p.Y(q[1]).toFixed(1)}) rotate(${ang.toFixed(2)}) translate(0 ${-(offset || 0)})`,
    }, g);
  }
  function rightAngle(p, g, corner, u, v, r) {
    const a = [corner[0] + r * u[0], corner[1] + r * u[1]];
    const b = [a[0] + r * v[0], a[1] + r * v[1]];
    const c = [corner[0] + r * v[0], corner[1] + r * v[1]];
    s('polyline', { points: polyPts(p, [a, b, c]), class: 'right-angle' }, g);
  }
  const add = (a, b, k) => [a[0] + k * b[0], a[1] + k * b[1]];

  function fig3() {
    const host = $('fig3');
    if (!host) return;
    const p = makePlot(host, {
      W: 560, H: 500, m: { l: 0, t: 0, r: 0, b: 0 }, domain: [-0.32, 1.08, -0.2, 1.05], noFrame: true,
      label: 'Vector diagram: the projection of x onto the direction of w, the point where the boundary crosses that direction, and the distance from x to the boundary',
    });
    const g = p.top;
    const { n, c } = demo;
    const e = [n[1], -n[0]];        // along the boundary, towards the lower right
    const left = [-n[1], n[0]];     // perpendicular to w, towards the upper left
    const O = [0, 0], x = [0.75, 0.55];
    const sProj = n[0] * x[0] + n[1] * x[1];
    const P = [sProj * n[0], sProj * n[1]];          // projection of x onto the direction of w
    const Q = [c * n[0], c * n[1]];                  // where the boundary crosses that direction
    const F = add(x, n, -(sProj - c));               // foot of the perpendicular from x to the boundary

    // Regions and grid
    const box = [[0, 0], [1.02, 0], [1.02, 1.0], [0, 1.0]];
    poly(p, g, clipHalf(box, n, c, -1), 'region-apple');
    poly(p, g, clipHalf(box, n, c, 1), 'region-orange');
    [0.2, 0.4, 0.6, 0.8, 1.0].forEach((t) => {
      seg(p, g, [t, 0], [t, 1.0], 'grid-line');
      seg(p, g, [0, t], [1.02, t], 'grid-line');
    });

    // Axes
    arrow(p, g, O, [1.06, 0], 'axis');
    arrow(p, g, O, [0, 1.03], 'axis');
    text(g, p.X(1.05), p.Y(0) - 10, 'Weight', 'axis-name', 'end');
    text(g, p.X(0) + 10, p.Y(1.03) + 6, 'Color', 'axis-name', 'start');
    text(g, p.X(0) - 8, p.Y(0) + 20, 'O', 'axis-name', 'end');

    // Decision boundary
    const bl = lineInBox(n, c, [-0.06, 1.08, -0.2, 1.0]);
    seg(p, g, bl[0], bl[1], 'boundary');
    labelAlong(p, g, n, c, 0.75, 'Decision boundary', 'axis-name halo', 9);
    labelAlong(p, g, n, c, 0.80, 'wᵀx + b = 0', 'mlabel halo', -20);

    // Direction of w, extended past the projection
    seg(p, g, O, add(O, n, 1.13), 'w-dir');

    // Dimension arrows along w: the projection of x and the position of the boundary
    const o1 = 0.1, o2 = 0.2;
    seg(p, g, add(O, left, 0.02), add(O, left, o2 + 0.03), 'witness');
    seg(p, g, add(P, left, 0.02), add(P, left, o1 + 0.03), 'witness witness-accent');
    seg(p, g, add(Q, left, 0.02), add(Q, left, o2 + 0.03), 'witness');
    arrow(p, g, add(O, left, o1), add(P, left, o1), 'accent-thin', true);
    arrow(p, g, add(O, left, o2), add(Q, left, o2), 'fg-thin', true);
    rotatedText(p, g, add(add(O, left, o1), n, sProj / 2), n, '‖x‖ cos θ = wᵀx / ‖w‖', 'mlabel accent halo', 8);
    rotatedText(p, g, add(add(O, left, o2), n, c / 2), n, '−b / ‖w‖', 'mlabel halo', 8);

    // Projection of x onto the direction of w
    seg(p, g, x, P, 'proj-dash');
    rightAngle(p, g, P, [-n[0], -n[1]], e, 0.028);
    rightAngle(p, g, Q, n, e, 0.028);
    rightAngle(p, g, F, n, e, 0.028);

    // The two equal distances
    seg(p, g, Q, P, 'dist');
    seg(p, g, x, F, 'dist-dash');

    // Vectors from the origin and the angle between them
    const a1 = Math.atan2(x[1], x[0]), a2 = Math.atan2(n[1], n[0]), R = 0.12;
    const arc = [];
    for (let t = 0; t <= 1.0001; t += 0.1) arc.push([R * Math.cos(lerp(a1, a2, t)), R * Math.sin(lerp(a1, a2, t))]);
    s('polyline', { points: polyPts(p, arc), class: 'arc' }, g);
    const am = (a1 + a2) / 2;
    text(g, p.X(0.165 * Math.cos(am)), p.Y(0.165 * Math.sin(am)) + 5, 'θ', 'mlabel halo', 'middle');
    arrow(p, g, O, x, 'orange');
    arrow(p, g, O, add(O, n, 0.24), 'accent-thick');

    // Points
    s('circle', { cx: p.X(Q[0]), cy: p.Y(Q[1]), r: 5, class: 'pt-white' }, g);
    s('circle', { cx: p.X(P[0]), cy: p.Y(P[1]), r: 5, class: 'pt-dist' }, g);
    s('circle', { cx: p.X(F[0]), cy: p.Y(F[1]), r: 5, class: 'pt-dist' }, g);
    drawPoint(p, g, x, 1, '', 1.3);

    // Labels
    const wTip = add(O, n, 0.24);
    text(g, p.X(wTip[0]) + 12, p.Y(wTip[1]) + 4, 'w', 'mlabel accent strong halo');
    const xm = [x[0] * 0.5, x[1] * 0.5];
    text(g, p.X(xm[0]) - 4, p.Y(xm[1]) - 12, 'x', 'mlabel orange-text strong halo', 'middle');
    text(g, p.X(x[0]) + 14, p.Y(x[1]) - 12, 'Orange', 'axis-name orange-text halo');
    text(g, p.X(P[0]) + 14, p.Y(P[1]) - 10, 'Projection of x', 'axis-name dist-text halo');
    const dm = [(x[0] + F[0]) / 2, (x[1] + F[1]) / 2];
    text(g, p.X(dm[0]) + 14, p.Y(dm[1]) + 6, 'f(x) / ‖w‖', 'mlabel dist-text strong halo');
  }

  // ---------- Visualization 4 (interactive + animated) ----------
  function fig4() {
    const host = $('fig4');
    if (!host) return;
    const p = fruitPlot(host, 'Interactive plot: a boundary with its margin corridor over the fruit data');
    const H = hardModel();
    const opt = { phi: (Math.atan2(H.w[1], H.w[0]) * 180) / Math.PI, c: H.c, rho: H.rho };
    const { X, y } = H;
    const big = boxPoly(p.box, 0.1);
    const corr = s('polygon', { class: 'corridor' }, p.clip);
    const mPlus = s('line', { class: 'margin-line' }, p.clip);
    const mMinus = s('line', { class: 'margin-line' }, p.clip);
    const bnd = s('line', { class: 'boundary' }, p.clip);
    const wA = s('line', { class: 'vec vec-accent', 'marker-end': marker(p, 'accent') }, p.top);
    const ringG = s('g', null, p.top);
    const pts = X.map((q, i) => drawPoint(p, p.top, q, y[i]));

    const angle = $('fig4-angle'), shift = $('fig4-shift'), btn = $('fig4-find');
    const angleOut = $('fig4-angle-out'), shiftOut = $('fig4-shift-out');
    const widthOut = $('fig4-width'), accOut = $('fig4-acc'), status = $('fig4-status');
    let found = false, busy = false;

    function evaluate(phi, c) {
      const r = (phi * Math.PI) / 180, n = [Math.cos(r), Math.sin(r)];
      let correct = 0, rho = Infinity;
      const dist = X.map((q, i) => {
        const v = n[0] * q[0] + n[1] * q[1] - c;
        if (Math.sign(v) === y[i]) correct++;
        rho = Math.min(rho, Math.abs(v));
        return v;
      });
      const valid = correct === X.length;
      const closest = valid ? dist.map((v, i) => (Math.abs(v) - rho < 2e-3 ? i : -1)).filter((i) => i >= 0) : [];
      return { n, dist, correct, valid, rho: valid ? rho : 0, closest };
    }

    function render(phi, c, rhoShow, ringMode) {
      const ev = evaluate(phi, c);
      const n = ev.n;
      const rho = rhoShow === undefined ? ev.rho : rhoShow;
      if (ev.valid && rho > 1e-4) {
        corr.setAttribute('points', polyPts(p, clipHalf(clipHalf(big, n, c - rho, 1), n, c + rho, -1)));
        corr.setAttribute('visibility', 'visible');
        setLine(p, mPlus, n, c + rho);
        setLine(p, mMinus, n, c - rho);
      } else {
        corr.setAttribute('visibility', 'hidden');
        mPlus.setAttribute('visibility', 'hidden');
        mMinus.setAttribute('visibility', 'hidden');
      }
      setLine(p, bnd, n, c);
      // Draw w from the middle of the visible part of the line, so it stays inside the plot.
      const vis = lineInBox(n, c, p.box, 0);
      wA.setAttribute('visibility', vis ? 'visible' : 'hidden');
      const a0 = vis ? [(vis[0][0] + vis[1][0]) / 2, (vis[0][1] + vis[1][1]) / 2] : [0.5, 0.5];
      wA.setAttribute('x1', p.X(a0[0])); wA.setAttribute('y1', p.Y(a0[1]));
      wA.setAttribute('x2', p.X(a0[0] + 0.11 * n[0])); wA.setAttribute('y2', p.Y(a0[1] + 0.11 * n[1]));
      pts.forEach((el, i) => el.classList.toggle('wrong', Math.sign(ev.dist[i]) !== y[i]));
      ringG.replaceChildren();
      if (ev.valid && ringMode !== 'none') {
        ev.closest.forEach((i) => drawRing(p, ringG, X[i], ringMode === 'sv' ? 'ring ring-pop' : 'ring'));
      }
      angleOut.textContent = `${Math.round(phi)}°`;
      shiftOut.textContent = c.toFixed(3);
      widthOut.textContent = ev.valid ? (2 * rho).toFixed(3) : '—';
      accOut.textContent = `${Math.round((100 * ev.correct) / X.length)}%`;
      return ev;
    }

    function updateStatus(ev) {
      if (found) {
        status.textContent = `This is the widest possible corridor, 2ρ = ${(2 * opt.rho).toFixed(3)}. The ringed points are the support vectors.`;
        status.dataset.state = 'best';
      } else if (ev.valid) {
        status.textContent = 'Every point is on the correct side. The rings mark the closest points, which limit the corridor.';
        status.dataset.state = 'ok';
      } else {
        status.textContent = 'Some points are on the wrong side of the line, so there is no valid corridor.';
        status.dataset.state = 'bad';
      }
    }

    function fromSliders() {
      if (busy) return;
      found = false;
      updateStatus(render(+angle.value, +shift.value));
    }
    angle.addEventListener('input', fromSliders);
    shift.addEventListener('input', fromSliders);

    function animate(duration, step) {
      return new Promise((resolve) => {
        if (reduceMotion) { step(1); resolve(); return; }
        const t0 = performance.now();
        function frame(now) {
          const t = clamp01((now - t0) / duration);
          step(ease(t));
          if (t < 1) requestAnimationFrame(frame); else resolve();
        }
        requestAnimationFrame(frame);
      });
    }

    // For a fixed direction of w, the widest valid corridor sits halfway between the classes.
    function bestShift(phi) {
      const r = (phi * Math.PI) / 180, n = [Math.cos(r), Math.sin(r)];
      let hiApple = -Infinity, loOrange = Infinity;
      X.forEach((q, i) => {
        const v = n[0] * q[0] + n[1] * q[1];
        if (y[i] < 0) hiApple = Math.max(hiApple, v); else loOrange = Math.min(loOrange, v);
      });
      return (hiApple + loOrange) / 2;
    }

    btn.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      btn.disabled = true; angle.disabled = true; shift.disabled = true;
      const phi0 = +angle.value, c0 = +shift.value;
      status.textContent = 'Searching for the widest corridor\u2026';
      status.dataset.state = 'ok';
      // 1. Keep the direction and slide the line to the middle: the corridor widens.
      const c1 = bestShift(phi0);
      await animate(700, (t) => render(phi0, lerp(c0, c1, t)));
      // 2. Turn towards the best direction, always showing the widest corridor for each angle.
      await animate(1600, (t) => { const phi = lerp(phi0, opt.phi, t); render(phi, bestShift(phi)); });
      angle.value = opt.phi; shift.value = opt.c;
      found = true;
      updateStatus(render(opt.phi, opt.c, undefined, 'sv'));
      busy = false;
      btn.disabled = false; angle.disabled = false; shift.disabled = false;
    });

    updateStatus(render(+angle.value, +shift.value));
  }

  // ---------- Visualization 5 ----------
  function fig5() {
    const host = $('fig5');
    if (!host) return;
    const p = fruitPlot(host, 'The optimal boundary with the corridor edges at f(x) = -1 and f(x) = +1, each at distance 1 over the norm of w');
    const { X, y, m, n, c, rho } = hardModel();
    const big = boxPoly(p.box, 0.1);
    poly(p, p.clip, clipHalf(clipHalf(big, n, c - rho, 1), n, c + rho, -1), 'corridor');
    [c - rho, c + rho].forEach((cc) => setLine(p, s('line', { class: 'margin-line' }, p.clip), n, cc));
    setLine(p, s('line', { class: 'boundary' }, p.clip), n, c);

    // labels along the three lines, near the top-left
    labelAlong(p, p.top, n, c + rho, 0.24, 'wᵀx + b = +1', 'mlabel halo', 7);
    labelAlong(p, p.top, n, c, 0.04, 'wᵀx + b = 0', 'mlabel halo', 7);
    labelAlong(p, p.top, n, c - rho, 0.01, 'wᵀx + b = −1', 'mlabel halo', 7, false);

    // measurements
    const p0 = [0.66, 0.34];
    const up = [p0[0] + rho * n[0], p0[1] + rho * n[1]], dn = [p0[0] - rho * n[0], p0[1] - rho * n[1]];
    arrow(p, p.top, p0, up, 'hl');
    arrow(p, p.top, p0, dn, 'hl');
    dot(p, p.top, p0, 'dot');
    const d = [n[1], -n[0]];
    text(p.top, p.X((p0[0] + up[0]) / 2 + 0.03 * d[0]), p.Y((p0[1] + up[1]) / 2 + 0.03 * d[1]) + 4, '1 / ‖w‖', 'mlabel hl-text halo');
    text(p.top, p.X((p0[0] + dn[0]) / 2 + 0.03 * d[0]), p.Y((p0[1] + dn[1]) / 2 + 0.03 * d[1]) + 4, '1 / ‖w‖', 'mlabel hl-text halo');
    const p1 = [0.86, 0.14];
    const a = [p1[0] - rho * n[0], p1[1] - rho * n[1]], b = [p1[0] + rho * n[0], p1[1] + rho * n[1]];
    arrow(p, p.top, a, b, 'hl', true);
    text(p.top, p.X(p1[0] - 0.03 * d[0]) - 4, p.Y(p1[1] - 0.03 * d[1]) + 2, '2 / \u2016w\u2016', 'mlabel hl-text halo', 'end');

    // w
    const w0 = [0.42, 0.58];
    arrow(p, p.top, w0, [w0[0] + 0.1 * n[0], w0[1] + 0.1 * n[1]], 'accent');
    text(p.top, p.X(w0[0] + 0.1 * n[0]) - 6, p.Y(w0[1] + 0.1 * n[1]) - 6, 'w', 'mlabel accent halo', 'end');

    X.forEach((q, i) => drawPoint(p, p.top, q, y[i]));
    m.sv.forEach((i) => drawRing(p, p.top, X[i]));
  }

  // ---------- Visualization 6 ----------
  function fig6() {
    const host = $('fig6');
    if (!host) return;
    const p = fruitPlot(host, 'A soft-margin SVM on overlapping fruit data, with three marked points that have zero, small and large slack');
    const S = softModel();
    const { X, y, m, n, c, rho, xi, reps } = S;
    const big = boxPoly(p.box, 0.1);
    poly(p, p.clip, clipHalf(clipHalf(big, n, c - rho, 1), n, c + rho, -1), 'corridor');
    [c - rho, c + rho].forEach((cc) => setLine(p, s('line', { class: 'margin-line' }, p.clip), n, cc));
    setLine(p, s('line', { class: 'boundary' }, p.clip), n, c);
    const svSet = new Set(m.sv);
    X.forEach((q, i) => {
      if (svSet.has(i)) drawRing(p, p.top, q, 'ring ring-thin');
    });
    X.forEach((q, i) => drawPoint(p, p.top, q, y[i], xi[i] > 1e-3 ? 'violator' : ''));
    const labels = [
      ['A', reps.A, 'ξ = 0'],
      ['B', reps.B, `ξ = ${xi[reps.B].toFixed(2)}`],
      ['C', reps.C, `ξ = ${xi[reps.C].toFixed(2)}`],
    ];
    const screenPts = X.map((q) => [p.X(q[0]), p.Y(q[1])]);
    const placed = [];
    labels.forEach(([L, i, str]) => {
      if (i < 0) return;
      const [px, py] = screenPts[i];
      const w = 14 + str.length * 7.2, h = 15;
      const cands = [
        [14, -10, 'start'], [-14, -10, 'end'], [14, 20, 'start'], [-14, 20, 'end'],
        [0, -16, 'middle'], [0, 28, 'middle'], [24, 5, 'start'], [-24, 5, 'end'],
      ];
      let best = null, bestScore = Infinity;
      cands.forEach(([dx, dy, anc]) => {
        const x = px + dx, yb = py + dy;
        const x0 = anc === 'start' ? x : anc === 'end' ? x - w : x - w / 2;
        const box = [x0 - 3, yb - h, x0 + w + 3, yb + 4];
        let score = 0;
        screenPts.forEach(([qx, qy]) => {
          if (qx > box[0] - 8 && qx < box[2] + 8 && qy > box[1] - 8 && qy < box[3] + 8) score += 1;
        });
        placed.forEach((b) => { if (box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]) score += 5; });
        if (box[0] < p.m.l || box[2] > p.m.l + p.pw || box[1] < p.m.t || box[3] > p.m.t + p.ph) score += 10;
        if (score < bestScore) { bestScore = score; best = { x, yb, anc, box }; }
      });
      placed.push(best.box);
      const t = text(p.top, best.x, best.yb, '', 'callout halo', best.anc);
      s('tspan', { class: 'callout-strong', text: L + '  ' }, t);
      s('tspan', { class: 'mtspan', text: str }, t);
    });
  }

  // ---------- Visualization 7 ----------
  function fig7() {
    const host = $('fig7');
    if (!host) return;
    const p = makePlot(host, {
      W: 560, H: 330, m: { l: 52, t: 46, r: 18, b: 50 },
      domain: [-2, 3, 0, 3], xticks: [-2, -1, 0, 1, 2, 3], yticks: [0, 1, 2, 3],
      xLabel: 'Functional margin M', yLabel: 'Hinge loss L(M)',
      label: 'Plot of the hinge loss: it falls linearly to zero at M = 1 and stays zero after that',
    });
    s('rect', { x: p.X(-2), y: p.Y(3), width: p.X(0) - p.X(-2), height: p.ph, class: 'band-bad' }, p.clip);
    s('rect', { x: p.X(0), y: p.Y(3), width: p.X(1) - p.X(0), height: p.ph, class: 'band-warn' }, p.clip);
    s('rect', { x: p.X(1), y: p.Y(3), width: p.X(3) - p.X(1), height: p.ph, class: 'band-good' }, p.clip);
    text(p.top, (p.X(-2) + p.X(0)) / 2, p.m.t - 12, 'Misclassified', 'band-label', 'middle');
    const mt = text(p.top, (p.X(0) + p.X(1)) / 2, p.m.t - 25, '', 'band-label', 'middle');
    s('tspan', { x: (p.X(0) + p.X(1)) / 2, dy: 0, text: 'Correct, but' }, mt);
    s('tspan', { x: (p.X(0) + p.X(1)) / 2, dy: 13, text: 'inside the margin' }, mt);
    text(p.top, (p.X(1) + p.X(3)) / 2, p.m.t - 12, 'No penalty', 'band-label', 'middle');
    seg(p, p.clip, [0, 0], [0, 3], 'guide');
    seg(p, p.clip, [1, 0], [1, 3], 'guide');
    s('polyline', { points: polyPts(p, [[-2, 3], [1, 0], [3, 0]]), class: 'curve' }, p.clip);
    dot(p, p.top, [0, 1], 'dot dot-big');
    dot(p, p.top, [1, 0], 'dot dot-big');
    text(p.top, p.X(0) + 9, p.Y(1) - 6, '(0, 1)', 'mlabel halo');
    text(p.top, p.X(1) + 8, p.Y(0) - 30, '(1, 0)', 'mlabel halo');
    text(p.top, p.X(-0.95), p.Y(2.5), 'L(M) = max(0, 1 \u2212 M)', 'mlabel accent halo', 'start');
    // the three marked points from Visualization 6
    const S = softModel();
    ['A', 'B', 'C'].forEach((L) => {
      const i = S.reps[L];
      if (i < 0) return;
      const M = S.M[i], loss = Math.max(0, 1 - M);
      s('circle', { cx: p.X(M), cy: p.Y(loss), r: 6, class: 'rep' }, p.top);
      if (L === 'A') text(p.top, p.X(M) + 10, p.Y(loss) - 9, L, 'callout callout-strong halo', 'start');
      else text(p.top, p.X(M) - 10, p.Y(loss) - 8, L, 'callout callout-strong halo', 'end');
    });
  }

  // ---------- Canvas helpers ----------
  function fitCanvas(cv, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }
  function onThemeChange(cb) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', cb);
    new MutationObserver(cb).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
  }
  function canvasPoint(ctx, x, y, kind, col, surface, k) {
    k = k || 1;
    ctx.fillStyle = col;
    ctx.strokeStyle = surface;
    ctx.lineWidth = 1.5 * k;
    ctx.beginPath();
    if (kind === 'circle') ctx.arc(x, y, 5.5 * k, 0, 2 * Math.PI);
    else ctx.rect(x - 5 * k, y - 5 * k, 10 * k, 10 * k);
    ctx.fill();
    ctx.stroke();
  }

  // ---------- Visualization 8 (animated) ----------
  function fig8() {
    const cvA = $('fig8a'), cvB = $('fig8b');
    if (!cvA || !cvB) return;
    const { X, y } = SVM.delivery(3);
    const t = 1; // plane height; circle radius sqrt(t) = 1
    const stage = $('fig8-stage'), playBtn = $('fig8-play'), scrub = $('fig8-progress');
    const T = { hold: 500, lift: 2200, gap1: 200, plane: 900, gap2: 400, drop: 1300 };
    const total = T.hold + T.lift + T.gap1 + T.plane + T.gap2 + T.drop;
    let progress = total; // start at the final frame
    let running = false;

    function phases(ms) {
      let r = ms - T.hold;
      const lift = clamp01(r / T.lift); r -= T.lift + T.gap1;
      const plane = clamp01(r / T.plane); r -= T.plane + T.gap2;
      const drop = clamp01(r / T.drop);
      return { lift: ease(lift), plane: ease(plane), drop: ease(drop), all: clamp01(ms / total) };
    }
    function stageText(ph) {
      if (ph.drop > 0) return 'Seen from above, the plane meets the paraboloid along the circle x₁² + x₂² = 1.';
      if (ph.plane > 0) return 'A flat plane x₃ = 1 now separates the two classes.';
      if (ph.lift > 0) return 'Each point rises to the height x₃ = x₁² + x₂².';
      return 'The points start in the original plane.';
    }

    let sizeA = 0;
    function draw() {
      const ph = phases(progress);
      const colors = {
        fg: css('--ink'), muted: css('--ink-soft'), rule: css('--rule'), surface: css('--paper'),
        accent: css('--accent'), good: css('--apple'), bad: css('--red'),
      };
      const wrap = cvA.parentElement.parentElement;
      const twoCol = getComputedStyle(wrap).gridTemplateColumns.trim().split(/\s+/).length > 1;
      if (wrap.clientWidth < 160) return; // not laid out yet; the ResizeObserver will draw it
      const W = twoCol ? Math.floor((wrap.clientWidth - 24) / 2) : Math.min(wrap.clientWidth, 460);
      sizeA = wrap.clientWidth;

      // Left: original space
      const hA = W;
      const a = fitCanvas(cvA, W, hA);
      const D = 2.15, pad = 22;
      const sc = (W - 2 * pad) / (2 * D);
      const toA = (q) => [W / 2 + q[0] * sc, hA / 2 - q[1] * sc];
      a.clearRect(0, 0, W, hA);
      a.strokeStyle = colors.rule; a.lineWidth = 1;
      a.strokeRect(pad, pad, W - 2 * pad, hA - 2 * pad);
      a.beginPath(); a.moveTo(W / 2, pad); a.lineTo(W / 2, hA - pad); a.moveTo(pad, hA / 2); a.lineTo(W - pad, hA / 2); a.stroke();
      a.fillStyle = colors.muted; a.font = `italic 14px ${css('--serif')}`;
      a.fillText('x₁', W - pad - 18, hA / 2 - 6);
      a.fillText('x₂', W / 2 + 6, pad + 16);
      X.forEach((q, i) => { const [px, py] = toA(q); canvasPoint(a, px, py, y[i] > 0 ? 'circle' : 'square', y[i] > 0 ? colors.good : colors.bad, colors.surface); });
      if (ph.drop > 0) {
        a.save();
        a.globalAlpha = ph.drop;
        a.strokeStyle = colors.accent; a.lineWidth = 2; a.setLineDash([6, 5]);
        a.beginPath(); a.arc(W / 2, hA / 2, Math.sqrt(t) * sc, 0, 2 * Math.PI); a.stroke();
        a.restore();
      }

      // Right: lifted space
      const hB = Math.round(W * 0.92);
      const b = fitCanvas(cvB, W, hB);
      b.clearRect(0, 0, W, hB);
      const az = ((-35 + 14 * Math.sin(Math.PI * ph.all)) * Math.PI) / 180;
      const el = (24 * Math.PI) / 180, zs = 0.42;
      const k = Math.min(W / 6.0, hB / 4.6);
      const cx = W / 2, cy = hB - 1.55 * k - 10;
      function P3(x, yy, z) {
        const Xr = x * Math.cos(az) - yy * Math.sin(az);
        const Yr = x * Math.sin(az) + yy * Math.cos(az);
        return { u: cx + k * Xr, v: cy - k * (z * zs * Math.cos(el) + Yr * Math.sin(el)), depth: Yr * Math.cos(el) - z * zs * Math.sin(el) };
      }
      function path3(pts, close) {
        b.beginPath();
        pts.forEach((q, i) => { const r = P3(q[0], q[1], q[2]); if (i) b.lineTo(r.u, r.v); else b.moveTo(r.u, r.v); });
        if (close) b.closePath();
      }
      function circle3(r, z) {
        const pts = [];
        for (let i = 0; i <= 64; i++) { const a2 = (i / 64) * 2 * Math.PI; pts.push([r * Math.cos(a2), r * Math.sin(a2), z]); }
        return pts;
      }
      // floor and axes
      b.strokeStyle = colors.rule; b.lineWidth = 1;
      path3([[-2, -2, 0], [2, -2, 0], [2, 2, 0], [-2, 2, 0]], true); b.stroke();
      b.strokeStyle = colors.muted; b.globalAlpha = 0.7;
      path3([[-2.2, 0, 0], [2.2, 0, 0]]); b.stroke();
      path3([[0, -2.2, 0], [0, 2.2, 0]]); b.stroke();
      path3([[0, 0, 0], [0, 0, 4.2]]); b.stroke();
      b.globalAlpha = 1;
      b.fillStyle = colors.muted; b.font = `italic 14px ${css('--serif')}`;
      let r0 = P3(2.4, 0, 0); b.fillText('x₁', r0.u - 6, r0.v + 4);
      r0 = P3(0, 2.4, 0); b.fillText('x₂', r0.u - 6, r0.v + 4);
      r0 = P3(0, 0, 4.4); b.fillText('x₃', r0.u - 7, r0.v);

      // paraboloid wireframe
      if (ph.lift > 0) {
        b.save();
        b.globalAlpha = 0.45 * ph.lift;
        b.strokeStyle = colors.muted; b.lineWidth = 0.8;
        [0.5, 1, 1.5, 1.95].forEach((r) => { path3(circle3(r, ph.lift * r * r)); b.stroke(); });
        for (let i = 0; i < 12; i++) {
          const a2 = (i / 12) * 2 * Math.PI, pts = [];
          for (let j = 0; j <= 20; j++) { const r = (j / 20) * 1.95; pts.push([r * Math.cos(a2), r * Math.sin(a2), ph.lift * r * r]); }
          path3(pts); b.stroke();
        }
        b.restore();
      }
      const pts3 = X.map((q, i) => {
        const z = ph.lift * (q[0] * q[0] + q[1] * q[1]);
        return Object.assign(P3(q[0], q[1], z), { z, lab: y[i] });
      });
      const below = pts3.filter((q) => q.z <= t).sort((m1, m2) => m2.depth - m1.depth);
      const above = pts3.filter((q) => q.z > t).sort((m1, m2) => m2.depth - m1.depth);
      const drawP = (q) => canvasPoint(b, q.u, q.v, q.lab > 0 ? 'circle' : 'square', q.lab > 0 ? colors.good : colors.bad, colors.surface);
      below.forEach(drawP);
      if (ph.plane > 0) {
        b.save();
        b.globalAlpha = 0.18 * ph.plane;
        b.fillStyle = colors.accent;
        path3([[-2.1, -2.1, t], [2.1, -2.1, t], [2.1, 2.1, t], [-2.1, 2.1, t]], true); b.fill();
        b.globalAlpha = 0.6 * ph.plane;
        b.strokeStyle = colors.accent; b.lineWidth = 1;
        b.stroke();
        b.globalAlpha = ph.plane;
        b.lineWidth = 2.2;
        path3(circle3(Math.sqrt(t), t)); b.stroke();
        b.restore();
        r0 = P3(2.1, -2.1, t);
        b.save(); b.globalAlpha = ph.plane; b.fillStyle = colors.accent;
        b.font = `italic 14px ${css('--serif')}`;
        b.fillText('x₃ = 1', r0.u + 6, r0.v + 4);
        b.restore();
      }
      above.forEach(drawP);
      if (ph.drop > 0) {
        b.save();
        b.strokeStyle = colors.accent; b.lineWidth = 2; b.setLineDash([6, 5]);
        b.globalAlpha = Math.min(1, ph.drop * 1.5);
        path3(circle3(Math.sqrt(t), t * (1 - ph.drop))); b.stroke();
        b.restore();
      }
      stage.textContent = progress < total ? stageText(ph) : 'The plane x₃ = 1 in the lifted space is the circle x₁² + x₂² = 1 in the original space.';
      scrub.value = String(Math.round((1000 * progress) / total));
    }

    // Playback: the slider is the timeline; Play runs it forward from the current position.
    let raf = 0;
    function setPlaying(on) {
      running = on;
      playBtn.textContent = on ? 'Pause' : 'Play';
      playBtn.setAttribute('aria-pressed', String(on));
      if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    function play() {
      if (progress >= total) progress = 0;
      setPlaying(true);
      let last = performance.now();
      function frame(now) {
        progress = Math.min(total, progress + (now - last));
        last = now;
        draw();
        if (progress < total && running) raf = requestAnimationFrame(frame);
        else setPlaying(false);
      }
      raf = requestAnimationFrame(frame);
    }
    playBtn.addEventListener('click', () => (running ? setPlaying(false) : play()));
    scrub.addEventListener('input', () => {
      setPlaying(false);
      progress = (+scrub.value / 1000) * total;
      draw();
    });
    new ResizeObserver(() => { const w = cvA.parentElement.parentElement.clientWidth; if (Math.abs(w - sizeA) > 1) draw(); }).observe(cvA.parentElement.parentElement);
    draw();
    onThemeChange(() => { if (!running) draw(); });
  }

  // ---------- Visualization 9 (interactive playground) ----------
  function fig9() {
    const cv = $('fig9');
    if (!cv) return;
    const defaults = { ds: 'fruit', kernel: 'linear', logC: 0, degree: 2, logG: 0 };
    const state = Object.assign({}, defaults);
    // Each dataset is split into training and test points (see svm-core.js). The plot shows the
    // training points; tuning.js holds the cross-validated hyperparameter search results.
    const cls = { fruit: ['apple', 'orange'], delivery: ['bad', 'good'] };
    const data = {};
    Object.keys(SVM.playground).forEach((name) => {
      const ds = SVM.playground[name];
      const parts = ds.make();
      data[name] = {
        X: parts.train.X, y: parts.train.y, domain: ds.domain, norm: ds.norm, cls: cls[name],
        testX: parts.test.X.map(ds.norm), testY: parts.test.y,
      };
    });
    const tuning = window.SVM_TUNING || {};
    const ui = {
      ds: document.querySelectorAll('[data-fig9-ds]'),
      kernel: document.querySelectorAll('[data-fig9-kernel]'),
      C: $('fig9-c'), Cout: $('fig9-c-out'),
      degree: $('fig9-degree'), degreeRow: $('fig9-degree-row'),
      gamma: $('fig9-gamma'), gammaOut: $('fig9-gamma-out'), gammaRow: $('fig9-gamma-row'),
      acc: $('fig9-acc'), cv: $('fig9-cv'), test: $('fig9-test'), testN: $('fig9-test-n'), nsv: $('fig9-nsv'), note: $('fig9-note'), reset: $('fig9-reset'),
      best: $('fig9-best'), split: $('fig9-split'),
      zoomIn: $('fig9-zoom-in'), zoomOut: $('fig9-zoom-out'), zoomFit: $('fig9-zoom-fit'),
      legendA: $('fig9-leg-a'), legendB: $('fig9-leg-b'),
    };
    const fmtNum = (v) => (v >= 100 ? Math.round(v).toString() : v >= 1 ? (+v.toPrecision(3)).toString() : (+v.toPrecision(2)).toString());
    let model = null, grid = null, size = 0, layout = null;
    const N = 121;
    const MAX_ZOOM = 8;
    // The visible window: centre (cx, cy) and half-width h in data units. null = the whole dataset.
    let view = null;
    function baseView() {
      const [x0, x1, y0, y1] = data[state.ds].domain;
      return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, h: (x1 - x0) / 2 };
    }
    function currentView() { return view || baseView(); }
    function viewDomain() {
      const v = currentView();
      return [v.cx - v.h, v.cx + v.h, v.cy - v.h, v.cy + v.h];
    }
    function clampView(v) {
      const b = baseView();
      v.h = Math.min(b.h, Math.max(b.h / MAX_ZOOM, v.h));
      const lim = b.h - v.h;
      v.cx = Math.min(b.cx + lim, Math.max(b.cx - lim, v.cx));
      v.cy = Math.min(b.cy + lim, Math.max(b.cy - lim, v.cy));
      return v;
    }

    function computeGrid() {
      const d = data[state.ds];
      const [x0, x1, y0, y1] = viewDomain();
      const V = new Float64Array(N * N);
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const q = [x0 + (i / (N - 1)) * (x1 - x0), y0 + (j / (N - 1)) * (y1 - y0)];
          V[j * N + i] = model.decision(d.norm(q));
        }
      }
      grid = V;
    }

    // Cross-validation trains five more models, so it runs after the plot has been drawn and its
    // results are cached by settings. Same folds and settings as tune.js, so the numbers match the table.
    const cvCache = new Map();
    let cvToken = 0;
    function settingsKey() {
      return [state.ds, state.kernel, state.logC, state.kernel === 'poly' ? state.degree : '', state.kernel === 'rbf' ? state.logG : ''].join('|');
    }
    function scheduleCV(Xn, y, opts) {
      const key = settingsKey();
      const token = ++cvToken;
      if (cvCache.has(key)) { ui.cv.textContent = cvCache.get(key); return; }
      ui.cv.textContent = '\u2026';
      setTimeout(() => {
        if (token !== cvToken) return; // the settings changed in the meantime
        const text = `${Math.round(100 * SVM.cvAccuracy(Xn, y, opts))}%`;
        cvCache.set(key, text);
        if (token === cvToken) ui.cv.textContent = text;
      }, 60);
    }

    function train() {
      const d = data[state.ds];
      const Xn = d.X.map(d.norm);
      const kern = SVM.makeKernel(state.kernel, state.degree, state.logG);
      const C = Math.pow(10, state.logC);
      const opts = Object.assign({ C, kernel: kern }, SVM.PLAYGROUND_OPTS);
      model = SVM.trainSVM(Xn, d.y, opts);
      scheduleCV(Xn, d.y, opts);
      computeGrid();
      let correct = 0;
      d.y.forEach((lab, i) => { if (Math.sign(model.fTrain[i]) === lab) correct++; });
      ui.acc.textContent = `${Math.round((100 * correct) / d.y.length)}%`;
      const testAcc = SVM.accuracy(model, d.testX, d.testY);
      ui.test.textContent = `${Math.round(100 * testAcc)}%`;
      ui.testN.textContent = `${Math.round(testAcc * d.testY.length)} of ${d.testY.length} correct`;
      ui.nsv.textContent = `${model.sv.length} of ${d.y.length}`;
    }

    const kernelName = { linear: 'Linear', poly: 'Polynomial', rbf: 'RBF' };
    const pct = (v) => `${(100 * v).toFixed(1)}%`;
    function settingsText(k, r) {
      const parts = [`C = ${fmtNum(Math.pow(10, r.logC))}`];
      if (k === 'poly') parts.push(`m = ${r.degree}`);
      if (k === 'rbf') parts.push(`\u03B3 = ${fmtNum(Math.pow(10, r.logG))}`);
      return parts.join(', ');
    }
    function renderBest() {
      const tun = tuning[state.ds];
      if (!tun || !ui.best) return;
      ui.split.textContent = `${tun.sizes.train} training points (the plot shows ${tun.sizes.shown} of them), ${tun.sizes.folds}-fold cross-validation, ${tun.sizes.test} test points, ${tun.candidates} settings tried.`;
      const rows = ['linear', 'poly', 'rbf'].map((k) => {
        const r = tun.kernels[k];
        const chosen = k === tun.chosen;
        return `<tr${chosen ? ' class="chosen"' : ''}>
          <td>${kernelName[k]}${chosen ? ' <span class="tag">best by cross-validation</span>' : ''}</td>
          <td>${settingsText(k, r)}</td>
          <td>${pct(r.cv)}</td>
          <td>${pct(r.test)} <span class="count">(${r.testCorrect} of ${tun.sizes.test})</span></td>
          <td><button type="button" class="btn btn-small" data-use="${k}">Use</button></td>
        </tr>`;
      }).join('');
      ui.best.innerHTML = rows;
      ui.best.querySelectorAll('[data-use]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.use, r = tun.kernels[k];
        state.kernel = k; state.logC = r.logC;
        if (k === 'poly') state.degree = r.degree;
        if (k === 'rbf') state.logG = r.logG;
        update();
      }));
    }

    function contour(ctx, level, toS) {
      const segs = [];
      for (let j = 0; j < N - 1; j++) {
        for (let i = 0; i < N - 1; i++) {
          const a = grid[j * N + i] - level, b = grid[j * N + i + 1] - level;
          const c = grid[(j + 1) * N + i + 1] - level, d = grid[(j + 1) * N + i] - level;
          const idx = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
          if (idx === 0 || idx === 15) continue;
          const e = [
            () => [i + a / (a - b), j],
            () => [i + 1, j + b / (b - c)],
            () => [i + d / (d - c), j + 1],
            () => [i, j + a / (a - d)],
          ];
          const ctr = a + b + c + d > 0;
          const table = {
            1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: ctr ? [[0, 1], [2, 3]] : [[3, 0], [1, 2]],
            6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: ctr ? [[3, 0], [1, 2]] : [[0, 1], [2, 3]],
            11: [[1, 2]], 12: [[3, 1]], 13: [[0, 1]], 14: [[3, 0]],
          }[idx];
          table.forEach(([e1, e2]) => segs.push([e[e1](), e[e2]()]));
        }
      }
      // join segments that share endpoints into continuous paths, so dashes stay even
      const key = (q) => `${Math.round(q[0] * 1e4)},${Math.round(q[1] * 1e4)}`;
      const ends = new Map();
      segs.forEach((sg, k) => {
        [0, 1].forEach((side) => {
          const kk = key(sg[side]);
          if (!ends.has(kk)) ends.set(kk, []);
          ends.get(kk).push(k);
        });
      });
      const used = new Uint8Array(segs.length);
      const next = (q, from) => (ends.get(key(q)) || []).find((k) => k !== from && !used[k]);
      ctx.beginPath();
      for (let k0 = 0; k0 < segs.length; k0++) {
        if (used[k0]) continue;
        used[k0] = 1;
        const path = [segs[k0][0], segs[k0][1]];
        for (const dir of [1, 0]) {
          let cur = dir ? path[path.length - 1] : path[0], from = k0;
          for (;;) {
            const k = next(cur, from);
            if (k === undefined) break;
            used[k] = 1;
            const sg = segs[k];
            const nxt = key(sg[0]) === key(cur) ? sg[1] : sg[0];
            if (dir) path.push(nxt); else path.unshift(nxt);
            cur = nxt; from = k;
          }
        }
        path.forEach((q, j) => { const sp = toS(q); if (j) ctx.lineTo(sp[0], sp[1]); else ctx.moveTo(sp[0], sp[1]); });
      }
      ctx.stroke();
      return segs.length > 0;
    }

    function draw() {
      const d = data[state.ds];
      const wrap = cv.closest('.plot-wrap');
      const W = Math.min(wrap.clientWidth, 560);
      size = wrap.clientWidth;
      const ctx = fitCanvas(cv, W, W);
      const pad = 10;
      const [x0, x1, y0, y1] = viewDomain();
      layout = { W, pad, scale: (W - 2 * pad) / (x1 - x0) };
      const sx = (W - 2 * pad) / (x1 - x0), sy = (W - 2 * pad) / (y1 - y0);
      const toScreen = (q) => [pad + (q[0] - x0) * sx, W - pad - (q[1] - y0) * sy];
      const gridToScreen = (g) => [pad + (g[0] / (N - 1)) * (W - 2 * pad), W - pad - (g[1] / (N - 1)) * (W - 2 * pad)];
      const col = {
        apple: css('--apple'), orange: css('--orange'), good: css('--apple'), bad: css('--red'),
        fg: css('--ink'), surface: css('--paper'), accent: css('--accent'), rule: css('--rule'),
      };
      const dark = getComputedStyle(document.documentElement).colorScheme.includes('dark');
      ctx.clearRect(0, 0, W, W);
      // shaded regions
      const off = document.createElement('canvas');
      off.width = N; off.height = N;
      const octx = off.getContext('2d');
      const img = octx.createImageData(N, N);
      const negC = hexToRgb(col[d.cls[0]]), posC = hexToRgb(col[d.cls[1]]);
      const alpha = Math.round(255 * (dark ? 0.22 : 0.16));
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const v = grid[j * N + i];
          const c3 = v > 0 ? posC : negC;
          const o = ((N - 1 - j) * N + i) * 4;
          img.data[o] = c3[0]; img.data[o + 1] = c3[1]; img.data[o + 2] = c3[2]; img.data[o + 3] = alpha;
        }
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, pad, pad, W - 2 * pad, W - 2 * pad);
      ctx.strokeStyle = col.rule; ctx.lineWidth = 1;
      ctx.strokeRect(pad, pad, W - 2 * pad, W - 2 * pad);
      // contours
      ctx.save();
      ctx.beginPath(); ctx.rect(pad, pad, W - 2 * pad, W - 2 * pad); ctx.clip();
      ctx.strokeStyle = col.fg; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.4; ctx.setLineDash([6, 5]);
      contour(ctx, 1, gridToScreen); contour(ctx, -1, gridToScreen);
      ctx.globalAlpha = 1; ctx.setLineDash([]); ctx.lineWidth = 2.2;
      const hasBoundary = contour(ctx, 0, gridToScreen);
      ctx.restore();
      // points
      ctx.save();
      ctx.beginPath(); ctx.rect(pad, pad, W - 2 * pad, W - 2 * pad); ctx.clip();
      const sv = new Set(model.sv);
      const shown = d.X.slice(0, SVM.PLAYGROUND_SHOWN); // a random sample: the split is shuffled
      shown.forEach((q, i) => {
        const [px, py] = toScreen(q);
        if (sv.has(i)) {
          ctx.strokeStyle = col.accent; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(px, py, 8, 0, 2 * Math.PI); ctx.stroke();
        }
      });
      shown.forEach((q, i) => {
        const [px, py] = toScreen(q);
        const lab = d.y[i];
        const kind = state.ds === 'fruit' ? (lab > 0 ? 'square' : 'circle') : (lab > 0 ? 'circle' : 'square');
        canvasPoint(ctx, px, py, kind, col[d.cls[lab > 0 ? 1 : 0]], col.surface, 0.8);
        if (Math.sign(model.fTrain[i]) !== lab) {
          ctx.strokeStyle = col.fg; ctx.lineWidth = 2.2;
          ctx.beginPath();
          if (kind === 'circle') ctx.arc(px, py, 6.2, 0, 2 * Math.PI); else ctx.rect(px - 5.8, py - 5.8, 11.6, 11.6);
          ctx.stroke();
        }
      });
      ctx.restore();
      const zoom = baseView().h / currentView().h;
      ui.zoomIn.disabled = zoom >= MAX_ZOOM - 1e-9;
      ui.zoomOut.disabled = ui.zoomFit.disabled = zoom <= 1 + 1e-9;
      cv.classList.toggle('pannable', zoom > 1 + 1e-9);
      if (!hasBoundary) {
        ui.note.textContent = 'The model predicts one class everywhere in view, so there is no boundary to draw.';
      } else if (state.kernel === 'linear') {
        ui.note.textContent = 'The dashed lines are the corridor edges f(x) = ±1. Points between them violate the margin.';
      } else {
        ui.note.textContent = 'The dashed curves are the levels f(x) = ±1. Points between them violate the margin.';
      }
    }

    function syncUI() {
      ui.ds.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fig9Ds === state.ds)));
      ui.kernel.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fig9Kernel === state.kernel)));
      ui.C.value = state.logC; ui.Cout.textContent = fmtNum(Math.pow(10, state.logC));
      ui.degree.value = String(state.degree);
      ui.gamma.value = state.logG; ui.gammaOut.textContent = fmtNum(Math.pow(10, state.logG));
      ui.degreeRow.hidden = state.kernel !== 'poly';
      ui.gammaRow.hidden = state.kernel !== 'rbf';
      if (state.ds === 'fruit') {
        ui.legendA.innerHTML = '<span class="key key-apple"></span>Apple';
        ui.legendB.innerHTML = '<span class="key key-orange"></span>Orange';
      } else {
        ui.legendA.innerHTML = '<span class="key key-good"></span>Delivery available';
        ui.legendB.innerHTML = '<span class="key key-bad"></span>Delivery unavailable';
      }
    }

    let pending = false;
    function update() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; syncUI(); train(); draw(); });
    }
    ui.ds.forEach((b) => b.addEventListener('click', () => { state.ds = b.dataset.fig9Ds; view = null; renderBest(); update(); }));
    ui.kernel.forEach((b) => b.addEventListener('click', () => { state.kernel = b.dataset.fig9Kernel; update(); }));
    ui.C.addEventListener('input', () => { state.logC = +ui.C.value; update(); });
    ui.degree.addEventListener('change', () => { state.degree = +ui.degree.value; update(); });
    ui.gamma.addEventListener('input', () => { state.logG = +ui.gamma.value; update(); });
    ui.reset.addEventListener('click', () => { Object.assign(state, defaults); view = null; update(); });

    // ---- Zoom and pan: only the visible window changes, the model is not retrained ----
    let viewPending = false;
    function redrawView() {
      if (viewPending) return;
      viewPending = true;
      requestAnimationFrame(() => { viewPending = false; computeGrid(); draw(); });
    }
    function zoomAt(factor, anchor) {
      const v = Object.assign({}, currentView());
      const a = anchor || [v.cx, v.cy];
      const h2 = v.h / factor;
      v.cx = a[0] + (v.cx - a[0]) * (h2 / v.h);
      v.cy = a[1] + (v.cy - a[1]) * (h2 / v.h);
      v.h = h2;
      view = clampView(v);
      redrawView();
    }
    function toData(clientX, clientY) {
      const r = cv.getBoundingClientRect();
      const [x0, , , y1] = viewDomain();
      return [x0 + (clientX - r.left - layout.pad) / layout.scale, y1 - (clientY - r.top - layout.pad) / layout.scale];
    }
    ui.zoomIn.addEventListener('click', () => zoomAt(2));
    ui.zoomOut.addEventListener('click', () => zoomAt(0.5));
    ui.zoomFit.addEventListener('click', () => { view = null; redrawView(); });
    // Pinch on a trackpad arrives as a wheel event with ctrlKey; a plain wheel keeps scrolling the page.
    cv.addEventListener('wheel', (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * 0.01), toData(e.clientX, e.clientY));
    }, { passive: false });
    let drag = null;
    cv.addEventListener('pointerdown', (e) => {
      if (!cv.classList.contains('pannable')) return;
      drag = { x: e.clientX, y: e.clientY, v: Object.assign({}, currentView()) };
      cv.setPointerCapture(e.pointerId);
      cv.classList.add('dragging');
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const v = Object.assign({}, drag.v);
      v.cx -= (e.clientX - drag.x) / layout.scale;
      v.cy += (e.clientY - drag.y) / layout.scale;
      view = clampView(v);
      redrawView();
    });
    const endDrag = () => { drag = null; cv.classList.remove('dragging'); };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);

    renderBest(); syncUI(); train(); draw();
    const plotWrap = cv.closest('.plot-wrap');
    new ResizeObserver(() => { if (Math.abs(plotWrap.clientWidth - size) > 1) draw(); }).observe(plotWrap);
    onThemeChange(draw);
  }

  // ---------- Header navigation highlight ----------
  function toc() {
    const links = Array.from(document.querySelectorAll('.site-nav a'));
    if (!links.length || !('IntersectionObserver' in window)) return;
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          links.forEach((a) => a.removeAttribute('aria-current'));
          const a = byId.get(e.target.id);
          if (a) a.setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-10% 0px -80% 0px' });
    byId.forEach((a, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  // ---------- Short or full derivations ----------
  // Each optional section is a <details> whose summary is a Short / Full switch above the passage:
  // closed shows the intuition, open shows the derivation.
  // The switch in the hero opens or closes all of them and remembers the choice.
  function derivations() {
    const blocks = Array.from(document.querySelectorAll('.deep-dive > details'));
    const buttons = Array.from(document.querySelectorAll('.mode-switch [data-mode]'));
    if (!blocks.length || !buttons.length) return;
    const sync = () => {
      const allOpen = blocks.every((d) => d.open), allClosed = blocks.every((d) => !d.open);
      buttons.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.mode === 'full' && allOpen) || (b.dataset.mode === 'short' && allClosed))));
    };
    const setAll = (mode) => {
      blocks.forEach((d) => { d.open = mode === 'full'; });
      try { localStorage.setItem('svm-derivations', mode); } catch (e) { /* storage unavailable */ }
      sync();
    };
    buttons.forEach((b) => b.addEventListener('click', () => setAll(b.dataset.mode)));
    blocks.forEach((d) => {
      d.addEventListener('toggle', sync);
      // The switch has two halves; clicking the half that is already selected does nothing.
      d.querySelector('summary').addEventListener('click', (e) => {
        const seg = e.target.closest('.seg');
        if (seg && seg.classList.contains(d.open ? 'seg-full' : 'seg-short')) e.preventDefault();
      });
    });
    let saved = null;
    try { saved = localStorage.getItem('svm-derivations'); } catch (e) { /* storage unavailable */ }
    if (saved === 'full') setAll('full'); else sync();
  }

  function init() {
    [derivations, figHero, fig1, fig2, fig3, fig4, fig5, fig6, fig7, fig8, fig9, toc].forEach((f) => {
      try { f(); } catch (err) { console.error(f.name, err); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
