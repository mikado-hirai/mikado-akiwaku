// 予約サイト（サロンポス e-reserve）の「日時選択」の表を、担当者ごとに読み取る。
// お客様が画面で見るのと同じ手順（スタッフ指名 → メニュー → 日時選択）でページを開き、
// 表に出ている ○ / × / TEL / － をそのまま取り出す。予約の確定はしない。

const HOME_SUFFIX = '#/home';

export async function scrapeStaff(browser, bookingUrl, staff, debugDir) {
  const context = await browser.newContext({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
  const page = await context.newPage();
  try {
    const home = bookingUrl.endsWith(HOME_SUFFIX) ? bookingUrl : bookingUrl.replace(/#.*$/, '') + HOME_SUFFIX;
    page.on('response', (r) => {
      if (r.status() >= 400) console.log(`HTTP ${r.status()} ${r.url()}`);
    });
    await page.goto(home, { waitUntil: 'networkidle', timeout: 60000 });

    await page.getByText('スタッフ指名', { exact: false }).first().click();
    await page.waitForURL(/reserve\/StaffList/, { timeout: 30000 });

    await page.getByText(staff.label, { exact: true }).click();
    // 前の選択が残っているときだけ確認ダイアログが出る
    const ok = page.getByText('OK', { exact: true });
    if (await ok.isVisible().catch(() => false)) await ok.click();
    await page.waitForURL(/reserve\/MenuList/, { timeout: 30000 });

    await page.getByText(staff.menu, { exact: true }).first().click();
    await page.getByText('決定して次へ').first().click();
    await page.waitForURL(/reserve\/Date/, { timeout: 30000 });
    await page.waitForSelector('table.newtable', { timeout: 30000 });
    await page.waitForTimeout(1000);

    const raw = await page.evaluate(() => {
      const tables = [...document.querySelectorAll('table.newtable')];
      const head = tables.find((t) => t.rows.length === 1);
      const body = tables.find((t) => t.rows.length > 1);
      if (!head || !body) return null;
      const headCells = [...head.rows[0].cells].map((c) => c.innerText.trim());
      const dates = headCells.slice(1, -1);
      const rows = [...body.rows].map((r) => [...r.cells].map((c) => c.innerText.trim()));
      return { dates, rows };
    });
    if (!raw || raw.dates.length === 0 || raw.rows.length === 0) {
      throw new Error(`${staff.label}: 空き状況の表を読み取れませんでした`);
    }

    // { "12/18": { "10:00": "○", ... }, ... }
    const byDate = {};
    raw.dates.forEach((d, i) => {
      const md = d.split(/\s+/)[0];
      byDate[md] = {};
      for (const row of raw.rows) {
        byDate[md][row[0]] = row[i + 1] ?? '－';
      }
    });
    return { dates: raw.dates.map((d) => d.split(/\s+/)[0]), byDate };
  } catch (e) {
    // うまく読めなかったときは、そのときの画面を残して原因を調べられるようにする
    if (debugDir) {
      const name = staff.column;
      await page.screenshot({ path: `${debugDir}/debug_${name}.png`, fullPage: true }).catch(() => {});
      const text = await page.evaluate(() => location.href + '\n\n' + document.body.innerText).catch(() => '');
      const fs = await import('node:fs/promises');
      await fs.writeFile(`${debugDir}/debug_${name}.txt`, text).catch(() => {});
      console.log(`---- ${name}: 読み取れなかったときの画面 ----\n${String(text).slice(0, 1500)}\n----`);
    }
    throw e;
  } finally {
    await context.close();
  }
}
