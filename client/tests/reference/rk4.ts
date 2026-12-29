import type { Body } from '../../src/shared/lib/physics/model'

// Independent comparison in kilometres and seconds. This sums directed
// forces over all neighbours with a separate gravitational constant. It
// deliberately shares no acceleration, unit conversion or stepping code
// with the simulator. Only use it before any bodies touch.
export function reference(bodies: Body[], step: number) {
  const mu = bodies.map((b) => 398600.4418 * b.mass)
  const state = Float64Array.from(
    bodies.flatMap((b) => [...b.position.map((x) => x * 1000), ...b.velocity]),
  )
  const scratch = () => new Float64Array(state.length)
  const a = scratch(),
    b = scratch(),
    c = scratch(),
    d = scratch(),
    tmp = scratch()

  function derivative(s: Float64Array, output: Float64Array) {
    for (let i = 0; i < s.length; i += 6) {
      output[i] = s[i + 3]
      output[i + 1] = s[i + 4]
      output[i + 2] = s[i + 5]
      output[i + 3] = output[i + 4] = output[i + 5] = 0
      for (let j = 0; j < s.length; j += 6) {
        if (i === j) continue
        const x = s[j] - s[i],
          y = s[j + 1] - s[i + 1],
          z = s[j + 2] - s[i + 2]
        const scale = mu[j / 6] / (x * x + y * y + z * z) ** 1.5
        output[i + 3] += x * scale
        output[i + 4] += y * scale
        output[i + 5] += z * scale
      }
    }
  }
  function stage(k: Float64Array, fraction: number, output: Float64Array) {
    for (let i = 0; i < state.length; i++) tmp[i] = state[i] + k[i] * step * fraction
    derivative(tmp, output)
  }
  return {
    state,
    advance(seconds: number) {
      for (let t = 0; t < seconds; t += step) {
        derivative(state, a)
        stage(a, 0.5, b)
        stage(b, 0.5, c)
        stage(c, 1, d)
        for (let i = 0; i < state.length; i++)
          state[i] += (step * (a[i] + 2 * b[i] + 2 * c[i] + d[i])) / 6
      }
    },
    differenceMeters(other: Body[] | Float64Array) {
      let peak = 0
      for (let i = 0; i < mu.length; i++) {
        const idx = 6 * i
        const x = other instanceof Float64Array ? other[idx] : other[i].position[0] * 1000
        const y = other instanceof Float64Array ? other[idx + 1] : other[i].position[1] * 1000
        const z = other instanceof Float64Array ? other[idx + 2] : other[i].position[2] * 1000
        peak = Math.max(peak, 1000 * Math.hypot(x - state[idx], y - state[idx + 1], z - state[idx + 2]))
      }
      return peak
    },
  }
}
