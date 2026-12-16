/**
 * Mock API client for PollSentry matching openapi.yaml.
 * Used during frontend development until swapped for the live FastAPI backend.
 */

export type Role = "voter" | "observer" | "admin";

export type ProblemCategory =
  | "vote_buying"
  | "violence_intimidation"
  | "missing_materials"
  | "late_start"
  | "fake_inec_notice"
  | "other";

export type Severity = "low" | "medium" | "high" | "critical";

export type ReportStatus =
  | "reported"
  | "confirmed"
  | "alerted"
  | "rejection_pending_review"
  | "rejected";

export type AlertLang = "pcm" | "ha" | "yo" | "ig" | "en";

export type NoticeCheckResult = "matched" | "unverified";

export type ErrorCode =
  | "ALL_GOOD_LIMIT"
  | "WITHDRAW_CODE_INVALID"
  | "ALREADY_WITHDRAWN"
  | "WITHDRAW_AFTER_CONFIRM"
  | "WITHDRAW_AFTER_ALERT"
  | "INVALID_CREDENTIALS"
  | "EMAIL_ALREADY_EXISTS"
  | "UNAUTHORIZED"
  | "ROLE_NOT_ALLOWED"
  | "SELF_CONFIRMATION_FORBIDDEN"
  | "REPORT_NOT_FOUND"
  | "DUPLICATE_CONFIRMATION"
  | "INVALID_STATUS_TRANSITION"
  | "NO_NOTICE_CONTENT"
  | "ALERT_BEFORE_CONFIRM"
  | "NOTICE_CHECK_REQUIRED"
  | "FAKE_NOTICE_UNVERIFIED"
  | "ALERT_ALREADY_EXISTS"
  | "SELF_ALL_CLEAR_FORBIDDEN"
  | "ALL_CLEAR_BEFORE_ALERT"
  | "ALL_CLEAR_ALREADY_EXISTS"
  | "POLLING_UNIT_NOT_FOUND"
  | "ALREADY_CHECKED_IN"
  | "NOT_CHECKED_IN"
  | "UNSUPPORTED_LANGUAGE"
  | "VALIDATION_ERROR";

export interface ErrorResponse {
  code: ErrorCode;
  message: string;
  details?: Record<string, unknown> | null;
}

