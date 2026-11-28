'use client'

import { Button, ModalFooter } from '@heroui/react'
import { createContext, useContext, type PropsWithChildren } from 'react'

export const EditorSession = createContext<{
  cancel: () => void
  cancelLabel: string
  isSaving: boolean
  saveError: string
  submit: (save: () => Promise<string | void>) => Promise<void>
} | null>(null)

interface Props extends PropsWithChildren {
  onSave?: () => Promise<string | void>
  saveDisabled?: boolean
}

export default function EditorForm({ onSave, saveDisabled, children }: Props) {
  const session = useContext(EditorSession)!
  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        if (onSave && !saveDisabled) void session.submit(onSave)
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 pb-4 [&>*]:shrink-0">
        {children}
      </div>
      {session.saveError && (
        <p role="alert" className="text-danger shrink-0 px-6 pt-2 text-sm">
          {session.saveError}
        </p>
      )}
      <ModalFooter className="shrink-0">
        <Button type="button" variant="light" isDisabled={session.isSaving} onPress={session.cancel}>
          {session.cancelLabel}
        </Button>
        {onSave && (
          <Button type="submit" color="primary" isLoading={session.isSaving} isDisabled={saveDisabled}>
            保存
          </Button>
        )}
      </ModalFooter>
    </form>
  )
}
