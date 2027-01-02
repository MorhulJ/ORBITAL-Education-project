import { Link } from 'react-router'
import { ArrowRight, Boxes, Compass, ShieldCheck, UserCheck } from 'lucide-react'
import { Alert, Badge } from '@/shared/ui'
import { formatMessage } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import type { SessionSnapshot } from '@/entities/session'

export interface HomeRoutes {
  readonly explore: string
  readonly sandbox: string
  readonly login: string
  readonly register: string
  readonly account: string
}

export function HomeScreen({ session, routes }: { session: SessionSnapshot; routes: HomeRoutes }) {
  const { t } = useI18n()
  const user = session.status === 'authenticated' ? session.user : null

  return (
    <div className="doc-page home-page">
      <section className="home-hero">
        <p className="home-eyebrow">{t.home.eyebrow}</p>
        <h1>{t.home.title}</h1>
        <p className="home-subtitle">{t.home.subtitle}</p>
        {session.isMock && <Alert tone="warning">{t.home.mockModeNotice}</Alert>}
        {session.status === 'unavailable' && <Alert tone="info">{t.home.staticModeNotice}</Alert>}
      </section>

      <div className="home-grid">
        <section className="doc-card home-card" aria-labelledby="home-guest-heading">
          <div className="doc-card__head">
            <h2 id="home-guest-heading">{t.home.guestHeading}</h2>
            <Badge tone="accent">{t.home.guestBadge}</Badge>
          </div>
          <p className="doc-muted">{t.home.guestDescription}</p>
          <div className="home-actions">
            <Link className="doc-btn doc-btn--primary" to={routes.explore}>
              <Compass size={18} aria-hidden="true" />
              <span>{t.home.openExplore}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <small className="doc-muted">{t.home.openExploreNote}</small>

            <Link className="doc-btn doc-btn--secondary" to={routes.sandbox}>
              <Boxes size={18} aria-hidden="true" />
              <span>{t.home.openSandbox}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <small className="doc-muted">{t.home.openSandboxNote}</small>
          </div>
        </section>

        <section className="doc-card home-card" aria-labelledby="home-account-heading">
          <div className="doc-card__head">
            <h2 id="home-account-heading">{t.home.accountHeading}</h2>
            <Badge tone={user ? 'success' : 'neutral'}>
              {user ? t.auth.roles[user.role] : t.home.teacherBadge}
            </Badge>
          </div>
          {user ? (
            <>
              <p className="doc-muted">
                {formatMessage(t.home.signedInDescription, {
                  name: user.displayName,
                  role: t.auth.roles[user.role],
                })}
              </p>
              <div className="home-actions">
                <Link className="doc-btn doc-btn--primary" to={routes.account}>
                  <UserCheck size={18} aria-hidden="true" />
                  <span>{t.home.openAccountAction}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="doc-muted">{t.home.signedOutDescription}</p>
              <div className="home-actions">
                <Link className="doc-btn doc-btn--primary" to={routes.login}>
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>{t.home.signInAction}</span>
                </Link>
                <Link className="doc-btn doc-btn--secondary" to={routes.register}>
                  <span>{t.home.registerAction}</span>
                </Link>
              </div>
            </>
          )}
          <p className="home-roadmap">{t.home.roadmapNote}</p>
        </section>
      </div>
    </div>
  )
}