export class ApiError extends Error {
  status: number;
  code: ErrorCode;
  details: Record<string, unknown> | null;

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    details: Record<string, unknown> | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface HealthResponse {
  ok: boolean;
}

export interface User {
  id: string;
  email: string;
  role: Role;
  polling_unit_code: string | null;
  created_at: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  role?: Role;
  polling_unit_code?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: "bearer";
  user: User;
}

export type QueueLevel = "short" | "medium" | "long";

/** "All good here" taps in the last hour. Counts only, never who tapped. */
export interface AllGoodSummary {
  total: number;
  short: number;
  medium: number;
  long: number;
  latest_at: string | null;
}

export interface AllGoodRequest {
  polling_unit_code: string;
  queue: QueueLevel;
}

export interface AllGoodResponse extends AllGoodRequest {
  polling_unit_name: string;
  created_at: string;
  all_good: AllGoodSummary;
}

export interface PollingUnit {
  id: string;
  name: string;
  code: string;
  lga: string;
  state: string;
  latitude: number;
  longitude: number;
  distance_km?: number | null;
  observer_present?: boolean;
  observer_checked_in_at?: string | null;
  all_good?: AllGoodSummary;
}

export interface ObserverCheckInRequest {
  polling_unit_code: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface ObserverCheckInRecord {
  id: string;
  polling_unit_code: string;
  polling_unit_name: string;
  latitude: number | null;
  longitude: number | null;
  checked_in_at: string;
  checked_out_at: string | null;
  is_active: boolean;
  audit_hash?: string | null;
}

export interface ObserverCheckInStatusResponse {
  active: ObserverCheckInRecord | null;
  history: ObserverCheckInRecord[];
}

export interface PollingUnitListResponse {
  items: PollingUnit[];
  total: number;
}

export interface MapPin {
  latitude: number;
  longitude: number;
  status: ReportStatus;
  severity: Severity;
}

export interface ReportMedia {
  id: string;
  file_type: "photo" | "video" | "voice";
  playback_url: string;
  sha256: string | null;
  created_at: string;
}

export interface ReportSummary {
  id: string;
  reporter_id: string | null;
  is_anonymous?: boolean;
  polling_unit_name: string;
  polling_unit_code: string;
  lga: string;
  state: string;
  latitude: number;
  longitude: number;
  what_happened: string;
  category: ProblemCategory;
  severity: Severity;
  status: ReportStatus;
  rejection_reason?: string | null;
  photo_sha256: string | null;
  photo_url: string | null;
  video_url: string | null;
  voice_url: string | null;
  is_demo?: boolean;
  has_all_clear?: boolean;
  confirmation_count: number;
  witness_count?: number;
  witnessed_by_me?: boolean;
  notice_check_status: "not_run" | NoticeCheckResult;
  created_at: string;
}

export interface CreateReportRequest {
  polling_unit_name: string;
  polling_unit_code: string;
  latitude: number;
  longitude: number;
  what_happened: string;
  category: ProblemCategory;
  severity: Severity;
  photo?: File | Blob | Uint8Array | null;
  video?: File | Blob | Uint8Array | null;
  voice?: File | Blob | Uint8Array | null;
  is_anonymous?: boolean;
}

export interface CreateReportResponse {
  report: ReportSummary;
  pin: MapPin;
  withdraw_code: string;
}

export interface WithdrawReportResponse {
  report_id: string;
  status: "withdrawn";
  audit_hash: string;
}

export interface ReportListResponse {
  items: ReportSummary[];
  total: number;
}

export interface Confirmation {
  id: string;
  report_id: string;
  confirmer_id: string;
  note: string | null;
  created_at: string;
}

export interface ConfirmReportRequest {
  note?: string | null;
}

export interface ConfirmReportResponse {
  report_id: string;
  status: ReportStatus;
  confirmation: Confirmation;
  audit_hash: string;
}

export interface NoticeCheckRequest {
  text_override?: string | null;
}

export interface NoticeCheckResponse {
  id: string;
  report_id: string;
  result: NoticeCheckResult;
  notice_id: string | null;
  notice_title: string | null;
  source_url: string | null;
  checked_at: string;
}

export interface CreateAlertRequest {
  action_guidance?: string | null;
}

export interface AlertTranslations {
  pcm: string;
  ha: string;
  yo: string;
  ig: string;
  en: string;
}

export interface AlertAudioUrls {
  pcm: string | null;
  ha: string | null;
  yo: string | null;
  ig: string | null;
  en: string | null;
}

export interface AlertRecord {
  id: string;
  report_id: string;
  status: ReportStatus;
  translations: AlertTranslations;
  audio_urls: AlertAudioUrls;
  created_at: string;
}

export interface AllClearRecord {
  id: string;
  report_id: string;
  sent_by_observer_id: string;
  translations: AlertTranslations;
  created_at: string;
  audit_hash: string;
}

export interface PublicAlert {
  id: string;
  report_id: string;
  polling_unit_name: string;
  polling_unit_code: string;
  lga: string;
  state: string;
  category: ProblemCategory;
  severity: Severity;
  alert_type?: "alert" | "all_clear";
  lang: AlertLang;
  text: string;
  audio_url: string | null;
  witness_count?: number;
  witnessed_by_me?: boolean;
  report_count?: number;
  confirmed_count?: number;
  danger_level?: "Unconfirmed" | "Low" | "Medium" | "High" | "Critical";
  confirmed_at?: string | null;
  created_at: string;
}

export type DangerLevel = "Unconfirmed" | "Low" | "Medium" | "High" | "Critical";

export interface IncidentSummary {
  incident_key: string;
  primary_report_id: string;
  report_ids: string[];
  polling_unit_name: string;
  polling_unit_code: string;
  lga: string;
  state: string;
  latitude: number;
  longitude: number;
  category: ProblemCategory;
  severity: Severity;
  status: ReportStatus;
  what_happened: string;
  photo_url?: string | null;
  voice_url?: string | null;
  is_demo?: boolean;
  report_count: number;
  confirmed_count: number;
  danger_level: DangerLevel;
  witness_count: number;
  witnessed_by_me: boolean;
  notice_check_status: "not_run" | NoticeCheckResult;
  has_all_clear: boolean;
  confirmed_at?: string | null;
  first_reported_at: string;
  last_reported_at: string;
}

export interface IncidentListResponse {
  items: IncidentSummary[];
  total: number;
}

export interface AlertListResponse {
  items: PublicAlert[];
  total: number;
  lang: AlertLang;
}

export type AuditAction =
  | "REPORT_CREATED"
  | "REPORT_CONFIRMED"
  | "REPORT_REJECTED"
  | "REPORT_WITHDRAWN"
  | "NOTICE_CHECKED"
  | "ALERT_SENT"
  | "ALL_CLEAR_SENT"
  | "WITNESS_ADDED"
  | "WITNESS_REMOVED"
  | "OBSERVER_CHECKED_IN"
  | "OBSERVER_CHECKED_OUT"
  | "EVIDENCE_EXPORTED";

export interface AuditLogEntry {
  id: string;
  report_id: string;
  actor_id: string | null;
  action: AuditAction;
  previous_hash: string;
  hash: string;
  created_at: string;
}

export interface ReportDetail {
  report: ReportSummary;
  confirmations: Confirmation[];
  notice_check: NoticeCheckResponse | null;
  alert: AlertRecord | null;
  all_clear?: AllClearRecord | null;
  media: ReportMedia[];
  audit_log: AuditLogEntry[];
}

export const SEED_POLLING_UNITS: PollingUnit[] = [
  {
    id: "11111111-0000-4000-8000-000000000001",
    name: "Wuse II Primary School",
    code: "FCT/AMAC/01/001",
    lga: "AMAC",
    state: "FCT",
    latitude: 9.0765,
    longitude: 7.4754,
  },
  {
    id: "11111111-0000-4000-8000-000000000002",
    name: "Garki Model Primary School",
    code: "FCT/AMAC/02/004",
    lga: "AMAC",
    state: "FCT",
    latitude: 9.0333,
    longitude: 7.4889,
  },
  {
    id: "11111111-0000-4000-8000-000000000003",
    name: "Maitama GSS Gate",
    code: "FCT/AMAC/03/012",
    lga: "AMAC",
    state: "FCT",
    latitude: 9.0928,
    longitude: 7.4981,
  },
  {
    id: "11111111-0000-4000-8000-000000000004",
    name: "Gwarinpa Estate Primary School",
    code: "FCT/AMAC/04/007",
    lga: "AMAC",
    state: "FCT",
    latitude: 9.1095,
    longitude: 7.4042,
  },
  {
    id: "11111111-0000-4000-8000-000000000005",
    name: "Nyanya Market Square",
    code: "FCT/AMAC/05/003",
    lga: "AMAC",
    state: "FCT",
    latitude: 9.0267,
    longitude: 7.5683,
  },
  {
    id: "11111111-0000-4000-8000-000000000006",
    name: "Lugbe FHA Primary School",
    code: "FCT/AMAC/06/009",
    lga: "AMAC",
    state: "FCT",
    latitude: 8.9721,
    longitude: 7.3672,
  },
  {
    id: "11111111-0000-4000-8000-000000000007",
    name: "Utako Motor Park Junction",
    code: "FCT/AMAC/07/015",
    lga: "AMAC",
    state: "FCT",
    latitude: 9.0672,
    longitude: 7.4417,
  },
  {
    id: "11111111-0000-4000-8000-000000000008",
    name: "Kubwa Phase II Primary School",
    code: "FCT/BWR/01/002",
    lga: "Bwari",
    state: "FCT",
    latitude: 9.1538,
    longitude: 7.3396,
  },
  {
    id: "11111111-0000-4000-8000-000000000009",
    name: "Bwari Town Hall",
    code: "FCT/BWR/02/006",
    lga: "Bwari",
    state: "FCT",
    latitude: 9.2845,
    longitude: 7.3792,
  },
  {
    id: "11111111-0000-4000-8000-000000000010",
    name: "Gwagwalada Central Primary School",
    code: "FCT/GWG/01/008",
    lga: "Gwagwalada",
    state: "FCT",
    latitude: 8.9438,
    longitude: 7.0785,
  },
];

interface SeedNotice {
  id: string;
  title: string;
  body_text: string;
  keywords: string[];
  source_url: string;
  issued_at: string;
}

export const SEED_NOTICES: SeedNotice[] = [
  {
    id: "99999999-0000-4000-8000-000000000001",
    title: "[Demo Sample] INEC Voter Education: Voting Hours (8:30 AM - 2:30 PM)",
    body_text:
      "Demo sample based on INEC voter education: accreditation and voting run from 8:30 AM to 2:30 PM. All voters in the queue by 2:30 PM may vote.",
    keywords: ["8:30", "2:30", "voting hours", "close at 12", "closing time"],
    source_url: "https://www.inecnigeria.org/voters/education",
    issued_at: "2026-11-25T09:00:00Z",
  },
  {
    id: "99999999-0000-4000-8000-000000000002",
    title: "[Demo Sample] INEC PVC & BVAS Accreditation Guidelines",
    body_text:
      "Demo sample based on INEC PVC/BVAS policy: only voters with a valid Permanent Voter Card (PVC) verified by BVAS may cast a ballot. No manual accreditation without commission approval.",
    keywords: ["bvas", "pvc", "manual accreditation", "permanent voter card"],
    source_url:
      "https://www.inecnigeria.org/press/devolution-of-permanent-voter-card-pvc-collection-to-registration-areas-wards-na",
    issued_at: "2026-11-26T10:00:00Z",
  },
  {
    id: "99999999-0000-4000-8000-000000000003",
    title: "[Demo Sample] INEC Polling Unit Locator & Relocations",
    body_text:
      "Demo sample referencing INEC's polling unit locator: verify official polling unit locations and any approved shifts on cvr.inecnigeria.org/locator.",
    keywords: ["relocat", "moved polling unit", "shifted", "flyer"],
    source_url: "https://cvr.inecnigeria.org/locator",
    issued_at: "2026-11-28T12:00:00Z",
  },
  {
    id: "99999999-0000-4000-8000-000000000004",
    title: "[Demo Sample] INEC IReV Public Portal",
    body_text:
      "Demo sample referencing INEC IReV: the public website where INEC publishes election information. Check it directly for official updates.",
    keywords: ["irev"],
    source_url: "https://inecelectionresults.ng/",
    issued_at: "2026-11-29T14:00:00Z",
  },
  {
    id: "99999999-0000-4000-8000-000000000005",
    title: "[Demo Sample] INEC Election Calendar & Anti-Vote-Buying Conduct",
    body_text:
      "Demo sample referencing INEC election conduct rules: buying or selling votes and cash inducement near a polling unit is an electoral offence.",
    keywords: ["vote buying", "cash", "inducement", "sharing money"],
    source_url: "https://www.inecnigeria.org/elections/calendar",
    issued_at: "2026-11-30T08:00:00Z",
  },
];

interface StoredUser extends User {
  password: string;
}

interface StoredCheckIn extends ObserverCheckInRecord {
  observer_id: string;
}

interface StoredWitness {
  report_id: string;
  user_id: string;
}

interface StoredAllGood extends AllGoodRequest {
  user_id: string;
  created_at: string;
}

interface StoredWithdrawCode {
  report_id: string;
  code_hash: string;
}

interface MockStore {
  users: StoredUser[];
  reports: ReportSummary[];
  confirmations: Confirmation[];
  noticeChecks: NoticeCheckResponse[];
  alerts: AlertRecord[];
  allClears: AllClearRecord[];
  checkIns: StoredCheckIn[];
  allGood: StoredAllGood[];
  withdrawCodes: StoredWithdrawCode[];
  withdrawn: ReportSummary[];
  witnesses: StoredWitness[];
  media: Map<string, ReportMedia[]>;
  auditLogs: AuditLogEntry[];
  seq: number;
}

const SUPPORTED_LANGS: AlertLang[] = ["pcm", "ha", "yo", "ig", "en"];

const CATEGORY_LABELS: Record<AlertLang, Record<ProblemCategory, string>> = {
  pcm: {
    vote_buying: "dem dey share money for vote",
    violence_intimidation: "wahala or threat dey happen",
    missing_materials: "voting materials never complete",
    late_start: "voting start late",
    fake_inec_notice: "fake INEC paper dey circulate",
    other: "one election matter happen",
  },
  ha: {
    vote_buying: "ana raba kudi don sayen kuri'a",
    violence_intimidation: "akwai tashin hankali ko barazana",
    missing_materials: "kayan zabe ba su cika ba",
    late_start: "zabe bai fara da wuri ba",
    fake_inec_notice: "akwai takardar sanarwar INEC ta karya",
    other: "an samu matsalar zabe",
  },
  yo: {
    vote_buying: "won n pin owo fun ibo rira",
    violence_intimidation: "wahala tabi ideruba wa",
    missing_materials: "awon ohun elo idibo ko pe",
    late_start: "idibo ko bere ni asiko",
    fake_inec_notice: "iwe iroyin INEC ayederu wa nita",
    other: "oro kan sele lori idibo",
  },
  ig: {
    vote_buying: "a na-ekesa ego iji zuta votu",
    violence_intimidation: "nsogbu ma obu egwu na-eme",
    missing_materials: "ngwa ntuli aka ezughi oke",
    late_start: "ntuli aka ebighi n'oge",
    fake_inec_notice: "akwukwo ozi INEC adigboroja di",
    other: "otu nsogbu ntuli aka mere",
  },
  en: {
    vote_buying: "vote buying was reported",
    violence_intimidation: "intimidation or disruption was reported",
    missing_materials: "voting materials are missing",
    late_start: "voting started late",
    fake_inec_notice: "an unverified notice is circulating",
    other: "an incident was reported",
  },
};

function makeUuid(seq: number): string {
  const hex = seq.toString(16).padStart(12, "0");
  return `aaaaaaaa-0000-4000-8000-${hex}`;
}

async function computeSha256Hex(input: string | Uint8Array): Promise<string> {
  const bytes =
    typeof input === "string" ? new TextEncoder().encode(input) : input;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", copy);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Fallback deterministic 64-char hex only if Web Crypto is unavailable
  let acc = 0x811c9dc5;
  for (const b of copy) {
    acc ^= b;
    acc = Math.imul(acc, 0x01000193) >>> 0;
  }
  return acc.toString(16).padStart(8, "0").repeat(8);
}

async function readBinaryInput(
  file: File | Blob | Uint8Array,
): Promise<Uint8Array> {
  if (file instanceof Uint8Array) {
    return file;
  }
  const buffer = await file.arrayBuffer();
  return new Uint8Array(buffer);
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

function buildAlertTranslations(
  pollingUnitName: string,
  category: ProblemCategory,
  actionGuidance?: string | null,
): AlertTranslations {
  const guidancePcm =
    actionGuidance?.trim() || "Go vote, or wait for INEC official.";
  return {
    pcm: `Abeg, for ${pollingUnitName}, dem say ${CATEGORY_LABELS.pcm[category]}. No fear, no fight. ${guidancePcm}`,
    ha: `Don Allah, a ${pollingUnitName}, an bayar da rahoton ${CATEGORY_LABELS.ha[category]}. Kada ku ji tsoro, kada ku yi fada. Ku je ku kada kuri'a ko ku jira jami'in INEC.`,
    yo: `Jowo, ni ${pollingUnitName}, won ni ${CATEGORY_LABELS.yo[category]}. Ma beru, ma ja. Lo dibo re tabi ki o duro de osise INEC.`,
    ig: `Biko, na ${pollingUnitName}, a koro na ${CATEGORY_LABELS.ig[category]}. Atula egwu, alula ogu. Gaa tuo votu gi ma obu chere onye oru INEC.`,
    en: `Notice for ${pollingUnitName}: ${CATEGORY_LABELS.en[category]}. Stay calm and avoid conflict. Proceed to vote or wait for an INEC official.`,
  };
}

function buildAllClearTranslations(pollingUnitName: string): AlertTranslations {
  // DRAFT: native speakers have not checked these translations yet (pcm, ha, yo, ig).
  return {
    // DRAFT: native speakers have not checked these translations yet
    pcm: `All clear for ${pollingUnitName}. Voting don start back. You fit come back to your polling unit.`,
    // DRAFT: native speakers have not checked these translations yet
    ha: `Komai ya daidaita a ${pollingUnitName}. An ci gaba da kada kuri'a. Kuna iya komawa rumfar zabenku.`,
    // DRAFT: native speakers have not checked these translations yet
    yo: `Ohun gbogbo ti pada si deede ni ${pollingUnitName}. Idibo ti tun bere. E le pada si ibudo idibo yin.`,
    // DRAFT: native speakers have not checked these translations yet
    ig: `Ihe niile adila mma na ${pollingUnitName}. Ntuli aka amalitela ozo. I nwere ike ilaghachi n'ebe ntuli aka gi.`,
    en: `All clear at ${pollingUnitName}. Voting has resumed. You can return to your polling unit.`,
  };
}

function createInitialStore(): MockStore {
  const voterId = "22222222-0000-4000-8000-000000000001";
  const observer1Id = "22222222-0000-4000-8000-000000000002";
  const observer2Id = "22222222-0000-4000-8000-000000000003";
  const adminId = "22222222-0000-4000-8000-000000000004";

  const users: StoredUser[] = [
    {
      id: voterId,
      email: "demo-voter@pollsentry.ng",
      password: "Password123!",
      role: "voter",
      polling_unit_code: "FCT/AMAC/01/001",
      created_at: "2026-12-03T07:30:00Z",
    },
    {
      id: observer1Id,
      email: "demo-observer@pollsentry.ng",
      password: "Password123!",
      role: "observer",
      polling_unit_code: "FCT/AMAC/01/001",
      created_at: "2026-12-03T07:35:00Z",
    },
    {
      id: observer2Id,
      email: "observer2@pollsentry.ng",
      password: "Password123!",
      role: "observer",
      polling_unit_code: "FCT/AMAC/02/004",
      created_at: "2026-12-03T07:40:00Z",
    },
    {
      id: adminId,
      email: "admin@pollsentry.ng",
      password: "Password123!",
      role: "admin",
      polling_unit_code: null,
      created_at: "2026-12-03T07:00:00Z",
    },
  ];

  const report1Id = "a1a1a1a1-0000-4000-8000-000000000001"; // reported
  const report2Id = "a1a1a1a1-0000-4000-8000-000000000002"; // confirmed
  const report3Id = "a1a1a1a1-0000-4000-8000-000000000003"; // alerted
  const report4Id = "a1a1a1a1-0000-4000-8000-000000000004"; // reported (own observer report)

  const reports: ReportSummary[] = [
    {
      id: report1Id,
      reporter_id: voterId,
      polling_unit_name: "Wuse II Primary School",
      polling_unit_code: "FCT/AMAC/01/001",
      lga: "AMAC",
      state: "FCT",
      latitude: 9.0765,
      longitude: 7.4754,
      what_happened:
        "Presiding officer has not arrived with BVAS and ballot boxes as of 9:15 AM.",
      category: "late_start",
      severity: "medium",
      status: "reported",
      photo_sha256:
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      photo_url: null,
      video_url: null,
      voice_url: null,
      is_demo: true,
      confirmation_count: 0,
      notice_check_status: "not_run",
      created_at: "2026-12-03T09:15:00Z",
    },
    {
      id: report2Id,
      reporter_id: voterId,
      polling_unit_name: "Garki Model Primary School",
      polling_unit_code: "FCT/AMAC/02/004",
      lga: "AMAC",
      state: "FCT",
      latitude: 9.0333,
      longitude: 7.4889,
      what_happened:
        "Two people near the school gate are sharing cash to voters in the queue.",
      category: "vote_buying",
      severity: "high",
      status: "confirmed",
      photo_sha256:
        "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
      photo_url: null,
      video_url: null,
      voice_url: null,
      is_demo: true,
      confirmation_count: 1,
      notice_check_status: "matched",
      created_at: "2026-12-03T09:40:00Z",
    },
    {
      id: report3Id,
      reporter_id: voterId,
      polling_unit_name: "Maitama GSS Gate",
      polling_unit_code: "FCT/AMAC/03/012",
      lga: "AMAC",
      state: "FCT",
      latitude: 9.0928,
      longitude: 7.4981,
      what_happened:
        "Printed flyer pasted on the gate claims voting will close at 12 noon instead of 2:30 PM.",
      category: "fake_inec_notice",
      severity: "high",
      status: "alerted",
      photo_sha256:
        "4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a",
      photo_url: null,
      video_url: null,
      voice_url: null,
      is_demo: true,
      confirmation_count: 2,
      notice_check_status: "matched",
      created_at: "2026-12-03T10:05:00Z",
    },
    {
      id: report4Id,
      reporter_id: observer1Id,
      polling_unit_name: "Kubwa Phase II Primary School",
      polling_unit_code: "FCT/BWR/01/002",
      lga: "Bwari",
      state: "FCT",
      latitude: 9.1538,
      longitude: 7.3396,
      what_happened:
        "Some ballot papers and ink pads have not reached this polling unit.",
      category: "missing_materials",
      severity: "medium",
      status: "reported",
      photo_sha256: null,
      photo_url: null,
      video_url: null,
      voice_url: null,
      is_demo: true,
      confirmation_count: 0,
      notice_check_status: "not_run",
      created_at: "2026-12-03T11:10:00Z",
    },
  ];

  const confirmations: Confirmation[] = [
    {
      id: "c1111111-0000-4000-8000-000000000001",
      report_id: report2Id,
      confirmer_id: observer1Id,
      note: "Verified on site at Garki Model Primary School entrance.",
      created_at: "2026-12-03T09:50:00Z",
    },
    {
      id: "c1111111-0000-4000-8000-000000000002",
      report_id: report3Id,
      confirmer_id: observer1Id,
      note: "Confirmed flyer on gate contradicts official 2:30 PM closing time.",
      created_at: "2026-12-03T10:12:00Z",
    },
    {
      id: "c1111111-0000-4000-8000-000000000003",
      report_id: report3Id,
      confirmer_id: observer2Id,
      note: "Second observer confirmed same flyer.",
      created_at: "2026-12-03T10:14:00Z",
    },
  ];

  const noticeChecks: NoticeCheckResponse[] = [
    {
      id: "d1111111-0000-4000-8000-000000000001",
      report_id: report2Id,
      result: "matched",
      notice_id: SEED_NOTICES[4].id,
      notice_title: SEED_NOTICES[4].title,
      source_url: SEED_NOTICES[4].source_url,
      checked_at: "2026-12-03T09:52:00Z",
    },
    {
      id: "d1111111-0000-4000-8000-000000000002",
      report_id: report3Id,
      result: "matched",
      notice_id: SEED_NOTICES[0].id,
      notice_title: SEED_NOTICES[0].title,
      source_url: SEED_NOTICES[0].source_url,
      checked_at: "2026-12-03T10:15:00Z",
    },
  ];

  const alerts: AlertRecord[] = [
    {
      id: "e1111111-0000-4000-8000-000000000001",
      report_id: report3Id,
      status: "alerted",
      translations: buildAlertTranslations(
        "Maitama GSS Gate",
        "fake_inec_notice",
        "Voting closes 2:30 PM, anyone in queue before then go vote.",
      ),
      audio_urls: {
        pcm: null,
        ha: null,
        yo: null,
        ig: null,
        en: null,
      },
      created_at: "2026-12-03T10:18:00Z",
    },
  ];

  const media = new Map<string, ReportMedia[]>();

  const auditLogs: AuditLogEntry[] = [
    {
      id: "f1111111-0000-4000-8000-000000000001",
      report_id: report1Id,
      actor_id: voterId,
      action: "REPORT_CREATED",
      previous_hash: "GENESIS",
      hash: "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809",
      created_at: "2026-12-03T09:15:00Z",
    },
    {
      id: "f1111111-0000-4000-8000-000000000002",
      report_id: report3Id,
      actor_id: observer1Id,
      action: "REPORT_CONFIRMED",
      previous_hash:
        "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809",
      hash: "2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a",
      created_at: "2026-12-03T10:12:00Z",
    },
    {
      id: "f1111111-0000-4000-8000-000000000003",
      report_id: report3Id,
      actor_id: observer1Id,
      action: "ALERT_SENT",
      previous_hash:
        "2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a",
      hash: "3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b",
      created_at: "2026-12-03T10:18:00Z",
    },
  ];

  return {
    users,
    reports,
    confirmations,
    noticeChecks,
    alerts,
    allClears: [],
    checkIns: [],
    allGood: [],
    withdrawCodes: [],
    withdrawn: [],
    witnesses: [],
    media,
    auditLogs,
    seq: 100,
  };
}

export const DEMO_VOTER_TOKEN = "mock-jwt-22222222-0000-4000-8000-000000000001";
export const DEMO_OBSERVER_TOKEN = "mock-jwt-22222222-0000-4000-8000-000000000002";

const MOCK_STORAGE_KEY = "pollsentry_demo_mock_v1";

function loadPersistedStore(): MockStore {
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY);
    if (!raw) return createInitialStore();
    const parsed = JSON.parse(raw) as Omit<MockStore, "media"> & {
      media?: [string, ReportMedia[]][];
    };
    return {
      ...parsed,
      allClears: parsed.allClears ?? [],
      checkIns: parsed.checkIns ?? [],
      allGood: parsed.allGood ?? [],
      withdrawCodes: parsed.withdrawCodes ?? [],
      withdrawn: parsed.withdrawn ?? [],
      witnesses: parsed.witnesses ?? [],
      media: new Map(parsed.media ?? []),
    };
  } catch {
    return createInitialStore();
  }
}

function persistStore(): void {
  try {
    const serializable = {
      ...store,
      media: Array.from(store.media.entries()),
    };
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // ignore storage errors
  }
}

let store: MockStore = loadPersistedStore();

export function resetMockStore(): void {
  store = createInitialStore();
  persistStore();
}

function nextUuid(): string {
  store.seq += 1;
  return makeUuid(store.seq);
}

function requireAuth(token?: string | null): StoredUser {
  if (!token) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
  }
  const clean = token.replace(/^Bearer\s+/i, "");
  if (!clean.startsWith("mock-jwt-")) {
    throw new ApiError(401, "UNAUTHORIZED", "Invalid or expired token.");
  }
  const userId = clean.slice("mock-jwt-".length);
  const user = store.users.find((u) => u.id === userId);
  if (!user) {
    throw new ApiError(401, "UNAUTHORIZED", "User not found for token.");
  }
  return user;
}

