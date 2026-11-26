// สีตัวอักษรของชื่อที่ผู้จัดเวรเติมเอง และเป็นคนที่จองเวรไว้ในระบบจองเวร (จุดเจาะเลือด) ช่วงเวลานั้น
//  - วันเดียวกันมีชื่อนี้ (แบบจองไว้) ตั้งแต่ 2 ช่วงเวลาขึ้นไป → น้ำเงิน
//  - มีแค่ 1 ช่วงเวลา → ชมพูเข้ม
// ช่องที่ผู้จัดตั้งสีตัวอักษรเองยังชนะสีนี้ (ใส่ใน render)
import { cellPerson } from "./conflicts";
import { colLetter } from "./engine";
import type { MonthResult, SectionNo } from "./types";

export const BOOKED_MULTI_FG = "#1F4E9E"; // น้ำเงิน
export const BOOKED_SINGLE_FG = "#C2185B"; // ชมพูเข้ม

/** การจองแบบย่อ: วันที่ (1–31) · ชื่อ · ช่วงที่จอง (index 0 = เช้า 06:00-08:30, 1 = สาย, 2 = บ่าย) */
export interface BookedSlot { day: number; first: string; slots: number[] }

const TITLE = /^(นางสาว|นาง|นาย|น\.ส\.|ดร\.)\s*/;
const norm = (s: string) => s.replace(TITLE, "").replace(/\s+/g, "").toLowerCase();

/** key = `${ส่วน}:${คอลัมน์}:${วัน}` → สีตัวอักษร */
export function bookedColors(res: MonthResult, booked: BookedSlot[]): Record<string, string> {
  // วัน → ชื่อ → ช่วงที่จอง
  const book = new Map<number, Map<string, Set<number>>>();
  for (const b of booked) {
    const m = book.get(b.day) ?? new Map<string, Set<number>>();
    const k = norm(b.first);
    const s = m.get(k) ?? new Set<number>();
    b.slots.forEach((x) => s.add(x));
    m.set(k, s);
    book.set(b.day, m);
  }
  // ช่องที่เข้าเงื่อนไข: ผู้จัดเติมเอง + ชื่อตรงกับคนที่จองช่วงเวลานั้นในวันนั้น
  const hits: { key: string; day: number; who: string; sec: SectionNo }[] = [];
  for (const sec of res.sections) {
    const s = sec.section as SectionNo;
    for (const row of sec.rows) {
      if (row.date === null) continue;
      for (const c of row.manualCols) {
        const p = cellPerson(row.cells[c] ?? "");
        if (!p) continue;
        const who = norm(p);
        if (!book.get(row.day)?.get(who)?.has(s - 1)) continue;
        hits.push({ key: `${s}:${colLetter(c)}:${row.day}`, day: row.day, who, sec: s });
      }
    }
  }
  const secsOf = new Map<string, Set<SectionNo>>();
  for (const h of hits) {
    const k = `${h.day}|${h.who}`;
    secsOf.set(k, (secsOf.get(k) ?? new Set<SectionNo>()).add(h.sec));
  }
  const out: Record<string, string> = {};
  for (const h of hits) out[h.key] = secsOf.get(`${h.day}|${h.who}`)!.size >= 2 ? BOOKED_MULTI_FG : BOOKED_SINGLE_FG;
  return out;
}
