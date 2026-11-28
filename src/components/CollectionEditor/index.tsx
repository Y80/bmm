'use client'

import { useAdminContext } from '@/app/admin/ctx'
import { useUserContext } from '@/app/user/ctx'
import { addToast, Modal, ModalContent, ModalHeader } from '@heroui/react'
import { usePathname } from 'next/navigation'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import BookmarkEditor from './BookmarkEditor'
import { EditorSession } from './EditorForm'
import TagEditor from './TagEditor'
import { parseCollectionEditorTarget } from './route'

type Kind = 'bookmark' | 'tag'
type Target = number | 'new'
type OpenEditor = (kind: Kind, target: Target, onSaved?: () => void) => void

const CollectionEditorContext = createContext<OpenEditor | null>(null)

export function useCollectionEditor() {
  const open = useContext(CollectionEditorContext)
  if (!open) throw new Error('Collection editor requires a collection editor provider')
  return open
}

interface ListEditorOptions {
  kind: Kind
  query: string | null
  onSaved: () => void
}

export function useListCollectionEditor({ kind, query, onSaved }: ListEditorOptions) {
  const open = useCollectionEditor()
  const handledQuery = useRef<string | null>(null)

  useEffect(() => {
    if (query === handledQuery.current) return
    handledQuery.current = query
    const target = parseCollectionEditorTarget(query)
    if (target === null) return
    document.querySelector<HTMLElement>('[data-collection-editor-primary]')?.focus({
      preventScroll: true,
    })
    open(kind, target, onSaved)
  }, [kind, query, onSaved, open])

  return (target: Target, trigger?: Element) => {
    if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true })
    open(kind, target, onSaved)
  }
}

function clearEditorQuery() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('editor')) return
  url.searchParams.delete('editor')
  window.history.replaceState(null, '', url)
}

type Space = Pick<
  ReturnType<typeof useUserContext>,
  'tags' | 'totalBookmarks' | 'updateTags' | 'updateTotalBookmarks'
>

export function AdminCollectionEditor({ children }: PropsWithChildren) {
  const space = useAdminContext()
  return <CollectionEditor scope="admin" space={space}>{children}</CollectionEditor>
}

export function UserCollectionEditor({ children }: PropsWithChildren) {
  const space = useUserContext()
  return <CollectionEditor scope="user" space={space}>{children}</CollectionEditor>
}

interface EditorRequest {
  kind: Kind
  target: Target
  pathname: string
  onSaved?: () => void
}

