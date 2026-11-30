// Generates app/search/LocationArt.js: an isometric lavender city (map slab with a grid, two roads
// with dashed centre lines, buildings with floor lines, trees, a small car) and a big location pin
// over the crossing (the search page's location picker). Run from the project root:
//   node scripts/gen-location-art.js
const fs = require("fs");
const path = require("path");
const OUT = path.join(__dirname, "..", "app", "components", "LocationArt.js");

const S = 17; // px per unit
const O = [180, 70]; // screen origin of map point (0,0,0)
const C30 = Math.cos(Math.PI / 6);
const P = (x, y, z = 0) => [O[0] + (x - y) * C30 * S, O[1] + (x + y) * 0.5 * S - z * S];
const r = (n) => Math.round(n * 10) / 10;
const pts = (...ps) => ps.map(([a, b]) => `${r(a)},${r(b)}`).join(" ");
const poly = (fill, ...ps) => `<polygon points="${pts(...ps)}" fill="${fill}" />`;
const line = (a, b, stroke, w = 1, extra = "") => `<line x1="${r(a[0])}" y1="${r(a[1])}" x2="${r(b[0])}" y2="${r(b[1])}" stroke="${stroke}" strokeWidth="${w}"${extra} />`;

const TONES = {
  lav: { top: "#f8f5ff", left: "#ddd3fa", right: "#c4b5ef", floor: "#ffffff" },
  sky: { top: "#f3faff", left: "#d2eafb", right: "#b2d9f4", floor: "#ffffff" },
};

const out = [];

// ── Ground slab (10 × 10), with its two front edges showing thickness ──
const T = 0.7;
out.push(poly("#d3c7f5", P(10, 0, 0), P(10, 10, 0), P(10, 10, -T), P(10, 0, -T))); // right side
out.push(poly("#e4dbfa", P(0, 10, 0), P(10, 10, 0), P(10, 10, -T), P(0, 10, -T))); // left side
out.push(poly("#f2eefd", P(0, 0), P(10, 0), P(10, 10), P(0, 10))); // top

// map grid
for (let i = 1; i < 10; i++) {
  out.push(line(P(i, 0), P(i, 10), "#e6dffb", 0.8));
  out.push(line(P(0, i), P(10, i), "#e6dffb", 0.8));
}

// ── Roads: a white cross with dashed centre lines ──
const R0 = 4.3, R1 = 5.7;
out.push(poly("#ffffff", P(0, R0), P(10, R0), P(10, R1), P(0, R1)));
out.push(poly("#ffffff", P(R0, 0), P(R1, 0), P(R1, 10), P(R0, 10)));
const dash = ` strokeDasharray="5 5" strokeLinecap="round"`;
out.push(line(P(0.3, 5), P(R0 - 0.2, 5), "#cfc4f3", 1.2, dash));
out.push(line(P(R1 + 0.2, 5), P(9.7, 5), "#cfc4f3", 1.2, dash));
out.push(line(P(5, 0.3), P(5, R0 - 0.2), "#cfc4f3", 1.2, dash));
out.push(line(P(5, R1 + 0.2), P(5, 9.7), "#cfc4f3", 1.2, dash));

// ── Things standing on the map, drawn back to front ──
const items = [];
const box = (x0, y0, w, d, h, tone) => items.push({ k: x0 + y0 + w / 2 + d / 2, draw: () => drawBox(x0, y0, w, d, h, TONES[tone]) });
const tree = (x, y) => items.push({ k: x + y, draw: () => drawTree(x, y) });

function drawBox(x0, y0, w, d, h, t) {
  const x1 = x0 + w, y1 = y0 + d;
  const g = [];
  g.push(poly(t.right, P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, h), P(x1, y0, h)));
  g.push(poly(t.left, P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, h), P(x0, y1, h)));
  g.push(poly(t.top, P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)));
  // floor lines on the two visible faces
  for (let z = 0.55; z < h - 0.25; z += 0.55) {
    g.push(line(P(x1, y0 + 0.12, z), P(x1, y1 - 0.12, z), t.floor, 1, ` strokeOpacity="0.55"`));
    g.push(line(P(x0 + 0.12, y1, z), P(x1 - 0.12, y1, z), t.floor, 1, ` strokeOpacity="0.6"`));
  }
  return g.join("");
}

function drawTree(x, y) {
  const base = P(x, y, 0);
  const top = P(x, y, 0.75);
  return [
    `<ellipse cx="${r(base[0])}" cy="${r(base[1])}" rx="6" ry="2.6" fill="#ddd4f8" />`,
    line(base, top, "#b9abeb", 1.6),
    `<circle cx="${r(top[0])}" cy="${r(top[1] - 4)}" r="7.5" fill="#cdc1f5" />`,
    `<circle cx="${r(top[0] - 2.2)}" cy="${r(top[1] - 6.2)}" r="3.6" fill="#e6dffc" />`,
  ].join("");
}

