/**
 * MMovieReviewViewPage
 *
 * 목적: 모바일 영화감상평 보기(/m/movie-review/:id). 평점, 관람일, 제작국가/년도, 본문과 이전/다음, 수정/삭제.
 * 사용법: mobileRouteConfig에 'movie-review/:id' 로 등록되어 있다.
 *         목록의 검색 조건(?q=, ?lvl=)을 받으면 이전/다음도 그 조건 안에서 움직인다.
 * props: 없음
 */
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import StarRating from '@/shared/components/StarRating'
import { Button } from '@/shared/components/ui/button'
import { useMessage } from '@/shared/hooks/useMessage'
import { useMobileBack } from '@/mobile/useMobileBack'
import { useGoToList } from '@/mobile/useGoToList'
import MobileViewActions from '@/mobile/components/MobileViewActions'
import MobileConfirm from '@/mobile/components/MobileConfirm'
import { formatDate } from '@/lib/utils'
import { useAdjacentMovieReview, useDeleteMovieReview, useMovieReview } from '@/domain/movie/hooks/useMovieReviewQueries'

export default function MMovieReviewViewPage() {
  const id = useParams().id ?? ''
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const goBack = useMobileBack('/m/movie-review')
  const goToList = useGoToList('/m/movie-review')
  const { showMessage } = useMessage()
  const { data: review, isError } = useMovieReview(id)
  const { data: adjacent } = useAdjacentMovieReview(id, { keyword: searchParams.get('q') ?? '', minLvl: searchParams.get('lvl') ?? '' })
  const deleteReview = useDeleteMovieReview()
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (!review) {
    return isError
      ? <p className="py-20 text-center text-sm text-red-500">감상평을 불러올 수 없습니다.</p>
      : <p className="py-20 text-center text-sm text-gray-400">불러오는 중...</p>
  }

  // 여러 편을 넘겨 봐도 '뒤로'와 '목록'이 한 번에 목록으로 가도록 히스토리를 쌓지 않는다.
  function goTo(targetId: number | null | undefined) {
    if (targetId != null) navigate({ pathname: `/m/movie-review/${targetId}`, search: searchParams.toString() }, { replace: true })
  }

  function handleDelete() {
    deleteReview.mutate(Number(id), {
      onSuccess: () => {
        showMessage('삭제했습니다.', 'success')
        goBack()
      },
      onError: () => showMessage('삭제하지 못했습니다.', 'error'),
    })
  }

  const made = [review.nara, review.year?.trim()].filter(Boolean).join(' · ')

  return (
    <main className="px-4 pt-4 space-y-4">
      <section className="space-y-1">
        <h2 className="text-xl font-bold text-gray-800 break-words">{review.title}</h2>
        <StarRating value={review.lvl ?? 0} max={5} />
        <p className="text-sm text-gray-500">{review.ymd ? `${formatDate(review.ymd)} 관람` : '관람일 없음'}</p>
        {made && <p className="text-sm text-gray-500">{made}</p>}
      </section>
      <section className="bg-white rounded-2xl shadow-sm px-4 py-4 overflow-x-auto break-words">
        {review.content
          ? <div className="markdown-body max-w-none" dangerouslySetInnerHTML={{ __html: review.content }} />
          : <p className="text-sm text-gray-400">내용이 없습니다.</p>}
      </section>
      <div className="flex justify-between">
        <Button variant="ghost" className="h-11" disabled={adjacent?.prevId == null} onClick={() => goTo(adjacent?.prevId)}><ChevronLeft className="w-4 h-4 mr-1" />이전</Button>
        <Button variant="ghost" className="h-11" disabled={adjacent?.nextId == null} onClick={() => goTo(adjacent?.nextId)}>다음<ChevronRight className="w-4 h-4 ml-1" /></Button>
      </div>
      <MobileViewActions onList={goToList} onEdit={() => navigate(`/m/movie-review/${id}/edit`)} onDelete={() => setConfirmOpen(true)} />
      <MobileConfirm open={confirmOpen} title="감상평 삭제" description={`"${review.title}" 감상평을 삭제할까요?`} confirmLabel="삭제" pending={deleteReview.isPending} onConfirm={handleDelete} onCancel={() => setConfirmOpen(false)} />
    </main>
  )
}
