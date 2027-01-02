import { Link, NavLink, useNavigate } from 'react-router'
import { Boxes, Compass, Contrast, Globe, LogOut, UserCircle2 } from 'lucide-react'
import { publicAssetUrl } from '@/shared/config/assetUrl'
import { Badge, IconButton } from '@/shared/ui'
import { useI18n } from '@/shared/i18n/context'
import { useSimSelector } from '@/entities/simulation/react'
import { useOrbitalRuntime } from '@/widgets/viewport'
import { useSession } from '../providers/SessionProvider'
import { APP_ROUTES } from '../router/routes'

export function DocumentHeader() {
  const { locale, setLocale, t } = useI18n()
  const { sim, change } = useOrbitalRuntime()
  const { store, snapshot } = useSession()
  const navigate = useNavigate()
  const projector = useSimSelector(sim, 'settings', (s) => s.projector)
  const user = snapshot.status === 'authenticated' ? snapshot.user : null

  const onSignOut = async () => {
    const res = await store.logout()
    if (res.ok) void navigate(APP_ROUTES.home, { replace: true })
  }

  return (
    <header className="doc-header">
      <Link className="brand doc-brand" to={APP_ROUTES.home}>
        <img src={publicAssetUrl('orbital.svg')} alt="" />
        <span>
          ORBITAL<sup>2.0</sup>
        </span>
      </Link>

      <nav className="doc-nav" aria-label={t.nav.primaryModes}>
        <NavLink to={APP_ROUTES.home} end>
          <span>{t.home.navHome}</span>
        </NavLink>
        <NavLink to={APP_ROUTES.explore}>
          <Compass size={16} aria-hidden="true" />
          <span>{t.nav.explore}</span>
        </NavLink>
        <NavLink to={APP_ROUTES.sandbox}>
          <Boxes size={16} aria-hidden="true" />
          <span>{t.nav.sandbox}</span>
        </NavLink>
      </nav>

      <div className="doc-header__actions">
        <IconButton
          title={locale === 'uk' ? 'Switch to English' : 'Перемкнути на українську'}
          onClick={() => setLocale(locale === 'uk' ? 'en' : 'uk')}
        >
          <Globe size={18} aria-hidden="true" />
          <span className="doc-lang-code">{locale.toUpperCase()}</span>
        </IconButton>

        <IconButton
          title={t.settings.projector}
          aria-pressed={projector}
          onClick={() => change('projector', !projector)}
        >
          <Contrast size={18} aria-hidden="true" />
        </IconButton>

        {user ? (
          <div className="doc-user-controls">
            <NavLink className="doc-user-link" to={APP_ROUTES.account}>
              <UserCircle2 size={18} aria-hidden="true" />
              <span className="doc-user-name">{user.displayName}</span>
              <Badge tone="success">{t.auth.roles[user.role]}</Badge>
            </NavLink>
            <IconButton
              title={t.auth.account.logout}
              disabled={snapshot.busy}
              onClick={() => void onSignOut()}
            >
              <LogOut size={18} aria-hidden="true" />
            </IconButton>
          </div>
        ) : (
          <div className="doc-user-controls">
            <Badge tone="neutral">{t.home.guestPill}</Badge>
            <NavLink className="doc-signin-link" to={APP_ROUTES.login}>
              {t.home.navSignIn}
            </NavLink>
          </div>
        )}
      </div>
    </header>
  )
}
