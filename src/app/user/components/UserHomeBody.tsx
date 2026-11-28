'use client'

import HomeBody from '@/components/HomeBody'
import { usePathname, useSearchParams } from 'next/navigation'
import { useUserContext } from '../ctx'

interface Props {
  bookmarks: SelectBookmark[]
  searchedTotalBookmarks?: number
  hasMore: boolean
}

export default function UserHomeBody(props: Props) {
  const { tags, totalBookmarks } = useUserContext()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  return (
    <HomeBody
      key={pathname + '?' + searchParams.toString()}
      totalBookmarks={totalBookmarks}
      tags={tags}
      bookmarks={props.bookmarks}
      searchedTotalBookmarks={props.searchedTotalBookmarks}
      hasMore={props.hasMore}
    />
  )
}
