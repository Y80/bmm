import { describe, expect, it } from 'vitest'
import { collectionEditorHref, parseCollectionEditorTarget } from './route'

describe('collection editor links', () => {
  it('redirects old create and edit links to the matching list and editor', () => {
    expect(collectionEditorHref('/admin/bookmark/list', 'new')).toBe(
      '/admin/bookmark/list?editor=new'
    )
    expect(collectionEditorHref('/user/tag/list', '42')).toBe('/user/tag/list?editor=42')
  })

  it.each([null, '', '0', '-1', '12x', '1.5', '9007199254740992'])(
    'does not open an editor for %s',
    (value) => {
      expect(parseCollectionEditorTarget(value)).toBeNull()
    }
  )

  it('redirects malformed old paths to the list', () => {
    expect(collectionEditorHref('/user/bookmark/list', 'unknown')).toBe('/user/bookmark/list')
  })
})
