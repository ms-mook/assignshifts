// tsx scripts/test-thai-date.ts
import { thaiDateLabel as t } from "../src/lib/thai-date";
let f = 0;
const eq = (a: string, b: string) => { if (a !== b) { f++; console.log("✗", a, "≠", b); } };
eq(t("2027-01-02"), "เสาร์ 2 ม.ค. 2570");
eq(t("2027-01-03"), "อาทิตย์ 3 ม.ค. 2570");
eq(t("2027-02-01"), "จันทร์ 1 ก.พ. 2570");
eq(t("2026-12-05"), "เสาร์ 5 ธ.ค. 2569");
eq(t(""), ""); eq(t("2027-02-30"), ""); eq(t("abc"), "");
console.log(f ? `ไม่ผ่าน ${f}` : "ผ่านทั้งหมด"); process.exit(f ? 1 : 0);
