import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { LogOut, ShieldAlert } from 'lucide-react'
import { Alert, Badge, BusyIcon, FormField } from '@/shared/ui'
import type { ApiError } from '@/shared/api'
import { useI18n } from '@/shared/i18n/context'
import type { SessionSnapshot, SessionStore } from '@/entities/session'
import { isValidCurrentPassword, isValidNewPassword } from '../model/validation'
import { ApiErrorAlert, AuthEnvironmentBanners, PasswordInput, type AuthRoutes } from './AuthParts'

export function AccountPage({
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
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<ApiError | null>(null)
  const [pwChanged, setPwChanged] = useState(false)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const user = session.user
  if (!user) return null

  const onChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!isValidCurrentPassword(currentPassword))
      nextErrors['current'] = t.auth.validation.passwordRequired
    if (!isValidNewPassword(newPassword)) nextErrors['new'] = t.auth.validation.passwordLength
    if (confirm !== newPassword) nextErrors['confirm'] = t.auth.validation.passwordMismatch
    setErrors(nextErrors)
    setApiError(null)
    setPwChanged(false)
    if (Object.keys(nextErrors).length > 0) return

    const res = await store.changePassword({ currentPassword, newPassword })
    setCurrentPassword('')
    setNewPassword('')
    setConfirm('')
    if (res.ok) {
      setPwChanged(true)
      return
    }
    setApiError(res.error)
  }

  const handleLogout = async (all: boolean) => {
    setApiError(null)
    const res = all ? await store.logoutAll() : await store.logout()
    if (res.ok) {
      void navigate(routes.home, { replace: true })
      return
    }
    setApiError(res.error)
  }

  return (
    <div className="doc-page account-page">
      <div className="account-header">
        <h1 ref={headingRef} tabIndex={-1}>
          {t.auth.account.title}
        </h1>
        <p className="doc-muted">{t.auth.account.subtitle}</p>
        <AuthEnvironmentBanners session={session} />
      </div>

      <div className="account-grid">
        <section className="doc-card" aria-labelledby="account-profile-heading">
          <div className="doc-card__head">
            <h2 id="account-profile-heading">{t.auth.account.profileHeading}</h2>
            <Badge tone="success">{t.auth.roles[user.role]}</Badge>
          </div>
          <dl className="account-dl">
            <div>
              <dt>{t.auth.account.displayName}</dt>
              <dd>{user.displayName}</dd>
            </div>
            <div>
              <dt>{t.auth.account.role}</dt>
              <dd>{t.auth.roles[user.role]}</dd>
            </div>
            <div>
              <dt>{t.auth.account.accountId}</dt>
              <dd>
                <code>{user.id}</code>
              </dd>
            </div>
          </dl>
          <p className="home-roadmap">{t.auth.account.comingSoonNote}</p>
        </section>

        <section className="doc-card" aria-labelledby="account-sessions-heading">
          <h2 id="account-sessions-heading">{t.auth.account.sessionsHeading}</h2>
          <p className="doc-muted">{t.auth.account.sessionsNote}</p>
          <div className="home-actions">
            <button
              type="button"
              className="doc-btn doc-btn--secondary"
              disabled={session.busy}
              aria-busy={session.busy}
              onClick={() => void handleLogout(false)}
            >
              {session.busy ? <BusyIcon /> : <LogOut size={16} aria-hidden="true" />}
              <span>{session.busy ? t.auth.account.loggingOut : t.auth.account.logout}</span>
            </button>
            <button
              type="button"
              className="doc-btn doc-btn--danger"
              disabled={session.busy}
              aria-busy={session.busy}
              onClick={() => void handleLogout(true)}
            >
              <ShieldAlert size={16} aria-hidden="true" />
              <span>{t.auth.account.logoutAll}</span>
            </button>
          </div>
          <small className="doc-muted">{t.auth.common.guardNote}</small>
        </section>

        <section className="doc-card account-span" aria-labelledby="account-password-heading">
          <h2 id="account-password-heading">{t.auth.account.passwordHeading}</h2>
          {pwChanged && <Alert tone="success">{t.auth.account.passwordChanged}</Alert>}
          {apiError && <ApiErrorAlert error={apiError} />}
          <form className="edu-form" onSubmit={(e) => void onChangePassword(e)} noValidate>
            <FormField
              id="pw-current"
              label={t.auth.account.currentPasswordLabel}
              error={errors['current']}
            >
              <PasswordInput
                id="pw-current"
                value={currentPassword}
                onChange={setCurrentPassword}
                autoComplete="current-password"
                invalid={Boolean(errors['current'])}
                describedBy={errors['current'] ? 'pw-current-error' : undefined}
                disabled={session.busy}
              />
            </FormField>

            <FormField
              id="pw-new"
              label={t.auth.account.newPasswordLabel}
              hint={t.auth.common.passwordHint}
              error={errors['new']}
            >
              <PasswordInput
                id="pw-new"
                value={newPassword}
                onChange={setNewPassword}
                autoComplete="new-password"
                invalid={Boolean(errors['new'])}
                describedBy={errors['new'] ? 'pw-new-error' : 'pw-new-hint'}
                disabled={session.busy}
              />
            </FormField>

            <FormField
              id="pw-confirm"
              label={t.auth.common.confirmPasswordLabel}
              error={errors['confirm']}
            >
              <PasswordInput
                id="pw-confirm"
                value={confirm}
                onChange={setConfirm}
                autoComplete="new-password"
                invalid={Boolean(errors['confirm'])}
                describedBy={errors['confirm'] ? 'pw-confirm-error' : undefined}
                disabled={session.busy}
              />
            </FormField>

            <button
              type="submit"
              className="doc-btn doc-btn--primary"
              aria-busy={session.busy}
              disabled={session.busy}
            >
              {session.busy && <BusyIcon />}
              <span>
                {session.busy ? t.auth.account.changingPassword : t.auth.account.changePasswordSubmit}
              </span>
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
