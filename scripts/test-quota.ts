// ทดสอบ: (1) Google ตอบ 429 → รอแล้วลองใหม่ (2) โหลดหน้าซ้ำภายใน 1 นาที ไม่อ่านตั้งค่า 4 ชีตเพื่อดึงการลาซ้ำ
// รัน: tsx scripts/test-quota.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
declare const require: any;
declare const process: any;
declare const __dirname: string;
const path = require("path");
const Module = require("module");
const orig = Module._resolveFilename;
Module._resolveFilename = function (req: string, ...rest: any[]) {
  if (req === "server-only" || req === "next/headers" || req === "google-auth-library") return path.join(__dirname, "stubs", req.replace("/", "_") + ".js");
  return orig.call(this, req, ...rest);
};
process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = "test@example.iam";
process.env.GOOGLE_PRIVATE_KEY = "test";
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => (c ? pass++ : (fail++, console.log("✗", m)));
let mode: "429once" | "429always" | "count" = "429once";
let hits = 0;
const json = (st: number, o: unknown) => ({ ok: st < 400, status: st, json: async () => o, text: async () => JSON.stringify(o) });
(globalThis as any).fetch = async () => {
  hits++;
  if (mode === "429once") return hits === 1 ? json(429, { error: { code: 429 } }) : json(200, { valueRanges: [{ values: [["x"]] }] });
  if (mode === "429always") return json(429, { error: { code: 429 } });
  return json(200, { valueRanges: [] });
};
(async () => {
  const g = require("../src/lib/google");
  const t0 = Date.now();
  const [v] = await g.batchGet("S", ["A1"]);
  ok(v[0][0] === "x" && hits === 2, "429 ครั้งเดียว → ลองใหม่สำเร็จ");
  ok(Date.now() - t0 >= 1900, "รอก่อนลองใหม่");
  mode = "429always"; hits = 0;
  let msg = "";
  try { await g.batchGet("S", ["A1"]); } catch (e) { msg = (e as Error).message; }
  ok(hits === 5 && msg.includes("โควตา"), "429 ต่อเนื่อง → ลอง 5 ครั้งแล้วแจ้งภาษาไทย: " + hits + " " + msg);

  // ดึงการลา: ครั้งที่ 2 ภายใน 1 นาที ต้องไม่อ่านชีตเลย
  const lt = require("../src/lib/leave-tab");
  const ls = require("../src/lib/leave-sync");
  const r = { added: 0, removed: 0, at: "10:00", ym: "2569-12", error: "", skippedNames: [] };
  (lt as any).__proto__; // noop
  // จำลองว่าเพิ่งดึงไปแล้วทุกชีต
  for (const t of ["shift3", "key", "smc", "ot"]) lt.__setSyncStateForTest?.(t, "2569-12", r);
  mode = "count"; hits = 0;
  if (lt.__setSyncStateForTest) {
    await ls.syncAllLeaves("2569-12");
    ok(hits === 0, "โหลดหน้าซ้ำภายใน 1 นาที ไม่อ่าน Google Sheets: " + hits);
  } else ok(false, "ไม่มี hook ทดสอบ");
  console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
