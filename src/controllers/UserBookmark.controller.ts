import { db, schema } from '@/db'
import { getAuthedUserId } from '@/lib/auth'
import { z } from '@/lib/zod'
import { getPinyin } from '@/utils'
import { DEFAULT_BOOKMARK_PAGESIZE } from '@cfg'
import { and, asc, desc, eq, inArray, max, notInArray, or, sql } from 'drizzle-orm'
import BookmarkHostCheckController, {
  BookmarkHostCheckSummary,
  createBookmarkHostCheckFilter,
  getBookmarkHostKey,
  withBookmarkHostCheckSummaries,
} from './BookmarkHostCheck.controller'
import { createBookmarkFilterByKeyword } from './common'
import { findManyBookmarksSchema } from './schemas'
import UserTagController from './UserTag.controller'

const { userBookmarkToTag, userBookmarks } = schema

interface TagIdsExt {
  relatedTagIds: TagId[]
}
type InsertBookmark = Partial<TagIdsExt> & Omit<typeof userBookmarks.$inferInsert, 'id' | 'userId'>
type SelectUserBookmark = BookmarkHostCheckSummary & TagIdsExt & typeof userBookmarks.$inferSelect

/**
 * 完全更新 PublicBookmarkToTag 表，使与 bId 关联关联的 tId 全是 tagIds 中的 id
 */
async function fullSetBookmarkToTag(bId: BookmarkId, tagIds?: TagId[]) {
  if (!tagIds?.length) return
  const userId = await getAuthedUserId()
  tagIds = await UserTagController.filterUserTagIds(userId, tagIds)
  const task = [
    tagIds.length &&
      db
        .insert(userBookmarkToTag)
        .values(tagIds.map((tId) => ({ bId: bId, tId })))
        .onConflictDoNothing(),
    db
      .delete(userBookmarkToTag)
      .where(and(eq(userBookmarkToTag.bId, bId), notInArray(userBookmarkToTag.tId, tagIds))),
  ]
  await Promise.all(task)
}

function userLimiter(userId: UserId, bookmarkId?: BookmarkId) {
  if (!bookmarkId) return eq(userBookmarks.userId, userId)
  return and(eq(userBookmarks.id, bookmarkId), eq(userBookmarks.userId, userId))
}

async function createFindManyFilters(query: z.output<typeof findManyBookmarksSchema>, userId: UserId) {
  const { keyword, tagNames, hostCheckStatus, ids } = query
  const tagIds = [...(query.tagIds ?? [])]
  const filters = [userLimiter(userId)]
  if (ids?.length) {
    filters.push(inArray(userBookmarks.id, ids))
  }
  if (keyword) {
    filters.push(createBookmarkFilterByKeyword(userBookmarks, keyword))
  }
  if (tagNames?.length) {
    const tags = await UserTagController.getAll(userId)
    for (const name of tagNames) {
      const tag = tags.find((el) => el.name === name)
      if (!tag) return and(...filters, sql`1 = 0`)
      tagIds.push(tag.id)
    }
  }
  const newTagIds = await UserTagController.filterUserTagIds(userId, tagIds)
  if (newTagIds.length) {
    const findTargetBIds = db
      .select({ bId: userBookmarkToTag.bId })
      .from(userBookmarkToTag)
      .where(inArray(userBookmarkToTag.tId, newTagIds))
      .groupBy(userBookmarkToTag.bId)
      .having(sql`COUNT(DISTINCT ${userBookmarkToTag.tId}) = ${newTagIds.length}`)
    filters.push(inArray(userBookmarks.id, findTargetBIds))
  }
  const hostCheckFilter = hostCheckStatus ? createBookmarkHostCheckFilter(userBookmarks, hostCheckStatus) : undefined
  if (hostCheckFilter) {
    filters.push(hostCheckFilter)
  }
  return and(...filters)
}

