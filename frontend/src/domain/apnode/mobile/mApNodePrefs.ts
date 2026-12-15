/**
 * 목적: 모바일 파일관리 화면의 기기별 설정을 localStorage에 기억한다.
 *       - 마지막으로 사진을 올린 폴더: 홈의 '사진 올리기'가 바로 그 폴더를 연다
 *       - 보기 방식(격자/목록)
 */
const LAST_UPLOAD_FOLDER_KEY = 'm.apnode.lastUploadFolderId'
const VIEW_MODE_KEY = 'm.apnode.viewMode'

export type MApNodeViewMode = 'grid' | 'list'

export function getLastUploadFolderId(): string | null {
  return localStorage.getItem(LAST_UPLOAD_FOLDER_KEY)
}

export function setLastUploadFolderId(id: string | null) {
  if (id) localStorage.setItem(LAST_UPLOAD_FOLDER_KEY, id)
  else localStorage.removeItem(LAST_UPLOAD_FOLDER_KEY)
}

export function getApNodeViewMode(): MApNodeViewMode {
  return localStorage.getItem(VIEW_MODE_KEY) === 'list' ? 'list' : 'grid'
}

export function setApNodeViewMode(mode: MApNodeViewMode) {
  localStorage.setItem(VIEW_MODE_KEY, mode)
}

/** 모바일 파일관리 화면 경로. folderId가 없으면 최상위. */
export function mApNodePath(folderId: string | null | undefined): string {
  return folderId ? `/m/files/${folderId}` : '/m/files'
}
