// หน้าตาราง OT (จุดรับ-นำส่งสิ่งส่งตรวจ)
import { shiftYm, monthTabName } from "@/lib/config";
import { computeOtMonth } from "@/lib/ot/engine";
import { otDupCols, otPerson } from "@/lib/ot/conflicts";
import { OT_EDIT_COLS } from "@/lib/ot/engine";
import { summarizeShifts } from "@/lib/shift-summary";
import { loadOt, loadOtMonthState } from "@/lib/ot/repo";
import { OT_COL_W, OT_CSS, renderOtHtml } from "@/lib/ot/render";
import { SHEET_CSS } from "@/lib/shift3/render";
import type { TableDef } from "@/lib/tables";
import { OT_COL_LABEL } from "@/lib/col-info";
import { syncAllLeaves } from "@/lib/leave-sync";
import { loadOtBookingGuide } from "@/lib/ot/booking";
import { keyBookedColors } from "@/lib/key/booked-color";
import ScheduleView from "@/components/ScheduleView";

const todaySerial = () => {
  const d = new Date(Date.now() + 7 * 3600 * 1000); // เวลาไทย
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86400000) + 25569;
};

export default async function OtSchedule({ tdef, ym, yearBE, month }: { tdef: TableDef; ym: string; yearBE: number; month: number }) {
  await syncAllLeaves(ym); // การลาที่ Approve ในระบบลา เฉพาะเดือนนี้ → ทั้ง 4 ชีต (ดึงซ้ำไม่เกินนาทีละครั้ง)
  const data = await loadOt();
  const st = await loadOtMonthState(data, yearBE, month);
  const res = computeOtMonth(data.settings, data.leaves, st.manual, yearBE, month);
  const dupDays = res.rows.filter((r) => r.date !== null && otDupCols(r.cells).size > 0).map((r) => r.day);
  const names = Array.from(new Set([...data.settings.staff.map((s) => s.name), ...data.settings.dropdown].filter((n) => n.trim() !== "")));
  // สรุปเวร: นับทุกช่อง B..N (ไม่รวมหมายเหตุ O)
  const summary = summarizeShifts(
    res.rows.filter((r) => r.date !== null).flatMap((r) => OT_EDIT_COLS.filter((c) => c !== "O").map((c) => r.cells[c] ?? "")),
    otPerson,
    [
      { title: "พนักงาน", names: data.settings.staff.flatMap((s) => [s.name, s.rep]) },
      { title: "รายชื่อใน dropdown", names: data.settings.dropdown },
    ],
  );
  // ไกด์ชื่อจากระบบจองเวร (จุดอื่นๆ บัตรคิว/นำ-ส่ง · ช่วงเช้า) — ช่อง (06.00-08.30) B, D, J
  const guide = await loadOtBookingGuide(yearBE, month, [...names, ...data.settings.staff.map((s) => s.rep)]);
  // ชื่อที่ผู้จัดเลือกจากผู้จอง → ตัวหนังสือชมพูเข้ม
  const html = `<style>${OT_CSS}</style>` + renderOtHtml(res, { editable: true, styles: st.styles, personColors: st.personColors, today: todaySerial(), bookedColors: keyBookedColors(res, guide, "o") });
  const beforeStart = res.rows.every((r) => r.P === 0 || r.Q === null);
  return (
    <ScheduleView
      table={tdef.id}
      tableTitle={tdef.title}
      ym={ym}
      prevYm={shiftYm(yearBE, month, -1)}
      nextYm={shiftYm(yearBE, month, 1)}
      label={res.subtitle}
      tabName={monthTabName(yearBE, month)}
      manualSource={st.hasTab ? "month-tab" : "web-tab"}
      sectionHtml={html}
      names={names}
      personColors={st.personColors}
      manual={Object.fromEntries(Object.entries(st.manual).map(([k, v]) => [`o:${k}`, v]))}
      cellStyles={st.styles}
      dupDays={dupDays}
      summary={summary}
      warning={beforeStart ? "เดือนนี้อยู่ก่อนวันเริ่มตาราง (ตั้งค่า B4) จึงยังไม่มีการจัดคน" : ""}
      guide={guide}
      autoAssign={{
        keyPrefix: "o",
        cols: ["B", "D", "J"],
        heads: ["OPD · จุดบัตรคิว", "OPD · จุดตรวจสอบเอกสาร/เก็บ 3", "กว. · จุดเก็บ รับ-นำส่ง"],
        spotHead: "บัตรคิว / ตรวจเอกสาร / กว.",
        tip: "เติมช่อง (06.00-08.30) 3 จุด จากผู้จองเวร — ดูตัวอย่างก่อนยืนยัน",
        intro:
          "เติมช่อง (06.00-08.30) ของ OPD จุดบัตรคิว → OPD จุดตรวจสอบเอกสาร/เก็บ 3 → กว. จุดเก็บ รับ-นำส่ง จากผู้จองเวรตามลำดับนี้ (ผู้จองน้อยกว่า 3 คน ช่องท้าย ๆ จะเว้นว่าง) เฉพาะช่องที่ยังว่าง · คนเดิมอยู่จุดเดิมในวันอื่นได้ · ชื่อไม่ซ้ำกับช่องอื่นในวันเดียวกัน · ไม่นับคนที่ลา · ยืนยันแล้วยังแก้ไขชื่อได้ตามปกติ",
      }}
      colLabels={OT_COL_LABEL}
      api="/api/ot"
      dupNote="ตรวจว่าตั้งใจให้ควบ 2 จุด (เช่น 06.00-08.30 คู่กับช่วงทั้งวัน) — บันทึกได้ ระบบแค่เตือน"
      officerCols={[]}
      hint="ช่องที่แก้เอง/พิมพ์ทับเก็บในแท็บ WEB-ช่องเลือกเอง (ไม่แตะสูตรในแท็บเดือน) · ถ้าจะเปลี่ยนคนในช่องที่เป็นสูตร ให้ใช้หน้า ลา-แลกเวร (OT)"
      pdf={{ colA: OT_COL_W[0], colW: 185, keepCols: [14], sheetCss: SHEET_CSS + OT_CSS }}
    />
  );
}
