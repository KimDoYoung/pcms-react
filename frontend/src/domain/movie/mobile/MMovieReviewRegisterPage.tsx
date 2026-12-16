/**
 * MMovieReviewRegisterPage
 *
 * 목적: 모바일 영화감상평 등록(/m/movie-review/write)과 수정(/m/movie-review/:id/edit).
 *       저장하지 않고 나가려 하면 한 번 확인한다.
 * 사용법: mobileRouteConfig에 두 경로로 등록되어 있다. id가 있으면 수정 모드.
 * props: 없음
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Globe } from 'lucide-react'
import ContentEditor from '@/shared/components/editor/ContentEditor'
import StarRatingInput from '@/shared/components/StarRatingInput'
import { CountrySelectPanel } from '@/shared/components/CountrySelectPanel'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { useMessage } from '@/shared/hooks/useMessage'
import { useEditorUploadGuard } from '@/shared/hooks/useEditorUploadGuard'
import { useMobileBack } from '@/mobile/useMobileBack'
import { useLeaveGuard } from '@/mobile/useLeaveGuard'
import MobileConfirm from '@/mobile/components/MobileConfirm'
import { formatDate, formatYmd } from '@/lib/utils'
import { useMovieReviewForEdit, useSaveMovieReview } from '@/domain/movie/hooks/useMovieReviewQueries'
import type { MovieReviewDto } from '@/domain/movie/types/movie'

export default function MMovieReviewRegisterPage() {
  const { id } = useParams()
  const { data: review, isError } = useMovieReviewForEdit(id)
  if (!id || review) return <MovieReviewForm key={id ?? 'new'} review={review ?? null} />
  return isError
    ? <p className="py-20 text-center text-sm text-red-500">감상평을 불러올 수 없습니다.</p>
    : <p className="py-20 text-center text-sm text-gray-400">불러오는 중...</p>
}

function MovieReviewForm({ review }: { review: MovieReviewDto | null }) {
  const navigate = useNavigate()
  const goBack = useMobileBack('/m/movie-review')
  const { showMessage } = useMessage()
  const { uploading, blockIfUploading } = useEditorUploadGuard()
  const saveReview = useSaveMovieReview()
  const [countryOpen, setCountryOpen] = useState(false)
  const [initial] = useState(() => ({
    title: review?.title ?? '',
    lvl: review?.lvl || 5,
    ymd: review ? (review.ymd ? formatDate(review.ymd, false) : '') : formatDate(new Date(), false),
    nara: review?.nara ?? '',
    // DB 컬럼이 CHAR(4)라 빈 값이 공백 4칸으로 올 수 있다.
    year: review?.year?.trim() ?? '',
    content: review?.content ?? '',
  }))
  const [form, setForm] = useState(initial)
  const guard = useLeaveGuard(JSON.stringify(form) !== JSON.stringify(initial))

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function handleSave() {
    if (blockIfUploading()) return
    if (!form.title.trim()) { showMessage('영화 제목을 입력해 주세요.', 'warning'); return }
    if (!form.ymd) { showMessage('관람일을 입력해 주세요.', 'warning'); return }
    if (form.year && form.year.length !== 4) { showMessage('제작년도는 4자리로 입력해 주세요.', 'warning'); return }
    saveReview.mutate(
      {
        id: review?.id,
        title: form.title.trim(),
        lvl: form.lvl,
        ymd: formatYmd(form.ymd),
        nara: form.nara.trim() || null,
        year: form.year || null,
        content: form.content,
      },
      {
        onSuccess: (id) => {
          showMessage('저장했습니다.', 'success')
          guard.allowLeave()
          if (review) goBack()
          else navigate(`/m/movie-review/${id}`, { replace: true })
        },
        onError: () => showMessage('저장하지 못했습니다.', 'error'),
      },
    )
  }

  return (
    <main className="px-4 pt-4 space-y-3">
      <Input aria-label="영화 제목" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="영화 제목" maxLength={200} enterKeyHint="next" className="h-12 text-base font-semibold bg-white" />
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-600">평점</span>
        <StarRatingInput value={form.lvl} onChange={(v) => set('lvl', v)} max={5} size="lg" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-sm text-gray-600">관람일</span>
          <Input type="date" value={form.ymd} onChange={(e) => set('ymd', e.target.value)} className="h-11 text-base bg-white" />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-gray-600">제작년도</span>
          <Input inputMode="numeric" value={form.year} onChange={(e) => set('year', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="예: 2024" className="h-11 text-base bg-white" />
        </label>
      </div>
      <div className="space-y-1">
        <label htmlFor="m-review-nara" className="text-sm text-gray-600">제작국가</label>
        <div className="relative flex gap-2">
          <Input id="m-review-nara" value={form.nara} onChange={(e) => set('nara', e.target.value)} placeholder="예: 한국, 미국" maxLength={30} className="h-11 text-base bg-white" />
          <Button type="button" variant="outline" className="h-11 w-11 shrink-0 p-0" aria-label="국가 선택" onClick={() => setCountryOpen((v) => !v)}><Globe className="w-5 h-5" /></Button>
          {countryOpen && (
            <div className="absolute right-0 top-12 z-50">
              <CountrySelectPanel onSelect={(names) => set('nara', names.join(', '))} onClose={() => setCountryOpen(false)} />
            </div>
          )}
        </div>
      </div>
      <ContentEditor value={form.content} onChange={(html) => set('content', html)} minHeight="35dvh" placeholder="영화에 대한 감상" />
      <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-gray-50/95 backdrop-blur border-t border-gray-100 flex gap-2">
        <Button variant="outline" className="h-11 flex-1" onClick={goBack}>취소</Button>
        <Button className="h-11 flex-[2]" onClick={handleSave} disabled={saveReview.isPending || uploading}>{saveReview.isPending ? '저장 중...' : uploading ? '이미지 업로드 중...' : review ? '수정' : '저장'}</Button>
      </div>
      <MobileConfirm {...guard.confirm} />
    </main>
  )
}
