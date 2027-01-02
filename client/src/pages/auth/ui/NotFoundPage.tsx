import { Link } from 'react-router'
import { useI18n } from '@/shared/i18n/context'
import type { AuthRoutes } from './AuthParts'

export function NotFoundPage({ routes }: { routes: Pick<AuthRoutes, 'home' | 'explore'> }) {
  const { t } = useI18n()
  return (
    <div className="doc-page auth-page">
      <section className="doc-card auth-card" aria-labelledby="notfound-title">
        <h1 id="notfound-title">{t.auth.notFound.title}</h1>
        <p className="doc-muted">{t.auth.notFound.body}</p>
        <div className="home-actions">
          <Link className="doc-btn doc-btn--primary" to={routes.home}>
            {t.auth.notFound.home}
          </Link>
          <Link className="doc-btn doc-btn--secondary" to={routes.explore}>
            {t.auth.notFound.explore}
          </Link>
        </div>
      </section>
    </div>
  )
}
