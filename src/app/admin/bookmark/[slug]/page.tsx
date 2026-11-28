import { collectionEditorHref } from '@/components/CollectionEditor/route'
import { PageRoutes } from '@cfg'
import { redirect } from 'next/navigation'

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  redirect(collectionEditorHref(PageRoutes.Admin.bookmarkSlug('list'), slug))
}
