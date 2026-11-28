interface BookmarkSpaceParams {
  keyword?: string | string[]
  tag?: string | string[]
}

export function getUserBookmarkSpaceFilters({ keyword, tag }: BookmarkSpaceParams) {
  const keywords = typeof keyword === 'string' ? [keyword] : keyword
  const tagNames = typeof tag === 'string' ? [tag] : tag ?? []

  return {
    keyword: keywords?.length === 1 ? keywords[0].trim() || undefined : undefined,
    tagNames: [...new Set(tagNames.filter(Boolean))],
  }
}
