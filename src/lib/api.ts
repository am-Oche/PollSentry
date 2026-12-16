import * as mockApi from '@/mocks/api'
import { useDemoStore } from '@/stores/demo-store'
import { getDeviceId } from '@/lib/device-id'

/**
 * Real PollSentry API client matching openapi.yaml.
 * Calls the FastAPI backend at VITE_API_URL (default http://127.0.0.1:8000).
 * When Demo Mode is ON, routes strictly to /demo/* endpoints (falling back to
 * src/mocks/api.ts only when the backend server is unreachable).
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '')

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`
}

export type Role = 'voter' | 'observer' | 'admin'

export type ProblemCategory =
  | 'vote_buying'
  | 'violence_intimidation'
  | 'missing_materials'
  | 'late_start'
  | 'fake_inec_notice'
  | 'other'

export type Severity = 'low' | 'medium' | 'high' | 'critical'

export type ReportStatus =
  | 'reported'
  | 'confirmed'
  | 'alerted'
  | 'rejection_pending_review'
  | 'rejected'

export type AlertLang = 'pcm' | 'ha' | 'yo' | 'ig' | 'en'

export type NoticeCheckResult = 'matched' | 'unverified'

export type AuditAction =
  | 'REPORT_CREATED'
  | 'REPORT_CONFIRMED'
  | 'REPORT_REJECTED'
  | 'REPORT_WITHDRAWN'
  | 'NOTICE_CHECKED'
  | 'ALERT_SENT'
  | 'ALL_CLEAR_SENT'
  | 'WITNESS_ADDED'
  | 'WITNESS_REMOVED'
  | 'OBSERVER_CHECKED_IN'
  | 'OBSERVER_CHECKED_OUT'
  | 'EVIDENCE_EXPORTED'
  | 'OBSERVER_APPROVED'
  | 'OBSERVER_DECLINED'

export interface ErrorResponse {
  code: string
  message: string
  details?: Record<string, unknown> | null
}

export class ApiError extends Error {
  status: number
  code: string
  details: Record<string, unknown> | null

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> | null = null
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export interface HealthResponse {
  ok: boolean
}

/** Only a team admin can turn 'pending' into 'approved' */
export type ObserverStatus = 'none' | 'pending' | 'approved' | 'declined'

export interface ObserverRequest {
  user_id: string
  email: string
  full_name: string | null
  polling_unit_code: string | null
  observer_status: ObserverStatus
  created_at: string
}

export interface User {
  id: string
  email: string
  /** Only ever sent to the account owner */
  full_name?: string | null
  role: Role
  polling_unit_code: string | null
  observer_status?: ObserverStatus
  created_at: string
}

export interface SignupRequest {
  email: string
  password: string
  full_name?: string | null
  role?: Role
  polling_unit_code?: string | null
}

export interface LoginRequest {
  email: string
  password: string
}

export interface AuthResponse {
  access_token: string
  token_type: 'bearer'
  user: User
}

export type QueueLevel = 'short' | 'medium' | 'long'

/** "All good here" taps in the last hour. Counts only, never who tapped. */
export interface AllGoodSummary {
  total: number
  short: number
  medium: number
  long: number
  latest_at: string | null
}

export interface AllGoodRequest {
  polling_unit_code: string
  queue: QueueLevel
}

export interface AllGoodResponse extends AllGoodRequest {
  polling_unit_name: string
  created_at: string
  all_good: AllGoodSummary
}

export interface PollingUnit {
  id: string
  name: string
  code: string
  lga: string
  state: string
  latitude: number
  longitude: number
  distance_km?: number | null
  observer_present?: boolean
  observer_checked_in_at?: string | null
  all_good?: AllGoodSummary
}

export interface PollingUnitListResponse {
  items: PollingUnit[]
  total: number
}

export interface ObserverCheckInRequest {
  polling_unit_code: string
  latitude?: number | null
  longitude?: number | null
}

export interface ObserverCheckInRecord {
  id: string
  polling_unit_code: string
  polling_unit_name: string
  latitude: number | null
  longitude: number | null
  checked_in_at: string
  checked_out_at: string | null
  is_active: boolean
  audit_hash?: string | null
}

export interface ObserverCheckInStatusResponse {
  active: ObserverCheckInRecord | null
  history: ObserverCheckInRecord[]
}

