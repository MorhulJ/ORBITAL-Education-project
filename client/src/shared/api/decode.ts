import {
  PROBLEM_CODES,
  type ApiError,
  type AuthRole,
  type CsrfResponse,
  type ProblemCode,
  type SessionView,
} from './types'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PROBLEM_CODE_SET: ReadonlySet<string> = new Set(PROBLEM_CODES)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isAuthRole(value: unknown): value is AuthRole {
  return value === 'teacher' || value === 'admin'
}

export function decodeCsrfResponse(input: unknown): CsrfResponse | null {
  if (!isRecord(input)) return null
  const token = input['requestToken']
  if (typeof token !== 'string' || token.trim().length === 0 || token.length > 4096) return null
  return { requestToken: token }
}

export function decodeSessionView(input: unknown): SessionView | null {
  if (!isRecord(input)) return null
  const id = input['id']
  const displayName = input['displayName']
  const role = input['role']
  if (typeof id !== 'string' || !UUID_RE.test(id)) return null
  if (typeof displayName !== 'string' || displayName.trim().length === 0 || displayName.length > 40)
    return null
  if (!isAuthRole(role)) return null
  return { id, displayName, role }
}

export function fallbackProblemCode(status: number): ProblemCode {
  switch (status) {
    case 400:
      return 'validation_failed'
    case 401:
      return 'session_required'
    case 403:
      return 'forbidden'
    case 404:
      return 'not_found'
    case 409:
      return 'session_active'
    case 413:
      return 'payload_too_large'
    case 415:
      return 'unsupported_media'
    case 429:
      return 'rate_limited'
    case 503:
      return 'unavailable'
    default:
      return 'unexpected'
  }
}

export function decodeProblemDetails(
  status: number,
  input: unknown,
  retryAfterHeader?: string | null,
): ApiError {
  let code: ProblemCode = fallbackProblemCode(status)
  let traceId: string | undefined
  let retryAfterSeconds: number | undefined

  if (isRecord(input)) {
    const rawCode = input['code']
    if (typeof rawCode === 'string' && PROBLEM_CODE_SET.has(rawCode)) {
      code = rawCode as ProblemCode
    }
    const rawTrace = input['traceId']
    if (typeof rawTrace === 'string' && rawTrace.length > 0 && rawTrace.length <= 128) {
      traceId = rawTrace
    }
    const rawRetry = input['retryAfterSeconds']
    if (typeof rawRetry === 'number' && Number.isFinite(rawRetry) && rawRetry > 0) {
      retryAfterSeconds = Math.ceil(rawRetry)
    }
  }

  if (retryAfterSeconds === undefined && retryAfterHeader) {
    const parsed = Number(retryAfterHeader)
    if (Number.isFinite(parsed) && parsed > 0) {
      retryAfterSeconds = Math.ceil(parsed)
    }
  }

  return {
    status,
    code,
    ...(traceId ? { traceId } : {}),
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
  }
}
