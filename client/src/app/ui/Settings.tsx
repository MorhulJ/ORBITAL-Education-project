import { publicAssetUrl } from '@/shared/config/assetUrl'
import { Modal, useModal } from '@/shared/ui'
import type { Simulation, Settings } from '@/entities/simulation'
import { useSimSelector, useSimSnapshot } from '@/entities/simulation/react'
import { useI18n } from '@/shared/i18n/context'

export function Shortcuts({ close }: { close: () => void }) {
  const { t } = useI18n()
  return (
    <Modal title={t.shortcuts.title} close={close} closeTitle={t.shortcuts.close}>
      <dl className="shortcuts">
        {t.shortcuts.items.map(([name, key]) => (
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
  const { locale, setLocale, t } = useI18n()
  const s = useSimSnapshot(sim, 'settings')
  const inLab = useSimSelector(sim, 'shell', (sh) => sh.inLab)
  const ref = useModal()
  const toggle = (k: keyof Settings, label: string) => (
    <button role="switch" aria-checked={!!s[k]} className="switch" onClick={() => change(k, !s[k])}>
      {label}
      <i />
    </button>
  )
  return (
    <dialog
      ref={ref}
      className="settings-layer"
      aria-label={t.settings.title}
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <section className="settings glass">
        <div className="heading">
          <h2>{t.settings.title}</h2>
          <button className="goldlink" onClick={close}>
            {t.settings.done}
          </button>
        </div>
        <h3>{t.settings.language}</h3>
        <div className="choice" role="group" aria-label={t.settings.language}>
          <button type="button" aria-pressed={locale === 'uk'} onClick={() => setLocale('uk')}>
            {t.settings.languageUk}
          </button>
          <button type="button" aria-pressed={locale === 'en'} onClick={() => setLocale('en')}>
            {t.settings.languageEn}
          </button>
        </div>
        <h3>{t.settings.accessibility}</h3>
        {toggle('projector', t.settings.projector)}
        {toggle('reducedMotion', t.settings.reducedMotion)}
        {toggle('shortcuts', t.settings.shortcuts)}
        <h3>{t.settings.display}</h3>
        {toggle('orbits', inLab ? t.settings.predictedPaths : t.settings.orbitPaths)}
        {toggle('labels', t.settings.bodyLabels)}
        {toggle('trails', t.settings.motionTrails)}
        {toggle('cinematic', t.settings.cinematicCamera)}
        {!inLab && (
          <>
            <h3>{t.settings.scale}</h3>
            <div className="choice">
              {[t.settings.illustrated, t.settings.trueScale].map((l, i) => (
                <button
                  key={l}
                  aria-pressed={s.realistic === !!i}
                  onClick={() => change('realistic', !!i)}
                >
                  {l}
                </button>
              ))}
            </div>
            <p className="note">{s.realistic ? t.settings.trueScaleNote : t.settings.illustratedNote}</p>
          </>
        )}
        <h3>{t.settings.quality}</h3>
        <div className="choice">
          {(['Low', 'Medium', 'High', 'Ultra'] as const).map((v) => (
            <button key={v} aria-pressed={s.quality === v} onClick={() => change('quality', v)}>
              {t.settings.qualityLabels[v]}
            </button>
          ))}
        </div>
        <p className="note">{t.settings.qualityNotes[s.quality]}</p>
        {toggle('adaptive', t.settings.adaptiveResolution)}
        {toggle('effects', t.settings.visualEffects)}
        {toggle('fps', t.settings.showFps)}
        <a
          className="credit"
          href={publicAssetUrl('textures/credits.txt')}
          target="_blank"
          rel="noreferrer"
        >
          {t.settings.credits}
        </a>
        <a
          className="credit"
          href={publicAssetUrl('THIRD-PARTY-NOTICES.txt')}
          target="_blank"
          rel="noreferrer"
        >
          {t.settings.notices}
        </a>
      </section>
    </dialog>
  )
}
