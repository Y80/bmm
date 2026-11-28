'use client'

import CreateButton from '@/components/CollectionEditor/CreateButton'
import HomeBody from '@/components/HomeBody'
import { PageRoutes } from '@cfg'
import { Card, CardBody } from '@heroui/react'
import { usePathname, useRouter } from 'next/navigation'
import { useUserContext } from '../ctx'
import UserBrowseToolbar from './UserBrowseToolbar'

const updateDateFormatter = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Shanghai',
})

interface Props {
  bookmarks: SelectBookmark[]
  matchedTotal?: number
  recentUpdatedAt?: Date | null
  hasMore: boolean
}

export default function UserHomeBody(props: Props) {
  const { tags, totalBookmarks } = useUserContext()
  const pathname = usePathname()
  const router = useRouter()
  const { recentUpdatedAt } = props
  const body = (
    <HomeBody
      totalBookmarks={totalBookmarks}
      tags={tags}
      bookmarks={props.bookmarks}
      hasMore={props.hasMore}
      header={<UserBrowseToolbar matchedTotal={props.matchedTotal} />}
    />
  )

  if (pathname !== PageRoutes.User.SPACE) return body

  return (
    <section data-bookmark-space className="flex min-h-0 flex-1 flex-col gap-4">
      <Card shadow="none" className="border-divider/60 bg-content1 shrink-0 border">
        <CardBody className="px-5 py-3 sm:px-6 sm:py-4">
          <h1 className="text-foreground text-xl font-semibold tracking-tight sm:text-2xl">我的书签</h1>
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-default-600 xs:text-sm min-w-0 text-xs leading-5 tabular-nums">
              <span className="whitespace-nowrap">共收录 <strong className="text-foreground font-semibold">{totalBookmarks}</strong> 个书签</span>
              {recentUpdatedAt ? (
                <>，最近更新于 <time className="whitespace-nowrap" dateTime={recentUpdatedAt.toISOString()}>{updateDateFormatter.format(recentUpdatedAt)}</time></>
              ) : '，暂无更新记录'}
            </p>
            <CreateButton kind="bookmark" color="primary" className="shrink-0" onSaved={() => router.refresh()}>
              新建书签
            </CreateButton>
          </div>
        </CardBody>
      </Card>
      {body}
    </section>
  )
}
