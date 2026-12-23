// Generates assets/og.svg, public/og.png, public/favicon.svg, public/favicon.ico and
// public/apple-touch-icon.png. Text is converted to paths, so the output doesn't
// depend on fonts installed on the machine.
// Run with `npm run og` after changing the headline in src/components/Hero.astro.
import fs from "node:fs";
import path from "node:path";
import opentype from "opentype.js";
import sharp from "sharp";
import { projectArt } from "../src/lib/art.ts";

const root = path.join(import.meta.dirname, "..");
const load = (p) => opentype.loadSync(path.join(root, "node_modules/@fontsource", p));
const face = (weight) => ["latin", "latin-ext"].map((set) => load(`host-grotesk/files/host-grotesk-${set}-${weight}-normal.woff`));
const medium = face(500);
const regular = face(400);

// Tokens from src/styles/global.css.
const C = { bg: "#ffffff", fg: "#0d0f0e", muted: "#5d625f", green: "#0f3b2d", pink: "#f3c3d0", red: "#c8321e" };

// Text to path data, falling back to latin-ext for glyphs like "ł".
function text(fonts, str, x, y, size, tracking = 0) {
  let d = "";
  let cx = x;
  for (const ch of str) {
    const font = fonts.find((f) => f.charToGlyphIndex(ch) > 0) ?? fonts[0];
    const g = font.charToGlyph(ch);
    d += g.getPath(cx, y, size).toPathData(2);
    cx += (g.advanceWidth / font.unitsPerEm) * size + tracking * size;
  }
  return d;
}

// --- Open Graph image ---------------------------------------------------------
const W = 1200, H = 630, P = 72;
// The headline from src/components/Hero.astro, broken into lines by hand.
const head = ["Predictive", "Machine Intelligence"];
// The Anchor picture from the homepage, as a band along the bottom.
const artH = 250;
const art = projectArt("anchor", W, artH);

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <path d="${text(medium, "Michał Wysocki", P, 78, 28, -0.01)}" fill="${C.fg}"/>
  <path d="${text(regular, "michalwysocki.com", W - P - 247, 78, 28, -0.01)}" fill="${C.muted}"/>
  ${head.map((l, i) => `<path d="${text(medium, l, P - 6, 212 + i * 110, 116, -0.045)}" fill="${C.fg}"/>`).join("\n  ")}
  <svg y="${H - artH}" width="${W}" height="${artH}"><rect width="${W}" height="${artH}" fill="${art.ground}"/>${art.body}</svg>
</svg>
`;
fs.writeFileSync(path.join(root, "assets/og.svg"), og);
await sharp(Buffer.from(og)).png({ compressionLevel: 9, palette: true }).toFile(path.join(root, "public/og.png"));

// --- Icons: half a circle is known, the other half is a fading forecast -------
const glyph = `
  <path d="M30 10A22 22 0 0 0 30 54Z" fill="${C.green}"/>
  <path d="M36 10.4V53.6M44 14.6V49.4M52 23V41" stroke="${C.red}" stroke-width="4.6" stroke-linecap="round" fill="none"/>`;
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="15" fill="${C.pink}"/>${glyph}
</svg>
`;
const touch = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="${C.pink}"/>
  <g transform="translate(6.4 6.4) scale(0.8)">${glyph}</g>
</svg>
`;
fs.writeFileSync(path.join(root, "public/favicon.svg"), favicon);
await sharp(Buffer.from(touch), { density: 300 }).resize(180, 180).flatten({ background: C.pink }).png().toFile(path.join(root, "public/apple-touch-icon.png"));

// ICO with 16px and 32px PNG entries.
const pngs = await Promise.all([16, 32].map((s) => sharp(Buffer.from(favicon), { density: 300 }).resize(s, s).png().toBuffer()));
const header = Buffer.alloc(6 + 16 * pngs.length);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
let offset = header.length;
pngs.forEach((buf, i) => {
  const s = [16, 32][i], e = 6 + i * 16;
  header.writeUInt8(s, e); header.writeUInt8(s, e + 1);
  header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(buf.length, e + 8); header.writeUInt32LE(offset, e + 12);
  offset += buf.length;
});
fs.writeFileSync(path.join(root, "public/favicon.ico"), Buffer.concat([header, ...pngs]));

console.log("Wrote og.svg, og.png, favicon.svg, favicon.ico, apple-touch-icon.png");
