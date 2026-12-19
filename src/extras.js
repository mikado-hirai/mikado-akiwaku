// 配信日（日本時間）に合わせて付け足すメッセージ
//   第1月曜：その月のクーポン（config.firstMondayCoupon.urls に URL があるとき）
//   第3金曜：化粧品の案内

export function extrasFor(config, jstDay) {
  const ym = `${jstDay.getUTCFullYear()}-${String(jstDay.getUTCMonth() + 1).padStart(2, '0')}`;
  const dom = jstDay.getUTCDate();
  const wd = jstDay.getUTCDay();
  const extras = [];
  if (wd === 1 && dom <= 7) {
    const url = config.firstMondayCoupon?.urls?.[ym];
    if (url) extras.push(config.firstMondayCoupon.text.replace('{couponUrl}', url));
  }
  if (wd === 5 && dom >= 15 && dom <= 21 && config.thirdFridayCosmetics?.url) {
    extras.push(config.thirdFridayCosmetics.text.replace('{url}', config.thirdFridayCosmetics.url));
  }
  return extras;
}

// その日が長期休業（config.holidays）に入っていれば、その設定を返す
export function holidayOn(config, jstDay) {
  const day = ymd(jstDay);
  return (config.holidays || []).find((h) => day >= h.from && day <= h.to);
}

// 配信日が noticeDates にあるとき、最初の段落のすぐ後ろにお休みのお知らせを入れる
export function withHolidayNotice(config, jstDay, text) {
  const day = ymd(jstDay);
  const notices = (config.holidays || []).filter((h) => h.noticeDates?.includes(day)).map((h) => h.notice);
  if (notices.length === 0) return text;
  const [first, ...rest] = text.split('\n\n');
  return [first, ...notices, ...rest].join('\n\n');
}

export function ymd(jstDay) {
  return `${jstDay.getUTCFullYear()}-${String(jstDay.getUTCMonth() + 1).padStart(2, '0')}-${String(jstDay.getUTCDate()).padStart(2, '0')}`;
}

// 日本時間の今の時刻（0:00 からの分）
export function nowJstMinutes() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export const toMin = (hhmm) => hhmm.split(':').map(Number).reduce((h, m) => h * 60 + m);