async function appendAuditLog(
  reportId: string,
  actorId: string,
  action: AuditAction,
  data: string,
): Promise<AuditLogEntry> {
  const previousHash =
    store.auditLogs.length > 0
      ? store.auditLogs[store.auditLogs.length - 1].hash
      : "GENESIS";
  const createdAt = new Date().toISOString();
  const payload = `${action}|${actorId}|${reportId}|${createdAt}|${data}|${previousHash}`;
  const hash = await computeSha256Hex(payload);
  const entry: AuditLogEntry = {
    id: nextUuid(),
    report_id: reportId,
    actor_id: actorId,
    action,
    previous_hash: previousHash,
    hash,
    created_at: createdAt,
  };
  store.auditLogs.push(entry);
  return entry;
}

function toPublicUser(user: StoredUser): User {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    polling_unit_code: user.polling_unit_code,
    created_at: user.created_at,
  };
}

// --- API methods matching openapi.yaml ---

export async function healthCheck(): Promise<HealthResponse> {
  return { ok: true };
}

export async function signup(body: SignupRequest): Promise<AuthResponse> {
  if (!body.email || !body.email.includes("@")) {
    throw new ApiError(400, "VALIDATION_ERROR", "A valid email is required.");
  }
  if (!body.password || body.password.length < 8) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Password must be at least 8 characters.",
    );
  }
  const existing = store.users.find(
    (u) => u.email.toLowerCase() === body.email.toLowerCase(),
  );
  if (existing) {
    throw new ApiError(
      409,
      "EMAIL_ALREADY_EXISTS",
      "An account with this email already exists.",
    );
  }

  const newUser: StoredUser = {
    id: nextUuid(),
    email: body.email.trim().toLowerCase(),
    password: body.password,
    role: body.role ?? "voter",
    polling_unit_code: body.polling_unit_code ?? null,
    created_at: new Date().toISOString(),
  };
  store.users.push(newUser);

  return {
    access_token: `mock-jwt-${newUser.id}`,
    token_type: "bearer",
    user: toPublicUser(newUser),
  };
}

