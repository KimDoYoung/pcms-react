import { describe, expect, it } from 'vitest'
import { findMarkdownImageAt } from './markdownImageAt'

describe('findMarkdownImageAt', () => {
  const text = 'hello\nA ![cat](http://x/a.png) B <img src="/e/b.jpg" width="10"> C\nend'
  const md = text.indexOf('![')
  const html = text.indexOf('<img')

  it('커서가 마크다운 이미지 안에 있으면 찾는다', () => {
    expect(findMarkdownImageAt(text, md + 3, md + 3)).toEqual({ start: md, end: md + '![cat](http://x/a.png)'.length, url: 'http://x/a.png' })
  })
  it('커서가 <img> 태그 안에 있으면 찾는다', () => {
    expect(findMarkdownImageAt(text, html + 5, html + 5)?.url).toBe('/e/b.jpg')
  })
  it('이미지 밖이면 null', () => {
    expect(findMarkdownImageAt(text, 2, 2)).toBeNull()
    expect(findMarkdownImageAt(text, text.length - 1, text.length - 1)).toBeNull()
  })
  it('이미지 바로 뒤의 커서는 이미지로 보지 않는다', () => {
    const e = md + '![cat](http://x/a.png)'.length
    expect(findMarkdownImageAt(text, e, e)).toBeNull()
  })
  it('선택이 이미지를 벗어나면 null', () => {
    expect(findMarkdownImageAt(text, md - 2, md + 4)).toBeNull()
  })
})
