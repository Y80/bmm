import { UserBookmarkController } from '@/controllers'
import { findManyBookmarksSchema } from '@/controllers/schemas'
import z from 'zod'
import UserHomeBody from '../components/UserHomeBody'

function getKeyword(keyword: string | string[] | undefined) {
  return typeof keyword === 'string' ? keyword.trim() : ''
}

export const generateMetadata: GenerateMetadata<{ keyword: string }> = async (props) => {
  const keyword = getKeyword((await props.searchParams).keyword)
  return { title: keyword ? `${keyword}的搜索结果` : '搜索书签' }
}

export default async function Page(props: RSCPageProps) {
  const keyword = getKeyword((await props.searchParams).keyword)
  if (!keyword) {
    return <h1 className="px-1 py-4 text-xl font-semibold">搜索书签</h1>
  }
  const payload: z.input<typeof findManyBookmarksSchema> = { keyword }
  const res = await UserBookmarkController.findMany(findManyBookmarksSchema.parse(payload))
  return <UserHomeBody searchedTotalBookmarks={res.total} bookmarks={res.list} hasMore={res.hasMore} />
}
