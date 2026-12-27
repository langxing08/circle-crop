/**
 * Circle Crop — the site's own real-use script (runs on the deployed copy).
 *
 * Drives every control of the circle-crop tool the way a visitor does —
 * upload, size presets, custom size, border colour/width (+ its error state),
 * zoom by mouse and keyboard, offsets by field, drag, double-click reset and
 * canvas keys, start over, sample, export — and checks each visible result.
 * The real fixture (a full-size phone photo) runs FIRST in Chromium, before
 * any short sample, and every export is opened and checked by its bytes.
 * Contact form, first-screen fit at 1440×900, a phone run without WebGPU,
 * overflow, console errors and failed same-origin requests are all asserted.
 *
 * Prints one VERIFY_LIVE line and exits 0 only when everything passed.
 */
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHIPSITE_URL || process.env.BASE_URL || "http://localhost:4173";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const OUT = { controls: [], downloads: [], share: null, overflow: [], consoleErrors: [], failedRequests: [], realInput: [] };
const fail = [];
const ok = (name, cond, detail) => {
  OUT.controls.push({ name, ok: Boolean(cond), detail: String(detail).slice(0, 160) });
  if (!cond) fail.push(name);
};

const TOOL = 'section[data-capability="circle-crop-tool"]';
const PAGES = ["/", "/circle-crop-png/", "/privacy/", "/contact/", "/terms/", "/cookies/"];

/** Resolve the platform fixture for the tool's image input. */
function fixtureFile() {
  const p = process.env.SHIPSITE_FIXTURES;
  if (!p) return null;
  try {
    const m = JSON.parse(fs.readFileSync(p, "utf8"));
    const a = (m.assignments || []).find((a) => a.tool === "circle-crop-tool");
    const id = a ? a.fixture : Object.keys(m.fixtures || {})[0];
    const f = id && m.fixtures[id];
    if (!f) return null;
    const dir = m.dir;
    return path.isAbsolute(dir) ? path.join(dir, f.file) : path.join(process.cwd(), dir, f.file);
  } catch {
    return null;
  }
}

