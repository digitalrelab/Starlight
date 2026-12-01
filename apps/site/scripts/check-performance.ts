import { globSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import { preview } from "astro";
import { type Browser, chromium, type Request, type ViewportSize } from "playwright-core";

const MAX_SCRIPT_BYTES = 15 * 1024;
const FONT_DELAY_MS = 2000;
const SETTLE_MS = 1000;
const SCROLL_PAUSE_MS = 100;
const HOST = "127.0.0.1";
const VIEWPORTS: ReadonlyArray<ViewportSize> = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

interface LayoutShift extends PerformanceEntry {
  readonly value: number;
  readonly hadRecentInput: boolean;
}

const root = join(import.meta.dirname, "..");

const compressedSize = (content: string | Buffer) => gzipSync(content).length;

const externalScriptSize = async (request: Request) => {
  const response = await request.response();
  if (!response?.ok()) throw new Error(`Couldn't load ${request.url()}.`);
  return response.headers()["content-type"]?.includes("javascript")
    ? compressedSize(await response.body())
    : 0;
};

const readDocument = () => ({
  hydrates: document.querySelector("astro-island") !== null,
  inlineScripts: Array.from(document.scripts)
    .filter(({ src, type }) => src === "" && ["", "module", "text/javascript"].includes(type))
    .map(({ text }) => text),
});

const scrollThrough = async (pauseMs: number) => {
  for (let top = 0; top < document.documentElement.scrollHeight; top += innerHeight / 2) {
    scrollTo({ top, behavior: "instant" });
    await new Promise((resolve) => setTimeout(resolve, pauseMs));
  }
};

const readLayoutShift = (settleMs: number) =>
  new Promise<number>((resolve) => {
    let total = 0;
    new PerformanceObserver((list) => {
      for (const { hadRecentInput, value } of list.getEntries() as Array<LayoutShift>) {
        if (!hadRecentInput) total += value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    setTimeout(() => resolve(total), settleMs);
  });

const measure = async (browser: Browser, url: string, viewport: ViewportSize) => {
  const page = await browser.newPage({ viewport });
  await page.route("**/*.woff2", async (route) => {
    await sleep(FONT_DELAY_MS);
    await route.continue();
  });
  const requests: Array<Request> = [];
  const record = (request: Request) => requests.push(request);
  page.on("request", record);
  await page.goto(url);
  page.off("request", record);

  const { hydrates, inlineScripts } = await page.evaluate(readDocument);
  const sizes = [
    ...(await Promise.all(requests.map(externalScriptSize))),
    ...inlineScripts.map(compressedSize),
  ];
  await page.waitForTimeout(SETTLE_MS);
  await page.evaluate(scrollThrough, SCROLL_PAUSE_MS);
  const layoutShift = await page.evaluate(readLayoutShift, SETTLE_MS);
  await page.close();

  return { hydrates, layoutShift, scriptBytes: sizes.reduce((total, size) => total + size, 0) };
};

const files = globSync("**/*.html", { cwd: join(root, "dist") });
if (files.length === 0) throw new Error("Build the site first.");

const server = await preview({ root, logLevel: "error", server: { host: HOST, port: 0 } });
const browser = await chromium.launch();

try {
  for (const file of files) {
    const url = `http://${HOST}:${server.port}/${file}`;
    for (const viewport of VIEWPORTS) {
      const { hydrates, layoutShift, scriptBytes } = await measure(browser, url, viewport);
      const problems = [
        scriptBytes > MAX_SCRIPT_BYTES && `JavaScript is over ${MAX_SCRIPT_BYTES} bytes`,
        hydrates && "a component hydrates in the browser",
        layoutShift > 0 && "the layout shifts",
      ].filter((problem) => problem !== false);

      console.log(
        `${file} at ${viewport.width}px: ${scriptBytes} bytes of JavaScript, ${layoutShift} layout shift`,
      );
      if (problems.length > 0) {
        console.error(`Failed: ${problems.join(", ")}`);
        process.exitCode = 1;
      }
    }
  }
} finally {
  await browser.close();
  await server.stop();
}
