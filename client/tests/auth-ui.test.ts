import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { getDictionary, type Locale } from '../src/shared/i18n'
import { I18nProvider } from '../src/shared/i18n/context'
import { SessionStore, type SessionSnapshot } from '../src/entities/session'
import { HomeScreen } from '../src/pages/home'
import {
  AccountPage,
  ForgotPasswordPage,
  LoginPage,
  NotFoundPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
  type AuthRoutes,
} from '../src/pages/auth'
import { APP_ROUTES, isScenePath, modeForPath } from '../src/app/router/routes'

const ROUTES: AuthRoutes = {
  home: APP_ROUTES.home,
  explore: APP_ROUTES.explore,
  login: APP_ROUTES.login,
  register: APP_ROUTES.register,
  verify: APP_ROUTES.verify,
  forgotPassword: APP_ROUTES.forgotPassword,
  resetPassword: APP_ROUTES.resetPassword,
  account: APP_ROUTES.account,
}

const GUEST: SessionSnapshot = {
  status: 'unauthenticated',
  user: null,
  error: null,
  busy: false,
  isMock: false,
}

const EXPIRED: SessionSnapshot = {
  status: 'expired',
  user: null,
  error: { status: 401, code: 'session_expired' },
  busy: false,
  isMock: false,
}

const TEACHER_SESSION: SessionSnapshot = {
  status: 'authenticated',
  user: {
    id: '00000000-0000-4000-8000-000000000101',
    displayName: 'Test Teacher A',
    role: 'teacher',
  },
  error: null,
  busy: false,
  isMock: false,
}

function render(node: ReturnType<typeof createElement>, initialEntry = '/') {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [initialEntry] },
      createElement(I18nProvider, null, node),
    ),
  )
}

test('Stage 1.1 routes classify scene vs document shells without altering modeForPath', () => {
  assert.equal(isScenePath('/explore'), true)
  assert.equal(isScenePath('/sandbox'), true)
  assert.equal(isScenePath('/'), false)
  assert.equal(isScenePath('/login'), false)
  assert.equal(isScenePath('/register'), false)
  assert.equal(isScenePath('/verify'), false)
  assert.equal(isScenePath('/forgot-password'), false)
  assert.equal(isScenePath('/reset-password'), false)
  assert.equal(isScenePath('/account'), false)
  assert.equal(modeForPath('/'), null)
  assert.equal(modeForPath('/login'), null)
})

test('HomeScreen distinguishes guest exploration from authenticated teacher state', () => {
  const guestHtml = render(createElement(HomeScreen, { session: GUEST, routes: ROUTES }))
  assert.match(guestHtml, /No account needed/)
  assert.match(guestHtml, /Open Explore/)
  assert.match(guestHtml, /Open Sandbox/)
  assert.match(guestHtml, /Sign in/)

  const authHtml = render(createElement(HomeScreen, { session: TEACHER_SESSION, routes: ROUTES }))
  assert.match(authHtml, /Test Teacher A/)
  assert.match(authHtml, /Open account/)
})

test('Auth pages render accessible forms, expired banner, and account management controls', () => {
  const store = new SessionStore()

  const loginExpired = render(
    createElement(LoginPage, { session: EXPIRED, store, routes: ROUTES }),
    '/login?returnTo=/account',
  )
  assert.match(loginExpired, /Your session expired/)
  assert.match(loginExpired, /autoComplete="email"|autocomplete="email"/i)
  assert.match(loginExpired, /type="password"/)

  const registerHtml = render(
    createElement(RegisterPage, { session: GUEST, store, routes: ROUTES }),
    '/register',
  )
  assert.match(registerHtml, /@example\.invalid/)
  assert.match(registerHtml, /teachers only/i)

  const verifyHtml = render(
    createElement(VerifyEmailPage, { session: GUEST, store, routes: ROUTES }),
    '/verify',
  )
  assert.match(verifyHtml, /Confirm email/)
  assert.match(verifyHtml, /never read from or placed in page URLs/i)

  const forgotHtml = render(
    createElement(ForgotPasswordPage, { session: GUEST, store, routes: ROUTES }),
    '/forgot-password',
  )
  assert.match(forgotHtml, /Recover password/)

  const resetHtml = render(
    createElement(ResetPasswordPage, { session: GUEST, store, routes: ROUTES }),
    '/reset-password',
  )
  assert.match(resetHtml, /Set a new password/)

  const accountHtml = render(
    createElement(AccountPage, { session: TEACHER_SESSION, store, routes: ROUTES }),
    '/account',
  )
  assert.match(accountHtml, /Test Teacher A/)
  assert.match(accountHtml, /Change password/)
  assert.match(accountHtml, /Sign out everywhere/)

  const notFoundHtml = render(createElement(NotFoundPage, { routes: ROUTES }), '/missing')
  assert.match(notFoundHtml, /Page not found/)
})

test('Stage 1.1 dictionaries cover all API error codes in English and Ukrainian', () => {
  for (const locale of ['en', 'uk'] as Locale[]) {
    const dict = getDictionary(locale)
    assert.ok(dict.home.title.length > 0)
    assert.ok(dict.auth.login.title.length > 0)
    assert.ok(dict.auth.account.logoutAll.length > 0)
    assert.ok(dict.apiErrors.antiforgery_invalid.length > 0)
    assert.ok(dict.apiErrors.verification_required.length > 0)
    assert.ok(dict.apiErrors.rate_limited.length > 0)
    assert.ok(dict.apiErrors.session_expired.length > 0)
  }
})