// back corner
box(0.7, 0.7, 1.5, 1.5, 2.4, "lav");
box(2.5, 0.6, 1.3, 1.2, 3.6, "sky");
box(0.8, 2.5, 1.3, 1.3, 1.6, "sky");
box(2.5, 2.3, 1.4, 1.5, 2.1, "lav");
// right
box(6.1, 0.7, 1.4, 1.3, 2.2, "lav");
box(7.9, 0.6, 1.4, 1.4, 4.1, "lav");
box(6.2, 2.4, 1.2, 1.4, 1.4, "sky");
box(7.9, 2.5, 1.5, 1.3, 2.6, "sky");
// left
box(0.7, 6.1, 1.4, 1.3, 2.8, "lav");
box(2.5, 6.2, 1.3, 1.4, 1.8, "sky");
box(0.8, 8.0, 1.2, 1.3, 1.2, "sky");
box(2.4, 8.1, 1.5, 1.2, 2.2, "lav");
// front (kept low so the pin stays clear)
box(6.2, 6.2, 1.3, 1.3, 1.3, "sky");
box(7.9, 6.1, 1.4, 1.4, 1.9, "lav");
box(6.1, 8.0, 1.4, 1.3, 1.0, "lav");
box(8.0, 8.0, 1.3, 1.3, 1.5, "sky");
// trees along the roads
tree(1.5, 3.95);
tree(3.4, 4.0);
tree(6.6, 3.95);
tree(9.2, 4.0);
tree(6.05, 9.4);

// a small car on the front road, on its way to the crossing (long side facing us)
items.push({
  k: 4.8 + 7.9,
  draw: () => {
    const x0 = 4.52, x1 = 5.08, y0 = 7.3, y1 = 8.45, h = 0.4;
    const g = [];
    const sh = P(4.8, 7.9);
    g.push(`<ellipse cx="${r(sh[0] + 1)}" cy="${r(sh[1] + 2)}" rx="15" ry="6" fill="#bfb1ee" opacity="0.55" />`);
    g.push(poly("#2b2b3d", P(x1, y0, 0.08), P(x1, y1, 0.08), P(x1, y1, h), P(x1, y0, h))); // long side
    g.push(poly("#3e3e57", P(x0, y1, 0.08), P(x1, y1, 0.08), P(x1, y1, h), P(x0, y1, h))); // rear
    g.push(poly("#55556f", P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h))); // bonnet + boot
    // cabin: glass sides, dark roof
    const c0 = 7.55, c1 = 8.15, ch = h + 0.3, cx0 = x0 + 0.05, cx1 = x1 - 0.05;
    g.push(poly("#b9cdf3", P(cx1, c0, h), P(cx1, c1, h), P(cx1, c1, ch), P(cx1, c0, ch)));
    g.push(poly("#dfe8fb", P(cx0, c1, h), P(cx1, c1, h), P(cx1, c1, ch), P(cx0, c1, ch)));
    g.push(poly("#2b2b3d", P(cx0, c0, ch), P(cx1, c0, ch), P(cx1, c1, ch), P(cx0, c1, ch)));
    // tail lights
    const tl = P(x0 + 0.1, y1, 0.27), tr = P(x1 - 0.1, y1, 0.27);
    g.push(`<circle cx="${r(tl[0])}" cy="${r(tl[1])}" r="1.2" fill="#ff8a8a" /><circle cx="${r(tr[0])}" cy="${r(tr[1])}" r="1.2" fill="#ff8a8a" />`);
    return g.join("");
  },
});

items.sort((a, b) => a.k - b.k).forEach((it) => out.push(it.draw()));

// ── The pin over the crossing: ground shadow, a pulsing ring, then the pin itself ──
const G = P(5, 5, 0);
const gx = r(G[0]), gy = r(G[1]);
const pin = `
      <ellipse className={styles.artPulse} cx="${gx}" cy="${gy}" rx="16" ry="6.5" fill="none" stroke="#6b57c4" strokeWidth="1.6" />
      <ellipse cx="${gx}" cy="${gy}" rx="13" ry="5" fill="#3b2f86" opacity="0.22" />
      <g className={styles.artPin}>
        <path d="M${gx} ${gy - 4} C${gx - 9} ${gy - 15} ${gx - 22} ${gy - 30} ${gx - 22} ${gy - 46} A22 22 0 1 1 ${gx + 22} ${gy - 46} C${gx + 22} ${gy - 30} ${gx + 9} ${gy - 15} ${gx} ${gy - 4} Z" fill="url(#mmPinFill)" />
        <path d="M${gx - 14} ${gy - 52} A16 16 0 0 1 ${gx + 2} ${gy - 64}" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
        <circle cx="${gx}" cy="${gy - 46}" r="9" fill="#ffffff" />
      </g>`;

const file = `// The location illustration (search page location picker, contact block): a small lavender city
// on an isometric map (roads with dashed centre lines, buildings, trees, a car on its way) and a big
// location pin over the crossing. The pin floats and a ring pulses under it (still for reduced
// motion). Generated by scripts/gen-location-art.js, so the shapes are exact: edit the generator,
// not the numbers. Its size comes from the className passed in.
import styles from "./LocationArt.module.css";

export default function LocationArt({ className = "" }) {
  return (
    <svg className={\`\${styles.art} \${className}\`} viewBox="0 0 360 260" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="mmPinFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8b77e3" />
          <stop offset="1" stopColor="#5a46b6" />
        </linearGradient>
      </defs>
      ${out.join("\n      ")}
${pin}
    </svg>
  );
}
`;
fs.writeFileSync(OUT, file);
console.log("written", OUT, Math.round(file.length / 1024) + "KB", "pin at", gx, gy);
