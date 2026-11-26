// tsx scripts/test-vacant.ts
import { isVacantCell } from "../src/lib/vacant";
let f = 0;
const t = (v: string, e: boolean) => { if (isVacantCell(v) !== e) { f++; console.log("✗", JSON.stringify(v)); } };
t("", true); t("  ", true); t("→ ไปช่วยจุดอื่น", true); t("⚠ สมชาย ลา", true);
t("สมชาย", false); t("มานี (แทน สมชาย)", false); t("จนท.", false);
console.log(f ? `ไม่ผ่าน ${f}` : "ผ่านทั้งหมด"); process.exit(f ? 1 : 0);
