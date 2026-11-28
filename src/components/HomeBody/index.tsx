'use client'

import { useIsClient, usePageUtil } from '@/hooks'
import { Assets, PageRoutes } from '@cfg'
import { cn, Divider } from '@heroui/react'
import { useSetState, useUpdateEffect } from 'ahooks'
import Image from 'next/image'
import { usePathname, useSearchParams } from 'next/navigation'
import { type ReactNode, useMemo } from 'react'
import Banner from './components/Banner'
import BookmarkCard from './components/BookmarkCard'
import BookmarkContainer from './components/BookmarkContainer'
import LoadMore from './components/LoadMore'
import TagPicker from './components/TagPicker'
import { HomeBodyContext, HomeBodyProvider } from './ctx'

interface Props {
  tags: SelectTag[]
  bookmarks: SelectBookmark[]
  totalBookmarks: number
  searchedTotalBookmarks?: number
  hasMore?: boolean
  header?: ReactNode
}

export default function HomeBody(props: Props) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isUserSpace = usePageUtil().isUserSpace
  const isBookmarkSpace = pathname === PageRoutes.User.SPACE
  const homeBodyCtx = useMemo<HomeBodyContext>(() => ({ tags: props.tags }), [props.tags])
  const recentUpdatedAt = useMemo(() => {
    if (isUserSpace) return null
    return [...props.tags, ...props.bookmarks].reduce<Date | null>((latest, item) => {
      const value = item.updatedAt || item.createdAt
      if (!value) return latest
      const date = value instanceof Date ? value : new Date(value)
      if (Number.isNaN(date.getTime())) return latest
      return !latest || date.getTime() > latest.getTime() ? date : latest
    }, null)
  }, [isUserSpace, props.bookmarks, props.tags])

  return (
    <HomeBodyProvider value={homeBodyCtx}>
      <div className={cn(
        isBookmarkSpace && 'flex min-h-0 flex-1 gap-4',
        isUserSpace && !isBookmarkSpace && 'sm:grid sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-start sm:gap-4'
      )}>
        <aside
          aria-label="标签池"
          className={isUserSpace
            ? isBookmarkSpace
              ? 'sm:block hidden min-h-0 w-48 shrink-0'
              : 'sm:sticky sm:top-4 sm:block sm:h-[calc(100dvh-2rem)] hidden'
            : 'max-xs:hidden fixed top-[calc(5.5rem-0.5px)] bottom-4 w-60 pl-4'}
        >
          <TagPicker />
        </aside>
        <div className={cn(
          'flex min-w-0 flex-col',
          isBookmarkSpace ? 'min-h-0 flex-1' : 'pb-12',
          !isUserSpace && 'xs:ml-60 xs:px-6 xs:pb-14 px-4'
        )}>
          {isUserSpace ? props.header : (
            <Banner
              tags={props.tags}
              totalBookmarks={props.totalBookmarks}
              searchedTotalBookmarks={props.searchedTotalBookmarks}
              recentUpdatedAt={recentUpdatedAt}
            />
          )}
          <div
            className={isBookmarkSpace ? 'focus-visible:outline-focus flex min-h-0 flex-1 flex-col overflow-y-auto pb-4 focus-visible:outline-2 focus-visible:-outline-offset-2' : 'contents'}
            role={isBookmarkSpace ? 'region' : undefined}
            aria-label={isBookmarkSpace ? '书签网格' : undefined}
            tabIndex={isBookmarkSpace ? 0 : undefined}
          >
            <BookmarkGrid
              key={pathname + '?' + searchParams.toString()}
              bookmarks={props.bookmarks}
              hasMore={props.hasMore}
              isSearching={isUserSpace
                ? isBookmarkSpace && Boolean(searchParams.get('keyword')?.trim())
                : pathname === PageRoutes.Public.SEARCH}
              isRandom={pathname === (isUserSpace ? PageRoutes.User.RANDOM : PageRoutes.Public.RANDOM)}
            />
          </div>
        </div>
      </div>
    </HomeBodyProvider>
  )
}

interface BookmarkGridProps {
  bookmarks: SelectBookmark[]
  hasMore?: boolean
  isSearching: boolean
  isRandom: boolean
}

function sortPinned(bookmarks: SelectBookmark[]) {
  return [...bookmarks].sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)))
}

function BookmarkGrid(props: BookmarkGridProps) {
  const isClient = useIsClient()
  const [state, setState] = useSetState(() => ({
    bookmarks: sortPinned(props.bookmarks),
    hasMore: props.hasMore ?? null,
    resultVersion: 0,
  }))

  useUpdateEffect(() => {
    setState((current) => ({
      bookmarks: sortPinned(props.bookmarks),
      hasMore: props.hasMore ?? null,
      resultVersion: current.resultVersion + 1,
    }))
  }, [props.bookmarks, props.hasMore, setState])

  const { bookmarks, hasMore, resultVersion } = state

  return (
    <>
      <BookmarkContainer>
        {bookmarks.map((bookmark) => <BookmarkCard {...bookmark} key={bookmark.id} />)}
      </BookmarkContainer>
      {!bookmarks.length && isClient && !hasMore && (
        <div className="flex-center grow flex-col">
          <Image width={128} height={128} src={Assets.BOX_EMPTY_PNG} alt="" priority />
          <p className="text-foreground-500 mt-4 text-sm">
            {props.isSearching ? '要不，换个关键词再试试？' : '暂无相关内容'}
          </p>
        </div>
      )}
      {isClient && !!bookmarks.length && hasMore === false && !props.isRandom && (
        <div className="flex-center mt-12">
          <Divider orientation="vertical" className="h-3" />
          <span className="text-foreground-400 xs:mx-8 mx-4 text-xs">END</span>
          <Divider orientation="vertical" className="h-3" />
        </div>
      )}
      {props.hasMore !== false && (
        <LoadMore
          key={resultVersion}
          onChange={(newData, hasMore) => {
            setState((current) => {
              if (current.resultVersion !== resultVersion) return null
              const ids = new Set(current.bookmarks.map((item) => item.id))
              return { hasMore, bookmarks: current.bookmarks.concat(newData.filter((item) => !ids.has(item.id))) }
            })
          }}
        />
      )}
    </>
  )
}
