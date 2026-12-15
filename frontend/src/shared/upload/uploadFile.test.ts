import { describe, expect, it } from 'vitest'
import { getUploadErrorMessage, isOverUploadLimit, MAX_UPLOAD_BYTES, normalizeUploadFileName } from './uploadFile'

// 2026-12-15 14:30:05 (로컬 시각)
const SHOT_AT = new Date(2026, 11, 15, 14, 30, 5).getTime()

function makeFile(name: string, size = 10) {
  return new File([new Uint8Array(size)], name, { type: 'image/jpeg', lastModified: SHOT_AT })
}

describe('normalizeUploadFileName', () => {
  it('iOS가 주는 image.jpg 는 촬영 시각 이름으로 바꾼다', () => {
    expect(normalizeUploadFileName(makeFile('image.jpg')).name).toBe('IMG_20261215_143005.jpg')
  })

  it('여러 장이면 두 번째부터 순번을 붙인다', () => {
    expect(normalizeUploadFileName(makeFile('image.JPG'), 2).name).toBe('IMG_20261215_143005_2.jpg')
  })

  it('Android 카메라의 숫자만 있는 이름도 바꾼다', () => {
    expect(normalizeUploadFileName(makeFile('1734251234567.jpg')).name).toBe('IMG_20261215_143005.jpg')
  })

  it('의미 있는 이름은 그대로 둔다', () => {
    const f = makeFile('Screenshot_20261215-143005.png')
    expect(normalizeUploadFileName(f)).toBe(f)
    expect(normalizeUploadFileName(makeFile('여행사진.jpg')).name).toBe('여행사진.jpg')
  })

  it('바꾼 파일도 내용, 형식, 수정시각을 유지한다', () => {
    const out = normalizeUploadFileName(makeFile('image.jpg', 123))
    expect(out.size).toBe(123)
    expect(out.type).toBe('image/jpeg')
    expect(out.lastModified).toBe(SHOT_AT)
  })
})

describe('isOverUploadLimit', () => {
  it('50MB 를 넘으면 true', () => {
    expect(isOverUploadLimit({ size: MAX_UPLOAD_BYTES } as File)).toBe(false)
    expect(isOverUploadLimit({ size: MAX_UPLOAD_BYTES + 1 } as File)).toBe(true)
  })
})

describe('getUploadErrorMessage', () => {
  it('응답이 없으면 네트워크 오류', () => {
    expect(getUploadErrorMessage(new Error('x'))).toBe('네트워크 오류')
  })
  it('413 은 용량 초과 안내', () => {
    expect(getUploadErrorMessage({ response: { status: 413 } })).toBe('파일이 너무 큽니다')
  })
  it('ProblemDetail detail 을 우선 쓴다', () => {
    expect(getUploadErrorMessage({ response: { status: 409, data: { detail: '중복' } } })).toBe('중복')
    expect(getUploadErrorMessage({ response: { status: 500 } })).toBe('오류 (500)')
  })
})
