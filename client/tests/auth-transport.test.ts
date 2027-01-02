import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createHttpAuthClient,
  decodeCsrfResponse,
  decodeProblemDetails,
  decodeSessionView,
} from '../src/shared/api'

const VALID_ID = '00000000-0000-4000-8000-000000000101'

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  return input.url
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

test('runtime decoders validate SessionView, CsrfResponse, and ProblemDetails strictly', () => {
  assert.deepEqual(decodeCsrfResponse({ requestToken: 'tok-123' }), { requestToken: 'tok-123' })
  assert.equal(decodeCsrfResponse({ requestToken: '   ' }), null)
  assert.equal(decodeCsrfResponse({}), null)

  assert.deepEqual(decodeSessionView({ id: VALID_ID, displayName: 'Teacher A', role: 'teacher' }), {
    id: VALID_ID,
    displayName: 'Teacher A',
    role: 'teacher',
  })
  assert.deepEqual(decodeSessionView({ id: VALID_ID, displayName: 'Admin A', role: 'admin' }), {
    id: VALID_ID,
    displayName: 'Admin A',
    role: 'admin',
  })
  // Reject non-UUID, unsupported role, and invalid display name
  assert.equal(decodeSessionView({ id: 'not-a-uuid', displayName: 'A', role: 'teacher' }), null)
  assert.equal(decodeSessionView({ id: VALID_ID, displayName: 'A', role: 'student' }), null)
  assert.equal(decodeSessionView({ id: VALID_ID, displayName: 'A', role: 'TEACHER' }), null)
  assert.equal(decodeSessionView({ id: VALID_ID, displayName: '   ', role: 'teacher' }), null)
  assert.equal(decodeSessionView({ id: VALID_ID, displayName: 'a'.repeat(41), role: 'teacher' }), null)

  assert.deepEqual(
    decodeProblemDetails(429, { code: 'rate_limited', traceId: 'trace-1', retryAfterSeconds: 45 }, '60'),
    { status: 429, code: 'rate_limited', traceId: 'trace-1', retryAfterSeconds: 45 },
  )
  assert.deepEqual(decodeProblemDetails(429, { code: 'unknown_code' }, '30'), {
    status: 429,
    code: 'rate_limited',
    retryAfterSeconds: 30,
  })
})

test('HTTP auth client fetches antiforgery token, attaches X-CSRF-TOKEN, and refreshes on login/logout', async () => {
  const calls: Array<{
    url: string
    method: string
    csrf: string | null
    body: string | null
    ct: string | null
  }> = []
  let csrfSeq = 0

  const fakeFetch: typeof fetch = async (input, init) => {
    const url = urlOf(input)
    const headers = new Headers(init?.headers)
    calls.push({
      url,
      method: init?.method ?? 'GET',
      csrf: headers.get('X-CSRF-TOKEN'),
      body: typeof init?.body === 'string' ? init.body : null,
      ct: headers.get('Content-Type'),
    })
    assert.equal(init?.credentials, 'same-origin')

    if (url === '/api/auth/antiforgery') {
      csrfSeq++
      return jsonResponse({ requestToken: `csrf-${csrfSeq}` })
    }
    if (url === '/api/auth/login') {
      return jsonResponse({ id: VALID_ID, displayName: 'Test Teacher', role: 'teacher' })
    }
    if (url === '/api/auth/logout') {
      return new Response(null, { status: 204 })
    }
    return new Response(null, { status: 404 })
  }

  const client = createHttpAuthClient({ fetchImpl: fakeFetch })
  const loginRes = await client.login({
    email: 'teacher@example.invalid',
    password: 'synthetic-password-12',
  })
  assert.equal(loginRes.ok, true)
  assert.equal(calls[0].url, '/api/auth/antiforgery')
  assert.equal(calls[1].url, '/api/auth/login')
  assert.equal(calls[1].csrf, 'csrf-1')
  assert.equal(calls[1].ct, 'application/json')
  // Principal change triggered CSRF refresh immediately
  assert.equal(calls[2].url, '/api/auth/antiforgery')

  const logoutRes = await client.logout()
  assert.equal(logoutRes.ok, true)
  assert.equal(calls[3].url, '/api/auth/logout')
  assert.equal(calls[3].csrf, 'csrf-2')
  assert.equal(calls[3].body, null)
  assert.equal(calls[3].ct, null)
  assert.equal(calls[4].url, '/api/auth/antiforgery')
})

test('antiforgery_invalid clears token without blindly retrying credential mutations', async () => {
  let loginCalls = 0
  let csrfSeq = 0
  const fakeFetch: typeof fetch = async (input) => {
    const url = urlOf(input)
    if (url === '/api/auth/antiforgery') {
      csrfSeq++
      return jsonResponse({ requestToken: `csrf-${csrfSeq}` })
    }
    if (url === '/api/auth/login') {
      loginCalls++
      return jsonResponse({ code: 'antiforgery_invalid', traceId: 't-csrf' }, 403)
    }
    return new Response(null, { status: 404 })
  }

  const client = createHttpAuthClient({ fetchImpl: fakeFetch })
  const first = await client.login({ email: 't@example.invalid', password: 'synthetic-password-12' })
  assert.equal(first.ok, false)
  if (!first.ok) {
    assert.equal(first.error.status, 403)
    assert.equal(first.error.code, 'antiforgery_invalid')
    assert.equal(first.error.traceId, 't-csrf')
  }
  assert.equal(loginCalls, 1)

  // Next explicit user attempt obtains a fresh antiforgery token.
  await client.login({ email: 't@example.invalid', password: 'synthetic-password-12' })
  assert.equal(csrfSeq, 2)
  assert.equal(loginCalls, 2)
})

test('transport handles invalid JSON, network failures, and timeouts cleanly', async () => {
  const invalidClient = createHttpAuthClient({
    fetchImpl: async () => new Response('<html>not json</html>', { status: 200 }),
  })
  const invalidRes = await invalidClient.me()
  assert.equal(invalidRes.ok, false)
  if (!invalidRes.ok) assert.equal(invalidRes.error.code, 'invalid_response')

  const offlineClient = createHttpAuthClient({
    fetchImpl: async () => {
      throw new TypeError('Failed to fetch')
    },
  })
  const offlineRes = await offlineClient.me()
  assert.equal(offlineRes.ok, false)
  if (!offlineRes.ok) {
    assert.equal(offlineRes.error.status, 0)
    assert.equal(offlineRes.error.code, 'network_error')
  }

  const slowClient = createHttpAuthClient({
    timeoutMs: 15,
    fetchImpl: async (_, init) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }))
        })
      }),
  })
  const timeoutRes = await slowClient.me()
  assert.equal(timeoutRes.ok, false)
  if (!timeoutRes.ok) assert.equal(timeoutRes.error.code, 'timeout')
})
