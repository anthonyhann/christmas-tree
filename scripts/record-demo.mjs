/**
 * 录制 README 用的演示帧：开场 → 树 → 散开 → 聚合 → 聚焦照片。
 * 需要先启动开发服务器，并安装 playwright（未随项目依赖安装）。
 *
 *   npm run dev
 *   npx playwright install chromium
 *   node scripts/record-demo.mjs /tmp/aurora-frames
 *   ffmpeg -y -framerate 12 -i /tmp/aurora-frames/f_%04d.png \
 *     -vf "fps=12,scale=720:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=64:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" \
 *     -loop 0 docs/demo.gif
 */
import fs from 'node:fs';
import path from 'node:path';

const outDir = process.argv[2] ?? 'docs/frames';
const baseUrl = process.env.AURORA_URL ?? 'http://127.0.0.1:5173/';
fs.mkdirSync(outDir, { recursive: true });

const { chromium } = await import('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.goto(baseUrl, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

let frame = 0;
const snap = async () => {
  await page.screenshot({ path: path.join(outDir, `f_${String(frame).padStart(4, '0')}.png`) });
  frame += 1;
};

const hold = async (count, gap = 70) => {
  for (let index = 0; index < count; index += 1) {
    await snap();
    await page.waitForTimeout(gap);
  }
};

await hold(10, 80);
await page.getByText('拆开礼物').click();
await hold(34);
await page.getByRole('button', { name: '散开' }).click();
await hold(26);
await page.getByRole('button', { name: '聚合' }).click();
await hold(30);

const focusPhoto = async () => {
  for (let y = 200; y <= 600; y += 60) {
    for (let x = 350; x <= 1000; x += 60) {
      await page.mouse.click(x, y);
      await page.waitForTimeout(40);
      if (await page.locator('.caption span').count()) return true;
    }
  }
  return false;
};

const focused = await focusPhoto();
await hold(26);
await page.getByRole('button', { name: '放回树上' }).click();
await hold(18);

await browser.close();
console.log(`frames: ${frame} -> ${outDir}`);
console.log(`focus hit: ${focused}`);