export async function login(body: LoginRequest): Promise<AuthResponse> {
  const user = store.users.find(
    (u) =>
      u.email.toLowerCase() === body.email.trim().toLowerCase() &&
      u.password === body.password,
  );
  if (!user) {
    throw new ApiError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password.",
    );
  }
  return {
    access_token: `mock-jwt-${user.id}`,
    token_type: "bearer",
    user: toPublicUser(user),
  };
}

export async function getPollingUnits(params?: {
  q?: string;
  lat?: number;
  lng?: number;
  limit?: number;
}): Promise<PollingUnitListResponse> {
  const hasLat = params?.lat !== undefined;
  const hasLng = params?.lng !== undefined;
  if (hasLat !== hasLng) {
    throw new ApiError(
      422,
      "VALIDATION_ERROR",
      "Both lat and lng must be provided together.",
    );
  }

  const activeCheckInByCode = new Map<string, string>();
  for (const ci of store.checkIns) {
    if (ci.is_active && !activeCheckInByCode.has(ci.polling_unit_code)) {
      activeCheckInByCode.set(ci.polling_unit_code, ci.checked_in_at);
    }
  }

  const query = params?.q?.trim().toLowerCase() ?? "";
  let results: PollingUnit[] = SEED_POLLING_UNITS.filter((pu) => {
    if (!query) return true;
    return (
      pu.name.toLowerCase().includes(query) ||
      pu.code.toLowerCase().includes(query) ||
      pu.lga.toLowerCase().includes(query)
    );
  }).map((pu) => {
    const checkedInAt = activeCheckInByCode.get(pu.code) ?? null;
    return {
      ...pu,
      observer_present: checkedInAt !== null,
      observer_checked_in_at: checkedInAt,
      all_good: summarizeAllGood(pu.code),
    };
  });

  if (hasLat && hasLng) {
    const lat = params!.lat!;
    const lng = params!.lng!;
    results = results
      .map((pu) => ({
        ...pu,
        distance_km: haversineKm(lat, lng, pu.latitude, pu.longitude),
      }))
      .sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0));
  }

  const limit = Math.min(Math.max(params?.limit ?? 20, 1), 50);
  const sliced = results.slice(0, limit);
  return {
    items: sliced,
    total: results.length,
  };
}

/** Same rule as the backend: nothing that can identify an anonymous reporter. */
function toPublicReport(report: ReportSummary): ReportSummary {
  return report.is_anonymous
    ? { ...report, reporter_id: null, video_url: null, voice_url: null }
    : { ...report };
}

const WITHDRAW_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function newWithdrawCode(): string {
  // Drop values that would make some letters more likely than others
  const limit = 256 - (256 % WITHDRAW_ALPHABET.length);
  let raw = "";
  while (raw.length < 16) {
    const [value] = crypto.getRandomValues(new Uint8Array(1));
    if (value < limit) raw += WITHDRAW_ALPHABET[value % WITHDRAW_ALPHABET.length];
  }
  return raw.match(/.{4}/g)!.join("-");
}

function hashWithdrawCode(code: string): Promise<string> {
  return computeSha256Hex(code.toUpperCase().replace(/[^A-Z0-9]/g, ""));
}

export async function withdrawReport(
  code: string,
): Promise<WithdrawReportResponse> {
  const codeHash = await hashWithdrawCode(code);
  const entry = store.withdrawCodes.find((w) => w.code_hash === codeHash);
  if (!entry) {
    throw new ApiError(
      422,
      "WITHDRAW_CODE_INVALID",
      "This withdraw code is not correct.",
    );
  }
  const report = store.reports.find((r) => r.id === entry.report_id);
  if (!report) {
    throw new ApiError(
      409,
      "ALREADY_WITHDRAWN",
      "This report has already been withdrawn.",
    );
  }
  if (report.status === "alerted") {
    throw new ApiError(
      409,
      "WITHDRAW_AFTER_ALERT",
      "An alert has already been sent, so this report cannot be withdrawn.",
    );
  }
  if (report.confirmation_count > 0) {
    throw new ApiError(
      409,
      "WITHDRAW_AFTER_CONFIRM",
      "An observer has already confirmed this report, so it cannot be withdrawn.",
    );
  }
  store.reports = store.reports.filter((r) => r.id !== report.id);
  store.withdrawn.push(report);
  const audit = await appendAuditLog(
    report.id,
    report.reporter_id ?? "",
    "REPORT_WITHDRAWN",
    "withdraw-code",
  );
  persistStore();
  return { report_id: report.id, status: "withdrawn", audit_hash: audit.hash };
}

