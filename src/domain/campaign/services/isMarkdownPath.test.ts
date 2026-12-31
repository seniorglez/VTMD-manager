import { describe, it, expect } from 'vitest'
import { isMarkdownPath } from './isMarkdownPath'

describe('isMarkdownPath', () => {
  it.each(['/a/README.md', '/a/NOTAS.MD'])('accepts %s', path => {
    expect(isMarkdownPath(path)).toBe(true)
  })
  it.each(['/a/x.vtmd', '/a.md/x.vtmd', '/a/x.mdx', '/a/md'])('rejects %s', path => {
    expect(isMarkdownPath(path)).toBe(false)
  })
})
