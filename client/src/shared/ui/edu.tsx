import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info, LoaderCircle, TriangleAlert } from 'lucide-react'

export type AlertTone = 'info' | 'success' | 'warning' | 'error'

const ALERT_ICONS: Record<AlertTone, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: TriangleAlert,
  error: AlertCircle,
}

export function Alert({
  tone,
  children,
  traceId,
  traceLabel,
}: {
  tone: AlertTone
  children: ReactNode
  traceId?: string
  traceLabel?: string
}) {
  const Icon = ALERT_ICONS[tone]
  const role = tone === 'error' ? 'alert' : 'status'
  return (
    <div className={`edu-alert edu-alert--${tone}`} role={role}>
      <Icon size={18} aria-hidden="true" />
      <div className="edu-alert__body">
        <div>{children}</div>
        {traceId && (
          <small className="edu-alert__trace">
            {traceLabel ? `${traceLabel}: ` : ''}
            <code>{traceId}</code>
          </small>
        )}
      </div>
    </div>
  )
}

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning'

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`edu-badge edu-badge--${tone}`}>{children}</span>
}

export function FormField({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="edu-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && (
        <small id={`${id}-hint`} className="edu-field__hint">
          {hint}
        </small>
      )}
      {error && (
        <small id={`${id}-error`} className="edu-field__error" role="alert">
          {error}
        </small>
      )}
    </div>
  )
}

export function BusyIcon() {
  return <LoaderCircle size={16} className="edu-spin" aria-hidden="true" />
}
