import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, BusyIcon, FormField } from '@/shared/ui'
import type { ApiError } from '@/shared/api'
import { useI18n } from '@/shared/i18n/context'
import type { SessionSnapshot, SessionStore } from '@/entities/session'
import {
  isSyntheticEmail,
  isValidDisplayName,
  isValidEmail,
  isValidNewPassword,
} from '../model/validation'
import {
  ApiErrorAlert,
  AuthEnvironmentBanners,
  PasswordInput,
  useRetryCountdown,
  type AuthRoutes,
} from './AuthParts'

export function RegisterPage({
  session,
  store,
  routes,
}: {
  session: SessionSnapshot
  store: SessionStore
  routes: AuthRoutes
}) {
  const { t } = useI18n()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<ApiError | null>(null)
  const [accepted, setAccepted] = useState(false)
  const retryRemaining = useRetryCountdown(apiError?.retryAfterSeconds)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    const trimmedEmail = email.trim()
    const trimmedName = displayName.trim()
    if (!isValidEmail(trimmedEmail)) nextErrors['email'] = t.auth.validation.emailInvalid
    else if (!isSyntheticEmail(trimmedEmail)) nextErrors['email'] = t.auth.validation.emailSynthetic
    if (!isValidDisplayName(trimmedName))
      nextErrors['displayName'] = t.auth.validation.displayNameInvalid
    if (!isValidNewPassword(password)) nextErrors['password'] = t.auth.validation.passwordLength
    if (confirm !== password) nextErrors['confirm'] = t.auth.validation.passwordMismatch

    setErrors(nextErrors)
    setApiError(null)
    if (Object.keys(nextErrors).length > 0) return

    const res = await store.register({ email: trimmedEmail, displayName: trimmedName, password })
    setPassword('')
    setConfirm('')
    if (res.ok) {
      setAccepted(true)
      return
    }
    setApiError(res.error)
  }

  return (
    <div className="doc-page auth-page">
      <section className="doc-card auth-card" aria-labelledby="register-title">
        <h1 id="register-title" ref={headingRef} tabIndex={-1}>
          {t.auth.register.title}
        </h1>
        <p className="doc-muted">{t.auth.register.subtitle}</p>
        <Alert tone="info">{t.auth.register.teacherOnlyNote}</Alert>
        <AuthEnvironmentBanners session={session} />
        {session.status === 'authenticated' && (
          <Alert tone="info">
            {t.auth.common.activeSessionNotice}{' '}
            <Link className="doc-link" to={routes.account}>
              {t.auth.common.goToAccount}
            </Link>
          </Alert>
        )}

        {accepted ? (
          <div className="edu-stack">
            <Alert tone="success">
              <strong>{t.auth.register.pendingTitle}</strong>
              <p>{t.auth.register.pendingBody}</p>
            </Alert>
            <div className="home-actions">
              <Link className="doc-btn doc-btn--primary" to={routes.verify}>
                {t.auth.common.goToVerify}
              </Link>
              <Link className="doc-btn doc-btn--secondary" to={routes.login}>
                {t.auth.common.backToLogin}
              </Link>
            </div>
          </div>
        ) : (
          <>
            {apiError && <ApiErrorAlert error={apiError} retryRemaining={retryRemaining} />}
            <form className="edu-form" onSubmit={(e) => void onSubmit(e)} noValidate>
              <FormField
                id="reg-email"
                label={t.auth.common.emailLabel}
                hint={t.auth.common.syntheticEmailHint}
                error={errors['email']}
              >
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  placeholder={t.auth.common.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(errors['email']) || undefined}
                  aria-describedby={errors['email'] ? 'reg-email-error' : 'reg-email-hint'}
                  disabled={session.busy}
                  required
                />
              </FormField>

              <FormField
                id="reg-name"
                label={t.auth.common.displayNameLabel}
                error={errors['displayName']}
              >
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  placeholder={t.auth.common.displayNamePlaceholder}
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  aria-invalid={Boolean(errors['displayName']) || undefined}
                  aria-describedby={errors['displayName'] ? 'reg-name-error' : undefined}
                  disabled={session.busy}
                  required
                />
              </FormField>

              <FormField
                id="reg-password"
                label={t.auth.common.passwordLabel}
                hint={t.auth.common.passwordHint}
                error={errors['password']}
              >
                <PasswordInput
                  id="reg-password"
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                  invalid={Boolean(errors['password'])}
                  describedBy={errors['password'] ? 'reg-password-error' : 'reg-password-hint'}
                  disabled={session.busy}
                />
              </FormField>

              <FormField
                id="reg-confirm"
                label={t.auth.common.confirmPasswordLabel}
                error={errors['confirm']}
              >
                <PasswordInput
                  id="reg-confirm"
                  value={confirm}
                  onChange={setConfirm}
                  autoComplete="new-password"
                  invalid={Boolean(errors['confirm'])}
                  describedBy={errors['confirm'] ? 'reg-confirm-error' : undefined}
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
                <span>{session.busy ? t.auth.register.submitting : t.auth.register.submit}</span>
              </button>
            </form>
          </>
        )}

        <div className="auth-links">
          <span>
            {t.auth.register.loginPrompt}{' '}
            <Link className="doc-link" to={routes.login}>
              {t.auth.register.loginLink}
            </Link>
          </span>
          <Link className="doc-link" to={routes.verify}>
            {t.auth.common.goToVerify}
          </Link>
        </div>
      </section>
    </div>
  )
}
