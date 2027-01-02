import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { ApiResult, AuthApiClient, SessionView } from '../src/shared/api'
import { SessionStore } from '../src/entities/session'
import {
  isSyntheticEmail,
  isValidDisplayName,
  isValidEmail,
  isValidNewPassword,
  sanitizeReturnTo,
} from '../src/pages/auth/model/validation'

// Inline validator import check through public API fallback helper tests below.
const TEACHER: SessionView = {
  id: '00000000-0000-4000-8000-000000000101',
  displayName: 'Test Teacher',
  role: 'teacher',
}

function makeFakeClient(overrides: Partial<AuthApiClient> = {}): AuthApiClient {
  return {
    isMock: true,
    me: async () => ({ ok: false, error: { status: 401, code: 'session_required' } }),
    register: async () => ({ ok: true, data: undefined }),
    verifyEmail: async () => ({ ok: true, data: undefined }),
    login: async () => ({ ok: true, data: TEACHER }),
    logout: async () => ({ ok: true, data: undefined }),
    logoutAll: async () => ({ ok: true, data: undefined }),
    changePassword: async () => ({ ok: true, data: TEACHER }),
    requestPasswordReset: async () => ({ ok: true, data: undefined }),
    completePasswordReset: async () => ({ ok: true, data: undefined }),
    clearAntiforgery: () => {},
    ...overrides,
  }
}

test('SessionStore handles loading, unauthenticated, expired, unavailable, login, and logout transitions', async () => {
  const store = new SessionStore(makeFakeClient())
  assert.equal(store.getSnapshot().status, 'loading')

  await store.bootstrap()
  assert.equal(store.getSnapshot().status, 'unauthenticated')
  assert.equal(store.getSnapshot().user, null)

  const loginRes = await store.login({
    email: 'teacher@example.invalid',
    password: 'synthetic-password-12',
  })
  assert.equal(loginRes.ok, true)
  assert.equal(store.getSnapshot().status, 'authenticated')
  assert.deepEqual(store.getSnapshot().user, TEACHER)

  store.markExpired()
  assert.equal(store.getSnapshot().status, 'expired')
  assert.equal(store.getSnapshot().user, null)

  // Expired /api/me response explicitly transitions to expired.
  const expiredStore = new SessionStore(
    makeFakeClient({
      me: async () => ({ ok: false, error: { status: 401, code: 'session_expired' } }),
    }),
  )
  await expiredStore.bootstrap()
  assert.equal(expiredStore.getSnapshot().status, 'expired')

  // Static host 404 keeps simulator accessible with unavailable status.
  const staticStore = new SessionStore(
    makeFakeClient({
      me: async () => ({ ok: false, error: { status: 404, code: 'not_found' } }),
    }),
  )
  await staticStore.bootstrap()
  assert.equal(staticStore.getSnapshot().status, 'unavailable')

  // Logout clears authenticated state even if backend responds 401.
  await store.login({ email: 'teacher@example.invalid', password: 'synthetic-password-12' })
  store.setClient(
    makeFakeClient({
      logout: async () => ({ ok: false, error: { status: 401, code: 'session_expired' } }),
    }),
  )
  const logoutRes = await store.logout()
  assert.equal(logoutRes.ok, true)
  assert.equal(store.getSnapshot().status, 'unauthenticated')
  assert.equal(store.getSnapshot().user, null)
})

test('SessionStore deduplicates concurrent bootstrap calls and notifies subscribers cleanly', async () => {
  let meCalls = 0
  let resolveMe!: (val: ApiResult<SessionView>) => void
  const store = new SessionStore(
    makeFakeClient({
      me: () => {
        meCalls++
        return new Promise((resolve) => {
          resolveMe = resolve
        })
      },
    }),
  )
  let notifications = 0
  const unsub = store.subscribe(() => {
    notifications++
  })

  const p1 = store.bootstrap()
  const p2 = store.bootstrap()
  assert.equal(meCalls, 1)
  resolveMe({ ok: true, data: TEACHER })
  await Promise.all([p1, p2])
  assert.equal(store.getSnapshot().status, 'authenticated')
  assert.equal(notifications, 1)
  unsub()
  assert.equal(store.listenerCount(), 0)
})

test('sanitizeReturnTo blocks open redirects and validation mirrors Identity rules', () => {
  assert.equal(sanitizeReturnTo('/account', '/'), '/account')
  assert.equal(sanitizeReturnTo('/explore?view=1', '/'), '/explore?view=1')
  assert.equal(sanitizeReturnTo('//evil.example', '/'), '/')
  assert.equal(sanitizeReturnTo('https://evil.example', '/'), '/')
  assert.equal(sanitizeReturnTo('/\\evil.example', '/'), '/')
  assert.equal(sanitizeReturnTo('account', '/'), '/')
  assert.equal(sanitizeReturnTo('/ok\r\nheader', '/'), '/')
  assert.equal(isValidEmail('teacher@example.invalid'), true)
  assert.equal(isValidEmail('bad email'), false)
  assert.equal(isSyntheticEmail('teacher@example.invalid'), true)
  assert.equal(isSyntheticEmail('teacher@gmail.com'), false)
  assert.equal(isValidDisplayName('Teacher A'), true)
  assert.equal(isValidDisplayName('   '), false)
  assert.equal(isValidDisplayName('a'.repeat(41)), false)
  assert.equal(isValidNewPassword('short'), false)
  assert.equal(isValidNewPassword('            '), false)
  assert.equal(isValidNewPassword('valid-password-12'), true)
})
