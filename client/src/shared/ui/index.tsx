import { publicAssetUrl } from '@/shared/config/assetUrl'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { X } from 'lucide-react'
import { bodies } from '@/shared/lib/astronomy'
const core = new Set<string>(bodies.slice(0, 10).map((b) => b.id))
export function IconButton({
  title,
  children,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { title: string }) {
  return (
    <button type="button" className={'icon ' + className} aria-label={title} title={title} {...props}>
      {children}
    </button>
  )
}
export function Close({ close, title }: { close: () => void; title?: string }) {
  return (
    <IconButton title={title ?? 'Close'} onClick={close}>
      <X size={18} />
    </IconButton>
  )
}
export function Modal({
  title,
  close,
  closeTitle,
  children,
}: {
  title: string
  close: () => void
  closeTitle?: string
  children: ReactNode
}) {
  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section className="glass modal" aria-label={title} role="dialog" aria-modal="true">
        <div className="heading">
          <h2>{title}</h2>
          <Close close={close} title={closeTitle} />
        </div>
        {children}
      </section>
    </div>
  )
}
export function Thumb({ id, color }: { id: string; color?: string }) {
  return color ? (
    <i
      className="orb"
      style={{
        background: 'radial-gradient(circle at 30% 25%,#fffb,' + color + ' 29%,#0007 90%),' + color,
        boxShadow: '0 0 16px ' + color + '33',
      }}
    />
  ) : (
    <img
      className={'thumb ' + id}
      src={publicAssetUrl(`${core.has(id) ? 'textures/' : 'minor/'}${id}.png`)}
      alt=""
      draggable={false}
    />
  )
}
