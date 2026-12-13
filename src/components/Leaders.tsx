import { useLayoutEffect, useState, type RefObject } from 'react'

interface Line {
  n: number
  d: string
  x1: number
  y1: number
  x2: number
  y2: number
}

/**
 * Draws a line from each highlighted phrase in the message (mark[data-n]) to its
 * explanation card (.card[data-n]), like exhibit labels in a forensic report.
 * Only on wide screens, where the two sit side by side.
 */
export function Leaders({ root, deps, active }: { root: RefObject<HTMLElement | null>; deps: unknown[]; active: number | null }) {
  const [lines, setLines] = useState<Line[]>([])
  const [size, setSize] = useState({ w: 0, h: 0 })

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    let raf = 0
    const measure = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        if (window.innerWidth < 1100) {
          setLines([])
          return
        }
        const box = el.getBoundingClientRect()
        // Lines leave from the phone's edge, level with the phrase, so they never cross the message text.
        const phone = el.querySelector<HTMLElement>('.phone')?.getBoundingClientRect()
        const out: Line[] = []
        el.querySelectorAll<HTMLElement>('.card[data-n]').forEach((card) => {
          const n = Number(card.dataset.n)
          const mark = el.querySelector<HTMLElement>(`mark[data-n="${n}"]`)
          if (!mark) return
          const rects = mark.getClientRects()
          const r = rects[rects.length - 1]
          const c = card.getBoundingClientRect()
          const x1 = (phone ? phone.right : r.right) - box.left + 6
          const y1 = r.top + r.height / 2 - box.top
          const x2 = c.left - box.left - 6
          const y2 = c.top + 24 - box.top
          const mid = x1 + (x2 - x1) * 0.55
          out.push({ n, x1, y1, x2, y2, d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}` })
        })
        setSize({ w: box.width, h: box.height })
        setLines(out)
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, { passive: true })
    document.fonts?.ready.then(measure)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  if (!lines.length) return null
  return (
    <svg className="leaders" width={size.w} height={size.h} aria-hidden>
      {lines.map((l, i) => (
        <g key={l.n} className={active === null ? '' : active === l.n ? 'hot' : 'dim'} style={{ animationDelay: `${120 + i * 90}ms` }}>
          <path d={l.d} pathLength={1} />
          <circle cx={l.x1} cy={l.y1} r={3.5} />
          <circle cx={l.x2} cy={l.y2} r={3.5} />
        </g>
      ))}
    </svg>
  )
}
