import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, BusyIcon, FormField } from '@/shared/ui'
import type { ApiError } from '@/shared/api'
import { useI18n } from '@/shared/i18n/context'
import type { SessionSnapshot, SessionStore } from '@/entities/session'
import { ApiErrorAlert, AuthEnvironmentBanners, useRetryCountdown, type AuthRoutes } from './AuthParts'

export function VerifyEmailPage({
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
  const [token, setToken] = useState('')
  const [tokenErr, setTokenErr] = useState('')
  const [apiError, setApiError] = useState<ApiError | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const retryRemaining = useRetryCountdown(apiError?.retryAfterSeconds)

  useEffect(() => {
    headingRef.current?.focus()
    return () => setToken('')
  }, [])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = token.trim()
    setTokenErr('')
    setApiError(null)
    if (!trimmed) {
      setTokenErr(t.auth.validation.tokenRequired)
      return
    }
    const res = await store.verifyEmail({ token: trimmed })
    setToken('')
    if (res.ok) {
      setConfirmed(true)
      return
    }
    setApiError(res.error)
  }

  return (
    <div className="doc-page auth-page">
      <section className="doc-card auth-card" aria-labelledby="verify-title">
        <h1 id="verify-title" ref={headingRef} tabIndex={-1}>
          {t.auth.verify.title}
        </h1>
        <p className="doc-muted">{t.auth.verify.subtitle}</p>
        <AuthEnvironmentBanners session={session} />
        {confirmed ? (
          <div className="edu-stack">
            <Alert tone="success">
              <strong>{t.auth.verify.successTitle}</strong>
              <p>{t.auth.verify.successBody}</p>
            </Alert>
            <Link className="doc-btn doc-btn--primary" to={routes.login}>
              {t.auth.common.backToLogin}
            </Link>
          </div>
        ) : (
          <>
            {apiError && <ApiErrorAlert error={apiError} retryRemaining={retryRemaining} />}
            <form className="edu-form" onSubmit={(e) => void onSubmit(e)} noValidate>
              <FormField
                id="verify-token"
                label={t.auth.common.tokenLabel}
                hint={t.auth.common.tokenHint}
                error={tokenErr}
              >
                <input
                  id="verify-token"
                  type="password"
                  autoComplete="one-time-code"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  aria-invalid={Boolean(tokenErr) || undefined}
                  aria-describedby={tokenErr ? 'verify-token-error' : 'verify-token-hint'}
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
                <span>{session.busy ? t.auth.verify.submitting : t.auth.verify.submit}</span>
              </button>
            </form>
          </>
        )}
        <div className="auth-links">
          <Link className="doc-link" to={routes.login}>
            {t.auth.common.backToLogin}
          </Link>
          <Link className="doc-link" to={routes.home}>
            {t.auth.common.backToHome}
          </Link>
        </div>
      </section>
    </div>
  )
}
