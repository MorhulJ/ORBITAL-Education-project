import { Menu, PanelLeftOpen } from 'lucide-react'
import { Details } from '../components/Details'
import { Editor } from '../components/Editor'
import { IconButton } from '../components/Elements'
import { LabPanel } from '../components/LabPanel'
import { Library } from '../components/Library'
import { useSimSelector } from '../hooks/useSimulation'
import { formatMessage } from '../i18n'
import { useI18n } from '../i18n/context'
import { isNarrow, useOrbitalRuntime } from '../app/runtime'

export function SandboxScreen() {
  const { t } = useI18n()
  const {
    sim,
    worldRef,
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
    draftRef,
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
      {panel === 'editor' && worldRef.current && (
        <Editor
          sim={sim}
          world={worldRef.current}
          sourceId={draftRef.current.id}
          duplicate={draftRef.current.duplicate}
          close={closePanel}
          done={(id) => {
            const wasUpdate = !!draftRef.current.id && !draftRef.current.duplicate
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
