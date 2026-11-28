import { getUserBookmarkSpaceFilters } from '@/utils/userBookmarkSpace'
import { PageRoutes } from '@cfg'
import { permanentRedirect } from 'next/navigation'

export default async function Page(props: RSCPageProps) {
  const { slug } = await props.params
  const filters = getUserBookmarkSpaceFilters(await props.searchParams)
  let tagNames = slug.split('+')
  try {
    tagNames = decodeURIComponent(slug).split('+')
  } catch {
    // Next.js may already have decoded a literal percent sign in a legacy tag.
  }
  permanentRedirect(PageRoutes.User.bookmarkSpace({ ...filters, tagNames }))
}
