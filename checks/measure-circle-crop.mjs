/**
 * Offline geometry measurements for Circle Crop, run against the deployed
 * site (SHIPSITE_URL) in Chromium. Proves, from the tool's own exports:
 *   - the output is a square PNG of exactly the selected size;
 *   - the circle crop leaves the corners transparent and the centre opaque;
 *   - a border renders as a ring of the chosen colour and thickness;
 *   - the Offset X field recentres the circle (a marker moves by the
 *     expected amount);
 *   - Zoom enlarges the circle until its rim passes the picture edge, which
 *     turns the rim area transparent.
 * Each check prints one MEASURE line; the script exits 0 only when every
 * measurement is inside its bounds.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const BASE = process.env.SHIPSITE_URL || process.env.BASE_URL || "http://localhost:4173";
const OUT = ".cache/measure";
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function measure(name, ok, value, unit, detail) {
  results.push({ name, ok, value, unit, detail });
  console.log(`MEASURE ${JSON.stringify({ name, ok, value, unit, detail })}`);
}

async function rawPixels(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height, ch: info.channels };
}
function px(img, x, y) {
  const i = (y * img.w + x) * img.ch;
  return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
}
function near(a, b, tol) {
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
}

/* --- fixtures ------------------------------------------------------- */
const sqPath = path.join(OUT, "sq-800.png");
await sharp({ create: { width: 800, height: 800, channels: 3, background: { r: 51, g: 102, b: 170 } } })
  .png().toFile(sqPath);
const red = await sharp({ create: { width: 100, height: 100, channels: 3, background: { r: 200, g: 30, b: 30 } } })
  .png().toBuffer();
const landPath = path.join(OUT, "land-1600x900.png");
await sharp({ create: { width: 1600, height: 900, channels: 3, background: { r: 51, g: 102, b: 170 } } })
  .composite([{ input: red, left: 1000, top: 400 }]).png().toFile(landPath);

/* --- drive ---------------------------------------------------------- */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const consoleErrors = [];
// Local static servers (python3 http.server) cannot POST /api/_site/events,
// so the events kit logs a 501 there; the deployed Worker serves the route.
// Filter exactly that message, keep everything else.
page.on("console", (m) => {
  const t = m.text();
  if (m.type() === "error" && !t.includes("Unsupported method ('POST')")) consoleErrors.push(t);
});
page.on("pageerror", (e) => consoleErrors.push(String(e)));

const TOOL = '[data-capability="circle-crop-tool"]';

async function load(file) {
  // waitUntil "load" + a generous tool wait: cold static servers and the
  // first paint can take a moment; the job itself keeps its 30s ready wait.
  await page.goto(BASE + "/", { waitUntil: "load", timeout: 60000 });
  await page.waitForSelector(TOOL, { timeout: 60000 });
  await page.setInputFiles("#crop-file", file);
  await page.waitForSelector(`${TOOL} [data-tool-output][data-state="ready"]`, { timeout: 30000 });
}
async function exportPng(tag) {
  const file = path.join(OUT, `out-${tag}.png`);
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30000 }),
    page.click(`${TOOL} .crop-actions button.ss-primary`),
  ]);
  await download.saveAs(file);
  return file;
}
async function redCentroid(file) {
  const img = await rawPixels(file);
  let sx = 0, n = 0;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const [r, g, b, a] = px(img, x, y);
      if (a > 200 && r > 150 && g < 110 && b < 110) { sx += x; n++; }
    }
  }
  return { cx: n ? sx / n : -1, n };
}

try {
  /* M1 + M2: square input, size 256 — dims, PNG signature, alpha geometry */
  await load(sqPath);
  await page.selectOption("#crop-size", "256");
  const m1 = await exportPng("dims256");
  // PNG: bytes 0-7 signature, 8-11 chunk length, 12-15 the "IHDR" chunk type.
  const head = fs.readFileSync(m1).subarray(12, 16).toString("ascii");
  const meta = await sharp(m1).metadata();
  measure("output-dims-match-size", meta.width === 256 && meta.height === 256 && head.startsWith("IHDR"),
    `${meta.width}x${meta.height}`, "px", `PNG IHDR "${head}", selected size 256`);

  const a1 = await rawPixels(m1);
  const corners = [px(a1, 0, 0), px(a1, 255, 0), px(a1, 0, 255)];
  const centre = px(a1, 128, 128);
  measure("corners-transparent-centre-opaque",
    corners.every((c) => c[3] === 0) && centre[3] === 255,
    `corners a=${corners.map((c) => c[3]).join(",")} centre a=${centre[3]}`, "alpha",
    "800×800 input, circle crop, size 256");

  /* M3: border ring colour and thickness */
  await page.selectOption("#crop-border", "on");
  await page.fill("#crop-border-color", "#c81e1e");
  await page.fill("#crop-border-width", "10");
  const m3 = await exportPng("border");
  const b1 = await rawPixels(m3);
  const ring = px(b1, 251, 128);           // centreline of a 10px ring at r=123
  const inside = px(b1, 128, 188);         // 60px inside the rim: photo colour
  measure("border-ring-drawn",
    near(ring, [200, 30, 30, 255], 6) && near(inside, [51, 102, 170, 255], 6),
    `ring rgb(${ring.slice(0, 3)}) inside rgb(${inside.slice(0, 3)})`, "rgb",
    "expected ring rgb(200,30,30) at r=123, photo rgb(51,102,170) inside; tol 6");

  /* M4: Offset X recentres the circle (marker centroid moves 199 -> 131) */
  await load(landPath);
  await page.selectOption("#crop-size", "256");
  const c0 = await redCentroid(await exportPng("offset0"));
  await page.fill("#crop-offset-x", "30");
  const c1 = await redCentroid(await exportPng("offset30"));
  const ok4 = Math.abs(c0.cx - 199) <= 12 && Math.abs(c1.cx - 131) <= 12 && c0.cx - c1.cx > 40 && c0.n > 50 && c1.n > 50;
  measure("offset-x-recentres-circle", ok4, `${c0.cx.toFixed(1)} -> ${c1.cx.toFixed(1)}`, "px",
    `marker centroid x, offsets 0 vs 30 (expected 199 -> 131, shift ${c0.n}/${c1.n} px matched)`);

  /* M5: zoom 200% pushes the rim past the picture edge (rim transparent) */
  await page.fill("#crop-offset-x", "0");
  await page.fill("#crop-offset-y", "0");
  await page.selectOption("#crop-border", "off");
  await page.fill("#crop-zoom", "100");
  const m5a = await exportPng("zoom100");
  await page.fill("#crop-zoom", "200");
  const m5b = await exportPng("zoom200");
  const z1 = await rawPixels(m5a);
  const z2 = await rawPixels(m5b);
  const rimIn = px(z1, 5, 128)[3];
  const rimOut = px(z2, 5, 128)[3];
  const mid = px(z2, 128, 128)[3];
  measure("zoom-enlarges-circle", rimIn === 255 && rimOut === 0 && mid === 255,
    `zoom100 rim a=${rimIn}, zoom200 rim a=${rimOut}, mid a=${mid}`, "alpha",
    "1600×900 input: at 200% the rim sits past the picture edge, so output edge is transparent");

  measure("console-clean", consoleErrors.length === 0, consoleErrors.length, "errors",
    consoleErrors.slice(0, 3).join(" | ") || "no console errors during measurements");
} catch (err) {
  measure("script-error", false, String(err).slice(0, 120), "", "measure run threw");
} finally {
  await browser.close();
}

process.exit(results.every((r) => r.ok) ? 0 : 1);