const UserBookmarkController = {
  async insert(bookmark: InsertBookmark) {
    const userId = await getAuthedUserId()
    // 插入之前先检查当前用户是否有相同网址或名称的记录
    const count = await db.$count(
      userBookmarks,
      and(
        eq(userBookmarks.userId, userId),
        or(eq(userBookmarks.url, bookmark.url), eq(userBookmarks.name, bookmark.name))
      )
    )
    if (count > 0) throw new Error('已存在相同网址或名称的书签')
    bookmark.pinyin ||= getPinyin(bookmark.name)
    bookmark.hostKey = getBookmarkHostKey(bookmark.url)
    const rows = await db
      .insert(userBookmarks)
      .values({ ...bookmark, userId })
      .returning()
    await fullSetBookmarkToTag(rows[0].id, bookmark.relatedTagIds)
    return rows[0]
  },
  async query(bookmark: Pick<SelectUserBookmark, 'id'>) {
    const res = await db.query.userBookmarks.findFirst({
      where: userLimiter(await getAuthedUserId(), bookmark.id),
      with: { relatedTagIds: true },
    })
    if (!res) throw new Error('书签不存在')
    return {
      ...res,
      relatedTagIds: res.relatedTagIds.map((el) => el.tId),
    }
  },
  async update(bookmark: Partial<SelectUserBookmark> & Pick<SelectUserBookmark, 'id'>) {
    const {
      relatedTagIds,
      id,
      hostCheckStatus,
      hostCheckedAt,
      hostCheckHttpStatus,
      hostCheckErrorMessage,
      ...resetBookmark
    } = bookmark
    const tasks = []
    tasks.push(fullSetBookmarkToTag(id, relatedTagIds))
    if (Object.keys(resetBookmark).length) {
      if (resetBookmark.name && !resetBookmark.pinyin) {
        resetBookmark.pinyin = getPinyin(resetBookmark.name)
      }
      if (resetBookmark.url) {
        resetBookmark.hostKey = getBookmarkHostKey(resetBookmark.url)
      }
      tasks.push(
        db
          .update(userBookmarks)
          .set({
            ...resetBookmark,
            updatedAt: new Date(),
          })
          .where(userLimiter(await getAuthedUserId(), id))
          .returning()
      )
    }
    await Promise.all(tasks)
  },
  async delete(bookmark: Pick<SelectUserBookmark, 'id'>) {
    const res = await db
      .delete(userBookmarks)
      .where(userLimiter(await getAuthedUserId(), bookmark.id))
      .returning()
    return res
  },
  async removeMany({ ids }: { ids: BookmarkId[] }) {
    const userId = await getAuthedUserId()
    const res = await db
      .delete(userBookmarks)
      .where(and(userLimiter(userId), inArray(userBookmarks.id, ids)))
      .returning()
    return res
  },
  /**
   * 高级搜索书签列表
   */
  async findMany(query?: z.output<typeof findManyBookmarksSchema>) {
    query ||= findManyBookmarksSchema.parse({})
    const { page, limit, sorterKey } = query
    const userId = await getAuthedUserId()
    const filters = await createFindManyFilters(query, userId)
    const [total, list] = await Promise.all([
      db.$count(userBookmarks, filters),
      await db.query.userBookmarks.findMany({
        where: filters,
        with: { relatedTagIds: true },
        limit,
        offset: (page - 1) * limit,
        orderBy: (() => {
          const sort = sorterKey.startsWith('-') ? desc : asc
          const field = sorterKey.includes('update')
            ? userBookmarks.updatedAt
            : sorterKey.includes('create')
              ? userBookmarks.createdAt
              : null
          return field ? sort(field) : undefined
        })(),
      }),
    ])

    const listWithTags = list.map((item) => ({
      ...item,
      relatedTagIds: item.relatedTagIds.map((el) => el.tId),
    }))
    const resultList: SelectUserBookmark[] = query.includeHostCheckSummary
      ? await withBookmarkHostCheckSummaries(listWithTags)
      : listWithTags

    return {
      total,
      hasMore: total > page * limit,
      list: resultList,
    }
  },
  async checkHost(bookmark: Pick<SelectUserBookmark, 'id'>) {
    const row = await db.query.userBookmarks.findFirst({
      where: userLimiter(await getAuthedUserId(), bookmark.id),
    })
    if (!row) throw new Error('书签不存在')
    if (!row.hostKey) throw new Error('当前书签无法解析出可检测的网站 Host')
    return await BookmarkHostCheckController.checkHost(row.hostKey)
  },
  async batchCheckHosts(query?: z.input<typeof findManyBookmarksSchema>) {
    const parsedQuery = query ? findManyBookmarksSchema.parse(query) : findManyBookmarksSchema.parse({})
    const userId = await getAuthedUserId()
    const filters = await createFindManyFilters(parsedQuery, userId)
    const rows = await db.select({ hostKey: userBookmarks.hostKey }).from(userBookmarks).where(filters)
    return await BookmarkHostCheckController.checkHosts(rows.map((item) => item.hostKey))
  },
  async startCheckHostsTask() {
    return await BookmarkHostCheckController.startUserCheckHostsTask(await getAuthedUserId())
  },
  async getCheckHostsTask() {
    return await BookmarkHostCheckController.getUserCheckHostsTask(await getAuthedUserId())
  },
  async random() {
    const list = await db.query.userBookmarks.findMany({
      with: { relatedTagIds: true },
      orderBy: sql`RANDOM()`,
      limit: DEFAULT_BOOKMARK_PAGESIZE,
      where: eq(userBookmarks.userId, await getAuthedUserId()),
    })
    return {
      list: list.map((item) => ({
        ...item,
        relatedTagIds: item.relatedTagIds.map((el) => el.tId),
      })),
    }
  },
  /** 获取所有书签数量 */
  async total() {
    const userId = await getAuthedUserId()
    const filters = eq(userBookmarks.userId, userId)
    return await db.$count(userBookmarks, filters)
  },
  async latestUpdatedAt() {
    const userId = await getAuthedUserId()
    const [row] = await db
      .select({ updatedAt: max(userBookmarks.updatedAt) })
      .from(userBookmarks)
      .where(userLimiter(userId))
    return row?.updatedAt ?? null
  },
  /** 获取最近更新的 $DEFAULT_BOOKMARK_PAGESIZE 个书签 */
  async recent() {
    const res = await db.query.userBookmarks.findMany({
      where: eq(userBookmarks.userId, await getAuthedUserId()),
      orderBy(fields, op) {
        return op.desc(fields.updatedAt)
      },
      with: { relatedTagIds: true },
      limit: DEFAULT_BOOKMARK_PAGESIZE,
    })
    return {
      list: res.map((item) => ({
        ...item,
        relatedTagIds: item.relatedTagIds.map((el) => el.tId),
      })),
    }
  },
  /** 根据关键词搜索书签 */
  async search(keyword: string) {
    const res = await db.query.userBookmarks.findMany({
      where: and(
        createBookmarkFilterByKeyword(userBookmarks, keyword),
        eq(userBookmarks.userId, await getAuthedUserId())
      ),
      with: { relatedTagIds: true },
      limit: 100,
    })
    return {
      list: res.map((item) => ({
        ...item,
        relatedTagIds: item.relatedTagIds.map((el) => el.tId),
      })),
    }
  },
}

export default UserBookmarkController
