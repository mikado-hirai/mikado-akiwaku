# MIKADO. 空き状況のご案内（自動配信）

毎週 **月曜・金曜の 21:00** に、予約サイトの空き状況を画像にして、LINE公式アカウントの友だち全員に送ります。

## 動きの流れ

**パソコンの電源が入っているとき**（タスクスケジューラー「MIKADO 空き状況のご案内」）
1. 20:30 に自動で起動（スリープ中なら起こします）
2. 予約サイトを、お客様と同じ手順で開いて空き状況を読み取る（予約はしません）
3. 明日から7日分の画像を作り、GitHub に置いて公開 URL を作る
4. 21:00 に、文章＋画像を友だち全員に配信し、GitHub に「今日は送った」印（`sent/日付.json`）を残す

**パソコンの電源が切れていたとき**（GitHub Actions「代わりの配信」）
- 21:15 ごろに GitHub が確認し、印がなければ「最新の空き状況は予約サイトでご確認ください」と予約サイトの URL を送る
- パソコンは 21:14 を過ぎたら送らないので、2通届くことはありません

どちらの場合も、第1月曜はその月のクーポン（`config.json` の `firstMondayCoupon.urls` に URL があるとき）、第3金曜は化粧品の案内を付けます。

※ 予約サイトは GitHub のサーバーからのアクセスを受け付けないため（403）、読み取りはこのパソコンで行います。

## 値の置き場所

| 値 | パソコン（`.env.local`） | GitHub（Settings → Secrets and variables → Actions） |
|---|---|---|
| LINE チャネルアクセストークン（長期） | `LINE_CHANNEL_ACCESS_TOKEN` | Secret `LINE_CHANNEL_ACCESS_TOKEN` |
| あなたのユーザーID | `TEST_USER_ID` | Secret `TEST_USER_ID` |
| GitHub トークン（このリポジトリの Contents 読み書き） | `GITHUB_TOKEN` | （不要） |
| 本番オン／オフ | `BROADCAST_ENABLED` | Variable `BROADCAST_ENABLED` |

`.env.local` はパソコンの中だけに置き、GitHub には上げません。

## テスト

```powershell
node src/local.js --mode test
```
自分の LINE にだけ、画像つきの案内が届きます。

代わりの配信のテストは、GitHub の Actions →「空き状況のご案内（代わりの配信）」→ Run workflow → `test`。

## 本番にする／止める

`.env.local` と GitHub の Variable の `BROADCAST_ENABLED` を、両方 `true` にします。止めるときは両方 `false` にします。

## 変えたいとき（`config.json`）
- `staffs[].menu`：空き状況を調べるメニュー名（予約サイトの表記どおり）
- `staffs[].blocks`：画像に出す時間帯（いまは2時間ごと）
- `introText`：画像の前に送る文章
- `fallbackText`：電源オフのときに送る文章
- `firstMondayCoupon.urls`：月ごとのクーポン URL
- `thirdFridayCosmetics.url`：化粧品ページの URL

ログはパソコンの `logs/` フォルダに残ります。
