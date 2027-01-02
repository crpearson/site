import { createServer } from "node:http";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Standing layout check. Serves out/ and opens every public page in Playwright
 * at 1280 and 390. Fails when the page scrolls sideways, when an element is
 * wider than its box, or when text draws outside a card. Containers marked
 * data-scroll-ok (wide tables and heatmaps) are allowed to scroll.
 *
 * .sr-only is skipped: Tailwind clips that text to a 1px box for screen
 * readers, so its scrollWidth is the hidden sentence, not a visible overflow.
 * Case-alias pages that only meta-refresh to the canonical URL are skipped;
 * the canonical page is checked.
 *
 * After the layout pass, /howtos/apex-evo-5-frame-assembly/ is scrolled so lazy
 * images load, and every article <img> must have naturalWidth > 0.
 * /batteries/next-charge/ is opened again with JavaScript on.
 * Set A, set B, all four, and C1+C3 are ticked, and the same overflow measure
 * runs on each. Then every exported HTML file is scanned for
 * 2603022837|cliff|pearson|chad. /batteries/next-charge/ is part of that scan.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "out");
const chromeCandidates = [
  process.env.CHROME_PATH,
  "/opt/google/chrome/chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const chrome = chromeCandidates.find((candidate) => existsSync(candidate));

function checkRetiredRedirects() {
  const config = JSON.parse(readFileSync(path.join(root, "vercel.json"), "utf8"));
  const stale = (config.redirects ?? []).filter(
    (rule) => /D-1/i.test(rule.source) || /D-1/i.test(rule.destination),
  );
  if (stale.length) {
    console.error(`vercel.json still has ${stale.length} D-1 redirects`);
    process.exit(1);
  }
  console.log("D-1 redirects 0");
}

function checkIdentity() {
  const identity = /2603022837|cliff|pearson|chad/i;
  const identityHits = [];
  function scanIdentity(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scanIdentity(full);
      else if (entry.name.endsWith(".html")) {
        const text = readFileSync(full, "utf8");
        if (identity.test(text)) identityHits.push(path.relative(outDir, full));
      }
    }
  }
  const nextChargeHtml = path.join(outDir, "batteries", "next-charge", "index.html");
  if (!existsSync(nextChargeHtml)) {
    console.error("identity grep needs out/batteries/next-charge/index.html");
    process.exit(1);
  }
  scanIdentity(outDir);
  if (identityHits.length) {
    console.error(`identity grep ${identityHits.length} (2603022837|cliff|pearson|chad)`);
    console.error(identityHits.join("\n"));
    process.exit(1);
  }
  console.log("identity grep 0 (2603022837|cliff|pearson|chad), including /batteries/next-charge/");
}

checkRetiredRedirects();

if (!existsSync(path.join(outDir, "index.html"))) {
  console.error("overflow check needs out/index.html");
  process.exit(1);
}
if (!chrome) {
  checkIdentity();
  console.log("overflow check skipped (no Chrome)");
  process.exit(0);
}

function pages(dir, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith("_") || entry.name === "404" || entry.name === "404.html") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) pages(full, found);
    else if (entry.name === "index.html") {
      const html = readFileSync(full, "utf8");
      if (/http-equiv="refresh"/i.test(html)) continue;
      const rel = path.relative(outDir, dir).split(path.sep).join("/");
      const route = `/${rel ? `${rel}/` : ""}`;
      if (route === "/" || /^\/(about|builds|gear|howtos|batteries|pack|slot)(\/|$)/.test(route)) found.push(route);
    }
  }
  return found;
}

const limit = Number(process.env.OVERFLOW_LIMIT || 0);
const routes = [...new Set(pages(outDir))].sort().slice(0, limit || undefined);
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".zip": "application/zip",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".mp4": "video/mp4",
};

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    let file = path.join(outDir, decodeURIComponent(url.pathname));
    if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
    if (!file.startsWith(outDir) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404);
      res.end("missing");
      return;
    }
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  } catch (error) {
    res.writeHead(500);
    res.end(error instanceof Error ? error.message : "error");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();

const { chromium } = await import("playwright-core");
let browser = await launchBrowser();

console.log(`checking ${routes.length} pages`);
const failures = [];

function deadline(ms) {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms);
  });
}

async function launchBrowser() {
  return chromium.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
}

