export type AuthRole = 'teacher' | 'admin'

export interface SessionView {
  readonly id: string
  readonly displayName: string
  readonly role: AuthRole
}

export interface CsrfResponse {
  readonly requestToken: string
}

export interface RegisterRequest {
  readonly email: string
  readonly displayName: string
  readonly password: string
}

export interface VerifyEmailRequest {
  readonly token: string
}

export interface LoginRequest {
  readonly email: string
  readonly password: string
}

export interface ChangePasswordRequest {
  readonly currentPassword: string
  readonly newPassword: string
}

export interface PasswordResetRequest {
  readonly email: string
}

export interface CompletePasswordResetRequest {
  readonly token: string
  readonly newPassword: string
}

export const PROBLEM_CODES = [
  'validation_failed',
  'invalid_token',
  'session_required',
  'session_expired',
  'invalid_credentials',
  'antiforgery_invalid',
  'verification_required',
  'forbidden',
  'session_active',
  'not_found',
  'payload_too_large',
  'unsupported_media',
  'rate_limited',
  'unavailable',
  'unexpected',
  'network_error',
  'timeout',
  'invalid_response',
] as const

export type ProblemCode = (typeof PROBLEM_CODES)[number]

export interface ApiError {
  readonly status: number
  readonly code: ProblemCode
  readonly traceId?: string
  readonly retryAfterSeconds?: number
}

export type ApiResult<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: ApiError }

export interface AuthApiClient {
  readonly isMock: boolean
  me(signal?: AbortSignal): Promise<ApiResult<SessionView>>
  register(request: RegisterRequest, signal?: AbortSignal): Promise<ApiResult<void>>
  verifyEmail(request: VerifyEmailRequest, signal?: AbortSignal): Promise<ApiResult<void>>
  login(request: LoginRequest, signal?: AbortSignal): Promise<ApiResult<SessionView>>
  logout(signal?: AbortSignal): Promise<ApiResult<void>>
  logoutAll(signal?: AbortSignal): Promise<ApiResult<void>>
  changePassword(request: ChangePasswordRequest, signal?: AbortSignal): Promise<ApiResult<SessionView>>
  requestPasswordReset(request: PasswordResetRequest, signal?: AbortSignal): Promise<ApiResult<void>>
  completePasswordReset(
    request: CompletePasswordResetRequest,
    signal?: AbortSignal,
  ): Promise<ApiResult<void>>
  clearAntiforgery(): void
}
