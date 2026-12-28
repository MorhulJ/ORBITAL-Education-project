import { ChevronLeft, ChevronRight, Menu, PanelLeftOpen } from 'lucide-react'
import { route } from '../components/CameraTools'
import { Calendar } from '../components/Calendar'
import { Details } from '../components/Details'
import { IconButton } from '../components/Elements'
import { Library } from '../components/Library'
import { useSimSelector } from '../hooks/useSimulation'
import { tourCaption } from '../i18n'
import { useI18n } from '../i18n/context'
import { isNarrow, useOrbitalRuntime } from '../app/runtime'

export function ExploreScreen() {
  const { locale, t } = useI18n()
  const {
    sim,
    tour,
    leg,
    travel,
    sidebar,
    sidebarTo,
    select,
    preset,
    edit,
    openLab,
    shot,
    panel,
    setDate,
    closePanel,
  } = useOrbitalRuntime()
  const flight = useSimSelector(sim, 'shell', (s) => s.flight)
  const editing = useSimSelector(sim, 'shell', (s) => s.editing)
  const photo = useSimSelector(sim, 'shell', (s) => s.photo)
  const selected = useSimSelector(sim, 'shell', (s) => s.selected)

  if (editing || photo) return null

  return (
    <>
      {tour && (
        <div className="route glass">
          <IconButton title={t.camera.previousView} onClick={() => travel(leg - 1)}>
            <ChevronLeft />
          </IconButton>
          <span>
            <b>
              {leg + 1} / {route.length}
            </b>{' '}
            {tourCaption(locale, leg, route[leg][2])}
          </span>
          <IconButton title={t.camera.nextView} onClick={() => travel(leg + 1)}>
            <ChevronRight />
          </IconButton>
        </div>
      )}
      {!flight &&
        (sidebar ? (
          <Library
            key="explore"
            sim={sim}
            select={select}
            collapse={() => sidebarTo(false)}
            preset={preset}
            add={() => edit()}
            open={openLab}
          />
        ) : (
          <IconButton
            title={t.nav.showSidebar}
            className="open-sidebar glass"
            onClick={() => sidebarTo(true)}
          >
            {isNarrow() ? (
              <>
                <Menu />
                <span>{t.nav.bodies}</span>
              </>
            ) : (
              <PanelLeftOpen />
            )}
          </IconButton>
        ))}
      {selected && (
        <Details
          sim={sim}
          select={select}
          shot={shot}
          frame={(nextShot) => select(sim.selected, nextShot)}
          edit={edit}
          remove={(id) => {
            sim.removeBody(id)
            select(null)
          }}
        />
      )}
      {panel === 'calendar' && <Calendar sim={sim} apply={setDate} close={closePanel} />}
    </>
  )
}
