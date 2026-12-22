import { useNavigate, useLocation } from 'react-router-dom'
import { useTabParams } from '@/shared/layout/useTabParams'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/apiClient'
import Toolbar from '@/shared/layout/Toolbar'
import StarRating from '@/shared/components/StarRating'
import ButtonsOfView from '@/shared/components/ButtonsOfView'
import AttachmentsView from '@/shared/components/AttachmentsView'
import { formatCost, formatDate } from '@/lib/utils'
import type { JangbiDto } from '@/domain/jangbi/types/jangbi'
import { useMessage } from '@/shared/hooks/useMessage'
import { useHotkey } from '@/shared/hooks/useHotkey'

export default function JangbiViewPage() {
  const { id } = useTabParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const backSearch = (location.state as { backSearch?: string } | null)?.backSearch ?? ''
  const queryClient = useQueryClient()
  const { showMessage } = useMessage()

  const { data: jangbi, isLoading, isError } = useQuery<JangbiDto>({
    queryKey: ['jangbi', id],
    queryFn: () => apiClient.get<JangbiDto>(`/jangbi/${id}`),
    enabled: !!id,
  })

  const goEdit = () => navigate(`/jangbi/${id}/edit`)
  useHotkey('e', goEdit, { enabled: !!jangbi })

  async function handleDelete() {
    if (!jangbi) return
    if (!confirm(`"${jangbi.item}"을(를) 삭제하시겠습니까?`)) return
    try {
      await apiClient.delete(`/jangbi/${id}`)
      queryClient.invalidateQueries({ queryKey: ['jangbi-list'] })
      navigate('/jangbi')
    } catch {
      showMessage('삭제 중 오류가 발생했습니다.', 'error')
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Toolbar />
        <p className="text-center py-20 text-gray-400">불러오는 중...</p>
      </div>
    )
  }

  if (isError || !jangbi) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Toolbar />
        <p className="text-center py-20 text-red-400">장비 정보를 불러올 수 없습니다.</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Toolbar />
      <main className="container mx-auto px-6 py-6">

        {/* 헤더 */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">{jangbi.item}</h1>
            <p className="text-sm text-gray-400 mt-1">구입일: {formatDate(jangbi.ymd, false)}</p>
          </div>
          <ButtonsOfView
            onEdit={goEdit}
            onDelete={handleDelete}
            onList={() => navigate('/jangbi' + backSearch)}
            className="shrink-0"
          />
        </div>

        {/* 기본 정보 카드 */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-6 py-5 mb-4">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-5 text-sm">
            <div>
              <dt className="text-xs text-gray-400 mb-1">위치</dt>
              <dd className="text-gray-800">{jangbi.location || '-'}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-400 mb-1">가격</dt>
              <dd className="text-gray-800">
                {jangbi.cost == null ? '-' : `${formatCost(jangbi.cost)}원`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-400 mb-1">만족도</dt>
              <dd>
                <StarRating value={parseInt(jangbi.lvl, 10)} max={3} size="sm" filled={true} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-400 mb-1">수정일</dt>
              <dd className="text-gray-500 text-xs">{formatDate(jangbi.modifyDt ?? undefined, false, true, false, true)}</dd>
            </div>
          </dl>
        </div>

        {/* 스펙/특징 */}
        {jangbi.spec && (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-6 py-5 mb-4">
            <h2 className="text-sm font-semibold text-gray-700 mb-3">📋 스펙 / 특징</h2>
            <div
              className="markdown-body max-w-none"
              dangerouslySetInnerHTML={{ __html: jangbi.spec }}
            />
          </div>
        )}

        {/* 첨부파일 */}
        <AttachmentsView attachments={jangbi.attachments ?? []} className="mb-6" />
        <ButtonsOfView
          onEdit={goEdit}
          onDelete={handleDelete}
          onList={() => navigate('/jangbi' + backSearch)}
        />
      </main>
    </div>
  )
}