/** Watch one page's console errors and failed same-origin requests. */
function watch(page) {
  page.on("console", (msg) => {
    const t = msg.text();
    if (msg.type() === "error" && !t.includes("[Report Only]") && !t.includes("report-only")) OUT.consoleErrors.push(t.slice(0, 200));
  });
  page.on("requestfailed", (req) => {
    const u = new URL(req.url());
    if (u.origin === new URL(BASE).origin) OUT.failedRequests.push(`${req.method()} ${u.pathname}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      const u = new URL(res.url());
      if (u.origin === new URL(BASE).origin) OUT.failedRequests.push(`${res.status()} ${u.pathname}`);
    }
  });
}

const status = (page) => page.locator('[data-tool-output]').innerText({ timeout: 4000 });

/** Load a file the way a visitor does and wait for the ready state. */
async function loadFile(page, file) {
  await page.setInputFiles("#crop-file", file);
  await page.waitForSelector('[data-tool-output][data-state="ready"]', { timeout: 30000 });
}

/** Export through the one primary button; check bytes and IHDR dimensions. */
async function exportPng(page, tag, expectPx) {
  const dl = page.waitForEvent("download", { timeout: 20000 });
  await page.locator('[data-capability="circle-crop-tool"] .crop-actions button.ss-primary').click();
  const download = await dl;
  const fp = path.join(".cache", `export-${tag}.png`);
  await download.saveAs(fp);
  const buf = fs.readFileSync(fp);
  const png = buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50;
  let dims = null;
  if (png) dims = `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
  OUT.downloads.push({ name: tag, ok: png && buf.length > 500, type: png ? "PNG" : buf.subarray(0, 4).toString("hex"), bytes: buf.length });
  ok(`export-${tag}-dims`, dims === expectPx, `IHDR ${dims} expected ${expectPx}, ${buf.length} bytes`);
  return fp;
}

/** The full control sweep on one page instance. fixture first when given. */
async function toolSweep(page, fixture, tag) {
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForSelector(TOOL, { timeout: 15000 });

  // Not-ready primary: faded but present, label names what it waits for.
  const notReady = page.locator(`${TOOL} .crop-actions button.ss-primary`);
  ok(`${tag}-notready-label`, (await notReady.innerText()).includes("Choose an image"), await notReady.innerText());
  ok(`${tag}-notready-aria`, (await notReady.getAttribute("aria-disabled")) === "true", "aria-disabled=true while empty");

  // Sample path: loads the site's own sample input and reaches ready.
  await page.locator(`${TOOL} button`, { hasText: "Try this sample" }).click();
  await page.waitForSelector('[data-tool-output][data-state="ready"]', { timeout: 30000 });
  ok(`${tag}-sample-ready`, true, await status(page));
  // QA's example contract: the in-tool example control and the page credit are marked.
  ok(`${tag}-example-marked`, (await page.locator(`${TOOL} [data-shipsite-example]`).count()) === 1, "in-tool example control marked");
  ok(`${tag}-example-credit`, (await page.locator("[data-shipsite-example-credit]").count()) >= 1, "credit marked on the page");

  // Size presets follow into the status.
  await page.selectOption("#crop-size", "256");
  ok(`${tag}-preset-256`, (await status(page)).startsWith("256 × 256"), await status(page));
  await page.selectOption("#crop-size", "1024");
  ok(`${tag}-preset-1024`, (await status(page)).startsWith("1024 × 1024"), await status(page));

  // Custom size: valid and invalid.
  await page.selectOption("#crop-size", "custom");
  await page.fill("#crop-custom", "300");
  ok(`${tag}-custom-300`, (await status(page)).startsWith("300 × 300"), await status(page));
  await page.fill("#crop-custom", "5000");
  await page.waitForSelector(`${TOOL} [role="alert"]`, { timeout: 4000 });
  ok(`${tag}-custom-range`, (await page.locator(`${TOOL} [role="alert"]`).innerText()).includes("16 and 4096"), await page.locator(`${TOOL} [role="alert"]`).innerText());
  await page.fill("#crop-custom", "300");

  // Border: on → colour + width appear; invalid colour raises an alert by the field.
  await page.selectOption("#crop-border", "on");
  await page.waitForSelector("#crop-border-color", { timeout: 4000 });
  await page.fill("#crop-border-color", "#0b5351");
  await page.fill("#crop-border-width", "8");
  ok(`${tag}-border-on`, (await status(page)).toLowerCase().includes("border"), await status(page));
  await page.fill("#crop-border-color", "zzz");
  await page.waitForSelector(`${TOOL} [role="alert"]`, { timeout: 4000 });
  ok(`${tag}-border-color-invalid`, (await page.locator(`${TOOL} [role="alert"]`).innerText()).length > 5, "hex alert shown");
  await page.fill("#crop-border-color", "#0b5351");
  await page.selectOption("#crop-border", "off");

  // Zoom by mouse (fill) and by keyboard; the visible output follows.
  await page.fill("#crop-zoom", "100");
  ok(`${tag}-zoom-100`, (await page.locator(`${TOOL} .crop-value`).first().innerText()).trim().startsWith("100%"), "output 100%");
  await page.focus("#crop-zoom");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const zKb = await page.locator("output").filter({ hasText: "%" }).first().innerText();
  ok(`${tag}-zoom-keyboard`, zKb.trim().startsWith("102%"), `output ${zKb.trim()}`);
  await page.fill("#crop-zoom", "100");

  // Offsets by field.
  await page.fill("#crop-offset-x", "30");
  await page.fill("#crop-offset-y", "-20");
  ok(`${tag}-offset-fields`, (await page.inputValue("#crop-offset-x")) === "30" && (await page.inputValue("#crop-offset-y")) === "-20", "fields keep 30/-20");
  await page.fill("#crop-offset-x", "0");
  await page.fill("#crop-offset-y", "0");

  // Drag the circle on the canvas; the readout moves.
  const before = await page.inputValue("#crop-offset-x");
  const canvas = page.locator(`${TOOL} canvas`);
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 24, box.y + box.height / 2 + 12, { steps: 4 });
  await page.mouse.up();
  const after = await page.inputValue("#crop-offset-x");
  ok(`${tag}-drag`, Number(after) !== Number(before), `offsetX ${before} → ${after}`);
  await canvas.dblclick({ position: { x: box.width / 2, y: box.height / 2 } });
  await page.waitForTimeout(200);
  ok(`${tag}-dblclick-recenter`, Math.abs(Number(await page.inputValue("#crop-offset-x"))) <= 6, `offsetX ${await page.inputValue("#crop-offset-x")}`);

  // Canvas keys move the centre.
  await canvas.focus();
  await page.keyboard.press("ArrowLeft");
  const afterKey = Number(await page.inputValue("#crop-offset-x"));
  ok(`${tag}-canvas-keys`, afterKey < -1, `ArrowLeft → offsetX ${afterKey}`);
  await page.keyboard.press("ArrowRight");

  // Bad file type: visible alert by the control, tool keeps working.
  const bad = path.join(".cache", "not-an-image.txt");
  fs.writeFileSync(bad, "definitely not an image");
  await page.setInputFiles("#crop-file", bad);
  await page.waitForSelector(`${TOOL} [role="alert"]`, { timeout: 6000 });
  const badText = await page.locator(`${TOOL} [role="alert"]`).first().innerText();
  ok(`${tag}-bad-type`, /image|format|type/i.test(badText), badText.slice(0, 80));

  // Start over returns to the empty dropzone; re-upload reaches ready again.
  await page.locator(`${TOOL} .crop-actions button.quiet-link, ${TOOL} button:has-text("Start over")`).first().click();
  await page.waitForSelector(`${TOOL} .ss-drop, ${TOOL} label.ss-file`, { timeout: 6000 });
  ok(`${tag}-start-over`, await page.locator('[data-tool-output][data-state="idle"], [data-state="idle"]').count() > 0, "back to idle");

  // Load the real input (fixture) and export from it. The size control keeps
  // the visitor's earlier custom 300 (P27/P28: settings survive a new file),
  // so set it back to the 512 preset first and watch the status follow.
  const t0 = Date.now();
  await loadFile(page, fixture);
  const secs = Math.round((Date.now() - t0) / 1000);
  const st = await status(page);
  ok(`${tag}-fixture-ready`, /ready to download/.test(st), st.slice(0, 90));
  await page.selectOption("#crop-size", "512");
  ok(`${tag}-size-back-512`, (await status(page)).startsWith("512 × 512"), await status(page));
  await exportPng(page, tag, "512x512");

  // First screen (1440×900): inputs, canvas, controls, export, status inside the fold.
  if (tag === "home" && page.viewportSize().width >= 1440) {
    const fit = await page.evaluate(() => {
      const els = [
        ...document.querySelectorAll(`${"[data-capability='circle-crop-tool']"} canvas, [data-capability='circle-crop-tool'] #crop-zoom, [data-capability='circle-crop-tool'] .crop-actions, [data-capability='circle-crop-tool'] [data-tool-output], [data-capability='circle-crop-tool'] .crop-filebar, [data-capability='circle-crop-tool'] .crop-sliders, [data-capability='circle-crop-tool'] .crop-sizes`),
      ];
      const ih = window.innerHeight;
      return { ih, bottoms: els.map((el) => Math.round(el.getBoundingClientRect().bottom)) };
    });
    ok(`${tag}-first-screen-fit`, fit.bottoms.every((b) => b <= fit.ih), `bottoms ${Math.max(...fit.bottoms)} ≤ ${fit.ih}`);
  }
  return secs;
}

/** Compact phone flow: load, drag, export — the thumb path. */
async function phoneFlow(context, fixture, tag) {
  const page = await context.newPage();
  watch(page);
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForSelector(TOOL, { timeout: 15000 });
  await page.setInputFiles("#crop-file", fixture);
  await page.waitForSelector('[data-tool-output][data-state="ready"]', { timeout: 30000 });
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  if (sw > 390) OUT.overflow.push(`${tag}:${sw}`);
  const dl = page.waitForEvent("download", { timeout: 20000 });
  await page.locator(`${TOOL} .crop-actions button.ss-primary`).click();
  const d = await dl;
  const fp = path.join(".cache", `export-${tag}.png`);
  await d.saveAs(fp);
  const buf = fs.readFileSync(fp);
  const png = buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50;
  OUT.downloads.push({ name: `${tag}-export`, ok: png, type: png ? "PNG" : "other", bytes: buf.length });
  ok(`${tag}-phone-export`, png, `${buf.length} bytes`);
  await page.close();
}

async function main() {
  fs.mkdirSync(".cache", { recursive: true });
  const fixture = fixtureFile() || path.join(".cache", "fixtures", "landscape-2400x1350.jpg");
  ok("fixture-present", fs.existsSync(fixture), fixture);

  if (BROWSER === "chromium") {
    const browser = await chromium.launch();

    // ---- Chromium desktop 1440×900: real fixture FIRST on the home page.
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    watch(page);
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.waitForSelector(TOOL, { timeout: 15000 });
    const t0 = Date.now();
    await page.setInputFiles("#crop-file", fixture);
    await page.waitForSelector('[data-tool-output][data-state="ready"]', { timeout: 120000 });
    const secs = Math.round((Date.now() - t0) / 1000);
    const st = await status(page);
    OUT.realInput.push({ tool: "circle-crop-tool", fixtures: ["photo-water-lilies"], ok: /ready to download/.test(st), finished: true, seconds: secs, detail: `${(fs.statSync(fixture).size / 1e6).toFixed(1)} MB photo → ${st.slice(0, 60)}` });
    ok("realinput-ready", /ready to download/.test(st), st.slice(0, 90));
    await exportPng(page, "real", "512x512");
    await page.close();
    await ctx.close();

    // ---- Full control sweep with the short local fixture.
    const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page2 = await ctx2.newPage();
    watch(page2);
    await toolSweep(page2, fixture, "home");
    await ctx2.close();

    // ---- The PNG page carries the same tool: shorter sweep (upload, size, export, start over).
    const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page3 = await ctx3.newPage();
    watch(page3);
    await page3.goto(BASE + "/circle-crop-png/", { waitUntil: "load" });
    await page3.waitForSelector(TOOL, { timeout: 15000 });
    await page3.locator(`${TOOL} button`, { hasText: "Try this sample" }).click();
    await page3.waitForSelector('[data-tool-output][data-state="ready"]', { timeout: 30000 });
    await page3.selectOption("#crop-size", "128");
    ok("pngpage-128", (await status(page3)).startsWith("128 × 128"), await status(page3));
    await exportPng(page3, "pngpage", "128x128");
    await page3.locator(`${TOOL} button:has-text("Start over")`).first().click();
    await page3.waitForTimeout(300);
    ok("pngpage-start-over", (await page3.locator(`${TOOL} .ss-drop, ${TOOL} label.ss-file`).count()) > 0, "dropzone back");
    await ctx3.close();

    // ---- Contact form: real post, status line reports stored.
    const ctx4 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page4 = await ctx4.newPage();
    watch(page4);
    await page4.goto(BASE + "/contact/", { waitUntil: "load" });
    await page4.fill('input[name="email"]', "verify-live@example.com");
    await page4.fill('textarea[name="message"]', "verify-live: checking the contact form stores a message.");
    await page4.locator('form[data-shipsite-contact] button[type="submit"]').click();
    await page4.waitForSelector('[data-shipsite-status]:has-text("Message stored")', { timeout: 20000 });
    ok("contact-stored", true, "status says stored");
    await ctx4.close();

    await browser.close();

    // ---- Phone 390×844, touch, no WebGPU: the core job again.
    const b2 = await chromium.launch();
    const pctx = await b2.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await pctx.addInitScript(() => { delete Navigator.prototype.gpu; });
    await phoneFlow(pctx, fixture, "phone");
    await pctx.close();
    // overflow scan on every page at 390
    const pctx2 = await b2.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const pp = await pctx2.newPage();
    watch(pp);
    for (const p of PAGES) {
      await pp.goto(BASE + p, { waitUntil: "load" });
      const sw = await pp.evaluate(() => document.documentElement.scrollWidth);
      if (sw > 390) OUT.overflow.push(`${p}:${sw}`);
    }
    await pp.close();
    await pctx2.close();
    await b2.close();
  } else {
    // ---- WebKit: the same core sweep once, at desktop width.
    const browser = await webkit.launch();
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page);
    await toolSweep(page, fixture, "wk");
    await ctx.close();
    await browser.close();
  }

  // Console errors and failed requests are hard failures.
  ok("console-clean", OUT.consoleErrors.length === 0, OUT.consoleErrors.join(" | ").slice(0, 150) || "none");
  ok("requests-clean", OUT.failedRequests.length === 0, OUT.failedRequests.join(" | ").slice(0, 150) || "none");
  ok("no-overflow", OUT.overflow.length === 0, OUT.overflow.join(",") || "none");

  console.log("VERIFY_LIVE " + JSON.stringify({ controls: OUT.controls, downloads: OUT.downloads, share: undefined, overflow: OUT.overflow, consoleErrors: OUT.consoleErrors, failedRequests: OUT.failedRequests, realInput: OUT.realInput }));
  if (fail.length) { console.log("FAILED: " + fail.join(", ")); process.exit(1); }
  process.exit(0);
}

main().catch((e) => { console.error("SCRIPT ERROR", e); console.log("VERIFY_LIVE " + JSON.stringify({ controls: [{ name: "script", ok: false, detail: String(e).slice(0, 120) }], downloads: [], overflow: [], consoleErrors: [String(e).slice(0, 120)], failedRequests: [] })); process.exit(1); });
