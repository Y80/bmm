'use client'

import { useIsClient, usePageUtil } from '@/hooks'
import { Assets, PageRoutes } from '@cfg'
import { cn, Divider } from '@heroui/react'
import { useSetState } from 'ahooks'
import Image from 'next/image'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useMemo } from 'react'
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
}

export default function HomeBody(props: Props) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isClient = useIsClient()
  const isUserSpace = usePageUtil().isUserSpace
  const [state, setState] = useSetState({
    bookmarks: props.bookmarks || [],
    hasMore: props.hasMore ?? null,
  })

  useEffect(() => {
    const bookmarks = [...props.bookmarks].sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1
      if (!a.isPinned && b.isPinned) return 1
      return 0
    })
    setState({ bookmarks })
  }, [props.bookmarks, setState])

  const bookmarks = state.bookmarks
  const routes = isUserSpace ? PageRoutes.User : PageRoutes.Public
  const isSearchPage = pathname === routes.SEARCH

  const homeBodyCtx = useMemo<HomeBodyContext>(() => {
    return {
      tags: props.tags,
      bookmarks: state.bookmarks,
    }
  }, [props.tags, state.bookmarks])
  const recentUpdatedAt = useMemo(() => {
    return [...props.tags, ...props.bookmarks].reduce<Date | null>((latest, item) => {
      const value = item.updatedAt || item.createdAt
      if (!value) return latest
      const date = value instanceof Date ? value : new Date(value)
      if (Number.isNaN(date.getTime())) return latest
      return !latest || date.getTime() > latest.getTime() ? date : latest
    }, null)
  }, [props.bookmarks, props.tags])

  const showEnd = isClient && !!bookmarks.length && state.hasMore === false && pathname !== routes.RANDOM

  return (
    <HomeBodyProvider value={homeBodyCtx}>
      <div className={isUserSpace ? 'sm:grid sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-start sm:gap-4' : undefined}>
        <aside
          aria-label="标签池"
          className={isUserSpace
            ? 'sm:sticky sm:top-4 sm:block sm:h-[calc(100dvh-2rem)] hidden'
            : 'max-xs:hidden fixed top-[calc(5.5rem-0.5px)] bottom-4 w-60 pl-4'}
        >
          <TagPicker />
        </aside>
        <div className={cn('flex min-w-0 flex-col pb-12', !isUserSpace && 'xs:ml-60 xs:px-6 xs:pb-14 px-4')}>
          <Banner
            tags={props.tags}
            totalBookmarks={props.totalBookmarks}
            searchedTotalBookmarks={props.searchedTotalBookmarks}
            recentUpdatedAt={recentUpdatedAt}
          />
          <BookmarkContainer>
            {bookmarks.map((bookmark) => {
              return <BookmarkCard {...bookmark} key={bookmark.id} />
            })}
          </BookmarkContainer>
          {!bookmarks.length && isClient && !state.hasMore && (
            <div className="flex-center grow flex-col">
              <Image width={128} height={128} src={Assets.BOX_EMPTY_PNG} alt="empty" priority />
              <p className="text-foreground-500 mt-4 text-sm">
                {isSearchPage ? '要不，换个关键词再试试？' : '暂无相关内容'}
              </p>
            </div>
          )}
          {showEnd && (
            <div className="flex-center mt-12">
              <Divider orientation="vertical" className="h-3" />
              <span className="text-foreground-400 xs:mx-8 mx-4 text-xs">END</span>
              <Divider orientation="vertical" className="h-3" />
            </div>
          )}
          {props.hasMore !== false && (
            <LoadMore
              key={pathname + '?' + searchParams.toString()}
              onChange={(newData, hasMore) => {
                setState((current) => {
                  const ids = new Set(current.bookmarks.map((item) => item.id))
                  return {
                    hasMore,
                    bookmarks: current.bookmarks.concat(newData.filter((item) => !ids.has(item.id))),
                  }
                })
              }}
            />
          )}
        </div>
      </div>
    </HomeBodyProvider>
  )
}