function measure() {
  const problems = [];
  const doc = document.documentElement;
  const pageWidth = Math.max(doc.scrollWidth, document.body?.scrollWidth ?? 0);
  if (pageWidth > doc.clientWidth + 1) {
    let culprit = "body";
    let worst = 0;
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest("[data-scroll-ok], .sr-only")) continue;
      const rect = el.getBoundingClientRect();
      const over = Math.round(rect.right - doc.clientWidth);
      if (over > worst && rect.width > 1 && rect.height > 1) {
        worst = over;
        culprit = (el.getAttribute("class") || el.tagName).toString().slice(0, 80);
      }
    }
    problems.push(`page scrolls horizontally ${pageWidth}>${doc.clientWidth} (${culprit} +${worst}px)`);
  }
  const clips = new Set(["hidden", "clip", "auto", "scroll"]);
  const clippedRect = (el) => {
    const rect = el.getBoundingClientRect();
    let left = rect.left;
    let right = rect.right;
    let top = rect.top;
    let bottom = rect.bottom;
    let parent = el.parentElement;
    while (parent) {
      const style = getComputedStyle(parent);
      const box = parent.getBoundingClientRect();
      if (clips.has(style.overflowX)) {
        left = Math.max(left, box.left);
        right = Math.min(right, box.right);
      }
      if (clips.has(style.overflowY)) {
        top = Math.max(top, box.top);
        bottom = Math.min(bottom, box.bottom);
      }
      parent = parent.parentElement;
    }
    return { left, right, top, bottom, width: right - left, height: bottom - top };
  };
  for (const el of document.querySelectorAll("body *")) {
    if (el.closest("[data-scroll-ok], .sr-only")) continue;
    if (el.namespaceURI === "http://www.w3.org/2000/svg") continue;
    const sw = el.scrollWidth;
    const cw = el.clientWidth;
    if (!cw || sw <= cw + 1) continue;
    const name = (el.getAttribute("class") || el.tagName).toString().slice(0, 70);
    const text = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 48);
    problems.push(`${name} is ${sw}px in a ${cw}px box${text ? ` (${text})` : ""}`);
  }
  for (const axis of document.querySelectorAll(".x-axis")) {
    const labels = [...axis.querySelectorAll(".x-label")].filter((el) => {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 1 && rect.height > 1;
    });
    const shown = labels.map((el) => ({ el, rect: el.getBoundingClientRect(), text: (el.textContent || "").trim() }));
    for (let i = 0; i < shown.length; i += 1) {
      for (let j = i + 1; j < shown.length; j += 1) {
        const a = shown[i].rect;
        const b = shown[j].rect;
        const overlap =
          a.left < b.right - 0.5 &&
          b.left < a.right - 0.5 &&
          a.top < b.bottom - 0.5 &&
          b.top < a.bottom - 0.5;
        if (!overlap) continue;
        const chart = axis.closest(".chart");
        const name = chart?.querySelector(".plot")?.getAttribute("aria-label") || "chart";
        problems.push(`x-label collision ${shown[i].text} / ${shown[j].text} (${name.slice(0, 48)})`);
      }
    }
  }
  for (const el of document.querySelectorAll(".y-tick, .x-label, svg text")) {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;
    const raw = el.getBoundingClientRect();
    if (raw.width < 1 || raw.height < 1) continue;
    const visible = clippedRect(el);
    const text = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 32);
    if (visible.width < raw.width - 1 || visible.height < raw.height - 1) {
      const chart = el.closest(".chart");
      const name = chart?.querySelector(".plot")?.getAttribute("aria-label") || "chart";
      problems.push(`axis label clipped ${text} (${name.slice(0, 48)})`);
    }
  }
  for (const card of document.querySelectorAll(".tile, .stat, .panel")) {
    if (card.closest("[data-scroll-ok]")) continue;
    const box = card.getBoundingClientRect();
    for (const child of card.querySelectorAll("*")) {
      if (child.closest("[data-scroll-ok], .sr-only")) continue;
      if (child.namespaceURI === "http://www.w3.org/2000/svg") continue;
      const raw = child.getBoundingClientRect();
      if (raw.width < 1 || raw.height < 1) continue;
      if (raw.right <= box.right + 2 && raw.left >= box.left - 2) continue;
      const rect = clippedRect(child);
      if (rect.width < 1 || rect.height < 1) continue;
      if (rect.right > box.right + 2 || rect.left < box.left - 2) {
        const name = (child.getAttribute("class") || child.tagName).toString().slice(0, 50);
        problems.push(`${name} draws past its card`);
        break;
      }
    }
  }
  return problems;
}

for (const width of [1280, 390]) {
  let context = await browser.newContext({
    viewport: { width, height: 900 },
    javaScriptEnabled: false,
  });
  let page = await context.newPage();
  for (const route of routes) {
    const url = `http://127.0.0.1:${port}${route}`;
    try {
      const response = await Promise.race([
        page.goto(url, { waitUntil: "domcontentloaded", timeout: 8000 }),
        deadline(10000),
      ]);
      if (!response || response.status() >= 400) {
        failures.push(`${width}px ${route} HTTP ${response?.status() ?? "none"}`);
        continue;
      }
      const found = await Promise.race([page.evaluate(measure), deadline(10000)]);
      const shown = found.slice(0, 8);
      for (const problem of shown) failures.push(`${width}px ${route} ${problem}`);
      if (found.length > shown.length) {
        failures.push(`${width}px ${route} +${found.length - shown.length} more`);
      }
    } catch (error) {
      failures.push(`${width}px ${route} check failed: ${error.message.split("\n")[0]}`);
      await context.close().catch(() => {});
      if (!browser.isConnected()) browser = await launchBrowser();
      context = await browser.newContext({
        viewport: { width, height: 900 },
        javaScriptEnabled: false,
      });
      page = await context.newPage();
    }
  }
  await context.close().catch(() => {});
}

