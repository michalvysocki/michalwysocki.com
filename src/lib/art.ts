// The picture for each project, drawn as an SVG string at build time.
// Shared by the pages (ProjectArt.astro) and the social preview (scripts/build-og.mjs).

const GREEN = "#0f3b2d";
const PINK = "#f3c3d0";
const RED = "#c8321e";
const WHITE = "#ffffff";
const SAGE = "#dfe7e1";

// Small seeded PRNG, so every build draws the same picture.
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v: number) => v.toFixed(1);
const dot = (x: number, y: number, r: number) =>
  `M${n(x - r)},${n(y)}a${n(r)},${n(r)} 0 1 0 ${n(2 * r)},0a${n(r)},${n(r)} 0 1 0 ${n(-2 * r)},0`;

type Draw = (W: number, H: number) => { ground: string; body: string };

// Rollouts are tied to the observed path at every anchor, then fan out past the last one.
const anchor: Draw = (W, H) => {
  const segments = W / H > 1.8 ? 4 : 3;
  const x0 = H * 0.16;
  const step = (W * 0.72 - x0) / segments;
  const pathY = (s: number) => H * (0.5 - 0.15 * Math.sin(s * 1.75 + 0.5));
  const lines = 17;
  let d = "";
  for (let s = 0; s <= segments; s++) {
    const free = s === segments;
    const length = free ? (W - x0 - segments * step) / step + 0.05 : 1;
    for (let l = 0; l < lines; l++) {
      const k = (l / (lines - 1) - 0.5) * 2;
      for (let i = 0; i <= 40; i++) {
        const f = (i / 40) * length;
        const spread = free
          ? 0.4 * Math.pow(f, 1.6)
          : 0.36 * Math.pow(f, 1.6) * (1 - Math.pow(f, 7));
        d += `${i ? "L" : "M"}${n(x0 + (s + f) * step)},${n(pathY(s + f) + k * spread * H)}`;
      }
    }
  }
  let dots = "";
  for (let s = 0; s <= segments; s++) dots += dot(x0 + s * step, pathY(s), H * 0.014);
  return {
    ground: GREEN,
    body: `<path d="${d}" fill="none" stroke="${PINK}" stroke-width="1.4" stroke-linejoin="round"/><path d="${dots}" fill="${WHITE}"/>`,
  };
};

// Mean position error 2 s ahead on the test scenes, in cm, drawn to scale.
const PRISM_ERRORS_CM = { ideal: 12.9, delayed: 5.7, gru: 2.1 };
const prism: Draw = (W, H) => {
  const scale = (H * 0.41) / PRISM_ERRORS_CM.ideal;
  const circle = (cm: number, fill: string) =>
    `<circle cx="${n(W / 2)}" cy="${n(H / 2)}" r="${n(cm * scale)}" fill="${fill}"/>`;
  return {
    ground: PINK,
    body:
      circle(PRISM_ERRORS_CM.ideal, "#eda5b7") +
      circle(PRISM_ERRORS_CM.delayed, "#e27d86") +
      circle(PRISM_ERRORS_CM.gru, RED),
  };
};

// Candidates are rows and time steps are columns. Work stops mid-row at the budget;
// the best finished row is the answer so far.
const latentrt: Draw = (W, H) => {
  const rows = 9;
  const pitch = (H * 0.76) / rows;
  const cols = Math.floor((W - H * 0.24) / pitch);
  const size = pitch * 0.74;
  const x0 = (W - (cols * pitch - (pitch - size))) / 2;
  const y0 = (H - (rows * pitch - (pitch - size))) / 2;
  const current = 6;
  const best = 3;
  let body = "";
  for (let r = 0; r < rows; r++) {
    const done = r < current ? cols : r === current ? Math.round(cols * 0.42) : 0;
    for (let c = 0; c < cols; c++) {
      const fill = c >= done ? "#c9d5cc" : r === best ? RED : GREEN;
      body += `<rect x="${n(x0 + c * pitch)}" y="${n(y0 + r * pitch)}" width="${n(size)}" height="${n(size)}" fill="${fill}"/>`;
    }
  }
  return { ground: SAGE, body };
};

// A spectrogram as a dot matrix: rotor harmonics of a passing drone over noise.
const drone: Draw = (W, H) => {
  const rand = mulberry32(8);
  const pitch = H / 34;
  const rows = 28;
  const cols = Math.floor((W - H * 0.2) / pitch);
  const x0 = (W - (cols - 1) * pitch) / 2;
  const y0 = (H - (rows - 1) * pitch) / 2;
  let d = "";
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const u = i / (cols - 1);
      const v = 1 - j / (rows - 1);
      const near = Math.exp(-(((u - 0.55) / 0.25) ** 2));
      const phase = v * (1 + 0.1 * Math.tanh((u - 0.55) * 6)) * 3.6 - 0.4;
      const harmonic = Math.pow(0.5 + 0.5 * Math.cos(phase * 2 * Math.PI), 2.6) * (1 - 0.5 * v);
      const level = Math.min(1, 0.13 + 0.1 * rand() + 0.92 * near * harmonic);
      d += dot(x0 + i * pitch, y0 + j * pitch, level * pitch * 0.44);
    }
  }
  return { ground: RED, body: `<path d="${d}" fill="${PINK}"/>` };
};

// A course as a map: goal, modules, topics.
const doc: Draw = (W, H) => {
  const modules = [3, 4, 2, 3];
  const topics = modules.reduce((a, b) => a + b, 0);
  const [xa, xb, xc] = [W * 0.2, W * 0.48, W * 0.8];
  const topicY = (i: number) => H * (0.12 + (0.76 * i) / (topics - 1));
  const link = (x1: number, y1: number, x2: number, y2: number) =>
    `M${n(x1)},${n(y1)}C${n((x1 + x2) / 2)},${n(y1)} ${n((x1 + x2) / 2)},${n(y2)} ${n(x2)},${n(y2)}`;
  let lines = "";
  let nodes = dot(xa, H / 2, H * 0.036);
  let learned = "";
  let i = 0;
  for (const count of modules) {
    const y = (topicY(i) + topicY(i + count - 1)) / 2;
    lines += link(xa, H / 2, xb, y);
    nodes += dot(xb, y, H * 0.024);
    for (let t = 0; t < count; t++, i++) {
      lines += link(xb, y, xc, topicY(i));
      if (i < 5) learned += dot(xc, topicY(i), H * 0.017);
      else nodes += dot(xc, topicY(i), H * 0.017);
    }
  }
  return {
    ground: PINK,
    body: `<path d="${lines}" fill="none" stroke="${GREEN}" stroke-width="1.6"/><path d="${nodes}" fill="${GREEN}"/><path d="${learned}" fill="${RED}"/>`,
  };
};

const drawings: Record<string, Draw> = {
  anchor,
  "prism-ugv": prism,
  latentrt,
  "drone-audio-detection": drone,
  doc,
};

export function projectArt(id: string, W: number, H: number) {
  const draw = drawings[id];
  if (!draw) throw new Error(`No picture for project "${id}". Add one in src/lib/art.ts.`);
  return draw(W, H);
}
