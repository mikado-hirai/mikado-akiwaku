# MIKADO. 空き状況のご案内（自動配信）

毎週 **月曜・金曜の 21:00** に、予約サイトの空き状況を読み取って案内画像を作り、
LINE公式アカウントの友だち全員に自動で送ります。パソコンを起動しておく必要はありません。

## 動きの流れ

1. 20:00 ごろ GitHub が自動で起動する（GitHub の混み具合で数十分遅れることがあります）
2. 予約サイト（サロンポス）を、お客様と同じ手順で開いて空き状況を読み取る（予約はしません）
3. 明日から7日分の画像を作る（◎＝空きあり、満員御礼、定休日）
4. 21:00 になるのを待って、文章＋画像を友だち全員に一斉配信する
   - 第1月曜は、その月のクーポンの案内を付けます（`config.json` の `firstMondayCoupon.urls` に URL があるとき）
   - 第3金曜は、化粧品の案内を付けます（`thirdFridayCosmetics.url`）
   - 22:00 を過ぎてしまったら、その回は送りません
   - 空き状況をほとんど読み取れなかったときは、送りません

1回の配信は友だち1人につき1通と数えます。月の配信は約9回 × 届く人数（いま約127人）＝約1,150通です。

## はじめの設定（1回だけ）

### 1. LINE公式アカウントで Messaging API を有効にする（オーナーが行う）
LINE Official Account Manager → 設定 → Messaging API →「Messaging APIを利用する」。
プロバイダーは新しく作成（名前は「MIKADO.」など）。
**一度有効にすると元に戻せません。** チャットや応答メッセージ、管理画面からの配信はこれまでどおり使えます。

### 2. LINE Developers で2つの値を控える
[LINE Developers](https://developers.line.biz/console/) → 作成したプロバイダー → チャネル（MIKADO.）
- 「Messaging API設定」→ **チャネルアクセストークン（長期）** を発行
- 「チャネル基本設定」→ **あなたのユーザーID**（テスト送信の送り先になります）

### 3. GitHub にこのフォルダを置く
GitHub で新しいリポジトリ（公開：Public）を作り、このフォルダの中身をアップロードします。
画像を LINE に渡すために公開の URL が必要なので、Public にします。
リポジトリに入るのは画像と空き状況のデータだけで、トークンは入りません（次の手順で別に保管します）。

### 4. GitHub に値を登録する
リポジトリ → Settings → Secrets and variables → Actions
- Secrets：`LINE_CHANNEL_ACCESS_TOKEN`（手順2のトークン）、`TEST_USER_ID`（手順2のユーザーID）
- Variables：`BROADCAST_ENABLED` ＝ `false`（最初はテストだけ）

### 5. テストする
Actions →「空き状況のご案内」→ Run workflow → mode を選んで実行
- `preview`：画像を作るだけ（実行結果の Artifacts からダウンロードして確認）
- `test`：自分のLINEにだけ届く
- `broadcast`：友だち全員に届く（`BROADCAST_ENABLED` が `true` のときだけ）

### 6. 本番にする
テストで問題がなければ、`BROADCAST_ENABLED` を `true` に変えます。次の月曜か金曜の21時から自動で届きます。
止めたいときは `false` に戻すだけです。

## 変えたいとき

すべて `config.json` で変えられます。
- `staffs[].menu`：空き状況を調べるメニュー名（予約サイトの表記どおり）。所要時間の長いメニューにすると空きが少なく出ます
- `staffs[].blocks`：画像に出す時間帯
- `introText`：画像の前に送る文章
- `firstMondayCoupon.urls`：月ごとのクーポンURL（LINE公式アカウントのクーポンの「URLをコピー」）
- `thirdFridayCosmetics.url`：化粧品ページのURL

## 手元で試す（Windows）

```powershell
npm install
node src/main.js --channel msedge
```

`out/akiwaku.jpg` に画像ができます。
