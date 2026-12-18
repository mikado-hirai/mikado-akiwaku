// このパソコンで動かす本番の流れ（タスクスケジューラーから月・金 20:30 に起動）
//   node src/local.js --mode broadcast  … 21:00 に友だち全員へ（.env.local の BROADCAST_ENABLED=true のときだけ）
//   node src/local.js --mode test       … すぐに自分（TEST_USER_ID）にだけ送る
//
// 1. 予約サイトを読み取り、画像を作る（main.js）
// 2. 画像を GitHub に上げて公開 URL を作る
// 3. 21:00 まで待つ
// 4. GitHub に「今日は送った」という印（sent/日付.json）を作ってから配信する
//    印がもうある＝代わりの配信（GitHub 側）が先に動いた → 送らない
//    21:14 を過ぎたら送らない（21:15 から GitHub 側の代わりの配信に任せる）

import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { todayJst } from './schedule.js';
import { ymd, nowJstMinutes, toMin } from './extras.js';
import { sendLine, createFile, deleteFile, b64, waitUntilVisible } from './send.js';

const args = process.argv.slice(2);
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'broadcast';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const outDir = path.join(root, 'out');
const log = (s) => console.log(`[${new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })}] ${s}`);

// .env.local を読む（トークンはここにだけ置く。GitHub には上げない）
const env = {};
try {
  for (const line of (await fs.readFile(path.join(root, '.env.local'), 'utf8')).split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2];
  }
} catch {
  throw new Error('.env.local がありません');
}
const config = JSON.parse(await fs.readFile(path.join(root, 'config.json'), 'utf8'));
const win = config.sendWindowJst;

if (!['test', 'broadcast'].includes(mode)) throw new Error(`--mode は test か broadcast です（${mode}）`);
if (mode === 'broadcast' && env.BROADCAST_ENABLED !== 'true') {
  log('BROADCAST_ENABLED が true ではないので、何もしません');
  process.exit(0);
}
if (mode === 'broadcast' && nowJstMinutes() > toMin(win.pcDeadline)) {
  log(`${win.pcDeadline} を過ぎたので送りません（GitHub 側の代わりの配信に任せます）`);
  process.exit(0);
}

// 1. 読み取りと画像づくり
log('予約サイトを読み取っています');
execFileSync(process.execPath, [path.join(root, 'src', 'main.js'), '--out', outDir, '--channel', 'msedge'], { stdio: 'inherit' });
const msg = JSON.parse(await fs.readFile(path.join(outDir, 'messages.json'), 'utf8'));
if (!msg.ok) {
  log(`配信しません: ${msg.reason}（GitHub 側の代わりの配信に任せます）`);
  process.exit(0);
}

// 2. 画像を GitHub に上げる
const repo = env.GITHUB_REPO;
const ghToken = env.GITHUB_TOKEN;
const day = ymd(todayJst());
const stamp = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(11, 16).replace(':', '');
const dir = `images/${day}-${stamp}${mode === 'test' ? '-test' : ''}`;
for (const f of ['akiwaku.jpg', 'akiwaku_preview.jpg']) {
  const data = await fs.readFile(path.join(outDir, f));
  await createFile({ token: ghToken, repo, path: `${dir}/${f}`, base64: data.toString('base64'), message: `空き状況 ${dir}` });
}
const base = `https://raw.githubusercontent.com/${repo}/main/${dir}`;
if (!(await waitUntilVisible(`${base}/akiwaku.jpg`))) throw new Error('画像の公開 URL を確認できませんでした');
log(`画像を公開しました: ${base}/akiwaku.jpg`);

const messages = [
  { type: 'text', text: (mode === 'test' ? '【テスト配信】\n' : '') + msg.texts[0] },
  { type: 'image', originalContentUrl: `${base}/akiwaku.jpg`, previewImageUrl: `${base}/akiwaku_preview.jpg` },
  ...msg.extras.map((t) => ({ type: 'text', text: t })),
].slice(0, 5);

if (mode === 'test') {
  await sendLine({ mode, token: env.LINE_CHANNEL_ACCESS_TOKEN, testUserId: env.TEST_USER_ID, messages });
  log('テスト送信しました');
  process.exit(0);
}

// 3. 21:00 まで待つ
while (nowJstMinutes() < toMin(win.notBefore)) await new Promise((r) => setTimeout(r, 20 * 1000));
if (nowJstMinutes() > toMin(win.pcDeadline)) {
  log(`${win.pcDeadline} を過ぎたので送りません`);
  process.exit(0);
}

// 4. 印を作ってから配信
const marker = `sent/${day}.json`;
const claimed = await createFile({
  token: ghToken,
  repo,
  path: marker,
  base64: b64(JSON.stringify({ by: 'pc', at: new Date().toISOString(), image: `${base}/akiwaku.jpg` })),
  message: `配信 ${day}（パソコン）`,
});
if (!claimed) {
  log('今日はもう配信済みなので送りません');
  process.exit(0);
}
try {
  await sendLine({ mode, token: env.LINE_CHANNEL_ACCESS_TOKEN, messages });
  log('友だち全員に配信しました');
} catch (e) {
  // 送れなかったときは印を消して、GitHub 側の代わりの配信に任せる
  await deleteFile({ token: ghToken, repo, path: marker, message: `配信失敗 ${day}` }).catch(() => {});
  throw e;
}
