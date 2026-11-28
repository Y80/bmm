import CmsLayout from '@/components/CmsLayout'
import { UserCollectionEditor } from '@/components/CollectionEditor'
import { UserBookmarkController, UserTagController } from '@/controllers'
import { auth } from '@/lib/auth'
import { PageRoutes } from '@cfg'
import { redirect } from 'next/navigation'
import { PropsWithChildren } from 'react'
import UserBrowseToolbar from './components/UserBrowseToolbar'
import { UserContextProvider } from './ctx'

export const generateMetadata = async () => {
  const session = await auth()
  const userName = session?.user.name || session?.user.email || '用户'
  return {
    title: {
      default: '个人空间 - ' + userName,
      template: '%s - ' + userName,
    },
  }
}

export default async function UserLayout(props: PropsWithChildren) {
  const session = await auth()
  if (!session?.user) {
    redirect(PageRoutes.LOGIN)
  }

  const [tags, totalBookmarks] = await Promise.all([
    UserTagController.getAll(),
    UserBookmarkController.total(),
  ])

  return (
    <UserContextProvider tags={tags} totalBookmarks={totalBookmarks}>
      <UserCollectionEditor>
        <CmsLayout mode="user">
          <UserBrowseToolbar />
          {props.children}
        </CmsLayout>
      </UserCollectionEditor>
    </UserContextProvider>
  )
}
