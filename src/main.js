// 使い方:
//   node src/main.js [--out out] [--channel msedge]
// 予約サイトを読み取り、out/ に次のファイルを書き出す（配信はしない）。
//   akiwaku.jpg（1080px）, akiwaku_preview.jpg（540px）, data.json, messages.json

import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { scrapeStaff } from './scrape.js';
import { buildWeek, todayJst, weekRangeLabel, addDays } from './schedule.js';
import { renderHtml } from './render.js';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const outDir = path.resolve(opt('out', path.join(root, 'out')));
const channel = opt('channel', process.env.BROWSER_CHANNEL || undefined);

const config = JSON.parse(await fs.readFile(path.join(root, 'config.json'), 'utf8'));
await fs.mkdir(outDir, { recursive: true });

const browser = await chromium.launch(channel ? { channel } : {});
try {
  const scraped = [];
  for (const staff of config.staffs) {
    scraped.push(await scrapeStaff(browser, config.bookingUrl, staff, outDir));
  }

  const today = todayJst();
  const days = buildWeek(config, scraped, today);

  // 読み取り結果が明らかにおかしいときは、配信しない
  const anyOpenOrFull = days.some((d) => d.columns.some((c) => c.blocks.some((b) => b.status !== 'off')));
  const coveredDays = days.filter((d) => scraped.some((s) => s.byDate[d.md])).length;
  const ok = anyOpenOrFull && coveredDays >= days.length - 1;

  const html = renderHtml(config, days);
  await fs.writeFile(path.join(outDir, 'akiwaku.html'), html);

  const page = await browser.newPage({ viewport: { width: 540, height: 800 }, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const card = page.locator('#card');
  await card.screenshot({ path: path.join(outDir, 'akiwaku.jpg'), type: 'jpeg', quality: 90 });
  const small = await browser.newPage({ viewport: { width: 540, height: 800 }, deviceScaleFactor: 1 });
  await small.setContent(html, { waitUntil: 'networkidle' });
  await small.evaluate(() => document.fonts.ready);
  await small.locator('#card').screenshot({ path: path.join(outDir, 'akiwaku_preview.jpg'), type: 'jpeg', quality: 80 });

  // 配信するメッセージ（画像の URL は send.js が差し込む）
  const range = weekRangeLabel(days);
  const texts = [config.introText.replace('{range}', range).replace('{bookingUrl}', config.bookingUrl)];
  const runDay = today; // 配信日（日本時間）
  const ym = `${runDay.getUTCFullYear()}-${String(runDay.getUTCMonth() + 1).padStart(2, '0')}`;
  const dom = runDay.getUTCDate();
  const wd = runDay.getUTCDay();
  const extras = [];
  if (wd === 1 && dom <= 7) {
    const url = config.firstMondayCoupon.urls[ym];
    if (url) extras.push(config.firstMondayCoupon.text.replace('{couponUrl}', url));
  }
  if (wd === 5 && dom >= 15 && dom <= 21 && config.thirdFridayCosmetics.url) {
    extras.push(config.thirdFridayCosmetics.text.replace('{url}', config.thirdFridayCosmetics.url));
  }

  const result = {
    ok,
    reason: ok ? '' : '空き状況をほとんど読み取れなかったため、配信を止めました',
    generatedAt: new Date().toISOString(),
    range,
    texts,
    extras,
    days: days.map((d) => ({ md: d.md, dow: d.dow, closed: d.closed, columns: d.columns })),
    raw: scraped,
  };
  await fs.writeFile(path.join(outDir, 'data.json'), JSON.stringify(result, null, 2));
  await fs.writeFile(path.join(outDir, 'messages.json'), JSON.stringify({ ok, reason: result.reason, texts, extras }, null, 2));

  console.log(ok ? `作成しました: ${range}` : `作成しましたが配信は止めます: ${result.reason}`);
  console.log(`出力先: ${outDir}`);
} finally {
  await browser.close();
}