export async function createReport(
  body: CreateReportRequest,
  token: string,
): Promise<CreateReportResponse> {
  const user = requireAuth(token);
  if (!body.what_happened || body.what_happened.trim().length < 5) {
    throw new ApiError(
      422,
      "VALIDATION_ERROR",
      "Description (what_happened) must be at least 5 characters.",
    );
  }

  const matchedPu = SEED_POLLING_UNITS.find(
    (pu) => pu.code === body.polling_unit_code,
  );
  const reportId = nextUuid();
  const createdAt = new Date().toISOString();
  const mediaList: ReportMedia[] = [];

  let photoSha256: string | null = null;
  let photoUrl: string | null = null;
  if (body.photo) {
    const bytes = await readBinaryInput(body.photo);
    photoSha256 = await computeSha256Hex(bytes);
    photoUrl = `https://mock-storage.pollsentry.ng/photos/${reportId}.jpg`;
    mediaList.push({
      id: nextUuid(),
      file_type: "photo",
      playback_url: photoUrl,
      sha256: photoSha256,
      created_at: createdAt,
    });
  }

  let videoUrl: string | null = null;
  if (body.video) {
    const bytes = await readBinaryInput(body.video);
    const sha = await computeSha256Hex(bytes);
    videoUrl = `https://mock-storage.pollsentry.ng/videos/${reportId}.mp4`;
    mediaList.push({
      id: nextUuid(),
      file_type: "video",
      playback_url: videoUrl,
      sha256: sha,
      created_at: createdAt,
    });
  }

  let voiceUrl: string | null = null;
  if (body.voice) {
    const bytes = await readBinaryInput(body.voice);
    const sha = await computeSha256Hex(bytes);
    voiceUrl = `https://mock-storage.pollsentry.ng/voice/${reportId}.webm`;
    mediaList.push({
      id: nextUuid(),
      file_type: "voice",
      playback_url: voiceUrl,
      sha256: sha,
      created_at: createdAt,
    });
  }

  const report: ReportSummary = {
    id: reportId,
    reporter_id: user.id,
    is_anonymous: body.is_anonymous ?? false,
    polling_unit_name: body.polling_unit_name,
    polling_unit_code: body.polling_unit_code,
    lga: matchedPu?.lga ?? "AMAC",
    state: matchedPu?.state ?? "FCT",
    latitude: body.latitude,
    longitude: body.longitude,
    what_happened: body.what_happened.trim(),
    category: body.category,
    severity: body.severity,
    status: "reported",
    photo_sha256: photoSha256,
    photo_url: photoUrl,
    video_url: videoUrl,
    voice_url: voiceUrl,
    is_demo: true,
    confirmation_count: 0,
    notice_check_status: "not_run",
    created_at: createdAt,
  };

  store.reports.unshift(report);
  store.media.set(reportId, mediaList);
  const withdrawCode = newWithdrawCode();
  store.withdrawCodes.push({
    report_id: reportId,
    code_hash: await hashWithdrawCode(withdrawCode),
  });
  await appendAuditLog(
    reportId,
    user.id,
    "REPORT_CREATED",
    photoSha256 ?? "no-photo",
  );
  persistStore();

  return {
    report: toPublicReport(report),
    withdraw_code: withdrawCode,
    pin: {
      latitude: report.latitude,
      longitude: report.longitude,
      status: report.status,
      severity: report.severity,
    },
  };
}

export async function getReports(params?: {
  status?: ReportStatus;
  severity?: Severity;
  category?: ProblemCategory;
  lga?: string;
  polling_unit_code?: string;
}): Promise<ReportListResponse> {
  const items = store.reports
    .filter((r) => {
      if (params?.status && r.status !== params.status) return false;
      if (params?.severity && r.severity !== params.severity) return false;
      if (params?.category && r.category !== params.category) return false;
      if (
        params?.lga &&
        r.lga.toLowerCase() !== params.lga.trim().toLowerCase()
      ) {
        return false;
      }
      if (
        params?.polling_unit_code &&
        r.polling_unit_code !== params.polling_unit_code
      ) {
        return false;
      }
      return true;
    })
    .map((r) => ({
      ...toPublicReport(r),
      witness_count: store.witnesses.filter((w) => w.report_id === r.id).length,
      witnessed_by_me: store.witnesses.some(
        (w) =>
          w.report_id === r.id &&
          w.user_id === "22222222-0000-4000-8000-000000000001",
      ),
    }));

  return {
    items,
    total: items.length,
  };
}

export async function getReportById(id: string): Promise<ReportDetail> {
  const report = store.reports.find((r) => r.id === id);
  if (!report) {
    throw new ApiError(404, "REPORT_NOT_FOUND", "Report not found.");
  }

  const allClear = store.allClears.find((ac) => ac.report_id === id) ?? null;

  return {
    report: {
      ...toPublicReport(report),
      has_all_clear: allClear !== null,
      witness_count: store.witnesses.filter((w) => w.report_id === id).length,
      witnessed_by_me: store.witnesses.some(
        (w) =>
          w.report_id === id &&
          w.user_id === "22222222-0000-4000-8000-000000000001",
      ),
    },
    confirmations: store.confirmations
      .filter((c) => c.report_id === id)
      .map((c) => ({ ...c })),
    notice_check:
      store.noticeChecks.find((n) => n.report_id === id) ?? null,
    alert: store.alerts.find((a) => a.report_id === id) ?? null,
    all_clear: allClear,
    media: (store.media.get(id) ?? []).filter(
      (m) => !report.is_anonymous || m.file_type === "photo",
    ),
    audit_log: store.auditLogs
      .filter((l) => l.report_id === id)
      .map((l) => ({
        ...l,
        actor_id:
          report.is_anonymous &&
          (l.action === "REPORT_CREATED" || l.action.startsWith("WITNESS_"))
            ? null
            : l.actor_id,
      })),
  };
}

/* --- My Report follow view (mirrors backend/app/services/follow.py) --- */

export type FollowStatus =
  | "waiting_confirmation"
  | "confirmed"
  | "alert_sent"
  | "all_clear"
  | "rejected"
  | "withdrawn";

export type FollowStepKey =
  | "received"
  | "waiting_confirmation"
  | "confirmed"
  | "alert_sent"
  | "all_clear";

export type FollowStepState = "done" | "current" | "todo";

export interface FollowLabels {
  en: string;
  pcm: string;
  ha: string;
  yo: string;
  ig: string;
}

export interface FollowStep {
  key: FollowStepKey;
  state: FollowStepState;
  labels: FollowLabels;
}

export interface MyReportStatus {
  report_id: string;
  polling_unit_name: string;
  polling_unit_code: string;
  status: FollowStatus;
  status_label: FollowLabels;
  steps: FollowStep[];
  labels_draft: boolean;
  share_text: string;
  is_demo: boolean;
  confirmed_at?: string | null;
  created_at: string;
}

const FOLLOW_STEP_ORDER: FollowStepKey[] = [
  "received",
  "waiting_confirmation",
  "confirmed",
  "alert_sent",
  "all_clear",
];

const FOLLOW_STEP_LABELS: Record<FollowStepKey, FollowLabels> = {
  received: {
    en: "Report received",
    pcm: "We don receive your report",
    ha: "An ya karɓar rahotarka",
    yo: "A ti gba ìròyìn rẹ",
    ig: "Anyị nwetara ngosi gị",
  },
  waiting_confirmation: {
    en: "Waiting for a different observer to confirm",
    pcm: "We dey wait for another observer to confirm am",
    ha: "Ana nan jiran mai kallon na ba ya don ya tabbatar da shi",
    yo: "A ń dúró láti pé alábọ́ mìíràn yóò jẹ́rìí rẹ",
    ig: "Na-achọ ka onyebuli ọzọ chọpụta ya",
  },
  confirmed: {
    en: "Confirmed by a different observer",
    pcm: "Another observer don confirm am",
    ha: "Mai kallon na ba ya ya tabbatar da shi",
    yo: "Alábọ́ mìíràn ti ję́rìí rẹ",
    ig: "Onyebuli ọzọ achọpụtara ya",
  },
  alert_sent: {
    en: "Alert sent to voters",
    pcm: "Alert don comot go voters",
    ha: "An aika faɗakarwa wa masu sa'u",
    yo: "A ti fi ìkìlọ̀ ránṣẹ́ sí àwọn olùdìbò",
    ig: "Anyị ezigara ndị nwebuli ngosi",
  },
  all_clear: {
    en: "All-Clear sent",
    pcm: "All-Clear don comot",
    ha: "An aika All-Clear",
    yo: "A ti fi All-Clear ránṣẹ́",
    ig: "Anyị ezigara All-Clear",
  },
};

const FOLLOW_STATUS_LABELS: Record<FollowStatus, FollowLabels> = {
  waiting_confirmation: FOLLOW_STEP_LABELS.waiting_confirmation,
  confirmed: FOLLOW_STEP_LABELS.confirmed,
  alert_sent: FOLLOW_STEP_LABELS.alert_sent,
  all_clear: FOLLOW_STEP_LABELS.all_clear,
  rejected: {
    en: "Report rejected by observers",
    pcm: "Observers don reject your report",
    ha: "Masu kallon sun ki rahotarka",
    yo: "Àwọn alábọ́ ti fagile ìròyìn rẹ",
    ig: "Ndị onyebuli asịghara ngosi gị",
  },
  withdrawn: {
    en: "You withdrew this report",
    pcm: "You don withdraw dis report",
    ha: "Ka janye wannan rahoton",
    yo: "O ti fa ìròyìn yìí sẹ́yìn",
    ig: "Ị wepụla akụkọ a",
  },
};

