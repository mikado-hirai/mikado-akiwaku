// 読み取った 15 分刻みの表を、画像に載せる時間帯（2〜3 時間の枠）にまとめる。
//   ◎（open）: 枠の中に 1 つでも ○（または TEL）がある
//   満員御礼（full）: ○ はないが、受付時間内（×）がある
//   お休み（off）: 枠の中がすべて「－」（受付時間外）

import { holidayOn } from './extras.js';

const DOW = ['日', '月', '火', '水', '木', '金', '土'];

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export function blockStatus(slots, [from, to]) {
  const a = toMin(from);
  const b = toMin(to);
  let hasOpen = false;
  let hasFull = false;
  for (const [time, mark] of Object.entries(slots || {})) {
    const t = toMin(time);
    if (t < a || t >= b) continue;
    if (mark === '○' || mark === 'TEL') hasOpen = true;
    else if (mark === '×') hasFull = true;
  }
  if (hasOpen) return 'open';
  if (hasFull) return 'full';
  return 'off';
}

// 日本時間の「今日」
export function todayJst(now = new Date()) {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate()));
}

export function addDays(d, n) {
  return new Date(d.getTime() + n * 24 * 60 * 60 * 1000);
}

export const md = (d) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
export const dow = (d) => DOW[d.getUTCDay()];

// 明日から daysToShow 日分を作る
export function buildWeek(config, scraped, today) {
  const days = [];
  for (let i = 1; i <= config.daysToShow; i++) {
    const d = addDays(today, i);
    const key = md(d);
    const holiday = holidayOn(config, d);
    const columns = config.staffs.map((staff, si) => {
      const slots = holiday ? null : scraped[si]?.byDate?.[key];
      const blocks = staff.blocks.map((blk) => ({
        from: blk[0],
        to: blk[1],
        status: slots ? blockStatus(slots, blk) : 'off',
      }));
      return { staff: staff.column, blocks };
    });
    const closed = columns.every((c) => c.blocks.every((b) => b.status === 'off'));
    days.push({ date: d, md: key, dow: dow(d), closed, closedLabel: holiday?.label, columns });
  }
  return days;
}

// 画面に出す行。前後の「お休み」はまとめて 1 行の注記にする。
export function displayLines(blocks) {
  const on = blocks.map((b) => b.status !== 'off');
  if (!on.some(Boolean)) return [{ kind: 'none' }];
  const first = on.indexOf(true);
  const last = on.lastIndexOf(true);
  const lines = [];
  if (first > 0) lines.push({ kind: 'note', text: `${blocks[first].from}まではお休み` });
  for (let i = first; i <= last; i++) {
    const b = blocks[i];
    if (b.status === 'off') lines.push({ kind: 'off', from: b.from, to: b.to });
    else lines.push({ kind: b.status, from: b.from, to: b.to });
  }
  if (last < blocks.length - 1) lines.push({ kind: 'note', text: `${blocks[last].to}以降はお休み` });
  return lines;
}

export function weekRangeLabel(days) {
  const a = days[0];
  const b = days[days.length - 1];
  return `${a.md}（${a.dow}）〜${b.md}（${b.dow}）`;
}
