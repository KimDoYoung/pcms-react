import { describe, expect, it } from 'vitest'
import { getPreviewKind } from './previewKind'

describe('getPreviewKind', () => {
  it('Office 문서는 contentType에 openxml이 들어 있어도 텍스트로 보지 않는다', () => {
    const base = 'application/vnd.openxmlformats-officedocument.'
    expect(getPreviewKind('a.docx', `${base}wordprocessingml.document`)).toBe('none')
    expect(getPreviewKind('a.pptx', `${base}presentationml.presentation`)).toBe('none')
    expect(getPreviewKind('a.xlsx', `${base}spreadsheetml.sheet`)).toBe('none')
  })

  it('실제 XML은 텍스트로 본다', () => {
    expect(getPreviewKind('a', 'application/xml')).toBe('text')
    expect(getPreviewKind('a', 'application/atom+xml; charset=utf-8')).toBe('text')
    expect(getPreviewKind('a.xml')).toBe('text')
  })

  it('다른 형식 판별은 그대로다', () => {
    expect(getPreviewKind('a.pdf', 'application/pdf')).toBe('pdf')
    expect(getPreviewKind('a.svg', 'image/svg+xml')).toBe('image')
    expect(getPreviewKind('a.html', 'text/html; charset=utf-8')).toBe('html')
  })
})
