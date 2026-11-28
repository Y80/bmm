import type { PropsWithChildren } from 'react'

export default function BookmarkContainer({ children }: PropsWithChildren) {
  return (
    <div
      className="xs:gap-8 grid gap-5"
      style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}
    >
      {children}
    </div>
  )
}
