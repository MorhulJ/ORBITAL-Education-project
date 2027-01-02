import type { ApiError, ApiResult, AuthApiClient, SessionView } from './types'

// Development-only synthetic adapter. Loaded strictly behind import.meta.env.DEV && VITE_AUTH_MOCK=1.
// Uses only synthetic @example.invalid fixtures matching the implemented Identity contract.
const SYNTHETIC_TEACHER: SessionView = {
  id: '00000000-0000-4000-8000-000000000101',
  displayName: 'Test Teacher A',
  role: 'teacher',
}

const VALID_EMAIL = 'teacher@example.invalid'
const UNVERIFIED_EMAIL = 'pending@example.invalid'
const VALID_PASSWORD = 'synthetic-password-12'
const VALID_TOKEN = '00000000000040008000000000000101.mock-proof'

function fail<T>(error: ApiError): ApiResult<T> {
  return { ok: false, error }
}

function delay(ms = 120): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

export function createMockAuthClient(): AuthApiClient {
  let session: SessionView | null = null
  let password = VALID_PASSWORD

  return {
    isMock: true,

    async me(): Promise<ApiResult<SessionView>> {
      await delay()
      if (!session) return fail({ status: 401, code: 'session_required' })
      return { ok: true, data: session }
    },

    async register(request): Promise<ApiResult<void>> {
      await delay()
      if (!request.email.toLowerCase().endsWith('@example.invalid')) {
        return fail({ status: 400, code: 'validation_failed' })
      }
      if (session) return fail({ status: 409, code: 'session_active' })
      return { ok: true, data: undefined }
    },

    async verifyEmail(request): Promise<ApiResult<void>> {
      await delay()
      if (session) return fail({ status: 409, code: 'session_active' })
      if (request.token.trim() !== VALID_TOKEN) {
        return fail({ status: 400, code: 'invalid_token' })
      }
      return { ok: true, data: undefined }
    },

    async login(request): Promise<ApiResult<SessionView>> {
      await delay()
      if (session) return fail({ status: 409, code: 'session_active' })
      if (request.email.toLowerCase() === UNVERIFIED_EMAIL) {
        return fail({ status: 403, code: 'verification_required' })
      }
      if (request.email.toLowerCase() !== VALID_EMAIL || request.password !== password) {
        return fail({ status: 401, code: 'invalid_credentials' })
      }
      session = SYNTHETIC_TEACHER
      return { ok: true, data: session }
    },

    async logout(): Promise<ApiResult<void>> {
      await delay()
      if (!session) return fail({ status: 401, code: 'session_required' })
      session = null
      return { ok: true, data: undefined }
    },

    async logoutAll(): Promise<ApiResult<void>> {
      await delay()
      if (!session) return fail({ status: 401, code: 'session_required' })
      session = null
      return { ok: true, data: undefined }
    },

    async changePassword(request): Promise<ApiResult<SessionView>> {
      await delay()
      if (!session) return fail({ status: 401, code: 'session_required' })
      if (request.currentPassword !== password) {
        return fail({ status: 401, code: 'invalid_credentials' })
      }
      password = request.newPassword
      return { ok: true, data: session }
    },

    async requestPasswordReset(): Promise<ApiResult<void>> {
      await delay()
      if (session) return fail({ status: 409, code: 'session_active' })
      return { ok: true, data: undefined }
    },

    async completePasswordReset(request): Promise<ApiResult<void>> {
      await delay()
      if (session) return fail({ status: 409, code: 'session_active' })
      if (request.token.trim() !== VALID_TOKEN) {
        return fail({ status: 400, code: 'invalid_token' })
      }
      password = request.newPassword
      return { ok: true, data: undefined }
    },

    clearAntiforgery(): void {
      // No-op in synthetic mock mode.
    },
  }
}
