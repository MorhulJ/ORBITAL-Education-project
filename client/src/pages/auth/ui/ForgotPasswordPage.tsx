import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, BusyIcon, FormField } from '@/shared/ui'
import type { ApiError } from '@/shared/api'
import { useI18n } from '@/shared/i18n/context'
import type { SessionSnapshot, SessionStore } from '@/entities/session'
import { isValidEmail } from '../model/validation'
import { ApiErrorAlert, AuthEnvironmentBanners, useRetryCountdown, type AuthRoutes } from './AuthParts'

export function ForgotPasswordPage({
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
  const [emailErr, setEmailErr] = useState('')
  const [apiError, setApiError] = useState<ApiError | null>(null)
  const [accepted, setAccepted] = useState(false)
  const retryRemaining = useRetryCountdown(apiError?.retryAfterSeconds)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = email.trim()
    setEmailErr('')
    setApiError(null)
    if (!isValidEmail(trimmed)) {
      setEmailErr(t.auth.validation.emailInvalid)
      return
    }
    const res = await store.requestPasswordReset({ email: trimmed })
    if (res.ok) {
      setAccepted(true)
      return
    }
    setApiError(res.error)
  }

  return (
    <div className="doc-page auth-page">
      <section className="doc-card auth-card" aria-labelledby="forgot-title">
        <h1 id="forgot-title" ref={headingRef} tabIndex={-1}>
          {t.auth.forgot.title}
        </h1>
        <p className="doc-muted">{t.auth.forgot.subtitle}</p>
        <AuthEnvironmentBanners session={session} />
        {accepted ? (
          <div className="edu-stack">
            <Alert tone="success">
              <strong>{t.auth.forgot.pendingTitle}</strong>
              <p>{t.auth.forgot.pendingBody}</p>
            </Alert>
            <Link className="doc-btn doc-btn--primary" to={routes.resetPassword}>
              {t.auth.common.goToReset}
            </Link>
          </div>
        ) : (
          <>
            {apiError && <ApiErrorAlert error={apiError} retryRemaining={retryRemaining} />}
            <form className="edu-form" onSubmit={(e) => void onSubmit(e)} noValidate>
              <FormField
                id="forgot-email"
                label={t.auth.common.emailLabel}
                hint={t.auth.common.syntheticEmailHint}
                error={emailErr}
              >
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  placeholder={t.auth.common.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(emailErr) || undefined}
                  aria-describedby={emailErr ? 'forgot-email-error' : 'forgot-email-hint'}
                  disabled={session.busy}
                  required
                />
              </FormField>
              <button
                type="submit"
                className="doc-btn doc-btn--primary"
                aria-busy={session.busy}
                disabled={session.busy || retryRemaining > 0}
              >
                {session.busy && <BusyIcon />}
                <span>{session.busy ? t.auth.forgot.submitting : t.auth.forgot.submit}</span>
              </button>
            </form>
          </>
        )}
        <div className="auth-links">
          <Link className="doc-link" to={routes.resetPassword}>
            {t.auth.common.goToReset}
          </Link>
          <Link className="doc-link" to={routes.login}>
            {t.auth.common.backToLogin}
          </Link>
        </div>
      </section>
    </div>
  )
}
