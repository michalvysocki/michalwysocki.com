// A fan of Hénon map trajectories (a = 1.4, b = 0.3), the system Anchor was first
// tested on. Every trajectory starts within the given uncertainty of the true state;
// chaos spreads them until the prediction says nothing. Shared by the homepage chart
// (server render and slider) and scripts/build-og.mjs.

const step = ([x, y]: number[]) => [1 - 1.4 * x * x + y, 0.3 * x];

// Deterministic, so the server render and the first client render agree.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number) {
  const u = 1 - rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

// Standard deviation of x on the attractor, measured once.
const STD_X = (() => {
  let s = [0.1, 0.1];
  for (let i = 0; i < 300; i++) s = step(s);
  let sum = 0;
  let sq = 0;
  const n = 20000;
  for (let i = 0; i < n; i++) {
    s = step(s);
    sum += s[0];
    sq += s[0] * s[0];
  }
  return Math.sqrt(sq / n - (sum / n) ** 2);
})();

// A prediction stops being useful once the fan is half as wide as the attractor.
const USEFUL_SPREAD = 0.5 * STD_X;

// log10 of the uncertainty relative to STD_X. Above about 1% some starts leave the
// basin of the attractor and the map diverges.
export const UNCERTAINTY = { min: -6, max: -2, default: -4 };

export function simulateFan(steps: number, log10Uncertainty: number, n = 24) {
  let s = [0.1, 0.1];
  for (let i = 0; i < 300; i++) s = step(s);

  const sigma = 10 ** log10Uncertainty * STD_X;
  const rand = mulberry32(7);
  const truth: number[] = [];
  const paths: number[][] = Array.from({ length: n }, () => []);
  let states = paths.map(() => [s[0] + sigma * gaussian(rand), s[1] + sigma * gaussian(rand)]);

  let t = s;
  for (let k = 0; k <= steps; k++) {
    truth.push(t[0]);
    states.forEach((p, i) => paths[i].push(p[0]));
    t = step(t);
    states = states.map(step);
  }

  const spread = truth.map((_, k) => {
    const xs = paths.map((p) => p[k]);
    const mean = xs.reduce((a, b) => a + b, 0) / n;
    return Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  });
  const lost = spread.findIndex((v) => v > USEFUL_SPREAD);
  const horizon = lost === -1 ? steps : lost;

  return { truth, paths, spread, horizon, maxSpread: 1.4 * STD_X };
}

export function formatUncertainty(log10Uncertainty: number) {
  const pct = 10 ** log10Uncertainty * 100;
  return `${Number(pct.toPrecision(1)).toString()}%`;
}

// SVG geometry: the fan on top, its spread below, sharing the x axis.
export const CHART = { stepWidth: 23, H: 200, GAP: 28, EH: 64 };

export function fanGeometry(sim: ReturnType<typeof simulateFan>) {
  const { stepWidth, H, GAP, EH } = CHART;
  const steps = sim.truth.length - 1;
  const W = steps * stepWidth;
  const EY = H + GAP + EH; // spread panel baseline
  const px = (i: number) => (i / steps) * W;
  const py = (v: number) => H / 2 - (v / 1.4) * (H / 2 - 8);
  const ey = (e: number) => EY - Math.min(e / sim.maxSpread, 1) * EH;
  const line = (pts: [number, number][]) =>
    pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const path = (vs: number[]) => line(vs.map((v, i) => [px(i), py(v)]));
  const spreadLine = line(sim.spread.map((e, i) => [px(i), ey(e)]));

  return {
    W,
    EY,
    horizonX: px(sim.horizon),
    truth: path(sim.truth),
    fan: sim.paths.map(path).join(""),
    spreadLine,
    spreadArea: `${spreadLine}L${W},${EY}L0,${EY}Z`,
  };
}
