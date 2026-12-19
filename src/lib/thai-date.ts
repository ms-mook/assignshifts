// แสดงวันที่ ค.ศ. (yyyy-mm-dd จากช่อง <input type="date">) เป็นภาษาไทย เช่น "เสาร์ 2 ม.ค. 2570"
// ใช้ข้างช่องเลือกวันที่ — ช่องเลือกวันที่แสดงตามภาษาเบราว์เซอร์ (อาจเป็น เดือน/วัน/ปี) จึงพิมพ์สลับวัน-เดือนได้ง่าย
import { MONTH_SHORT } from "./config";

const DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

export function thaiDateLabel(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return "";
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return "";
  return `${DAYS[dt.getUTCDay()]} ${d} ${MONTH_SHORT[mo - 1]} ${y + 543}`;
}
