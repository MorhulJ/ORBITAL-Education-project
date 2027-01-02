import { decodeCsrfResponse, decodeProblemDetails, decodeSessionView } from './decode'
import type {
  ApiError,
  ApiResult,
  AuthApiClient,
  ChangePasswordRequest,
  CompletePasswordResetRequest,
  LoginRequest,
  PasswordResetRequest,
  RegisterRequest,
  SessionView,
  VerifyEmailRequest,
} from './types'

const DEFAULT_TIMEOUT_MS = 15_000
const CSRF_HEADER = 'X-CSRF-TOKEN'
const ACCEPT_HEADER = 'application/json, application/problem+json'

export interface HttpAuthClientOptions {
  readonly basePath?: string
  readonly fetchImpl?: typeof fetch
  readonly timeoutMs?: number
}

function ok<T>(data: T): ApiResult<T> {
  return { ok: true, data }
}

function fail<T>(error: ApiError): ApiResult<T> {
  return { ok: false, error }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

function createTimedSignal(
  external: AbortSignal | undefined,
  timeoutMs: number,
): { signal: AbortSignal; cleanup: () => void; timedOut: () => boolean } {
  const controller = new AbortController()
  let didTimeout = false
  const onExternalAbort = () => controller.abort()

  if (external) {
    if (external.aborted) {
      controller.abort()
    } else {
      external.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  const timer = setTimeout(() => {
    didTimeout = true
    controller.abort()
  }, timeoutMs)

  return {
    signal: controller.signal,
    timedOut: () => didTimeout,
    cleanup: () => {
      clearTimeout(timer)
      external?.removeEventListener('abort', onExternalAbort)
    },
  }
}

async function parseJsonSafe(response: Response): Promise<{ parsed: boolean; data: unknown }> {
  const text = await response.text()
  if (!text) return { parsed: false, data: null }
  try {
    return { parsed: true, data: JSON.parse(text) as unknown }
  } catch {
    return { parsed: false, data: null }
  }
}

export function createHttpAuthClient(options: HttpAuthClientOptions = {}): AuthApiClient {
  const basePath = (options.basePath ?? '/api').replace(/\/+$/, '')
  const fetchFn = options.fetchImpl ?? ((input, init) => fetch(input, init))
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  let csrfToken: string | null = null

  async function requestError(response: Response): Promise<ApiError> {
    const body = await parseJsonSafe(response)
    return decodeProblemDetails(
      response.status,
      body.parsed ? body.data : null,
      response.headers.get('Retry-After'),
    )
  }

  async function performFetch(
    path: string,
    init: RequestInit,
    externalSignal?: AbortSignal,
  ): Promise<ApiResult<Response>> {
    const timed = createTimedSignal(externalSignal, timeoutMs)
    try {
      const response = await fetchFn(basePath + path, {
        ...init,
        credentials: 'same-origin',
        signal: timed.signal,
      })
      return ok(response)
    } catch (error) {
      if (isAbortError(error) || timed.timedOut()) {
        return fail({ status: -1, code: timed.timedOut() ? 'timeout' : 'network_error' })
      }
      return fail({ status: 0, code: 'network_error' })
    } finally {
      timed.cleanup()
    }
  }

  async function fetchAntiforgery(signal?: AbortSignal): Promise<ApiResult<string>> {
    const res = await performFetch(
      '/auth/antiforgery',
      { method: 'GET', headers: { Accept: ACCEPT_HEADER } },
      signal,
    )
    if (!res.ok) return res
    if (!res.data.ok) return fail(await requestError(res.data))
    const body = await parseJsonSafe(res.data)
    const decoded = body.parsed ? decodeCsrfResponse(body.data) : null
    if (!decoded) return fail({ status: res.data.status, code: 'invalid_response' })
    csrfToken = decoded.requestToken
    return ok(decoded.requestToken)
  }

  async function refreshAntiforgeryBestEffort(): Promise<void> {
    csrfToken = null
    // Refresh after principal changes so the next mutation carries a matched token pair.
    await fetchAntiforgery()
  }

  async function ensureAntiforgery(signal?: AbortSignal): Promise<ApiResult<string>> {
    if (csrfToken) return ok(csrfToken)
    return fetchAntiforgery(signal)
  }

  async function postJson<T>(
    path: string,
    body: unknown,
    decoder: (raw: unknown) => T | null,
    opts: { refreshCsrfOnSuccess?: boolean; signal?: AbortSignal } = {},
  ): Promise<ApiResult<T>> {
    const tokenRes = await ensureAntiforgery(opts.signal)
    if (!tokenRes.ok) return tokenRes

    const headers: Record<string, string> = {
      Accept: ACCEPT_HEADER,
      [CSRF_HEADER]: tokenRes.data,
    }
    const init: RequestInit =
      body === undefined
        ? { method: 'POST', headers }
        : {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }

    const res = await performFetch(path, init, opts.signal)
    if (!res.ok) return res
    if (!res.data.ok) {
      const error = await requestError(res.data)
      if (error.code === 'antiforgery_invalid') {
        csrfToken = null
      }
      return fail(error)
    }

    const payload = await parseJsonSafe(res.data)
    const decoded = decoder(payload.parsed ? payload.data : null)
    if (decoded === null) return fail({ status: res.data.status, code: 'invalid_response' })
    if (opts.refreshCsrfOnSuccess) {
      await refreshAntiforgeryBestEffort()
    }
    return ok(decoded)
  }

  async function postEmpty(
    path: string,
    body: unknown,
    opts: { refreshCsrfOnSuccess?: boolean; signal?: AbortSignal } = {},
  ): Promise<ApiResult<void>> {
    const tokenRes = await ensureAntiforgery(opts.signal)
    if (!tokenRes.ok) return tokenRes

    const headers: Record<string, string> = {
      Accept: ACCEPT_HEADER,
      [CSRF_HEADER]: tokenRes.data,
    }
    const init: RequestInit =
      body === undefined
        ? { method: 'POST', headers }
        : {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }

    const res = await performFetch(path, init, opts.signal)
    if (!res.ok) return res
    if (!res.data.ok) {
      const error = await requestError(res.data)
      if (error.code === 'antiforgery_invalid') {
        csrfToken = null
      }
      return fail(error)
    }

    if (opts.refreshCsrfOnSuccess) {
      await refreshAntiforgeryBestEffort()
    }
    return ok(undefined)
  }

  return {
    isMock: false,

    async me(signal?: AbortSignal): Promise<ApiResult<SessionView>> {
      const res = await performFetch(
        '/me',
        { method: 'GET', headers: { Accept: ACCEPT_HEADER } },
        signal,
      )
      if (!res.ok) return res
      if (!res.data.ok) return fail(await requestError(res.data))
      const payload = await parseJsonSafe(res.data)
      const session = payload.parsed ? decodeSessionView(payload.data) : null
      if (!session) return fail({ status: res.data.status, code: 'invalid_response' })
      return ok(session)
    },

    register(request: RegisterRequest, signal?: AbortSignal): Promise<ApiResult<void>> {
      return postEmpty('/auth/register', request, { signal })
    },

    verifyEmail(request: VerifyEmailRequest, signal?: AbortSignal): Promise<ApiResult<void>> {
      return postEmpty('/auth/verify', request, { signal })
    },

    login(request: LoginRequest, signal?: AbortSignal): Promise<ApiResult<SessionView>> {
      return postJson('/auth/login', request, decodeSessionView, {
        refreshCsrfOnSuccess: true,
        signal,
      })
    },

    logout(signal?: AbortSignal): Promise<ApiResult<void>> {
      return postEmpty('/auth/logout', undefined, { refreshCsrfOnSuccess: true, signal })
    },

    logoutAll(signal?: AbortSignal): Promise<ApiResult<void>> {
      return postEmpty('/auth/logout-all', undefined, { refreshCsrfOnSuccess: true, signal })
    },

    changePassword(
      request: ChangePasswordRequest,
      signal?: AbortSignal,
    ): Promise<ApiResult<SessionView>> {
      return postJson('/auth/password', request, decodeSessionView, {
        refreshCsrfOnSuccess: true,
        signal,
      })
    },

    requestPasswordReset(request: PasswordResetRequest, signal?: AbortSignal): Promise<ApiResult<void>> {
      return postEmpty('/auth/password-reset', request, { signal })
    },

    completePasswordReset(
      request: CompletePasswordResetRequest,
      signal?: AbortSignal,
    ): Promise<ApiResult<void>> {
      return postEmpty('/auth/password-reset/complete', request, { signal })
    },

    clearAntiforgery(): void {
      csrfToken = null
    },
  }
}
