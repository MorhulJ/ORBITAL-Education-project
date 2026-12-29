import { Menu, PanelLeftOpen } from 'lucide-react'
import { Details, isNarrow, useOrbitalRuntime } from '@/widgets/viewport'
import { Editor } from './Editor'
import { IconButton } from '@/shared/ui'
import { LabPanel } from './LabPanel'
import { Library } from '@/widgets/catalog'
import { useSimSelector } from '@/entities/simulation/react'
import { formatMessage } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'

export function SandboxScreen() {
  const { t } = useI18n()
  const {
    sim,
    world,
    sidebar,
    sidebarTo,
    select,
    preset,
    edit,
    openLab,
    shot,
    panel,
    closePanel,
    setMessage,
    draft,
  } = useOrbitalRuntime()
  const flight = useSimSelector(sim, 'shell', (s) => s.flight)
  const editing = useSimSelector(sim, 'shell', (s) => s.editing)
  const photo = useSimSelector(sim, 'shell', (s) => s.photo)
  const selected = useSimSelector(sim, 'shell', (s) => s.selected)

  return (
    <>
      {!editing && !photo && (
        <>
          {!flight &&
            (sidebar ? (
              <Library
                key="sandbox"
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
                    <span>{t.nav.scenarios}</span>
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
          {(panel === 'science' || panel === 'files') && (
            <LabPanel
              key={panel}
              tab={panel}
              sim={sim}
              close={closePanel}
              loaded={(name) => {
                select(null)
                setMessage(formatMessage(t.lab.loadedToast, { name }))
              }}
            />
          )}
        </>
      )}
      {panel === 'editor' && world && (
        <Editor
          sim={sim}
          world={world}
          sourceId={draft.id}
          duplicate={draft.duplicate}
          close={closePanel}
          done={(id) => {
            const wasUpdate = !!draft.id && !draft.duplicate
            const name = sim.sandbox.bodies.find((b) => b.id === id)?.name ?? ''
            closePanel()
            select(null)
            setMessage(formatMessage(wasUpdate ? t.editor.updatedToast : t.editor.addedToast, { name }))
          }}
        />
      )}
    </>
  )
}
