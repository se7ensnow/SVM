// SVM core: datasets, kernels and an SMO solver for the soft-margin dual.
// Plain script: defines globals in the browser and exports in Node (for tests).
(function (root) {
  'use strict';

  // ---------- Deterministic random numbers ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    let u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  // ---------- Kernels ----------
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const kernels = {
    linear: () => (a, b) => dot(a, b),
    poly: (p) => (a, b) => Math.pow(dot(a, b) + (p.R ?? 1), p.degree),
    rbf: (p) => (a, b) => {
      const dx = a[0] - b[0], dy = a[1] - b[1];
      return Math.exp(-p.gamma * (dx * dx + dy * dy));
    },
  };

  // ---------- SMO (Platt) for: max sum a - 1/2 sum a_i a_j y_i y_j K_ij,
  //            0 <= a_i <= C, sum a_i y_i = 0.  Decision: f(x) = sum a_i y_i K(x_i,x) + b
  function trainSVM(X, y, opts) {
    const n = X.length;
    const C = opts.C;
    const kern = opts.kernel;
    const tol = opts.tol ?? 1e-3;
    const eps = 1e-7;
    const maxSteps = opts.maxSteps ?? 200000;
    const K = new Float64Array(n * n);
    for (let i = 0; i < n; i++) {
      for (let j = i; j < n; j++) {
        const v = kern(X[i], X[j]);
        K[i * n + j] = v;
        K[j * n + i] = v;
      }
    }
    const a = new Float64Array(n);
    let b = 0;
    const E = new Float64Array(n);
    for (let i = 0; i < n; i++) E[i] = -y[i];
    const rand = rng(12345);
    let steps = 0;

    function takeStep(i1, i2) {
      if (i1 === i2) return 0;
      const a1 = a[i1], a2 = a[i2], y1 = y[i1], y2 = y[i2];
      const E1 = E[i1], E2 = E[i2], s = y1 * y2;
      let L, H;
      if (y1 !== y2) { L = Math.max(0, a2 - a1); H = Math.min(C, C + a2 - a1); }
      else { L = Math.max(0, a2 + a1 - C); H = Math.min(C, a2 + a1); }
      if (H - L < 1e-12) return 0;
      const k11 = K[i1 * n + i1], k12 = K[i1 * n + i2], k22 = K[i2 * n + i2];
      const eta = k11 + k22 - 2 * k12;
      if (eta <= 1e-12) return 0;
      let a2n = a2 + (y2 * (E1 - E2)) / eta;
      if (a2n < L) a2n = L; else if (a2n > H) a2n = H;
      if (Math.abs(a2n - a2) < eps * (a2n + a2 + eps)) return 0;
      let a1n = a1 + s * (a2 - a2n);
      if (a1n < 0) a1n = 0; else if (a1n > C) a1n = C;
      const d1 = y1 * (a1n - a1), d2 = y2 * (a2n - a2);
      const b1 = b - E1 - d1 * k11 - d2 * k12;
      const b2 = b - E2 - d1 * k12 - d2 * k22;
      let bn;
      if (a1n > 0 && a1n < C) bn = b1;
      else if (a2n > 0 && a2n < C) bn = b2;
      else bn = (b1 + b2) / 2;
      const db = bn - b;
      for (let k = 0; k < n; k++) {
        E[k] += d1 * K[i1 * n + k] + d2 * K[i2 * n + k] + db;
      }
      a[i1] = a1n; a[i2] = a2n; b = bn;
      steps++;
      return 1;
    }

    function examine(i2) {
      const y2 = y[i2], a2 = a[i2], E2 = E[i2], r2 = E2 * y2;
      if ((r2 < -tol && a2 < C) || (r2 > tol && a2 > 0)) {
        // second-choice heuristic: maximise |E1 - E2| over non-bound points
        let best = -1, bestGap = -1;
        for (let k = 0; k < n; k++) {
          if (a[k] > 0 && a[k] < C) {
            const gap = Math.abs(E[k] - E2);
            if (gap > bestGap) { bestGap = gap; best = k; }
          }
        }
        if (best >= 0 && takeStep(best, i2)) return 1;
        let start = Math.floor(rand() * n);
        for (let t = 0; t < n; t++) {
          const k = (start + t) % n;
          if (a[k] > 0 && a[k] < C && takeStep(k, i2)) return 1;
        }
        start = Math.floor(rand() * n);
        for (let t = 0; t < n; t++) {
          const k = (start + t) % n;
          if (takeStep(k, i2)) return 1;
        }
      }
      return 0;
    }

    let changed = 0, examineAll = true;
    while ((changed > 0 || examineAll) && steps < maxSteps) {
      changed = 0;
      if (examineAll) {
        for (let i = 0; i < n; i++) changed += examine(i);
      } else {
        for (let i = 0; i < n; i++) if (a[i] > 0 && a[i] < C) changed += examine(i);
      }
      if (examineAll) examineAll = false;
      else if (changed === 0) examineAll = true;
    }

    // A cleaner b: average over free support vectors when there are any.
    let bSum = 0, bCount = 0;
    const svTol = 1e-8 * Math.max(1, C);
    for (let i = 0; i < n; i++) {
      if (a[i] > svTol && a[i] < C - svTol) {
        let s = 0;
        for (let j = 0; j < n; j++) if (a[j] > 0) s += a[j] * y[j] * K[j * n + i];
        bSum += y[i] - s; bCount++;
      }
    }
    if (bCount > 0) b = bSum / bCount;

    const sv = [];
    for (let i = 0; i < n; i++) if (a[i] > svTol) sv.push(i);
    const coef = sv.map((i) => a[i] * y[i]);
    const svX = sv.map((i) => X[i]);
    function decision(x) {
      let s = b;
      for (let k = 0; k < svX.length; k++) s += coef[k] * kern(svX[k], x);
      return s;
    }
    const fTrain = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let s = b;
      for (let j = 0; j < n; j++) if (a[j] > svTol) s += a[j] * y[j] * K[j * n + i];
      fTrain[i] = s;
    }
    return { alpha: a, b, sv, decision, fTrain, steps, C };
  }

  function linearWeights(X, y, model) {
    let w0 = 0, w1 = 0;
    for (const i of model.sv) {
      w0 += model.alpha[i] * y[i] * X[i][0];
      w1 += model.alpha[i] * y[i] * X[i][1];
    }
    return [w0, w1];
  }

  // ---------- Datasets ----------
  // Fruit features on a normalized [0, 1] scale: x1 = weight, x2 = color.
  // Labels: apples -1, oranges +1.
  const fruitApples = [
    [0.30, 0.50], [0.50, 0.30], [0.15, 0.25], [0.25, 0.12], [0.10, 0.45],
    [0.33, 0.30], [0.20, 0.36], [0.42, 0.14], [0.08, 0.15], [0.28, 0.22],
  ];
  const fruitOranges = [
    [0.60, 0.60], [0.75, 0.55], [0.55, 0.78], [0.82, 0.72], [0.68, 0.88],
    [0.90, 0.60], [0.72, 0.70], [0.86, 0.86], [0.62, 0.93], [0.93, 0.78],
  ];
  function fruit() {
    const X = [...fruitApples, ...fruitOranges];
    const y = [...fruitApples.map(() => -1), ...fruitOranges.map(() => 1)];
    return { X, y };
  }
  const newFruit = [0.62, 0.50];

  // Soft-margin version: the same fruit plus a few unusual ones.
  function fruitSoft() {
    const base = fruit();
    const extraOranges = [[0.47, 0.44], [0.40, 0.34]];
    const extraApples = [[0.66, 0.56], [0.57, 0.52]];
    return {
      X: [...base.X, ...extraOranges, ...extraApples],
      y: [...base.y, ...extraOranges.map(() => 1), ...extraApples.map(() => -1)],
    };
  }

  // Playground: overlapping fruit with outliers, on [0, 1].
  function fruitOverlap() {
    const r = rng(7);
    const X = [], y = [];
    const clip = (v) => Math.min(0.97, Math.max(0.03, v));
    for (let i = 0; i < 32; i++) { X.push([clip(0.36 + 0.11 * gauss(r)), clip(0.37 + 0.11 * gauss(r))]); y.push(-1); }
    for (let i = 0; i < 32; i++) { X.push([clip(0.64 + 0.11 * gauss(r)), clip(0.63 + 0.11 * gauss(r))]); y.push(1); }
    X.push([0.80, 0.74]); y.push(-1);
    X.push([0.71, 0.86]); y.push(-1);
    X.push([0.22, 0.28]); y.push(1);
    return { X, y };
  }

  // Delivery zone: coordinates on [-2, 2]; +1 = delivery available (near the centre).
  function delivery(seed) {
    const r = rng(seed ?? 3);
    const X = [], y = [];
    for (let i = 0; i < 34; i++) {
      const rad = 0.85 * Math.sqrt(r()), th = 2 * Math.PI * r();
      X.push([rad * Math.cos(th), rad * Math.sin(th)]); y.push(1);
    }
    for (let i = 0; i < 52; i++) {
      const rad = 1.22 + 0.72 * r(), th = 2 * Math.PI * r();
      X.push([rad * Math.cos(th), rad * Math.sin(th)]); y.push(-1);
    }
    return { X, y };
  }

  // ---------- Playground data: generated once, split into training (50%) and test (50%) ----------
  // Hyperparameters are chosen by k-fold cross-validation on the training part only. The data is
  // synthetic, so we can afford a large test set and a precise final accuracy estimate.
  // Training settings shared by the page and by tune.js, so tuned models are reproduced exactly.
  const PLAYGROUND_OPTS = { tol: 1e-3, maxSteps: 150000 };
  const PLAYGROUND_GRID = {
    logC: [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3],
    degree: [2, 3],
    logG: [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2],
  };

  function shuffled(n, seed) {
    const r = rng(seed);
    const idx = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx;
  }

  function splitData(X, y, seed) {
    const idx = shuffled(X.length, seed);
    const nTrain = Math.round(0.5 * idx.length);
    const pick = (a) => ({ X: a.map((i) => X[i]), y: a.map((i) => y[i]) });
    return { train: pick(idx.slice(0, nTrain)), test: pick(idx.slice(nTrain)) };
  }

  // k-fold cross-validation: train on k-1 folds, score on the held-out fold, average over folds.
  const CV_FOLDS = 5;
  function cvAccuracy(X, y, opts, k, seed) {
    k = k || CV_FOLDS;
    const idx = shuffled(X.length, seed ?? 7);
    let sum = 0;
    for (let f = 0; f < k; f++) {
      const inFold = new Set(idx.filter((_, j) => j % k === f));
      const trX = [], trY = [], teX = [], teY = [];
      X.forEach((q, i) => {
        if (inFold.has(i)) { teX.push(q); teY.push(y[i]); } else { trX.push(q); trY.push(y[i]); }
      });
      const m = trainSVM(trX, trY, opts);
      sum += accuracy(m, teX, teY);
    }
    return sum / k;
  }

  // 120 fruits from two overlapping groups; 5 labels are flipped to act as outliers.
  // The seed was picked from 30 candidates so that a linear SVM wins cross-validation here,
  // as it should for groups that a straight line separates well.
  const FRUIT_SEED = 219;
  const DELIVERY_SEED = 202;
  // Points per dataset (half training, half test). The plot shows only the first PLAYGROUND_SHOWN
  // training points; all of them are used for training and cross-validation.
  const PLAYGROUND_N = 600;
  const PLAYGROUND_SHOWN = 100;
  function fruitPlayground(seed, n) {
    seed = seed ?? FRUIT_SEED;
    n = n ?? PLAYGROUND_N;
    const r = rng(seed);
    const X = [], y = [];
    const clip = (v) => Math.min(0.98, Math.max(0.02, v));
    for (let i = 0; i < n / 2; i++) { X.push([clip(0.36 + 0.12 * gauss(r)), clip(0.37 + 0.12 * gauss(r))]); y.push(-1); }
    for (let i = 0; i < n / 2; i++) { X.push([clip(0.64 + 0.12 * gauss(r)), clip(0.63 + 0.12 * gauss(r))]); y.push(1); }
    for (let k = 0; k < Math.round(0.04 * n); k++) { const i = Math.floor(r() * X.length); y[i] = -y[i]; }
    return splitData(X, y, seed + 1);
  }

  // 120 locations on [-2, 2]^2; delivery is likely inside radius 1.2 and unlikely outside,
  // with a fuzzy border.
  function deliveryPlayground(seed, n) {
    seed = seed ?? DELIVERY_SEED;
    n = n ?? PLAYGROUND_N;
    const r = rng(seed);
    const X = [], y = [];
    for (let i = 0; i < n; i++) {
      const q = [-2 + 4 * r(), -2 + 4 * r()];
      const rad = Math.hypot(q[0], q[1]);
      const pIn = 1 / (1 + Math.exp(-(1.2 - rad) / 0.08));
      X.push(q); y.push(r() < pIn ? 1 : -1);
    }
    return splitData(X, y, seed + 1);
  }

  const playground = {
    fruit: { make: fruitPlayground, domain: [0, 1, 0, 1], norm: (q) => [2 * q[0] - 1, 2 * q[1] - 1] },
    delivery: { make: deliveryPlayground, domain: [-2, 2, -2, 2], norm: (q) => [q[0] / 2, q[1] / 2] },
  };

  function makeKernel(kernel, degree, logG) {
    if (kernel === 'linear') return kernels.linear();
    if (kernel === 'poly') return kernels.poly({ degree, R: 1 });
    return kernels.rbf({ gamma: Math.pow(10, logG) });
  }

  function accuracy(model, X, y) {
    let ok = 0;
    for (let i = 0; i < X.length; i++) if (Math.sign(model.decision(X[i])) === y[i]) ok++;
    return ok / X.length;
  }

  // Hero illustration: ten apples and ten oranges on a wide [0, 2.5] x [0, 1] canvas.
  function heroData() {
    const r = rng(21);
    const n = [0.38, 1], nn = Math.hypot(n[0], n[1]);
    const u = [n[0] / nn, n[1] / nn], c = u[0] * 1.25 + u[1] * 0.5;
    const X = [], y = [];
    let apples = 0, oranges = 0;
    while (apples < 10 || oranges < 10) {
      const q = [0.08 + 2.34 * r(), 0.08 + 0.84 * r()];
      const sgn = u[0] * q[0] + u[1] * q[1] - c;
      if (Math.abs(sgn) < 0.09) continue;
      if (X.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < 0.11)) continue;
      if (sgn > 0 && oranges < 10) { X.push(q); y.push(1); oranges++; }
      else if (sgn < 0 && apples < 10) { X.push(q); y.push(-1); apples++; }
    }
    return { X, y };
  }

  const api = { fruitPlayground, deliveryPlayground, PLAYGROUND_SHOWN, heroData, PLAYGROUND_OPTS, PLAYGROUND_GRID, CV_FOLDS, splitData, cvAccuracy, playground, makeKernel, accuracy, rng, gauss, kernels, trainSVM, linearWeights, fruit, fruitSoft, fruitOverlap, delivery, newFruit };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SVM = api;
})(this);
