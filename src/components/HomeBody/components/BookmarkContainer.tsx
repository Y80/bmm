import { PropsWithChildren, useLayoutEffect, useRef } from 'react'
import { useHomePageContext } from '../ctx'

export default function BookmarkContainer({ children }: PropsWithChildren) {
  const divRef = useRef<HTMLDivElement>(null)
  const { bookmarks } = useHomePageContext()

  useLayoutEffect(() => {
    const grid = divRef.current
    if (!grid) return
    const timer = setTimeout(() => {
      grid.classList.add('transition-all', 'opacity-100!', 'translate-y-0!')
      grid.style.translate = '0'
    }, 10)
    return () => clearTimeout(timer)
  }, [bookmarks])

  return (
    <div
      ref={divRef}
      className="xs:gap-8 grid translate-y-16 gap-5 opacity-0 duration-300"
      style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}
    >
      {children}
    </div>
  )
}
