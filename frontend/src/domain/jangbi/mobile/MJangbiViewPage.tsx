/**
 * MJangbiViewPage
 *
 * 목적: 모바일 장비 보기(/m/jangbi/:id). 구입일, 가격, 위치, 만족도, 스펙, 첨부파일과 수정/삭제.
 * 사용법: mobileRouteConfig에 'jangbi/:id' 로 등록되어 있다.
 * props: 없음
 */
import { useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import AttachmentsView from '@/shared/components/AttachmentsView'
import StarRating from '@/shared/components/StarRating'
import { useMessage } from '@/shared/hooks/useMessage'
import { useMobileBack } from '@/mobile/useMobileBack'
import { useGoToList } from '@/mobile/useGoToList'
import MobileViewActions from '@/mobile/components/MobileViewActions'
import MobileConfirm from '@/mobile/components/MobileConfirm'
import { formatCost, formatDate } from '@/lib/utils'
import { useDeleteJangbi, useJangbi } from '@/domain/jangbi/hooks/useJangbiQueries'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 px-4 py-3 text-base">
      <dt className="w-16 shrink-0 text-gray-500">{label}</dt>
      <dd className="flex-1 min-w-0 text-gray-800 break-words">{children}</dd>
    </div>
  )
}

export default function MJangbiViewPage() {
  const id = useParams().id ?? ''
  const navigate = useNavigate()
  const goBack = useMobileBack('/m/jangbi')
  const goToList = useGoToList('/m/jangbi')
  const { showMessage } = useMessage()
  const { data: jangbi, isError } = useJangbi(id)
  const deleteJangbi = useDeleteJangbi()
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (!jangbi) {
    return isError
      ? <p className="py-20 text-center text-sm text-red-500">장비 정보를 불러올 수 없습니다.</p>
      : <p className="py-20 text-center text-sm text-gray-400">불러오는 중...</p>
  }

  function handleDelete() {
    deleteJangbi.mutate(jangbi!.id, {
      onSuccess: () => {
        showMessage('삭제했습니다.', 'success')
        goBack()
      },
      onError: () => showMessage('삭제하지 못했습니다.', 'error'),
    })
  }

  return (
    <main className="px-4 pt-4 space-y-4">
      <h2 className="text-xl font-bold text-gray-800 break-words">{jangbi.item}</h2>
      <dl className="bg-white rounded-2xl shadow-sm divide-y divide-gray-100">
        <Row label="구입일">{formatDate(jangbi.ymd)}</Row>
        <Row label="가격">{jangbi.cost == null ? '-' : `${formatCost(jangbi.cost)}원`}</Row>
        <Row label="위치">{jangbi.location || '-'}</Row>
        <Row label="만족도"><StarRating value={Number(jangbi.lvl)} max={3} /></Row>
      </dl>
      {jangbi.spec && (
        <section className="bg-white rounded-2xl shadow-sm px-4 py-4 overflow-x-auto break-words">
          <div className="markdown-body max-w-none" dangerouslySetInnerHTML={{ __html: jangbi.spec }} />
        </section>
      )}
      {jangbi.attachments?.length > 0 && <AttachmentsView attachments={jangbi.attachments} />}
      <MobileViewActions onList={goToList} onEdit={() => navigate(`/m/jangbi/${id}/edit`)} onDelete={() => setConfirmOpen(true)} />
      <MobileConfirm open={confirmOpen} title="장비 삭제" description={`"${jangbi.item}" 장비를 삭제할까요?`} confirmLabel="삭제" pending={deleteJangbi.isPending} onConfirm={handleDelete} onCancel={() => setConfirmOpen(false)} />
    </main>
  )
}
