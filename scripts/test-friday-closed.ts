// tsx scripts/test-friday-closed.ts — ช่องทึบวันศุกร์ ตาราง 3 ช่วงเวลา
/* eslint-disable @typescript-eslint/no-explicit-any */
import { fridayClosed, renderMonthHtml } from "../src/lib/shift3/render";
import { serialFromYMD } from "../src/lib/sheets-date";
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => (c ? pass++ : (fail++, console.log("✗", m)));
const fri = serialFromYMD(2027, 1, 8), thu = serialFromYMD(2027, 1, 7);
const row = (date: number, cells: Record<number, string> = {}, workday: 0 | 1 = 1) => {
  const c = Array(37).fill(""); for (const [k, v] of Object.entries(cells)) c[Number(k)] = v;
  return { day: 1, date, workday, week: 1, cells: c, manualCols: [] } as any;
};
ok(fridayClosed(1, row(fri), 10, ""), "ศุกร์ ช่วง 6.00 OPD ทั่วไป 10 ว่าง = ทึบ");
ok(!fridayClosed(2, row(fri), 10, ""), "ช่วง 8.30 OPD 10 ไม่ทึบ");
ok(!fridayClosed(3, row(fri), 10, ""), "ช่วง 12.30 OPD 10 ไม่ทึบ");
for (const s of [1, 2, 3] as const) for (const c of [21, 22]) ok(fridayClosed(s, row(fri), c, ""), `ช่วง ${s} คอลัมน์ ${c} ทึบ`);
ok(!fridayClosed(1, row(fri), 21, "มานี"), "มีชื่อ ไม่ทึบ");
for (const s of [1, 2, 3] as const) ok(fridayClosed(s, row(thu), 21, ""), `พฤหัส ช่วง ${s} กว. ทั่วไป 5 ทึบ`);
for (const s of [1, 2, 3] as const) ok(!fridayClosed(s, row(thu), 22, ""), `พฤหัส ช่วง ${s} กว. 6 ไม่ทึบ`);
ok(!fridayClosed(1, row(thu), 10, ""), "พฤหัส OPD 10 ไม่ทึบ");
ok(!fridayClosed(1, row(thu), 21, "มานี"), "พฤหัส มีชื่อ ไม่ทึบ");
ok(!fridayClosed(1, row(serialFromYMD(2027, 1, 6)), 21, ""), "พุธ ไม่ทึบ");
ok(!fridayClosed(1, row(fri), 23, ""), "คอลัมน์อื่น ไม่ทึบ");
ok(fridayClosed(1, row(fri), 25, ""), "ศุกร์ 6.00 กว. POCT 9 ทึบ");
ok(!fridayClosed(2, row(fri), 25, "") && !fridayClosed(3, row(fri), 25, ""), "ศุกร์ ช่วง 2/3 คอลัมน์ Z ไม่ทึบ");
ok(!fridayClosed(1, row(thu), 25, ""), "พฤหัส Z ไม่ทึบ");
ok(!fridayClosed(1, row(fri), 25, "มานี"), "Z มีชื่อ ไม่ทึบ");
const sec = (n: number, r: any) => ({ section: n, title: "", subtitle: "", timeLabel: "", rows: [r] });
const res: any = { yearBE: 2570, month: 1, signerName: "", signerTitle: "", sections: [sec(1, row(fri, { 22: "มานี" })), sec(2, row(fri)), sec(3, row(fri))] };
const html = renderMonthHtml(res, { editable: true });
const bgOf = (s: number, html: string, col: string) => (html.match(new RegExp(`data-k="${s}:${col}:1"[^>]*background:(#[0-9A-Fa-f]{6})`)) ?? [])[1];
ok(bgOf(1, html[0], "K") === "#BFBFBF", "render ช่วง 1 K ทึบ: " + bgOf(1, html[0], "K"));
ok(bgOf(1, html[0], "V") === "#BFBFBF", "render ช่วง 1 V ทึบ");
ok(bgOf(1, html[0], "W") !== "#BFBFBF", "render ช่วง 1 W มีชื่อ ไม่ทึบ: " + bgOf(1, html[0], "W"));
ok(bgOf(3, html[2], "W") === "#BFBFBF", "render ช่วง 3 W ทึบ");
ok(bgOf(2, html[1], "K") !== "#BFBFBF", "render ช่วง 2 K ไม่ทึบ");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`); process.exit(fail ? 1 : 0);
