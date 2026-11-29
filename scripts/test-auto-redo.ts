// tsx scripts/test-auto-redo.ts — จัดใหม่ / เฉลี่ยใหม่ทั้งเดือน (SMC · Key · OT ใช้ร่วมกัน)
/* eslint-disable @typescript-eslint/no-explicit-any */
import { planRedo, releasable } from "../src/lib/auto-redo";
import { planAuto } from "../src/lib/smc/auto";
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => (c ? pass++ : (fail++, console.log("✗", m)));
const COLS = ["G", "H", "I"];
const days = 10;
type Row = { day: number; date: number | null; V: number; cells: Record<string, string> };
const mk = (): Row[] => Array.from({ length: days }, (_, i) => ({ day: i + 1, date: 46000 + i, V: i === 5 ? 0 : 1, cells: { B: "MT", G: "", H: "", I: "" } }));
// ผู้จองรอบแรก: A, B, C ทุกวันทำการ
const booked1: Record<number, { name: string }[]> = {};
for (let d = 1; d <= days; d++) booked1[d] = [{ name: "เอ" }, { name: "บี" }, { name: "ซี" }];
const base0 = mk();
const first = planAuto({ rows: base0, booked: booked1, onLeave: () => false, freeNames: ["MT"] });
ok(first.assigns.length === 27, "รอบแรกเติมครบ 9 วัน × 3");
// ตารางหลังยืนยันรอบแรก + ผู้จัดใส่เองวันที่ 2 ช่อง I = "สมใจ" (ไม่ได้จอง) · วันที่ 3 ช่อง G มีคนแทน
const manual: Record<string, string> = {};
for (const a of first.assigns) manual[`${a.col}:${a.day}`] = a.name;
manual["I:2"] = "สมใจ";
manual["G:3"] = "ดี (แทน เอ)";
const formulaHas: Record<string, string> = { "H:4": "สูตรชื่อ" }; // ช่องที่สูตรมีค่า ถ้าเอาค่าที่แก้ออก
const compute = (man: Record<string, string>): Row[] =>
  mk().map((r) => {
    const c = { ...r.cells };
    for (const col of COLS) {
      const k = `${col}:${r.day}`;
      c[col] = k in man ? man[k] : formulaHas[k] ?? "";
    }
    return { ...r, cells: c };
  });
