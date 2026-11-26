// tsx scripts/test-key-booked-color.ts — ตาราง Key: ชื่อที่เลือกจากระบบจองเวร = ชมพูเข้ม
/* eslint-disable @typescript-eslint/no-explicit-any */
import { keyBookedColors, KEY_BOOKED_FG as P } from "../src/lib/key/booked-color";
let pass = 0, fail = 0;
const eq = (a: unknown, b: unknown, m: string) => (JSON.stringify(a) === JSON.stringify(b) ? pass++ : (fail++, console.log("✗", m, a, b)));
const row = (day: number, cells: Record<string, string>, manualCols: string[], date: number | null = 46000 + day) => ({ day, date, Q: 1, R: null, cells, manualCols });
const m: any = { rows: [
  row(1, { B: "มานี", C: "ปิติ", K: "ชูใจ" }, ["B", "K"]),
  row(2, { B: "มานี" }, []), // ชื่อจากสูตร
  row(3, { B: "วีระ" }, ["B"]), // ไม่ได้จองวันนั้น
  row(4, { G: "มานี" }, ["G"]), // คอลัมน์ไม่มีไกด์
  row(32, { B: "มานี" }, ["B"], null),
] };
const guide: any = { cols: ["B", "C", "D", "E", "F", "J", "K", "L", "M"], title: "", byDay: { 1: [{ name: "มานี", booked: "" }, { name: "ชูใจ", booked: "" }, { name: "ปิติ", booked: "" }], 2: [{ name: "มานี", booked: "" }], 4: [{ name: "มานี", booked: "" }], 32: [{ name: "มานี", booked: "" }] } };
const c = keyBookedColors(m, guide);
eq(c["k:B:1"], P, "เลือกเอง + จอง = ชมพู");
eq(c["k:K:1"], P, "กว. Key2 = ชมพู");
eq(c["k:C:1"], undefined, "ชื่อจากสูตร (C) ไม่ระบาย");
eq(c["k:B:2"], undefined, "ไม่ได้เลือกเอง ไม่ระบาย");
eq(c["k:B:3"], undefined, "ไม่ได้จอง ไม่ระบาย");
eq(c["k:G:4"], undefined, "คอลัมน์ไม่มีไกด์ ไม่ระบาย");
eq(Object.keys(keyBookedColors(m, { ...guide, error: "x" })).length, 0, "อ่านระบบจองไม่ได้ = ไม่ระบาย");
// OT (prefix o) ช่อง B, D, J
const ot: any = { rows: [row(5, { B: "มานี", D: "ปิติ", F: "มานี" }, ["B", "D", "F"])] };
const og: any = { cols: ["B", "D", "J"], title: "", byDay: { 5: [{ name: "มานี", booked: "" }] } };
const co = keyBookedColors(ot, og, "o");
eq(co["o:B:5"], P, "OT B จอง = ชมพู");
eq(co["o:D:5"], undefined, "OT D ไม่ได้จอง");
eq(co["o:F:5"], undefined, "OT F ไม่มีไกด์");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
