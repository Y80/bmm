import { UserBookmarkController } from '@/controllers'
import { findManyBookmarksSchema } from '@/controllers/schemas'
import { getUserBookmarkSpaceFilters } from '@/utils/userBookmarkSpace'
import UserHomeBody from '../../components/UserHomeBody'

export const metadata = {
  title: '我的书签',
}

export default async function Page(props: RSCPageProps) {
  const filters = getUserBookmarkSpaceFilters(await props.searchParams)
  const [results, recentUpdatedAt] = await Promise.all([
    UserBookmarkController.findMany(findManyBookmarksSchema.parse(filters)),
    UserBookmarkController.latestUpdatedAt(),
  ])

  return (
    <UserHomeBody
      bookmarks={results.list}
      hasMore={results.hasMore}
      matchedTotal={results.total}
      recentUpdatedAt={recentUpdatedAt}
    />
  )
}
