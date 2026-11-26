// tsx scripts/test-booked-color.ts — สีชื่อที่เติมจากระบบจองเวร (ตาราง 3 ช่วงเวลา)
/* eslint-disable @typescript-eslint/no-explicit-any */
import { bookedColors, BOOKED_MULTI_FG as B, BOOKED_SINGLE_FG as P } from "../src/lib/shift3/booked-color";
import { renderMonthHtml } from "../src/lib/shift3/render";
let pass = 0, fail = 0;
const eq = (a: unknown, b: unknown, m: string) => (JSON.stringify(a) === JSON.stringify(b) ? pass++ : (fail++, console.log("✗", m, JSON.stringify(a), "≠", JSON.stringify(b))));
const sec = (n: 1 | 2 | 3, fill: Record<number, Record<number, string>>, manual: Record<number, number[]>) => ({
  section: n, title: "", subtitle: "", timeLabel: "",
  rows: Array.from({ length: 31 }, (_, i) => {
    const day = i + 1;
    const cells = Array(37).fill("");
    cells[0] = String(day);
    for (const [c, v] of Object.entries(fill[day] ?? {})) cells[Number(c)] = v;
    return { day, date: day <= 30 ? 46000 + day : null, workday: 1 as const, week: 1, cells, manualCols: manual[day] ?? [] };
  }),
});
// คอลัมน์ 12 = M · 13 = N
const res: any = {
  yearBE: 2570, month: 1, signerName: "", signerTitle: "",
  sections: [
    sec(1, { 5: { 12: "มานี" }, 6: { 12: "ปิติ" }, 7: { 12: "ชูใจ" }, 8: { 12: "วีระ" } }, { 5: [12], 6: [12], 7: [], 8: [12] }),
    sec(2, { 5: { 13: "มานี" }, 6: { 12: "→ ไปช่วยจุดอื่น" } }, { 5: [13] }),
    sec(3, { 5: { 12: "นางสาว มานี" } }, { 5: [12] }),
  ],
};
const booked = [
  { day: 5, first: "มานี", slots: [0, 1, 2] }, // จอง 3 ช่วง ลง 3 ช่วง → น้ำเงิน
  { day: 6, first: "ปิติ", slots: [0] }, // 1 ช่วง → ชมพู
  { day: 7, first: "ชูใจ", slots: [0] }, // ไม่ได้เติมเอง (ชื่อจากสูตร) → ไม่ระบาย
  { day: 8, first: "วีระ", slots: [1] }, // เติมช่วงเช้า แต่จองช่วงสาย → ไม่ระบาย
];
const c = bookedColors(res, booked);
eq(c["1:M:5"], B, "3 ช่วง ช่วงที่ 1 = น้ำเงิน");
eq(c["2:N:5"], B, "3 ช่วง ช่วงที่ 2 = น้ำเงิน");
eq(c["3:M:5"], B, "3 ช่วง ช่วงที่ 3 (มีคำนำหน้า) = น้ำเงิน");
eq(c["1:M:6"], P, "1 ช่วง = ชมพูเข้ม");
eq(c["1:M:7"], undefined, "ชื่อจากสูตร ไม่ระบาย");
eq(c["1:M:8"], undefined, "ไม่ได้จองช่วงนั้น ไม่ระบาย");
eq(c["2:M:6"], undefined, "→ ไปช่วยจุดอื่น ไม่ระบาย");
// 2 ช่วง
const c2 = bookedColors({ ...res, sections: [res.sections[0], res.sections[1], sec(3, {}, {})] }, booked);
eq(c2["1:M:5"], B, "จอง 3 ช่วง ลงตาราง 2 ช่วง = น้ำเงิน");
// จองหลายช่วง แต่ลงตารางช่วงเดียว → ยังน้ำเงิน
const c3 = bookedColors({ ...res, sections: [sec(1, {}, {}), sec(2, { 9: { 13: "สมศรี" } }, { 9: [13] }), sec(3, {}, {})] }, [{ day: 9, first: "สมศรี", slots: [0, 1, 2] }]);
eq(c3["2:N:9"], B, "จอง 3 ช่วง ลงตารางช่วงเดียว (ช่อง 13) = น้ำเงิน");
const c4 = bookedColors({ ...res, sections: [sec(1, {}, {}), sec(2, { 9: { 13: "สมศรี" } }, { 9: [13] }), sec(3, {}, {})] }, [{ day: 9, first: "สมศรี", slots: [0, 1] }]);
eq(c4["2:N:9"], B, "จอง 2 ช่วง = น้ำเงิน");
// render: สีที่ผู้จัดตั้งเองชนะ · สีตามชื่อพนักงานแพ้
const html = renderMonthHtml(res, { editable: true, bookedColors: c, personColors: { "มานี": "#00AA00" }, styles: { "1:M:6": { fg: "#123456" } } });
eq(/data-k="1:M:5"[^>]*color:#1F4E9E/.test(html[0]), true, "render น้ำเงิน ชนะสีตามชื่อ");
eq(/data-k="1:M:6"[^>]*color:#123456/.test(html[0]), true, "สีที่ตั้งรายช่องชนะ");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
