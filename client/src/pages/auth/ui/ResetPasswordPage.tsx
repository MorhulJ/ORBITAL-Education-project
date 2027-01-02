import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, BusyIcon, FormField } from '@/shared/ui'
import type { ApiError } from '@/shared/api'
import { useI18n } from '@/shared/i18n/context'
import type { SessionSnapshot, SessionStore } from '@/entities/session'
import { isValidNewPassword } from '../model/validation'
import {
  ApiErrorAlert,
  AuthEnvironmentBanners,
  PasswordInput,
  useRetryCountdown,
  type AuthRoutes,
} from './AuthParts'

export function ResetPasswordPage({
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
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<ApiError | null>(null)
  const [done, setDone] = useState(false)
  const retryRemaining = useRetryCountdown(apiError?.retryAfterSeconds)

  useEffect(() => {
    headingRef.current?.focus()
    return () => {
      setToken('')
      setNewPassword('')
      setConfirm('')
    }
  }, [])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    const trimmed = token.trim()
    if (!trimmed) nextErrors['token'] = t.auth.validation.tokenRequired
    if (!isValidNewPassword(newPassword)) nextErrors['password'] = t.auth.validation.passwordLength
    if (confirm !== newPassword) nextErrors['confirm'] = t.auth.validation.passwordMismatch
    setErrors(nextErrors)
    setApiError(null)
    if (Object.keys(nextErrors).length > 0) return

    const res = await store.completePasswordReset({ token: trimmed, newPassword })
    setToken('')
    setNewPassword('')
    setConfirm('')
    if (res.ok) {
      setDone(true)
      return
    }
    setApiError(res.error)
  }

  return (
    <div className="doc-page auth-page">
      <section className="doc-card auth-card" aria-labelledby="reset-title">
        <h1 id="reset-title" ref={headingRef} tabIndex={-1}>
          {t.auth.reset.title}
        </h1>
        <p className="doc-muted">{t.auth.reset.subtitle}</p>
        <AuthEnvironmentBanners session={session} />
        {done ? (
          <div className="edu-stack">
            <Alert tone="success">
              <strong>{t.auth.reset.successTitle}</strong>
              <p>{t.auth.reset.successBody}</p>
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
                id="reset-token"
                label={t.auth.common.tokenLabel}
                hint={t.auth.common.tokenHint}
                error={errors['token']}
              >
                <input
                  id="reset-token"
                  type="password"
                  autoComplete="one-time-code"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  aria-invalid={Boolean(errors['token']) || undefined}
                  aria-describedby={errors['token'] ? 'reset-token-error' : 'reset-token-hint'}
                  disabled={session.busy}
                  required
                />
              </FormField>

              <FormField
                id="reset-password"
                label={t.auth.reset.newPasswordLabel}
                hint={t.auth.common.passwordHint}
                error={errors['password']}
              >
                <PasswordInput
                  id="reset-password"
                  value={newPassword}
                  onChange={setNewPassword}
                  autoComplete="new-password"
                  invalid={Boolean(errors['password'])}
                  describedBy={errors['password'] ? 'reset-password-error' : 'reset-password-hint'}
                  disabled={session.busy}
                />
              </FormField>

              <FormField
                id="reset-confirm"
                label={t.auth.common.confirmPasswordLabel}
                error={errors['confirm']}
              >
                <PasswordInput
                  id="reset-confirm"
                  value={confirm}
                  onChange={setConfirm}
                  autoComplete="new-password"
                  invalid={Boolean(errors['confirm'])}
                  describedBy={errors['confirm'] ? 'reset-confirm-error' : undefined}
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
                <span>{session.busy ? t.auth.reset.submitting : t.auth.reset.submit}</span>
              </button>
            </form>
          </>
        )}
        <div className="auth-links">
          <Link className="doc-link" to={routes.login}>
            {t.auth.common.backToLogin}
          </Link>
        </div>
      </section>
    </div>
  )
}
