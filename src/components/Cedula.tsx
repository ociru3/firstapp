import { useMemo, type ReactNode } from 'react'

const W = 640
const H = 260

/** Interlaced sine waves, like the security pattern printed on banknotes. */
function wavePaths(): string[] {
  const paths: string[] = []
  for (let i = 0; i < 14; i++) {
    const amp = 18 + i * 2.2
    const phase = i * 0.45
    const yBase = H * 0.78
    let d = ''
    for (let x = 0; x <= W; x += 8) {
      const y = yBase + Math.sin(x / 46 + phase) * amp * Math.cos(x / 210 - phase / 3)
      d += `${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`
    }
    paths.push(d)
  }
  return paths
}

/** A rosette (hypotrochoid), the round seal printed in the corner of a note. */
function rosettePath(cx: number, cy: number): string {
  const R = 70
  const r = 26
  const d = 44
  let path = ''
  for (let t = 0; t <= Math.PI * 2 * 13 + 0.01; t += 0.05) {
    const x = cx + (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t)
    const y = cy + (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t)
    path += `${t === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
  }
  return path
}

export function Cedula({ children }: { children: ReactNode }) {
  const { waves, rosette } = useMemo(
    () => ({ waves: wavePaths(), rosette: rosettePath(W - 110, 92) }),
    [],
  )
  return (
    <section className="cedula">
      <svg
        className="cedula-guilloche"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {waves.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="#4f8f7f" strokeOpacity={0.32} strokeWidth={0.8} />
        ))}
        <path d={rosette} fill="none" stroke="#7fb5a5" strokeOpacity={0.28} strokeWidth={0.6} />
      </svg>
      {children}
    </section>
  )
}
