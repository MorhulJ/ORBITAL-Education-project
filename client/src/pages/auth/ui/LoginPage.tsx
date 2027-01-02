import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert, BusyIcon, FormField } from '@/shared/ui'
import type { ApiError } from '@/shared/api'
import { useI18n } from '@/shared/i18n/context'
import type { SessionSnapshot, SessionStore } from '@/entities/session'
import { isValidCurrentPassword, isValidEmail, sanitizeReturnTo } from '../model/validation'
import {
  ApiErrorAlert,
  AuthEnvironmentBanners,
  PasswordInput,
  useRetryCountdown,
  type AuthRoutes,
} from './AuthParts'

export function LoginPage({
  session,
  store,
  routes,
}: {
  session: SessionSnapshot
  store: SessionStore
  routes: AuthRoutes
}) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'), routes.account)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailErr, setEmailErr] = useState('')
  const [passwordErr, setPasswordErr] = useState('')
  const [error, setError] = useState<ApiError | null>(null)
  const retryRemaining = useRetryCountdown(error?.retryAfterSeconds)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setEmailErr('')
    setPasswordErr('')
    setError(null)
    const trimmedEmail = email.trim()
    let valid = true
    if (!isValidEmail(trimmedEmail)) {
      setEmailErr(t.auth.validation.emailInvalid)
      valid = false
    }
    if (!isValidCurrentPassword(password)) {
      setPasswordErr(t.auth.validation.passwordRequired)
      valid = false
    }
    if (!valid) return

    const res = await store.login({ email: trimmedEmail, password })
    setPassword('')
    if (res.ok) {
      void navigate(returnTo, { replace: true })
      return
    }
    setError(res.error)
  }

  return (
    <div className="doc-page auth-page">
      <section className="doc-card auth-card" aria-labelledby="login-title">
        <h1 id="login-title" ref={headingRef} tabIndex={-1}>
          {t.auth.login.title}
        </h1>
        <p className="doc-muted">{t.auth.login.subtitle}</p>
        <AuthEnvironmentBanners session={session} />
        {session.status === 'expired' && <Alert tone="warning">{t.auth.common.expiredBanner}</Alert>}
        {session.status === 'authenticated' && (
          <Alert tone="info">
            {t.auth.common.activeSessionNotice}{' '}
            <Link className="doc-link" to={routes.account}>
              {t.auth.common.goToAccount}
            </Link>
          </Alert>
        )}
        {error && <ApiErrorAlert error={error} retryRemaining={retryRemaining} />}
        {error?.code === 'verification_required' && (
          <p className="doc-muted">
            {t.auth.login.verifyPrompt}{' '}
            <Link className="doc-link" to={routes.verify}>
              {t.auth.common.goToVerify}
            </Link>
          </p>
        )}

        <form className="edu-form" onSubmit={(e) => void onSubmit(e)} noValidate>
          <FormField id="login-email" label={t.auth.common.emailLabel} error={emailErr}>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder={t.auth.common.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(emailErr) || undefined}
              aria-describedby={emailErr ? 'login-email-error' : undefined}
              disabled={session.busy}
              required
            />
          </FormField>

          <FormField id="login-password" label={t.auth.common.passwordLabel} error={passwordErr}>
            <PasswordInput
              id="login-password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              invalid={Boolean(passwordErr)}
              describedBy={passwordErr ? 'login-password-error' : undefined}
              disabled={session.busy}
            />
          </FormField>

          <button
            type="submit"
            className="doc-btn doc-btn--primary"
            aria-busy={session.busy}
            disabled={session.busy || retryRemaining > 0}
          >
            {session.busy && <BusyIcon />}
            <span>{session.busy ? t.auth.login.submitting : t.auth.login.submit}</span>
          </button>
        </form>

        <div className="auth-links">
          <Link className="doc-link" to={routes.forgotPassword}>
            {t.auth.login.forgotLink}
          </Link>
          <span>
            {t.auth.login.registerPrompt}{' '}
            <Link className="doc-link" to={routes.register}>
              {t.auth.login.registerLink}
            </Link>
          </span>
          <Link className="doc-link" to={routes.explore}>
            {t.auth.login.guestContinue}
          </Link>
        </div>
        <small className="doc-muted">{t.auth.common.guardNote}</small>
      </section>
    </div>
  )
}
