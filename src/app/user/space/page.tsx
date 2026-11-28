import { getUserBookmarkSpaceFilters } from '@/utils/userBookmarkSpace'
import { PageRoutes } from '@cfg'
import { permanentRedirect } from 'next/navigation'

export default async function Page(props: RSCPageProps) {
  permanentRedirect(PageRoutes.User.bookmarkSpace(getUserBookmarkSpaceFilters(await props.searchParams)))
}