function CollectionEditor({
  scope,
  space,
  children,
}: PropsWithChildren<{ scope: 'admin' | 'user'; space: Space }>) {
  const pathname = usePathname()
  const [request, setRequest] = useState<EditorRequest | null>(null)
  const [isCreatingTag, setIsCreatingTag] = useState(false)
  const [createdTags, setCreatedTags] = useState<SelectTag[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const saving = useRef(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const createTagRef = useRef<HTMLElement>(null)
  const returnFocus = useRef<{ element: HTMLElement; pathname: string } | null>(null)
  const active = request?.pathname === pathname ? request : null
  const tags = [
    ...space.tags,
    ...createdTags.filter((tag) => !space.tags.some(({ id }) => id === tag.id)),
  ]
  const open = useCallback<OpenEditor>(
    (kind, target, onSaved) => {
      const element = document.activeElement
      returnFocus.current = element instanceof HTMLElement ? { element, pathname } : null
      setIsCreatingTag(false)
      setCreatedTags([])
      setSaveError('')
      setRequest({ kind, target, pathname, onSaved })
    },
    [pathname]
  )

  if (request && request.pathname !== pathname) setRequest(null)

  function close() {
    if (window.location.pathname === active?.pathname) clearEditorQuery()
    setRequest((current) => current === active ? null : current)
  }

  function restoreFocus() {
    const focus = returnFocus.current
    if (!focus || focus.pathname !== window.location.pathname) return
    const id = focus.element.dataset.collectionEditorTrigger
    const element = focus.element.isConnected && focus.element !== document.body
      ? focus.element
      : id
        ? document.querySelector<HTMLElement>(`[data-collection-editor-trigger="${id}"]`)
        : null
    const fallback = document.querySelector<HTMLElement>('[data-collection-editor-primary]')
    const destination = element ?? fallback
    destination?.focus({ preventScroll: true })
  }

  function returnToBookmark() {
    setSaveError('')
    setIsCreatingTag(false)
    requestAnimationFrame(() => createTagRef.current?.focus({ preventScroll: true }))
  }

  function cancel() {
    if (saving.current) return
    if (isCreatingTag) returnToBookmark()
    else close()
  }

  async function submit(save: () => Promise<string | void>) {
    if (saving.current) return
    saving.current = true
    setIsSaving(true)
    setSaveError('')
    try {
      const error = await save()
      if (error) setSaveError(error)
    } catch {
      setSaveError('保存失败，请稍后重试')
    } finally {
      saving.current = false
      setIsSaving(false)
    }
  }

  async function sync(refresh: () => Promise<void>) {
    try {
      await refresh()
    } catch {
      addToast({ color: 'warning', title: '已保存，数据刷新失败，请稍后刷新页面' })
    }
  }

  async function onBookmarkSaved() {
    if (active?.target === 'new') {
      await sync(() => space.updateTotalBookmarks(space.totalBookmarks + 1))
    }
    close()
    active?.onSaved?.()
  }

  async function onTagSaved(created?: SelectTag) {
    await sync(() => space.updateTags(created ? [...tags, created] : undefined))
    if (isCreatingTag && created) {
      setCreatedTags((previous) => [...previous, created])
      returnToBookmark()
      return
    }
    addToast({ color: 'success', title: '操作成功', description: created ? '标签已创建' : '标签已更新' })
    close()
    active?.onSaved?.()
  }

  const editingTag = isCreatingTag || active?.kind === 'tag'
  const target = isCreatingTag ? 'new' : active?.target
  const title = `${target === 'new' ? '新建' : '编辑'}${editingTag ? '标签' : '书签'}`

  return (
    <CollectionEditorContext.Provider value={open}>
      {children}
      <Modal
        isOpen={!!active}
        onClose={cancel}
        isDismissable={false}
        isKeyboardDismissDisabled={isSaving}
        hideCloseButton
        placement="center"
        size="2xl"
        backdrop="blur"
        motionProps={{
          onAnimationComplete: (animation) => {
            if (animation === 'exit') requestAnimationFrame(restoreFocus)
          },
        }}
        classNames={{ base: 'max-h-[calc(100dvh-2rem)]', header: 'shrink-0' }}
      >
        <ModalContent>
          {active && (
            <EditorSession.Provider
              value={{ cancel, cancelLabel: isCreatingTag ? '返回书签' : '取消', isSaving, saveError, submit }}
            >
              <ModalHeader as="h2" ref={headingRef} tabIndex={-1}>
                {title}
              </ModalHeader>
              {active.kind === 'bookmark' && (
                <div
                  hidden={isCreatingTag}
                  className={isCreatingTag ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}
                >
                  <BookmarkEditor
                    id={typeof active.target === 'number' ? active.target : undefined}
                    scope={scope}
                    tags={tags}
                    createdTagId={createdTags.at(-1)?.id}
                    onCreateTag={(trigger) => {
                      createTagRef.current = trigger instanceof HTMLElement ? trigger : null
                      setSaveError('')
                      setIsCreatingTag(true)
                      requestAnimationFrame(() => headingRef.current?.focus())
                    }}
                    onSaved={onBookmarkSaved}
                  />
                </div>
              )}
              {editingTag && (
                <TagEditor
                  id={typeof target === 'number' ? target : undefined}
                  scope={scope}
                  tags={tags}
                  onSaved={onTagSaved}
                />
              )}
            </EditorSession.Provider>
          )}
        </ModalContent>
      </Modal>
    </CollectionEditorContext.Provider>
  )
}
