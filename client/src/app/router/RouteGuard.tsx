import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import type { AuthRole } from '@/shared/api'
import { Alert, BusyIcon } from '@/shared/ui'
import { useI18n } from '@/shared/i18n/context'
import { useSession } from '../providers/SessionProvider'
import { APP_ROUTES } from './routes'

// UX navigation guard only. The ASP.NET backend enforces actual authentication and authorization.
export function RouteGuard({
  allowedRoles,
  children,
}: {
  allowedRoles?: readonly AuthRole[]
  children: ReactNode
}) {
  const { snapshot } = useSession()
  const { t } = useI18n()
  const location = useLocation()

  if (snapshot.status === 'loading') {
    return (
      <div className="doc-page auth-page">
        <div className="doc-card auth-card" role="status" aria-live="polite">
          <div className="doc-inline">
            <BusyIcon />
            <span>{t.auth.common.checkingSession}</span>
          </div>
        </div>
      </div>
    )
  }

  if (snapshot.status !== 'authenticated' || !snapshot.user) {
    const returnTo = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`${APP_ROUTES.login}?returnTo=${returnTo}`} replace />
  }

  if (allowedRoles && !allowedRoles.includes(snapshot.user.role)) {
    return (
      <div className="doc-page auth-page">
        <section className="doc-card auth-card">
          <Alert tone="error">{t.apiErrors.forbidden}</Alert>
        </section>
      </div>
    )
  }

  return <>{children}</>
}
