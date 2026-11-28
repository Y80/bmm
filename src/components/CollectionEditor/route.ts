export function parseCollectionEditorTarget(value: string | null): number | 'new' | null {
  if (value === 'new') return value
  if (!value || !/^[0-9]+$/.test(value)) return null
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export function collectionEditorHref(listPath: string, value: string) {
  const target = parseCollectionEditorTarget(value)
  return target === null ? listPath : `${listPath}?editor=${target}`
}
