import { globSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { preview } from "astro";
import { type Browser, chromium, type Request, type ViewportSize } from "playwright-core";

const MAX_SCRIPT_BYTES = 15 * 1024;
const SETTLE_MS = 1000;
const VIEWPORTS: ReadonlyArray<ViewportSize> = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

interface LayoutShift extends PerformanceEntry {
  readonly value: number;
  readonly hadRecentInput: boolean;
}

const root = join(import.meta.dirname, "..");

const scriptBytes = async (request: Request) => {
  const response = await request.response();
  if (!response?.headers()["content-type"]?.includes("javascript")) return 0;
  return gzipSync(await response.body()).length;
};

const inlineScripts = (scripts: ReadonlyArray<SVGElement | HTMLElement>) =>
  scripts
    .filter((script) => ["", "module", "text/javascript"].includes(script.getAttribute("type") ?? ""))
    .map((script) => script.textContent);

const scrollThrough = async () => {
  for (let top = 0; top < document.documentElement.scrollHeight; top += innerHeight / 2) {
    scrollTo({ top, behavior: "instant" });
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
};

const readLayoutShift = () =>
  new Promise<number>((resolve) => {
    let total = 0;
    new PerformanceObserver((list) => {
      for (const { hadRecentInput, value } of list.getEntries() as Array<LayoutShift>) {
        if (!hadRecentInput) total += value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    setTimeout(() => resolve(total), 100);
  });

const measure = async (browser: Browser, url: string, viewport: ViewportSize) => {
  const page = await browser.newPage({ viewport });
  const requests: Array<Request> = [];
  const record = (request: Request) => requests.push(request);
  page.on("request", record);
  const response = await page.goto(url, { waitUntil: "load" });
  page.off("request", record);
  if (!response?.ok()) throw new Error(`Couldn't open ${url} (HTTP ${response?.status()}).`);

  const external = await Promise.all(requests.map(scriptBytes));
  const inline = await page.locator("script:not([src])").evaluateAll(inlineScripts);
  const islands = await page.locator("astro-island").count();
  await page.waitForTimeout(SETTLE_MS);
  await page.evaluate(scrollThrough);
  await page.waitForTimeout(SETTLE_MS);
  const layoutShift = await page.evaluate(readLayoutShift);
  await page.close();

  const bytes = [...external, ...inline.map((script) => gzipSync(script).length)];
  return { scripts: bytes.reduce((total, size) => total + size, 0), islands, layoutShift };
};

const files = globSync("**/*.html", { cwd: join(root, "dist") });
if (files.length === 0) throw new Error("Build the site first.");

const server = await preview({ root, logLevel: "error", server: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch();

try {
  for (const file of files.toSorted()) {
    const path = `/${file.replace(/(^|\/)index\.html$/, "$1")}`;
    for (const viewport of VIEWPORTS) {
      const url = `http://127.0.0.1:${server.port}${path}`;
      const { scripts, islands, layoutShift } = await measure(browser, url, viewport);
      const problems = [
        scripts > MAX_SCRIPT_BYTES && `JavaScript is over ${MAX_SCRIPT_BYTES} bytes`,
        islands > 0 && "React runs in the browser",
        layoutShift > 0 && "the layout shifts",
      ].filter((problem) => problem !== false);
      const result = `${path} at ${viewport.width}px: ${scripts} bytes of JavaScript, ${layoutShift} layout shift`;
      if (problems.length === 0) console.log(result);
      else {
        console.error(`${result}. Failed: ${problems.join(", ")}.`);
        process.exitCode = 1;
      }
    }
  }
} finally {
  await browser.close();
  await server.stop();
}
