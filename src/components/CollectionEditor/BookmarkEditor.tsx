'use client'

import {
  actAnalyzeWebsite,
  actQueryPublicBookmark,
  actQueryUserBookmark,
  actInsertPublicBookmark,
  actInsertUserBookmark,
  actUpdatePublicBookmark,
  actUpdateUserBookmark,
} from '@/actions'
import AiAnalyzeButton from '@/components/AiAnalyzeButton'
import BookmarkIconDropdown from '@/components/BookmarkIconDropdown'
import Favicon from '@/components/Favicon'
import ReButton from '@/components/re-export/ReButton'
import ReInput from '@/components/re-export/ReInput'
import ReTextarea from '@/components/re-export/ReTextarea'
import TagSelect from '@/components/TagSelect'
import { InsertPublicBookmark } from '@/controllers'
import { z } from '@/lib/zod'
import { runAction } from '@/utils/client'
import { FieldConstraints, IconNames } from '@cfg'
import { cn, Spinner, Switch } from '@heroui/react'
import { useSetState } from 'ahooks'
import { useEffect, useId, useRef, useState } from 'react'
import { fromZodError } from 'zod-validation-error'
import EditorForm from './EditorForm'

const formSchema = z.object({
  url: z.string().min(1, { message: '请输入 URL' }).url({ message: '请输入有效的 URL' }),
  name: z.string().min(1, { message: '请输入名称' }),
  icon: z
    .string()
    .url({ message: '请输入有效的图标地址' })
    .or(z.string().refine((v) => !v)),
})

type Bookmark = Pick<
  InsertPublicBookmark,
  'url' | 'name' | 'icon' | 'description' | 'relatedTagIds' | 'isPinned'
>

function normalizeBookmarkInput(bookmark: Partial<Bookmark>): Bookmark {
  return {
    url: bookmark.url ?? '',
    name: bookmark.name ?? '',
    icon: bookmark.icon ?? '',
    description: bookmark.description ?? '',
    relatedTagIds: bookmark.relatedTagIds ?? [],
    isPinned: bookmark.isPinned ?? false,
  }
}

interface Props {
  id?: BookmarkId
  scope: 'admin' | 'user'
  tags: SelectTag[]
  createdTagId?: TagId
  onCreateTag: (trigger: Element) => void
  onSaved: () => Promise<void>
}

