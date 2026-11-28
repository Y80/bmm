import { TagPickerBox } from '@/components/common'
import { getUserBookmarkSpaceFilters } from '@/utils/userBookmarkSpace'
import { PageRoutes } from '@cfg'
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation'
import { MouseEvent, useCallback, useMemo } from 'react'
import usePageUtil from './usePageUtil'

type OnClickTag = (arg: {
  tag: SelectTag
  isIntersected?: boolean
  event?: MouseEvent
}) => void

export function useOnClickTag({ tags }: { tags: SelectTag[] }) {
  const router = useRouter()
  const params = useParams()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { isUserSpace } = usePageUtil()
  const userFilters = useMemo(() => pathname === PageRoutes.User.SPACE
    ? getUserBookmarkSpaceFilters({ keyword: searchParams.getAll('keyword'), tag: searchParams.getAll('tag') })
    : null, [pathname, searchParams])
  const selectedTags = useMemo(() => {
    const tagNames = userFilters?.tagNames ?? (
      !isUserSpace && typeof params.slug === 'string' ? decodeURIComponent(params.slug).split('+') : []
    )
    return tagNames
      .map((tagName) => tags.find((tag) => tag.name === tagName))
      .filter((tag): tag is SelectTag => tag !== undefined)
  }, [userFilters, isUserSpace, params.slug, tags])

  const keyword = userFilters?.keyword
  const getTagHref = useCallback((names: string[]) => isUserSpace
    ? PageRoutes.User.bookmarkSpace({ keyword, tagNames: names })
    : PageRoutes.Public.tags(names), [isUserSpace, keyword])

  const onClickTag = useCallback<OnClickTag>(
    ({ tag, isIntersected, event }) => {
      event?.stopPropagation()
      event?.preventDefault()
      const tagNames = userFilters?.tagNames ?? selectedTags.map((item) => item.name)
      if (tagNames.includes(tag.name)) {
        const newTagNames = tagNames.filter((name) => name !== tag.name)
        router.push(getTagHref(newTagNames))
        return
      }
      TagPickerBox.saveScrollTop()
      // 是否执行标签的交叉搜索
      isIntersected ||= event?.altKey
      const finalTagNames = isIntersected ? [...tagNames, tag.name] : [tag.name]
      router.push(getTagHref(finalTagNames))
    },
    [getTagHref, router, selectedTags, userFilters]
  )

  return { selectedTags, onClickTag, getTagHref }
}
