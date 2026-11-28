'use client'

import {
  actBatchCheckPublicBookmarkHosts,
  actBatchCheckUserBookmarkHosts,
  actCheckPublicBookmarkHost,
  actCheckUserBookmarkHost,
  actDeletePublicBookmark,
  actDeletePublicBookmarks,
  actDeleteUserBookmark,
  actDeleteUserBookmarks,
  actFindPublicBookmarks,
  actFindUserBookmarks,
  actGetPublicBookmarkHostCheckTask,
  actGetUserBookmarkHostCheckTask,
  actStartPublicBookmarkHostCheckTask,
  actStartUserBookmarkHostCheckTask,
  actUpdatePublicBookmark,
  actUpdateUserBookmark,
} from '@/actions'
import ClientIcon from '@/components/ClientIcon'
import { useListCollectionEditor } from '@/components/CollectionEditor'
import EmptyListPlaceholder from '@/components/EmptyListPlaceholder'
import Favicon from '@/components/Favicon'
import ListPageLayout from '@/components/ListPageLayout'
import MyModal from '@/components/MyModal'
import ReButton from '@/components/re-export/ReButton'
import ReInput from '@/components/re-export/ReInput'
import { PaginationControls } from '@/components/ui'
import type { CheckHostsTaskValue } from '@/controllers'
import { findManyBookmarksSchema } from '@/controllers/schemas'
import { usePageUtil } from '@/hooks'
import { runAction } from '@/utils/client'
import { IconNames } from '@cfg'
import {
  addToast,
  Button,
  Chip,
  cn,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Link,
  Select,
  Selection,
  SelectItem,
  Spinner,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Tooltip,
} from '@heroui/react'
import { useDebounceFn, useRequest, useSetState, useUpdateEffect } from 'ahooks'
import { Progress } from 'antd'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef } from 'react'
import z from 'zod'

const SORTERS = [
  { name: '创建时间降序', key: '-createTime', iconCls: IconNames.Tabler.SORT_DESC },
  { name: '创建时间升序', key: '+createTime', iconCls: IconNames.Tabler.SORT_ASC },
  { name: '更新时间降序', key: '-updateTime', iconCls: IconNames.Tabler.SORT_DESC },
  { name: '更新时间升序', key: '+updateTime', iconCls: IconNames.Tabler.SORT_ASC },
] as const

const HOST_CHECK_STATUSES = [
  { name: '未检测', key: 'unchecked' },
  { name: '可访问', key: 'reachable' },
  { name: '访问受限', key: 'restricted' },
  { name: '不可访问', key: 'unreachable' },
] as const

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const
const DEFAULT_PAGE_SIZE = 20
const PAGE_SIZE_CACHE_PREFIX = 'bmm:page-size:'

function getSelectionKey(selection: unknown) {
  if (selection instanceof Set) {
    const [key] = Array.from(selection)
    return key ? String(key) : ''
  }
  if (selection && typeof selection === 'object' && 'currentKey' in selection) {
    return String((selection as { currentKey?: string }).currentKey || '')
  }
  return ''
}

function getPageSizeCacheKey(pathname: string) {
  return `${PAGE_SIZE_CACHE_PREFIX}${pathname}`
}

function getCachedPageSize(pathname: string) {
  if (typeof window === 'undefined') return DEFAULT_PAGE_SIZE
  const pageSize = Number(window.localStorage.getItem(getPageSizeCacheKey(pathname)))
  return PAGE_SIZE_OPTIONS.includes(pageSize as (typeof PAGE_SIZE_OPTIONS)[number])
    ? pageSize
    : DEFAULT_PAGE_SIZE
}

export type BookmarkListPageProps = {
  tags: SelectTag[]
}

