'use client'

import { MobileTagPicker } from '@/components/MobileTagPicker'
import { SearchInput } from '@/components/PublicAndUserNavBar/SearchInput'
import ReButton from '@/components/re-export/ReButton'
import { IconNames, PageRoutes } from '@cfg'
import { Modal, ModalBody, ModalContent, ModalHeader, useDisclosure } from '@heroui/react'
import { usePathname } from 'next/navigation'
import { useUserContext } from '../ctx'

export default function UserBrowseToolbar() {
  const pathname = usePathname()
  const routes = PageRoutes.User
  const isBrowsing = pathname === routes.SPACE || pathname === routes.RANDOM ||
    pathname === routes.SEARCH || pathname.startsWith(routes.tags())

  return isBrowsing ? <BrowseToolbar /> : null
}

function BrowseToolbar() {
  const { tags } = useUserContext()
  const disclosure = useDisclosure()

  return (
    <div className="flex items-center justify-between gap-2 pb-4">
      <SearchInput className="min-w-0 flex-1 sm:max-w-md" />
      {tags.length > 0 && (
        <>
          <ReButton
            variant="flat"
            className="sm:hidden min-h-11 shrink-0"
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
  )
}