const cur = compute(manual);
// รอบสอง: ดี กับ อี จองเพิ่มทุกวัน · ซี ยกเลิกวันที่ 7 · บี ลาวันที่ 8
const booked2: Record<number, { name: string }[]> = {};
for (let d = 1; d <= days; d++) booked2[d] = [{ name: "เอ" }, { name: "บี" }, ...(d === 7 ? [] : [{ name: "ซี" }]), { name: "ดี" }, { name: "อี" }];
const onLeave = (n: string, d: number) => n === "บี" && d === 46007;
const omit = (rel: Set<string>) => Object.fromEntries(Object.entries(manual).filter(([k]) => !rel.has(k)));
const plan = planRedo({ rows: cur, cur, booked: booked2, onLeave, freeNames: ["MT"], manualKeys: new Set(Object.keys(manual)), base: (rel) => compute(omit(rel)) });
const after = new Map<string, string>();
for (const r of cur) for (const c of COLS) after.set(`${c}:${r.day}`, r.cells[c]);
for (const ch of plan.changes) after.set(`${ch.col}:${ch.day}`, ch.to ?? "");
const val = (k: string) => after.get(k) ?? "";
ok(val("I:2") === "สมใจ", "ชื่อที่ผู้จัดใส่เอง (ไม่ได้จอง) คงไว้");
ok(val("G:3") === "ดี (แทน เอ)", "(แทน …) คงไว้");
ok(val("H:4") !== "สูตรชื่อ", "ไม่ปล่อยช่องที่สูตรมีค่า");
ok(!plan.changes.some((c) => c.col === "H" && c.day === 4), "ช่องที่สูตรมีค่า ไม่ถูกเปลี่ยน");
ok(["G", "H", "I"].some((c) => val(`${c}:7`) === "ซี"), "ซี ยกเลิกวันที่ 7 → ชื่อเดิมคงไว้ (ไม่ใช่ผู้จองแล้ว)");
ok(!["G", "H", "I"].some((c) => val(`${c}:8`) === "บี"), "บี ลาวันที่ 8 → ไม่อยู่ในตาราง");
ok(!plan.changes.some((c) => c.day === 6), "วันหยุดไม่แตะ");
// ไม่มีชื่อซ้ำในวันเดียวกัน
let dup = 0;
for (let d = 1; d <= days; d++) {
  const n = COLS.map((c) => val(`${c}:${d}`).split(" (แทน")[0]).filter((x) => x !== "");
  if (new Set(n).size !== n.length) dup++;
}
ok(dup === 0, "ไม่มีชื่อซ้ำในวันเดียวกัน");
// ยอดเฉลี่ย: ดี/อี ได้เวรด้วย และห่างกันไม่เกิน 2
const cnt = new Map<string, number>();
for (const [k, v] of after) if (COLS.includes(k.split(":")[0]) && v && !v.includes("(แทน") && v !== "สมใจ" && v !== "สูตรชื่อ") cnt.set(v, (cnt.get(v) ?? 0) + 1);
const nums = ["เอ", "บี", "ซี", "ดี", "อี"].map((n) => cnt.get(n) ?? 0);
ok((cnt.get("ดี") ?? 0) > 0 && (cnt.get("อี") ?? 0) > 0, "คนจองเพิ่มได้เวร: " + JSON.stringify([...cnt]));
ok(Math.max(...nums) - Math.min(...nums) <= 2, "ยอดใกล้เคียงกัน: " + nums.join(","));
const curA = cur.reduce((n, r) => n + COLS.filter((c) => r.cells[c] === "เอ").length, 0);
ok(plan.people.find((x) => x.name === "เอ")!.before === curA && curA > 0, "ยอดเดิมนับจากตารางตอนนี้");
ok(plan.changes.every((c) => c.to === null || c.to.trim() !== c.from.trim()), "ไม่รายงานช่องที่ได้คนเดิม");
ok(plan.kept >= 2, "นับช่องที่คงไว้");
// ไม่มีอะไรเปลี่ยน → รันซ้ำแล้วต้องได้ 0 การเปลี่ยน (ถ้าเอาผลจัดรอบนี้เป็นตาราง)
const manual2: Record<string, string> = { ...manual };
for (const ch of plan.changes) if (ch.to === null) delete manual2[`${ch.col}:${ch.day}`]; else manual2[`${ch.col}:${ch.day}`] = ch.to;
const cur2 = compute(manual2);
const again = planRedo({ rows: cur2, cur: cur2, booked: booked2, onLeave, freeNames: ["MT"], manualKeys: new Set(Object.keys(manual2)), base: (rel) => compute(Object.fromEntries(Object.entries(manual2).filter(([k]) => !rel.has(k)))) });
ok(again.changes.length <= 4, "จัดซ้ำทันที เปลี่ยนน้อย/ไม่เปลี่ยน: " + again.changes.length);
// releasable: ผู้จองที่ "ไม่อยู่ในรายชื่อตาราง" (unlisted) ไม่นับ
const rel = releasable(cur, COLS, { 1: [{ name: "เอ", unlisted: true }] }, new Set(Object.keys(manual)), (v) => v || null);
ok(rel.size === 0, "unlisted ไม่ปล่อย");
// OT แบบ ordered + personOf
const otRows: Row[] = [{ day: 1, date: 46000, V: 1, cells: { B: "เอ", D: "", J: "" } }];
const ot = planRedo({ rows: otRows, cur: otRows, booked: { 1: [{ name: "เอ" }, { name: "บี" }] }, onLeave: () => false, freeNames: [], cols: ["B", "D", "J"], ordered: true, manualKeys: new Set(["B:1"]), base: () => [{ day: 1, date: 46000, V: 1, cells: { B: "", D: "", J: "" } }] });
ok(ot.changes.length === 1 && ot.changes[0].col === "D" && ot.changes[0].to === "บี", "OT เติมตามลำดับ เพิ่มคนที่ 2 ใน D: " + JSON.stringify(ot.changes));
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