const FOLLOW_SHARE_TEMPLATES: Record<string, string> = {
  en: "PollSentry update for {unit}: {label}.",
  pcm: "PollSentry update for {unit}: {label}.",
  ha: "Sabbin PollSentry don zuwa {unit}: {label}.",
  yo: "Àfẹyẹn PollSentry fún {unit}: {label}.",
  ig: "Nkwanye uru PollSentry maka {unit}: {label}.",
};

export async function getMyReportStatus(
  id: string,
  lang?: AlertLang,
): Promise<MyReportStatus> {
  const isWithdrawn = store.withdrawn.some((r) => r.id === id);
  const report = [...store.reports, ...store.withdrawn].find(
    (r) => r.id === id,
  );
  if (!report) {
    throw new ApiError(404, "REPORT_NOT_FOUND", "Report not found.");
  }

  const hasAllClear = store.allClears.some((ac) => ac.report_id === id);
  let status: FollowStatus;
  if (isWithdrawn) {
    status = "withdrawn";
  } else if (
    report.status === "rejected" ||
    report.status === "rejection_pending_review"
  ) {
    status = "rejected";
  } else if (hasAllClear) {
    status = "all_clear";
  } else if (report.status === "alerted") {
    status = "alert_sent";
  } else if (report.status === "confirmed") {
    status = "confirmed";
  } else {
    status = "waiting_confirmation";
  }

  const currentKey: FollowStepKey =
    status === "rejected" || status === "withdrawn"
      ? "waiting_confirmation"
      : status;
  const currentIndex = FOLLOW_STEP_ORDER.indexOf(currentKey);
  const steps: FollowStep[] = FOLLOW_STEP_ORDER.map((key, index) => {
    const state: FollowStepState =
      status === "all_clear"
        ? "done"
        : index < currentIndex
          ? "done"
          : index === currentIndex && status !== "withdrawn"
            ? "current"
            : "todo";
    return { key, state, labels: FOLLOW_STEP_LABELS[key] };
  });

  const resolvedLang =
    lang && ["en", "pcm", "ha", "yo", "ig"].includes(lang) ? lang : "pcm";
  const label = FOLLOW_STATUS_LABELS[status];
  const shareText = FOLLOW_SHARE_TEMPLATES[resolvedLang]
    .replace("{unit}", report.polling_unit_name)
    .replace("{label}", label[resolvedLang]);

  return {
    report_id: report.id,
    polling_unit_name: report.polling_unit_name,
    polling_unit_code: report.polling_unit_code,
    status,
    status_label: label,
    steps,
    labels_draft: true,
    share_text: shareText,
    is_demo: report.is_demo ?? false,
    confirmed_at: firstConfirmedAt([id]),
    created_at: report.created_at,
  };
}

export async function confirmReport(
  id: string,
  body: ConfirmReportRequest | undefined,
  token: string,
): Promise<ConfirmReportResponse> {
  const user = requireAuth(token);

  if (user.role !== "observer") {
    throw new ApiError(
      403,
      "ROLE_NOT_ALLOWED",
      "Only an observer account can confirm a report.",
    );
  }

  const report = store.reports.find((r) => r.id === id);
  if (!report) {
    throw new ApiError(404, "REPORT_NOT_FOUND", "Report not found.");
  }

  if (report.reporter_id === user.id) {
    throw new ApiError(
      403,
      "SELF_CONFIRMATION_FORBIDDEN",
      "A different observer must confirm this report. You cannot confirm your own report.",
    );
  }

  if (report.status === "alerted") {
    throw new ApiError(
      409,
      "INVALID_STATUS_TRANSITION",
      "This report has already been alerted.",
    );
  }

  const alreadyConfirmedByUser = store.confirmations.some(
    (c) => c.report_id === id && c.confirmer_id === user.id,
  );
  if (alreadyConfirmedByUser) {
    throw new ApiError(
      409,
      "DUPLICATE_CONFIRMATION",
      "You have already confirmed this report.",
    );
  }

  const confirmation: Confirmation = {
    id: nextUuid(),
    report_id: id,
    confirmer_id: user.id,
    note: body?.note?.trim() || null,
    created_at: new Date().toISOString(),
  };

  store.confirmations.push(confirmation);
  report.confirmation_count += 1;
  report.status = "confirmed";

  const audit = await appendAuditLog(
    id,
    user.id,
    "REPORT_CONFIRMED",
    confirmation.id,
  );
  persistStore();

  return {
    report_id: id,
    status: report.status,
    confirmation,
    audit_hash: audit.hash,
  };
}

export async function rejectReport(
  id: string,
  body: { reason: string },
  token: string,
): Promise<{
  report_id: string;
  status: ReportStatus;
  reason: string;
  rejected_by: string;
  audit_hash: string;
}> {
  const user = requireAuth(token);
  if (user.role !== "observer") {
    throw new ApiError(
      403,
      "ROLE_NOT_ALLOWED",
      "Only an observer account can reject a report.",
    );
  }
  const report = store.reports.find((r) => r.id === id);
  if (!report) {
    throw new ApiError(404, "REPORT_NOT_FOUND", "Report not found.");
  }
  if (report.reporter_id === user.id) {
    throw new ApiError(
      403,
      "SELF_CONFIRMATION_FORBIDDEN",
      "A different observer must review this report. You cannot reject your own report.",
    );
  }
  if (
    report.status === "alerted" ||
    report.status === "rejected" ||
    report.status === "rejection_pending_review"
  ) {
    throw new ApiError(
      409,
      "INVALID_STATUS_TRANSITION",
      `Cannot reject a report with status '${report.status}'.`,
    );
  }
  const reason = body.reason.trim();
  report.status = "rejection_pending_review";
  report.rejection_reason = reason;
  const audit = await appendAuditLog(id, user.id, "REPORT_REJECTED", reason);
  persistStore();
  return {
    report_id: id,
    status: "rejection_pending_review",
    reason,
    rejected_by: user.id,
    audit_hash: audit.hash,
  };
}

export async function runNoticeCheck(
  id: string,
  body: NoticeCheckRequest | undefined,
  token: string,
): Promise<NoticeCheckResponse> {
  const user = requireAuth(token);
  if (user.role !== "observer" && user.role !== "admin") {
    throw new ApiError(
      403,
      "ROLE_NOT_ALLOWED",
      "Only an observer or admin can run Notice Checker.",
    );
  }

  const report = store.reports.find((r) => r.id === id);
  if (!report) {
    throw new ApiError(404, "REPORT_NOT_FOUND", "Report not found.");
  }

  const textToCheck = (body?.text_override ?? report.what_happened ?? "").trim();
  if (!textToCheck && !report.photo_url) {
    throw new ApiError(
      422,
      "NO_NOTICE_CONTENT",
      "No report text or notice image is available to check against official notices.",
    );
  }

  const lower = textToCheck.toLowerCase();
  const matched = SEED_NOTICES.find((notice) =>
    notice.keywords.some((kw) => lower.includes(kw)),
  );

  const check: NoticeCheckResponse = matched
    ? {
        id: nextUuid(),
        report_id: id,
        result: "matched",
        notice_id: matched.id,
        notice_title: matched.title,
        source_url: matched.source_url,
        checked_at: new Date().toISOString(),
      }
    : {
        id: nextUuid(),
        report_id: id,
        result: "unverified",
        notice_id: null,
        notice_title: null,
        source_url: null,
        checked_at: new Date().toISOString(),
      };

  const existingIdx = store.noticeChecks.findIndex((n) => n.report_id === id);
  if (existingIdx >= 0) {
    store.noticeChecks[existingIdx] = check;
  } else {
    store.noticeChecks.push(check);
  }

  report.notice_check_status = check.result;
  await appendAuditLog(id, user.id, "NOTICE_CHECKED", check.result);
  persistStore();

  return { ...check };
}

export async function createAlert(
  id: string,
  body: CreateAlertRequest | undefined,
  token: string,
): Promise<AlertRecord> {
  const user = requireAuth(token);
  if (user.role !== "observer" && user.role !== "admin") {
    throw new ApiError(
      403,
      "ROLE_NOT_ALLOWED",
      "Only an observer or admin can send an alert.",
    );
  }

  const report = store.reports.find((r) => r.id === id);
  if (!report) {
    throw new ApiError(404, "REPORT_NOT_FOUND", "Report not found.");
  }

  if (report.status === "alerted") {
    throw new ApiError(
      409,
      "ALERT_ALREADY_EXISTS",
      "An alert has already been sent for this report.",
    );
  }

  if (report.status !== "confirmed") {
    throw new ApiError(
      409,
      "ALERT_BEFORE_CONFIRM",
      "Alert cannot be sent before an observer confirms this report.",
    );
  }

  const noticeCheck = store.noticeChecks.find((n) => n.report_id === id);
  if (!noticeCheck) {
    throw new ApiError(
      409,
      "NOTICE_CHECK_REQUIRED",
      "Notice check must be run before sending an alert.",
    );
  }

  if (
    report.category === "fake_inec_notice" &&
    noticeCheck.result !== "matched"
  ) {
    throw new ApiError(
      409,
      "FAKE_NOTICE_UNVERIFIED",
      "A fake_inec_notice report requires a matched official notice check before sending an alert.",
    );
  }

  const alert: AlertRecord = {
    id: nextUuid(),
    report_id: id,
    status: "alerted",
    translations: buildAlertTranslations(
      report.polling_unit_name,
      report.category,
      body?.action_guidance,
    ),
    audio_urls: {
      pcm: null,
      ha: null,
      yo: null,
      ig: null,
      en: null,
    },
    created_at: new Date().toISOString(),
  };

  store.alerts.unshift(alert);
  report.status = "alerted";
  await appendAuditLog(id, user.id, "ALERT_SENT", alert.id);
  persistStore();

  return { ...alert };
}

