import { EARTH_TILT_DEG, type AstroBody, type BodyId } from './astronomy'

const DEG = Math.PI / 180
const TAU = Math.PI * 2
type Point3 = [number, number, number]

function julianCenturies(utcMs: number) {
  return (utcMs - Date.UTC(2000, 0, 1, 12)) / (36525 * 86400000)
}

const poleRadius = Math.sin(EARTH_TILT_DEG * DEG)
const poleHeight = Math.cos(EARTH_TILT_DEG * DEG)

/** Mean geographic north in the same J2000 frame as createDateOrbit (1800–2050). */
export function earthNorthPole(utcMs: number, out: Point3 = [0, 0, 0]): Point3 {
  // IAU 2006 ψ_A, linear term in arcseconds per Julian century. The pole
  // points toward ecliptic longitude 90° − ψ_A. Ecliptic (x,y,z) maps to (x,z,−y).
  const psi = (5038.481507 / 3600) * DEG * julianCenturies(utcMs)
  out[0] = poleRadius * Math.sin(psi)
  out[1] = poleHeight
  out[2] = -poleRadius * Math.cos(psi)
  return out
}

function orbitalFrame(body: AstroBody, startAngle: number) {
  const node = body.node * DEG
  const argument = (body.periapsis - body.node) * DEG
  const cosI = Math.cos(body.inclination * DEG)
  const sinI = Math.sin(body.inclination * DEG)
  const e = body.eccentricity
  const axisRatio = Math.sqrt(1 - e * e)

  // The scene's +Y is ecliptic north, so increasing longitude goes toward -Z.
  // Unproject the desired starting bearing into the inclined orbit, then
  // convert true anomaly to eccentric anomaly to establish the time origin.
  const bearing = -startAngle - node
  const trueAnomaly = Math.atan2(Math.sin(bearing) / cosI, Math.cos(bearing)) - argument
  const E = Math.atan2(axisRatio * Math.sin(trueAnomaly), e + Math.cos(trueAnomaly))

  // Unit vectors from the focus toward periapsis and 90° beyond periapsis.
  const cn = Math.cos(node),
    sn = Math.sin(node)
  const ca = Math.cos(argument),
    sa = Math.sin(argument)
  return {
    startAngle,
    axisRatio,
    meanAtStart: E - e * Math.sin(E),
    px: cn * ca - sn * sa * cosI,
    py: sa * sinI,
    pz: -sn * ca - cn * sa * cosI,
    qx: -cn * sa - sn * ca * cosI,
    qy: ca * sinI,
    qz: sn * sa - cn * ca * cosI,
  }
}

// Each catalogue entry keeps one orientation, shared by its path and live pose.
const frames = new WeakMap<AstroBody, ReturnType<typeof orbitalFrame>>()

/**
 * Keplerian position relative to the parent in any consistent distance unit.
 * The start angle is atan2(z,x) at day zero, in radians. A supplied output
 * tuple can be reused in the render loop. The Sun stays at the origin.
 */
export function orbitPosition(
  body: AstroBody,
  days: number,
  semiMajorAxis: number,
  startAngle: number,
  out: Point3 = [0, 0, 0],
): Point3 {
  if (!body.period || semiMajorAxis === 0) {
    out[0] = out[1] = out[2] = 0
    return out
  }
  let frame = frames.get(body)
  if (!frame || frame.startAngle !== startAngle) {
    frame = orbitalFrame(body, startAngle)
    frames.set(body, frame)
  }

  // Advancing the mean anomaly directly makes the motion independent of
  // frame rate. Solve M = E - e sin(E) with bounded Newton iterations.
  const M = frame.meanAtStart + TAU * ((days % body.period) / body.period)
  return kepler(frame, body.eccentricity, semiMajorAxis, M, out)
}

function kepler(
  frame: ReturnType<typeof orbitalFrame>,
  e: number,
  semiMajorAxis: number,
  M: number,
  out: Point3,
) {
  // Halley's high eccentricity makes a low-e initial guess unreliable near perihelion.
  M -= TAU * Math.round(M / TAU)
  let E = e > 0.8 ? Math.sign(M) * Math.PI : M + e * Math.sin(M)
  for (let i = 0; i < 13; i++) {
    const change = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
    E -= change
    if (Math.abs(change) < 1e-12) break
  }

  const p = semiMajorAxis * (Math.cos(E) - e)
  const q = semiMajorAxis * frame.axisRatio * Math.sin(E)
  out[0] = p * frame.px + q * frame.qx
  out[1] = p * frame.py + q * frame.qy
  out[2] = p * frame.pz + q * frame.qz
  return out
}

// JPL, Approximate Positions of the Planets, Table 1 (1800–2050). Each pair
// gives J2000 elements and rates per Julian century. a in AU, e dimensionless,
// inclination, mean longitude, longitude of perihelion and node in degrees.
type Elements = [number, number, number, number, number, number]
const secular: Partial<Record<BodyId, [Elements, Elements]>> = {
  mercury: [
    [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  ],
  venus: [
    [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
    [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  ],
  earth: [
    [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  ],
  mars: [
    [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  ],
  jupiter: [
    [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  ],
  saturn: [
    [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  ],
  uranus: [
    [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503],
    [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  ],
  neptune: [
    [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
    [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  ],
}

/** Reuse the epoch's ellipse for its orbit guide and decorative trail. */
export function createDateOrbit(body: AstroBody) {
  const table = secular[body.id]
  if (!table) return
  const [values, rates] = table
  const current = { ...body }
  let frame = orbitalFrame(current, 0)
  let mean = 0,
    previous = NaN
  return {
    update(utcMs: number) {
      if (previous === utcMs) return
      previous = utcMs
      const T = julianCenturies(utcMs)
      current.distance = values[0] + rates[0] * T
      current.eccentricity = values[1] + rates[1] * T
      current.inclination = values[2] + rates[2] * T
      current.periapsis = values[4] + rates[4] * T
      current.node = values[5] + rates[5] * T
      frame = orbitalFrame(current, 0)
      mean = (values[3] + rates[3] * T - current.periapsis) * DEG
    },
    position(axis: number, turns: number, out: Point3 = [0, 0, 0]) {
      return kepler(
        frame,
        current.eccentricity,
        (axis * current.distance) / body.distance,
        mean + TAU * turns,
        out,
      )
    },
  }
}
