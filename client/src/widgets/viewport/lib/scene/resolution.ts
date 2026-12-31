import type { Settings } from '@/entities/simulation'

/** Change pixel ratio in coarse increments after sustained load only. This
 * avoids repeatedly reallocating the drawing buffer during a camera transfer. */
export class AdaptiveResolution {
  private under = 0
  private over = 0
  private current: Settings['quality'] = 'High'
  private factor = 1
  sample(fps: number) {
    this.under = fps < 43 ? this.under + 1 : 0
    this.over = fps > 57 ? this.over + 1 : 0
    if (this.under > 2 || this.over > 6) {
      const step = this.under > 2 ? -0.12 : 0.06
      this.factor = Math.min(1, Math.max(0.66, this.factor + step))
      this.under = this.over = 0
    }
  }
  ratio(s: Settings, still: boolean, dpr: number, width: number, height: number) {
    if (this.current !== s.quality || !s.adaptive) {
      this.current = s.quality
      this.factor = 1
      this.under = this.over = 0
    }
    const cap = { Low: 0.8, Medium: 1.2, High: 1.8, Ultra: 2.5 }[s.quality]
    const base = Math.min(cap, s.quality === 'Ultra' ? Math.max(dpr, 1.5) : dpr)
    const limit = Math.sqrt((s.quality === 'Ultra' ? 12000000 : 7500000) / Math.max(1, width * height))
    return Math.min(limit, base) * (still ? 1 : this.factor)
  }
}
