export type NodeType = 'F' | 'D' | 'L'

export interface ApNode {
  id: string
  nodeType: NodeType
  parentId: string | null
  name: string
  depth: number
  createDt: string
  modifyDt: string
  // D 전용
  childCount: number
  totalSize: number
  // L 전용
  linkTargetId?: string
  brokenLink?: boolean
  // 검색 결과 전용
  pathStr?: string
  pathNodes?: { id: string; name: string }[] // 루트 → 상위 폴더 (자기 자신 제외)
  // F / L(resolved) 공통
  fileUrl?: string
  thumbnailUrl?: string
  originalName?: string
  fileSize?: number
  contentType?: string
  width?: number
  height?: number
  // 공개 공유 전용
  isPublic?: boolean
  shareKey?: string
  publicViewCount?: number
  publicUrl?: string
}

export interface CtxMenu {
  show: boolean
  x: number
  y: number
  node: ApNode | null
}

export interface Clipboard {
  items: { id: string; name: string }[]
  type: 'cut' | 'copy'
}
