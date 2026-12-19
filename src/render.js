// 空き状況の案内画像（添付の見本と同じデザイン）を HTML で組み立てる。
// 横 540px で組み、2 倍で書き出して 1080px の画像にする。

import { displayLines, weekRangeLabel } from './schedule.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function cellHtml(column) {
  const lines = displayLines(column.blocks);
  if (lines[0].kind === 'none') return '<div class="dash">—</div>';
  return lines
    .map((l) => {
      if (l.kind === 'open') return `<div class="slot open">◎${l.from}〜${l.to}</div>`;
      if (l.kind === 'full')
        return `<div class="slot full">${l.from}〜${l.to}<span class="pill"><span class="mark">満</span>満員御礼</span></div>`;
      if (l.kind === 'off') return `<div class="slot off">${l.from}〜${l.to}　お休み</div>`;
      return `<div class="slot note">${esc(l.text)}</div>`;
    })
    .join('');
}

export function renderHtml(config, days) {
  const heads = config.staffs.map((s) => `<div class="h">${esc(s.column)}</div>`).join('');
  const rows = days
    .map((d) => {
      const date = `<div class="date"><div class="md">${d.md}</div><div class="dw">（${d.dow}）</div></div>`;
      if (d.closed) {
        return `<div class="row closed">${date}<div class="closedText">${esc(d.closedLabel || '定休日')}</div></div>`;
      }
      const cols = d.columns.map((c) => `<div class="col">${cellHtml(c)}</div>`).join('');
      return `<div class="row">${date}${cols}</div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Noto+Serif+JP:wght@500;700&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { width: 540px; background: #1f3a2f; color: #f3efe6; font-family: 'Noto Sans JP', sans-serif; }
  #card { width: 540px; padding: 26px 23px 22px; background: #1f3a2f; }
  .shop { text-align: center; font-family: 'Noto Serif JP', serif; font-weight: 700; font-size: 23px; letter-spacing: .02em; }
  .sub { text-align: center; font-size: 10.5px; color: #e6e1d6; margin-top: 4px; }
  .title { text-align: center; font-family: 'Noto Serif JP', serif; font-weight: 700; font-size: 33px; margin-top: 22px; letter-spacing: .04em; }
  .range { text-align: center; color: #d7b56d; font-size: 13.5px; margin-top: 6px; font-weight: 500; }
  .heads { display: grid; grid-template-columns: 78px 1fr 1fr; margin-top: 16px; padding: 0 2px 6px; }
  .heads .h, .heads .hd { text-align: center; color: #d7b56d; font-weight: 700; font-size: 12px; }
  .row { display: grid; grid-template-columns: 78px 1fr 1fr; border: 1px solid #5a776a; background: #284a3d; margin-bottom: 5px; min-height: 60px; }
  .row.closed { grid-template-columns: 78px 1fr; background: #1f3a2f; min-height: 37px; }
  .date { display: flex; flex-direction: column; align-items: center; justify-content: center; border-right: 1px solid #5a776a; margin: 5px 0; }
  .md { font-family: 'Noto Serif JP', serif; font-size: 17px; font-weight: 500; line-height: 1.1; }
  .dw { font-size: 9px; color: #e6e1d6; }
  .closed .md, .closed .dw { color: #8ea398; }
  .closedText { display: flex; align-items: center; justify-content: center; color: #b7c4bc; font-size: 12px; }
  .col { padding: 8px 8px 8px 8px; display: flex; flex-direction: column; justify-content: center; gap: 4px; }
  .col + .col { border-left: 1px solid #5a776a; margin: 5px 0; }
  .slot { font-size: 11.5px; line-height: 1.5; white-space: nowrap; display: flex; align-items: center; }
  .slot.open { font-weight: 700; color: #ffffff; }
  .slot.full, .slot.off, .slot.note { color: #93a99d; font-size: 10.5px; }
  .pill { display: inline-flex; align-items: center; gap: 3px; background: #b23a3a; color: #fff; font-weight: 700; font-size: 10.5px; border-radius: 10px; padding: 1px 8px 1px 4px; margin-left: 4px; }
  .mark { display: inline-flex; align-items: center; justify-content: center; width: 12px; height: 12px; border: 1px solid #fff; border-radius: 2px; font-size: 8px; }
  .dash { color: #93a99d; font-size: 12px; text-align: center; }
  .legend { text-align: center; font-size: 10px; color: #e6e1d6; margin-top: 12px; }
  .cta { margin: 12px 10px 0; background: #f3efe6; color: #1f3a2f; text-align: center; font-weight: 700; font-size: 16px; padding: 12px 0; }
</style></head>
<body><div id="card">
  <div class="shop">${esc(config.shopName)}</div>
  <div class="sub">${esc(config.shopSub)}</div>
  <div class="title">空き状況のご案内</div>
  <div class="range">${esc(weekRangeLabel(days))}</div>
  <div class="heads"><div class="hd">日付</div>${heads}</div>
  ${rows}
  <div class="legend">◎ご案内できる時間帯　※「—」はお休みです</div>
  <div class="cta">ご予約はこのLINEまたはWeb予約から</div>
</div></body></html>`;
}
