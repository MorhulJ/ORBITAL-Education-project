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
} from '@/shared/api'

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'expired' | 'unavailable'

export interface SessionSnapshot {
  readonly status: SessionStatus
  readonly user: SessionView | null
  readonly error: ApiError | null
  readonly busy: boolean
  readonly isMock: boolean
}

type Listener = () => void

/** React-free centralized session store. Never persists credentials or user data in web storage. */
export class SessionStore {
  private client: AuthApiClient | null
  private snapshot: SessionSnapshot
  private listeners = new Set<Listener>()
  private pendingBootstrap: Promise<void> | null = null

  constructor(client: AuthApiClient | null = null) {
    this.client = client
    this.snapshot = Object.freeze({
      status: 'loading',
      user: null,
      error: null,
      busy: false,
      isMock: client?.isMock ?? false,
    })
  }

  getSnapshot = (): SessionSnapshot => this.snapshot

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  listenerCount(): number {
    return this.listeners.size
  }

  private update(patch: Partial<SessionSnapshot>) {
    const next: SessionSnapshot = {
      status: patch.status ?? this.snapshot.status,
      user: patch.user !== undefined ? patch.user : this.snapshot.user,
      error: patch.error !== undefined ? patch.error : this.snapshot.error,
      busy: patch.busy ?? this.snapshot.busy,
      isMock: patch.isMock ?? this.snapshot.isMock,
    }
    if (
      next.status === this.snapshot.status &&
      next.user === this.snapshot.user &&
      next.error === this.snapshot.error &&
      next.busy === this.snapshot.busy &&
      next.isMock === this.snapshot.isMock
    ) {
      return
    }
    this.snapshot = Object.freeze(next)
    for (const listener of this.listeners) listener()
  }

  setClient(client: AuthApiClient) {
    this.client = client
    this.update({ isMock: client.isMock })
  }

  private requireClient(): AuthApiClient | null {
    return this.client
  }

  /** Bootstraps current identity via GET /api/me. Deduplicates concurrent startup calls. */
  async bootstrap(signal?: AbortSignal): Promise<void> {
    if (this.pendingBootstrap) return this.pendingBootstrap
    const client = this.requireClient()
    if (!client) {
      this.update({ status: 'unavailable', user: null, error: { status: 503, code: 'unavailable' } })
      return
    }
    this.update({ status: 'loading', error: null })
    const task = (async () => {
      const result = await client.me(signal)
      if (result.ok) {
        this.update({ status: 'authenticated', user: result.data, error: null, busy: false })
        return
      }
      const { error } = result
      if (error.status === 401 && error.code === 'session_expired') {
        this.update({ status: 'expired', user: null, error, busy: false })
        return
      }
      if (error.status === 401) {
        this.update({ status: 'unauthenticated', user: null, error: null, busy: false })
        return
      }
      // Static hosts (e.g. GitHub Pages) or unreachable backends keep guest simulator usable.
      if (error.status === 404 || error.status === 0 || error.status === -1 || error.status === 503) {
        this.update({ status: 'unavailable', user: null, error, busy: false })
        return
      }
      this.update({ status: 'unauthenticated', user: null, error, busy: false })
    })()
    this.pendingBootstrap = task
    try {
      await task
    } finally {
      this.pendingBootstrap = null
    }
  }

  async login(request: LoginRequest, signal?: AbortSignal): Promise<ApiResult<SessionView>> {
    const client = this.requireClient()
    if (!client) return { ok: false, error: { status: 503, code: 'unavailable' } }
    this.update({ busy: true, error: null })
    const result = await client.login(request, signal)
    if (result.ok) {
      this.update({ status: 'authenticated', user: result.data, error: null, busy: false })
      return result
    }
    this.update({ busy: false, error: result.error })
    return result
  }

  async register(request: RegisterRequest, signal?: AbortSignal): Promise<ApiResult<void>> {
    const client = this.requireClient()
    if (!client) return { ok: false, error: { status: 503, code: 'unavailable' } }
    this.update({ busy: true, error: null })
    const result = await client.register(request, signal)
    this.update({ busy: false, error: result.ok ? null : result.error })
    return result
  }

  async verifyEmail(request: VerifyEmailRequest, signal?: AbortSignal): Promise<ApiResult<void>> {
    const client = this.requireClient()
    if (!client) return { ok: false, error: { status: 503, code: 'unavailable' } }
    this.update({ busy: true, error: null })
    const result = await client.verifyEmail(request, signal)
    this.update({ busy: false, error: result.ok ? null : result.error })
    return result
  }

  async requestPasswordReset(
    request: PasswordResetRequest,
    signal?: AbortSignal,
  ): Promise<ApiResult<void>> {
    const client = this.requireClient()
    if (!client) return { ok: false, error: { status: 503, code: 'unavailable' } }
    this.update({ busy: true, error: null })
    const result = await client.requestPasswordReset(request, signal)
    this.update({ busy: false, error: result.ok ? null : result.error })
    return result
  }

  async completePasswordReset(
    request: CompletePasswordResetRequest,
    signal?: AbortSignal,
  ): Promise<ApiResult<void>> {
    const client = this.requireClient()
    if (!client) return { ok: false, error: { status: 503, code: 'unavailable' } }
    this.update({ busy: true, error: null })
    const result = await client.completePasswordReset(request, signal)
    this.update({ busy: false, error: result.ok ? null : result.error })
    return result
  }

  async changePassword(
    request: ChangePasswordRequest,
    signal?: AbortSignal,
  ): Promise<ApiResult<SessionView>> {
    const client = this.requireClient()
    if (!client) return { ok: false, error: { status: 503, code: 'unavailable' } }
    this.update({ busy: true, error: null })
    const result = await client.changePassword(request, signal)
    if (result.ok) {
      this.update({ status: 'authenticated', user: result.data, error: null, busy: false })
      return result
    }
    if (result.error.status === 401 && result.error.code !== 'invalid_credentials') {
      this.update({ status: 'expired', user: null, error: result.error, busy: false })
      return result
    }
    this.update({ busy: false, error: result.error })
    return result
  }

  async logout(signal?: AbortSignal): Promise<ApiResult<void>> {
    const client = this.requireClient()
    if (!client) return { ok: false, error: { status: 503, code: 'unavailable' } }
    this.update({ busy: true, error: null })
    const result = await client.logout(signal)
    if (result.ok || result.error.status === 401) {
      client.clearAntiforgery()
      this.update({ status: 'unauthenticated', user: null, error: null, busy: false })
      return { ok: true, data: undefined }
    }
    this.update({ busy: false, error: result.error })
    return result
  }

  async logoutAll(signal?: AbortSignal): Promise<ApiResult<void>> {
    const client = this.requireClient()
    if (!client) return { ok: false, error: { status: 503, code: 'unavailable' } }
    this.update({ busy: true, error: null })
    const result = await client.logoutAll(signal)
    if (result.ok || result.error.status === 401) {
      client.clearAntiforgery()
      this.update({ status: 'unauthenticated', user: null, error: null, busy: false })
      return { ok: true, data: undefined }
    }
    this.update({ busy: false, error: result.error })
    return result
  }

  markExpired(error?: ApiError) {
    this.client?.clearAntiforgery()
    this.update({
      status: 'expired',
      user: null,
      error: error ?? { status: 401, code: 'session_expired' },
      busy: false,
    })
  }

  clearError() {
    if (this.snapshot.error) this.update({ error: null })
  }
}
