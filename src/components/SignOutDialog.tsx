'use client'

import { PageRoutes } from '@cfg'
import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@heroui/react'
import { signOut } from 'next-auth/react'
import { useEffect, useRef, useState } from 'react'

export default function SignOutDialog({ onClose }: { onClose: () => void }) {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [hasError, setHasError] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const frame = requestAnimationFrame(() => cancelRef.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [])

  async function handleConfirm() {
    if (isSigningOut) return

    setHasError(false)
    setIsSigningOut(true)
    try {
      await signOut({ redirectTo: PageRoutes.INDEX })
    } catch {
      setHasError(true)
      setIsSigningOut(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      placement="center"
      hideCloseButton
      isDismissable={!isSigningOut}
      isKeyboardDismissDisabled={isSigningOut}
    >
      <ModalContent>
        <ModalHeader>确认退出登录？</ModalHeader>
        <ModalBody>
          <p>退出后，需要重新登录才能访问个人空间。</p>
          {hasError && <p className="text-danger" role="alert">退出登录失败，请重试。</p>}
        </ModalBody>
        <ModalFooter>
          <Button ref={cancelRef} variant="light" onPress={onClose} isDisabled={isSigningOut}>取消</Button>
          <Button color="danger" onPress={handleConfirm} isLoading={isSigningOut}>退出登录</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