export interface AdminObserverCheckInRecord extends ObserverCheckInRecord {
  observer_id: string
  observer_email: string
}

export interface AdminObserverCheckInListResponse {
  items: AdminObserverCheckInRecord[]
  total: number
}

export interface MapPin {
  latitude: number
  longitude: number
  status: ReportStatus
  severity: Severity
}

export interface ReportMedia {
  id: string
  file_type: 'photo' | 'video' | 'voice'
  playback_url: string
  sha256: string | null
  created_at: string
}

export interface PhotoVerify {
  report_id: string
  photo_sha256: string
  blur_status:
    | 'faces_blurred'
    | 'one_face_unblurred'
    | 'no_face_blurred'
    | 'not_processed'
  faces_blurred_count: number
  gps_stripped: boolean
  public_can_see_photo: boolean
  uploaded_at: string
  polling_unit_name: string
  polling_unit_code: string
  category: ProblemCategory
  is_demo: boolean
}

export interface ReportSummary {
  id: string
  reporter_id: string | null
  is_anonymous?: boolean
  polling_unit_name: string
  polling_unit_code: string
  lga: string
  state: string
  latitude: number
  longitude: number
  what_happened: string
  category: ProblemCategory
  severity: Severity
  status: ReportStatus
  rejection_reason?: string | null
  photo_sha256: string | null
  photo_url: string | null
  video_url: string | null
  voice_url: string | null
  is_demo?: boolean
  has_all_clear?: boolean
  confirmation_count: number
  /** First observer confirmation. Null while nobody has confirmed. */
  confirmed_at?: string | null
  witness_count?: number
  witnessed_by_me?: boolean
  notice_check_status: 'not_run' | NoticeCheckResult
  created_at: string
}

export interface CreateReportRequest {
  polling_unit_name: string
  polling_unit_code: string
  latitude: number
  longitude: number
  what_happened: string
  category: ProblemCategory
  severity: Severity
  photo?: File | Blob | null
  video?: File | Blob | null
  voice?: File | Blob | null
  is_anonymous?: boolean
}

export interface CreateReportResponse {
  report: ReportSummary
  pin: MapPin
  /** Shown once to the reporter. The server keeps only its hash. */
  withdraw_code: string
}

export interface WithdrawReportResponse {
  report_id: string
  status: 'withdrawn'
  audit_hash: string
}

export interface ReportListResponse {
  items: ReportSummary[]
  total: number
}

export interface AdminReportListResponse {
  items: ReportSummary[]
  total: number
  status_counts: Record<string, number>
}

export interface Confirmation {
  id: string
  report_id: string
  confirmer_id: string | null
  note: string | null
  created_at: string
}

export interface ConfirmReportRequest {
  note?: string | null
}

export interface ConfirmReportResponse {
  report_id: string
  status: ReportStatus
  confirmation: Confirmation
  audit_hash: string
}

export interface RejectReportRequest {
  reason: string
}

export interface RejectReportResponse {
  report_id: string
  status: 'rejected'
  reason: string
  rejected_by: string
  audit_hash: string
}

export interface NoticeCheckRequest {
  text_override?: string | null
}

export interface NoticeCheckResponse {
  id: string
  report_id: string
  result: NoticeCheckResult
  notice_id: string | null
  notice_title: string | null
  source_url: string | null
  source_domain?: string | null
  audit_hash?: string | null
  checked_at: string
}

export interface CreateAlertRequest {
  action_guidance?: string | null
}

export interface AlertTranslations {
  pcm: string
  ha: string
  yo: string
  ig: string
  en: string
}

export interface AlertAudioUrls {
  pcm: string | null
  ha: string | null
  yo: string | null
  ig: string | null
  en: string | null
}

export interface AlertRecord {
  id: string
  report_id: string
  status: ReportStatus
  translations: AlertTranslations
  audio_urls: AlertAudioUrls
  created_at: string
}

export interface AllClearRecord {
  id: string
  report_id: string
  sent_by_observer_id: string | null
  translations: AlertTranslations
  created_at: string
  audit_hash: string
}

