export interface AttachmentDto {
  fileId: number
  orgFileName: string
  fileSize: number
  signedQuery?: string
}

// PostViewPage, PostRegisterPage, PostEditPage 공통 (boardCode 불필요)
export interface BoardDto {
  id: number
  boardNameKor: string
  contentType: string
}

// PostsPage - 게시판 선택 드롭다운 (boardCode 포함)
export interface BoardWithCodeDto {
  id: number
  boardCode: string
  boardNameKor: string
  contentType: string
}

// BoardsPage - 게시판 관리 목록 (full)
export interface BoardDetailDto {
  id: number
  boardCode: string
  boardNameKor: string
  contentType: string
  description: string | null
  createdAt: string | null
}

// PostsPage - 게시글 목록 아이템
export interface PostListDto {
  id: number
  boardId: number
  title: string
  author: string | null
  viewCount: number
  baseYmd: string
  createdAt: string | null
  attachmentCount: number
}

export interface PostsPageResponse {
  dtoList: PostListDto[]
  total: number
  page: number
  size: number
}

// PostSearchListPage - 통합검색 결과 아이템 (snippet: 검색어 주변 본문 미리보기)
export interface PostSearchResultDto {
  id: number
  boardId: number
  boardNameKor: string
  contentType: string
  title: string
  baseYmd: string
  isPublic: boolean
  createdAt: string | null
  updatedAt: string | null
  attachmentCount: number
  snippet: string
}

export interface PostSearchPageResponse {
  dtoList: PostSearchResultDto[]
  total: number
  page: number
  size: number
}

// PostViewPage - 게시글 상세
export interface PostDto {
  id: number
  boardId: number
  title: string
  author: string | null
  content: string | null
  viewCount?: number
  baseYmd: string
  isPublic?: boolean
  createdAt?: string | null
  attachments: AttachmentDto[]
}
