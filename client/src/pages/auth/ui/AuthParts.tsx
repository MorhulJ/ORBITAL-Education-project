import { useEffect, useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Alert, IconButton } from '@/shared/ui'
import type { ApiError } from '@/shared/api'
import { formatMessage } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import type { SessionSnapshot } from '@/entities/session'

export interface AuthRoutes {
  readonly home: string
  readonly explore: string
  readonly login: string
  readonly register: string
  readonly verify: string
  readonly forgotPassword: string
  readonly resetPassword: string
  readonly account: string
}

export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  invalid,
  describedBy,
  disabled,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  autoComplete: InputHTMLAttributes<HTMLInputElement>['autoComplete']
  invalid?: boolean
  describedBy?: string
  disabled?: boolean
}) {
  const { t } = useI18n()
  const [visible, setVisible] = useState(false)

  return (
    <div className="edu-password">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        required
      />
      <IconButton
        className="edu-password__toggle"
        title={visible ? t.auth.common.hidePassword : t.auth.common.showPassword}
        aria-pressed={visible}
        onClick={() => setVisible((prev) => !prev)}
        disabled={disabled}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </IconButton>
    </div>
  )
}

export function useRetryCountdown(seconds: number | undefined): number {
  const [state, setState] = useState(() => ({ source: seconds, remaining: seconds ?? 0 }))
  if (state.source !== seconds) {
    setState({ source: seconds, remaining: seconds ?? 0 })
  }

  useEffect(() => {
    if (state.remaining <= 0) return
    const timer = setTimeout(() => {
      setState((prev) => ({ ...prev, remaining: Math.max(0, prev.remaining - 1) }))
    }, 1000)
    return () => clearTimeout(timer)
  }, [state.remaining])

  return state.remaining
}

export function ApiErrorAlert({ error, retryRemaining }: { error: ApiError; retryRemaining?: number }) {
  const { t } = useI18n()
  const baseMessage = t.apiErrors[error.code]
  const retryText =
    error.code === 'rate_limited' && retryRemaining && retryRemaining > 0
      ? ' ' + formatMessage(t.auth.common.retryIn, { seconds: retryRemaining })
      : ''

  return (
    <Alert tone="error" traceId={error.traceId} traceLabel={t.auth.common.traceLabel}>
      {baseMessage}
      {retryText}
    </Alert>
  )
}

export function AuthEnvironmentBanners({ session }: { session: SessionSnapshot }) {
  const { t } = useI18n()
  return (
    <>
      {session.isMock && <Alert tone="warning">{t.auth.common.mockBanner}</Alert>}
      {session.status === 'unavailable' && (
        <Alert tone="warning">{t.auth.common.unavailableBanner}</Alert>
      )}
    </>
  )
}
