/**
 * 목적: 모바일 화면(/m/*)의 라우트 정의. 데스크톱 routeConfig.ts와 같은 역할을 한다.
 *       App.tsx가 이 목록으로 /m 하위 라우트를 만들고, MobileHeader/MobileBottomNav가 제목과 하단 탭을 여기서 읽는다.
 * 사용법: 모바일 페이지를 추가할 때 MOBILE_ROUTES에 한 줄 추가한다.
 *   { path: 'files', title: '파일', Component: MApNodePage, desktopPath: '/apnode', navTab: { label: '파일', icon: FolderOpen } }
 * 필드:
 *   - path: /m 기준 상대 경로. '' 이면 /m 자체(index)
 *   - title: 상단 헤더에 보이는 제목
 *   - Component: 화면 컴포넌트. 없으면 "준비 중" 화면(MobilePlaceholder)을 보여준다
 *   - desktopPath: 같은 기능의 데스크톱 경로. "데스크톱 화면으로 보기"에 쓴다
 *   - navTab: 하단 탭에 노출할 때만 지정. 하단 탭 화면은 헤더에 뒤로가기 버튼이 없다
 */
import type { ComponentType } from 'react'
import { matchPath } from 'react-router-dom'
import { CalendarDays, FolderOpen, House, Menu, NotebookPen, type LucideIcon } from 'lucide-react'
import MobileHomePage from '@/mobile/pages/MobileHomePage'
import MobileMorePage from '@/mobile/pages/MobileMorePage'
import MApNodePage from '@/domain/apnode/mobile/MApNodePage'
import MDiaryListPage from '@/domain/diary/mobile/MDiaryListPage'
import MDiaryRegisterPage from '@/domain/diary/mobile/MDiaryRegisterPage'
import MDiaryViewPage from '@/domain/diary/mobile/MDiaryViewPage'
import MCalendarPage from '@/domain/calendar/mobile/MCalendarPage'
import MBoardListPage from '@/domain/board/mobile/MBoardListPage'
import MPostListPage from '@/domain/board/mobile/MPostListPage'
import MPostViewPage from '@/domain/board/mobile/MPostViewPage'
import MPostRegisterPage from '@/domain/board/mobile/MPostRegisterPage'
import MSnoteListPage from '@/domain/snote/mobile/MSnoteListPage'
import MSnoteRegisterPage from '@/domain/snote/mobile/MSnoteRegisterPage'
import MSnoteEditPage from '@/domain/snote/mobile/MSnoteEditPage'
import MJangbiListPage from '@/domain/jangbi/mobile/MJangbiListPage'
import MJangbiRegisterPage from '@/domain/jangbi/mobile/MJangbiRegisterPage'
import MJangbiViewPage from '@/domain/jangbi/mobile/MJangbiViewPage'
import MMediaListPage from '@/domain/media/mobile/MMediaListPage'
import MMovieReviewListPage from '@/domain/movie/mobile/MMovieReviewListPage'
import MMovieReviewRegisterPage from '@/domain/movie/mobile/MMovieReviewRegisterPage'
import MMovieReviewViewPage from '@/domain/movie/mobile/MMovieReviewViewPage'
import { MOBILE_BASE_PATH } from '@/mobile/viewMode'

export interface MobileRoute {
  path: string
  title: string
  Component?: ComponentType
  desktopPath?: string
  navTab?: { label: string; icon: LucideIcon }
}

export const MOBILE_ROUTES: MobileRoute[] = [
  { path: '', title: 'PCMS', Component: MobileHomePage, desktopPath: '/', navTab: { label: '홈', icon: House } },
  { path: 'files', title: '파일관리', Component: MApNodePage, desktopPath: '/apnode', navTab: { label: '파일', icon: FolderOpen } },
  { path: 'files/:folderId', title: '파일관리', Component: MApNodePage, desktopPath: '/apnode' },
  { path: 'diary', title: '일지', Component: MDiaryListPage, desktopPath: '/diary', navTab: { label: '일지', icon: NotebookPen } },
  // 'diary/write'가 'diary/:id'보다 앞에 있어야 findMobileRoute(헤더 제목)가 맞게 찾는다.
  { path: 'diary/write', title: '일지 쓰기', Component: MDiaryRegisterPage, desktopPath: '/diary/register' },
  { path: 'diary/:id', title: '일지', Component: MDiaryViewPage, desktopPath: '/diary' },
  { path: 'calendar', title: '달력', Component: MCalendarPage, desktopPath: '/calendar', navTab: { label: '달력', icon: CalendarDays } },
  { path: 'board', title: '게시판', Component: MBoardListPage, desktopPath: '/boards' },
  { path: 'board/:boardId', title: '게시판', Component: MPostListPage, desktopPath: '/posts' },
  // 'write'가 ':postId'보다 앞에 있어야 한다 (일지와 같은 이유).
  { path: 'board/:boardId/write', title: '글쓰기', Component: MPostRegisterPage, desktopPath: '/posts' },
  { path: 'board/:boardId/:postId', title: '게시글', Component: MPostViewPage, desktopPath: '/posts' },
  { path: 'board/:boardId/:postId/edit', title: '글 수정', Component: MPostRegisterPage, desktopPath: '/posts' },
  { path: 'snote', title: 'S-Note', Component: MSnoteListPage, desktopPath: '/snote' },
  { path: 'snote/write', title: '새 S-Note', Component: MSnoteRegisterPage, desktopPath: '/snote/register' },
  { path: 'snote/:id', title: 'S-Note', Component: MSnoteEditPage, desktopPath: '/snote' },
  { path: 'jangbi', title: '장비', Component: MJangbiListPage, desktopPath: '/jangbi' },
  { path: 'jangbi/write', title: '장비 등록', Component: MJangbiRegisterPage, desktopPath: '/jangbi/new' },
  { path: 'jangbi/:id', title: '장비', Component: MJangbiViewPage, desktopPath: '/jangbi' },
  { path: 'jangbi/:id/edit', title: '장비 수정', Component: MJangbiRegisterPage, desktopPath: '/jangbi' },
  { path: 'media', title: '미디어관리', Component: MMediaListPage, desktopPath: '/videos' },
  { path: 'movie-review', title: '영화감상평', Component: MMovieReviewListPage, desktopPath: '/movie/review' },
  { path: 'movie-review/write', title: '영화감상평 등록', Component: MMovieReviewRegisterPage, desktopPath: '/movie/review/register' },
  { path: 'movie-review/:id', title: '영화감상평', Component: MMovieReviewViewPage, desktopPath: '/movie/review' },
  { path: 'movie-review/:id/edit', title: '영화감상평 수정', Component: MMovieReviewRegisterPage, desktopPath: '/movie/review' },
  { path: 'more', title: '더보기', Component: MobileMorePage, navTab: { label: '더보기', icon: Menu } },
]

export function toMobileUrl(path: string): string {
  return path ? `${MOBILE_BASE_PATH}/${path}` : MOBILE_BASE_PATH
}

/** 현재 pathname에 맞는 모바일 라우트를 찾는다. 헤더 제목, 뒤로가기 표시 여부 판단에 쓴다. */
export function findMobileRoute(pathname: string): MobileRoute | undefined {
  return MOBILE_ROUTES.find((r) => matchPath(toMobileUrl(r.path), pathname))
}