export async function sendAllClear(
  id: string,
  token: string,
): Promise<AllClearRecord> {
  const user = requireAuth(token);
  if (user.role !== "observer") {
    throw new ApiError(
      403,
      "ROLE_NOT_ALLOWED",
      "Only an observer account can send an All-Clear.",
    );
  }

  const report = store.reports.find((r) => r.id === id);
  if (!report) {
    throw new ApiError(404, "REPORT_NOT_FOUND", "Report not found.");
  }

  if (report.reporter_id === user.id) {
    throw new ApiError(
      403,
      "SELF_ALL_CLEAR_FORBIDDEN",
      "A different observer must send the All-Clear. You cannot send an All-Clear for your own report.",
    );
  }

  if (report.status !== "alerted") {
    throw new ApiError(
      409,
      "ALL_CLEAR_BEFORE_ALERT",
      "An All-Clear can only be sent after an Alert has been published for this report.",
    );
  }

  if (store.allClears.some((ac) => ac.report_id === id)) {
    throw new ApiError(
      409,
      "ALL_CLEAR_ALREADY_EXISTS",
      "An All-Clear has already been sent for this report.",
    );
  }

  const acId = nextUuid();
  const audit = await appendAuditLog(id, user.id, "ALL_CLEAR_SENT", acId);
  const record: AllClearRecord = {
    id: acId,
    report_id: id,
    sent_by_observer_id: user.id,
    translations: buildAllClearTranslations(report.polling_unit_name),
    created_at: new Date().toISOString(),
    audit_hash: audit.hash,
  };
  store.allClears.unshift(record);
  report.has_all_clear = true;
  persistStore();
  return { ...record };
}

export async function getAlerts(params?: {
  lang?: AlertLang | string;
  lga?: string;
  polling_unit_code?: string;
}): Promise<AlertListResponse> {
  const lang = (params?.lang ?? "pcm") as AlertLang;
  if (!SUPPORTED_LANGS.includes(lang)) {
    throw new ApiError(
      422,
      "UNSUPPORTED_LANGUAGE",
      `Supported languages are: ${SUPPORTED_LANGS.join(", ")}.`,
    );
  }

  const { items: incidents } = await getIncidents({
    lga: params?.lga,
    polling_unit_code: params?.polling_unit_code,
  });
  const reportToIncident = new Map<string, IncidentSummary>();
  for (const inc of incidents) {
    for (const rid of inc.report_ids) {
      reportToIncident.set(rid, inc);
    }
  }

  const deduped = new Map<string, PublicAlert>();
  for (const alert of store.alerts) {
    const report = store.reports.find((r) => r.id === alert.report_id);
    if (!report) continue;
    if (
      params?.lga &&
      report.lga.toLowerCase() !== params.lga.trim().toLowerCase()
    ) {
      continue;
    }
    if (
      params?.polling_unit_code &&
      report.polling_unit_code !== params.polling_unit_code
    ) {
      continue;
    }
    const inc = reportToIncident.get(report.id);
    const dedupKey = `alert::${inc?.incident_key ?? alert.report_id}`;
    const candidate: PublicAlert = {
      id: alert.id,
      report_id: alert.report_id,
      polling_unit_name: report.polling_unit_name,
      polling_unit_code: report.polling_unit_code,
      lga: report.lga,
      state: report.state,
      category: report.category,
      severity: inc?.severity ?? report.severity,
      alert_type: "alert",
      lang,
      text: alert.translations[lang],
      audio_url: alert.audio_urls[lang],
      witness_count: inc?.witness_count ?? 0,
      witnessed_by_me: inc?.witnessed_by_me ?? false,
      report_count: inc?.report_count ?? 1,
      confirmed_count: inc?.confirmed_count ?? 1,
      danger_level: inc?.danger_level ?? "Low",
      confirmed_at: inc?.confirmed_at ?? null,
      created_at: alert.created_at,
    };
    const prev = deduped.get(dedupKey);
    if (!prev || candidate.created_at >= prev.created_at) {
      deduped.set(dedupKey, candidate);
    }
  }

  for (const ac of store.allClears) {
    const report = store.reports.find((r) => r.id === ac.report_id);
    if (!report) continue;
    if (
      params?.lga &&
      report.lga.toLowerCase() !== params.lga.trim().toLowerCase()
    ) {
      continue;
    }
    if (
      params?.polling_unit_code &&
      report.polling_unit_code !== params.polling_unit_code
    ) {
      continue;
    }
    const inc = reportToIncident.get(report.id);
    const dedupKey = `all_clear::${inc?.incident_key ?? ac.report_id}`;
    const candidate: PublicAlert = {
      id: ac.id,
      report_id: ac.report_id,
      polling_unit_name: report.polling_unit_name,
      polling_unit_code: report.polling_unit_code,
      lga: report.lga,
      state: report.state,
      category: report.category,
      severity: inc?.severity ?? report.severity,
      alert_type: "all_clear",
      lang,
      text: ac.translations[lang],
      audio_url: null,
      witness_count: inc?.witness_count ?? 0,
      witnessed_by_me: inc?.witnessed_by_me ?? false,
      report_count: inc?.report_count ?? 1,
      confirmed_count: inc?.confirmed_count ?? 1,
      danger_level: inc?.danger_level ?? "Low",
      confirmed_at: inc?.confirmed_at ?? null,
      created_at: ac.created_at,
    };
    const prev = deduped.get(dedupKey);
    if (!prev || candidate.created_at >= prev.created_at) {
      deduped.set(dedupKey, candidate);
    }
  }

  const publicAlerts = Array.from(deduped.values()).sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );

  return {
    items: publicAlerts,
    total: publicAlerts.length,
    lang,
  };
}

function toPublicCheckIn(ci: StoredCheckIn): ObserverCheckInRecord {
  return {
    id: ci.id,
    polling_unit_code: ci.polling_unit_code,
    polling_unit_name: ci.polling_unit_name,
    latitude: ci.latitude,
    longitude: ci.longitude,
    checked_in_at: ci.checked_in_at,
    checked_out_at: ci.checked_out_at,
    is_active: ci.is_active,
    audit_hash: ci.audit_hash ?? null,
  };
}

const ALL_GOOD_WINDOW_MS = 60 * 60 * 1000;

function recentAllGood(code: string): StoredAllGood[] {
  const since = Date.now() - ALL_GOOD_WINDOW_MS;
  return store.allGood.filter(
    (tap) =>
      tap.polling_unit_code === code && Date.parse(tap.created_at) > since,
  );
}

function summarizeAllGood(code: string): AllGoodSummary {
  const taps = recentAllGood(code);
  const count = (queue: QueueLevel) =>
    taps.filter((tap) => tap.queue === queue).length;
  return {
    total: taps.length,
    short: count("short"),
    medium: count("medium"),
    long: count("long"),
    latest_at: taps[taps.length - 1]?.created_at ?? null,
  };
}

export async function tapAllGood(
  body: AllGoodRequest,
  token: string,
): Promise<AllGoodResponse> {
  const user = requireAuth(token);
  const unit = SEED_POLLING_UNITS.find(
    (pu) => pu.code === body.polling_unit_code,
  );
  if (!unit) {
    throw new ApiError(404, "POLLING_UNIT_NOT_FOUND", "Polling unit not found.");
  }
  const previous = recentAllGood(unit.code).find((t) => t.user_id === user.id);
  if (previous) {
    const left =
      Date.parse(previous.created_at) + ALL_GOOD_WINDOW_MS - Date.now();
    const minutes = Math.max(1, Math.ceil(left / 60000));
    throw new ApiError(
      429,
      "ALL_GOOD_LIMIT",
      `You already tapped for this polling unit. Try again in ${minutes} minutes.`,
      { retry_after_minutes: minutes },
    );
  }
  const createdAt = new Date().toISOString();
  store.allGood.push({
    polling_unit_code: unit.code,
    queue: body.queue,
    user_id: user.id,
    created_at: createdAt,
  });
  persistStore();
  return {
    polling_unit_code: unit.code,
    polling_unit_name: unit.name,
    queue: body.queue,
    created_at: createdAt,
    all_good: summarizeAllGood(unit.code),
  };
}

