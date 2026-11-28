'use client'

import { MobileTagPicker } from '@/components/MobileTagPicker'
import { SearchInput } from '@/components/PublicAndUserNavBar/SearchInput'
import ReButton from '@/components/re-export/ReButton'
import { useOnClickTag } from '@/hooks/useOnClickTag'
import { getUserBookmarkSpaceFilters } from '@/utils/userBookmarkSpace'
import { IconNames, PageRoutes } from '@cfg'
import { Chip, Link, Modal, ModalBody, ModalContent, ModalHeader, useDisclosure } from '@heroui/react'
import NextLink from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useUserContext } from '../ctx'

interface Props {
  matchedTotal?: number
}

export default function UserBrowseToolbar({ matchedTotal }: Props) {
  const { tags } = useUserContext()
  const disclosure = useDisclosure()
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const isRandom = pathname === PageRoutes.User.RANDOM
  const { keyword, tagNames } = getUserBookmarkSpaceFilters({
    keyword: searchParams.getAll('keyword'),
    tag: searchParams.getAll('tag'),
  })
  const { selectedTags, getTagHref, onClickTag } = useOnClickTag({ tags })
  const selectedNames = new Set(tagNames)
  const relatedTagIds = new Set(selectedTags.flatMap((tag) => tag.relatedTagIds))
  const relatedTags = tags.filter((tag) => relatedTagIds.has(tag.id) && !selectedNames.has(tag.name))

  return (
    <header className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-x-5 gap-y-3">
      {(isRandom || keyword || tagNames.length > 0) && (
        <div className="flex min-w-0 flex-[1_1_10rem] flex-col justify-center gap-2 py-2">
          {isRandom && <h1 className="text-foreground text-base font-semibold">随便看看</h1>}
          {keyword ? (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <p className="text-default-600 tabular-nums" role="status">
                搜索命中 <strong className="text-foreground font-semibold">{matchedTotal ?? 0}</strong> 个书签
              </p>
              <Link
                as={NextLink}
                href={PageRoutes.User.bookmarkSpace({ tagNames })}
                scroll={false}
                size="sm"
                underline="hover"
              >
                清空搜索
              </Link>
            </div>
          ) : null}

          {tagNames.length > 0 && (
            <ul aria-label="已选标签" className="flex flex-wrap gap-1.5">
              {tagNames.map((name) => (
                <li key={name} className="max-w-full">
                  <Chip
                    size="sm"
                    variant="flat"
                    classNames={{ content: 'truncate' }}
                    className="max-w-full"
                    onClose={() => router.push(getTagHref(tagNames.filter((tagName) => tagName !== name)))}
                  >
                    {name}
                  </Chip>
                </li>
              ))}
            </ul>
          )}

          {relatedTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-default-500 mr-1 text-xs">关联标签</span>
              <ul aria-label="关联标签" className="flex min-w-0 flex-wrap gap-1.5">
                {relatedTags.map((tag) => (
                  <li key={tag.id} className="max-w-full">
                    <Chip
                      as="a"
                      size="sm"
                      variant="bordered"
                      classNames={{ content: 'truncate' }}
                      className="max-w-full cursor-pointer"
                      href={getTagHref([tag.name])}
                      onClick={(event) => onClickTag({ tag, event })}
                    >
                      {tag.name}
                    </Chip>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="ml-auto flex w-full items-center gap-2 sm:w-52 lg:w-64 xl:w-72">
        <SearchInput className="min-w-0 flex-1" />
        {tags.length > 0 && (
          <>
            <ReButton
              variant="flat"
              className="h-10 shrink-0 sm:hidden"
              startContent={<span className={IconNames.Tabler.TAG} aria-hidden="true" />}
              onPress={disclosure.onOpen}
            >
              筛选标签
            </ReButton>
            <Modal
              isOpen={disclosure.isOpen}
              onOpenChange={disclosure.onOpenChange}
              placement="center"
              scrollBehavior="inside"
            >
              <ModalContent>
                <ModalHeader>筛选标签</ModalHeader>
                <ModalBody>
                  <MobileTagPicker tags={tags} onCloseMenu={disclosure.onClose} allowIntersection />
                </ModalBody>
              </ModalContent>
            </Modal>
          </>
        )}
      </div>
    </header>
  )
}