export default function BookmarkListPage(props: BookmarkListPageProps) {
  const isUserSpace = usePageUtil().isUserSpace
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const [state, setState] = useSetState({
    loading: true,
    sorterKey: (searchParams.get('sorterKey') || SORTERS[0].key) as (typeof SORTERS)[number]['key'],
    keyword: searchParams.get('keyword') || '',
    selectedTag: searchParams.get('tag'),
    hostCheckStatus: (() => {
      const status = searchParams.get('hostCheckStatus')
      // 过滤掉已移除的 'all' 值
      return status && status !== 'all'
        ? (status as (typeof HOST_CHECK_STATUSES)[number]['key'])
        : ''
    })(),
    checkingId: null as BookmarkId | null,
    checkHostsTask: null as CheckHostsTaskValue | null,
    startingCheckHostsTask: false,
    pageSize: Number(searchParams.get('pageSize')) || getCachedPageSize(pathname),
    pager: {
      page: Number(searchParams.get('page')) || 1,
      // 页码总数
      total: 1,
      // 筛选后的实际总数
      totalItems: 0,
    },
    selectedKeys: new Set<BookmarkId>() as Selection,
    isBatchDeleting: false,
    isBatchChecking: false,
  })
  const dataRef = useRef({ loadingMutable: true })
  const taskRunningRef = useRef(false)

  const {
    refresh,
    data: bookmarks = [],
    mutate,
  } = useRequest(
    async () => {
      const input = {
        limit: state.pageSize,
        page: state.pager.page,
        keyword: state.keyword,
        sorterKey: state.sorterKey,
        includeHostCheckSummary: true,
        ...(state.hostCheckStatus && { hostCheckStatus: state.hostCheckStatus }),
        ...(state.selectedTag && { tagIds: state.selectedTag }),
      } as z.input<typeof findManyBookmarksSchema>
      dataRef.current.loadingMutable && setState({ loading: true })
      const action = isUserSpace ? actFindUserBookmarks : actFindPublicBookmarks
      const res = await runAction(action(findManyBookmarksSchema.parse(input)))
      setState({ loading: false })
      dataRef.current.loadingMutable = true
      if (!res.ok) return []
      setState((state) => ({
        pager: {
          ...state.pager,
          totalItems: res.data.total,
          total: res.data.total <= state.pageSize ? 1 : Math.ceil(res.data.total / state.pageSize),
        },
      }))
      return res.data.list
    },
    {
      ready: isUserSpace !== null,
      refreshDeps: [
        state.keyword,
        state.sorterKey,
        state.hostCheckStatus,
        state.pageSize,
        state.pager.page,
        state.selectedTag,
        isUserSpace,
      ],
    }
  )

  const openEditor = useListCollectionEditor({
    kind: 'bookmark',
    query: searchParams.get('editor'),
    onSaved: () => {
      dataRef.current.loadingMutable = false
      refresh()
    },
  })

  const { run: refreshCheckHostsTask } = useRequest(
    async () => {
      const action = isUserSpace
        ? actGetUserBookmarkHostCheckTask
        : actGetPublicBookmarkHostCheckTask
      const res = await runAction(action(), { errToast: { hidden: true } })
      if (!res.ok) return null

      if (taskRunningRef.current && res.data?.finishedAt) {
        refresh()
      }
      taskRunningRef.current = res.data?.finishedAt === null
      setState({ checkHostsTask: res.data || null })
      return res.data || null
    },
    {
      ready: isUserSpace !== null,
      refreshDeps: [isUserSpace],
    }
  )

  const isCheckingHosts = state.checkHostsTask?.finishedAt === null
  const checkHostsPercent =
    state.checkHostsTask && state.checkHostsTask.total > 0
      ? Math.round((state.checkHostsTask.checked / state.checkHostsTask.total) * 100)
      : 0

  useEffect(() => {
    if (!isCheckingHosts) return
    const timer = window.setInterval(() => refreshCheckHostsTask(), 5000)
    return () => window.clearInterval(timer)
  }, [isCheckingHosts, refreshCheckHostsTask])

  // 将状态同步到 URL 查询参数中
  useUpdateEffect(() => {
    const payload: Record<string, string> = {
      page: state.pager.page.toString(),
      sorterKey: state.sorterKey,
    }
    state.selectedTag && (payload.tag = state.selectedTag)
    state.keyword && (payload.keyword = state.keyword)
    state.hostCheckStatus && (payload.hostCheckStatus = state.hostCheckStatus)
    state.pageSize !== DEFAULT_PAGE_SIZE && (payload.pageSize = state.pageSize.toString())
    router.push('?' + new URLSearchParams(payload).toString())
  }, [
    state.keyword,
    state.sorterKey,
    state.pager.page,
    state.selectedTag,
    state.hostCheckStatus,
    state.pageSize,
  ])

  function renderRelatedTags(tagIds: number[] = []) {
    return tagIds
      .map((id) => props.tags.find((item) => item.id === id)?.name)
      .filter(Boolean)
      .join('、')
  }

  const { run: onNameChange } = useDebounceFn(
    (keyword: string) => {
      setState({ keyword, pager: { ...state.pager, page: 1 } })
    },
    { wait: 500, leading: false, trailing: true }
  )

  async function onRemove(item: SelectBookmark) {
    const action = isUserSpace ? actDeleteUserBookmark : actDeletePublicBookmark
    await runAction(action({ id: item.id }), {
      okMsg: '书签已删除',
      onOk: refresh,
    })
  }

  const isAllSelected = state.selectedKeys === 'all'
  const selectedIds = isAllSelected
    ? bookmarks.map((bookmark) => bookmark.id)
    : ([...state.selectedKeys].map(Number) as BookmarkId[])
  const hasSelection = isAllSelected || selectedIds.length > 0

  async function onBatchDelete() {
    const ids = selectedIds
    if (!ids.length) return
    const action = isUserSpace ? actDeleteUserBookmarks : actDeletePublicBookmarks
    setState({ isBatchDeleting: true })
    await runAction(action({ ids }), {
      okMsg: '书签已批量删除',
      onOk: () => {
        setState({ selectedKeys: new Set<BookmarkId>() })
        refresh()
      },
    })
    setState({ isBatchDeleting: false })
  }

  async function onBatchCheckHosts() {
    const ids = selectedIds
    if (!ids.length) return
    setState({ isBatchChecking: true })
    const action = isUserSpace ? actBatchCheckUserBookmarkHosts : actBatchCheckPublicBookmarkHosts
    await runAction(action({ ids }), {
      onOk: ({ reachable, restricted, unreachable }) => {
        addToast({
          color: 'success',
          title: '站点检测完成',
          description: `可访问 ${reachable}，访问受限 ${restricted}，不可访问 ${unreachable}`,
        })
        setState({ selectedKeys: new Set<BookmarkId>() })
        refresh()
      },
    })
    setState({ isBatchChecking: false })
  }

  function onPageChange(page: number) {
    setState({ pager: { ...state.pager, page } })
  }

  function onPageSizeChange(pageSize: number) {
    globalThis.localStorage?.setItem(getPageSizeCacheKey(pathname), String(pageSize))
    setState({
      pageSize,
      pager: { ...state.pager, page: 1 },
    })
  }

  function onChangeIsPinned(item: SelectBookmark, isPinned: boolean) {
    item.isPinned = isPinned
    mutate([...bookmarks])
    dataRef.current.loadingMutable = false
    const action = isUserSpace ? actUpdateUserBookmark : actUpdatePublicBookmark
    runAction(action({ id: item.id, isPinned })).then(refresh)
  }

  async function onCheckHost(item: SelectBookmark) {
    const action = isUserSpace ? actCheckUserBookmarkHost : actCheckPublicBookmarkHost
    setState({ checkingId: item.id })
    await runAction(action({ id: item.id }), {
      okMsg: '检测完成',
      onOk: refresh,
    })
    setState({ checkingId: null })
  }

  async function onStartCheckHostsTask() {
    const action = isUserSpace
      ? actStartUserBookmarkHostCheckTask
      : actStartPublicBookmarkHostCheckTask
    setState({ startingCheckHostsTask: true })
    const res = await runAction(action(), {
      onOk: (task) => {
        taskRunningRef.current = task?.finishedAt === null
        setState({ checkHostsTask: task || null })
        if (task?.finishedAt) refresh()
      },
    })
    if (res.ok) {
      addToast({
        color: 'success',
        title: '操作成功',
        description: res.data.total === 0 ? '没有待检测的站点' : '检测任务已启动。',
      })
    }
    setState({ startingCheckHostsTask: false })
  }

  function formatCheckedAt(checkedAt: Date | null) {
    if (!checkedAt) return ''
    return new Date(checkedAt).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  function formatTaskFinishedAt(finishedAt: string | null | undefined) {
    if (!finishedAt) return ''
    return new Date(finishedAt).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  }

  function getCheckHostsTaskTooltip() {
    const lines = ['24 小时内同一站点只会检测一次。']
    const finishedAt = formatTaskFinishedAt(state.checkHostsTask?.finishedAt)
    if (finishedAt) lines.push(`上次完成：${finishedAt}`)
    return lines.join('\n')
  }

  function renderHostCheckStatus(item: SelectBookmark) {
    if (item.hostCheckStatus === 'reachable') {
      return (
        <Chip
          size="sm"
          color="success"
          variant="flat"
          startContent={<span className={IconNames.Tabler.CIRCLE_CHECK} />}
        >
          可访问
        </Chip>
      )
    }

    if (item.hostCheckStatus === 'restricted') {
      return (
        <Tooltip content={item.hostCheckErrorMessage || '访问受限'}>
          <Chip
            size="sm"
            color="warning"
            variant="flat"
            aria-label={
              item.hostCheckErrorMessage ? `访问受限：${item.hostCheckErrorMessage}` : undefined
            }
            startContent={<span className={IconNames.Tabler.ALERT_TRIANGLE} aria-hidden="true" />}
          >
            访问受限
          </Chip>
        </Tooltip>
      )
    }

    if (item.hostCheckStatus === 'unreachable') {
      return (
        <Tooltip content={item.hostCheckErrorMessage || '不可访问'}>
          <Chip
            size="sm"
            color="danger"
            variant="flat"
            startContent={<span className={IconNames.Tabler.CIRCLE_X} />}
          >
            不可访问
          </Chip>
        </Tooltip>
      )
    }

    return (
      <Chip size="sm" color="default" variant="flat">
        未检测
      </Chip>
    )
  }

  return (
    <ListPageLayout
      title="书签列表"
      className="bg-white"
      titleActions={
        <div className="flex items-center gap-2">
          <Button
            color="primary"
            size="sm"
            startContent={<span className={IconNames.Tabler.PLUS} />}
            data-collection-editor-primary
            onPress={(event) => openEditor('new', event.target)}
          >
            新建书签
          </Button>
          <Tooltip
            content={<span className="whitespace-pre-line">{getCheckHostsTaskTooltip()}</span>}
          >
            <Button
              variant="flat"
              size="sm"
              isDisabled={isCheckingHosts}
              isLoading={state.startingCheckHostsTask}
              startContent={
                isCheckingHosts || state.startingCheckHostsTask ? null : (
                  <span className={cn(IconNames.Tabler.RADAR, 'text-base')} />
                )
              }
              onPress={onStartCheckHostsTask}
            >
              {isCheckingHosts ? (
                <span className="flex items-center gap-2">
                  <Progress
                    type="circle"
                    percent={checkHostsPercent}
                    size={18}
                    showInfo={false}
                    strokeWidth={12}
                  />
                  检测中
                </span>
              ) : (
                '检测全部站点'
              )}
            </Button>
          </Tooltip>
        </div>
      }
    >
      <div
        className={cn(
          'flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end',
          !state.pager.totalItems && 'hidden'
        )}
      >
        <div className="w-full sm:order-1 sm:w-[220px]">
          <ReInput
            size="sm"
            placeholder="输入名称、地址"
            labelPlacement="outside"
            isClearable
            defaultValue={state.keyword}
            onValueChange={onNameChange}
            onClear={() => onNameChange('')}
          />
        </div>
        <div className="sm:order-2 sm:w-[180px]">
          <Select
            aria-label="选择标签"
            placeholder="选择标签"
            size="sm"
            isClearable
            selectedKeys={state.selectedTag ? [state.selectedTag] : []}
            onSelectionChange={(val) => {
              setState({
                selectedTag: getSelectionKey(val) || null,
                pager: { ...state.pager, page: 1 },
              })
            }}
            onChange={(event) => {
              setState({
                selectedTag: event.target.value || null,
                pager: { ...state.pager, page: 1 },
              })
            }}
          >
            {props.tags.map((tag) => (
              <SelectItem
                key={tag.id}
                startContent={tag.icon ? <ClientIcon icon={tag.icon} /> : null}
              >
                {tag.name}
              </SelectItem>
            ))}
          </Select>
        </div>
        <div className="sm:order-3 sm:w-[150px]">
          <Select
            aria-label="选择检测状态"
            placeholder="检测状态"
            size="sm"
            isClearable
            selectedKeys={state.hostCheckStatus ? [state.hostCheckStatus] : []}
            onSelectionChange={(val) => {
              const key = getSelectionKey(val)
              setState({
                hostCheckStatus: (key as typeof state.hostCheckStatus) || '',
                pager: { ...state.pager, page: 1 },
              })
            }}
            onChange={(event) => {
              setState({
                hostCheckStatus: (event.target.value as typeof state.hostCheckStatus) || '',
                pager: { ...state.pager, page: 1 },
              })
            }}
          >
            {HOST_CHECK_STATUSES.map((item) => (
              <SelectItem key={item.key}>{item.name}</SelectItem>
            ))}
          </Select>
        </div>
        <Dropdown>
          <DropdownTrigger className="justify-start sm:order-4">
            {(function () {
              const target = SORTERS.find((item) => item.key === state.sorterKey)
              if (!target) return null
              return (
                <Button
                  variant="flat"
                  size="sm"
                  startContent={<span className={cn(target.iconCls, 'text-base')} />}
                >
                  {target.name}
                </Button>
              )
            })()}
          </DropdownTrigger>
          <DropdownMenu
            aria-label="sorter-menu"
            className="min-w-48"
            selectedKeys={[state.sorterKey]}
            selectionMode="single"
            onAction={(key) =>
              setState({ sorterKey: key as any, pager: { ...state.pager, page: 1 } })
            }
          >
            {SORTERS.map((item, idx) => (
              <DropdownItem
                key={item.key}
                startContent={<span className={item.iconCls} />}
                showDivider={idx === 1}
              >
                {item.name}
              </DropdownItem>
            ))}
          </DropdownMenu>
        </Dropdown>
      </div>

      <div className="mt-3 overflow-hidden">
        {hasSelection && (
          <div className="border-primary/20 bg-primary/5 mb-3 flex items-center gap-3 rounded-lg border p-3">
            <span className="text-primary flex items-center gap-2 text-sm font-medium">
              <span className={IconNames.Tabler.CHECKBOX} />
              已选择 {selectedIds.length} 项
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Button
                size="sm"
                variant="flat"
                color="primary"
                isLoading={state.isBatchChecking}
                startContent={
                  state.isBatchChecking ? null : <span className={IconNames.Tabler.RADAR} />
                }
                onPress={onBatchCheckHosts}
              >
                检测站点
              </Button>
              <Button
                size="sm"
                variant="flat"
                color="danger"
                isLoading={state.isBatchDeleting}
                startContent={
                  state.isBatchDeleting ? null : <span className={IconNames.Tabler.TRASH} />
                }
                onPress={onBatchDelete}
              >
                批量删除
              </Button>
            </div>
          </div>
        )}
        <p className="text-default-600 xs:hidden mb-2 text-sm leading-6">
          左右滑动查看检测状态；右侧可编辑或删除书签。
        </p>
        <div className="overflow-x-auto">
          <Table
            aria-label="items table"
            className="px-0"
            classNames={{
              th: 'first:w-10 first:min-w-10 first:px-2',
              td: 'first:w-10 first:min-w-10 first:px-2',
              table:
                'max-xs:min-w-[640px] [&_tr>*:last-child]:max-xs:sticky [&_tr>*:last-child]:max-xs:right-0 [&_tr>*:last-child]:max-xs:bg-content1 [&_tr>*:last-child]:max-xs:z-10',
            }}
            key={props.tags?.length}
            removeWrapper
            selectionMode="multiple"
            selectedKeys={state.selectedKeys}
            onSelectionChange={(keys) => setState({ selectedKeys: keys })}
          >
            <TableHeader>
              <TableColumn className="w-[34%] min-w-40">网站</TableColumn>
              <TableColumn className="w-[16%] min-w-24">关联标签</TableColumn>
              <TableColumn className="w-[18%] min-w-24">检测状态</TableColumn>
              <TableColumn className="w-16">置顶</TableColumn>
              <TableColumn className="w-28">操作</TableColumn>
            </TableHeader>
            <TableBody<SelectBookmark>
              items={state.loading ? [] : bookmarks}
              isLoading={state.loading}
              loadingContent={<Spinner className="mt-12" label="Loading..." />}
              emptyContent={
                <EmptyListPlaceholder target="bookmark" onCreate={() => openEditor('new')} />
              }
            >
              {(item) => {
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="max-xs:max-w-36 flex w-full max-w-[300px] min-w-0 items-center gap-3">
                        <span className="shrink-0">
                          <Favicon src={item.icon} showErrorIconOnFailed showSpinner />
                        </span>
                        <Tooltip content={item.url}>
                          <Link
                            href={item.url}
                            color="foreground"
                            isExternal
                            size="sm"
                            className="block min-w-0 truncate font-medium"
                          >
                            {item.name}
                          </Link>
                        </Tooltip>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div
                        className="max-xs:max-w-20 w-full max-w-36 min-w-0 truncate text-sm"
                        title={renderRelatedTags(item.relatedTagIds)}
                      >
                        {renderRelatedTags(item.relatedTagIds)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex min-w-24 flex-col gap-1">
                        {renderHostCheckStatus(item)}
                        {item.hostCheckedAt && (
                          <span className="text-default-400 text-xs">
                            {formatCheckedAt(item.hostCheckedAt)}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Switch
                        aria-label={`置顶书签 ${item.name}`}
                        size="sm"
                        isSelected={item.isPinned || false}
                        onValueChange={(v) => onChangeIsPinned(item, v)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex w-28 items-center">
                        <ReButton
                          isIconOnly
                          color="primary"
                          tooltip="检测站点"
                          aria-label={`检测站点 ${item.name}`}
                          isLoading={state.checkingId === item.id}
                          onPress={() => onCheckHost(item)}
                        >
                          {state.checkingId === item.id ? null : (
                            <span className={IconNames.Tabler.RADAR} />
                          )}
                        </ReButton>
                        <ReButton
                          isIconOnly
                          color="danger"
                          tooltip="删除书签"
                          aria-label={`删除书签 ${item.name}`}
                          onPress={() => {
                            MyModal.open({
                              title: '确认删除',
                              children: <p>确定删除「{item.name}」？</p>,
                              okButtonProps: { color: 'danger' },
                              onOk: () => onRemove(item),
                            })
                          }}
                        >
                          <span className={IconNames.Tabler.TRASH} />
                        </ReButton>
                        <ReButton
                          isIconOnly
                          color="warning"
                          tooltip="编辑书签"
                          aria-label={`编辑书签 ${item.name}`}
                          data-collection-editor-trigger={item.id}
                          onPress={(event) => openEditor(item.id, event.target)}
                        >
                          <span className={IconNames.Tabler.EDIT} />
                        </ReButton>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              }}
            </TableBody>
          </Table>
        </div>
      </div>
      {!state.loading && !!state.pager.totalItems && (
        <PaginationControls
          page={state.pager.page}
          total={state.pager.total}
          pageSize={state.pageSize}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          totalItems={state.pager.totalItems}
        />
      )}
    </ListPageLayout>
  )
}
