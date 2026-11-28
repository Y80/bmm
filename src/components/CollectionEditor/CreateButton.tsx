'use client'

import ReButton from '@/components/re-export/ReButton'
import { IconNames } from '@cfg'
import { cn } from '@heroui/react'
import type { ComponentProps } from 'react'
import { useCollectionEditor } from './index'

interface Props extends Omit<ComponentProps<typeof ReButton>, 'href' | 'onPress' | 'startContent'> {
  kind: 'bookmark' | 'tag'
  onSaved?: () => void
}

export default function CreateButton({ kind, onSaved, ...props }: Props) {
  const open = useCollectionEditor()
  return (
    <ReButton
      {...props}
      onPress={() => open(kind, 'new', onSaved)}
      startContent={
        <span
          className={cn(
            kind === 'bookmark' ? IconNames.Tabler.PLUS : IconNames.Tabler.TAG,
            'text-xl',
            kind === 'tag' && 'text-default-500'
          )}
          aria-hidden="true"
        />
      }
    />
  )
}
