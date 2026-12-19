// GitHub 側で動く「代わりの配信」（月・金 21:15 ごろ）
// パソコンが今日の配信をしていなければ（sent/日付.json がなければ）、
// 「最新の空き状況は予約サイトでご確認ください」と予約サイトの URL を送る。
//   node src/fallback.js --mode broadcast | test

import fs from 'node:fs/promises';
import path from 'node:path';
import { todayJst } from './schedule.js';
import { extrasFor, withHolidayNotice, ymd, nowJstMinutes, toMin } from './extras.js';
import { sendLine, createFile, b64 } from './send.js';

const args = process.argv.slice(2);
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'broadcast';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const config = JSON.parse(await fs.readFile(path.join(root, 'config.json'), 'utf8'));
const today = todayJst();
const day = ymd(today);

const text = withHolidayNotice(config, today, config.fallbackText.replace('{bookingUrl}', config.bookingUrl));
const messages = [
  { type: 'text', text: (mode === 'test' ? '【テスト配信・代わりの案内】\n' : '') + text },
  ...extrasFor(config, today).map((t) => ({ type: 'text', text: t })),
].slice(0, 5);

if (mode === 'test') {
  await sendLine({ mode, token: process.env.LINE_CHANNEL_ACCESS_TOKEN, testUserId: process.env.TEST_USER_ID, messages });
  console.log('代わりの案内をテスト送信しました');
  process.exit(0);
}

if (process.env.BROADCAST_ENABLED !== 'true') {
  console.log('BROADCAST_ENABLED が true ではないので、何もしません');
  process.exit(0);
}
if (![1, 5].includes(today.getUTCDay())) {
  console.log('今日は月曜・金曜ではないので送りません');
  process.exit(0);
}
if (nowJstMinutes() > toMin(config.sendWindowJst.fallbackDeadline)) {
  console.log(`${config.sendWindowJst.fallbackDeadline} を過ぎたので送りません`);
  process.exit(0);
}

const claimed = await createFile({
  token: process.env.GITHUB_TOKEN,
  repo: process.env.GITHUB_REPOSITORY,
  path: `sent/${day}.json`,
  base64: b64(JSON.stringify({ by: 'fallback', at: new Date().toISOString() })),
  message: `配信 ${day}（代わりの案内）`,
});
if (!claimed) {
  console.log('パソコンから配信済みなので、代わりの案内は送りません');
  process.exit(0);
}
await sendLine({ mode, token: process.env.LINE_CHANNEL_ACCESS_TOKEN, messages });
console.log('代わりの案内を友だち全員に配信しました');
