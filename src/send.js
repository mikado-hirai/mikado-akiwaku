// 使い方:
//   node src/send.js --mode test       … 自分（TEST_USER_ID）にだけ送る。時間帯は問わない
//   node src/send.js --mode broadcast  … 友だち全員に一斉配信する（BROADCAST_ENABLED=true のときだけ）
// 必要な環境変数:
//   LINE_CHANNEL_ACCESS_TOKEN … Messaging API のチャネルアクセストークン（長期）
//   IMAGE_BASE_URL            … akiwaku.jpg を公開している https のフォルダ URL
//   TEST_USER_ID              … test のときの送り先（LINE Developers の「あなたのユーザーID」）
//   BROADCAST_ENABLED         … "true" にすると broadcast が実際に送られる
// main.js が作った messages.json を使う。broadcast は日本時間の配信時間帯（config.sendWindowJst）の外では送らない。

import fs from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const outDir = path.resolve(opt('out', path.join(root, 'out')));
const mode = opt('mode', 'test');
const config = JSON.parse(await fs.readFile(path.join(root, 'config.json'), 'utf8'));
const msg = JSON.parse(await fs.readFile(path.join(outDir, 'messages.json'), 'utf8'));

const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const imageBase = (process.env.IMAGE_BASE_URL || '').replace(/\/$/, '');
if (!['test', 'broadcast'].includes(mode)) throw new Error(`--mode は test か broadcast です（${mode}）`);
if (!token) throw new Error('LINE_CHANNEL_ACCESS_TOKEN が設定されていません');
if (!imageBase.startsWith('https://')) throw new Error('IMAGE_BASE_URL（https）が設定されていません');
if (mode === 'test' && !process.env.TEST_USER_ID) throw new Error('TEST_USER_ID が設定されていません');
if (mode === 'broadcast' && process.env.BROADCAST_ENABLED !== 'true') {
  console.log('BROADCAST_ENABLED が true ではないので、全員への配信はしません（画像は作成済み）');
  process.exit(0);
}
if (!msg.ok) {
  console.log(`配信しません: ${msg.reason}`);
  if (mode === 'broadcast') process.exit(0);
}

// 日本時間の配信時間帯に合わせる（早ければ待ち、遅すぎれば送らない）
const toMin = (s) => s.split(':').map(Number).reduce((h, m) => h * 60 + m);
const nowJst = () => {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
if (mode === 'broadcast') {
  const notBefore = toMin(config.sendWindowJst.notBefore);
  const notAfter = toMin(config.sendWindowJst.notAfter);
  if (nowJst() > notAfter) {
    console.log('配信時間帯を過ぎたため、今回は送りません');
    process.exit(0);
  }
  while (nowJst() < notBefore) {
    await new Promise((r) => setTimeout(r, 30 * 1000));
  }
}

// 画像が公開 URL で見られるようになるまで待つ（最大 5 分）
const imageUrl = `${imageBase}/akiwaku.jpg`;
const previewUrl = `${imageBase}/akiwaku_preview.jpg`;
let visible = false;
for (let i = 0; i < 20 && !visible; i++) {
  const r = await fetch(imageUrl, { method: 'HEAD' }).catch(() => null);
  visible = !!(r && r.ok);
  if (!visible) await new Promise((res) => setTimeout(res, 15 * 1000));
}
if (!visible) throw new Error(`画像を公開 URL で確認できませんでした: ${imageUrl}`);

const messages = [
  { type: 'text', text: (mode === 'test' ? '【テスト配信】\n' : '') + msg.texts[0] },
  { type: 'image', originalContentUrl: imageUrl, previewImageUrl: previewUrl },
  ...msg.extras.map((t) => ({ type: 'text', text: t })),
].slice(0, 5);

const endpoint = mode === 'test' ? 'push' : 'broadcast';
const body = mode === 'test' ? { to: process.env.TEST_USER_ID, messages } : { messages };
const res = await fetch(`https://api.line.me/v2/bot/message/${endpoint}`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'X-Line-Retry-Key': crypto.randomUUID(),
  },
  body: JSON.stringify(body),
});
if (!res.ok) {
  throw new Error(`LINE への配信に失敗しました: ${res.status} ${await res.text()}`);
}
console.log(mode === 'test' ? `テスト送信しました（${messages.length} 件）` : `友だち全員に配信しました（${messages.length} 件）`);
