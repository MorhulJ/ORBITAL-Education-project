import { publicAssetUrl } from '../assetUrl'
import { useEffect } from 'react'
import { Modal } from './Elements'
import type { Simulation, Settings } from '../state/model'
import { useSimSelector, useSimSnapshot } from '../hooks/useSimulation'
export const shortcuts = [
  ['Orbit camera', 'Drag'],
  ['Pan camera', 'Right drag'],
  ['Zoom', 'Scroll / pinch'],
  ['Play or pause', 'Space'],
  ['Reset simulation', 'R'],
  ['Change speed', '[   ]'],
  ['Return to overview', 'Home'],
  ['Orbit paths', 'O'],
  ['Body labels', 'L'],
  ['Search bodies', '/'],
  ['Free flight', 'G'],
  ['Fly / climb / boost', 'WASD · Q E · Shift'],
  ['Photo Mode / save PNG', 'P'],
  ['Hide photo controls', 'H'],
  ['Simulation date', 'T'],
  ['Fullscreen', 'F'],
  ['Close or return', 'Esc'],
]
export function Shortcuts({ close }: { close: () => void }) {
  return (
    <Modal title="Controls" close={close}>
      <dl className="shortcuts">
        {shortcuts.map(([name, key]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <kbd>{key}</kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}
export function SettingsPanel({
  sim,
  close,
  change,
}: {
  sim: Simulation
  close: () => void
  change: (k: keyof Settings, v: boolean | string) => void
}) {
  const s = useSimSnapshot(sim, 'settings')
  const inLab = useSimSelector(sim, 'shell', (sh) => sh.inLab)
  useEffect(() => {
    const out = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.settings,.settings-btn')) close()
    }
    document.addEventListener('pointerdown', out)
    return () => document.removeEventListener('pointerdown', out)
  }, [close])
  const toggle = (k: keyof Settings, label: string) => (
    <button role="switch" aria-checked={!!s[k]} className="switch" onClick={() => change(k, !s[k])}>
      {label}
      <i />
    </button>
  )
  return (
    <aside className="settings glass">
      <div className="heading">
        <h2>Settings</h2>
        <button className="goldlink" onClick={close}>
          Done
        </button>
      </div>
      <h3>Display</h3>
      {toggle('orbits', inLab ? 'Predicted paths' : 'Orbit paths')}
      {toggle('labels', 'Body labels')}
      {toggle('trails', 'Motion trails')}
      {toggle('cinematic', 'Cinematic camera')}
      {!inLab && (
        <>
          <h3>Scale</h3>
          <div className="choice">
            {['Illustrated', 'True scale'].map((l, i) => (
              <button
                key={l}
                aria-pressed={s.realistic === !!i}
                onClick={() => change('realistic', !!i)}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="note">
            {s.realistic
              ? 'Radii and distances share one scale. Use the list to find tiny planets.'
              : 'Enlarged bodies and compressed distances. Set starting positions in the calendar.'}
          </p>
        </>
      )}
      <h3>Graphics quality</h3>
      <div className="choice">
        {['Low', 'Medium', 'High', 'Ultra'].map((v) => (
          <button key={v} aria-pressed={s.quality === v} onClick={() => change('quality', v)}>
            {v}
          </button>
        ))}
      </div>
      <p className="note">
        {
          {
            Low: 'Reduced detail and resolution for slower devices.',
            Medium: 'Standard textures and a reduced pixel budget.',
            High: 'Detailed surfaces on approach and a richer starfield.',
            Ultra: 'Maximum available map detail and supersampled imagery.',
          }[s.quality]
        }
      </p>
      {toggle('adaptive', 'Adaptive resolution')}
      {toggle('effects', 'Visual effects')}
      {toggle('fps', 'Show frame rate')}
      <a
        className="credit"
        href={publicAssetUrl('textures/credits.txt')}
        target="_blank"
        rel="noreferrer"
      >
        Imagery and credits · Solar System Scope, NASA ↗
      </a>
    </aside>
  )
}
