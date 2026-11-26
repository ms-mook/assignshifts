// ตาราง Key: ชื่อที่ผู้จัดเลือกเอง (หรือเติมอัตโนมัติจากผู้จอง) และเป็นคนที่จองเวร "จุดลงทะเบียนรายการตรวจ" (เช้า) วันนั้นไว้ → ตัวหนังสือสีชมพูเข้ม
// เฉพาะช่องตำแหน่งที่มีไกด์จากระบบจองเวร (KEY_GUIDE_COLS) · สีที่ผู้จัดตั้งรายช่องยังชนะ
import type { BookingGuide } from "../guide-types";

export const KEY_BOOKED_FG = "#C2185B"; // ชมพูเข้ม (เดียวกับตาราง 3 ช่วงเวลา)

interface Row { day: number; date: number | null; cells: Record<string, string>; manualCols: string[] }

/** key = `${prefix}:${คอลัมน์}:${วัน}` → สีตัวอักษร · ใช้ได้กับตาราง Key (k) และ OT (o) */
export function keyBookedColors(m: { rows: Row[] }, guide: BookingGuide, prefix = "k"): Record<string, string> {
  const out: Record<string, string> = {};
  if (guide.error) return out;
  for (const r of m.rows) {
    if (r.date === null) continue;
    const who = new Set((guide.byDay[r.day] ?? []).map((g) => g.name.trim().toLowerCase()));
    if (who.size === 0) continue;
    for (const col of r.manualCols) {
      if (!guide.cols.includes(col)) continue;
      const v = (r.cells[col] ?? "").trim().toLowerCase();
      if (v !== "" && who.has(v)) out[`${prefix}:${col}:${r.day}`] = KEY_BOOKED_FG;
    }
  }
  return out;
}