export interface PublicAlert {
  id: string
  report_id: string
  polling_unit_name: string
  polling_unit_code: string
  lga: string
  state: string
  category: ProblemCategory
  severity: Severity
  alert_type?: 'alert' | 'all_clear'
  lang: AlertLang
  text: string
  audio_url: string | null
  witness_count?: number
  witnessed_by_me?: boolean
  report_count?: number
  confirmed_count?: number
  danger_level?: DangerLevel
  /** First observer confirmation. Null while nobody has confirmed. */
  confirmed_at?: string | null
  created_at: string
}

export type DangerLevel = 'Unconfirmed' | 'Low' | 'Medium' | 'High' | 'Critical'

export interface IncidentSummary {
  incident_key: string
  primary_report_id: string
  report_ids: string[]
  polling_unit_name: string
  polling_unit_code: string
  lga: string
  state: string
  latitude: number
  longitude: number
  category: ProblemCategory
  severity: Severity
  status: ReportStatus
  what_happened: string
  photo_url?: string | null
  voice_url?: string | null
  is_demo?: boolean
  report_count: number
  confirmed_count: number
  danger_level: DangerLevel
  witness_count: number
  witnessed_by_me: boolean
  notice_check_status: 'not_run' | NoticeCheckResult
  has_all_clear: boolean
  /** First observer confirmation. Null while nobody has confirmed. */
  confirmed_at?: string | null
  first_reported_at: string
  last_reported_at: string
}

export interface IncidentListResponse {
  items: IncidentSummary[]
  total: number
}

export type FollowStatus =
  | 'waiting_confirmation'
  | 'confirmed'
  | 'alert_sent'
  | 'all_clear'
  | 'rejected'
  | 'withdrawn'

export type FollowStepKey =
  | 'received'
  | 'waiting_confirmation'
  | 'confirmed'
  | 'alert_sent'
  | 'all_clear'

export type FollowStepState = 'done' | 'current' | 'todo'

export interface FollowLabels {
  en: string
  pcm: string
  ha: string
  yo: string
  ig: string
}

export interface FollowStep {
  key: FollowStepKey
  state: FollowStepState
  labels: FollowLabels
}

export interface MyReportStatus {
  report_id: string
  polling_unit_name: string
  polling_unit_code: string
  status: FollowStatus
  status_label: FollowLabels
  steps: FollowStep[]
  labels_draft: boolean
  share_text: string
  is_demo: boolean
  /** First observer confirmation. Null while nobody has confirmed. */
  confirmed_at?: string | null
  created_at: string
}

/** Server-owned step order; the client only renders what the API returns. */
export const FOLLOW_STEP_ORDER: FollowStepKey[] = [
  'received',
  'waiting_confirmation',
  'confirmed',
  'alert_sent',
  'all_clear',
]

export function followLabel(labels: FollowLabels, lang: 'en' | 'pcm'): string {
  return lang === 'pcm' ? labels.pcm : labels.en
}

export interface AlertListResponse {
  items: PublicAlert[]
  total: number
  lang: AlertLang
}

export interface AuditLogEntry {
  id: string
  report_id: string
  actor_id: string | null
  action: AuditAction
  previous_hash: string
  hash: string
  created_at: string
}

export interface ReportDetail {
  report: ReportSummary
  confirmations: Confirmation[]
  notice_check: NoticeCheckResponse | null
  alert: AlertRecord | null
  all_clear?: AllClearRecord | null
  media: ReportMedia[]
  audit_log: AuditLogEntry[]
}

export interface AuditIntegrityOut {
  status: 'VALID' | 'COMPROMISED'
  checked_count: number
  head_hash: string | null
  broken_entry_id: string | null
}

export interface EvidencePackOut {
  exported_at: string
  exported_by: string
  report: ReportSummary
  confirmations: Confirmation[]
  notice_check: NoticeCheckResponse | null
  alert: AlertRecord | null
  all_clear?: AllClearRecord | null
  media: ReportMedia[]
  audit_log: AuditLogEntry[]
  audit_chain_integrity: AuditIntegrityOut
}

export interface DemoResetResponse {
  ok: boolean
  reports_seeded: number
  alerts_seeded: number
  demo_voter: User
  demo_observer: User
}

export interface WitnessToggleResponse {
  report_id: string
  witness_count: number
  witnessed_by_me: boolean
  audit_hash: string
}

export function formatWitnessLabel(
  count: number,
  lang: 'en' | 'pcm' = 'en'
): string {
  if (lang === 'pcm') {
    return count === 1 ? '1 person see am too' : `${count} people see am too`
  }
  return count === 1 ? '1 person saw this too' : `${count} people saw this too`
}

