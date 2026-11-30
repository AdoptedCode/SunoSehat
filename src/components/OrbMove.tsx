import { useEffect, useLayoutEffect, useRef } from 'react'

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)' // iOS sheet curve

/**
 * FLIP move for the voice orb. The orb is rendered in one of two slots (centred in the
 * page, or docked top-right in the header). When `place` changes, it glides and shrinks
 * from where it was to where it is now, instead of jumping.
 */
export function useOrbMove(place: string) {
  const ref = useRef<HTMLDivElement>(null)
  const last = useRef<{ rect: DOMRect; place: string } | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const now = el.getBoundingClientRect()
    const prev = last.current
    last.current = { rect: now, place }
    if (!prev || prev.place === place || !now.width || !prev.rect.width) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // the phone frame is scaled; convert screen pixels back to the element's own pixels
    const s = now.width / (el.offsetWidth || now.width)
    const dx = (prev.rect.left - now.left) / s
    const dy = (prev.rect.top - now.top) / s
    const k = prev.rect.width / now.width
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: 'translate(0px, 0px) scale(1)' }],
      { duration: 720, easing: EASE },
    )
  })

  // keep the remembered position right when the window (and so the phone) is resized
  useEffect(() => {
    const onResize = () => {
      if (ref.current && last.current) last.current = { ...last.current, rect: ref.current.getBoundingClientRect() }
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return ref
}