async function loadArticleImages(page) {
  await page.evaluate(async () => {
    const step = Math.max(320, Math.floor(window.innerHeight * 0.75));
    const max = document.documentElement.scrollHeight;
    for (let y = 0; y <= max; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    window.scrollTo(0, max);
    const imgs = [...document.querySelectorAll(".howto img")];
    await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
  });
}

function articleImageProblems() {
  const imgs = [...document.querySelectorAll(".howto img")];
  if (!imgs.length) return ["HOWTO article has no images"];
  return imgs.flatMap((img) => {
    const src = img.getAttribute("src") || "(missing src)";
    if (img.naturalWidth > 0 && img.naturalHeight > 0) return [];
    return [`${src} naturalWidth ${img.naturalWidth}`];
  });
}

for (const width of [1280, 390]) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    javaScriptEnabled: true,
  });
  const page = await context.newPage();
  const route = "/howtos/apex-evo-5-frame-assembly/";
  try {
    const response = await Promise.race([
      page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: "domcontentloaded", timeout: 8000 }),
      deadline(10000),
    ]);
    if (!response || response.status() >= 400) {
      failures.push(`${width}px ${route} HTTP ${response?.status() ?? "none"}`);
    } else {
      await Promise.race([loadArticleImages(page), deadline(20000)]);
      const found = await Promise.race([page.evaluate(articleImageProblems), deadline(10000)]);
      for (const problem of found) failures.push(`${width}px ${route} ${problem}`);
      if (!found.length) console.log(`howto images loaded at ${width}px`);
    }
  } catch (error) {
    failures.push(`${width}px ${route} image check failed: ${error.message.split("\n")[0]}`);
  }
  await context.close().catch(() => {});
}

const plannerCombos = [
  { name: "set A", ids: ["fly-C1", "fly-C2"], line: "DX8-1: 6 files, DX8-2: 6 files" },
  { name: "set B", ids: ["fly-C3", "fly-C4"], line: "DX8-1: 6 files, DX8-2: 6 files" },
  {
    name: "all four",
    ids: ["fly-C1", "fly-C2", "fly-C3", "fly-C4"],
    line: "DX8-1: 12 files, DX8-2: 12 files",
  },
  { name: "C1+C3", ids: ["fly-C1", "fly-C3"], line: "DX8-1: 8 files, DX8-2: 4 files" },
];

for (const width of [1280, 390]) {
  let context = await browser.newContext({
    viewport: { width, height: 900 },
    javaScriptEnabled: true,
  });
  let page = await context.newPage();
  for (const combo of plannerCombos) {
    const route = "/batteries/next-charge/";
    try {
      const response = await Promise.race([
        page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: "domcontentloaded", timeout: 8000 }),
        deadline(10000),
      ]);
      if (!response || response.status() >= 400) {
        failures.push(`${width}px ${route} ${combo.name} HTTP ${response?.status() ?? "none"}`);
        continue;
      }
      await page.waitForSelector("[data-planner-ready]", { timeout: 8000 });
      if (await page.locator("#fly-D-1").count()) {
        failures.push(`${width}px ${route} still has a D-1 box`);
      }
      for (const id of combo.ids) await page.locator(`#${id}`).check();
      const line = (await page.locator(".planner-files-live").innerText()).replace(/\s+/g, " ").trim();
      if (!line.includes(combo.line)) {
        failures.push(`${width}px ${route} ${combo.name} file count ${JSON.stringify(line)}`);
      }
      if (!(await page.locator("#planner-static").isHidden())) {
        failures.push(`${width}px ${route} ${combo.name} static lists still showing`);
      }
      const found = await Promise.race([page.evaluate(measure), deadline(10000)]);
      const shown = found.slice(0, 8);
      for (const problem of shown) failures.push(`${width}px ${route} ${combo.name} ${problem}`);
      if (found.length > shown.length) {
        failures.push(`${width}px ${route} ${combo.name} +${found.length - shown.length} more`);
      }
    } catch (error) {
      failures.push(`${width}px ${route} ${combo.name} check failed: ${error.message.split("\n")[0]}`);
      await context.close().catch(() => {});
      if (!browser.isConnected()) browser = await launchBrowser();
      context = await browser.newContext({
        viewport: { width, height: 900 },
        javaScriptEnabled: true,
      });
      page = await context.newPage();
    }
  }
  await context.close().catch(() => {});
}

await browser.close();
server.close();

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(`overflow check passed for ${routes.length} pages at 1280 and 390`);
checkIdentity();