export function formatReportCount(
  count: number,
  lang: 'en' | 'pcm' = 'en'
): string {
  if (lang === 'pcm') {
    return count === 1 ? '1 report' : `${count} reports`
  }
  return count === 1 ? '1 report' : `${count} reports`
}

function buildQuery(
  params?: Record<string, string | number | undefined | null>
): string {
  if (!params) return ''
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v))
    }
  }
  const encoded = qs.toString()
  return encoded ? `?${encoded}` : ''
}

async function request<T>(
  path: string,
  options: {
    method?: string
    token?: string | null
    json?: unknown
    formData?: FormData
    /** Send this phone's random id, so one person cannot act with two accounts */
    withDevice?: boolean
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {}
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`
  }

  if (options.withDevice) headers['X-Device-Id'] = getDeviceId()

  let body: BodyInit | undefined
  if (options.formData) {
    body = options.formData
  } else if (options.json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.json)
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body,
  })

  if (!res.ok) {
    let errData: Partial<ErrorResponse> = {}
    try {
      errData = (await res.json()) as Partial<ErrorResponse>
    } catch {
      // non-JSON error body
    }
    throw new ApiError(
      res.status,
      errData.code || 'HTTP_ERROR',
      errData.message || `Request failed (${res.status})`,
      errData.details ?? null
    )
  }

  return (await res.json()) as T
}

export async function healthCheck(): Promise<HealthResponse> {
  return request<HealthResponse>('/health')
}

export async function signup(body: SignupRequest): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/signup', {
    method: 'POST',
    json: body,
    withDevice: true,
  })
}

export async function login(body: LoginRequest): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    json: body,
    withDevice: true,
  })
}

export async function getMe(token: string): Promise<User> {
  return request<User>('/auth/me', { token })
}

export async function updateMyName(
  full_name: string,
  token: string
): Promise<User> {
  return request<User>('/auth/me', {
    method: 'PATCH',
    token,
    json: { full_name },
  })
}

export async function saveMyUnit(
  polling_unit_code: string,
  token: string
): Promise<User> {
  return request<User>('/auth/me', {
    method: 'PATCH',
    token,
    json: { polling_unit_code },
  })
}

/** The server asks Supabase to email 6 numbers. Also used to send them again. */
export async function sendEmailCode(email: string): Promise<{ ok: boolean }> {
  return request('/auth/email-code/send', { method: 'POST', json: { email } })
}

export async function verifyEmailCode(
  email: string,
  code: string
): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/email-code/verify', {
    method: 'POST',
    json: { email, code },
    withDevice: true,
  })
}

function isDemoActive(): boolean {
  return useDemoStore.getState().enabled
}

async function withDemoFallback<T>(
  backendFn: () => Promise<T>,
  mockFn: () => Promise<T>
): Promise<T> {
  try {
    const res = await backendFn()
    useDemoStore.getState().setUsingLocalFallback(false)
    return res
  } catch (err) {
    // Preserve real domain/validation errors from backend; fall back only when unreachable
    if (err instanceof ApiError && err.status !== 404 && err.status < 500) {
      throw err
    }
    useDemoStore.getState().setUsingLocalFallback(true)
    return mockFn()
  }
}

export async function resetDemo(): Promise<DemoResetResponse> {
  return withDemoFallback(
    () => request<DemoResetResponse>('/demo/reset', { method: 'POST' }),
    async () => {
      mockApi.resetMockStore()
      const reports = await mockApi.getReports()
      const alerts = await mockApi.getAlerts({ lang: 'pcm' })
      return {
        ok: true,
        reports_seeded: reports.total,
        alerts_seeded: alerts.total,
        demo_voter: {
          id: '22222222-0000-4000-8000-000000000001',
          email: 'demo-voter@pollsentry.ng',
          role: 'voter',
          polling_unit_code: 'FCT/AMAC/01/001',
          created_at: '2026-12-03T07:30:00Z',
        },
        demo_observer: {
          id: '22222222-0000-4000-8000-000000000002',
          email: 'demo-observer@pollsentry.ng',
          role: 'observer',
          polling_unit_code: 'FCT/AMAC/02/004',
          created_at: '2026-12-03T07:35:00Z',
        },
      }
    }
  )
}

export async function getPollingUnits(params?: {
  q?: string
  lat?: number
  lng?: number
  limit?: number
}): Promise<PollingUnitListResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<PollingUnitListResponse>(
          `/demo/polling-units${buildQuery(params)}`
        ),
      () => mockApi.getPollingUnits(params)
    )
  }
  return request<PollingUnitListResponse>(`/polling-units${buildQuery(params)}`)
}

export async function createReport(
  body: CreateReportRequest,
  token?: string | null
): Promise<CreateReportResponse> {
  const fd = new FormData()
  fd.set('polling_unit_name', body.polling_unit_name)
  fd.set('polling_unit_code', body.polling_unit_code)
  fd.set('latitude', String(body.latitude))
  fd.set('longitude', String(body.longitude))
  fd.set('what_happened', body.what_happened)
  fd.set('category', body.category)
  fd.set('severity', body.severity)
  fd.set('is_anonymous', String(body.is_anonymous ?? false))
  if (body.photo) fd.set('photo', body.photo, 'photo.jpg')
  if (body.video) fd.set('video', body.video, 'video.mp4')
  if (body.voice) fd.set('voice', body.voice, 'voice.webm')

  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<CreateReportResponse>('/demo/reports', {
          method: 'POST',
          formData: fd,
        }),
      () =>
        mockApi.createReport(
          body as mockApi.CreateReportRequest,
          mockApi.DEMO_VOTER_TOKEN
        ) as unknown as Promise<CreateReportResponse>
    )
  }

  return request<CreateReportResponse>('/reports', {
    method: 'POST',
    token,
    formData: fd,
  })
}

/** The private code is the permission, so no token is sent. */
export async function withdrawReport(
  code: string
): Promise<WithdrawReportResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<WithdrawReportResponse>('/demo/reports/withdraw', {
          method: 'POST',
          json: { code },
        }),
      () => mockApi.withdrawReport(code)
    )
  }
  return request<WithdrawReportResponse>('/reports/withdraw', {
    method: 'POST',
    json: { code },
  })
}

export async function getReports(
  params?: {
    status?: ReportStatus
    severity?: Severity
    category?: ProblemCategory
    lga?: string
    polling_unit_code?: string
  },
  token?: string | null
): Promise<ReportListResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () => request<ReportListResponse>(`/demo/reports${buildQuery(params)}`),
      () =>
        mockApi.getReports(
          params as Parameters<typeof mockApi.getReports>[0]
        ) as unknown as Promise<ReportListResponse>
    )
  }
  return request<ReportListResponse>(`/reports${buildQuery(params)}`, { token })
}

export async function getReportById(
  id: string,
  token?: string | null
): Promise<ReportDetail> {
  if (isDemoActive()) {
    return withDemoFallback(
      () => request<ReportDetail>(`/demo/reports/${encodeURIComponent(id)}`),
      () => mockApi.getReportById(id) as unknown as Promise<ReportDetail>
    )
  }
  return request<ReportDetail>(`/reports/${encodeURIComponent(id)}`, { token })
}

/** Stored photo facts. No mock fallback: the app must never invent a hash or status. */
export async function getPhotoVerify(
  id: string,
  token?: string | null
): Promise<PhotoVerify> {
  const path = `/reports/${encodeURIComponent(id)}/photo-verify`
  return isDemoActive()
    ? request<PhotoVerify>(`/demo${path}`)
    : request<PhotoVerify>(path, { token })
}

export async function confirmReport(
  id: string,
  body: ConfirmReportRequest | undefined,
  token?: string | null
): Promise<ConfirmReportResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<ConfirmReportResponse>(
          `/demo/reports/${encodeURIComponent(id)}/confirm`,
          { method: 'POST', json: body ?? {} }
        ),
      () =>
        mockApi.confirmReport(
          id,
          body,
          mockApi.DEMO_OBSERVER_TOKEN
        ) as unknown as Promise<ConfirmReportResponse>
    )
  }
  return request<ConfirmReportResponse>(
    `/reports/${encodeURIComponent(id)}/confirm`,
    { method: 'POST', token, json: body ?? {}, withDevice: true }
  )
}

export async function rejectReport(
  id: string,
  body: RejectReportRequest,
  token?: string | null
): Promise<RejectReportResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<RejectReportResponse>(
          `/demo/reports/${encodeURIComponent(id)}/reject`,
          { method: 'POST', json: body }
        ),
      () =>
        mockApi.rejectReport(
          id,
          body,
          mockApi.DEMO_OBSERVER_TOKEN
        ) as unknown as Promise<RejectReportResponse>
    )
  }
  return request<RejectReportResponse>(
    `/reports/${encodeURIComponent(id)}/reject`,
    { method: 'POST', token, json: body, withDevice: true }
  )
}

export async function runNoticeCheck(
  id: string,
  body: NoticeCheckRequest | undefined,
  token?: string | null
): Promise<NoticeCheckResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<NoticeCheckResponse>(
          `/demo/reports/${encodeURIComponent(id)}/notice-check`,
          { method: 'POST', json: body ?? {} }
        ),
      () =>
        mockApi.runNoticeCheck(
          id,
          body,
          mockApi.DEMO_OBSERVER_TOKEN
        ) as unknown as Promise<NoticeCheckResponse>
    )
  }
  return request<NoticeCheckResponse>(
    `/reports/${encodeURIComponent(id)}/notice-check`,
    { method: 'POST', token, json: body ?? {} }
  )
}

export async function createAlert(
  id: string,
  body: CreateAlertRequest | undefined,
  token?: string | null
): Promise<AlertRecord> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<AlertRecord>(`/demo/reports/${encodeURIComponent(id)}/alert`, {
          method: 'POST',
          json: body ?? {},
        }),
      () =>
        mockApi.createAlert(
          id,
          body,
          mockApi.DEMO_OBSERVER_TOKEN
        ) as unknown as Promise<AlertRecord>
    )
  }
  return request<AlertRecord>(`/reports/${encodeURIComponent(id)}/alert`, {
    method: 'POST',
    token,
    json: body ?? {},
  })
}

export async function sendAllClear(
  id: string,
  token?: string | null
): Promise<AllClearRecord> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<AllClearRecord>(
          `/demo/reports/${encodeURIComponent(id)}/all-clear`,
          { method: 'POST' }
        ),
      () =>
        mockApi.sendAllClear(
          id,
          mockApi.DEMO_OBSERVER_TOKEN
        ) as unknown as Promise<AllClearRecord>
    )
  }
  return request<AllClearRecord>(
    `/reports/${encodeURIComponent(id)}/all-clear`,
    {
      method: 'POST',
      token,
      withDevice: true,
    }
  )
}

export async function getAlerts(
  params?: {
    lang?: AlertLang | string
    lga?: string
    polling_unit_code?: string
  },
  token?: string | null
): Promise<AlertListResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () => request<AlertListResponse>(`/demo/alerts${buildQuery(params)}`),
      () => mockApi.getAlerts(params) as unknown as Promise<AlertListResponse>
    )
  }
  return request<AlertListResponse>(`/alerts${buildQuery(params)}`, { token })
}

export async function toggleWitness(
  reportId: string,
  token?: string | null
): Promise<WitnessToggleResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<WitnessToggleResponse>(
          `/demo/reports/${encodeURIComponent(reportId)}/witness`,
          { method: 'POST' }
        ),
      () =>
        mockApi.toggleWitness(
          reportId,
          mockApi.DEMO_VOTER_TOKEN
        ) as unknown as Promise<WitnessToggleResponse>
    )
  }
  return request<WitnessToggleResponse>(
    `/reports/${encodeURIComponent(reportId)}/witness`,
    { method: 'POST', token }
  )
}

export async function getAdminReports(
  params: {
    status?: ReportStatus
    severity?: Severity
    category?: ProblemCategory
    lga?: string
    polling_unit_code?: string
  },
  token: string
): Promise<AdminReportListResponse> {
  // Demo admin only ever sees demo rows. The real admin endpoint is not called.
  if (isDemoActive()) {
    const { items, total } = await getReports(params)
    const status_counts: Record<string, number> = {}
    for (const { status } of items) {
      status_counts[status] = (status_counts[status] ?? 0) + 1
    }
    return { items, total, status_counts }
  }
  return request<AdminReportListResponse>(
    `/admin/reports${buildQuery(params)}`,
    { token }
  )
}

export async function exportEvidencePack(
  id: string,
  token: string
): Promise<EvidencePackOut> {
  return request<EvidencePackOut>(
    `/reports/${encodeURIComponent(id)}/evidence-pack`,
    { token }
  )
}

export async function tapAllGood(
  body: AllGoodRequest,
  token?: string | null
): Promise<AllGoodResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<AllGoodResponse>('/demo/all-good', {
          method: 'POST',
          json: body,
        }),
      () => mockApi.tapAllGood(body, mockApi.DEMO_VOTER_TOKEN)
    )
  }
  return request<AllGoodResponse>('/all-good', {
    method: 'POST',
    token,
    json: body,
  })
}

export async function checkInObserver(
  body: ObserverCheckInRequest,
  token?: string | null
): Promise<ObserverCheckInRecord> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<ObserverCheckInRecord>('/demo/observer-checkins/check-in', {
          method: 'POST',
          json: body,
        }),
      () =>
        mockApi.checkInObserver(
          body,
          mockApi.DEMO_OBSERVER_TOKEN
        ) as unknown as Promise<ObserverCheckInRecord>
    )
  }
  return request<ObserverCheckInRecord>('/observer-checkins/check-in', {
    method: 'POST',
    token,
    json: body,
  })
}

export async function checkOutObserver(
  token?: string | null
): Promise<ObserverCheckInRecord> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<ObserverCheckInRecord>('/demo/observer-checkins/check-out', {
          method: 'POST',
        }),
      () =>
        mockApi.checkOutObserver(
          mockApi.DEMO_OBSERVER_TOKEN
        ) as unknown as Promise<ObserverCheckInRecord>
    )
  }
  return request<ObserverCheckInRecord>('/observer-checkins/check-out', {
    method: 'POST',
    token,
  })
}

export async function getMyObserverCheckIn(
  token?: string | null
): Promise<ObserverCheckInStatusResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<ObserverCheckInStatusResponse>('/demo/observer-checkins/me'),
      () =>
        mockApi.getMyObserverCheckIn(
          mockApi.DEMO_OBSERVER_TOKEN
        ) as unknown as Promise<ObserverCheckInStatusResponse>
    )
  }
  return request<ObserverCheckInStatusResponse>('/observer-checkins/me', {
    token,
  })
}

export async function getAdminObserverCheckins(
  token: string
): Promise<AdminObserverCheckInListResponse> {
  return request<AdminObserverCheckInListResponse>('/admin/observer-checkins', {
    token,
  })
}

export async function requestObserverAccess(token: string): Promise<User> {
  return request<User>('/auth/observer-request', { method: 'POST', token })
}

export async function getAdminObservers(
  token: string
): Promise<{ items: ObserverRequest[]; total: number }> {
  return request('/admin/observers', { token })
}

export async function setObserverAccess(
  userId: string,
  decision: 'approve' | 'decline',
  token: string
): Promise<ObserverRequest> {
  return request<ObserverRequest>(
    `/admin/observers/${encodeURIComponent(userId)}/access`,
    { method: 'PATCH', token, json: { decision } }
  )
}

export async function getIncidents(
  params?: {
    status?: ReportStatus
    severity?: Severity
    category?: ProblemCategory
    lga?: string
    polling_unit_code?: string
  },
  token?: string | null
): Promise<IncidentListResponse> {
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<IncidentListResponse>(`/demo/incidents${buildQuery(params)}`),
      () =>
        mockApi.getIncidents(
          params as Parameters<typeof mockApi.getIncidents>[0]
        ) as unknown as Promise<IncidentListResponse>
    )
  }
  return request<IncidentListResponse>(`/incidents${buildQuery(params)}`, {
    token,
  })
}

export async function getMyReportStatus(
  id: string,
  lang?: AlertLang,
  token?: string | null
): Promise<MyReportStatus> {
  const qs = lang ? `?lang=${lang}` : ''
  if (isDemoActive()) {
    return withDemoFallback(
      () =>
        request<MyReportStatus>(
          `/demo/reports/${encodeURIComponent(id)}/status${qs}`
        ),
      () =>
        mockApi.getMyReportStatus(
          id,
          lang
        ) as unknown as Promise<MyReportStatus>
    )
  }
  return request<MyReportStatus>(
    `/reports/${encodeURIComponent(id)}/status${qs}`,
    { token }
  )
}
