import { createHttpAuthClient } from './authClient'
import type { AuthApiClient } from './types'

export {
  PROBLEM_CODES,
  type ApiError,
  type ApiResult,
  type AuthApiClient,
  type AuthRole,
  type ChangePasswordRequest,
  type CompletePasswordResetRequest,
  type CsrfResponse,
  type LoginRequest,
  type PasswordResetRequest,
  type ProblemCode,
  type RegisterRequest,
  type SessionView,
  type VerifyEmailRequest,
} from './types'
export {
  decodeCsrfResponse,
  decodeProblemDetails,
  decodeSessionView,
  fallbackProblemCode,
} from './decode'
export { createHttpAuthClient, type HttpAuthClientOptions } from './authClient'

/** Creates the HTTP client, or the isolated dev-only mock only when explicitly enabled in DEV. */
export async function createConfiguredAuthClient(): Promise<AuthApiClient> {
  if (import.meta.env.DEV && import.meta.env.VITE_AUTH_MOCK === '1') {
    const { createMockAuthClient } = await import('./mockAuth')
    return createMockAuthClient()
  }
  return createHttpAuthClient()
}