export default function BookmarkEditor(props: Props) {
  const { id, scope } = props
  const isNew = id === undefined
  const [isExpanded, setIsExpanded] = useState(!isNew)
  const detailsId = useId()
  const detailsRef = useRef<HTMLDivElement>(null)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>(
    isNew ? 'ready' : 'loading'
  )
  const [loadError, setLoadError] = useState('')
  const [previousBookmark, setPreviousBookmark] = useState<Bookmark | null>(null)

  const [bookmark, setBookmark] = useSetState<Bookmark>({
    url: '',
    name: '',
    icon: '',
    description: '',
    relatedTagIds: [],
    isPinned: false,
  })
  const [invalidInfos, setInvalidInfos] = useSetState<z.infer<typeof formSchema>>({
    url: '',
    name: '',
    icon: '',
  })
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const hasValidUrl = formSchema.shape.url.safeParse(bookmark.url).success

  useEffect(() => {
    if (id === undefined) return
    let active = true
    const action = scope === 'admin' ? actQueryPublicBookmark : actQueryUserBookmark
    runAction(action({ id }), { errToast: { hidden: true } })
      .then((res) => {
        if (!active) return
        if (!res.ok || !res.data) {
          setLoadError(res.ok ? '书签不存在' : res.message)
          setLoadState('error')
          return
        }
        setBookmark(normalizeBookmarkInput(res.data))
        setLoadState('ready')
      })
      .catch(() => {
        if (!active) return
        setLoadError('无法加载书签，请稍后重试')
        setLoadState('error')
      })
    return () => {
      active = false
    }
  }, [id, scope, setBookmark])

  useEffect(() => {
    const tagId = props.createdTagId
    if (tagId === undefined) return
    setBookmark((draft) => ({
      relatedTagIds: [...new Set([...(draft.relatedTagIds ?? []), tagId])],
    }))
  }, [props.createdTagId, setBookmark])

  function getFieldError(key: keyof typeof invalidInfos, value: unknown) {
    const result = formSchema.shape[key].safeParse(value)
    return result.success
      ? ''
      : fromZodError(result.error, { prefix: null, maxIssuesInMessage: 1 }).message
  }

  function updateField(key: keyof typeof invalidInfos, value: string) {
    setBookmark((current) => ({ ...current, [key]: value }))
    setInvalidInfos((current) =>
      current[key] ? { ...current, [key]: getFieldError(key, value) } : null
    )
  }

  function validateAll() {
    const errors = {
      url: getFieldError('url', bookmark.url),
      name: getFieldError('name', bookmark.name),
      icon: getFieldError('icon', bookmark.icon),
    }
    setInvalidInfos(errors)
    return !Object.values(errors).some(Boolean)
  }

  async function aiAnalyzeWebsite() {
    if (!hasValidUrl || isAnalyzing) return
    const originalBookmark = { ...bookmark }
    setIsExpanded(true)
    setIsAnalyzing(true)
    const { data } = await runAction(actAnalyzeWebsite(bookmark.url)).finally(() => {
      setIsAnalyzing(false)
    })
    if (!data) return
    setPreviousBookmark(originalBookmark)
    setInvalidInfos({ name: '', icon: '' })
    setBookmark({
      name: data.title || '',
      icon: data.favicon || '',
      description: data.description || '',
      relatedTagIds: props.tags.filter((tag) => data.tags.includes(tag.name)).map((tag) => tag.id),
    })
  }

  async function onSave() {
    if (isAnalyzing || loadState !== 'ready') return
    if (!validateAll()) return
    const action = id === undefined
      ? scope === 'admin'
        ? actInsertPublicBookmark(bookmark)
        : actInsertUserBookmark(bookmark)
      : scope === 'admin'
        ? actUpdatePublicBookmark({ ...bookmark, id })
        : actUpdateUserBookmark({ ...bookmark, id })
    const result = await runAction(action, {
      okMsg: isNew ? '书签已创建' : '书签已更新',
      errToast: { hidden: true },
    })
    if (!result.ok) return result.message
    await props.onSaved()
  }

  if (loadState !== 'ready') {
    return (
      <EditorForm>
        {loadState === 'loading' ? (
          <div role="status" className="flex items-center gap-2">
            <Spinner size="sm" /> 正在加载书签…
          </div>
        ) : (
          <p role="alert" className="text-danger">{loadError}</p>
        )}
      </EditorForm>
    )
  }

  function renderAiButton(className?: string) {
    return (
      <AiAnalyzeButton
        isAnalyzing={isAnalyzing}
        isDisabled={!hasValidUrl}
        onAnalyze={aiAnalyzeWebsite}
        className={className}
      />
    )
  }

  return (
    <EditorForm onSave={onSave} saveDisabled={!isExpanded || isAnalyzing}>
      <div className="flex flex-col gap-2">
        <ReInput
          label="网址"
          type="url"
          placeholder="https://example.com"
          isReadOnly={isAnalyzing}
          isRequired
          maxLength={FieldConstraints.MaxLen.URL}
          isInvalid={!!invalidInfos.url}
          errorMessage={invalidInfos.url}
          classNames={{ inputWrapper: 'xs:pr-1' }}
          endContent={renderAiButton('hidden xs:inline-flex')}
          value={bookmark.url}
          onChange={(e) => {
            updateField('url', e.target.value)
            setPreviousBookmark(null)
          }}
        />
        <div className="xs:hidden flex justify-end">{renderAiButton()}</div>
      </div>
      <div>
        {!isExpanded && (
          <div className="flex justify-center">
            <ReButton
              type="button"
              variant="light"
              color="primary"
              className="xs:min-h-8 min-h-11 px-3"
              aria-controls={detailsId}
              aria-expanded={false}
              startContent={<span className={IconNames.Tabler.CHEVRON_DOWN} aria-hidden="true" />}
              onPress={() => {
                setIsExpanded(true)
                requestAnimationFrame(() => {
                  detailsRef.current?.querySelector('input')?.focus({ preventScroll: true })
                })
              }}
            >
              展开全部
            </ReButton>
          </div>
        )}
        <div
          id={detailsId}
          ref={detailsRef}
          inert={!isExpanded}
          aria-hidden={!isExpanded}
          className={cn(
            'grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none',
            isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          )}
        >
          <div className="flex min-h-0 flex-col gap-5 overflow-clip [overflow-clip-margin:4px]">
            {(isAnalyzing || previousBookmark) && (
              <div role="status" aria-live="polite" className="text-default-600 text-sm">
                {isAnalyzing
                  ? '正在解析网站，请稍候…'
                  : previousBookmark && (
                      <div className="xs:flex-row xs:items-center xs:gap-3 flex flex-col items-start gap-2">
                        <span className="text-default-500 text-xs">已填充网站信息，请确认后保存。</span>
                        <ReButton
                          type="button"
                          buttonType="link"
                          size="sm"
                          className="xs:min-h-8 min-h-11"
                          onPress={() => {
                            setBookmark(previousBookmark)
                            setPreviousBookmark(null)
                          }}
                        >
                          撤销本次填充
                        </ReButton>
                      </div>
                    )}
              </div>
            )}
            <ReInput
              label="名称"
              isRequired
              maxLength={FieldConstraints.MaxLen.TAG_NAME}
              isInvalid={!!invalidInfos.name}
              errorMessage={invalidInfos.name}
              value={bookmark.name}
              onValueChange={(value) => updateField('name', value)}
            />
            <ReInput
              label="图标地址"
              classNames={{ inputWrapper: 'pl-0' }}
              isInvalid={!!invalidInfos.icon}
              errorMessage={invalidInfos.icon}
              value={bookmark.icon || ''}
              onValueChange={(value) => updateField('icon', value)}
              startContent={
                bookmark.icon ? (
                  <Favicon className="ml-1.5" src={bookmark.icon} showSpinner showErrorIconOnFailed />
                ) : (
                  <span className="w-1.5" />
                )
              }
              endContent={
                <BookmarkIconDropdown url={bookmark.url} onSelectIcon={(icon) => updateField('icon', icon)} />
              }
            />
            <ReTextarea
              label="描述"
              maxLength={FieldConstraints.MaxLen.BOOKMARK_DESC}
              value={bookmark.description || ''}
              onValueChange={(v) => setBookmark({ description: v })}
            />
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <label className="text-sm">关联标签</label>
                <ReButton
                  type="button"
                  buttonType="link"
                  size="sm"
                  className="xs:min-h-8 min-h-11 shrink-0"
                  isDisabled={isAnalyzing}
                  onPress={(event) => props.onCreateTag(event.target)}
                >
                  新建标签
                </ReButton>
              </div>
              {props.tags.length ? (
                <TagSelect
                  tags={props.tags}
                  value={bookmark.relatedTagIds}
                  onChange={(v) => setBookmark({ relatedTagIds: v })}
                />
              ) : (
                <p className="text-default-600 text-sm">暂无标签</p>
              )}
            </div>
            <div className="flex-items-center justify-between">
              <label className="text-sm">置顶书签</label>
              <Switch
                aria-label="置顶书签"
                isSelected={bookmark.isPinned || false}
                onValueChange={(v) => setBookmark({ isPinned: v })}
              />
            </div>
          </div>
        </div>
      </div>
    </EditorForm>
  )
}
