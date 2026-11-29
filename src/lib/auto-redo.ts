// จัดใหม่ / เฉลี่ยใหม่ทั้งเดือน (ใช้ร่วม SMC · Key · OT) — ฟังก์ชันล้วน ไม่เขียนชีต
// กติกา (ผู้ใช้ยืนยัน 29 พ.ย. 69)
//  - ทุกวันทำการทั้งเดือน เฉพาะคอลัมน์ที่จัดอัตโนมัติได้
//  - ช่องที่ "แก้บนเว็บ/พิมพ์ในแท็บเดือน" และเป็นชื่อคนที่จองวันนั้นไว้ → ปล่อยออกแล้วจัดใหม่ (คืนเป็นค่าตามสูตร ต้องว่าง)
//  - ชื่ออื่น (ผู้จัดใส่เอง / ยกเลิกจองแล้ว) · MT/Part-time/ลา/⚠/(แทน)/→ · ชื่อจากสูตร → คงไว้
//  - ช่องว่าง → จัดคนใส่ · กติกาเฉลี่ยเดียวกับ planAuto
import { planAuto, type AutoInput, type AutoPlan, type AutoRow } from "./smc/auto";

export interface AutoChange { day: number; col: string; from: string; to: string | null }
export type RedoPlan = AutoPlan & { mode: "redo"; changes: AutoChange[]; kept: number };

const lc = (s: string) => s.trim().toLowerCase();
const curOf0 = (rows: AutoRow[], k: string) => {
  const [c, d] = k.split(":");
  return rows.find((r) => r.day === Number(d))?.cells[c] ?? "";
};

/** ช่องที่ปล่อยออกได้: "COL:day" */
export function releasable(cur: AutoRow[], cols: string[], booked: AutoInput["booked"], manualKeys: Set<string>, personOf: (v: string) => string | null): Set<string> {
  const out = new Set<string>();
  for (const r of cur) {
    if (r.date === null || r.V !== 1) continue;
    const who = new Set((booked[r.day] ?? []).filter((b) => !b.unlisted).map((b) => lc(b.name)));
    for (const c of cols) {
      const k = `${c}:${r.day}`;
      if (!manualKeys.has(k)) continue;
      const v = r.cells[c] ?? "";
      const p = personOf(v);
      if (!p || p.trim() !== v.trim()) continue; // มี (แทน …) / ข้อความอื่น → คงไว้
      if (who.has(lc(p))) out.add(k);
    }
  }
  return out;
}

/** base(release) = แถวของเดือนเมื่อเอาค่าที่แก้เองของช่องที่ปล่อยออก (คืนเป็นค่าตามสูตร) */
export function planRedo(inp: AutoInput & { cur: AutoRow[]; manualKeys: Set<string>; base: (release: Set<string>) => AutoRow[] }): RedoPlan {
  const cols = inp.cols ?? ["G", "H", "I"];
  const personOf = inp.personOf ?? ((v: string) => (v.trim() === "" ? null : v.split(" (แทน")[0].trim()));
  let release = releasable(inp.cur, cols, inp.booked, inp.manualKeys, personOf);
  // ปล่อยออกเฉพาะช่องที่ค่าตามสูตรว่าง (ไม่ให้ชื่อจากสูตรโผล่แทนโดยไม่ตั้งใจ)
  let rows = inp.base(release);
  const nonEmpty = [...release].filter((k) => {
    const [c, d] = k.split(":");
    return (rows.find((r) => r.day === Number(d))?.cells[c] ?? "").trim() !== "";
  });
  if (nonEmpty.length > 0) {
    release = new Set([...release].filter((k) => !nonEmpty.includes(k)));
    rows = inp.base(release);
  }
  const prefer: Record<string, string> = {};
  for (const k of release) prefer[k] = personOf(curOf0(inp.cur, k)) ?? "";
  const plan = planAuto({ ...inp, rows, prefer });
  // ยอดเดิม = ตามตารางตอนนี้ (ก่อนปล่อยออก)
  const free = new Set(inp.freeNames.map(lc));
  const cur = new Map<string, number>();
  for (const r of inp.cur) {
    if (r.date === null) continue;
    for (const c of cols) {
      const p = personOf(r.cells[c] ?? "");
      if (p && !free.has(lc(p))) cur.set(lc(p), (cur.get(lc(p)) ?? 0) + 1);
    }
  }
  const people = plan.people.map((x) => ({ ...x, before: cur.get(lc(x.name)) ?? 0 }));
  for (const [k, n] of cur) if (!people.some((x) => lc(x.name) === k)) people.push({ name: k, before: n, after: 0, spots: {} });
  // การเปลี่ยนแปลงเทียบกับตอนนี้
  const at = new Map(plan.assigns.map((a) => [`${a.col}:${a.day}`, a.name]));
  const curOf = (k: string) => {
    const [c, d] = k.split(":");
    return inp.cur.find((r) => r.day === Number(d))?.cells[c] ?? "";
  };
  const changes: AutoChange[] = [];
  for (const k of release) {
    const to = at.get(k) ?? null;
    const from = curOf(k);
    if (to !== null && lc(to) === lc(from)) continue; // ได้คนเดิมช่องเดิม
    const [c, d] = k.split(":");
    changes.push({ day: Number(d), col: c, from, to });
  }
  for (const a of plan.assigns) if (!release.has(`${a.col}:${a.day}`)) changes.push({ day: a.day, col: a.col, from: curOf(`${a.col}:${a.day}`), to: a.name });
  changes.sort((a, b) => a.day - b.day || cols.indexOf(a.col) - cols.indexOf(b.col));
  return { ...plan, people, mode: "redo", changes, kept: [...inp.manualKeys].filter((k) => cols.includes(k.split(":")[0]) && !release.has(k)).length };
}
