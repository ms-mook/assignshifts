// เชื่อม Google Sheets API ด้วย Service Account (ฝั่ง server เท่านั้น)
// รองรับ 2 แบบ:
//   1) ไม่ใช้ key (แนะนำ): Vercel OIDC + Workload Identity Federation
//      ต้องตั้ง GCP_PROJECT_NUMBER, GCP_WORKLOAD_IDENTITY_POOL_ID, GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID,
//      GOOGLE_SERVICE_ACCOUNT_EMAIL
//   2) key JSON: GOOGLE_SERVICE_ACCOUNT_EMAIL + GOOGLE_PRIVATE_KEY
import "server-only";
import { headers } from "next/headers";
import { ExternalAccountClient, JWT } from "google-auth-library";

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];

interface TokenClient {
  getAccessToken(): Promise<{ token?: string | null }>;
}

let client: TokenClient | null = null;

/** Vercel ส่ง OIDC token มากับ request ทุกครั้งใน header x-vercel-oidc-token (ตอนรันในเครื่องใช้ env VERCEL_OIDC_TOKEN) */
function vercelOidcToken(): string {
  let token: string | null | undefined;
  try {
    token = headers().get("x-vercel-oidc-token");
  } catch {
    token = undefined;
  }
  token = token || process.env.VERCEL_OIDC_TOKEN;
  if (!token) throw new Error("ไม่พบ Vercel OIDC token — ตรวจว่าเปิด OIDC Federation ในโปรเจกต์ Vercel แล้ว");
  return token;
}

function getClient(): TokenClient {
  if (client) return client;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  if (!email) throw new Error("ยังไม่ได้ตั้งค่า GOOGLE_SERVICE_ACCOUNT_EMAIL");
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (key) {
    client = new JWT({ email, key, scopes: SCOPES });
    return client;
  }
  const projectNumber = process.env.GCP_PROJECT_NUMBER;
  const poolId = process.env.GCP_WORKLOAD_IDENTITY_POOL_ID;
  const providerId = process.env.GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID;
  if (!projectNumber || !poolId || !providerId) {
    throw new Error(
      "ยังไม่ได้ตั้งค่าการเชื่อม Google: ใส่ GCP_PROJECT_NUMBER, GCP_WORKLOAD_IDENTITY_POOL_ID, GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID (หรือ GOOGLE_PRIVATE_KEY)",
    );
  }
  const ext = ExternalAccountClient.fromJSON({
    type: "external_account",
    audience: `//iam.googleapis.com/projects/${projectNumber}/locations/global/workloadIdentityPools/${poolId}/providers/${providerId}`,
    subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
    token_url: "https://sts.googleapis.com/v1/token",
    service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${email}:generateAccessToken`,
    subject_token_supplier: { getSubjectToken: async () => vercelOidcToken() },
  } as unknown as Parameters<typeof ExternalAccountClient.fromJSON>[0]);
  if (!ext) throw new Error("สร้างการเชื่อม Workload Identity ไม่สำเร็จ");
  ext.scopes = SCOPES;
  // เก็บไว้ใช้ซ้ำ: access token ของ Google มีอายุ ~1 ชม. ไลบรารีจะขอใหม่เองเมื่อหมดอายุ
  // (ไม่ต้องแลก token ใหม่ทุกครั้งที่เรียก Sheets — ลดเวลาบันทึก/โหลดลงมาก) ถ้าโดนปฏิเสธ 401 จะสร้างใหม่อัตโนมัติ
  client = ext;
  return ext;
}

const BASE = "https://sheets.googleapis.com/v4/spreadsheets";

async function call<T>(url: string, init?: { method?: string; body?: unknown }, retried = false): Promise<T> {
  let token: string | null | undefined;
  try {
    token = (await getClient().getAccessToken()).token;
  } catch (e) {
    if (retried) throw e;
    client = null; // token เก่าใช้ไม่ได้ → สร้างการเชื่อมใหม่แล้วลองอีกครั้ง
    return call<T>(url, init, true);
  }
  const res = await fetch(url, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (res.status === 401 && !retried) {
    client = null;
    return call<T>(url, init, true);
  }
  if (res.status === 429 || res.status === 503) {
    // เกินโควตาอ่าน/เขียน (60 ครั้งต่อนาทีต่อบัญชี) หรือ Google ไม่ว่างชั่วคราว → รอแล้วลองใหม่ (สูงสุด 4 ครั้ง ~25 วินาที)
    const tries = (init as { tries?: number } | undefined)?.tries ?? 0;
    if (tries < 4) {
      await new Promise((r) => setTimeout(r, [2000, 4000, 7000, 12000][tries] + Math.random() * 800));
      return call<T>(url, { ...init, tries: tries + 1 } as typeof init, retried);
    }
    throw new Error("Google Sheets ใช้งานถี่เกินโควตา (60 ครั้ง/นาที) — รอประมาณ 1 นาทีแล้วลองใหม่ (ช่องที่ยังไม่บันทึกจะยังอยู่ กดบันทึกซ้ำได้)");
  }
  if (!res.ok) throw new Error(`Google Sheets API ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

export type Values = unknown[][];

/** อ่านหลายช่วงพร้อมกัน — ค่าดิบ (ตัวเลข/วันที่เป็น serial) */
export async function batchGet(
  spreadsheetId: string,
  ranges: string[],
  render: "UNFORMATTED_VALUE" | "FORMATTED_VALUE" | "FORMULA" = "UNFORMATTED_VALUE",
): Promise<Values[]> {
  const q = new URLSearchParams({ valueRenderOption: render, dateTimeRenderOption: "SERIAL_NUMBER" });
  for (const r of ranges) q.append("ranges", r);
  const data = await call<{ valueRanges: { values?: Values }[] }>(`${BASE}/${spreadsheetId}/values:batchGet?${q}`);
  return data.valueRanges.map((v) => v.values ?? []);
}

/** เขียนหลายช่วง (USER_ENTERED = เหมือนพิมพ์ในชีต: วันที่ ISO และสูตร "=..." ใช้ได้) */
export async function batchUpdate(spreadsheetId: string, data: { range: string; values: Values }[]): Promise<void> {
  if (data.length === 0) return;
  await call(`${BASE}/${spreadsheetId}/values:batchUpdate`, {
    method: "POST",
    body: { valueInputOption: "USER_ENTERED", data },
  });
}

// รายชื่อแท็บแทบไม่เปลี่ยน — จำไว้ 20 วินาที (ลดการเรียก API ซ้ำระหว่างตรวจ+บันทึก+โหลดหน้าใหม่)
const titleCache = new Map<string, { at: number; titles: string[] }>();

export async function sheetTitles(spreadsheetId: string): Promise<string[]> {
  const c = titleCache.get(spreadsheetId);
  const ttl = Number(process.env.SHEET_TITLES_TTL_MS ?? 20_000); // ชุดทดสอบตั้งเป็น 0
  if (c && Date.now() - c.at < ttl) return c.titles;
  const d = await call<{ sheets: { properties: { title: string } }[] }>(
    `${BASE}/${spreadsheetId}?fields=sheets.properties.title`,
  );
  const titles = d.sheets.map((s) => s.properties.title);
  titleCache.set(spreadsheetId, { at: Date.now(), titles });
  return titles;
}

export async function addSheet(spreadsheetId: string, title: string, hidden = true): Promise<void> {
  titleCache.delete(spreadsheetId);
  await call(`${BASE}/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    body: { requests: [{ addSheet: { properties: { title, hidden } } }] },
  });
  titleCache.delete(spreadsheetId);
}
