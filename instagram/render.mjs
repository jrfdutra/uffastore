import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here);
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1080, height: 1350 },
  deviceScaleFactor: 2,
});

await page.goto("file:///" + resolve(here, "carrossel.html").replace(/\\/g, "/"), {
  waitUntil: "networkidle",
});
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);

for (let i = 1; i <= 5; i++) {
  await page.locator(`#slide-${i}`).screenshot({ path: resolve(outDir, `slide-${i}.png`) });
  console.log(`slide-${i}.png`);
}

await browser.close();
