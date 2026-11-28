'use client'

import { actInsertPublicTag, actInsertUserTag, actUpdatePublicTag, actUpdateUserTag } from '@/actions'
import AiAnalyzeRelatedTagButton from '@/components/AiAnalyzeRelatedTagButton'
import ColorPicker from '@/components/ColorPicker'
import IconPicker from '@/components/IconPicker'
import TagSelect from '@/components/TagSelect'
import ReInput from '@/components/re-export/ReInput'
import ReTooltip from '@/components/re-export/ReTooltip'
import { SelectedIcon } from '@/components/IconPicker'
import { SelectPublicTag } from '@/controllers/PublicTag.controller'
import { AnalyzeRelatedTagsResult } from '@/lib/ai/types'
import { FieldConstraints, IconNames } from '@cfg'
import { Accordion, AccordionItem, cn, Switch } from '@heroui/react'
import { Icon } from '@iconify/react'
import { useSetState } from 'ahooks'
import { runAction } from '@/utils/client'
import EditorForm from './EditorForm'

type Tag = Pick<SelectPublicTag, 'name' | 'color' | 'icon' | 'isMain' | 'relatedTagIds'>

interface Props {
  id?: TagId
  scope: 'admin' | 'user'
  tags: SelectTag[]
  onSaved: (created?: SelectTag) => Promise<void>
}

export default function TagEditor(props: Props) {
  const { id, scope } = props
  const initialTag = props.tags.find((tag) => tag.id === id)
  const [tag, setTag] = useSetState<Tag>(() => ({
    name: initialTag?.name ?? '',
    color: initialTag?.color ?? '',
    icon: initialTag?.icon ?? '',
    isMain: initialTag ? initialTag.isMain : true,
    relatedTagIds: initialTag?.relatedTagIds ?? [],
  }))
  const [state, setState] = useSetState({
    invalidName: false,
    isOpenIconPicker: false,
    isOpenColorPicker: false,
    selectedIcon: null as null | SelectedIcon,
  })

  function openIconPicker() {
    setState({ isOpenIconPicker: true })
  }

  function openColorPicker() {
    setState({ isOpenColorPicker: true })
  }

  async function onSave() {
    if (!tag.name.trim()) {
      setState({ invalidName: true })
      return
    }
    if (id === undefined) {
      const action = scope === 'admin' ? actInsertPublicTag : actInsertUserTag
      const result = await runAction(action(tag), { errToast: { hidden: true } })
      if (!result.ok) return result.message
      await props.onSaved({ ...result.data, relatedTagIds: tag.relatedTagIds ?? [] })
      return
    }
    const action = scope === 'admin' ? actUpdatePublicTag : actUpdateUserTag
    const result = await runAction(action({ ...tag, id }), {
      errToast: { hidden: true },
    })
    if (!result.ok) return result.message
    await props.onSaved()
  }

  function onSelectIcon(icon: SelectedIcon) {
    setState({ selectedIcon: icon })
    setTag({ icon: icon.prefix + ':' + icon.name })
  }

  function renderIcon() {
    if (state.selectedIcon?.body) {
      return (
        <span className="shrink-0 text-[1.875rem]">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="1em"
            height="1em"
            viewBox="0 0 24 24"
            dangerouslySetInnerHTML={{ __html: state.selectedIcon.body }}
          />
        </span>
      )
    }
    if (tag.icon)
      return (
        <span className="shrink-0 text-[1.875rem]">
          <Icon icon={tag.icon} />
        </span>
      )
  }

  function onReceiveRelatedTags(params: AnalyzeRelatedTagsResult) {
    const { relatedTags, themeColor, icon } = params
    setTag({
      color: themeColor,
      icon,
      relatedTagIds: relatedTags.reduce((acc: number[], tagName) => {
        const foundTag = props.tags.find(({ name }) => name === tagName)
        if (!foundTag?.id || foundTag.id === id || acc.includes(foundTag.id)) return acc
        acc.push(foundTag.id)
        return acc
      }, []),
    })
  }

  if (id !== undefined && !initialTag) {
    return (
      <EditorForm>
        <p role="alert" className="text-danger">标签不存在</p>
      </EditorForm>
    )
  }

  return (
    <EditorForm onSave={onSave}>
      <ReInput
        label="名称"
        isRequired
        maxLength={FieldConstraints.MaxLen.TAG_NAME}
        value={tag.name}
        isInvalid={state.invalidName}
        errorMessage={state.invalidName ? '请输入名称' : undefined}
        onValueChange={(name) => {
          setTag({ name })
          setState({ invalidName: false })
        }}
        endContent={<AiAnalyzeRelatedTagButton tagName={tag.name} onOk={onReceiveRelatedTags} />}
      />
      <ReInput
        label="图标"
        isReadOnly
        onClick={openIconPicker}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            openIconPicker()
          }
        }}
        value={tag.icon || ''}
        endContent={renderIcon()}
      />
      <ReInput
        label="主题色"
        value={tag.color || ''}
        isReadOnly
        onClick={openColorPicker}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            openColorPicker()
          }
        }}
        endContent={
          tag.color && (
            <div
              style={{ backgroundColor: tag.color }}
              className="size-7 shrink-0 rounded-full border border-white"
            />
          )
        }
      />
      <Accordion className="mt-2 px-0" defaultSelectedKeys={['1']}>
        <AccordionItem
          key="1"
          textValue="more settings"
          title={<span className="text-foreground-600">更多设置</span>}
        >
          <div className="flex flex-col gap-4">
            <div className="flex justify-between">
              <label className="flex-items-center gap-2 text-sm">
                <span>主标签</span>
                <ReTooltip content="首页可设置「仅展示主标签」">
                  <div className="border-foreground flex-center cursor-pointer rounded-full border p-px">
                    <span className={cn(IconNames.Tabler.QUESTION_MARK, 'size-3')} />
                  </div>
                </ReTooltip>
              </label>
              <Switch
                aria-label="主标签"
                isSelected={tag.isMain || false}
                onValueChange={(isMain) => setTag({ isMain })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm">关联标签</label>
              <TagSelect
                tags={props.tags}
                value={tag.relatedTagIds}
                excludeTagIds={id ? [id] : undefined}
                onChange={(value) => setTag({ relatedTagIds: value })}
              />
            </div>
          </div>
        </AccordionItem>
      </Accordion>
      <IconPicker
        isOpen={state.isOpenIconPicker}
        onClose={() => setState({ isOpenIconPicker: false })}
        onSelect={onSelectIcon}
      />
      <ColorPicker
        isOpen={state.isOpenColorPicker}
        defaultValue={tag.color}
        onClose={() => setState({ isOpenColorPicker: false })}
        onSelect={(color) => setTag({ color })}
      />
    </EditorForm>
  )
}