export async function checkInObserver(
  body: ObserverCheckInRequest,
  token: string,
): Promise<ObserverCheckInRecord> {
  const user = requireAuth(token);
  if (user.role !== "observer") {
    throw new ApiError(
      403,
      "ROLE_NOT_ALLOWED",
      "Only an observer account can check in at a polling unit.",
    );
  }
  const hasLat = body.latitude !== undefined && body.latitude !== null;
  const hasLng = body.longitude !== undefined && body.longitude !== null;
  if (hasLat !== hasLng) {
    throw new ApiError(
      422,
      "VALIDATION_ERROR",
      "Both latitude and longitude must be provided together when sharing GPS.",
    );
  }
  const pu = SEED_POLLING_UNITS.find(
    (item) => item.code === body.polling_unit_code.trim(),
  );
  if (!pu) {
    throw new ApiError(404, "POLLING_UNIT_NOT_FOUND", "Polling unit not found.");
  }

  const now = new Date().toISOString();
  const active = store.checkIns.find(
    (ci) => ci.observer_id === user.id && ci.is_active,
  );
  if (active) {
    if (active.polling_unit_code === pu.code) {
      throw new ApiError(
        409,
        "ALREADY_CHECKED_IN",
        `You are already checked in at ${pu.name}.`,
      );
    }
    active.is_active = false;
    active.checked_out_at = now;
    await appendAuditLog(
      active.id,
      user.id,
      "OBSERVER_CHECKED_OUT",
      `unit=${active.polling_unit_code}|auto_checkout=true`,
    );
  }

  const ciId = nextUuid();
  const audit = await appendAuditLog(
    ciId,
    user.id,
    "OBSERVER_CHECKED_IN",
    `unit=${pu.code}`,
  );
  const created: StoredCheckIn = {
    id: ciId,
    observer_id: user.id,
    polling_unit_code: pu.code,
    polling_unit_name: pu.name,
    latitude: body.latitude ?? null,
    longitude: body.longitude ?? null,
    checked_in_at: now,
    checked_out_at: null,
    is_active: true,
    audit_hash: audit.hash,
  };
  store.checkIns.unshift(created);
  persistStore();
  return toPublicCheckIn(created);
}

export async function checkOutObserver(
  token: string,
): Promise<ObserverCheckInRecord> {
  const user = requireAuth(token);
  if (user.role !== "observer") {
    throw new ApiError(
      403,
      "ROLE_NOT_ALLOWED",
      "Only an observer account can check out.",
    );
  }
  const active = store.checkIns.find(
    (ci) => ci.observer_id === user.id && ci.is_active,
  );
  if (!active) {
    throw new ApiError(
      409,
      "NOT_CHECKED_IN",
      "You are not currently checked in at any polling unit.",
    );
  }
  active.is_active = false;
  active.checked_out_at = new Date().toISOString();
  const audit = await appendAuditLog(
    active.id,
    user.id,
    "OBSERVER_CHECKED_OUT",
    `unit=${active.polling_unit_code}|auto_checkout=false`,
  );
  active.audit_hash = audit.hash;
  persistStore();
  return toPublicCheckIn(active);
}

export async function getMyObserverCheckIn(
  token: string,
): Promise<ObserverCheckInStatusResponse> {
  const user = requireAuth(token);
  if (user.role !== "observer") {
    throw new ApiError(
      403,
      "ROLE_NOT_ALLOWED",
      "Only an observer account has check-in status.",
    );
  }
  const history = store.checkIns
    .filter((ci) => ci.observer_id === user.id)
    .map(toPublicCheckIn);
  const active = history.find((ci) => ci.is_active) ?? null;
  return { active, history };
}

export async function toggleWitness(
  id: string,
  token: string,
): Promise<{
  report_id: string;
  witness_count: number;
  witnessed_by_me: boolean;
  audit_hash: string;
}> {
  const user = requireAuth(token);
  const report = store.reports.find((r) => r.id === id);
  if (!report) {
    throw new ApiError(404, "REPORT_NOT_FOUND", "Report not found.");
  }
  if (report.status === "rejected" || report.status === "rejection_pending_review") {
    throw new ApiError(
      409,
      "INVALID_STATUS_TRANSITION",
      "Witness reports cannot be added to rejected reports.",
    );
  }
  const idx = store.witnesses.findIndex(
    (w) => w.report_id === id && w.user_id === user.id,
  );
  let witnessed_by_me = false;
  if (idx >= 0) {
    store.witnesses.splice(idx, 1);
  } else {
    store.witnesses.push({ report_id: id, user_id: user.id });
    witnessed_by_me = true;
  }
  const witness_count = store.witnesses.filter((w) => w.report_id === id).length;
  const audit = await appendAuditLog(
    id,
    user.id,
    witnessed_by_me ? "WITNESS_ADDED" : "WITNESS_REMOVED",
    `witness_count=${witness_count}`,
  );
  persistStore();
  return {
    report_id: id,
    witness_count,
    witnessed_by_me,
    audit_hash: audit.hash,
  };
}

function mockDangerLevel(confirmedCount: number): DangerLevel {
  if (confirmedCount <= 0) return "Unconfirmed";
  if (confirmedCount === 1) return "Low";
  if (confirmedCount === 2) return "Medium";
  if (confirmedCount === 3) return "High";
  return "Critical";
}

/** The same rule as the server: the first confirmation, or null */
function firstConfirmedAt(reportIds: string[]): string | null {
  return (
    store.confirmations
      .filter((c) => reportIds.includes(c.report_id))
      .map((c) => c.created_at)
      .sort()[0] ?? null
  );
}

export async function getIncidents(params?: {
  status?: ReportStatus;
  severity?: Severity;
  category?: ProblemCategory;
  lga?: string;
  polling_unit_code?: string;
}): Promise<IncidentListResponse> {
  const twoHoursMs = 2 * 60 * 60 * 1000;
  const sevRank: Record<Severity, number> = {
    low: 1,
    medium: 2,
    high: 3,
    critical: 4,
  };
  const statusRank: Record<ReportStatus, number> = {
    rejected: 0,
    rejection_pending_review: 1,
    reported: 2,
    confirmed: 3,
    alerted: 4,
  };

  const candidates = store.reports
    .filter((r) => {
      if (params?.status === "rejected" || params?.status === "rejection_pending_review") {
        return r.status === params.status;
      }
      if (r.status === "rejected" || r.status === "rejection_pending_review") {
        return false;
      }
      if (params?.category && r.category !== params.category) return false;
      if (params?.lga && r.lga.toLowerCase() !== params.lga.trim().toLowerCase()) {
        return false;
      }
      if (params?.polling_unit_code && r.polling_unit_code !== params.polling_unit_code) {
        return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const clusters: ReportSummary[][] = [];
  const latestByPair = new Map<string, ReportSummary[]>();
  for (const rep of candidates) {
    const pair = `${rep.polling_unit_code}::${rep.category}`;
    const existing = latestByPair.get(pair);
    if (existing) {
      const prevMs = Date.parse(existing[existing.length - 1].created_at);
      const curMs = Date.parse(rep.created_at);
      if (curMs - prevMs <= twoHoursMs) {
        existing.push(rep);
        continue;
      }
    }
    const group = [rep];
    clusters.push(group);
    latestByPair.set(pair, group);
  }

  const demoViewerId = "22222222-0000-4000-8000-000000000001";
  const pairCounter = new Map<string, number>();
  const items: IncidentSummary[] = [];

  for (const cluster of clusters) {
    const first = cluster[0];
    const last = cluster[cluster.length - 1];
    const pair = `${first.polling_unit_code}::${first.category}`;
    const idx = (pairCounter.get(pair) ?? 0) + 1;
    pairCounter.set(pair, idx);

    const representative = cluster
      .slice()
      .sort(
        (a, b) =>
          statusRank[b.status] - statusRank[a.status] ||
          b.created_at.localeCompare(a.created_at),
      )[0];
    const topSeverity = cluster
      .slice()
      .sort((a, b) => sevRank[b.severity] - sevRank[a.severity])[0].severity;

    const reportIds = cluster.map((r) => r.id);
    const confirmedCount = store.confirmations.filter((c) =>
      reportIds.includes(c.report_id),
    ).length;
    const distinctWitnesses = new Set(
      store.witnesses
        .filter((w) => reportIds.includes(w.report_id))
        .map((w) => w.user_id),
    );

    const inc: IncidentSummary = {
      incident_key: `${pair}::${idx}`,
      primary_report_id: representative.id,
      report_ids: reportIds,
      polling_unit_name: representative.polling_unit_name,
      polling_unit_code: representative.polling_unit_code,
      lga: representative.lga,
      state: representative.state,
      latitude: representative.latitude,
      longitude: representative.longitude,
      category: representative.category,
      severity: topSeverity,
      status: representative.status,
      what_happened: representative.what_happened,
      photo_url: representative.photo_url,
      voice_url: toPublicReport(representative).voice_url,
      is_demo: representative.is_demo,
      report_count: cluster.length,
      confirmed_count: confirmedCount,
      danger_level: mockDangerLevel(confirmedCount),
      witness_count: distinctWitnesses.size,
      witnessed_by_me: distinctWitnesses.has(demoViewerId),
      notice_check_status: representative.notice_check_status,
      // A report sent after the All-Clear means the problem is open again
      has_all_clear: cluster.some((r) =>
        store.allClears.some(
          (ac) =>
            ac.report_id === r.id &&
            Date.parse(ac.created_at) >= Date.parse(last.created_at),
        ),
      ),
      confirmed_at: firstConfirmedAt(reportIds),
      first_reported_at: first.created_at,
      last_reported_at: last.created_at,
    };

    if (params?.status && inc.status !== params.status) continue;
    if (params?.severity && inc.severity !== params.severity) continue;
    items.push(inc);
  }

  items.sort((a, b) => b.last_reported_at.localeCompare(a.last_reported_at));
  return { items, total: items.length };
}
